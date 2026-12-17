-- Optional, for existing Harbor Bank installations only. Stop old servers first.
USE harbor_bank;

SELECT COUNT(*) INTO @legacy FROM information_schema.tables
 WHERE table_schema=DATABASE() AND table_name='recovery_codes';
SET @statement=IF(@legacy=1,'RENAME TABLE recovery_codes TO archived_recovery_codes','SELECT 1');
PREPARE archive_table FROM @statement;
EXECUTE archive_table;
DEALLOCATE PREPARE archive_table;

SELECT COUNT(*) INTO @legacy FROM information_schema.tables
 WHERE table_schema=DATABASE() AND table_name='assisted_resets';
SET @statement=IF(@legacy=1,'RENAME TABLE assisted_resets TO archived_assisted_resets','SELECT 1');
PREPARE archive_table FROM @statement;
EXECUTE archive_table;
DEALLOCATE PREPARE archive_table;
