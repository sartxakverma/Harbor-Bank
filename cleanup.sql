-- Only remove empty tables from the retired recovery feature.
-- Stop legacy server versions before running this script.
USE harbor_bank;
SET @check_sql = IF(EXISTS(SELECT 1 FROM information_schema.tables
    WHERE table_schema = DATABASE() AND table_name = 'assisted_resets' AND table_type = 'BASE TABLE'),
    'SELECT COUNT(*) INTO @rows_found FROM assisted_resets', 'SET @rows_found = NULL');
PREPARE inspect_table FROM @check_sql;
EXECUTE inspect_table;
DEALLOCATE PREPARE inspect_table;
SELECT 'assisted_resets' AS retired_table, @rows_found AS rows_found;
SET @cleanup_sql = IF(@rows_found = 0, 'DROP TABLE assisted_resets', 'SELECT ''Skipped absent or populated table'' AS result');
PREPARE cleanup_table FROM @cleanup_sql;
EXECUTE cleanup_table;
DEALLOCATE PREPARE cleanup_table;

SET @check_sql = IF(EXISTS(SELECT 1 FROM information_schema.tables
    WHERE table_schema = DATABASE() AND table_name = 'recovery_codes' AND table_type = 'BASE TABLE'),
    'SELECT COUNT(*) INTO @rows_found FROM recovery_codes', 'SET @rows_found = NULL');
PREPARE inspect_table FROM @check_sql;
EXECUTE inspect_table;
DEALLOCATE PREPARE inspect_table;
SELECT 'recovery_codes' AS retired_table, @rows_found AS rows_found;
SET @cleanup_sql = IF(@rows_found = 0, 'DROP TABLE recovery_codes', 'SELECT ''Skipped absent or populated table'' AS result');
PREPARE cleanup_table FROM @cleanup_sql;
EXECUTE cleanup_table;
DEALLOCATE PREPARE cleanup_table;
SHOW TABLES;
