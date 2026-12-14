# TroleTrace CRM — afluencia de personas en el Trolebús de Quito

[![CI](https://github.com/Johandlc/troletrace-quito/actions/workflows/ci.yml/badge.svg)](https://github.com/Johandlc/troletrace-quito/actions/workflows/ci.yml)

Gestión del flujo de personas en las 35 paradas del corredor Trolebús (El Labrador ↔ Quitumbe).
Te dice **a qué parada te conviene ir** para viajar más cómodo, cuánto tardas hasta **la estación El Labrador**,
y permite administrar todos los datos guardados en **PostgreSQL**.

Misma organización que [EcoTrace CRM](https://github.com/Johandlc/ecotrace-crm) (Spring Boot 4 · MVC por capas · SOLID ·
package by feature · Flyway · Spring Security), reorganizada con **backend y frontend en carpetas separadas**.

```
troletrace/
├── backend/            API Spring Boot 4 (Java 21+): REST + SOAP + APIs externas → PostgreSQL
├── frontend/           React 19 + Vite: shadcn/ui, MUI, Mantine, Motion, Visx, three.js
├── database/           crear-base.sql · simulacion-10000.sql · consultas-utiles.sql · pgadmin/servers.json · datos/
├── scripts/            generar-seed.mjs (V2 de Flyway) · generar-simulacion-sql.mjs (10 000 registros)
├── docker-compose.yml  (opcional) PostgreSQL 16 + pgAdmin 4
├── Dockerfile          una sola imagen: Spring Boot sirve la API y el frontend compilado
├── render.yaml         despliegue en Render (base + servicio web) con un clic
└── .github/workflows/  CI: pruebas del backend contra PostgreSQL, pruebas del frontend y build de Docker
```

## Ejecutar en tu Mac

Requisitos: **JDK 21 o superior** (tu JDK 25 sirve), **PostgreSQL** + **pgAdmin 4**, **Node 20+**. Maven viene en el wrapper (`./mvnw`).

1. **Crear la base** (una vez). En pgAdmin 4: clic derecho sobre tu servidor PostgreSQL → *Query Tool* → abre
   `database/crear-base.sql` → ▶. O en la terminal: `psql -U postgres -f database/crear-base.sql`
2. **Conectar pgAdmin 4 a la base del proyecto**: *Register → Server…*
   - General → Name: `TroleTrace`
   - Connection → Host `localhost` · Port `5432` · Maintenance database `troletrace` · Username `troletrace` · Password `troletrace`
   (o *Tools → Import/Export Servers* con `database/pgadmin/servers.json`).
3. **Backend** (perfil `dev`: Flyway crea las tablas, carga paradas/rutas/unidades y genera la simulación de 10 000 registros):
   ```bash
   cd backend && ./mvnw spring-boot:run
   ```
   Variables opcionales: `DB_URL`, `DB_USER`, `DB_PASSWORD`, `TROLETRACE_ADMIN_PASSWORD`, `SENSORES_API_URL`.
4. **Frontend** (otra terminal; el proxy de Vite manda `/api` y `/ws` al puerto 8080):
   ```bash
   cd frontend && npm install && npm run dev      # http://localhost:5173
   ```
5. **Pruebas del backend** (usan la base `troletrace_test`, que se limpia en cada corrida): `cd backend && ./mvnw test`

Cuentas de prueba (perfil dev y modo local): `admin / Admin123!` (Administrador) y `usuario / Usuario123!` (Usuario).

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
| `carga_datos` | Cada carga SOAP: registros pedidos, procesados, guardados, rechazados, estado y mensaje | `/api/v1/cargas` (+ `POST /cargas/simular-soap`) | Integraciones › Cargas SOAP masivas + Administración |
| `carga_error` | Cada registro rechazado: fila, parada, código y motivo | `/api/v1/cargas/{id}/errores` | Integraciones › Cargas SOAP masivas |

Cada CRUD expone `GET` (lista), `GET /{id}`, `POST`, `PUT /{id}`, `PATCH /{id}` y `DELETE /{id}`.
Migraciones Flyway: `V1__esquema_trolebus.sql` (esquema), `V2__datos_base_trolebus.sql` (generada por `node scripts/generar-seed.mjs`),
`V3__roles_admin_usuario.sql`, `V4__favoritas_avisos.sql` y `V5__cargas_y_relaciones.sql`.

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
├── usuario/         login por sesión + CSRF, roles, CRUD de usuarios (igual que EcoTrace)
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

El frontend separa **vistas** (`pages/`), **estado** (`store.jsx`) y **acceso a datos** (`api/`: `http.js` REST/SOAP, `local.js` modo local).

## REST y SOAP

**REST interna** (`/api/v1`, respuestas `{ success, message, data }`):
`GET /movilidad/estado?minuto=450&destinoId=1` · `GET /movilidad/recomendacion?origenId=28` · `GET /movilidad/mapa-calor` ·
`POST /simulaciones/ejecutar {"cantidad":10000}` · `POST /integracion/externa/sensores/sincronizar` · `POST /integracion/externa/clima/sincronizar`.

**APIs externas (REST)**:
- [Open-Meteo](https://open-meteo.com/) — clima real de Quito, sin API key. La lluvia aumenta la espera (+15 %) y reduce la velocidad (−10 %).
- **Proveedor de sensores de conteo (de prueba)** — `GET {SENSORES_API_URL}/conteos`. No existe una API pública con el
  conteo de personas en las paradas del Trolebús, así que responde un **proveedor de prueba** dentro del backend
  (`/simulador/sensores/v1`, "Contadores Andinos", ficticio). El cliente REST es real: para un proveedor de verdad basta
  `SENSORES_API_URL=https://…` y `SENSORES_SIMULADOR=false`. La API externa real del proyecto es Open-Meteo.

**SOAP 1.1 para introducir datos** — `POST /ws/afluencia` (contrato `backend/src/main/resources/wsdl/afluencia-trolebus.wsdl`).
Valida el sobre contra el XSD del WSDL, guarda en `afluencia` con fuente `SOAP` y abre una alerta si la parada se satura.

```bash
curl -u admin:Admin123! -H 'Content-Type: text/xml' -H 'SOAPAction: "urn:troletrace:afluencia:v1/RegistrarAfluencia"' \
  http://localhost:8080/ws/afluencia -d '<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/" xmlns:t="urn:troletrace:afluencia:v1">
  <soap:Body><t:RegistrarAfluenciaRequest><t:codigoParada>TR-28</t:codigoParada><t:personasEspera>240</t:personasEspera><t:sentido>SN</t:sentido></t:RegistrarAfluenciaRequest></soap:Body></soap:Envelope>'
```
La pantalla **Integraciones › Servicio SOAP** arma y envía estos sobres desde la web.

## Cargas SOAP masivas (2 000, 5 000, 10 000 y 100 000 registros)

**Integraciones › Cargas SOAP masivas** (o `POST /api/v1/cargas/simular-soap` con `{"cantidad":100000,"porcentajeErrores":5}`):

1. Se crea la fila en `carga_datos` (estado `EN_PROCESO`) y la carga corre en segundo plano.
2. Se generan lecturas de contadores con el mismo modelo de demanda y, a propósito, un % de registros malos
   (parada inexistente, personas negativas o sobre 5 000, fecha futura o mal escrita, sentido inválido, lecturas repetidas).
3. Se arman **sobres SOAP reales** `RegistrarAfluenciaLote` de 1 000 registros y cada registro se valida contra el WSDL y contra la base.
4. Lo válido se inserta por lotes en `afluencia` (con `carga_id`); cada rechazo va a `carga_error` con su fila y su motivo.
5. La pantalla consulta el avance cada 0,7 s y muestra procesados, **guardados**, **no guardados**, el motivo de cada rechazo
   y, si algo falla, un recuadro rojo con el error y cuántos registros alcanzaron a guardarse (estado `FALLIDA`).

Otro sistema puede mandar sus propios lotes a `/ws/afluencia` con la operación `RegistrarAfluenciaLote` (hasta 1 000 `<t:registro>`);
la respuesta trae `guardados`, `rechazados` y el detalle de hasta 100 rechazos.

## Prueba de estrés con datos válidos (2 000, 5 000 y 10 000 lecturas)

**Integraciones › Prueba de estrés** (sólo administrador). El navegador envía las lecturas **una por petición** y
10, 25 o 50 a la vez por la API REST real (`POST /api/v1/pruebas-estres/{id}/registros`): sesión, CSRF, validación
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
