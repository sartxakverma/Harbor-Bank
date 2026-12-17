/** Shared precondition for user-facing validation messages. */
final class Validation {

    static String email(String value) {
        check(
            value.length() <= 120 && value.matches("[^\\s@]+@[^\\s@]+[.][^\\s@]+"),
            "Enter a valid email address"
        );
        return value;
    }

    static void check(boolean ok, String message) {
        if (!ok) throw new IllegalArgumentException(message);
    }
}
