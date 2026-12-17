import java.io.Console;
import java.sql.*;
import java.util.*;

final class Admin {

    private record Login(AdminAccount account, long expires) {}

    private static final Map<String, Login> logins = new HashMap<>();
    private static final Deque<Long> failures = new ArrayDeque<>();
    private static final long TEN_MINUTES = 600_000L;

    static void tables(Statement sql) throws SQLException {
        AdminAccount.initialize(sql);
        sql.execute(
            """
            CREATE TABLE IF NOT EXISTS admin_events (
                id BIGINT AUTO_INCREMENT PRIMARY KEY, event_time BIGINT NOT NULL,
                actor VARCHAR(40) NOT NULL, action_name VARCHAR(60) NOT NULL, last_four CHAR(4)
            ) ENGINE=InnoDB"""
        );
    }

    static void setup(Database database, boolean addingAdmin) throws Exception {
        Console console = System.console();
        if (console == null) throw new IllegalStateException(
            "Run the admin command in an interactive terminal."
        );
        try (
            Connection db = database.open();
            Statement s = db.createStatement();
            ResultSet row = s.executeQuery("SELECT id, username FROM bank_admin ORDER BY id")
        ) {
            boolean hasAdmin = row.next();
            if (hasAdmin && !addingAdmin) {
                console.printf("Administrator already configured. Use the Admins tab to add another login.%n");
                return;
            }
            String owner = null;
            if (addingAdmin) {
                if (!hasAdmin || row.getInt("id") != 1) {
                    console.printf("Create the first administrator with --setup-admin first.%n");
                    return;
                }
                owner = row.getString("username");
                String current = new String(console.readPassword("First administrator password: "));
                verify(db, owner, current, System.currentTimeMillis());
            }
            String username = console.readLine("New admin username: ");
            String password = new String(console.readPassword("New admin password (12–128 characters): "));
            String repeat = new String(console.readPassword("Repeat password: "));
            db.setAutoCommit(false);
            String name = AdminAccount.create(db, username, password, repeat, !addingAdmin);
            if (addingAdmin) audit(db, owner, "Added admin: " + name, null);
            db.commit();
            console.printf("Administrator created. Open /admin to sign in.%n");
        }
    }

    private static void audit(
        Connection db,
        String actor,
        String event,
        String card
    ) throws SQLException {
        Database.update(
            db,
            "INSERT INTO admin_events(event_time,actor,action_name,last_four) VALUES (?,?,?,?)",
            System.currentTimeMillis(),
            actor,
            event,
            card == null ? null : card.substring(12)
        );
    }

    private static AdminAccount verify(Connection db, String name, String password, long now) throws Exception {
        while (!failures.isEmpty() && failures.peek() < now - 60_000) failures.remove();
        Validation.check(failures.size() < 5, "Too many failed checks. Try again in one minute.");
        try (var query = db.prepareStatement(
            "SELECT id, username, password_hash, salt FROM bank_admin WHERE username=?"
        )) {
            query.setString(1, name);
            try (var row = query.executeQuery()) {
                boolean found = row.next();
                String salt = found ? row.getString("salt") : UUID.randomUUID().toString();
                String hash = Credentials.hash(password, salt);
                if (found && name.equals(row.getString("username")) && hash.equals(row.getString("password_hash"))) {
                    return new AdminAccount(row.getLong("id"), name, salt);
                }
            }
        }
        failures.add(now);
        throw new IllegalArgumentException("Incorrect admin credentials");
    }

    // Each query returns JSON_OBJECT as its first column, so MySQL escapes profile text.
    private static String rows(Connection db, String sql, Object... args) throws SQLException {
        var json = new StringJoiner(",", "[", "]");
        try (var statement = db.prepareStatement(sql)) {
            for (int i = 0; i < args.length; i++) statement.setObject(i + 1, args[i]);
            try (var resultSet = statement.executeQuery()) {
                while (resultSet.next()) json.add(resultSet.getString(1));
            }
        }
        return json.toString();
    }

