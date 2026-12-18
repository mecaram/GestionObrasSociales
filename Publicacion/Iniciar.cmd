@echo off
rem Inicia Gestion de Obras Sociales y abre el navegador. publicar.cmd lo copia a la carpeta publicada.
rem Si la aplicacion ya esta corriendo solo abre el navegador; si no, la levanta en una ventana minimizada
rem (cerrar esa ventana detiene la aplicacion).
set URL=http://localhost:5200
curl -s -f -o nul %URL%/api/health && goto abrir
start "Gestion de Obras Sociales - no cerrar esta ventana" /D "%~dp0" /min "%~dp0GestionObrasSociales.Api.exe"
for /l %%i in (1,1,40) do (
  ping -n 2 127.0.0.1 >nul
  curl -s -f -o nul %URL%/api/health && goto abrir
)
echo No se pudo iniciar la aplicacion. Revise la ventana "Gestion de Obras Sociales".
pause
exit /b 1
:abrir
start "" %URL%
