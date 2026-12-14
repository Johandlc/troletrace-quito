# Guía para la defensa (Tarea 8.3, LP2)

Cada respuesta debe **mostrarse en el código**. Abajo están las preguntas del Anexo A con la respuesta corta y
el archivo que hay que abrir. Las rutas del backend son relativas a `backend/src/main/java/edu/uio/troletrace/`.

Orden de la revisión: 1) base de datos → 2) transacción REST → 3) validación (front, Insomnia, simulador) →
4) SOAP con el sistema externo → 5) carga masiva y saturación → 6) seguridad → 7) cambio en vivo → 8) preguntas.

## Qué abrir en cada paso de la revisión

| Paso | Qué mostrar | Dónde |
|---|---|---|
| 1. Base de datos | 16 tablas en 3FN, IDENTITY, FK, UNIQUE, CHECK, NUMERIC(10,2), índices | `docs/modelo-er.pdf`, `docs/bd.sql`, `backend/src/main/resources/db/migration/V8__rubrica_bd.sql` |
| 2. Transacción | Abordaje: unidad + afluencia + abordaje + alerta, todo o nada | `abordaje/repository/JdbcAbordajeRepository.java`, pantalla **Abordaje de unidades** |
| 3. Validación | Front (RHF + Zod), back (Bean Validation → 400), BD (UNIQUE/CHECK → 409) | `frontend/src/components/FormularioRegistro.jsx`, `abordaje/dto/AbordajeRequest.java`, `shared/exception/GlobalExceptionHandler.java` |
| 4. SOAP | WSDL, credencial en la cabecera, Fault, mismo Service que REST | `backend/src/main/resources/wsdl/afluencia-trolebus.wsdl`, `integracion/soap/afluencia/endpoint/AfluenciaSoapEndpoint.java` |
| 5. Carga masiva | Simulador (puerto 5174) por lotes, reporte por línea, informe | `simulador-externo/`, `afluencia/service/AfluenciaServiceImpl.java` (`guardarLote`), `docs/informe-saturacion.md` |
| 6. Seguridad | JWT, 401/403, BCrypt, interceptor y guard | `usuario/security/JwtService.java`, `usuario/security/JwtFiltro.java`, `usuario/config/SeguridadConfig.java`, `frontend/src/api/http.js` |

## Capas y SOLID

**¿Por qué el Controller no habla directo con el Repository?**
El Controller sólo traduce HTTP (lee el JSON, valida con `@Valid`, devuelve el código). Las reglas viven en el
Service, así se prueban sin HTTP y se reutilizan desde SOAP. Si el Controller llamara al Repository, la regla
quedaría duplicada en cada entrada. Mostrar: `abordaje/controller/AbordajeController.java` → llama a
`AbordajeService` (interfaz) → `AbordajeServiceImpl` → `AbordajeRepository` (interfaz) → `JdbcAbordajeRepository`.
Es la D de SOLID: el Controller depende de una interfaz, no de la clase concreta.

**¿Qué es un DTO y por qué no devuelves la entidad?**
Es el contrato JSON: sólo los campos que el cliente debe ver o mandar, con sus validaciones. La entidad tiene
relaciones perezosas de JPA y campos internos (por ejemplo `password_hash` en `Usuario`); devolverla expondría
eso y rompería el JSON. Mostrar: `usuario/dto/UsuarioResponse.java` (sin hash) frente a `usuario/model/Usuario.java`.

**¿Por qué SOAP y REST llaman al mismo Service?**
Para que un dato que entra por SOAP pase por las mismas reglas que uno que entra por REST. Mostrar:
`AfluenciaSoapEndpoint.java` llama a `afluencias.guardarLote(…)` de `AfluenciaService`, y las reglas comunes
están en `afluencia/rules/ReglasAfluencia.java`, que también usan `crear` y `reemplazar` del REST.

## REST

**¿Qué hacía el Servlet a mano que Spring hace por ti?**
Leer el cuerpo y convertir JSON ↔ objeto (Jackson), mapear URL y verbo al método (`@GetMapping`…), validar
(`@Valid`), poner el código de estado y las cabeceras, manejar excepciones en un solo lugar
(`@RestControllerAdvice`) y abrir/cerrar conexiones (pool HikariCP).

