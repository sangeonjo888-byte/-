@echo off
setlocal
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\windows\start-team.ps1"
if errorlevel 1 (
  echo.
  echo Dishcovery team servers did not start. Read the error above.
  pause
)
endlocal
