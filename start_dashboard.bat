@echo off
chcp 65001 >nul
cd /d "%~dp0"
where python >nul 2>nul
if errorlevel 1 (
    echo No se encontro Python 3 en PATH. Instalalo desde https://www.python.org/downloads/ marcando "Add Python to PATH".
    pause
    exit /b 1
)

python -c "import bs4" >nul 2>nul
if errorlevel 1 (
    echo Instalando beautifulsoup4...
    python -m pip install -r requirements.txt
)

echo Iniciando Radar de Chollos GPU ^& Fuentes 750W (Reyes)...
python server.py --port 8765 --open
pause
