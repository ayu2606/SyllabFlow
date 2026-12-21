@echo off
setlocal EnableExtensions
title SyllabFlow - AI Academic Tracker
cd /d "%~dp0"

echo ========================================================
echo   SyllabFlow - AI Academic Tracker (SQLite Edition)
echo ========================================================
echo.

where node >nul 2>&1
if errorlevel 1 (
  echo [ERROR] Node.js is not installed or not in PATH.
  echo Install Node.js 22+ from https://nodejs.org/
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo [1/3] Installing dependencies...
  call npm install
  if errorlevel 1 (
    echo [ERROR] npm install failed.
    pause
    exit /b 1
  )
)

set NEED_BUILD=0
if /I "%~1"=="rebuild" set NEED_BUILD=1
if not exist "dist\index.html" set NEED_BUILD=1
if not exist "dist-server\server\index.js" set NEED_BUILD=1

if "%NEED_BUILD%"=="1" (
  echo [2/3] Building frontend and SQLite server...
  call npm run build
  if errorlevel 1 (
    echo [ERROR] Build failed.
    pause
    exit /b 1
  )
)

if not defined PORT set PORT=4173
set "URL=http://localhost:%PORT%"

REM If already running on this port, just open the browser
powershell -NoProfile -Command "try { $r = Invoke-WebRequest -Uri '%URL%/api/health' -UseBasicParsing -TimeoutSec 2; if ($r.StatusCode -eq 200) { exit 0 } else { exit 1 } } catch { exit 1 }" >nul 2>&1
if not errorlevel 1 (
  echo [OK] SyllabFlow is already running at %URL%
  start "" "%URL%"
  exit /b 0
)

echo [3/3] Starting SyllabFlow server on %URL%...
echo Database: %~dp0data\syllabflow.db
echo Keep this window open while using SyllabFlow. Press Ctrl+C to stop.
echo.

REM Open default browser shortly after server starts listening
start "" /b powershell -NoProfile -Command "for ($i=0; $i -lt 30; $i++) { Start-Sleep -Milliseconds 350; try { $r = Invoke-WebRequest -Uri '%URL%/api/health' -UseBasicParsing -TimeoutSec 2; if ($r.StatusCode -eq 200) { Start-Process '%URL%'; break } } catch {} }"

node --disable-warning=ExperimentalWarning dist-server/server/index.js
if errorlevel 1 (
  echo.
  echo [ERROR] Server exited with an error.
  pause
)
