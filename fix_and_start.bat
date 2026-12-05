@echo off
echo ===================================================
echo     HAYAT CARE - AUTO FIX & START
echo ===================================================
echo.
echo [1/3] Cleaning cache...
npm cache clean --force

echo.
echo [2/3] Installing dependencies (This may take a while)...
call npm install
if %errorlevel% neq 0 (
    echo.
    echo [ERROR] Installation failed. Please check your internet connection.
    pause
    exit /b %errorlevel%
)

echo.
echo [3/3] Starting Expo Server...
echo.
npx expo start -c
pause
