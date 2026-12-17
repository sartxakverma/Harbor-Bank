import java.sql.*;
import java.util.Locale;
import java.util.UUID;

/** The original setup command reserved ID 1 for the first administrator. */
record AdminAccount(long id, String name, String salt) {
    boolean isOwner() {
        return id == 1;
    }

    static void initialize(Statement sql) throws SQLException {
        sql.execute("""
            CREATE TABLE IF NOT EXISTS bank_admin (
                id BIGINT AUTO_INCREMENT PRIMARY KEY, username VARCHAR(40) NOT NULL UNIQUE,
                password_hash CHAR(64) NOT NULL, salt CHAR(36) NOT NULL
            ) ENGINE=InnoDB""");
        // Upgrade the old two-account schema in place, preserving IDs and passwords.
        try (var column = sql.executeQuery("SHOW COLUMNS FROM bank_admin LIKE 'id'")) {
            if (!column.next() || column.getString("Extra").contains("auto_increment")) return;
        }
        sql.execute("""
            ALTER TABLE bank_admin MODIFY id BIGINT NOT NULL AUTO_INCREMENT,
            ADD UNIQUE KEY admin_username (username)""");
    }

    // The salt distinguishes a recreated login even if MySQL reuses a deleted ID.
    boolean active(Connection db) throws SQLException {
        try (var query = db.prepareStatement(
            "SELECT 1 FROM bank_admin WHERE id=? AND username=? AND salt=? LOCK IN SHARE MODE"
        )) {
            query.setLong(1, id);
            query.setString(2, name);
            query.setString(3, salt);
            try (var row = query.executeQuery()) {
                return row.next();
            }
        }
    }

    static String create(Connection db, String username, String password, String repeat,
                         boolean first) throws Exception {
        String name = username.strip().toLowerCase(Locale.ROOT);
        Validation.check(name.matches("[a-z0-9._]{3,40}"),
            "Use 3–40 letters, digits, dots or underscores");
        Validation.check(!password.isBlank() && password.length() >= 12 && password.length() <= 128,
            "Use 12–128 characters for the admin password");
        Validation.check(password.equals(repeat), "Passwords do not match");
        String salt = UUID.randomUUID().toString();
        try {
            Database.update(db,
                "INSERT INTO bank_admin(id,username,password_hash,salt) VALUES (?,?,?,?)",
                first ? 1L : null, name, Credentials.hash(password, salt), salt);
        } catch (SQLIntegrityConstraintViolationException duplicate) {
            if (duplicate.getErrorCode() != 1062) throw duplicate;
            throw new IllegalArgumentException("That admin username is already taken");
        }
        return name;
    }

    static void remove(Connection db, long id, String username) throws SQLException {
        Validation.check(id > 1, "The super admin cannot be removed");
        try (var query = db.prepareStatement(
            "DELETE FROM bank_admin WHERE id=? AND id>1 AND BINARY username=?"
        )) {
            query.setLong(1, id);
            query.setString(2, username);
            Validation.check(query.executeUpdate() == 1, "Admin no longer available");
        }
    }
}
