@echo off
setlocal
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\windows\start-team.ps1" -Service stop
if errorlevel 1 pause
endlocal
