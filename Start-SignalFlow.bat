@echo off
setlocal
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" (
  where py >nul 2>&1
  if errorlevel 1 (
    python -m venv .venv
  ) else (
    py -3 -m venv .venv
  )
  if errorlevel 1 goto problem
)
".venv\Scripts\python.exe" -c "import flask, werkzeug" >nul 2>&1
if errorlevel 1 (
  ".venv\Scripts\python.exe" -m pip install -r requirements.txt
  if errorlevel 1 goto problem
)
".venv\Scripts\python.exe" launch.py
if errorlevel 1 goto problem
exit /b 0
:problem
echo Check Python 3.10 or later, internet for the first install, and port 5000.
pause
exit /b 1
