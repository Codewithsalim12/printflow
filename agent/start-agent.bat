@echo off
title ScanAurPrint Windows Agent v2.0
cd /d "%~dp0"

echo ===================================================
echo   ScanAurPrint Windows Print Spooler (Auto-Starter)
echo ===================================================
echo.

if not exist "%~dp0bin" mkdir "%~dp0bin"

if not exist "%~dp0PrintFlow-Agent.exe" (
    echo Downloading PrintFlow-Agent.exe ^(first-time setup^)...
    powershell -NoProfile -ExecutionPolicy Bypass -Command "[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12; $cfg = Get-Content 'config.json' -Raw | ConvertFrom-Json; if ($cfg.agentExeUrl) { try { Invoke-WebRequest -Uri $cfg.agentExeUrl -OutFile 'PrintFlow-Agent.exe' -UseBasicParsing } catch { Write-Host '[WARN] Could not download PrintFlow-Agent.exe:' $_.Exception.Message } }"
)

if not exist "%~dp0bin\SumatraPDF.exe" (
    echo Downloading SumatraPDF.exe ^(first-time setup^)...
    powershell -NoProfile -ExecutionPolicy Bypass -Command "[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12; $cfg = Get-Content 'config.json' -Raw | ConvertFrom-Json; if ($cfg.sumatraExeUrl) { try { Invoke-WebRequest -Uri $cfg.sumatraExeUrl -OutFile 'bin\SumatraPDF.exe' -UseBasicParsing } catch { Write-Host '[WARN] Could not download SumatraPDF.exe:' $_.Exception.Message } }"
)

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

echo Starting ScanAurPrint Hardware Agent...
node "%~dp0printflow-agent.mjs"
pause
