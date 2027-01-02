@echo off
title TechnoSchool - Smart Offline Content Loader (Paid Classes Only)
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Load-Offline-Content.ps1" -Selection "%~1"
