@echo off
chcp 65001 >nul
rem ===================================================================
rem  TroleTrace - crea la base de la entrega desde docs\bd.sql
rem  (esquema completo + semilla de 5 o mas filas por tabla).
rem  Necesita psql en el PATH (viene con PostgreSQL: C:\Program Files\PostgreSQL\16\bin).
rem ===================================================================
cd /d "%~dp0.."
where psql >nul 2>nul || (echo [X] No encuentro psql. Agrega C:\Program Files\PostgreSQL\16\bin al PATH. & pause & exit /b 1)
echo Se pedira la clave del usuario postgres.
psql -U postgres -c "DO $$BEGIN IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname='troletrace') THEN CREATE ROLE troletrace LOGIN PASSWORD 'troletrace'; END IF; END$$;"
psql -U postgres -c "DROP DATABASE IF EXISTS troletrace" -c "CREATE DATABASE troletrace OWNER troletrace"
set PGPASSWORD=troletrace
psql -U troletrace -d troletrace -v ON_ERROR_STOP=1 -f docs\bd.sql || (echo [X] Fallo bd.sql & pause & exit /b 1)
echo [OK] Base troletrace creada con la semilla.
pause
