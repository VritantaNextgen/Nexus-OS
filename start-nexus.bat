@echo off
rem Nexus: build the app and open it in your browser (Windows).
rem Needs Python 3.10+ and Node.js 18+ on PATH. Double-click this file, or run it from a terminal.
rem Optional: set ANTHROPIC_API_KEY=sk-ant-... before running to switch on the Tutor tab.
setlocal
cd /d "%~dp0"
set PYTHONUTF8=1
if not defined PORT set PORT=8787

set "PY="
where py >nul 2>nul && set "PY=py -3"
if not defined PY where python >nul 2>nul && set "PY=python"
if not defined PY (
  echo Python 3 was not found. Install it from https://www.python.org/downloads/ and tick "Add python.exe to PATH".
  pause & exit /b 1
)
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js was not found. Install the LTS version from https://nodejs.org/ and run this file again.
  pause & exit /b 1
)

echo Building Nexus...
%PY% tools\build.py
if errorlevel 1 (
  echo The build failed. Scroll up to see why.
  pause & exit /b 1
)

echo.
echo Nexus is running at http://localhost:%PORT%/   (close this window to stop it)
set STATIC_DIR=dist
start "" "http://localhost:%PORT%/"
node server\tutor.mjs
pause
