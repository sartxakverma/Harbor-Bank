import java.util.Set;

/** Balance and cash rules for one locked account. No JDBC or HTTP required. */
final class BankAccount {

    private static final long WITHDRAWAL_LIMIT = 10_000;
    private static final Set<String> FAST_CASH = Set.of("100", "500", "1000", "2000", "5000", "10000");
    private long balance;

    BankAccount(long balance) {
        this.balance = balance;
    }

    long balance() {
        return balance;
    }

    // Return the signed amount so the ledger can record the same change.
    long apply(String operation, String amount) {
        Validation.check(Set.of("deposit", "withdraw", "fast").contains(operation), "Unknown action");
        Validation.check(
            amount.matches("[1-9][0-9]{0,8}"),
            "Enter a positive whole rupee amount up to 9 digits"
        );
        long delta = Long.parseLong(amount) * (operation.equals("deposit") ? 1 : -1);
        Validation.check(delta >= -WITHDRAWAL_LIMIT, "Maximum withdrawal is ₹10,000");
        if (operation.equals("fast")) {
            Validation.check(FAST_CASH.contains(amount), "Choose a fast cash amount");
        }
        Validation.check(delta >= -balance, "Insufficient balance");
        balance = Math.addExact(balance, delta);
        return delta;
    }
}
