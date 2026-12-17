-- Run these read-only queries in MySQL Workbench after starting Harbor Bank.
USE harbor_bank;

-- Customer balances and the last four digits of each card.
SELECT account_number, RIGHT(card, 4) AS card_last_four, name, account_type, balance
FROM accounts
JOIN account_numbers USING (card);

-- Most recent transactions across all accounts.
SELECT RIGHT(card, 4) AS last_four, created_at, operation, amount, balance_after
FROM transactions
ORDER BY id DESC
LIMIT 100;

SELECT account_number, RIGHT(card, 4) AS last_four, services,
       JSON_UNQUOTE(JSON_EXTRACT(details, '$.email')) AS email,
       details, submitted_at
FROM applications
JOIN account_numbers USING (card);

SELECT username, RIGHT(card, 4) AS last_four
FROM account_logins;
