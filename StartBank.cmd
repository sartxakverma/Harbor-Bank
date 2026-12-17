@echo off
setlocal
cd /d "%~dp0"
set "PATH=C:\Program Files\Java\jdk-24\bin;%PATH%"
if not exist lib\mysql-connector-j.jar (
  powershell.exe -NoProfile -Command ^
    "$ErrorActionPreference='Stop';" ^
    "New-Item -ItemType Directory -Force lib | Out-Null;" ^
    "Invoke-WebRequest -UseBasicParsing https://repo.maven.apache.org/maven2/com/mysql/mysql-connector-j/9.3.0/mysql-connector-j-9.3.0.jar -OutFile lib/mysql.tmp;" ^
    "if ((Get-FileHash lib/mysql.tmp).Hash -ne '6C8E6692B521376D89BC5618C16CDEAF8C61854329F4FA25677ED08776C5BB76') { throw 'Connector checksum mismatch' };" ^
    "Move-Item lib/mysql.tmp lib/mysql-connector-j.jar" || goto failed
)
if not exist node_modules\.bin\esbuild.cmd (
  call npm.cmd ci || goto failed
)
call npm.cmd run build || goto failed
javac -encoding UTF-8 -sourcepath src -d out\web src\BankServer.java || goto failed
java -cp "out\web;lib\mysql-connector-j.jar" BankServer %1 || goto failed
exit /b 0
:failed
pause
exit /b 1
