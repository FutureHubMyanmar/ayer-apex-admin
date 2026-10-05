@echo off
chcp 65001 >nul
title Sky Heaven Admin - Stop
color 0E

echo ============================================================
echo            Sky Heaven Admin - Stopping...
echo ============================================================
echo.

docker compose stop
if errorlevel 1 (
    color 0C
    echo [ERROR] ရပ်ရာတွင် ပြဿနာ တက်ပါသည်။
    pause
    exit /b 1
)

echo.
echo App ကို ရပ်လိုက်ပါပြီ။
echo ( ပြန်ဖွင့်ချင်ရင် "start-app.bat" ကို double-click လုပ်ပါ )
echo.
pause
