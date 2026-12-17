import java.sql.Connection;
import java.sql.SQLException;

/** All reads use the same transaction as the subsequent balance or PIN update. */
final class AccountRepository {

    private final Connection db;

    AccountRepository(Connection db) {
        this.db = db;
    }

    CustomerAccount byUsername(String username) throws SQLException {
        return load("l.username = ?", username, "Incorrect username or password");
    }

    CustomerAccount byCard(String card) throws SQLException {
        return load("a.card = ?", card, "Incorrect card number or PIN");
    }

    private CustomerAccount load(String condition, String value, String error) throws SQLException {
        String sql =
            """
            SELECT a.card, a.balance, a.pin_hash, l.username, l.password_hash, l.salt,
                   JSON_OBJECT('card',a.card,'accountNumber',CAST(n.account_number AS CHAR),
                               'name',a.name,'username',l.username,'type',a.account_type) AS profile
            FROM accounts a
            JOIN account_numbers n USING(card)
            JOIN account_logins l USING(card)
            WHERE
            """ +
            condition +
            " FOR UPDATE";
        try (var query = db.prepareStatement(sql)) {
            query.setString(1, value);
            try (var row = query.executeQuery()) {
                Validation.check(row.next(), error);
                return new CustomerAccount(
                    row.getString("card"),
                    row.getString("profile"),
                    new BankAccount(row.getLong("balance")),
                    row.getString("username"),
                    row.getString("password_hash"),
                    row.getString("salt"),
                    row.getString("pin_hash")
                );
            }
        }
    }

    void savePin(String card, String newHash) throws SQLException {
        Database.update(db, "UPDATE accounts SET pin_hash=? WHERE card=?", newHash, card);
    }
}
