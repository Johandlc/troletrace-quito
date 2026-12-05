-- =====================================================================
--  TroleTrace CRM — crea el usuario y las bases en PostgreSQL.
--  Ejecútalo UNA vez como superusuario "postgres":
--    · Terminal:  psql -U postgres -f database/crear-base.sql
--    · pgAdmin 4: clic derecho en el servidor → Query Tool → pega este archivo → ▶ (F5)
--  Luego arranca el backend: Flyway crea las 9 tablas y carga paradas, rutas y unidades.
-- =====================================================================
CREATE ROLE troletrace LOGIN PASSWORD 'troletrace';
CREATE DATABASE troletrace OWNER troletrace ENCODING 'UTF8';
CREATE DATABASE troletrace_test OWNER troletrace ENCODING 'UTF8';  -- sólo para ./mvnw test
