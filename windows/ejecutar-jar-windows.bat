@echo off
chcp 65001 >nul
rem Ejecuta el .jar ya compilado (API + pagina en http://localhost:8080)
rem Necesita PostgreSQL con la base "troletrace" (ver database\crear-base.sql).
cd /d "%~dp0.."
if not exist backend\target\troletrace-1.0.0.jar (echo Primero ejecuta compilar-windows.bat & pause & exit /b 1)
start "" http://localhost:8080
java -jar backend\target\troletrace-1.0.0.jar
pause