**¿Cuándo devuelves 201, 204, 400, 404 y 409?** (`shared/response/Respuestas.java` y `GlobalExceptionHandler.java`)
- **201 Created** + cabecera `Location` al crear (`POST`).
- **204 No Content** al borrar (`DELETE`).
- **400** cuando el cuerpo no cumple las validaciones; el `ApiError` trae `campos` con el error de cada campo.
- **404** cuando el id no existe (`ResourceNotFoundException`).
- **409** cuando choca con el estado de la base: UNIQUE repetido, CHECK violado o regla de negocio
  (por ejemplo, la unidad no tiene cupo en el abordaje).

**¿Qué significa que un verbo sea idempotente?**
Repetirlo deja el servidor igual que hacerlo una vez. `GET`, `PUT` y `DELETE` lo son; `POST` no (cada uno crea
otro registro). Por eso la carga SOAP usa `ON CONFLICT DO NOTHING`: reenviar un lote no duplica filas.

## JDBC, transacciones y PostgreSQL

**¿Qué hace `setAutoCommit(false)`?** (`JdbcAbordajeRepository.java`, línea ~52)
Abre una transacción manual: nada de lo que se ejecuta queda guardado hasta `commit()`. Sin eso, cada sentencia
se confirma sola.

**¿Qué pasa si falla la segunda línea de tu operación?**
Se lanza la excepción, el `catch` hace `rollback()` y se deshace también la primera: no queda la unidad con la
ocupación cambiada sin su abordaje. El Controller responde 409. Demostrarlo en Insomnia con
«Abordaje que excede la capacidad → 409» y ver que la ocupación de la unidad no cambió.

**¿Qué evita `PreparedStatement`?**
La inyección SQL: los valores viajan aparte con `?` y nunca se pegan al texto de la consulta. Además PostgreSQL
reutiliza el plan.

**¿Para qué sirve el índice que creaste?**
Para que buscar por esa columna no lea toda la tabla. Mostrar en `docs/informe-saturacion.md` la prueba e):
la misma consulta sobre 50 000+ filas con `EXPLAIN ANALYZE`, con índice (Index Scan) y sin índice (Seq Scan).
Los índices de las FK están en `V8__rubrica_bd.sql`.

## Formularios reactivos (React Hook Form + Zod)

El proyecto usa React (permitido por la rúbrica). Equivalencias con Angular:

| Angular | Aquí |
|---|---|
| `FormGroup` | `useForm({ resolver: zodResolver(esquema) })`: el formulario entero |
| `FormControl` | cada campo registrado con `register` o `<Controller>` |
| `Validators` | el esquema Zod (`z.string().min(3)`, `.regex`, `.refine`) |
| `FormArray` | `useFieldArray` (no se usó: no hay detalle repetible) |
| validador asíncrono | `.refine(async …)` del usuario disponible en `pages/Login.jsx` |
| validador de grupo | `.refine` / `.superRefine` sobre el objeto (contraseñas iguales, hora fin > inicio, ocupación ≤ capacidad) |

**¿Cómo muestras el error que devuelve el back?**
`lib/formularios.js` → `erroresDelServidor(err, setError)`: toma `campos` del `ApiError` (400) y llama a
`setError(campo, …)`, así el mensaje aparece debajo del campo, igual que uno del front.

**¿Qué es un Observable?** (pregunta de Angular)
Un flujo de valores en el tiempo al que uno se suscribe. En React el equivalente que usamos es la `Promise`
de `fetch` (un solo valor) y `watch()` de React Hook Form (se re-renderiza cuando cambia un campo).

## SOAP y sistema externo

**¿Qué son portType, binding y service en tu WSDL?** (`afluencia-trolebus.wsdl`)
- `portType` (línea ~225): la interfaz, qué operaciones hay y qué mensajes reciben y devuelven.
- `binding` (línea ~248): cómo viajan: SOAP 1.1 document/literal y la cabecera `Credencial`.
- `service` (línea ~276): dónde está: la URL `/ws/afluencia`.

**¿Qué genera wsimport?**
Las clases Java del contrato: una clase por elemento del XSD (`EnviarLoteRequest`, `Registro`…) y una interfaz
`AfluenciaPortType` con un método por operación, más el `Service` para obtener el puerto. Se usa así:
`wsimport -keep -p ec.contabus.cliente http://localhost:8080/ws/afluencia?wsdl`. Nuestro simulador hace lo
mismo sin librerías: `simulador-externo/src/soap.js` tiene una función por operación y manda el XML crudo con
`Content-Type: text/xml` (opción permitida por la rúbrica).

