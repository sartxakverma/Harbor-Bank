import com.sun.net.httpserver.HttpServer;
import java.net.InetSocketAddress;
import java.sql.SQLException;

/** Creates the objects that live for the lifetime of the server. */
public class BankServer {
    public static void main(String[] args) throws Exception {
        Database database;
        try {
            database = new Database();
        } catch (SQLException error) {
            System.err.printf("MySQL startup failed on port %s (error %d, SQLState %s)%n",
                    System.getenv().getOrDefault("BANK_DB_PORT","3306"), error.getErrorCode(), error.getSQLState());
            System.err.println(error.getMessage());
            Throwable cause = error;
            while (cause.getCause() != null) cause = cause.getCause();
            if (cause != error) System.err.println(cause.getMessage());
            switch (error.getErrorCode()) {
                case 1045 -> System.err.println("Check your MySQL username and password using Test Connection in Workbench.");
                case 1044, 1142 -> System.err.println("Check database permissions for the selected schema.");
                default -> System.err.println("Check the MySQL service, port and TLS settings in Workbench.");
            }
            System.exit(1);
            return;
        }
        if(args.length>0 && args[0].equals("--setup-admin")) {
            Admin.setup(database);
            return;
        }
        var env = System.getenv();
        String host = env.getOrDefault("BANK_HTTP_HOST", "127.0.0.1");
        int port = Integer.parseInt(env.getOrDefault("BANK_HTTP_PORT", env.getOrDefault("PORT", "8080")));
        HttpServer server = HttpServer.create(new InetSocketAddress(host, port),0);
        server.createContext("/", new BankHttpHandler(new BankService(database)));
        server.start();
        System.out.println("Harbor Bank listening on " + host + ":" + port);
    }
}
