import java.sql.*;
import java.time.Instant;
import java.util.StringJoiner;

/** Writes balance and ledger entries on the same connection. */
final class TransactionRepository {

    static void recordChange(
        Connection db,
        String card,
        String op,
        long delta,
        long balance
    ) throws SQLException {
        Database.update(db, "UPDATE accounts SET balance=? WHERE card=?", balance, card);
        Database.update(
            db,
            "INSERT INTO transactions(card,created_at,operation,amount,balance_after) VALUES (?,?,?,?,?)",
            card,
            Instant.now().toString(),
            op,
            delta,
            balance
        );
    }

    static String history(Connection db, String card) throws SQLException {
        var rows = new StringJoiner(",");
        try (
            var query = db.prepareStatement(
                """
                SELECT created_at, amount, balance_after, operation FROM transactions
                WHERE card=? ORDER BY id DESC"""
            )
        ) {
            query.setString(1, card);
            try (var resultSet = query.executeQuery()) {
                while (resultSet.next())
                    rows.add(
                        "[\"" +
                            Instant.parse(resultSet.getString(1)) +
                            "\"," +
                            resultSet.getLong(2) +
                            "," +
                            resultSet.getLong(3) +
                            ",\"" +
                            resultSet.getString(4) +
                            "\"]"
                    );
            }
        }
        return rows.toString();
    }
}
