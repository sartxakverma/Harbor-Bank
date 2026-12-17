import com.sun.net.httpserver.HttpServer;
import java.net.BindException;
import java.net.InetSocketAddress;
import java.sql.SQLException;

/** Creates the objects that live for the lifetime of the server. */
public class BankServer {

    public static void main(String[] args) throws Exception {
        Database database;
        try {
            database = new Database();
        } catch (SQLException error) {
            System.err.printf(
                "MySQL startup failed on port %s (error %d, SQLState %s)%n",
                System.getenv().getOrDefault("BANK_DB_PORT", "3306"),
                error.getErrorCode(),
                error.getSQLState()
            );
            System.err.println(error.getMessage());
            Throwable cause = error;
            while (cause.getCause() != null) cause = cause.getCause();
            if (cause != error) System.err.println(cause.getMessage());
            switch (error.getErrorCode()) {
                case 1045 -> System.err.println(
                    "Check your MySQL username and password using Test Connection in Workbench."
                );
                case 1044, 1142 -> System.err.println(
                    "Check database permissions for the selected schema."
                );
                default -> System.err.println(
                    "Check the MySQL service, port and TLS settings in Workbench."
                );
            }
            System.exit(1);
            return;
        }
        if (args.length > 0 && (args[0].equals("--setup-admin") || args[0].equals("--add-admin"))) {
            Admin.setup(database, args[0].equals("--add-admin"));
            return;
        }
        var env = System.getenv();
        String host = env.getOrDefault("BANK_HTTP_HOST", "127.0.0.1");
        int port = Integer.parseInt(
            env.getOrDefault("BANK_HTTP_PORT", env.getOrDefault("PORT", "8080"))
        );
        HttpServer server;
        try {
            server = HttpServer.create(new InetSocketAddress(host, port), 0);
        } catch (BindException error) {
            System.err.println("Harbor Bank could not bind to " + host + ":" + port + ".");
            String browserHost = host.equals("0.0.0.0") ? "localhost" : host;
            System.err.println(
                "If Harbor Bank is already running, open http://" + browserHost + ":" + port
            );
            System.err.println(
                "To restart, press Ctrl+C in the original terminal first. To change ports, set BANK_HTTP_PORT."
            );
            System.exit(1);
            return;
        }
        server.createContext("/", new BankHttpHandler(new BankService(database)));
        server.start();
        System.out.println("Harbor Bank listening on " + host + ":" + port);
    }
}