    static String handle(Connection db, Properties formData, String op, String token) throws Exception {
        long now = System.currentTimeMillis();
        logins.values().removeIf(l -> l.expires <= now);
        String password = formData.getProperty("password", "");
        if (op.equals("adminLogin")) {
            String name = formData.getProperty("username", "").toLowerCase(Locale.ROOT);
            AdminAccount account = verify(db, name, password, now);
            String key = UUID.randomUUID().toString();
            audit(db, name, "Signed in", null);
            db.commit();
            logins.put(key, new Login(account, now + TEN_MINUTES));
            return "{\"token\":\"" + key + "\",\"superAdmin\":" + account.isOwner() + "}";
        }
        Login login = logins.get(token);
        Validation.check(login != null, "Admin session expired");
        AdminAccount account = login.account;
        Validation.check(account.active(db), "Admin session expired");
        String actor = account.name();
        String result;
        String card = null;
        if (op.equals("adminDetail")) {
            try (
                var statement = db.prepareStatement(
                    "SELECT card FROM account_logins WHERE username=? FOR UPDATE"
                )
            ) {
                statement.setString(1, formData.getProperty("customer", ""));
                try (var resultSet = statement.executeQuery()) {
                    Validation.check(resultSet.next(), "Customer unavailable");
                    card = resultSet.getString(1);
                }
            }
        }
        switch (op) {
            case "adminLogout" -> {
                logins.remove(token);
                audit(db, actor, "Signed out", null);
                db.commit();
                return "{}";
            }
            case "adminMembers", "adminAdd", "adminRemove" -> {
                Validation.check(account.isOwner(), "Only the super admin can manage admins");
                String username = formData.getProperty("username", "");
                if (op.equals("adminAdd")) {
                    String name = AdminAccount.create(db, username, password,
                        formData.getProperty("confirm", ""), false);
                    audit(db, actor, "Added admin: " + name, null);
                } else if (op.equals("adminRemove")) {
                    long id = Long.parseLong(formData.getProperty("id", "0"));
                    AdminAccount.remove(db, id, username);
                    audit(db, actor, "Removed admin: " + username, null);
                }
                String members = rows(db, """
                    SELECT JSON_OBJECT('id', CAST(id AS CHAR), 'username', username)
                    FROM bank_admin ORDER BY id""");
                result = "{\"rows\":" + members + "}";
            }
            case "adminList" -> {
                String text = formData.getProperty("search", "");
                int offset = Integer.parseInt(formData.getProperty("offset", "0"));
                Validation.check(offset >= 0, "Invalid page");
                String list = rows(
                    db,
                    """
                    SELECT JSON_OBJECT('name',a.name,'username',l.username,'last',RIGHT(a.card,4),
                    'accountNumber',CAST(n.account_number AS CHAR),
                        'type',a.account_type,'balance',a.balance)
                    FROM accounts a JOIN account_logins l USING(card) JOIN account_numbers n USING(card)
                    WHERE LOCATE(?,a.name)>0 OR LOCATE(?,l.username)>0 OR LOCATE(?,a.card)>0
                       OR LOCATE(?,CAST(n.account_number AS CHAR))>0
                    ORDER BY l.username LIMIT 21 OFFSET ?""",
                    text,
                    text,
                    text.replace(" ", ""),
                    text.replace(" ", ""),
                    offset
                );
                String stats = rows(
                    db,
                    """
                    SELECT JSON_OBJECT('count',COUNT(*),'total',COALESCE(SUM(a.balance),0))
                    FROM accounts a JOIN account_logins l USING(card)"""
                );
                result = "{\"rows\":" + list + ",\"stats\":" + stats + "}";
            }
            case "adminDetail" -> {
                String info = rows(
                    db,
                    """
                    SELECT JSON_OBJECT('name',a.name,'username',l.username,'last',RIGHT(a.card,4),
                    'accountNumber',CAST(n.account_number AS CHAR),
                    'balance',a.balance,'type',a.account_type,'details',p.details,
                    'services',p.services)
                    FROM accounts a JOIN account_logins l USING(card) JOIN account_numbers n USING(card) LEFT JOIN applications p USING(card)
                    WHERE a.card=?""",
                    card
                );
                result =
                    "{\"rows\":" +
                    info +
                    ",\"history\":[" +
                    TransactionRepository.history(db, card) +
                    "]}";
                audit(db, actor, "Viewed profile", card);
            }
            case "adminInbox", "adminDeleteMessage" -> {
                int offset = Integer.parseInt(formData.getProperty("offset", "0"));
                Validation.check(offset >= 0, "Invalid page");
                if (op.equals("adminDeleteMessage")) {
                    long id = Long.parseLong(formData.getProperty("id", "0"));
                    Validation.check(id > 0, "Invalid message number");
                    try (
                        var statement = db.prepareStatement("DELETE FROM support_messages WHERE id=?")
                    ) {
                        statement.setLong(1, id);
                        Validation.check(
                            statement.executeUpdate() == 1,
                            "Message no longer available. Refresh the inbox."
                        );
                    }
                    audit(db, actor, "Deleted inbox message #" + id, null);
                    if (offset > 0) {
                        try (
                            var statement = db.createStatement();
                            var count = statement.executeQuery("SELECT COUNT(*) FROM support_messages")
                        ) {
                            count.next();
                            if (count.getLong(1) <= offset) offset = Math.max(0, offset - 20);
                        }
                    }
                }
                String messages = rows(
                    db,
                    """
                    SELECT JSON_OBJECT('id',id,'email',email,'subject',subject,'message',message,'time',sent_at)
                    FROM support_messages ORDER BY id DESC LIMIT 21 OFFSET ?""",
                    offset
                );
                result = "{\"offset\":" + offset + ",\"rows\":" + messages + "}";
            }
            case "adminAudit" -> {
                String events = rows(
                    db,
                    """
                    SELECT JSON_OBJECT('time',event_time,'actor',actor,'action',action_name,'last',last_four)
                    FROM admin_events ORDER BY id DESC LIMIT 100"""
                );
                result = "{\"rows\":" + events + "}";
            }
            default -> throw new IllegalArgumentException("Unknown admin action");
        }
        db.commit();
        logins.put(token, new Login(account, now + TEN_MINUTES));
        return result;
    }
}
