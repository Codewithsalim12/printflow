@echo off
title Install ScanAurPrint Auto-Start on Windows Boot
cd /d "%~dp0"

echo =======================================================
echo   ScanAurPrint - Auto-Start Setup for Cyber Cafe PC
echo =======================================================
echo.

if not exist "%~dp0bin" mkdir "%~dp0bin"

if not exist "%~dp0PrintFlow-Agent.exe" (
    echo [1/3] Downloading PrintFlow-Agent.exe ^(one-time setup^)...
    powershell -NoProfile -ExecutionPolicy Bypass -Command "[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12; $cfg = Get-Content 'config.json' -Raw | ConvertFrom-Json; if ($cfg.agentExeUrl) { try { Invoke-WebRequest -Uri $cfg.agentExeUrl -OutFile 'PrintFlow-Agent.exe' -UseBasicParsing } catch { Write-Host '[WARN] Could not download PrintFlow-Agent.exe:' $_.Exception.Message } }"
)

if not exist "%~dp0bin\SumatraPDF.exe" (
    echo [2/3] Downloading SumatraPDF.exe ^(one-time setup^)...
    powershell -NoProfile -ExecutionPolicy Bypass -Command "[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12; $cfg = Get-Content 'config.json' -Raw | ConvertFrom-Json; if ($cfg.sumatraExeUrl) { try { Invoke-WebRequest -Uri $cfg.sumatraExeUrl -OutFile 'bin\SumatraPDF.exe' -UseBasicParsing } catch { Write-Host '[WARN] Could not download SumatraPDF.exe:' $_.Exception.Message } }"
)

echo [3/3] Setting up silent background launch every time Windows starts...

set SCRIPT_DIR=%~dp0
set VBS_TARGET=%SCRIPT_DIR%run-silent.vbs
set SHORTCUT_PATH=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\PrintFlow-Agent.lnk

powershell -NoProfile -Command "$ws = New-Object -ComObject WScript.Shell; $s = $ws.CreateShortcut('%SHORTCUT_PATH%'); $s.TargetPath = 'wscript.exe'; $s.Arguments = '\"%VBS_TARGET%\"'; $s.WorkingDirectory = '%SCRIPT_DIR%'; $s.Save()"

if %ERRORLEVEL% equ 0 (
    taskkill /F /IM PrintFlow-Agent.exe >nul 2>nul
    wscript.exe "%VBS_TARGET%"
    echo.
    echo [SUCCESS] ScanAurPrint Agent is now running in the background and will auto-start on boot!
    echo Zero manual clicks needed by shopkeeper in the morning.
) else (
    echo [ERROR] Failed to create startup shortcut.
)

echo.
pause
