import static java.nio.charset.StandardCharsets.UTF_8;

import java.security.*;
import java.sql.Connection;
import java.util.*;
import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;

/** Password and PIN operations. */
final class Credentials {

    static String hash(String pin, String salt) throws GeneralSecurityException {
        var spec = new PBEKeySpec(pin.toCharArray(), salt.getBytes(UTF_8), 210000, 256);
        return HexFormat.of().formatHex(
            SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).getEncoded()
        );
    }

    static String newPin(Properties formData) {
        String value = formData.getProperty("next", "");
        Validation.check(value.matches("[0-9]{6}"), "Choose a six-digit transaction PIN");
        return value;
    }

    static void changePassword(Connection db, String card, String value) throws Exception {
        Validation.check(
            value.length() >= 8 && value.length() <= 128 && !value.isBlank(),
            "Use 8–128 characters for your password"
        );
        String salt = UUID.randomUUID().toString();
        Database.update(
            db,
            "UPDATE account_logins SET password_hash=?,salt=? WHERE card=?",
            hash(value, salt),
            salt,
            card
        );
    }
}
