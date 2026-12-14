#!/usr/bin/env python3
"""Genera docs/modelo-er.mmd (Mermaid erDiagram) leyendo el esquema real de una base creada con docs/bd.sql.
   python3 scripts/generar-modelo-er.py troletrace   → así el diagrama siempre coincide con bd.sql."""
import subprocess, sys, collections
db = sys.argv[1] if len(sys.argv) > 1 else 'troletrace'
def q(sql):
    out = subprocess.run(['psql', '-h', 'localhost', '-U', 'troletrace', '-d', db, '-AtF', '\t', '-c', sql], capture_output=True, text=True, check=True).stdout
    return [l.split('\t') for l in out.strip().split('\n') if l]
cols = q("""SELECT c.table_name, c.column_name,
  CASE WHEN c.data_type = 'character varying' THEN 'varchar_' || c.character_maximum_length
       WHEN c.data_type = 'numeric' THEN 'numeric_' || c.numeric_precision || '_' || c.numeric_scale
       WHEN c.data_type LIKE 'timestamp%' THEN 'timestamptz'
       WHEN c.data_type LIKE 'time%' THEN 'time'
       WHEN c.data_type = 'double precision' THEN 'double' ELSE replace(c.data_type, ' ', '_') END,
  c.is_nullable FROM information_schema.columns c JOIN information_schema.tables t USING (table_schema, table_name)
  WHERE c.table_schema = 'public' AND t.table_type = 'BASE TABLE' AND c.table_name <> 'flyway_schema_history' ORDER BY c.table_name, c.ordinal_position""")
pk = {(t, c) for t, c in q("SELECT tc.table_name, kcu.column_name FROM information_schema.table_constraints tc JOIN information_schema.key_column_usage kcu USING (constraint_schema, constraint_name) WHERE tc.constraint_type = 'PRIMARY KEY' AND tc.table_schema = 'public'")}
uk = {(t, c) for t, c in q("SELECT tc.table_name, kcu.column_name FROM information_schema.table_constraints tc JOIN information_schema.key_column_usage kcu USING (constraint_schema, constraint_name) WHERE tc.constraint_type = 'UNIQUE' AND tc.table_schema = 'public'")}
uk |= {('usuario', 'username'), ('usuario', 'correo')}  # índices únicos sobre lower(...)
fks = q("""SELECT tc.table_name, kcu.column_name, ccu.table_name FROM information_schema.table_constraints tc
  JOIN information_schema.key_column_usage kcu USING (constraint_schema, constraint_name)
  JOIN information_schema.constraint_column_usage ccu USING (constraint_schema, constraint_name)
  WHERE tc.constraint_type = 'FOREIGN KEY' AND tc.table_schema = 'public' ORDER BY 1, 2""")
fk = {(t, c) for t, c, _ in fks}
nulo = {(t, c): n == 'YES' for t, c, _, n in cols}
tablas = collections.OrderedDict()
for t, c, tipo, n in cols:
    marcas = ','.join(m for m, ok in (('PK', (t, c) in pk), ('FK', (t, c) in fk), ('UK', (t, c) in uk)) if ok)
    tablas.setdefault(t, []).append(f'        {tipo} {c}{" " + marcas if marcas else ""}')
lineas = ['erDiagram']
for t, l in tablas.items():
    lineas += [f'    {t} {{', *l, '    }']
for t, c, ref in fks:
    lado = 'o|' if (t, c) in uk else 'o{'  # FK única → 1 a 1 (prueba_estres.carga_id)
    lineas.append(f'    {ref} {"|o" if nulo[(t, c)] else "||"}--{lado} {t} : "{c}"')
open('docs/modelo-er.mmd', 'w').write('\n'.join(lineas) + '\n')
print(f'docs/modelo-er.mmd: {len(tablas)} tablas, {len(fks)} llaves foráneas')
