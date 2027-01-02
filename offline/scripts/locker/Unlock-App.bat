@echo off
title TechnoSchool Folder Locker - UNLOCK
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Unlock-App.ps1" -TargetFolder "%~1"
