import java.security.SecureRandom;
import java.sql.*;
import java.util.*;

/** Creates a customer account or upgrades an existing legacy login. */
final class RegistrationService {

    private final SecureRandom random = new SecureRandom();
    private static final List<String> types = List.of(
        "Savings",
        "Current",
        "Fixed deposit",
        "Recurring deposit"
    );

    String register(Connection db, Properties formData) throws Exception {
        String op = formData.getProperty("op");
        String username = formData.getProperty("username", "").toLowerCase(Locale.ROOT);
        String password = formData.getProperty("password", "");
        String pin = formData.getProperty("pin", ""),
            card = formData.getProperty("card", "").replace(" ", "");
        Validation.check(
            username.matches("[a-z0-9._]{3,40}"),
            "Use 3–40 letters, digits, dots or underscores for your username"
        );
        Validation.check(
            password.length() >= 8 && password.length() <= 128 && !password.isBlank(),
            "Use 8–128 characters for your password"
        );
        String salt = UUID.randomUUID().toString();
        try (
            var statement = db.prepareStatement(
                """
                SELECT username FROM account_logins WHERE username=?
                UNION ALL SELECT username FROM website_users WHERE username=?"""
            )
        ) {
            statement.setString(1, username);
            statement.setString(2, username);
            try (var rows = statement.executeQuery()) {
                Validation.check(!rows.next(), "Username already taken. Choose another.");
            }
        }
        if (op.equals("register")) {
            String email = Validation.email(formData.getProperty("email", ""));
            Database.update(
                db,
                "INSERT INTO website_users(username,email,password_hash,salt) VALUES (?,?,?,?)",
                username,
                email,
                Credentials.hash(password, salt),
                salt
            );
        } else {
            String next = Credentials.newPin(formData);
            String message = "Check the card and old PIN, or sign in if you already have a username.";
            Validation.check(card.matches("[0-9]{16}") && pin.matches("[0-9]{4}"), message);
            try (
                var statement = db.prepareStatement(
                    """
                    SELECT pin_hash FROM accounts a LEFT JOIN account_logins l ON a.card=l.card
                    WHERE a.card=? AND l.card IS NULL FOR UPDATE"""
                )
            ) {
                statement.setString(1, card);
                try (var resultSet = statement.executeQuery()) {
                    Validation.check(
                        resultSet.next() && Credentials.hash(pin, card).equals(resultSet.getString(1)),
                        message
                    );
                }
            }
            Database.update(
                db,
                "UPDATE accounts SET pin_hash=? WHERE card=?",
                Credentials.hash(next, card),
                card
            );
            Database.update(
                db,
                "INSERT INTO account_logins(card,username,password_hash,salt) VALUES (?,?,?,?)",
                card,
                username,
                Credentials.hash(password, salt),
                salt
            );
        }
        db.commit();
        return """
        {"registered":true,"username":"%s"}
        """.formatted(username);
    }

    // Linked users and pre-existing customers authenticate through account_logins.
    String authenticateApplicant(Connection db, String username, String password) throws Exception {
        try (
            var statement = db.prepareStatement(
                "SELECT password_hash,salt,JSON_QUOTE(email) AS email_json FROM website_users WHERE username=? AND card IS NULL"
            )
        ) {
            statement.setString(1, username);
            try (var resultSet = statement.executeQuery()) {
                if (!resultSet.next()) return null;
                Validation.check(
                    Credentials.hash(password, resultSet.getString("salt")).equals(
                        resultSet.getString("password_hash")
                    ),
                    "Incorrect username or password"
                );
                return resultSet.getString("email_json");
            }
        }
    }

    String openAccount(Connection db, String username, Properties formData) throws Exception {
        String name = formData.getProperty("name", "");
        String type = formData.getProperty("type", "");
        Validation.check(
            name.matches("[\\p{L}\\p{M} .'-]{2,60}") && !name.isBlank(),
            "Enter a valid name"
        );
        Validation.check(types.contains(type), "Select account type");
        String pin = Credentials.newPin(formData);
        String card = "6042" + String.format(Locale.ROOT, "%012d", random.nextLong(1000000000000L));
        try (
            var statement = db.prepareStatement(
                "SELECT password_hash,salt,email FROM website_users WHERE username=? AND card IS NULL FOR UPDATE"
            )
        ) {
            statement.setString(1, username);
            try (var resultSet = statement.executeQuery()) {
                Validation.check(resultSet.next(), "Session expired");
                Database.update(
                    db,
                    "INSERT INTO accounts(card,name,account_type,pin_hash) VALUES (?,?,?,?)",
                    card,
                    name,
                    type,
                    Credentials.hash(pin, card)
                );
                Database.update(db, "INSERT INTO account_numbers(card) VALUES (?)", card);
                saveApplication(db, formData, card, resultSet.getString("email"));
                Database.update(
                    db,
                    "INSERT INTO account_logins(card,username,password_hash,salt) VALUES (?,?,?,?)",
                    card,
                    username,
                    resultSet.getString("password_hash"),
                    resultSet.getString("salt")
                );
            }
        }
        // Keep only one active password hash after the account is linked.
        Database.update(
            db,
            "UPDATE website_users SET card=?,password_hash=NULL,salt=NULL WHERE username=?",
            card,
            username
        );
        return card;
    }

    private void saveApplication(
        Connection db,
        Properties formData,
        String card,
        String registeredEmail
    ) throws SQLException {
        String form = formData.getProperty("form", "");
        Validation.check(form.matches("[0-9]{8}"), "Invalid application number");
        Validation.check(
            "yes".equals(formData.getProperty("declare")),
            "Please confirm the declaration"
        );
        String services = formData.getProperty("services", "");
        var choices = List.of(
            "ATM card",
            "Internet banking",
            "Mobile banking",
            "Email alerts",
            "Cheque book",
            "E-statement"
        );
        Validation.check(
            services.isEmpty() ||
                (services.length() <= 160 && choices.containsAll(Arrays.asList(services.split(",")))),
            "Invalid service selection"
        );
        String[] fields = {
            "father",
            "dob",
            "gender",
            "email",
            "marital",
            "address",
            "city",
            "postal",
            "state",
            "religion",
            "category",
            "income",
            "education",
            "occupation",
            "pan",
            "aadhaar",
            "senior",
            "existing",
        };
        StringJoiner json = new StringJoiner(",");
        List<Object> args = new ArrayList<>(List.of(form, card, services));
        for (String key : fields) {
            String value = key.equals("email") ? registeredEmail : formData.getProperty(key, "");
            Validation.check(!value.isBlank() && value.length() <= 120, "Check field: " + key);
            json.add("'" + key + "',?");
            args.add(value);
        }
        Validation.check(
            formData.getProperty("postal").matches("[0-9]{6}"),
            "Enter a six-digit postal code"
        );
        Validation.check(
            formData.getProperty("pan").matches("DEMO-[0-9]{4}") &&
                formData.getProperty("aadhaar").matches("DEMO-[0-9]{4}"),
            "Use demo IDs only, like DEMO-1234"
        );
        Database.update(
            db,
            "INSERT INTO applications(form_no,card,services,details) VALUES (?,?,?,JSON_OBJECT(" +
                json +
                "))",
            args.toArray()
        );
    }
}
