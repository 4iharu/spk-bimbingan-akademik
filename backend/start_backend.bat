@echo off
setlocal
cd /d "%~dp0"

echo ==================================================
echo  SIBIMA - BACKEND (PYTHON 3.14)
echo ==================================================
echo.

REM Find a Python 3.14 interpreter explicitly.
py -3.14 --version >nul 2>&1
if not errorlevel 1 (
    set "PYTHON_COMMAND=py -3.14"
) else (
    python -c "import sys; raise SystemExit(0 if sys.version_info[:2] == (3,14) else 1)" >nul 2>&1
    if errorlevel 1 (
        echo [ERROR] Python 3.14 tidak ditemukan.
        echo Instal Python 3.14 64-bit dan aktifkan opsi Add Python to PATH.
        echo Setelah instalasi, tutup dan buka kembali terminal atau VS Code.
        pause
        exit /b 1
    )
    set "PYTHON_COMMAND=python"
)

%PYTHON_COMMAND% --version

REM Recreate an old virtual environment if it was made with another Python version.
if exist ".venv\Scripts\python.exe" (
    ".venv\Scripts\python.exe" -c "import sys; raise SystemExit(0 if sys.version_info[:2] == (3,14) else 1)" >nul 2>&1
    if errorlevel 1 (
        echo Virtual environment lama bukan Python 3.14. Membuat ulang...
        rmdir /s /q .venv
    )
)

if not exist ".venv\Scripts\python.exe" (
    echo Membuat virtual environment Python 3.14...
    %PYTHON_COMMAND% -m venv .venv
    if errorlevel 1 (
        echo [ERROR] Gagal membuat virtual environment.
        pause
        exit /b 1
    )
)

echo.
echo Memperbarui pip...
".venv\Scripts\python.exe" -m pip install --upgrade pip
if errorlevel 1 (
    echo [ERROR] Gagal memperbarui pip. Periksa koneksi internet.
    pause
    exit /b 1
)

echo.
echo Memasang dependensi backend yang kompatibel dengan Python 3.14...
".venv\Scripts\python.exe" -m pip install -r requirements.txt
if errorlevel 1 (
    echo [ERROR] Instalasi dependensi gagal. Periksa koneksi internet dan pesan di atas.
    pause
    exit /b 1
)

echo.
echo Backend berjalan di http://127.0.0.1:8000
echo Dokumentasi API: http://127.0.0.1:8000/docs
echo Tekan Ctrl+C untuk menghentikan backend.
echo.
".venv\Scripts\python.exe" -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
pause
