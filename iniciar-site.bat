@echo off
cd /d "%~dp0"
echo Abra http://localhost:8787/ no navegador.
py -m http.server 8787
if errorlevel 1 python -m http.server 8787
pause
