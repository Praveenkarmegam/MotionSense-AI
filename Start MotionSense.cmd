@echo off
setlocal
cd /d "%~dp0"
title MotionSense AI
echo Starting MotionSense AI. Keep this window open while using the app.
if not exist ".venv\Scripts\python.exe" (
  echo Follow the first-time setup in README.md before running MotionSense.
  pause
  exit /b 1
)
if not exist "frontend\node_modules\vite" (
  call npm.cmd --prefix frontend ci
  if errorlevel 1 goto failed
)
if not exist "ml\data\samples\index.json" (
  ".venv\Scripts\python.exe" -m backend.prepare
  if errorlevel 1 echo Example download failed. You can still upload a CSV.
)
call npm.cmd --prefix frontend run build
if errorlevel 1 goto failed
".venv\Scripts\python.exe" -m backend.local
if errorlevel 1 goto failed
exit /b 0
:failed
echo Check the errors above and the setup section of README.md.
pause
exit /b 1
