@echo off
setlocal
set "ROOT=%~dp0"

echo ==================================================
echo  SIBIMA - SISTEM BIMBINGAN MAHASISWA
echo ==================================================
echo.

where node >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Node.js belum ditemukan di PATH.
    echo Tutup dan buka kembali VS Code setelah memasang Node.js.
    pause
    exit /b 1
)

where npm.cmd >nul 2>&1
if errorlevel 1 (
    echo [ERROR] npm.cmd belum ditemukan. Periksa instalasi Node.js.
    pause
    exit /b 1
)

start "SIBIMA Backend - Python 3.14" cmd /k ""%ROOT%backend\start_backend.bat""
start "SIBIMA Frontend - React Vite" cmd /k ""%ROOT%frontend\start_frontend.bat""

echo.
echo Backend dan frontend sedang disiapkan di jendela terminal terpisah.
echo Jika frontend sudah siap, buka http://localhost:5173
timeout /t 8 >nul
start "" http://localhost:5173
