@echo off
title PrintFlow Windows Agent v2.0
cd /d "%~dp0"

echo ===================================================
echo   PrintFlow Windows Print Spooler (Auto-Starter)
echo ===================================================
echo.

if exist "%~dp0PrintFlow-Agent.exe" (
    echo Starting standalone PrintFlow-Agent.exe...
    "%~dp0PrintFlow-Agent.exe"
    pause
    exit /b 0
)

where node >nul 2>nul
if %ERRORLEVEL% neq 0 (
    echo [INFO] Node.js not found. Attempting automatic LTS install via winget...
    winget install -e --id OpenJS.NodeJS.LTS --accept-package-agreements --accept-source-agreements
    where node >nul 2>nul
    if %ERRORLEVEL% neq 0 (
        echo [ERROR] Please install Node.js LTS from https://nodejs.org and re-run this file.
        pause
        exit /b 1
    )
)

echo Starting PrintFlow Hardware Agent...
node "%~dp0printflow-agent.mjs"
pause
