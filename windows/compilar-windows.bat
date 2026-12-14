@echo off
setlocal
chcp 65001 >nul
rem ===================================================================
rem  TroleTrace - compila TODO en un solo archivo .jar (Windows)
rem  Requisitos: JDK 21 o superior, Node.js 20 o superior.
rem  Resultado: backend\target\troletrace-1.0.0.jar (frontend incluido)
rem ===================================================================
cd /d "%~dp0.."

where java >nul 2>nul || (echo [X] Falta Java. Instala el JDK 21: https://adoptium.net & pause & exit /b 1)
where node >nul 2>nul || (echo [X] Falta Node.js. Instalalo desde https://nodejs.org & pause & exit /b 1)
java -version 2>&1 | findstr /i "version"
for /f %%v in ('node -v') do echo Node %%v

echo.
echo [1/3] Instalando dependencias del frontend (la primera vez tarda unos minutos)...
pushd frontend
call npm ci --no-audit --no-fund || call npm install --no-audit --no-fund || (popd & echo [X] Fallo npm install & pause & exit /b 1)

echo.
echo [2/3] Compilando el frontend...
call npm run build || (popd & echo [X] Fallo la compilacion del frontend & pause & exit /b 1)
popd

if exist backend\src\main\resources\static rmdir /s /q backend\src\main\resources\static
xcopy /e /i /q /y frontend\dist backend\src\main\resources\static >nul

echo.
echo [3/3] Compilando el backend con Maven (la primera vez descarga dependencias)...
pushd backend
call mvnw.cmd -q -B -DskipTests package || (popd & echo [X] Fallo la compilacion del backend & pause & exit /b 1)
popd

echo.
echo [OK] Listo: backend\target\troletrace-1.0.0.jar
echo      Para ejecutarlo:  ejecutar-jar-windows.bat
pause
