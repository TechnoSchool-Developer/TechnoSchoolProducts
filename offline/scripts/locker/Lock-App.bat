@echo off
title TechnoSchool Folder Locker - LOCK
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Lock-App.ps1" -TargetFolder "%~1"
