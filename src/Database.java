import java.io.Console;
import java.sql.*;

/** Owns connection settings and initializes the schema once. */
final class Database {

    private final String url, user, password;

    Connection open() throws SQLException {
        return DriverManager.getConnection(url, user, password);
    }

    Database() throws SQLException {
        String user = System.getenv("BANK_DB_USER");
        String password = System.getenv("BANK_DB_PASSWORD");
        Console console = System.console();
        if (console != null && (user == null || password == null)) {
            user = console.readLine("Local MySQL username: ").strip();
            password = new String(console.readPassword("MySQL password: "));
        }
        if (user == null || password == null) throw new IllegalStateException(
            "Run StartBank.cmd in a terminal or set BANK_DB_USER and BANK_DB_PASSWORD in IntelliJ."
        );
        int port = Integer.parseInt(System.getenv().getOrDefault("BANK_DB_PORT", "3306"));
        String schema = System.getenv().getOrDefault("BANK_DB_NAME", "harbor_bank");
        Validation.check(schema.matches("[a-zA-Z0-9_]{1,64}"), "Invalid schema name");
        String host = System.getenv().getOrDefault("BANK_DB_HOST", "127.0.0.1");
        Validation.check(host.matches("[a-zA-Z0-9.-]+"), "Invalid database host");
        String base = "jdbc:mysql://" + host + ":" + port + "/";
        String options = "?sslMode=REQUIRED&connectTimeout=5000";
        this.user = user;
        this.password = password;
        url = base + schema + options;
        if (Boolean.parseBoolean(System.getenv().getOrDefault("BANK_CREATE_DB", "true"))) {
            try (
                Connection db = DriverManager.getConnection(base + options, user, password);
                Statement sql = db.createStatement()
            ) {
                sql.execute("CREATE DATABASE IF NOT EXISTS `" + schema + "` CHARACTER SET utf8mb4");
            }
        }
        try (Connection db = open(); Statement sql = db.createStatement()) {
            sql.execute(
                """
                CREATE TABLE IF NOT EXISTS accounts (
                  card CHAR(16) PRIMARY KEY, name VARCHAR(120) NOT NULL,
                  account_type VARCHAR(32) NOT NULL, pin_hash CHAR(64) NOT NULL,
                  balance BIGINT NOT NULL DEFAULT 0 CHECK (balance >= 0)
                ) ENGINE=InnoDB"""
            );
            sql.execute(
                """
                CREATE TABLE IF NOT EXISTS account_logins (
                  card CHAR(16) PRIMARY KEY,
                  username VARCHAR(40) CHARACTER SET ascii COLLATE ascii_general_ci UNIQUE NOT NULL,
                  password_hash CHAR(64) NOT NULL, salt CHAR(36) NOT NULL,
                  FOREIGN KEY (card) REFERENCES accounts(card)
                ) ENGINE=InnoDB"""
            );
            sql.execute(
                """
                CREATE TABLE IF NOT EXISTS applications (
                  form_no CHAR(8) PRIMARY KEY, card CHAR(16) NOT NULL UNIQUE,
                  details JSON NOT NULL, services VARCHAR(160) NOT NULL,
                  submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                  FOREIGN KEY (card) REFERENCES accounts(card)
                ) ENGINE=InnoDB"""
            );
            sql.execute(
                """
                CREATE TABLE IF NOT EXISTS transactions (
                  id BIGINT AUTO_INCREMENT PRIMARY KEY, card CHAR(16) NOT NULL,
                  created_at VARCHAR(32) NOT NULL, operation VARCHAR(12) NOT NULL,
                  amount BIGINT NOT NULL, balance_after BIGINT NOT NULL,
                  FOREIGN KEY (card) REFERENCES accounts(card), INDEX (card,id)
                ) ENGINE=InnoDB"""
            );
            sql.execute(
                """
                CREATE TABLE IF NOT EXISTS website_users (
                  username VARCHAR(40) CHARACTER SET ascii COLLATE ascii_general_ci PRIMARY KEY,
                  email VARCHAR(120) NOT NULL, password_hash CHAR(64), salt CHAR(36),
                  card CHAR(16) UNIQUE, FOREIGN KEY (card) REFERENCES account_logins(card)
                ) ENGINE=InnoDB"""
            );
            // Keep existing card-based foreign keys intact. Only unnumbered accounts get a number.
            sql.execute(
                """
                CREATE TABLE IF NOT EXISTS account_numbers (
                    account_number BIGINT AUTO_INCREMENT PRIMARY KEY,
                    card CHAR(16) NOT NULL UNIQUE,
                    FOREIGN KEY (card) REFERENCES accounts(card)
                ) ENGINE=InnoDB AUTO_INCREMENT=100000000001"""
            );
            sql.executeUpdate(
                """
                INSERT INTO account_numbers(card)
                SELECT a.card FROM accounts a LEFT JOIN account_numbers n ON n.card=a.card
                WHERE n.card IS NULL ORDER BY a.card"""
            );
            Admin.tables(sql);
            SupportInbox.createTable(sql);
        }
    }

    static void update(Connection db, String sql, Object... params) throws SQLException {
        try (var query = db.prepareStatement(sql)) {
            for (int i = 0; i < params.length; i++) query.setObject(i + 1, params[i]);
            query.executeUpdate();
        }
    }
}
