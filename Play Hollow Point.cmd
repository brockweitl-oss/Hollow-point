@echo off
cd /d "%~dp0"
node tools\playtest\server.cjs --open
if errorlevel 1 pause
