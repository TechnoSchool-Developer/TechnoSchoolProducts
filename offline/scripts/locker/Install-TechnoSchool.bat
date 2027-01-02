@echo off
title TechnoSchool - One-Click School PC Installer
echo ============================================================
echo   TechnoSchool - One-Click School PC Installer
echo ============================================================
echo.

REM Ensure Administrator permission once for the whole setup
net session >nul 2>&1
if %errorLevel% neq 0 (
    echo Requesting Administrator permission...
    powershell -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
    exit /b
)

set "BASE=%~dp0"
set "SETUP_EXE=%BASE%TechnoSchool-Setup.exe"
set "LOADER_PS1=%BASE%Load-Offline-Content.ps1"
set "APP_EXE=C:\Program Files\TechnoSchool\TechnoSchool.exe"

if not exist "%SETUP_EXE%" (
    echo ERROR: TechnoSchool-Setup.exe not found next to this file!
    pause
    exit /b 1
)

if not exist "%LOADER_PS1%" (
    echo ERROR: Load-Offline-Content.ps1 not found next to this file!
    pause
    exit /b 1
)

echo [Step 1 of 3] Installing TechnoSchool App...
start /wait "" "%SETUP_EXE%" /S
if not exist "%APP_EXE%" (
    echo Silent install did not finish. Opening Setup wizard...
    start /wait "" "%SETUP_EXE%"
)

if not exist "%APP_EXE%" (
    echo ERROR: Installation was cancelled or failed.
    pause
    exit /b 1
)

echo.
echo [Step 2 of 3] Loading ONLY paid classes and locking content folder...
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%LOADER_PS1%"

echo.
echo [Step 3 of 3] Opening TechnoSchool...
start "" "%APP_EXE%"
echo.
echo Done! Enter the school's Activation Code in the app, then unplug your USB drive.
exit /b 0
