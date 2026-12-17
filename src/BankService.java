import java.sql.*;
import java.util.*;

/** Coordinates one request at a time and rolls back failed database work. */
final class BankService {

    private final Database database;
    private final CustomerSessions sessions = new CustomerSessions();
    private final RegistrationService registration = new RegistrationService();

    BankService(Database database) {
        this.database = database;
    }

    synchronized String execute(Properties formData) throws Exception {
        try (Connection db = database.open()) {
            db.setAutoCommit(false);
            try {
                return process(db, formData);
            } catch (Exception e) {
                db.rollback();
                throw e;
            }
        }
    }

    private String process(Connection db, Properties formData) throws Exception {
        String op = formData.getProperty("op", ""),
            token = formData.getProperty("token", "");
        long now = System.currentTimeMillis();
        sessions.expire(now);
        if (op.startsWith("admin")) return Admin.handle(db, formData, op, token);
        if (op.equals("logout")) {
            sessions.logout(token);
            return "{}";
        }
        if (op.equals("contact")) return SupportInbox.submit(db, formData);
        if (op.equals("register") || op.equals("upgrade")) return registration.register(db, formData);
        if (op.equals("login")) {
            String username = formData.getProperty("username", "").toLowerCase(Locale.ROOT);
            String emailJson = registration.authenticateApplicant(
                db,
                username,
                formData.getProperty("password", "")
            );
            if (emailJson != null) {
                db.commit();
                String key = sessions.startApplication(username, now);
                return """
                {"token":"%s","username":"%s","needsAccount":true,"email":%s}
                """.formatted(key, username, emailJson);
            }
        }
        if (op.equals("signup")) {
            String username = sessions.requireApplicant(token);
            String card = registration.openAccount(db, username, formData);
            CustomerAccount customer = new AccountRepository(db).byCard(card);
            db.commit();
            sessions.finishApplication(username);
            String key = UUID.randomUUID().toString();
            sessions.refresh(key, card, now);
            return customer.dashboard(key, "");
        }
        return handleAccount(db, formData, op, token, now);
    }

    private String handleAccount(
        Connection db,
        Properties form,
        String op,
        String token,
        long now
    ) throws Exception {
        var accounts = new AccountRepository(db);
        String username = form.getProperty("username", "").toLowerCase(Locale.ROOT);
        String password = form.getProperty("password", "");
        String pin = form.getProperty("pin", "");
        String submittedCard = form.getProperty("card", "").replace(" ", "");
        CustomerAccount customer = switch (op) {
            case "login" -> accounts.byUsername(username);
            case "cardLogin" -> accounts.byCard(submittedCard);
            default -> accounts.byCard(sessions.requireCard(token));
        };
        String card = customer.card();
        if (op.equals("login") || op.equals("pin")) {
            customer.verifyPassword(username, password);
        }
        if (op.equals("cardLogin") || op.equals("password")) {
            customer.verifyPin(submittedCard, pin, "Incorrect card number or PIN");
        }

        String history = "";
        switch (op) {
            case "login", "cardLogin" -> token = UUID.randomUUID().toString();
            case "password" -> Credentials.changePassword(db, card, password);
            case "pin" -> accounts.savePin(card, customer.changePin(Credentials.newPin(form)));
            case "deposit", "withdraw", "fast" -> {
                customer.verifyPin(card, pin, "Incorrect six-digit transaction PIN");
                BankAccount account = customer.account();
                long delta = account.apply(op, form.getProperty("amount", ""));
                TransactionRepository.recordChange(db, card, op, delta, account.balance());
            }
            case "statement" -> history = TransactionRepository.history(db, card);
            case "balance" -> {
            }
            default -> throw new IllegalArgumentException("Unknown action");
        }
        db.commit();
        if (op.equals("pin") || op.equals("password")) sessions.revoke(card);
        sessions.refresh(token, card, now);
        return customer.dashboard(token, history);
    }
}
