import java.security.GeneralSecurityException;

/** One customer for one request. Credential hashes never leave the authentication methods. */
final class CustomerAccount {

    private final String card, profileJson, username, passwordHash, salt;
    private final BankAccount account;
    private String pinHash;

    CustomerAccount(
        String card,
        String profileJson,
        BankAccount account,
        String username,
        String passwordHash,
        String salt,
        String pinHash
    ) {
        this.card = card;
        this.profileJson = profileJson;
        this.account = account;
        this.username = username;
        this.passwordHash = passwordHash;
        this.salt = salt;
        this.pinHash = pinHash;
    }

    String card() {
        return card;
    }

    BankAccount account() {
        return account;
    }

    void verifyPassword(String user, String password) throws GeneralSecurityException {
        Validation.check(
            username.equals(user) && Credentials.hash(password, salt).equals(passwordHash),
            "Incorrect username or password"
        );
    }

    void verifyPin(String submittedCard, String pin, String error) throws GeneralSecurityException {
        Validation.check(
            card.equals(submittedCard) &&
                pin.matches("[0-9]{6}") &&
                Credentials.hash(pin, card).equals(pinHash),
            error
        );
    }

    String changePin(String next) throws GeneralSecurityException {
        String hash = Credentials.hash(next, card);
        Validation.check(!hash.equals(pinHash), "Choose a different six-digit PIN");
        pinHash = hash;
        return hash;
    }

    String dashboard(String token, String history) {
        // MySQL JSON_OBJECT already escaped the customer-provided fields.
        return (
            profileJson.substring(0, profileJson.length() - 1) +
            """
            ,"token":"%s","balance":%d,"history":[%s],"needsPin":%b}
            """.formatted(token, account.balance(), history, pinHash.equals("UNSET"))
        );
    }
}
