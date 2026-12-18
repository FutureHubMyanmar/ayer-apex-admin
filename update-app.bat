@echo off
setlocal
title Ayer Apex Admin - Update
set "appRoot=C:\sky-haven-admin"
if not exist "%appRoot%\scripts\update-log.ps1" (
    echo Cannot find "%appRoot%\scripts\update-log.ps1"
    if /i not "%~1"=="-Check" pause
    exit /b 1
)
cd /d "%appRoot%" || exit /b 1
set "updateMode="
if /i "%~1"=="-Check" set "updateMode=-Check"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%appRoot%\scripts\update-log.ps1" %updateMode%
set "result=%errorlevel%"
if /i not "%~1"=="-Check" pause
exit /b %result%
