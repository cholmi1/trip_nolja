@echo off
chcp 65001 >nul
where node >nul 2>nul
if errorlevel 1 goto none
node "%~dp0app\link.mjs"
if errorlevel 1 pause
exit /b

rem Node.js is not installed
:none
type "%~dp0app\node.txt"
pause
