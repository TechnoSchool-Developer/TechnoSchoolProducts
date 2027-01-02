@echo off
title TechnoSchool — One-Time School PC Setup
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Setup-School-PC.ps1" -BaseFolder "%~1"
