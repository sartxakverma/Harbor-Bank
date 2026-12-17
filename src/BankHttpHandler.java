import com.sun.net.httpserver.*;
import java.io.*;
import java.net.URLDecoder;
import java.nio.file.*;
import java.util.Properties;
import static java.nio.charset.StandardCharsets.UTF_8;

/** Translates HTTP requests into form fields and writes the response. */
final class BankHttpHandler implements HttpHandler {
    private final BankService service;

    BankHttpHandler(BankService service) {
        this.service = service;
    }

    @Override
    public void handle(HttpExchange x) throws IOException {
        try (x) {
            String path = x.getRequestURI().getPath();
            int status = 200;
            String mime = "text/plain";
            byte[] body;
            try {
                if (path.equals("/api") && x.getRequestMethod().equals("POST")
                        && "1".equals(x.getRequestHeaders().getFirst("X-Bank"))) {
                    byte[] bytes = x.getRequestBody().readNBytes(16385);
                    Validation.check(bytes.length <= 16384,"Form too large");
                    Properties fields = new Properties();
                    for (String pair : new String(bytes,UTF_8).split("&")) {
                        String[] parts = pair.split("=",2);
                        if (parts.length==2) fields.setProperty(parts[0],parts[0].equals("password") ? URLDecoder.decode(parts[1],UTF_8) : URLDecoder.decode(parts[1],UTF_8).strip());
                    }
                    body = service.execute(fields).getBytes(UTF_8);
                    mime = "application/json";
                } else {
                    mime = switch(path) {
                        case "/", "/admin" -> "text/html";
                        case "/app.js" -> "text/javascript";
                        case "/manrope.woff2" -> "font/woff2";
                        case "/style.css" -> "text/css";
                        default -> throw new IllegalArgumentException("Unknown route");
                    };
                    body = Files.readAllBytes(Path.of("public",mime.equals("text/html")?"index.html":path.substring(1)));
                }
            } catch (IllegalArgumentException e) {
                status = 400;
                body = e.getMessage().getBytes(UTF_8);
            } catch (Exception e) {
                status = 500;
                body = "Unable to process request".getBytes(UTF_8);
            }
            x.getResponseHeaders().set("Content-Type",mime+"; charset=utf-8");
            x.getResponseHeaders().set("X-Content-Type-Options", "nosniff");
            x.getResponseHeaders().set("Referrer-Policy", "no-referrer");
            x.getResponseHeaders().set("Content-Security-Policy",
                    "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
            x.getResponseHeaders().set("Cache-Control","no-store");
            x.sendResponseHeaders(status,body.length);
            x.getResponseBody().write(body);
        }
    }
}
