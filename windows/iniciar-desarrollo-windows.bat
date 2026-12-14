@echo off
chcp 65001 >nul
rem ===================================================================
rem  TroleTrace - modo desarrollo en Windows
rem  Abre tres ventanas: backend Spring Boot (8080), front principal (5173)
rem  y el sistema externo que envia el CSV por SOAP (5174).
rem ===================================================================
cd /d "%~dp0.."
where java >nul 2>nul || (echo [X] Falta Java ^(JDK 21^). & pause & exit /b 1)
where node >nul 2>nul || (echo [X] Falta Node.js. & pause & exit /b 1)

start "TroleTrace - Backend" /d "%CD%\backend" cmd /k mvnw.cmd spring-boot:run

for %%c in (frontend simulador-externo) do (
  if not exist %%c\node_modules (
    echo Instalando dependencias de %%c...
    pushd %%c
    call npm install --no-audit --no-fund
    popd
  )
)
start "TroleTrace - Front principal" /d "%CD%\frontend" cmd /k npm run dev
start "ContaBus - Sistema externo" /d "%CD%\simulador-externo" cmd /k npm run dev

echo Esperando al backend...
timeout /t 30 /nobreak >nul
start "" http://localhost:5173
start "" http://localhost:5174
