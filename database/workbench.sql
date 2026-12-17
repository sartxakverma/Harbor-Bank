-- Run after starting the app with your local MySQL login.
USE harbor_bank;
SELECT account_number, RIGHT(card,4) AS card_last_four, name, account_type, balance FROM accounts JOIN account_numbers USING(card);
SELECT RIGHT(card,4) AS last_four, created_at, operation, amount, balance_after
FROM transactions ORDER BY id DESC LIMIT 100;
SELECT account_number, RIGHT(card,4) AS last_four, services, JSON_UNQUOTE(JSON_EXTRACT(details, '$.email')) AS email, details, submitted_at FROM applications JOIN account_numbers USING(card);
SELECT username, RIGHT(card,4) AS last_four FROM account_logins;
