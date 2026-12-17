/** Run directly with Java 24. No database or test framework required. */
public class BankModelTest {

    public static void main(String[] args) {
        BankAccount account = new BankAccount(500);
        expect(account.apply("deposit", "10500") == 10500);
        expect(account.balance() == 11000);
        rejects(() -> account.apply("withdraw", "10001"));
        rejects(() -> account.apply("fast", "150"));
        rejects(() -> account.apply("deposit", "0"));
        expect(account.balance() == 11000);
        expect(account.apply("withdraw", "10000") == -10000);
        expect(account.apply("fast", "500") == -500);
        rejects(() -> account.apply("withdraw", "501"));
        expect(account.balance() == 500);

        CustomerSessions sessions = new CustomerSessions();
        sessions.refresh("a", "first", 0);
        sessions.refresh("b", "second", 100);
        sessions.expire(900_000);
        rejects(() -> sessions.requireCard("a"));
        expect(sessions.requireCard("b").equals("second"));
        sessions.revoke("second");
        rejects(() -> sessions.requireCard("b"));
        System.out.println("Account and session tests passed.");
    }

    private static void expect(boolean condition) {
        if (!condition) throw new AssertionError("Unexpected result");
    }

    private static void rejects(Runnable action) {
        try {
            action.run();
        } catch (IllegalArgumentException expected) {
            return;
        }
        throw new AssertionError("Expected validation to reject this action");
    }
}
