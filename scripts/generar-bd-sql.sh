#!/usr/bin/env bash
# Genera docs/bd.sql: el esquema completo (migraciones V1–V8) + la semilla (database/semilla.sql), en un solo archivo
# que corre desde cero en una base vacía (psql o pgAdmin › Query Tool).
#   PGPASSWORD=troletrace scripts/generar-bd-sql.sh            (necesita psql y pg_dump 16 o superior)
set -euo pipefail
cd "$(dirname "$0")/.."
DB=troletrace_bdsql_tmp
H="-h ${PGHOST:-localhost} -U ${PGUSER:-troletrace}"
psql $H -d postgres -qc "DROP DATABASE IF EXISTS $DB" -c "CREATE DATABASE $DB"
for f in $(ls backend/src/main/resources/db/migration/V*.sql | sort -V); do psql $H -d $DB -q -v ON_ERROR_STOP=1 -f "$f" > /dev/null; done
psql $H -d $DB -q -v ON_ERROR_STOP=1 -f database/semilla.sql
{
  cat <<'CAB'
-- =====================================================================================================================
--  TroleTrace CRM · bd.sql — base de datos completa: 16 tablas en 3FN, llaves foráneas, restricciones e índices,
--  con una semilla de 5 registros o más por tabla.
--
--  Cómo usarlo (en una base VACÍA):
--    createdb -U postgres -O troletrace troletrace
--    psql -U troletrace -d troletrace -f docs/bd.sql          (o pgAdmin 4 › Query Tool › abrir este archivo › F5)
--  Luego la aplicación arranca normal: Flyway ve la base ya creada y la toma como línea base (versión 8).
--
--  Se genera con scripts/generar-bd-sql.sh a partir de las migraciones (backend/src/main/resources/db/migration)
--  y de database/semilla.sql, así coincide siempre con lo que crea la aplicación. Modelo ER: docs/modelo-er.pdf.
--  No contiene secretos: las claves están en BCrypt; el administrador lo crea la app con TROLETRACE_ADMIN_PASSWORD.
-- =====================================================================================================================

CAB
  pg_dump $H -d $DB --no-owner --no-privileges --column-inserts --rows-per-insert=40 \
    | grep -v -E '^\\(restrict|unrestrict) ' | grep -v -E '^-- Dumped (from|by)' | cat -s
} > docs/bd.sql
psql $H -d postgres -qc "DROP DATABASE $DB"
echo "docs/bd.sql: $(wc -l < docs/bd.sql) líneas"
