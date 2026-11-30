@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo ==============================================================
echo   SUBIR RADAR DE CHOLLOS A GITHUB (100%% GRATIS 24/7)
echo ==============================================================
echo.
set /p REPO_URL="Pega aqui el enlace HTTPS de tu nuevo repositorio de GitHub (ej. https://github.com/tuusuario/gpu-radar.git): "
if "%REPO_URL%"=="" (
    echo No has introducido ninguna URL. Saliendo...
    pause
    exit /b 1
)

git branch -M main
git remote remove origin 2>nul
git remote add origin "%REPO_URL%"
git add .
git commit -m "feat: Radar 24/7 de GPUs (nuevas y reacond) + Fuentes 750W" 2>nul
echo.
echo Subiendo archivos a GitHub (tu telegram.json local NO se sube por seguridad)...
git push -u origin main
echo.
echo Listo! Ahora sigue los 2 ultimos pasos de GUIA_NUBE_GRATIS.md (Secrets + Pages).
pause
