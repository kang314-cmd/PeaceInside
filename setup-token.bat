@echo off
cd /d "%~dp0"
title Setup GitHub Token

echo.
echo ========================================
echo   Save GitHub Token
echo ========================================
echo.
echo 1. Copy your GitHub Personal Access Token
echo 2. Paste below and press Enter
echo.

set "TOKEN="
set /p "TOKEN=Token: "

if "%TOKEN%"=="" (
    echo.
    echo [ERROR] Token is empty.
    pause
    exit /b 1
)

> .github-token echo %TOKEN%

echo.
echo Saved to .github-token
echo Now run github-push.bat
echo.
pause
