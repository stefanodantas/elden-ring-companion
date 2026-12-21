@echo off
cd /d "%~dp0"
echo Applying Elden Ring Companion v1.4 patch...
where py >nul 2>nul
if %errorlevel%==0 (
  py apply_v14_patch.py
) else (
  python apply_v14_patch.py
)
echo.
pause
