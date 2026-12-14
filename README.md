# TroleTrace CRM — afluencia de personas en el Trolebús de Quito

[![CI](https://github.com/Johandlc/troletrace-quito/actions/workflows/ci.yml/badge.svg)](https://github.com/Johandlc/troletrace-quito/actions/workflows/ci.yml)

Gestión del flujo de personas en las 35 paradas del corredor Trolebús (El Labrador ↔ Quitumbe).
Te dice **a qué parada te conviene ir** para viajar más cómodo, cuánto tardas hasta **la estación El Labrador**,
y permite administrar todos los datos guardados en **PostgreSQL**.

Misma organización que [EcoTrace CRM](https://github.com/Johandlc/ecotrace-crm) (Spring Boot 4 · MVC por capas · SOLID ·
package by feature · Flyway · Spring Security), reorganizada con **backend y frontend en carpetas separadas**.

```
troletrace/
├── backend/            API Spring Boot 4 (Java 21+): REST con JWT + SOAP + APIs externas → PostgreSQL
├── frontend/           Front principal: React 19 + Vite, React Hook Form + Zod, Mantine, shadcn/ui (puerto 5173)
├── simulador-externo/  Sistema externo "ContaBus": otra app Vite (puerto 5174) que manda el CSV por SOAP en lotes
├── datos-carga/        generar-csv.mjs · afluencia_10000.csv (válido) · afluencia_50000.csv (~2 % de errores)
├── database/           crear-base.sql · semilla.sql (5+ filas por tabla) · consultas-utiles.sql · pgadmin/
├── docs/               bd.sql · modelo-er.pdf/.png/.svg · insomnia-troletrace.json · informe-saturacion.md · guia-defensa.md
├── scripts/            generar-bd-sql.sh · generar-modelo-er.py · generar-coleccion-insomnia.py · generar-seed.mjs
├── carga/              k6: prueba de sobrecarga del ambiente de producción
├── docker-compose.yml  (opcional) PostgreSQL 16 + pgAdmin 4 · docker-compose.prod.yml (producción)
├── Dockerfile          una sola imagen: Spring Boot sirve la API y el frontend compilado
├── windows/           .bat para crear la base, levantar todo (8080, 5173, 5174) o compilar el .jar
└── .github/workflows/  CI · prueba de sobrecarga (k6) · prueba de saturación (sistema externo SOAP)
```

## Cómo levantar todo (base, back, front y sistema externo)

Requisitos: **JDK 21 o superior**, **PostgreSQL 16**, **Node 20+**. Maven viene en el wrapper (`./mvnw`).

### 1. Base de datos

Opción A, la base de la entrega desde cero (esquema + semilla de 5 o más filas por tabla):
```bash
psql -U postgres -c "CREATE ROLE troletrace LOGIN PASSWORD 'troletrace'" -c "CREATE DATABASE troletrace OWNER troletrace"
psql -U troletrace -d troletrace -f docs/bd.sql
```
Opción B, dejar que el backend la cree: `psql -U postgres -f database/crear-base.sql` y Flyway aplica V1…V8 al arrancar.

El modelo entidad-relación está en `docs/modelo-er.pdf` (generado del esquema real con `scripts/generar-modelo-er.py`).
`docs/bd.sql` se regenera con `scripts/generar-bd-sql.sh`.

### 2. Backend (puerto 8080)

```bash
cd backend && ./mvnw spring-boot:run        # perfil dev
```

| Variable de entorno | Para qué | Valor en dev si no se define |
|---|---|---|
| `DB_URL`, `DB_USER`, `DB_PASSWORD` | Conexión a PostgreSQL | `jdbc:postgresql://localhost:5432/troletrace`, `troletrace`, `troletrace` |
| `TROLETRACE_JWT_SECRET` | Clave HMAC de los JWT (32+ caracteres) | Se genera una al azar en cada arranque |
| `TROLETRACE_ADMIN_PASSWORD` | Clave del primer administrador (se crea si no hay ninguno) | `Admin123!` |
| `TROLETRACE_SOAP_SISTEMA`, `TROLETRACE_SOAP_CLAVE` | Credencial del sistema externo SOAP | `EPMTPQ-CONTADORES`, `Contadores-Dev-2026` |
| `CORS_ORIGINS` | Orígenes permitidos | `http://localhost:5173,http://localhost:5174` |

Ninguna clave queda escrita en el código de producción: `docker-compose.prod.yml` y `render.yaml` las piden por entorno.

### 3. Front principal (puerto 5173)

```bash
cd frontend && npm install && npm run dev   # http://localhost:5173 (Vite manda /api al 8080)
```

Cuentas: `admin / Admin123!` (Administrador) y `usuario / Usuario123!` (Usuario). La semilla de `docs/bd.sql`
agrega 5 pasajeros más con la clave `Trole2026`.

### 4. Sistema externo (puerto 5174)

```bash
cd simulador-externo && npm install && npm run dev   # http://localhost:5174
```

Es otra aplicación, con su propio puerto y su propia marca ("ContaBus"). Elige el CSV (`afluencia_10000.csv` o
`afluencia_50000.csv`), el tamaño del lote y cuántos sistemas a la vez; parte el archivo, envía cada lote por SOAP
a `/ws/afluencia` y muestra el avance lote por lote y el resumen final (insertados, duplicados y rechazados con su
línea). También hay una versión de consola: `node cli/cargar.mjs --csv ../datos-carga/afluencia_10000.csv --lote 1000`.

### 5. Pruebas

- Backend: `cd backend && ./mvnw test` (usa la base `troletrace_test`).
- Front: `cd frontend && npm test` · Simulador: `cd simulador-externo && npm test`.
- Colección de Insomnia con REST y SOAP: `docs/insomnia-troletrace.json` (Application › Import).

### Roles

Hay que iniciar sesión para entrar. Cada rol ve sólo lo suyo, y el backend lo exige en cada endpoint
(`SeguridadConfig`), no sólo el menú:

| | Usuario | Administrador |
|---|---|---|
| Inicio, ¿A qué parada voy?, Corredor 3D, Rutas y tiempos | ✓ | ✓ |
| Flujo de personas (curva, mapa de calor, paradas más llenas, clima) | ✓ | ✓ |
| Alertas de congestión y registros de afluencia | – | ✓ |
| Simulación de 10 000 registros | – | ✓ |
| Integraciones REST externas y servicio SOAP | – | ✓ |
| Tablas (CRUD), auditoría y usuarios | – | ✓ |

### Uso fácil

- **Buscador de paradas** (botón del menú o `Ctrl+K` / `⌘K`): escribe el nombre y planifica o mírala en 3D.
- **Tus paradas**: marca con ★ las que usas; el Inicio muestra su estado actual.
- **Bienvenida** de tres pasos la primera vez que entra cada cuenta.
- **Celular**: barra de navegación inferior; el Inicio usa una imagen del mapa en vez del 3D para ahorrar batería.
- **Conteo en campo** (ADMIN): contador grande con + / −, parada más cercana por GPS; se guarda como afluencia MANUAL.
- **Importar CSV** (ADMIN, Tablas › Afluencia): columnas `codigo` (o `parada`), `fecha_hora`, `personas`, opcionales `ingresos`, `salidas`, `sentido`.
- Las pantallas se descargan al abrirlas (carga inicial más rápida).
- **Crear cuenta**: cualquier pasajero se registra desde el login (`POST /api/v1/auth/registro`) y queda con rol USUARIO.
- **Favoritas y avisos en PostgreSQL** (tablas `parada_favorita` y `aviso`): siguen a la cuenta en cualquier dispositivo.
  Un aviso ("avísame cuando Solanda baje del 40 %, de 06:30 a 08:30") muestra una notificación del sistema.
- **Datos en vivo** con Server-Sent Events (`GET /api/v1/eventos`): cada conteo nuevo (CRUD, campo, CSV, SOAP, sensores
  o simulación) actualiza las pantallas abiertas al instante, sin preguntar cada 30 s.
- **Predicción con historia real**: si hay 3 o más conteos reales a esa hora en las últimas 8 semanas (mismo tipo de día),
  el planificador usa su promedio (`HISTORICO_REAL`); si no, el modelo. La tarjeta de la parada dice de dónde sale el dato.
- **Reportes** (ADMIN): afluencia por parada, hora y fuente en un rango de fechas (`GET /api/v1/reportes/afluencia`),
  descargable en Excel y PDF.
- **App instalable** (PWA) en el celular y **modo oscuro** (claro, oscuro o según el sistema).

API: un `USUARIO` sólo puede hacer GET a `/api/v1/movilidad/**`, `paradas`, `rutas`, `unidades`, `clima` y
`/simulaciones/{id}/serie`; todo lo demás responde 403. La migración `V3__roles_admin_usuario.sql` convierte los
antiguos OPERADOR/LECTOR en USUARIO.
Swagger UI: http://localhost:8080/swagger-ui.html · WSDL: http://localhost:8080/ws/afluencia?wsdl

> Sin backend, el frontend arranca en **modo local**: usa los mismos datos y el mismo modelo (`frontend/src/lib/modelo.js`)
> y genera los 10 000 registros en el navegador. Sirve para demostrar la interfaz; los cambios no se guardan.

## Base de datos (PostgreSQL) — todas las tablas con CRUD

| Tabla | Contenido | CRUD REST | Pantalla |
|---|---|---|---|
| `parada` | 35 paradas: código, tipo, orden norte→sur, coordenadas, km desde El Labrador, capacidad, sector | `/api/v1/paradas` | Administración › Paradas |
| `ruta` | Circuitos C1, C2, C4, C6: origen, destino, frecuencia, horario, velocidad, color | `/api/v1/rutas` | Administración › Rutas |
| `unidad` | 46 trolebuses eléctricos: estado, ruta, parada actual, ocupación | `/api/v1/unidades` | Administración › Unidades |
| `afluencia` | Personas esperando por parada y hora, sentido, fuente (SIMULACION, SOAP, API_EXTERNA, MANUAL) | `/api/v1/afluencias` (paginado) | Administración › Afluencia |
| `alerta` | Congestión ≥ 95 % (simulación) u ≥ 85 % (SOAP) | `/api/v1/alertas` | Flujo + Administración |
| `lectura_clima` | Clima de Quito traído de Open-Meteo | `/api/v1/clima` | Integraciones + Administración |
| `simulacion` | Lotes de simulación (cantidad, semilla, duración) | `/api/v1/simulaciones` | Simulación + Administración |
| `actividad` | Auditoría: quién cambió qué | `/api/v1/auditoria/actividad` | Administración › Auditoría |
| `usuario` | Usuarios con BCrypt y roles ADMIN / USUARIO | `/api/v1/usuarios` | Administración › Usuarios |
| `parada_favorita` | Paradas con ★ de cada usuario (máx. 8) | `/api/v1/favoritas` (ADMIN) · `/favoritas/mias` (cada usuario) | Inicio + Administración › Favoritas |
| `aviso` | "Avísame bajo X %" por parada y franja horaria | `/api/v1/avisos` (ADMIN) · `/avisos/mios` (cada usuario) | Inicio + Administración › Avisos |
| `carga_datos` | Cada carga SOAP: sistema que la envió, archivo, lotes, insertados, duplicados, rechazados, estado | `/api/v1/cargas` | Integraciones › Cargas recibidas + Administración |
| `sistema_externo` | Sistemas autorizados a enviar por SOAP (clave en BCrypt) | — | — |
| `abordaje` | Paso de una unidad por una parada: suben, bajan, pasaje cobrado (NUMERIC) | `/api/v1/abordajes` | Abordaje de unidades |
| `carga_error` | Cada fila rechazada o duplicada: línea, parada, código y motivo | `/api/v1/cargas/{id}/errores` | Integraciones › Cargas recibidas |

Cada CRUD expone `GET` (lista), `GET /{id}`, `POST`, `PUT /{id}`, `PATCH /{id}` y `DELETE /{id}`.
Migraciones Flyway: `V1__esquema_trolebus.sql` (esquema), `V2__datos_base_trolebus.sql` (generada por `node scripts/generar-seed.mjs`),
`V3` a `V7` (roles, favoritas y avisos, cargas, prueba de estrés) y `V8__rubrica_bd.sql` (IDENTITY, UNIQUE y CHECK de la
rúbrica, `ruta.tarifa NUMERIC(10,2)`, tablas `abordaje` y `sistema_externo`, índices en todas las FK).

### Llaves foráneas (todas las tablas están conectadas)

```
ruta.parada_origen_id / parada_destino_id ─► parada
unidad.ruta_id ─► ruta            unidad.parada_actual_id ─► parada
afluencia.parada_id ─► parada     afluencia.simulacion_id ─► simulacion
afluencia.carga_id ─► carga_datos (CASCADE)    afluencia.lectura_clima_id ─► lectura_clima
alerta.parada_id ─► parada        alerta.afluencia_id ─► afluencia     alerta.carga_id ─► carga_datos (CASCADE)
carga_datos.usuario_id ─► usuario carga_error.carga_id ─► carga_datos (CASCADE)   carga_error.parada_id ─► parada
actividad.usuario_id ─► usuario (un trigger lo llena con el username)
parada_favorita / aviso .usuario_id ─► usuario, .parada_id ─► parada
```

Borrar una carga borra en cascada sus registros de afluencia, sus rechazos y sus alertas.

## Arquitectura MVC + SOLID (backend)

```
backend/src/main/java/edu/uio/troletrace
├── TroleTraceApplication.java
├── config/          JpaConfig, OpenApiConfig, WebConfig (CORS), DatosDemoSeeder (simulación inicial)
├── shared/          exception (GlobalExceptionHandler), response (ApiResponse, Pagina), enums, model, util (Geo, Aleatorio)
├── usuario/         login con JWT (security/JwtService, JwtFiltro), roles, CRUD de usuarios
├── auditoria/       actividad (CRUD)
├── parada/ ruta/ unidad/ afluencia/ alerta/ clima/ simulacion/
│                    controller → service (interfaz) → serviceImpl → repository · model · dto · mapper
├── simulacion/rules ModeloDemanda (curva de demanda por sector y hora)
├── movilidad/       estado del corredor, recomendación de parada, tiempo a El Labrador, mapa de calor
│   └── rules/       ModeloViaje (velocidad, detenciones, espera, costo de comodidad)
└── integracion/
    ├── externa/     REST: openmeteo (clima real) · sensores (conteos de personas) + simulador del proveedor
    └── soap/        afluencia: endpoint SOAP 1.1 /ws/afluencia (RegistrarAfluencia, RegistrarAfluenciaLote, ConsultarParada) · comun/SoapXml
```

| Capa | Responsabilidad | Principio |
|---|---|---|
| `controller` | HTTP (rutas, `@Valid`, códigos de estado) | S |
| `service` (interfaz) | Contrato de negocio | D · O · I |
| `service/*Impl` | Reglas y transacciones, sin HTTP | S |
| `repository` | Spring Data JPA / JdbcTemplate sobre PostgreSQL | D |
| `model` · `dto` · `mapper` | Entidad, contrato JSON y conversión | S |
| `rules` | Fórmulas puras (sin Spring), probadas con JUnit | S |

El frontend separa **vistas** (`pages/`), **estado** (`store.jsx`) y **acceso a datos** (`api/`: `http.js` REST con interceptor JWT, `local.js` modo local).

## Cumplimiento de la rúbrica (LP2, Tarea 8.3)

| Punto | Dónde está |
|---|---|
| BD en 3FN, IDENTITY, FK, UNIQUE, CHECK, NUMERIC(10,2), índices | `V8__rubrica_bd.sql`, `docs/bd.sql`, `docs/modelo-er.pdf` |
| Usuarios con BCrypt y tabla de cargas (quién, cuándo, totales) | `usuario`, `carga_datos` (+ `sistema_externo`) |
| 3+ CRUD, uno 1:N desde el front | Paradas, rutas, unidades (unidad → ruta y parada actual con select dependiente), avisos… |
| Listado paginado en el servidor | `GET /api/v1/afluencias?pagina=&tamano=` con `X-Total-Count` |
| Operación transaccional con commit/rollback (409) | `POST /api/v1/abordajes` → `JdbcAbordajeRepository` |
| Controller → Service (interfaz) → Repository, DTO, ApiError | todos los paquetes del backend; `shared/response/ApiError.java` |
| 201 + Location, 204, 400, 404, 409, 401, 403 | `Respuestas.java`, `GlobalExceptionHandler.java`, `JwtFiltro.java`, `SeguridadConfig.java` |
| Validación en el front (RHF + Zod, asíncrona y cruzada) | `FormularioRegistro.jsx`, `Login.jsx`, `Abordaje.jsx`, `Avisos.jsx`, `Reportes.jsx` |
| Validación en el back y en la BD | Bean Validation → 400 por campo; UNIQUE/CHECK → 409 |
| SOAP: WSDL, EnviarLote, ConsultarCarga, credencial, Fault | `afluencia-trolebus.wsdl`, `AfluenciaSoapEndpoint.java`, `CredencialesSoap.java` |
| Carga masiva por lotes, JDBC batch, ON CONFLICT | `AfluenciaServiceImpl.guardarLote` |
| Generador y CSV de 10 000 y 50 000+ | `datos-carga/` |
| Informe de saturación | `docs/informe-saturacion.md` (medido con `.github/workflows/saturacion.yml`) |
| JWT, interceptor, guard y botones por rol | `JwtService.java`, `frontend/src/api/http.js`, `App.jsx` (`Protegida`) |

La guía para responder las preguntas del Anexo A, con el archivo que hay que mostrar, está en `docs/guia-defensa.md`.

## REST y SOAP

**REST interna** (`/api/v1`, JSON, `Authorization: Bearer <token>`). Login:
```bash
TOKEN=$(curl -s localhost:8080/api/v1/auth/login -H 'Content-Type: application/json' \
  -d '{"username":"admin","password":"Admin123!"}' | jq -r .data.token)
curl -s localhost:8080/api/v1/afluencias?pagina=0\&tamano=20 -H "Authorization: Bearer $TOKEN" -D - | grep -i x-total-count
```
Los errores llegan como `ApiError`: `{ timestamp, status, error, mensaje, ruta, campos, detalle }`.

**APIs externas (REST)**: [Open-Meteo](https://open-meteo.com/) (clima real de Quito) y un proveedor de sensores de
prueba (`SENSORES_API_URL`).

**SOAP 1.1 para el sistema externo** — `POST /ws/afluencia`, contrato en `/ws/afluencia?wsdl`
(`backend/src/main/resources/wsdl/afluencia-trolebus.wsdl`). Cada sobre lleva la credencial del sistema en la cabecera:

```xml
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/" xmlns:t="urn:troletrace:afluencia:v1">
  <soap:Header><t:Credencial><t:sistema>EPMTPQ-CONTADORES</t:sistema><t:clave>Contadores-Dev-2026</t:clave></t:Credencial></soap:Header>
  <soap:Body>
    <t:EnviarLoteRequest><t:archivo>contadores.csv</t:archivo><t:totalFilas>2</t:totalFilas><t:numeroLote>1</t:numeroLote><t:ultimo>true</t:ultimo>
      <t:registros>
        <t:registro linea="2"><t:codigoParada>TR-01</t:codigoParada><t:fechaHora>2026-11-23T07:00:00</t:fechaHora><t:personasEspera>85</t:personasEspera><t:sentido>SN</t:sentido></t:registro>
        <t:registro linea="3"><t:codigoParada>TR-99</t:codigoParada><t:fechaHora>2026-11-23T07:00:00</t:fechaHora><t:personasEspera>40</t:personasEspera></t:registro>
      </t:registros></t:EnviarLoteRequest>
  </soap:Body>
</soap:Envelope>
```

| Operación | Qué hace |
|---|---|
| `EnviarLote` | Abre la carga en el primer lote (o continúa la de `idCarga`), valida cada registro con las mismas reglas del REST y responde `insertados`, `duplicados` y `rechazados`, con la línea, el código y el motivo de cada fila con problema |
| `ConsultarCarga` | Estado y totales de una carga, con sus errores por línea |
| `RegistrarAfluencia`, `ConsultarParada` | Una lectura suelta y la consulta de una parada |

SOAP Fault (`soap:Client`) cuando falta la credencial o es inválida, el sistema está inactivo, el lote está mal
formado o la carga ya se cerró. Una fila mala no es Fault: se rechaza con su línea y el resto se guarda.

## Carga masiva por lotes

1. El sistema externo lee el CSV y lo parte en lotes del tamaño elegido (1 a 5 000 filas).
2. Cada `EnviarLote` se procesa en **una transacción**: se valida fila por fila, las válidas entran con **JDBC batch**
   (`INSERT … ON CONFLICT ON CONSTRAINT uq_afluencia_lectura DO NOTHING`) y lo que choca con la clave natural
   (parada, fecha y hora, fuente) cuenta como duplicado.
3. Duplicados y rechazos se guardan en `carga_error` con su **número de línea**; `carga_datos` lleva los totales,
   el sistema que envió, el archivo, el tamaño de lote y cuántos lotes llegaron.
4. El front principal los ve en **Integraciones › Cargas recibidas** (sólo REST, paginado en el servidor).

`node datos-carga/generar-csv.mjs` vuelve a crear los dos CSV (semillas fijas: siempre salen iguales).

## Prueba de estrés con datos válidos (2 000, 5 000 y 10 000 lecturas)

**Integraciones › Prueba de estrés** (sólo administrador). El navegador envía las lecturas **una por petición** y
10, 25 o 50 a la vez por la API REST real (`POST /api/v1/pruebas-estres/{id}/registros`): JWT, validación
y un `INSERT` en PostgreSQL por lectura, como un contador real. Al terminar, `PUT …/finalizar` cuenta con SQL lo que
quedó en `afluencia` y lo compara con las respuestas que recibió el navegador.

Las lecturas **no llevan errores a propósito**: salen de un modelo de demanda calibrado con cifras oficiales y
cumplen todas las reglas, así que se guardan como datos válidos (`fuente = MODELO`) y entran en reportes y recomendaciones.

| Dato | Valor | Fuente |
|---|---|---|
| Paradas | Las 35 del corredor | OpenStreetMap (tabla `parada`) |
| Horario | L-V 05:00–22:00 · sábado 06:00–21:00 · domingo 06:00–20:00 | Circuito C1, Empresa de Pasajeros de Quito |
| Demanda | 120 000 viajes en día laborable · 82 000 sábado · 60 000 domingo | Balance oficial de diciembre de 2026 (El Comercio) |

Cada lectura es un intervalo de 5 minutos de una parada de los últimos 7 días: ingresos y salidas reparten la demanda
del día según la capacidad de la parada y la curva horaria del proyecto; las personas esperando salen de las llegadas
por minuto y la frecuencia. Con la semana completa, la suma de ingresos reproduce la demanda oficial (±3 %, probado en
`estres.test.js`). Antes de enviar, la pantalla revisa las 7 reglas (`ReglasAforo.java` / `lib/estres.js`): parada
activa, horario de operación, ni futura ni de hace más de 8 semanas, personas entre 0 y el doble de la capacidad,
ingresos y salidas entre 0 y 5 000, sentido válido y una sola lectura por parada cada 5 minutos.

Resultado: peticiones por segundo, latencias p50/p95/p99/máxima, histograma, tiempo de validar y guardar en el
servidor, errores HTTP y motivo de cada rechazo. Cada prueba queda en `carga_datos` (tipo `ESTRES`) + `prueba_estres`
(V7); borrarla borra sus lecturas en cascada.

## Ambiente de producción y prueba de sobrecarga

```bash
docker compose -f docker-compose.prod.yml up -d --build      # la misma imagen de Render, perfil prod, PostgreSQL 16
k6 run -e BASE=http://localhost:8080 -e ADMIN_PASS=Admin-Prod-2026 -e PERFIL=sobrecarga carga/sobrecarga.js
```

En GitHub: **Actions › Prueba de sobrecarga (producción) › Run workflow** (perfiles `humo`, `carga`, `sobrecarga`, `pico`).
Cada pasajero virtual abre la página, crea su cuenta y consulta el corredor cada 1–3 s; al mismo tiempo el
administrador lanza las cargas SOAP de 2 000, 5 000, 10 000 y 100 000 registros. Servidor limitado a 2 CPU y 1 GB.

Resultados del 10/12/2026 (GitHub Actions, 4 vCPU compartidas entre k6, la app y PostgreSQL):

| Escenario | Peticiones/s | Fallidas | p95 pasajeros | CPU PostgreSQL |
|---|---|---|---|---|
| Sobrecarga hasta 500 usuarios, **antes** de optimizar | 70 | 0 % | 8,31 s | 386 % |
| Sobrecarga hasta 500 usuarios, **después** (V6 + caché) | 229 | 0 % | **3 ms** | 105 % |
| Pico: 600 usuarios registrándose en 15 s, antes | 188 | 0 % | 8,17 s | 89 % |
| Pico: 600 usuarios registrándose en 15 s, después | 283 | 0 % | 2,17 s | 100 % |

En todas las corridas las cargas SOAP cuadraron (guardados + rechazados = enviados); la de 100 000 tardó 9–12 s con
la sobrecarga en marcha. Lo que se corrigió: el promedio por franja horaria recorría toda la tabla `afluencia` en cada
petición (ahora usa la columna indexada `minuto_quito` y una caché de 20 s), y el registro verificaba dos veces la clave
con BCrypt. El límite que queda es BCrypt en registros masivos simultáneos: se resuelve con más CPU, no bajando la seguridad.

## Simulación con 10 000 datos

- Al arrancar en `dev` (tabla vacía) o con **Simulación › Generar** / `POST /api/v1/simulaciones/ejecutar`.
- También como SQL puro para pgAdmin: `database/simulacion-10000.sql` (regenerar con `node scripts/generar-simulacion-sql.mjs [cantidad] [semilla]`).
- Grilla de 35 paradas × 286 instantes entre 05:30 y 23:00 = 10 000 registros. Modelo (supuestos, no datos oficiales):
  pico de la mañana ~07:15 desde el **sur** hacia el norte, pico de la tarde ~18:15 desde el **norte y centro**,
  repunte del Centro Histórico al mediodía, más gente en terminales y estaciones de integración, ruido log-normal y
  semilla determinista (mismo resultado en Java y en JavaScript: `Aleatorio.java` = `aleatorio()` de `modelo.js`).

## Cómo se recomienda la parada

Para cada parada a ≤ 1,3 km de ti: caminata (80 m/min × 1,25 de rodeo) + espera (media frecuencia, más si la parada pasa
del 100 %) + viaje (km / velocidad comercial 25 km/h, −20 % en hora pico, −10 % con lluvia, + 0,28 min por parada
intermedia). Se elige la de menor **costo = minutos totales + 0,12 × ocupación de la parada + 0,08 × carga estimada del trole**.

## Diseño

Colores de la bandera de Quito: rojo Pantone 185 C `#E4002B` y azul Pantone 281 C `#00205B`, con el oro `#E7CD54` del
escudo como acento. El logo es **original** (franjas de la bandera, el Pichincha y un trolebús con sus troles); no usa el
escudo de la ciudad ni el logotipo oficial del Trolebús. Tipografías: Bricolage Grotesque (títulos) y Public Sans (texto).

Frontend: React 19 + Vite, **Tailwind CSS v4** en todas las pantallas (componentes estilo shadcn/ui con Radix), MUI DataGrid
para los CRUD, Mantine (selects, línea de tiempo, notificaciones), Motion (transiciones entre páginas, entrada del inicio,
contadores animados, parallax), Visx (gráficos) y **three.js** (React Three Fiber + drei + postprocesado).

- **Inicio** (`/#/inicio`): portada con Quito en 3D de fondo, estado del corredor en vivo, barras por parada y accesos.
- **Corredor en 3D** (`/#/corredor-3d`): Quito real a escala (1 unidad = 100 m). Relieve del modelo de elevación (Pichincha,
  Panecillo, quebrada del Machángara) con exageración vertical ×1,35; suelo con calles, parques y ríos de OpenStreetMap y
  sombreado del relieve; edificios del corredor según sus huellas en OSM (agrupados en celdas de 25 m, altura por pisos o
  zona); trazado real de los dos sentidos del trole de El Labrador a Quitumbe; columnas por parada = gente esperando;
  luz del sol según la hora (Quito está en la línea ecuatorial), vuelo de cámara de entrada y modo "seguir un trole".

Los recursos del mapa están en `frontend/public/quito/` (`altura.png`, `mapa.jpg`, `edificios.bin`) y la geometría del
corredor en `database/datos/paradas-trolebus.json`.

## Fuentes y límites de los datos

- Paradas (35) y trazado del corredor: **OpenStreetMap** (relaciones de los circuitos del Trolebús, vía Overpass API),
  © colaboradores de OpenStreetMap, licencia ODbL. Circuitos C1, C2, C4 y C6 según prensa local (2025).
- Relieve: AWS Terrain Tiles (Mapzen; fuentes SRTM/Copernicus). Clima: Open-Meteo.
- Flota: 46 unidades eléctricas (Teleamazonas, mayo 2025); modelos ilustrativos.
- Afluencia: **simulada**. No hay datos abiertos por parada; reemplázala con conteos reales por SOAP o con la API de sensores.

## Pruebas y CI

```bash
cd backend && ./mvnw test        # JUnit + MockMvc contra PostgreSQL (base troletrace_test)
cd frontend && npm test          # Vitest: modelo (mismos números que el backend), roles, flota 3D, CSV
```

GitHub Actions (`.github/workflows/ci.yml`) corre ambas en cada push y además construye la imagen Docker.
Las pruebas del modelo en JavaScript repiten las de `AleatorioTest.java` y `ModelosTest.java`: el modo local usa el mismo
modelo que el backend, y si alguien cambia uno sin el otro, la CI falla.

## Publicar en internet (Render)

1. Entra a [render.com](https://render.com) con tu cuenta de GitHub.
2. **New + → Blueprint** → elige `Johandlc/troletrace-quito`. Render lee `render.yaml` y crea la base PostgreSQL y el
   servicio web (Docker).
3. Al terminar, la clave del administrador está en el servicio → **Environment** → `TROLETRACE_ADMIN_PASSWORD`
   (usuario `admin`). Los pasajeros se registran desde la pantalla de login.

El plan gratis de Render apaga el servicio tras 15 minutos sin uso (el primer acceso tarda ~1 minuto) y la base gratis
dura 30 días. Con Docker en cualquier otro servidor: `docker build -t troletrace .` y las variables de `application-prod.properties`.
