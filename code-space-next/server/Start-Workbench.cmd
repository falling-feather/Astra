@echo off
chcp 65001 >nul
setlocal
"%~dp0node\node.exe" "%~dp0host\workbench.mjs"
if errorlevel 1 pause
