@echo off
rem ===========================================================================================
rem Publica Gestion de Obras Sociales para usarla en esta computadora con un acceso directo.
rem
rem  - Compila el frontend (Angular, produccion) y publica la API (.NET, Release) en una sola
rem    carpeta: la API sirve las pantallas desde wwwroot en http://localhost:5200
rem    (ver BackEnd\GestionObrasSociales.Api\appsettings.Production.json).
rem  - Copia el lanzador Iniciar.cmd y el icono, y crea el acceso directo en el escritorio.
rem
rem Uso, desde la raiz del repositorio:   publicar.cmd            (publica en C:\GestionObrasSociales)
rem                                       publicar.cmd D:\Carpeta (publica en otra carpeta)
rem Volver a ejecutarlo despues de cada cambio: detiene la version publicada si esta corriendo y
rem la reemplaza. No toca la base de datos ni aplica migraciones.
rem ===========================================================================================
setlocal
set "RAIZ=%~dp0"
set "DESTINO=%~1"
if "%DESTINO%"=="" set "DESTINO=C:\GestionObrasSociales"

echo ==^> Deteniendo la version publicada si esta corriendo
powershell -NoProfile -Command "Get-Process GestionObrasSociales.Api -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq '%DESTINO%\GestionObrasSociales.Api.exe' } | Stop-Process -Force" >nul 2>&1
ping -n 3 127.0.0.1 >nul

echo ==^> Compilando el frontend (Angular)
pushd "%RAIZ%FrontEnd"
call ng.cmd build --configuration production
if errorlevel 1 ( popd & echo Fallo la compilacion del frontend. & exit /b 1 )
popd

echo ==^> Publicando la API en %DESTINO%
dotnet publish "%RAIZ%BackEnd\GestionObrasSociales.Api\GestionObrasSociales.Api.csproj" -c Release -o "%DESTINO%" --nologo
if errorlevel 1 ( echo Fallo la publicacion de la API. & exit /b 1 )

echo ==^> Copiando el frontend a wwwroot
if exist "%DESTINO%\wwwroot" rmdir /s /q "%DESTINO%\wwwroot"
xcopy "%RAIZ%FrontEnd\dist\GestionObrasSociales\browser" "%DESTINO%\wwwroot\" /e /i /q /y >nul
if errorlevel 1 ( echo Fallo la copia del frontend. & exit /b 1 )

echo ==^> Copiando el lanzador y el icono
copy /y "%RAIZ%Publicacion\Iniciar.cmd" "%DESTINO%\" >nul
copy /y "%RAIZ%Publicacion\GestionObrasSociales.ico" "%DESTINO%\" >nul

echo ==^> Creando el acceso directo en el escritorio
cscript //nologo "%RAIZ%Publicacion\crear-acceso-directo.vbs" "%DESTINO%"
if errorlevel 1 ( echo Fallo la creacion del acceso directo. & exit /b 1 )

echo ==^> Listo.
endlocal
