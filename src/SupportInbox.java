import java.sql.*;
import java.util.Properties;

/** Public visitors can submit messages. Only the admin handler can list them. */
final class SupportInbox {

    static void createTable(Statement sql) throws SQLException {
        sql.execute(
            """
            CREATE TABLE IF NOT EXISTS support_messages (
                id BIGINT PRIMARY KEY AUTO_INCREMENT,
                email VARCHAR(120) NOT NULL, subject VARCHAR(100) NOT NULL,
                message TEXT NOT NULL, sent_at BIGINT NOT NULL
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4"""
        );
    }

    static String submit(Connection db, Properties fields) throws SQLException {
        String email = Validation.email(fields.getProperty("email", ""));
        String subject = fields.getProperty("subject", "");
        String message = fields.getProperty("message", "");
        Validation.check(
            !subject.isBlank() && subject.length() <= 100,
            "Enter a subject up to 100 characters"
        );
        Validation.check(
            !message.isBlank() && message.length() <= 1000,
            "Enter a message up to 1,000 characters"
        );
        Database.update(
            db,
            "INSERT INTO support_messages(email,subject,message,sent_at) VALUES (?,?,?,?)",
            email,
            subject,
            message,
            System.currentTimeMillis()
        );
        db.commit();
        return "{\"sent\":true}";
    }
}
