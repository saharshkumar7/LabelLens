@echo off
title LabelLens
cd /d "%~dp0"
echo.
echo   LabelLens is starting at http://localhost:8080
echo   Keep this window open while using the app. Close it to stop.
echo.
where python >nul 2>nul
if %errorlevel%==0 (
  start "" http://localhost:8080
  python -m http.server 8080
  goto :eof
)
where py >nul 2>nul
if %errorlevel%==0 (
  start "" http://localhost:8080
  py -m http.server 8080
  goto :eof
)
where npx >nul 2>nul
if %errorlevel%==0 (
  start "" http://localhost:8080
  npx --yes http-server -p 8080 -c-1
  goto :eof
)
echo   Python or Node.js was not found.
echo   You can still double-click index.html (demo labels and photo upload work),
echo   or install Python from https://www.python.org/downloads/
pause
