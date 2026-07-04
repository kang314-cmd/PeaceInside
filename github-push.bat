@echo off
setlocal EnableDelayedExpansion
cd /d "%~dp0"
title PeaceInside GitHub Push

echo.
echo ========================================
echo   PeaceInside - GitHub Push
echo ========================================
echo   Folder: %CD%
echo.

where git >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Git is not installed.
    echo Download: https://git-scm.com/download/win
    echo.
    pause
    exit /b 1
)

if not exist .git (
    echo Initializing git...
    git init
    git branch -M main
)

echo.
set "MSG="
set /p "MSG=Commit message - press Enter for default: "
if "!MSG!"=="" set "MSG=PeaceInside community site"

echo.
echo Adding files...
git add -A

git diff --cached --quiet
if errorlevel 1 (
    git commit -m "!MSG!"
    echo Commit done.
) else (
    echo No changes to commit.
)

echo.
set "TOKEN="
if exist .github-token (
    echo Found .github-token file.
    set /p "USEFILE=Use saved token? Y/n: "
    if /i not "!USEFILE!"=="n" (
        set /p "TOKEN="<.github-token
    )
)

if "!TOKEN!"=="" (
    echo.
    echo Paste your GitHub token - starts with ghp_
    set /p "TOKEN=Token: "
)

if "!TOKEN!"=="" (
    echo.
    echo [ERROR] Token is empty.
    echo Run setup-token.bat first, or paste token here.
    echo.
    pause
    exit /b 1
)

echo.
echo Pushing to GitHub...
git push -u "https://!TOKEN!@github.com/kang314-cmd/PeaceInside.git" main
if errorlevel 1 (
    echo.
    echo [ERROR] Push failed.
    echo - Check token has repo permission
    echo - Create repo at github.com/kang314-cmd/PeaceInside
    echo.
    pause
    exit /b 1
)

echo.
echo ========================================
echo   SUCCESS!
echo   Repo:  https://github.com/kang314-cmd/PeaceInside
echo   Site:  https://kang314-cmd.github.io/PeaceInside/
echo ========================================
echo.
echo GitHub Pages may take 1-3 minutes after first push.
echo If the site does not load, open repo Settings - Pages
echo and set Source to GitHub Actions.

git remote remove origin >nul 2>&1
git remote add origin https://github.com/kang314-cmd/PeaceInside.git

echo.
pause
endlocal
