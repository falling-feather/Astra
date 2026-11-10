@echo off
chcp 65001 >nul
setlocal
set ASTRA_OPEN_BROWSER=1
"%~dp0node\node.exe" "%~dp0host\windows-host.mjs"
if errorlevel 1 pause
