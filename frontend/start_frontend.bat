@echo off
setlocal
cd /d "%~dp0"

echo ==================================================
echo  SIBIMA - FRONTEND
echo ==================================================
echo.

where node >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Node.js tidak ditemukan di PATH.
    echo Tutup dan buka kembali VS Code setelah memasang Node.js.
    pause
    exit /b 1
)

where npm.cmd >nul 2>&1
if errorlevel 1 (
    echo [ERROR] npm.cmd tidak ditemukan. Periksa instalasi Node.js.
    pause
    exit /b 1
)

if not exist node_modules (
    echo Memasang dependensi frontend. Ini hanya diperlukan pada penggunaan pertama...
    call npm.cmd install
    if errorlevel 1 (
        echo [ERROR] Instalasi dependensi frontend gagal. Periksa koneksi internet.
        pause
        exit /b 1
    )
)

echo.
echo Frontend berjalan di http://localhost:5173
echo Tekan Ctrl+C untuk menghentikan frontend.
echo.
call npm.cmd run dev
pause
