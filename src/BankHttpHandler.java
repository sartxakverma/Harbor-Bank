import static java.nio.charset.StandardCharsets.UTF_8;

import com.sun.net.httpserver.*;
import java.io.*;
import java.net.URLDecoder;
import java.nio.file.*;
import java.util.Properties;

/** Translates HTTP requests into form fields and writes the response. */
final class BankHttpHandler implements HttpHandler {

    private final BankService service;

    BankHttpHandler(BankService service) {
        this.service = service;
    }

    @Override
    public void handle(HttpExchange exchange) throws IOException {
        try (exchange) {
            String path = exchange.getRequestURI().getPath();
            int status = 200;
            String mime = "text/plain";
            byte[] body;
            try {
                if (
                    path.equals("/api") &&
                    exchange.getRequestMethod().equals("POST") &&
                    "1".equals(exchange.getRequestHeaders().getFirst("X-Bank"))
                ) {
                    byte[] bytes = exchange.getRequestBody().readNBytes(16385);
                    Validation.check(bytes.length <= 16384, "Form too large");
                    body = service.execute(parseForm(bytes)).getBytes(UTF_8);
                    mime = "application/json";
                } else {
                    mime = switch (path) {
                        case "/", "/admin" -> "text/html";
                        case "/app.js" -> "text/javascript";
                        case "/app.js.map" -> "application/json";
                        case "/manrope.woff2" -> "font/woff2";
                        case "/style.css" -> "text/css";
                        case "/favicon.ico" -> "image/x-icon";
                        case "/harbor.png", "/harbor-preview.png" -> "image/png";
                        default -> throw new IllegalArgumentException("Unknown route");
                    };
                    body = Files.readAllBytes(
                        Path.of("public", mime.equals("text/html") ? "index.html" : path.substring(1))
                    );
                }
            } catch (IllegalArgumentException e) {
                status = 400;
                body = e.getMessage().getBytes(UTF_8);
            } catch (Exception e) {
                status = 500;
                body = "Unable to process request".getBytes(UTF_8);
            }
            exchange.getResponseHeaders().set("Content-Type", mime + "; charset=utf-8");
            exchange.getResponseHeaders().set("X-Content-Type-Options", "nosniff");
            exchange.getResponseHeaders().set("Referrer-Policy", "no-referrer");
            exchange
                .getResponseHeaders()
                .set(
                    "Content-Security-Policy",
                    "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"
                );
            exchange.getResponseHeaders().set("Cache-Control", "no-store");
            exchange.sendResponseHeaders(status, body.length);
            exchange.getResponseBody().write(body);
        }
    }

    private static Properties parseForm(byte[] bytes) {
        Properties fields = new Properties();
        for (String pair : new String(bytes, UTF_8).split("&")) {
            String[] parts = pair.split("=", 2);
            if (parts.length != 2) continue;

            String key = URLDecoder.decode(parts[0], UTF_8);
            String value = URLDecoder.decode(parts[1], UTF_8);
            // Spaces at either end of a password are significant.
            fields.setProperty(key, (key.equals("password") || key.equals("confirm")) ? value : value.strip());
        }
        return fields;
    }
}
