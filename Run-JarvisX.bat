@echo off
setlocal
cd /d "%~dp0"
title JarvisX - Setup and Run

where powershell.exe >nul 2>&1
if errorlevel 1 (
  echo [JarvisX] Windows PowerShell was not found.
  echo Please enable Windows PowerShell and try again.
  pause
  exit /b 1
)

powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0Start-JarvisX.ps1"
set "JARVIS_EXIT=%ERRORLEVEL%"
if not "%JARVIS_EXIT%"=="0" (
  echo.
  echo [JarvisX] Startup did not complete. Review the messages above.
  pause
)
exit /b %JARVIS_EXIT%
