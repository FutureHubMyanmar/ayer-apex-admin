@echo off
chcp 65001 >nul
title Sky Heaven Admin - Launcher
color 0A

echo ============================================================
echo            Sky Heaven Admin - Starting...
echo ============================================================
echo.

REM --- Step 1: Docker Desktop ရှိမရှိ စစ်ဆေးခြင်း ---
docker --version >nul 2>&1
if errorlevel 1 (
    color 0C
    echo [ERROR] Docker Desktop ကို ရှာမတွေ့ပါ။
    echo.
    echo  1. https://www.docker.com/products/docker-desktop/ မှ install လုပ်ပါ။
    echo  2. Docker Desktop ကို ဖွင့်ပြီး run နေမှ ဒီ file ကို ပြန်ဖွင့်ပါ။
    echo.
    pause
    exit /b 1
)

REM --- Step 2: Docker Desktop run နေမနေ စစ်ဆေးခြင်း ---
docker info >nul 2>&1
if errorlevel 1 (
    color 0E
    echo [WARNING] Docker Desktop ပွင့်နေပေမဲ့ ready မဖြစ်သေးပါ။
    echo Docker Desktop ကို ဖွင့်ပြီး icon အစိမ်းရောင်ဖြစ်မှ ပြန်ကြိုးစားပါ။
    echo.
    pause
    exit /b 1
)

REM --- Step 3: Shared network ဆောက်ခြင်း (မရှိသေးရင်သာ) ---
docker network inspect fh_sh_shared_network >nul 2>&1
if errorlevel 1 (
    echo [INFO] Network 'fh_sh_shared_network' ဆောက်နေသည်...
    docker network create fh_sh_shared_network >nul
)

REM --- Step 4: App ကို build + run ---
echo [INFO] App ကို စတင်နေသည်... (ပထမအကြိမ်ဆို ခဏစောင့်ပါ)
echo.
docker compose up -d --build
if errorlevel 1 (
    color 0C
    echo.
    echo [ERROR] App စတင်ရာတွင် ပြဿနာ တက်ပါသည်။ အထက်က log ကို ကြည့်ပါ။
    echo   ( .env file ရှိမရှိ စစ်ပါ )
    echo.
    pause
    exit /b 1
)

REM --- Step 5: Browser ဖွင့်ခြင်း ---
echo.
echo ============================================================
echo   App စတင်ပြီးပါပြီ။  Browser ဖွင့်နေသည်...
echo   URL:  http://localhost:3001
echo ============================================================
timeout /t 3 >nul
start http://localhost:3001

echo.
echo  App ကို ရပ်ချင်ရင် "stop-app.bat" ကို double-click လုပ်ပါ။
echo.
pause
