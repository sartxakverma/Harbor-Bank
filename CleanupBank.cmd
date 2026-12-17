@echo off
setlocal
cd /d "%~dp0"
if not exist out mkdir out
set /p "DB_LOGIN=Local MySQL username: "
if not defined DB_LOGIN exit /b 1
"C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe" --host=127.0.0.1 --ssl-mode=REQUIRED --user="%DB_LOGIN%" --password --database=harbor_bank < cleanup.sql > out\database-cleanup.txt
if errorlevel 1 exit /b 1
type out\database-cleanup.txt
