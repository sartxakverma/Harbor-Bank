START TRANSACTION READ ONLY;
SHOW TABLES;
SELECT COUNT(*) AS accounts, COUNT(n.account_number) AS numbered,
       COUNT(l.username) AS with_login, COUNT(p.form_no) AS with_application,
       SUM(a.balance < 0) AS negative_balances
FROM accounts a LEFT JOIN account_numbers n USING(card)
LEFT JOIN account_logins l USING(card) LEFT JOIN applications p USING(card);
SELECT COUNT(*) AS registrations, SUM(card IS NULL) AS awaiting_application FROM website_users;
SELECT COUNT(*) AS transactions FROM transactions;
SELECT COUNT(*) AS inbox FROM support_messages;
SELECT COUNT(*) AS admin_events FROM admin_events;
SELECT COUNT(*) AS inconsistent_balances FROM accounts a
JOIN transactions t ON t.id=(SELECT MAX(id) FROM transactions WHERE card=a.card)
WHERE a.balance<>t.balance_after;
SELECT COUNT(*) AS possible_test_accounts FROM account_logins l JOIN accounts a USING(card)
WHERE a.name='Demo User' AND l.username REGEXP '^demo[0-9]{8}$';
COMMIT;
