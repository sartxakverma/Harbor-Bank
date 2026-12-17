import java.util.*;

/** Keeps customer sessions in memory. BankService serializes access. */
final class CustomerSessions {

    private record Session(String card, long expires) {}

    private final Map<String, Session> sessions = new HashMap<>();

    // Website sessions cannot authorize balance queries or transactions.
    private record Applicant(String username, long expires) {}

    private final Map<String, Applicant> applicants = new HashMap<>();
    private static final long TIMEOUT_MS = 15 * 60 * 1000L;

    void expire(long now) {
        applicants.values().removeIf(user -> user.expires() <= now);
        sessions.values().removeIf(session -> session.expires() <= now);
    }

    String startApplication(String username, long now) {
        String token = UUID.randomUUID().toString();
        applicants.put(token, new Applicant(username, now + TIMEOUT_MS));
        return token;
    }

    String requireApplicant(String token) {
        Applicant user = applicants.get(token);
        Validation.check(user != null, "Session expired");
        return user.username();
    }

    void finishApplication(String username) {
        applicants.values().removeIf(user -> user.username().equals(username));
    }

    String requireCard(String token) {
        Session session = sessions.get(token);
        Validation.check(session != null, "Session expired");
        return session.card();
    }

    void refresh(String token, String card, long now) {
        sessions.put(token, new Session(card, now + TIMEOUT_MS));
    }

    void logout(String token) {
        applicants.remove(token);
        sessions.remove(token);
    }

    void revoke(String card) {
        sessions.values().removeIf(session -> session.card().equals(card));
    }
}
