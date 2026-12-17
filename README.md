# Harbor Bank

Harbor Bank is a Java and React banking simulator backed by MySQL. Register, open a demo account, make deposits or withdrawals and review the transaction history. Administrators can look up accounts and manage support messages. Use fictional data.

## Where is Harbor Bank hosted?

- **Website and Java server** — [Render dashboard](https://dashboard.render.com/) → harbor-bank → Environment. Open the [live website](https://harbor-bank.onrender.com/) or [admin login](https://harbor-bank.onrender.com/admin).
- **MySQL database** — [Filess.io](https://filess.io/) → Databases → select the database that matches `BANK_DB_NAME` in Render. Check Overview and Connections for the connection details.
- **Source code** — [Harbor-Bank on GitHub](https://github.com/sartxakverma/Harbor-Bank).

## Manage admins

The first admin (ID 1) is the **super admin**. Existing logins keep their passwords. There is no two-admin limit.

1. Sign in to the [admin panel](https://harbor-bank.onrender.com/admin) with the first account and open **Admins**.
2. To add someone, enter a unique username, type their password twice (12–128 characters) and select **Add admin**.
3. To revoke access, select **Remove admin** next to their name and confirm. Their sessions stop working and the activity log stays intact.

Only the super admin can manage admins. The super admin cannot be removed.

## First admin setup on an empty hosted database

Skip this if an admin already exists. On the first deployment after upgrading, the database user needs permission to alter `bank_admin` to support additional accounts.

1. Open a new PowerShell terminal in IntelliJ at the project root.
2. Run this block and enter the **Filess.io** host, port and database name when asked.

   ```powershell
   $env:BANK_DB_HOST = Read-Host "Filess host"
   $env:BANK_DB_PORT = Read-Host "Filess port"
   $env:BANK_DB_NAME = Read-Host "Filess database name"
   $env:BANK_CREATE_DB = "false"
   $env:BANK_DB_USER = $null
   $env:BANK_DB_PASSWORD = $null
   .\StartBank.cmd --setup-admin
   ```

3. At `Local MySQL username`, enter the **Filess database username**, then its password.
4. Choose a super admin username and enter the password twice (12–128 characters).
5. Close the terminal tab to clear the hosted database settings. Test the new login on the [live admin page](https://harbor-bank.onrender.com/admin).

Keep passwords out of GitHub.

## Project layout

| Folder | Contents |
| --- | --- |
| [src](src) | Java server, banking rules and MySQL access |
| [frontend](frontend) | React components |
| [public](public) | Page template, styles and licensed font |
| [database](database) | Read-only MySQL Workbench queries |
| [tests](tests) | Java model and HTTP integration tests |

## Hosting with Docker Compose

Install Docker with Compose. Copy `.env.example` to `.env` and set a long random BANK_DB_PASSWORD before the first launch. From the project root run

```sh
docker compose up -d --build
docker compose run --rm app --setup-admin
```

Open [Harbor Bank](http://localhost:8080) or [Admin](http://localhost:8080/admin). Compose uses a separate MySQL volume and binds the app to the host loopback address. Stop with `docker compose down`. Keep the volume to retain accounts. Use an HTTPS reverse proxy with access controls for a hosted demo.

For a container platform, deploy the Dockerfile with a pre-created MySQL database and set BANK_DB_HOST, BANK_DB_PORT, BANK_DB_NAME, BANK_DB_USER and BANK_DB_PASSWORD through the provider. The container listens on PORT or 8080. BANK_HTTP_PORT takes precedence. Use a single instance because sessions are in memory. The simulator requires a TLS-capable MySQL server and permission to create tables. It is intended for private demonstrations with fictional data.

## Local prerequisites

Use JDK 24 or 25, Node.js 22 with npm, and MySQL 8. The Windows launcher downloads MySQL Connector/J 9.3.0 from Maven Central if missing and checks the SHA-256 digest. The first build requires internet access.

## Run in IntelliJ

Open this project and use the Terminal tab. Run `.\StartBank.cmd` in PowerShell or double-click StartBank.cmd in Explorer. Enter your local MySQL username and password when prompted. The password is hidden. Leave the terminal open and visit http://127.0.0.1:8080. Stop with Ctrl+C.

Alternatively create an IntelliJ Application configuration for BankServer with src marked as a source root and lib/mysql-connector-j.jar on the classpath. Set BANK_DB_USER and BANK_DB_PASSWORD locally as environment variables. Avoid sharing or committing credentials. The terminal launcher avoids saving your password in IntelliJ settings.

The default MySQL endpoint is 127.0.0.1 port 3306 with TLS required. Set BANK_DB_PORT for a different port. Use an account with CREATE, SELECT, INSERT and UPDATE on harbor_bank.*. The app creates accounts, account_numbers, account_logins, applications, transactions, bank_admin, admin_events, support_messages and website_users on startup. Refresh Schemas in Workbench and run [database/workbench.sql](database/workbench.sql) to inspect them.

## Registration and support

Register with an email, username and matching passwords. Registration signs you in automatically. Choose Open an account and complete all three application pages, including your transaction PIN. You can cancel and return later to start again. Only a successful submission creates a bank account and card. Existing account holders go directly to the dashboard.

Help & suggestions sends a message directly to the administrator’s Inbox in the app. No external email is sent. Sender addresses are unverified. Use fictional contact details and never include passwords or PINs. The server creates support_messages on startup.

In Admin → Inbox, expand a message and select Delete message. After confirmation, the app permanently deletes that message and logs its ID. The MySQL user needs DELETE permission on harbor_bank.support_messages for this operation.

## Website login

Your app login is separate from MySQL. Use fictional details. PAN and Aadhaar accept made-up values in any format. If you have a legacy four-digit PIN, choose Card & PIN and then Using a four-digit PIN? and enter the old card and PIN once to set up the new login. This keeps your existing balance and history.

Sign in to see the balance and select Show card number on the purple card. Every deposit, withdrawal and fast cash transaction requires your six-digit PIN. The withdrawal limit is ₹10,000. Forgot the PIN? Select Change PIN and confirm your username and password to create a replacement. Passwords and PINs are stored as hashes.

## Sign-in and recovery

Choose username plus password or card number plus six-digit PIN. Your dashboard shows the username and lets you reveal your card number. Both identifiers stay fixed.

- Forgot your PIN? Sign in with your username and password, then confirm them under Change PIN.
- Forgot your password? Sign in with your card and PIN, then confirm them under Change password.
- If you lose both sign-in methods, there is currently no reset option. Email OTP is not implemented.

The application uses the registered email from website_users. The server copies it into applications.details when opening the account. Email ownership is not verified.

## Account numbers

Each account has a permanent 12-digit number shown on the dashboard and in the admin directory. On startup MySQL assigns numbers to existing accounts that lack one. New accounts get a number during account opening. Card numbers remain separate and the application reference stays internal.

## Local admin setup

In a fresh IntelliJ terminal using local MySQL settings, run `.\StartBank.cmd --setup-admin` once. Start the server with `.\StartBank.cmd` and open the [local admin page](http://127.0.0.1:8080/admin).

The admin directory lists accounts with a username. Legacy four-digit accounts need to set up their login first. Search by customer name, username, account number or card number. Previous and Next appear only for multiple pages of results (20 per page). Each profile shows registration data, a masked card number, balance, and transaction history. Activity log displays the latest 100 administrator events. Admin sessions expire after ten minutes without a request.

## Java class responsibilities

[AccountRepository](src/AccountRepository.java) reads a locked account on the connection owned by BankService. [CustomerAccount](src/CustomerAccount.java) verifies credentials and contains a BankAccount. The latter applies cash rules independently of the database. CustomerSessions distinguishes an applicant from an account holder. The two sessions authorize different actions.

## Learning Java through a withdrawal

Start with [BankModelTest](tests/BankModelTest.java). Put a breakpoint on the first deposit and use **Step Into** in IntelliJ. Watch the balance change from 500 to 11,000. The next withdrawal of 10,001 should fail even though there is enough money. Look for the line in [BankAccount](src/BankAccount.java) that enforces the limit before changing the balance.

Run the example from PowerShell without MySQL.

```powershell
$env:Path = "C:\Program Files\Java\jdk-24\bin;" + $env:Path
javac -encoding UTF-8 -sourcepath src -d out/model tests/BankModelTest.java
java -cp out/model BankModelTest
```

Follow the same operation through the web app.

1. [BankServer](src/BankServer.java) builds a Database, passes it to BankService, and passes that service to BankHttpHandler. This is **constructor injection**. Each object receives what it needs to do its job.
2. [BankHttpHandler](src/BankHttpHandler.java) implements Java's HttpHandler interface. The HTTP server calls our implementation of handle. This is **polymorphism**.
3. [BankService](src/BankService.java) owns a [CustomerSessions](src/CustomerSessions.java) object and a [RegistrationService](src/RegistrationService.java) object. This is **composition**. For a withdrawal, it looks up the session, loads the account with a database lock and checks the PIN.
4. BankAccount keeps its balance private. Calling apply checks the rules and returns the signed change. This is **encapsulation**. A withdrawal of 500 returns -500.
5. [TransactionRepository](src/TransactionRepository.java) saves the balance and the transaction using the same connection. BankService commits both writes together. If a write throws an exception, execute rolls back the transaction. The next request loads a fresh account from MySQL.

For signup, follow RegistrationService.register, authenticateApplicant and openAccount into saveApplication. [Database](src/Database.java) creates tables and opens connections. [Credentials](src/Credentials.java) handles passwords and PINs. [Admin](src/Admin.java) handles administrator operations. [Validation](src/Validation.java) provides a shared check that throws an exception when a rule fails.

## Development

Run `npm ci` and `npm run build` after a fresh checkout. Start with [frontend/main.jsx](frontend/main.jsx) and [frontend/Dashboard.jsx](frontend/Dashboard.jsx) to read the app. Edit the files in `frontend/` and rebuild after changes.

The browser loads `public/app.js`, a compact bundle of Harbor Bank, React and the icons. Each build replaces this file. The local build also generates `public/app.js.map` so browser developer tools can show the original JSX under Sources. Git ignores both generated files. Docker builds the bundle without the map. Restart the Java server after changing Java files.

Tests run on port 18082. Configure BANK_DB_USER and BANK_DB_PASSWORD in a local terminal for a test server with permissions on harbor_bank_test.*. Tests create demo records there and restart Java to check persistence.

```powershell
$env:Path = "C:\Program Files\Java\jdk-24\bin;" + $env:Path
javac -encoding UTF-8 -sourcepath src -d out/web src/BankServer.java
node tests/integration.mjs
```

## Scope

Educational simulator only. Use fictional details. Account types are labels with the same transaction rules. No real bank connection, identity verification, interest or deposit schedules. Mini statements show all transactions. Service choices are saved as requests only. Sessions expire after 15 minutes of API inactivity. Refreshing requires signing in again.