**¿Por qué SOAP para el sistema externo y REST para lo interno?**
El sistema externo es otra organización (los contadores de pasajeros): el WSDL es un contrato formal y
tipado que se valida con XSD antes de procesar, la credencial va en el sobre y los errores tienen un formato
estándar (Fault). Lo interno es nuestro front: JSON ligero, paginado y con JWT.

**¿Cuándo se devuelve un SOAP Fault?**
Cuando el sobre entero no se puede procesar: falta la credencial o es inválida (`CredencialesSoap.java`), el
lote está mal formado (`LOTE_INVALIDO`) o la carga ya está cerrada. Una fila mala **no** es Fault: se rechaza con
su número de línea y el resto del lote se guarda.

## Carga masiva

**¿Por qué por lotes y no una llamada SOAP por fila?**
Cada llamada paga la red, el parseo del sobre, la credencial y un commit. Con lotes eso se paga una vez cada
1 000 filas y se usa `batchUpdate` (JDBC batch). Ver la diferencia medida en `docs/informe-saturacion.md`
(prueba a frente a b).

**¿Qué es el pool de conexiones y qué pasó con 3 sistemas externos a la vez?**
Un grupo fijo de conexiones abiertas a PostgreSQL (HikariCP) que se prestan y devuelven; abrir una conexión
nueva cuesta mucho. Con 3 sistemas a la vez cada lote toma una conexión sólo mientras dura su transacción.
El resultado de la prueba d) (pool de 10 y pool de 3) está en el informe.

**¿Por qué paginar en el servidor?**
Para no mandar 50 000 filas al navegador: la base devuelve sólo la página pedida (`PageRequest` de Spring Data, que PostgreSQL ejecuta con `LIMIT/OFFSET`) y el total
va en `X-Total-Count`. Mostrar: `GET /api/v1/afluencias?pagina=0&tamano=20` en Insomnia.

## Seguridad

**Autenticar vs. autorizar; 401 vs. 403.**
Autenticar es comprobar quién eres (login, token válido). Autorizar es comprobar qué puedes hacer (rol).
**401**: no hay token, está alterado o vencido (`JwtFiltro.java`). **403**: el token es válido pero el rol no
alcanza (`SeguridadConfig.java`, la matriz con `requestMatchers(...).hasRole("ADMIN")`).

**¿Cuáles son las 3 partes de un JWT?**
`header.payload.firma`, cada una en Base64URL. El header dice el algoritmo (HS256); el payload trae `sub`,
`rol`, `iat` y `exp`; la firma es HMAC-SHA256 de las dos primeras con la clave secreta
(`TROLETRACE_JWT_SECRET`). Si alguien cambia el rol en el payload, la firma ya no coincide → 401.
Mostrar: `usuario/security/JwtService.java`.

**¿Por qué BCrypt y no SHA-256?**
SHA-256 es rápido (millones por segundo) y sin sal, así que se puede atacar por fuerza bruta o con tablas.
BCrypt es lento a propósito (factor de costo), lleva una sal aleatoria por clave y se compara con
`matches()`, nunca con `equals()`.

**¿Qué hace el interceptor?** (`frontend/src/api/http.js`)
Agrega `Authorization: Bearer <token>` a cada petición y, si el back responde 401, borra el token y manda al
login. El guard por rol es `Protegida` en `frontend/src/App.jsx` (usa `puedeVer` de `lib/roles.js`), y los
botones de editar sólo aparecen si el rol es ADMIN.

**¿Cómo se crea el primer administrador?**
`usuario/config/UsuariosIniciales.java`: si no hay ningún ADMIN, lo crea con la clave de la variable de
entorno `TROLETRACE_ADMIN_PASSWORD` (en BCrypt).

## Ideas para el cambio en vivo

Cambios pequeños que se ven en todas las capas y se explican en 5 minutos:
- Subir el límite de personas por lectura: `afluencia/rules/ReglasAfluencia.java` (SOAP y REST lo usan) y el
  esquema Zod de `FormularioRegistro.jsx`.
- Agregar un campo obligatorio a la parada: migración `V9__…sql` + `ParadaDto` (`@NotBlank`) + columna en
  `pages/Administracion.jsx`.
- Cambiar el tamaño máximo del lote SOAP: `maxOccurs` en el WSDL y el control del simulador.
