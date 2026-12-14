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

--
-- PostgreSQL database dump
--

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: fn_actividad_usuario(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.fn_actividad_usuario() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    IF NEW.usuario_id IS NULL AND NEW.usuario IS NOT NULL THEN
        SELECT id INTO NEW.usuario_id FROM usuario WHERE lower(username) = lower(NEW.usuario);
    END IF;
    RETURN NEW;
END;
$$;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: abordaje; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.abordaje (
    id bigint NOT NULL,
    unidad_id bigint NOT NULL,
    parada_id bigint NOT NULL,
    afluencia_id bigint,
    usuario_id bigint,
    suben integer NOT NULL,
    bajan integer NOT NULL,
    quedan_esperando integer NOT NULL,
    ocupacion_antes integer NOT NULL,
    ocupacion_despues integer NOT NULL,
    tarifa_cobrada numeric(10,2) NOT NULL,
    sentido character varying(2) NOT NULL,
    registrado_en timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT abordaje_bajan_check CHECK (((bajan >= 0) AND (bajan <= 300))),
    CONSTRAINT abordaje_ocupacion_antes_check CHECK ((ocupacion_antes >= 0)),
    CONSTRAINT abordaje_ocupacion_despues_check CHECK ((ocupacion_despues >= 0)),
    CONSTRAINT abordaje_quedan_esperando_check CHECK (((quedan_esperando >= 0) AND (quedan_esperando <= 5000))),
    CONSTRAINT abordaje_sentido_check CHECK (((sentido)::text = ANY ((ARRAY['SN'::character varying, 'NS'::character varying])::text[]))),
    CONSTRAINT abordaje_suben_check CHECK (((suben >= 0) AND (suben <= 300))),
    CONSTRAINT abordaje_tarifa_cobrada_check CHECK ((tarifa_cobrada >= (0)::numeric)),
    CONSTRAINT ck_abordaje_ocupacion CHECK ((ocupacion_despues = ((ocupacion_antes - bajan) + suben)))
);

--
-- Name: TABLE abordaje; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.abordaje IS 'Una unidad recoge y deja pasajeros en una parada: actualiza la unidad, la afluencia y cobra el pasaje en una transacción.';

--
-- Name: abordaje_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.abordaje ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.abordaje_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);

--
-- Name: actividad; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.actividad (
    fecha timestamp with time zone NOT NULL,
    texto character varying(400) NOT NULL,
    tono character varying(10) NOT NULL,
    usuario character varying(40),
    usuario_id bigint,
    id bigint NOT NULL
);

--
-- Name: actividad_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.actividad ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.actividad_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);

--
-- Name: afluencia; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.afluencia (
    id bigint NOT NULL,
    parada_id bigint NOT NULL,
    registrado_en timestamp with time zone NOT NULL,
    personas_espera integer NOT NULL,
    ingresos integer DEFAULT 0 NOT NULL,
    salidas integer DEFAULT 0 NOT NULL,
    sentido character varying(2) NOT NULL,
    fuente character varying(12) NOT NULL,
    simulacion_id bigint,
    creado_en timestamp with time zone,
    actualizado_en timestamp with time zone,
    carga_id bigint,
    lectura_clima_id bigint,
    minuto_quito smallint GENERATED ALWAYS AS ((((EXTRACT(hour FROM (registrado_en AT TIME ZONE 'America/Guayaquil'::text)) * (60)::numeric) + EXTRACT(minute FROM (registrado_en AT TIME ZONE 'America/Guayaquil'::text))))::smallint) STORED,
    CONSTRAINT afluencia_fuente_check CHECK (((fuente)::text = ANY ((ARRAY['MANUAL'::character varying, 'SOAP'::character varying, 'API_EXTERNA'::character varying, 'SIMULACION'::character varying, 'MODELO'::character varying])::text[]))),
    CONSTRAINT afluencia_ingresos_check CHECK ((ingresos >= 0)),
    CONSTRAINT afluencia_personas_espera_check CHECK ((personas_espera >= 0)),
    CONSTRAINT afluencia_salidas_check CHECK ((salidas >= 0)),
    CONSTRAINT afluencia_sentido_check CHECK (((sentido)::text = ANY ((ARRAY['SN'::character varying, 'NS'::character varying])::text[])))
);

--
-- Name: afluencia_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.afluencia ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.afluencia_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);

--
-- Name: alerta; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.alerta (
    id bigint NOT NULL,
    parada_id bigint NOT NULL,
    nivel character varying(8) NOT NULL,
    mensaje character varying(300) NOT NULL,
    ocupacion_pct integer,
    atendida boolean DEFAULT false NOT NULL,
    atendida_en timestamp with time zone,
    creado_en timestamp with time zone,
    actualizado_en timestamp with time zone,
    afluencia_id bigint,
    carga_id bigint,
    CONSTRAINT alerta_nivel_check CHECK (((nivel)::text = ANY ((ARRAY['INFO'::character varying, 'MEDIA'::character varying, 'ALTA'::character varying, 'CRITICA'::character varying])::text[])))
);

--
-- Name: alerta_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.alerta ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.alerta_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);

--
-- Name: aviso; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.aviso (
    id bigint NOT NULL,
    usuario_id bigint NOT NULL,
    parada_id bigint NOT NULL,
    umbral_pct integer NOT NULL,
    hora_desde character varying(5),
    hora_hasta character varying(5),
    activo boolean DEFAULT true NOT NULL,
    ultimo_envio timestamp with time zone,
    creado_en timestamp with time zone,
    actualizado_en timestamp with time zone,
    CONSTRAINT aviso_umbral_pct_check CHECK (((umbral_pct >= 5) AND (umbral_pct <= 150)))
);

--
-- Name: TABLE aviso; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.aviso IS 'Aviso al usuario cuando la ocupación de una parada baja del umbral (en su franja horaria).';

--
-- Name: aviso_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.aviso ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.aviso_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);

--
-- Name: carga_datos; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.carga_datos (
    id bigint NOT NULL,
    tipo character varying(16) NOT NULL,
    solicitados integer NOT NULL,
    procesados integer DEFAULT 0 NOT NULL,
    guardados integer DEFAULT 0 NOT NULL,
    rechazados integer DEFAULT 0 NOT NULL,
    porcentaje_errores integer DEFAULT 0 NOT NULL,
    estado character varying(12) NOT NULL,
    mensaje character varying(500),
    duracion_ms bigint,
    usuario_id bigint,
    iniciado_en timestamp with time zone NOT NULL,
    terminado_en timestamp with time zone,
    creado_en timestamp with time zone,
    actualizado_en timestamp with time zone,
    duplicados integer DEFAULT 0 NOT NULL,
    sistema_externo_id bigint,
    archivo character varying(120),
    tamano_lote integer,
    lotes integer DEFAULT 0 NOT NULL,
    CONSTRAINT carga_datos_duplicados_check CHECK ((duplicados >= 0)),
    CONSTRAINT carga_datos_estado_check CHECK (((estado)::text = ANY ((ARRAY['EN_PROCESO'::character varying, 'COMPLETADA'::character varying, 'CON_ERRORES'::character varying, 'FALLIDA'::character varying])::text[]))),
    CONSTRAINT carga_datos_lotes_check CHECK ((lotes >= 0)),
    CONSTRAINT carga_datos_porcentaje_errores_check CHECK (((porcentaje_errores >= 0) AND (porcentaje_errores <= 50))),
    CONSTRAINT carga_datos_solicitados_check CHECK (((solicitados >= 1) AND (solicitados <= 1000000))),
    CONSTRAINT carga_datos_tamano_lote_check CHECK (((tamano_lote >= 1) AND (tamano_lote <= 5000))),
    CONSTRAINT carga_datos_tipo_check CHECK (((tipo)::text = ANY ((ARRAY['SOAP_SIMULADO'::character varying, 'SOAP'::character varying, 'CSV'::character varying, 'SENSORES'::character varying, 'ESTRES'::character varying])::text[]))),
    CONSTRAINT ck_carga_cuentas CHECK (((((guardados + duplicados) + rechazados) <= procesados) AND (procesados <= solicitados)))
);

--
-- Name: TABLE carga_datos; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.carga_datos IS 'Cargas masivas de afluencia (SOAP simulado, SOAP por lotes, CSV) con su resultado.';

--
-- Name: carga_datos_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.carga_datos ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.carga_datos_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);

--
-- Name: carga_error; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.carga_error (
    id bigint NOT NULL,
    carga_id bigint NOT NULL,
    fila integer NOT NULL,
    codigo_parada character varying(20),
    parada_id bigint,
    codigo character varying(40) NOT NULL,
    mensaje character varying(300) NOT NULL,
    creado_en timestamp with time zone DEFAULT now() NOT NULL
);

--
-- Name: TABLE carga_error; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.carga_error IS 'Registros rechazados de una carga y el motivo (parada inexistente, fuera de rango, fecha futura…).';

--
-- Name: carga_error_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.carga_error ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.carga_error_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);

--
-- Name: lectura_clima; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.lectura_clima (
    id bigint NOT NULL,
    registrado_en timestamp with time zone NOT NULL,
    temperatura double precision,
    precipitacion double precision,
    probabilidad_lluvia integer,
    codigo_tiempo integer,
    descripcion character varying(60),
    fuente character varying(40) DEFAULT 'Open-Meteo'::character varying NOT NULL,
    creado_en timestamp with time zone,
    actualizado_en timestamp with time zone
);

--
-- Name: lectura_clima_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.lectura_clima ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.lectura_clima_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);

--
-- Name: parada; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.parada (
    id bigint NOT NULL,
    codigo character varying(12) NOT NULL,
    nombre character varying(80) NOT NULL,
    tipo character varying(12) NOT NULL,
    orden integer NOT NULL,
    latitud double precision NOT NULL,
    longitud double precision NOT NULL,
    km_desde_labrador double precision DEFAULT 0 NOT NULL,
    capacidad integer NOT NULL,
    sector character varying(10) NOT NULL,
    conexiones character varying(160),
    activa boolean DEFAULT true NOT NULL,
    creado_en timestamp with time zone,
    actualizado_en timestamp with time zone,
    CONSTRAINT parada_capacidad_check CHECK ((capacidad > 0)),
    CONSTRAINT parada_sector_check CHECK (((sector)::text = ANY ((ARRAY['NORTE'::character varying, 'CENTRO'::character varying, 'SUR'::character varying])::text[]))),
    CONSTRAINT parada_tipo_check CHECK (((tipo)::text = ANY ((ARRAY['TERMINAL'::character varying, 'ESTACION'::character varying, 'PARADA'::character varying])::text[])))
);

--
-- Name: parada_favorita; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.parada_favorita (
    id bigint NOT NULL,
    usuario_id bigint NOT NULL,
    parada_id bigint NOT NULL,
    alias character varying(40),
    creado_en timestamp with time zone,
    actualizado_en timestamp with time zone
);

--
-- Name: TABLE parada_favorita; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.parada_favorita IS 'Paradas que cada usuario marcó con estrella; el Inicio muestra su estado actual.';

--
-- Name: parada_favorita_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.parada_favorita ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.parada_favorita_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);

--
-- Name: parada_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.parada ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.parada_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);

--
-- Name: prueba_estres; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.prueba_estres (
    carga_id bigint NOT NULL,
    concurrencia integer NOT NULL,
    peticiones_ok integer,
    peticiones_fallidas integer,
    duracion_ms bigint,
    peticiones_por_seg numeric(10,2),
    latencia_promedio_ms numeric(10,2),
    latencia_p50_ms numeric(10,2),
    latencia_p95_ms numeric(10,2),
    latencia_p99_ms numeric(10,2),
    latencia_max_ms numeric(10,2),
    servidor_promedio_ms numeric(10,3),
    errores_http character varying(300),
    verificados_bd integer,
    dias_cubiertos integer,
    paradas_cubiertas integer,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    id bigint NOT NULL,
    CONSTRAINT prueba_estres_concurrencia_check CHECK (((concurrencia >= 1) AND (concurrencia <= 100)))
);

--
-- Name: TABLE prueba_estres; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.prueba_estres IS 'Métricas de cada prueba de estrés (latencias, peticiones por segundo, verificación en la base).';

--
-- Name: prueba_estres_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.prueba_estres ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.prueba_estres_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);

--
-- Name: ruta; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ruta (
    id bigint NOT NULL,
    codigo character varying(10) NOT NULL,
    nombre character varying(80) NOT NULL,
    descripcion character varying(250),
    parada_origen_id bigint NOT NULL,
    parada_destino_id bigint NOT NULL,
    color character varying(9) DEFAULT '#00205B'::character varying NOT NULL,
    frecuencia_min integer NOT NULL,
    hora_inicio time without time zone NOT NULL,
    hora_fin time without time zone NOT NULL,
    velocidad_kmh double precision DEFAULT 25 NOT NULL,
    activa boolean DEFAULT true NOT NULL,
    creado_en timestamp with time zone,
    actualizado_en timestamp with time zone,
    tarifa numeric(10,2) DEFAULT 0.35 NOT NULL,
    CONSTRAINT ck_ruta_tarifa CHECK (((tarifa >= (0)::numeric) AND (tarifa <= (10)::numeric))),
    CONSTRAINT ruta_frecuencia_min_check CHECK (((frecuencia_min >= 1) AND (frecuencia_min <= 120)))
);

--
-- Name: COLUMN ruta.tarifa; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.ruta.tarifa IS 'Pasaje en USD (Trolebús: 0,35).';

--
-- Name: ruta_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.ruta ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.ruta_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);

--
-- Name: simulacion; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.simulacion (
    id bigint NOT NULL,
    nombre character varying(100) NOT NULL,
    cantidad integer NOT NULL,
    semilla bigint NOT NULL,
    fecha_base date NOT NULL,
    factor_lluvia double precision DEFAULT 1.00 NOT NULL,
    estado character varying(12) NOT NULL,
    registros_generados integer DEFAULT 0 NOT NULL,
    duracion_ms bigint,
    creado_en timestamp with time zone,
    actualizado_en timestamp with time zone,
    CONSTRAINT simulacion_cantidad_check CHECK (((cantidad >= 1) AND (cantidad <= 200000))),
    CONSTRAINT simulacion_estado_check CHECK (((estado)::text = ANY ((ARRAY['PENDIENTE'::character varying, 'COMPLETADA'::character varying, 'FALLIDA'::character varying])::text[])))
);

--
-- Name: simulacion_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.simulacion ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.simulacion_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);

--
-- Name: sistema_externo; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.sistema_externo (
    id bigint NOT NULL,
    codigo character varying(40) NOT NULL,
    nombre character varying(120) NOT NULL,
    clave_hash character varying(100) NOT NULL,
    activo boolean DEFAULT true NOT NULL,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT ck_sistema_externo_codigo CHECK (((codigo)::text ~ '^[A-Z0-9][A-Z0-9_-]{2,39}$'::text))
);

--
-- Name: TABLE sistema_externo; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.sistema_externo IS 'Sistemas que envían cargas por SOAP; su credencial viaja en la cabecera del sobre.';

--
-- Name: sistema_externo_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.sistema_externo ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.sistema_externo_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);

--
-- Name: unidad; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.unidad (
    id bigint NOT NULL,
    codigo character varying(12) NOT NULL,
    modelo character varying(80) NOT NULL,
    capacidad integer NOT NULL,
    estado character varying(16) NOT NULL,
    ruta_id bigint,
    parada_actual_id bigint,
    ocupacion integer DEFAULT 0 NOT NULL,
    anio integer,
    creado_en timestamp with time zone,
    actualizado_en timestamp with time zone,
    CONSTRAINT ck_unidad_ocupacion CHECK ((ocupacion <= capacidad)),
    CONSTRAINT unidad_capacidad_check CHECK ((capacidad > 0)),
    CONSTRAINT unidad_estado_check CHECK (((estado)::text = ANY ((ARRAY['OPERATIVA'::character varying, 'MANTENIMIENTO'::character varying, 'FUERA_SERVICIO'::character varying])::text[]))),
    CONSTRAINT unidad_ocupacion_check CHECK ((ocupacion >= 0))
);

--
-- Name: unidad_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.unidad ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.unidad_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);

--
-- Name: usuario; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.usuario (
    id bigint NOT NULL,
    username character varying(40) NOT NULL,
    password_hash character varying(100) NOT NULL,
    nombre_completo character varying(120) NOT NULL,
    correo character varying(120),
    rol character varying(20) NOT NULL,
    activo boolean DEFAULT true NOT NULL,
    intentos_fallidos integer DEFAULT 0 NOT NULL,
    bloqueado_hasta timestamp with time zone,
    ultimo_acceso timestamp with time zone,
    creado_en timestamp with time zone,
    actualizado_en timestamp with time zone,
    CONSTRAINT usuario_rol_check CHECK (((rol)::text = ANY ((ARRAY['ADMIN'::character varying, 'USUARIO'::character varying])::text[])))
);

--
-- Name: COLUMN usuario.rol; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.usuario.rol IS 'ADMIN: todo el CRM. USUARIO: planificador, flujo, corredor 3D y rutas (sólo lectura).';

--
-- Name: usuario_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.usuario ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.usuario_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);

--
-- Data for Name: abordaje; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.abordaje (id, unidad_id, parada_id, afluencia_id, usuario_id, suben, bajan, quedan_esperando, ocupacion_antes, ocupacion_despues, tarifa_cobrada, sentido, registrado_en) OVERRIDING SYSTEM VALUE VALUES
	(1, 4, 1, NULL, 1, 120, 0, 600, 10, 130, 42.00, 'NS', '2026-12-01 22:35:00+00'),
	(2, 3, 11, NULL, 1, 25, 60, 40, 140, 105, 8.75, 'NS', '2026-12-01 18:02:00+00'),
	(3, 2, 22, NULL, 1, 90, 5, 300, 20, 105, 31.50, 'SN', '2026-12-01 12:18:00+00'),
	(4, 1, 28, NULL, 1, 40, 12, 80, 60, 88, 14.00, 'SN', '2026-12-01 12:14:00+00'),
	(5, 1, 35, NULL, 1, 60, 0, 120, 0, 60, 21.00, 'SN', '2026-12-01 12:05:00+00');

--
-- Data for Name: actividad; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.actividad (fecha, texto, tono, usuario, usuario_id, id) OVERRIDING SYSTEM VALUE VALUES
	('2026-12-01 11:55:00+00', 'Inicio de operación del día', 'neutral', 'sistema', NULL, 1),
	('2026-12-01 12:05:00+00', 'Abordaje: TB-001 en Terminal Quitumbe (+60)', 'int', 'sistema', NULL, 2),
	('2026-12-01 03:00:00+00', 'Carga SOAP de CONTABUS-NORTE: 1200 insertadas', 'ext', 'sistema', NULL, 3),
	('2026-12-01 03:05:00+00', 'Carga SOAP de CONTABUS-SUR: 10 rechazadas, 2 duplicadas', 'warn', 'sistema', NULL, 4),
	('2026-12-03 15:10:00+00', 'Prueba de estrés: 10 000 lecturas verificadas', 'ok', 'sistema', NULL, 5);

--
-- Data for Name: afluencia; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.afluencia (id, parada_id, registrado_en, personas_espera, ingresos, salidas, sentido, fuente, simulacion_id, creado_en, actualizado_en, carga_id, lectura_clima_id) OVERRIDING SYSTEM VALUE VALUES
	(1, 35, '2026-12-01 12:10:00+00', 520, 310, 40, 'SN', 'MANUAL', NULL, '2026-12-14 16:46:05.563063+00', '2026-12-14 16:46:05.563063+00', NULL, 1),
	(2, 28, '2026-12-01 12:15:00+00', 240, 150, 20, 'SN', 'MANUAL', NULL, '2026-12-14 16:46:05.563063+00', '2026-12-14 16:46:05.563063+00', NULL, 1),
	(3, 22, '2026-12-01 12:20:00+00', 610, 380, 95, 'SN', 'MANUAL', NULL, '2026-12-14 16:46:05.563063+00', '2026-12-14 16:46:05.563063+00', NULL, 1),
	(4, 11, '2026-12-01 18:05:00+00', 90, 70, 60, 'NS', 'MANUAL', NULL, '2026-12-14 16:46:05.563063+00', '2026-12-14 16:46:05.563063+00', NULL, 2),
	(5, 15, '2026-12-01 18:10:00+00', 140, 95, 80, 'NS', 'MANUAL', NULL, '2026-12-14 16:46:05.563063+00', '2026-12-14 16:46:05.563063+00', NULL, 2),
	(6, 1, '2026-12-01 22:40:00+00', 930, 520, 210, 'NS', 'MANUAL', NULL, '2026-12-14 16:46:05.563063+00', '2026-12-14 16:46:05.563063+00', NULL, 3),
	(7, 3, '2026-12-01 22:45:00+00', 300, 180, 60, 'NS', 'MANUAL', NULL, '2026-12-14 16:46:05.563063+00', '2026-12-14 16:46:05.563063+00', NULL, 3),
	(8, 8, '2026-12-02 12:30:00+00', 210, 130, 110, 'SN', 'SOAP', NULL, '2026-12-14 16:46:05.563063+00', '2026-12-14 16:46:05.563063+00', NULL, 4),
	(9, 12, '2026-12-02 23:10:00+00', 260, 160, 90, 'NS', 'API_EXTERNA', NULL, '2026-12-14 16:46:05.563063+00', '2026-12-14 16:46:05.563063+00', NULL, 5),
	(10, 32, '2026-12-02 23:20:00+00', 450, 260, 70, 'NS', 'API_EXTERNA', NULL, '2026-12-14 16:46:05.563063+00', '2026-12-14 16:46:05.563063+00', NULL, 5);

--
-- Data for Name: alerta; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.alerta (id, parada_id, nivel, mensaje, ocupacion_pct, atendida, atendida_en, creado_en, actualizado_en, afluencia_id, carga_id) OVERRIDING SYSTEM VALUE VALUES
	(1, 1, 'CRITICA', 'El Labrador: 930 personas esperando', 103, false, NULL, '2026-12-01 22:40:00+00', '2026-12-01 22:40:00+00', 6, NULL),
	(2, 22, 'CRITICA', 'El Recreo: 610 personas esperando', 87, true, '2026-12-01 12:40:00+00', '2026-12-01 12:20:00+00', '2026-12-01 12:20:00+00', 3, NULL),
	(3, 28, 'MEDIA', 'Solanda: 240 personas esperando', 80, true, '2026-12-01 12:35:00+00', '2026-12-01 12:15:00+00', '2026-12-01 12:15:00+00', 2, NULL),
	(4, 32, 'ALTA', 'Morán Valverde: 450 personas esperando', 69, false, NULL, '2026-12-02 23:20:00+00', '2026-12-02 23:20:00+00', 10, NULL),
	(5, 35, 'ALTA', 'Terminal Quitumbe: 520 personas esperando', 58, true, '2026-12-01 12:30:00+00', '2026-12-01 12:10:00+00', '2026-12-01 12:10:00+00', 1, NULL);

--
-- Data for Name: aviso; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.aviso (id, usuario_id, parada_id, umbral_pct, hora_desde, hora_hasta, activo, ultimo_envio, creado_en, actualizado_en) OVERRIDING SYSTEM VALUE VALUES
	(1, 3, 1, 60, '17:00', '19:00', true, NULL, '2026-12-14 16:46:05.569223+00', '2026-12-14 16:46:05.569223+00'),
	(2, 4, 15, 40, NULL, NULL, true, NULL, '2026-12-14 16:46:05.569223+00', '2026-12-14 16:46:05.569223+00'),
	(3, 2, 22, 50, '06:00', '07:30', true, NULL, '2026-12-14 16:46:05.569223+00', '2026-12-14 16:46:05.569223+00'),
	(4, 1, 28, 40, '06:30', '08:00', true, NULL, '2026-12-14 16:46:05.569223+00', '2026-12-14 16:46:05.569223+00'),
	(5, 5, 35, 30, '05:30', '07:00', false, NULL, '2026-12-14 16:46:05.569223+00', '2026-12-14 16:46:05.569223+00');

--
-- Data for Name: carga_datos; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.carga_datos (id, tipo, solicitados, procesados, guardados, rechazados, porcentaje_errores, estado, mensaje, duracion_ms, usuario_id, iniciado_en, terminado_en, creado_en, actualizado_en, duplicados, sistema_externo_id, archivo, tamano_lote, lotes) OVERRIDING SYSTEM VALUE VALUES
	(1, 'SOAP', 1200, 1200, 1200, 0, 0, 'COMPLETADA', '1200 insertadas, 0 duplicadas y 0 rechazadas de 1200', 1840, NULL, '2026-12-01 03:00:00+00', '2026-12-01 03:00:01.84+00', '2026-12-14 16:46:05.570877+00', '2026-12-14 16:46:05.570877+00', 0, 1, 'norte-semana-47.csv', 200, 6),
	(2, 'SOAP', 1500, 1500, 1488, 10, 0, 'CON_ERRORES', '1488 insertadas, 2 duplicadas y 10 rechazadas de 1500', 2210, NULL, '2026-12-01 03:05:00+00', '2026-12-01 03:05:02.21+00', '2026-12-14 16:46:05.570877+00', '2026-12-14 16:46:05.570877+00', 2, 2, 'sur-semana-47.csv', 500, 3),
	(3, 'SOAP', 800, 800, 800, 0, 0, 'COMPLETADA', '800 insertadas, 0 duplicadas y 0 rechazadas de 800', 1015, NULL, '2026-12-02 04:00:00+00', '2026-12-02 04:00:01.015+00', '2026-12-14 16:46:05.570877+00', '2026-12-14 16:46:05.570877+00', 0, 3, 'torniquetes-2026-12-01.csv', 800, 1),
	(4, 'SOAP', 600, 600, 590, 4, 0, 'CON_ERRORES', '590 insertadas, 6 duplicadas y 4 rechazadas de 600', 902, NULL, '2026-12-02 04:10:00+00', '2026-12-02 04:10:00.902+00', '2026-12-14 16:46:05.570877+00', '2026-12-14 16:46:05.570877+00', 6, 4, 'andenes-2026-12-01.csv', 100, 6),
	(5, 'SOAP', 300, 300, 300, 0, 0, 'COMPLETADA', '300 insertadas, 0 duplicadas y 0 rechazadas de 300', 455, NULL, '2026-12-03 03:00:00+00', '2026-12-03 03:00:00.455+00', '2026-12-14 16:46:05.570877+00', '2026-12-14 16:46:05.570877+00', 0, 1, 'norte-2026-12-02.csv', 300, 1),
	(6, 'ESTRES', 2000, 2000, 2000, 0, 0, 'COMPLETADA', '2000 de 2000 lecturas guardadas y verificadas en PostgreSQL', 2400, NULL, '2026-12-03 15:00:00+00', '2026-12-03 15:00:02.4+00', '2026-12-14 16:46:05.574279+00', '2026-12-14 16:46:05.574279+00', 0, NULL, NULL, NULL, 0),
	(7, 'ESTRES', 5000, 5000, 5000, 0, 0, 'COMPLETADA', '5000 de 5000 lecturas guardadas y verificadas en PostgreSQL', 5600, NULL, '2026-12-03 15:05:00+00', '2026-12-03 15:05:05.6+00', '2026-12-14 16:46:05.574279+00', '2026-12-14 16:46:05.574279+00', 0, NULL, NULL, NULL, 0),
	(8, 'ESTRES', 10000, 10000, 10000, 0, 0, 'COMPLETADA', '10000 de 10000 lecturas guardadas y verificadas en PostgreSQL', 11800, NULL, '2026-12-03 15:10:00+00', '2026-12-03 15:10:11.8+00', '2026-12-14 16:46:05.574279+00', '2026-12-14 16:46:05.574279+00', 0, NULL, NULL, NULL, 0),
	(9, 'ESTRES', 10000, 10000, 10000, 0, 0, 'COMPLETADA', '10000 de 10000 lecturas guardadas y verificadas en PostgreSQL', 9100, NULL, '2026-12-03 15:20:00+00', '2026-12-03 15:20:09.1+00', '2026-12-14 16:46:05.574279+00', '2026-12-14 16:46:05.574279+00', 0, NULL, NULL, NULL, 0),
	(10, 'ESTRES', 2000, 2000, 2000, 0, 0, 'COMPLETADA', '2000 de 2000 lecturas guardadas y verificadas en PostgreSQL', 2100, NULL, '2026-12-03 15:30:00+00', '2026-12-03 15:30:02.1+00', '2026-12-14 16:46:05.574279+00', '2026-12-14 16:46:05.574279+00', 0, NULL, NULL, NULL, 0);

--
-- Data for Name: carga_error; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.carga_error (id, carga_id, fila, codigo_parada, parada_id, codigo, mensaje, creado_en) OVERRIDING SYSTEM VALUE VALUES
	(1, 2, 870, 'TR-30', 30, 'DUPLICADO', 'Ya existe una lectura de Químiag en esa fecha y hora', '2026-12-14 16:46:05.573029+00'),
	(2, 2, 233, 'TR-28', 28, 'FORMATO_FECHA', 'fechaHora no es una fecha válida: ''2026-11-31 07h''', '2026-12-14 16:46:05.573029+00'),
	(3, 2, 14, 'TR-99', NULL, 'PARADA_DESCONOCIDA', 'No existe la parada ''TR-99''', '2026-12-14 16:46:05.573029+00'),
	(4, 4, 302, '', NULL, 'CAMPO_VACIO', 'Falta el código de la parada', '2026-12-14 16:46:05.573029+00'),
	(5, 4, 41, 'TR-12', 12, 'PERSONAS_FUERA_DE_RANGO', 'personasEspera = 9999 (debe estar entre 0 y 5000)', '2026-12-14 16:46:05.573029+00');

--
-- Data for Name: lectura_clima; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.lectura_clima (id, registrado_en, temperatura, precipitacion, probabilidad_lluvia, codigo_tiempo, descripcion, fuente, creado_en, actualizado_en) OVERRIDING SYSTEM VALUE VALUES
	(1, '2026-12-01 12:00:00+00', 11.2, 0, 10, 1, 'Mayormente despejado', 'Open-Meteo', '2026-12-14 16:46:05.561647+00', '2026-12-14 16:46:05.561647+00'),
	(2, '2026-12-01 18:00:00+00', 18.4, 0, 25, 2, 'Parcialmente nublado', 'Open-Meteo', '2026-12-14 16:46:05.561647+00', '2026-12-14 16:46:05.561647+00'),
	(3, '2026-12-01 22:00:00+00', 14.9, 2.3, 80, 61, 'Lluvia ligera', 'Open-Meteo', '2026-12-14 16:46:05.561647+00', '2026-12-14 16:46:05.561647+00'),
	(4, '2026-12-02 12:00:00+00', 10.8, 0.4, 55, 51, 'Llovizna', 'Open-Meteo', '2026-12-14 16:46:05.561647+00', '2026-12-14 16:46:05.561647+00'),
	(5, '2026-12-02 23:00:00+00', 13.6, 4.1, 90, 63, 'Lluvia moderada', 'Open-Meteo', '2026-12-14 16:46:05.561647+00', '2026-12-14 16:46:05.561647+00');

--
-- Data for Name: parada; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.parada (id, codigo, nombre, tipo, orden, latitud, longitud, km_desde_labrador, capacidad, sector, conexiones, activa, creado_en, actualizado_en) OVERRIDING SYSTEM VALUE VALUES
	(1, 'TR-01', 'El Labrador', 'TERMINAL', 1, -0.15462, -78.48687, 0, 900, 'NORTE', 'Estación multimodal: Metro de Quito y alimentadores', true, '2026-12-14 16:46:05.157997+00', '2026-12-14 16:46:05.157997+00'),
	(2, 'TR-02', 'Plaza de Toros', 'PARADA', 2, -0.16208, -78.48579, 1.35, 260, 'NORTE', 'Metro: Jipijapa (cercana)', true, '2026-12-14 16:46:05.157997+00', '2026-12-14 16:46:05.157997+00'),
	(3, 'TR-03', 'La Y', 'PARADA', 3, -0.17119, -78.48751, 2.38, 320, 'NORTE', 'Alimentadores', true, '2026-12-14 16:46:05.157997+00', '2026-12-14 16:46:05.157997+00'),
	(4, 'TR-04', 'Estadio', 'PARADA', 4, -0.17793, -78.48884, 3.14, 300, 'NORTE', 'Estadio Olímpico Atahualpa', true, '2026-12-14 16:46:05.157997+00', '2026-12-14 16:46:05.157997+00'),
	(5, 'TR-05', 'El Florón', 'PARADA', 5, -0.18454, -78.49069, 3.91, 240, 'NORTE', NULL, true, '2026-12-14 16:46:05.157997+00', '2026-12-14 16:46:05.157997+00'),
	(6, 'TR-06', 'Mariana de Jesús', 'PARADA', 6, -0.18744, -78.4916, 4.25, 260, 'NORTE', NULL, true, '2026-12-14 16:46:05.157997+00', '2026-12-14 16:46:05.157997+00'),
	(7, 'TR-07', 'Cuero y Caicedo', 'PARADA', 7, -0.19149, -78.49323, 4.73, 240, 'NORTE', NULL, true, '2026-12-14 16:46:05.157997+00', '2026-12-14 16:46:05.157997+00'),
	(8, 'TR-08', 'La Colón', 'PARADA', 8, -0.19777, -78.49584, 5.49, 300, 'CENTRO', 'Fin del circuito C4', true, '2026-12-14 16:46:05.157997+00', '2026-12-14 16:46:05.157997+00'),
	(9, 'TR-09', 'Santa Clara', 'PARADA', 9, -0.20097, -78.49723, 5.88, 280, 'CENTRO', 'Metro: Universidad Central (cercana)', true, '2026-12-14 16:46:05.157997+00', '2026-12-14 16:46:05.157997+00'),
	(10, 'TR-10', 'Mariscal', 'PARADA', 10, -0.20418, -78.49861, 6.26, 240, 'CENTRO', 'La Mariscal', true, '2026-12-14 16:46:05.157997+00', '2026-12-14 16:46:05.157997+00'),
	(11, 'TR-11', 'El Ejido', 'PARADA', 11, -0.20852, -78.50005, 6.77, 300, 'CENTRO', 'Parque El Ejido · Metro: El Ejido (cercana)', true, '2026-12-14 16:46:05.157997+00', '2026-12-14 16:46:05.157997+00'),
	(12, 'TR-12', 'La Alameda', 'PARADA', 12, -0.21421, -78.50302, 7.49, 280, 'CENTRO', 'Parque La Alameda · Metro: La Alameda (cercana)', true, '2026-12-14 16:46:05.157997+00', '2026-12-14 16:46:05.157997+00'),
	(13, 'TR-13', 'Banco Central', 'PARADA', 13, -0.21699, -78.50523, 7.88, 240, 'CENTRO', 'Hermano Miguel en sentido sur-norte', true, '2026-12-14 16:46:05.157997+00', '2026-12-14 16:46:05.157997+00'),
	(14, 'TR-14', 'Plaza del Teatro', 'PARADA', 14, -0.21867, -78.50871, 8.32, 260, 'CENTRO', 'Centro Histórico · Teatro Sucre', true, '2026-12-14 16:46:05.157997+00', '2026-12-14 16:46:05.157997+00'),
	(15, 'TR-15', 'Plaza Chica', 'PARADA', 15, -0.22106, -78.51121, 8.71, 220, 'CENTRO', 'Centro Histórico', true, '2026-12-14 16:46:05.157997+00', '2026-12-14 16:46:05.157997+00'),
	(16, 'TR-16', 'Santo Domingo', 'PARADA', 16, -0.22411, -78.51298, 9.15, 280, 'CENTRO', 'Centro Histórico', true, '2026-12-14 16:46:05.157997+00', '2026-12-14 16:46:05.157997+00'),
	(17, 'TR-17', 'Cumandá', 'PARADA', 17, -0.22643, -78.51296, 9.42, 240, 'CENTRO', NULL, true, '2026-12-14 16:46:05.157997+00', '2026-12-14 16:46:05.157997+00'),
	(18, 'TR-18', 'La Recoleta', 'PARADA', 18, -0.23133, -78.51365, 10, 240, 'CENTRO', NULL, true, '2026-12-14 16:46:05.157997+00', '2026-12-14 16:46:05.157997+00'),
	(19, 'TR-19', 'La Colina', 'PARADA', 19, -0.2356, -78.51486, 10.51, 220, 'SUR', 'Jefferson Pérez en sentido norte-sur', true, '2026-12-14 16:46:05.157997+00', '2026-12-14 16:46:05.157997+00'),
	(20, 'TR-20', 'Chimbacalle', 'PARADA', 20, -0.23846, -78.51631, 10.87, 260, 'SUR', NULL, true, '2026-12-14 16:46:05.157997+00', '2026-12-14 16:46:05.157997+00'),
	(21, 'TR-21', 'Villaflora', 'PARADA', 21, -0.24447, -78.519, 11.6, 280, 'SUR', NULL, true, '2026-12-14 16:46:05.157997+00', '2026-12-14 16:46:05.157997+00'),
	(22, 'TR-22', 'El Recreo', 'ESTACION', 22, -0.25248, -78.52141, 12.53, 700, 'SUR', 'Estación sur: Metro, Ecovía y alimentadores', true, '2026-12-14 16:46:05.157997+00', '2026-12-14 16:46:05.157997+00'),
	(23, 'TR-23', 'El Calzado', 'PARADA', 23, -0.2583, -78.52619, 13.53, 220, 'SUR', NULL, true, '2026-12-14 16:46:05.157997+00', '2026-12-14 16:46:05.157997+00'),
	(24, 'TR-24', 'España', 'PARADA', 24, -0.25919, -78.52995, 14.11, 220, 'SUR', NULL, true, '2026-12-14 16:46:05.157997+00', '2026-12-14 16:46:05.157997+00'),
	(25, 'TR-25', 'Quito Sur', 'PARADA', 25, -0.26101, -78.53069, 14.34, 240, 'SUR', NULL, true, '2026-12-14 16:46:05.157997+00', '2026-12-14 16:46:05.157997+00'),
	(26, 'TR-26', 'La Internacional', 'PARADA', 26, -0.266, -78.53196, 14.94, 220, 'SUR', NULL, true, '2026-12-14 16:46:05.157997+00', '2026-12-14 16:46:05.157997+00'),
	(27, 'TR-27', 'Ajaví', 'PARADA', 27, -0.26875, -78.53294, 15.3, 260, 'SUR', NULL, true, '2026-12-14 16:46:05.157997+00', '2026-12-14 16:46:05.157997+00'),
	(28, 'TR-28', 'Solanda', 'PARADA', 28, -0.27028, -78.53552, 15.64, 300, 'SUR', NULL, true, '2026-12-14 16:46:05.157997+00', '2026-12-14 16:46:05.157997+00'),
	(29, 'TR-29', 'Mercado Mayorista', 'PARADA', 29, -0.27292, -78.53791, 16.05, 300, 'SUR', 'Mercado Mayorista', true, '2026-12-14 16:46:05.157997+00', '2026-12-14 16:46:05.157997+00'),
	(30, 'TR-30', 'Químiag', 'PARADA', 30, -0.27489, -78.5401, 16.38, 220, 'SUR', NULL, true, '2026-12-14 16:46:05.157997+00', '2026-12-14 16:46:05.157997+00'),
	(31, 'TR-31', 'Turubamba', 'PARADA', 31, -0.27888, -78.54271, 16.94, 220, 'SUR', NULL, true, '2026-12-14 16:46:05.157997+00', '2026-12-14 16:46:05.157997+00'),
	(32, 'TR-32', 'Morán Valverde', 'ESTACION', 32, -0.28384, -78.54437, 17.54, 650, 'SUR', 'Estación: Metro y alimentadores', true, '2026-12-14 16:46:05.157997+00', '2026-12-14 16:46:05.157997+00'),
	(33, 'TR-33', 'Amaru Ñan', 'PARADA', 33, -0.29063, -78.54561, 18.34, 200, 'SUR', NULL, true, '2026-12-14 16:46:05.157997+00', '2026-12-14 16:46:05.157997+00'),
	(34, 'TR-34', 'Cóndor Ñan', 'PARADA', 34, -0.2972, -78.54999, 19.22, 200, 'SUR', 'Quillallacta (Ecovía)', true, '2026-12-14 16:46:05.157997+00', '2026-12-14 16:46:05.157997+00'),
	(35, 'TR-35', 'Terminal Quitumbe', 'TERMINAL', 35, -0.29551, -78.55579, 19.97, 900, 'SUR', 'Terminal terrestre · Metro: Quitumbe · Ecovía', true, '2026-12-14 16:46:05.157997+00', '2026-12-14 16:46:05.157997+00');

--
-- Data for Name: parada_favorita; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.parada_favorita (id, usuario_id, parada_id, alias, creado_en, actualizado_en) OVERRIDING SYSTEM VALUE VALUES
	(1, 3, 1, 'Metro', '2026-12-14 16:46:05.568007+00', '2026-12-14 16:46:05.568007+00'),
	(2, 1, 11, 'Universidad', '2026-12-14 16:46:05.568007+00', '2026-12-14 16:46:05.568007+00'),
	(3, 4, 15, 'Centro', '2026-12-14 16:46:05.568007+00', '2026-12-14 16:46:05.568007+00'),
	(4, 2, 22, 'Trabajo', '2026-12-14 16:46:05.568007+00', '2026-12-14 16:46:05.568007+00'),
	(5, 1, 28, 'Casa', '2026-12-14 16:46:05.568007+00', '2026-12-14 16:46:05.568007+00');

--
-- Data for Name: prueba_estres; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.prueba_estres (carga_id, concurrencia, peticiones_ok, peticiones_fallidas, duracion_ms, peticiones_por_seg, latencia_promedio_ms, latencia_p50_ms, latencia_p95_ms, latencia_p99_ms, latencia_max_ms, servidor_promedio_ms, errores_http, verificados_bd, dias_cubiertos, paradas_cubiertas, creado_en, id) OVERRIDING SYSTEM VALUE VALUES
	(6, 10, 2000, 0, 2400, 833.33, 11.20, 9.80, 21.00, 33.50, 80.10, 1.900, NULL, 2000, 7, 35, '2026-12-14 16:46:05.574827+00', 1),
	(7, 25, 5000, 0, 5600, 892.86, 26.40, 22.10, 48.70, 70.20, 140.30, 2.400, NULL, 5000, 7, 35, '2026-12-14 16:46:05.574827+00', 2),
	(8, 50, 10000, 0, 11800, 847.46, 54.90, 47.30, 102.60, 150.80, 310.00, 3.100, NULL, 10000, 7, 35, '2026-12-14 16:46:05.574827+00', 3),
	(9, 25, 10000, 0, 9100, 1098.90, 21.80, 19.90, 40.30, 61.00, 120.70, 2.200, NULL, 10000, 7, 35, '2026-12-14 16:46:05.574827+00', 4),
	(10, 10, 2000, 0, 2100, 952.38, 10.10, 9.20, 18.80, 29.40, 66.20, 1.800, NULL, 2000, 7, 35, '2026-12-14 16:46:05.574827+00', 5);

--
-- Data for Name: ruta; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.ruta (id, codigo, nombre, descripcion, parada_origen_id, parada_destino_id, color, frecuencia_min, hora_inicio, hora_fin, velocidad_kmh, activa, creado_en, actualizado_en, tarifa) OVERRIDING SYSTEM VALUE VALUES
	(1, 'C1', 'El Recreo – El Labrador', 'Circuito centro-norte del corredor', 22, 1, '#E4002B', 6, '05:30:00', '23:00:00', 25, true, '2026-12-14 16:46:05.161091+00', '2026-12-14 16:46:05.161091+00', 0.35),
	(2, 'C2', 'Quitumbe – El Labrador', 'Circuito completo del corredor', 35, 1, '#00205B', 8, '05:30:00', '22:30:00', 25, true, '2026-12-14 16:46:05.161091+00', '2026-12-14 16:46:05.161091+00', 0.35),
	(3, 'C4', 'Quitumbe – La Colón', 'Circuito sur-centro', 35, 8, '#2F5FB3', 10, '06:00:00', '21:00:00', 25, true, '2026-12-14 16:46:05.161091+00', '2026-12-14 16:46:05.161091+00', 0.35),
	(4, 'C6', 'Quitumbe – El Recreo', 'Circuito sur', 35, 22, '#C9A227', 7, '05:30:00', '22:00:00', 25, true, '2026-12-14 16:46:05.161091+00', '2026-12-14 16:46:05.161091+00', 0.35),
	(5, 'E1', 'Expreso escolar El Recreo – La Y', 'Sólo estudiantes, en el horario de entrada a clases', 22, 3, '#1F7A4D', 10, '06:00:00', '08:00:00', 28, true, '2026-12-14 16:46:05.556499+00', '2026-12-14 16:46:05.556499+00', 0.10);

--
-- Data for Name: simulacion; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.simulacion (id, nombre, cantidad, semilla, fecha_base, factor_lluvia, estado, registros_generados, duracion_ms, creado_en, actualizado_en) OVERRIDING SYSTEM VALUE VALUES
	(1, 'Día laborable seco', 10000, 20261201, '2026-12-01', 1, 'COMPLETADA', 10000, 812, '2026-12-14 16:46:05.562296+00', '2026-12-14 16:46:05.562296+00'),
	(2, 'Día laborable con lluvia', 10000, 20261202, '2026-12-02', 1.25, 'COMPLETADA', 10000, 790, '2026-12-14 16:46:05.562296+00', '2026-12-14 16:46:05.562296+00'),
	(3, 'Sábado', 5000, 20261205, '2026-12-05', 1, 'COMPLETADA', 5000, 402, '2026-12-14 16:46:05.562296+00', '2026-12-14 16:46:05.562296+00'),
	(4, 'Domingo', 2000, 20261206, '2026-12-06', 1, 'COMPLETADA', 2000, 188, '2026-12-14 16:46:05.562296+00', '2026-12-14 16:46:05.562296+00'),
	(5, 'Feriado (pendiente)', 10000, 20261225, '2026-12-25', 1, 'PENDIENTE', 0, NULL, '2026-12-14 16:46:05.562296+00', '2026-12-14 16:46:05.562296+00');

--
-- Data for Name: sistema_externo; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.sistema_externo (id, codigo, nombre, clave_hash, activo, creado_en) OVERRIDING SYSTEM VALUE VALUES
	(1, 'CONTABUS-NORTE', 'ContaBus · contadores del tramo norte', '{bcrypt}$2b$10$Z2eZnIOYVWSNcN.IkR2IgOFDoW0DaD45pVcFuLajrRbHe.JdzCA9K', true, '2026-12-14 16:46:05.560629+00'),
	(2, 'CONTABUS-SUR', 'ContaBus · contadores del tramo sur', '{bcrypt}$2b$10$wujB6cD2XOJZzxJ45xx1DeQs0mummA3hDeUnDqs1hp4gkWORNHAg.', true, '2026-12-14 16:46:05.560629+00'),
	(3, 'TORNIQUETES-RECAUDO', 'Torniquetes del sistema de recaudo', '{bcrypt}$2b$10$mbCedS1m9cYjow6Y2tBNeOWGI52vJ94S527k8bz.zZqvQ1./lTjla', true, '2026-12-14 16:46:05.560629+00'),
	(4, 'SENSORES-IOT', 'Sensores de ocupación en andenes', '{bcrypt}$2b$10$qC4EG6SKZTcpjLp1/6Qk7ulGrIJCsR.i9PsCeXmWZHIvOxQd7nw1m', true, '2026-12-14 16:46:05.560629+00'),
	(5, 'PRUEBAS-QA', 'Ambiente de pruebas del proveedor (inactivo)', '{bcrypt}$2b$10$agnIigX9YVFXqisqTyH.y.3Lk/gCPlCdy2Dygc/VC5JS30qa3NVxy', false, '2026-12-14 16:46:05.560629+00');

--
-- Data for Name: unidad; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.unidad (id, codigo, modelo, capacidad, estado, ruta_id, parada_actual_id, ocupacion, anio, creado_en, actualizado_en) OVERRIDING SYSTEM VALUE VALUES
	(1, 'TB-001', 'BYD K11 eléctrico', 180, 'OPERATIVA', 2, 8, 37, 2024, '2026-12-14 16:46:05.163804+00', '2026-12-14 16:46:05.163804+00'),
	(2, 'TB-002', 'Higer KLQ6180 eléctrico', 180, 'OPERATIVA', 3, 15, 74, 2025, '2026-12-14 16:46:05.163804+00', '2026-12-14 16:46:05.163804+00'),
	(3, 'TB-003', 'Yutong ZK6180 eléctrico', 180, 'OPERATIVA', 4, 22, 111, 2023, '2026-12-14 16:46:05.163804+00', '2026-12-14 16:46:05.163804+00'),
	(4, 'TB-004', 'BYD K11 eléctrico', 180, 'OPERATIVA', 1, 29, 148, 2024, '2026-12-14 16:46:05.163804+00', '2026-12-14 16:46:05.163804+00'),
	(5, 'TB-005', 'Higer KLQ6180 eléctrico', 180, 'OPERATIVA', 2, 1, 25, 2025, '2026-12-14 16:46:05.163804+00', '2026-12-14 16:46:05.163804+00'),
	(6, 'TB-006', 'Yutong ZK6180 eléctrico', 180, 'OPERATIVA', 3, 8, 62, 2023, '2026-12-14 16:46:05.163804+00', '2026-12-14 16:46:05.163804+00'),
	(7, 'TB-007', 'BYD K11 eléctrico', 180, 'OPERATIVA', 4, 15, 99, 2024, '2026-12-14 16:46:05.163804+00', '2026-12-14 16:46:05.163804+00'),
	(8, 'TB-008', 'Higer KLQ6180 eléctrico', 180, 'OPERATIVA', 1, 22, 136, 2025, '2026-12-14 16:46:05.163804+00', '2026-12-14 16:46:05.163804+00'),
	(9, 'TB-009', 'Yutong ZK6180 eléctrico', 180, 'OPERATIVA', 2, 29, 13, 2023, '2026-12-14 16:46:05.163804+00', '2026-12-14 16:46:05.163804+00'),
	(10, 'TB-010', 'BYD K11 eléctrico', 180, 'OPERATIVA', 3, 1, 50, 2024, '2026-12-14 16:46:05.163804+00', '2026-12-14 16:46:05.163804+00'),
	(11, 'TB-011', 'Higer KLQ6180 eléctrico', 180, 'OPERATIVA', 4, 8, 87, 2025, '2026-12-14 16:46:05.163804+00', '2026-12-14 16:46:05.163804+00'),
	(12, 'TB-012', 'Yutong ZK6180 eléctrico', 180, 'OPERATIVA', 1, 15, 124, 2023, '2026-12-14 16:46:05.163804+00', '2026-12-14 16:46:05.163804+00'),
	(13, 'TB-013', 'BYD K11 eléctrico', 180, 'OPERATIVA', 2, 22, 1, 2024, '2026-12-14 16:46:05.163804+00', '2026-12-14 16:46:05.163804+00'),
	(14, 'TB-014', 'Higer KLQ6180 eléctrico', 180, 'OPERATIVA', 3, 29, 38, 2025, '2026-12-14 16:46:05.163804+00', '2026-12-14 16:46:05.163804+00'),
	(15, 'TB-015', 'Yutong ZK6180 eléctrico', 180, 'MANTENIMIENTO', 4, 1, 75, 2023, '2026-12-14 16:46:05.163804+00', '2026-12-14 16:46:05.163804+00'),
	(16, 'TB-016', 'BYD K11 eléctrico', 180, 'OPERATIVA', 1, 8, 112, 2024, '2026-12-14 16:46:05.163804+00', '2026-12-14 16:46:05.163804+00'),
	(17, 'TB-017', 'Higer KLQ6180 eléctrico', 180, 'OPERATIVA', 2, 15, 149, 2025, '2026-12-14 16:46:05.163804+00', '2026-12-14 16:46:05.163804+00'),
	(18, 'TB-018', 'Yutong ZK6180 eléctrico', 180, 'OPERATIVA', 3, 22, 26, 2023, '2026-12-14 16:46:05.163804+00', '2026-12-14 16:46:05.163804+00'),
	(19, 'TB-019', 'BYD K11 eléctrico', 180, 'OPERATIVA', 4, 29, 63, 2024, '2026-12-14 16:46:05.163804+00', '2026-12-14 16:46:05.163804+00'),
	(20, 'TB-020', 'Higer KLQ6180 eléctrico', 180, 'OPERATIVA', 1, 1, 100, 2025, '2026-12-14 16:46:05.163804+00', '2026-12-14 16:46:05.163804+00'),
	(21, 'TB-021', 'Yutong ZK6180 eléctrico', 180, 'OPERATIVA', 2, 8, 137, 2023, '2026-12-14 16:46:05.163804+00', '2026-12-14 16:46:05.163804+00'),
	(22, 'TB-022', 'BYD K11 eléctrico', 180, 'OPERATIVA', 3, 15, 14, 2024, '2026-12-14 16:46:05.163804+00', '2026-12-14 16:46:05.163804+00'),
	(23, 'TB-023', 'Higer KLQ6180 eléctrico', 180, 'OPERATIVA', 4, 22, 51, 2025, '2026-12-14 16:46:05.163804+00', '2026-12-14 16:46:05.163804+00'),
	(24, 'TB-024', 'Yutong ZK6180 eléctrico', 180, 'OPERATIVA', 1, 29, 88, 2023, '2026-12-14 16:46:05.163804+00', '2026-12-14 16:46:05.163804+00'),
	(25, 'TB-025', 'BYD K11 eléctrico', 180, 'OPERATIVA', 2, 1, 125, 2024, '2026-12-14 16:46:05.163804+00', '2026-12-14 16:46:05.163804+00'),
	(26, 'TB-026', 'Higer KLQ6180 eléctrico', 180, 'OPERATIVA', 3, 8, 2, 2025, '2026-12-14 16:46:05.163804+00', '2026-12-14 16:46:05.163804+00'),
	(27, 'TB-027', 'Yutong ZK6180 eléctrico', 180, 'OPERATIVA', 4, 15, 39, 2023, '2026-12-14 16:46:05.163804+00', '2026-12-14 16:46:05.163804+00'),
	(28, 'TB-028', 'BYD K11 eléctrico', 180, 'OPERATIVA', 1, 22, 76, 2024, '2026-12-14 16:46:05.163804+00', '2026-12-14 16:46:05.163804+00'),
	(29, 'TB-029', 'Higer KLQ6180 eléctrico', 180, 'OPERATIVA', 2, 29, 113, 2025, '2026-12-14 16:46:05.163804+00', '2026-12-14 16:46:05.163804+00'),
	(30, 'TB-030', 'Yutong ZK6180 eléctrico', 180, 'MANTENIMIENTO', 3, 1, 150, 2023, '2026-12-14 16:46:05.163804+00', '2026-12-14 16:46:05.163804+00'),
	(31, 'TB-031', 'BYD K11 eléctrico', 180, 'OPERATIVA', 4, 8, 27, 2024, '2026-12-14 16:46:05.163804+00', '2026-12-14 16:46:05.163804+00'),
	(32, 'TB-032', 'Higer KLQ6180 eléctrico', 180, 'OPERATIVA', 1, 15, 64, 2025, '2026-12-14 16:46:05.163804+00', '2026-12-14 16:46:05.163804+00'),
	(33, 'TB-033', 'Yutong ZK6180 eléctrico', 180, 'OPERATIVA', 2, 22, 101, 2023, '2026-12-14 16:46:05.163804+00', '2026-12-14 16:46:05.163804+00'),
	(34, 'TB-034', 'BYD K11 eléctrico', 180, 'OPERATIVA', 3, 29, 138, 2024, '2026-12-14 16:46:05.163804+00', '2026-12-14 16:46:05.163804+00'),
	(35, 'TB-035', 'Higer KLQ6180 eléctrico', 180, 'OPERATIVA', 4, 1, 15, 2025, '2026-12-14 16:46:05.163804+00', '2026-12-14 16:46:05.163804+00'),
	(36, 'TB-036', 'Yutong ZK6180 eléctrico', 180, 'OPERATIVA', 1, 8, 52, 2023, '2026-12-14 16:46:05.163804+00', '2026-12-14 16:46:05.163804+00'),
	(37, 'TB-037', 'BYD K11 eléctrico', 180, 'OPERATIVA', 2, 15, 89, 2024, '2026-12-14 16:46:05.163804+00', '2026-12-14 16:46:05.163804+00'),
	(38, 'TB-038', 'Higer KLQ6180 eléctrico', 180, 'OPERATIVA', 3, 22, 126, 2025, '2026-12-14 16:46:05.163804+00', '2026-12-14 16:46:05.163804+00'),
	(39, 'TB-039', 'Yutong ZK6180 eléctrico', 180, 'OPERATIVA', 4, 29, 3, 2023, '2026-12-14 16:46:05.163804+00', '2026-12-14 16:46:05.163804+00'),
	(40, 'TB-040', 'BYD K11 eléctrico', 180, 'OPERATIVA', 1, 1, 40, 2024, '2026-12-14 16:46:05.163804+00', '2026-12-14 16:46:05.163804+00');
INSERT INTO public.unidad (id, codigo, modelo, capacidad, estado, ruta_id, parada_actual_id, ocupacion, anio, creado_en, actualizado_en) OVERRIDING SYSTEM VALUE VALUES
	(41, 'TB-041', 'Higer KLQ6180 eléctrico', 180, 'OPERATIVA', 2, 8, 77, 2025, '2026-12-14 16:46:05.163804+00', '2026-12-14 16:46:05.163804+00'),
	(42, 'TB-042', 'Yutong ZK6180 eléctrico', 180, 'OPERATIVA', 3, 15, 114, 2023, '2026-12-14 16:46:05.163804+00', '2026-12-14 16:46:05.163804+00'),
	(43, 'TB-043', 'BYD K11 eléctrico', 180, 'OPERATIVA', 4, 22, 151, 2024, '2026-12-14 16:46:05.163804+00', '2026-12-14 16:46:05.163804+00'),
	(44, 'TB-044', 'Higer KLQ6180 eléctrico', 180, 'OPERATIVA', 1, 29, 28, 2025, '2026-12-14 16:46:05.163804+00', '2026-12-14 16:46:05.163804+00'),
	(45, 'TB-045', 'Yutong ZK6180 eléctrico', 180, 'MANTENIMIENTO', 2, 1, 65, 2023, '2026-12-14 16:46:05.163804+00', '2026-12-14 16:46:05.163804+00'),
	(46, 'TB-046', 'BYD K11 eléctrico', 180, 'OPERATIVA', 3, 8, 102, 2024, '2026-12-14 16:46:05.163804+00', '2026-12-14 16:46:05.163804+00');

--
-- Data for Name: usuario; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.usuario (id, username, password_hash, nombre_completo, correo, rol, activo, intentos_fallidos, bloqueado_hasta, ultimo_acceso, creado_en, actualizado_en) OVERRIDING SYSTEM VALUE VALUES
	(1, 'mquishpe', '{bcrypt}$2b$10$fP9h5w4fo5Eg86GybcAPDuKyZXWLV4VT2E4uDWXL5yXQASa159wc6', 'María Quishpe', 'mquishpe@example.com', 'USUARIO', true, 0, NULL, NULL, '2026-12-14 16:46:05.559171+00', '2026-12-14 16:46:05.559171+00'),
	(2, 'jandrango', '{bcrypt}$2b$10$fP9h5w4fo5Eg86GybcAPDuKyZXWLV4VT2E4uDWXL5yXQASa159wc6', 'José Andrango', 'jandrango@example.com', 'USUARIO', true, 0, NULL, NULL, '2026-12-14 16:46:05.559171+00', '2026-12-14 16:46:05.559171+00'),
	(3, 'lsimbana', '{bcrypt}$2b$10$fP9h5w4fo5Eg86GybcAPDuKyZXWLV4VT2E4uDWXL5yXQASa159wc6', 'Lucía Simbaña', 'lsimbana@example.com', 'USUARIO', true, 0, NULL, NULL, '2026-12-14 16:46:05.559171+00', '2026-12-14 16:46:05.559171+00'),
	(4, 'dcaiza', '{bcrypt}$2b$10$fP9h5w4fo5Eg86GybcAPDuKyZXWLV4VT2E4uDWXL5yXQASa159wc6', 'Diego Caiza', NULL, 'USUARIO', true, 0, NULL, NULL, '2026-12-14 16:46:05.559171+00', '2026-12-14 16:46:05.559171+00'),
	(5, 'ptoapanta', '{bcrypt}$2b$10$fP9h5w4fo5Eg86GybcAPDuKyZXWLV4VT2E4uDWXL5yXQASa159wc6', 'Paola Toapanta', 'ptoapanta@example.com', 'USUARIO', false, 0, NULL, NULL, '2026-12-14 16:46:05.559171+00', '2026-12-14 16:46:05.559171+00');

--
-- Name: abordaje_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.abordaje_id_seq', 5, true);

--
-- Name: actividad_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.actividad_id_seq', 5, true);

--
-- Name: afluencia_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.afluencia_id_seq', 10, true);

--
-- Name: alerta_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.alerta_id_seq', 5, true);

--
-- Name: aviso_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.aviso_id_seq', 5, true);

--
-- Name: carga_datos_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.carga_datos_id_seq', 10, true);

--
-- Name: carga_error_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.carga_error_id_seq', 5, true);

--
-- Name: lectura_clima_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.lectura_clima_id_seq', 5, true);

--
-- Name: parada_favorita_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.parada_favorita_id_seq', 5, true);

--
-- Name: parada_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.parada_id_seq', 36, false);

--
-- Name: prueba_estres_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.prueba_estres_id_seq', 5, true);

--
-- Name: ruta_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.ruta_id_seq', 5, true);

--
-- Name: simulacion_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.simulacion_id_seq', 5, true);

--
-- Name: sistema_externo_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.sistema_externo_id_seq', 5, true);

--
-- Name: unidad_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.unidad_id_seq', 47, false);

--
-- Name: usuario_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.usuario_id_seq', 5, true);

--
-- Name: abordaje abordaje_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.abordaje
    ADD CONSTRAINT abordaje_pkey PRIMARY KEY (id);

--
-- Name: actividad actividad_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.actividad
    ADD CONSTRAINT actividad_pkey PRIMARY KEY (id);

--
-- Name: afluencia afluencia_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.afluencia
    ADD CONSTRAINT afluencia_pkey PRIMARY KEY (id);

--
-- Name: alerta alerta_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.alerta
    ADD CONSTRAINT alerta_pkey PRIMARY KEY (id);

--
-- Name: aviso aviso_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.aviso
    ADD CONSTRAINT aviso_pkey PRIMARY KEY (id);

--
-- Name: carga_datos carga_datos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.carga_datos
    ADD CONSTRAINT carga_datos_pkey PRIMARY KEY (id);

--
-- Name: carga_error carga_error_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.carga_error
    ADD CONSTRAINT carga_error_pkey PRIMARY KEY (id);

--
-- Name: lectura_clima lectura_clima_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lectura_clima
    ADD CONSTRAINT lectura_clima_pkey PRIMARY KEY (id);

--
-- Name: parada parada_codigo_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.parada
    ADD CONSTRAINT parada_codigo_key UNIQUE (codigo);

--
-- Name: parada_favorita parada_favorita_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.parada_favorita
    ADD CONSTRAINT parada_favorita_pkey PRIMARY KEY (id);

--
-- Name: parada parada_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.parada
    ADD CONSTRAINT parada_pkey PRIMARY KEY (id);

--
-- Name: prueba_estres prueba_estres_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prueba_estres
    ADD CONSTRAINT prueba_estres_pkey PRIMARY KEY (id);

--
-- Name: ruta ruta_codigo_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ruta
    ADD CONSTRAINT ruta_codigo_key UNIQUE (codigo);

--
-- Name: ruta ruta_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ruta
    ADD CONSTRAINT ruta_pkey PRIMARY KEY (id);

--
-- Name: simulacion simulacion_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.simulacion
    ADD CONSTRAINT simulacion_pkey PRIMARY KEY (id);

--
-- Name: sistema_externo sistema_externo_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sistema_externo
    ADD CONSTRAINT sistema_externo_pkey PRIMARY KEY (id);

--
-- Name: unidad unidad_codigo_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.unidad
    ADD CONSTRAINT unidad_codigo_key UNIQUE (codigo);

--
-- Name: unidad unidad_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.unidad
    ADD CONSTRAINT unidad_pkey PRIMARY KEY (id);

--
-- Name: afluencia uq_afluencia_lectura; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.afluencia
    ADD CONSTRAINT uq_afluencia_lectura UNIQUE (parada_id, registrado_en, fuente);

--
-- Name: parada_favorita uq_favorita; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.parada_favorita
    ADD CONSTRAINT uq_favorita UNIQUE (usuario_id, parada_id);

--
-- Name: prueba_estres uq_prueba_estres_carga; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prueba_estres
    ADD CONSTRAINT uq_prueba_estres_carga UNIQUE (carga_id);

--
-- Name: sistema_externo uq_sistema_externo_codigo; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sistema_externo
    ADD CONSTRAINT uq_sistema_externo_codigo UNIQUE (codigo);

--
-- Name: usuario usuario_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.usuario
    ADD CONSTRAINT usuario_pkey PRIMARY KEY (id);

--
-- Name: ix_abordaje_afluencia; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_abordaje_afluencia ON public.abordaje USING btree (afluencia_id);

--
-- Name: ix_abordaje_fecha; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_abordaje_fecha ON public.abordaje USING btree (registrado_en DESC);

--
-- Name: ix_abordaje_parada; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_abordaje_parada ON public.abordaje USING btree (parada_id);

--
-- Name: ix_abordaje_unidad; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_abordaje_unidad ON public.abordaje USING btree (unidad_id);

--
-- Name: ix_abordaje_usuario; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_abordaje_usuario ON public.abordaje USING btree (usuario_id);

--
-- Name: ix_actividad_fecha; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_actividad_fecha ON public.actividad USING btree (fecha DESC);

--
-- Name: ix_actividad_usuario; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_actividad_usuario ON public.actividad USING btree (usuario_id);

--
-- Name: ix_afluencia_carga; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_afluencia_carga ON public.afluencia USING btree (carga_id);

--
-- Name: ix_afluencia_clima; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_afluencia_clima ON public.afluencia USING btree (lectura_clima_id);

--
-- Name: ix_afluencia_fecha; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_afluencia_fecha ON public.afluencia USING btree (registrado_en);

--
-- Name: ix_afluencia_minuto; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_afluencia_minuto ON public.afluencia USING btree (minuto_quito) INCLUDE (parada_id, personas_espera, fuente, registrado_en);

--
-- Name: ix_afluencia_parada_fecha; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_afluencia_parada_fecha ON public.afluencia USING btree (parada_id, registrado_en DESC);

--
-- Name: ix_afluencia_parada_minuto; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_afluencia_parada_minuto ON public.afluencia USING btree (parada_id, minuto_quito) INCLUDE (personas_espera);

--
-- Name: ix_afluencia_simulacion; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_afluencia_simulacion ON public.afluencia USING btree (simulacion_id);

--
-- Name: ix_alerta_afluencia; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_alerta_afluencia ON public.alerta USING btree (afluencia_id);

--
-- Name: ix_alerta_carga; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_alerta_carga ON public.alerta USING btree (carga_id);

--
-- Name: ix_alerta_parada; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_alerta_parada ON public.alerta USING btree (parada_id);

--
-- Name: ix_alerta_pendiente; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_alerta_pendiente ON public.alerta USING btree (atendida, creado_en DESC);

--
-- Name: ix_aviso_parada; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_aviso_parada ON public.aviso USING btree (parada_id);

--
-- Name: ix_aviso_usuario; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_aviso_usuario ON public.aviso USING btree (usuario_id);

--
-- Name: ix_carga_error_carga; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_carga_error_carga ON public.carga_error USING btree (carga_id, fila);

--
-- Name: ix_carga_error_parada; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_carga_error_parada ON public.carga_error USING btree (parada_id);

--
-- Name: ix_carga_fecha; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_carga_fecha ON public.carga_datos USING btree (iniciado_en DESC);

--
-- Name: ix_carga_sistema; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_carga_sistema ON public.carga_datos USING btree (sistema_externo_id);

--
-- Name: ix_carga_usuario; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_carga_usuario ON public.carga_datos USING btree (usuario_id);

--
-- Name: ix_clima_fecha; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_clima_fecha ON public.lectura_clima USING btree (registrado_en DESC);

--
-- Name: ix_favorita_parada; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_favorita_parada ON public.parada_favorita USING btree (parada_id);

--
-- Name: ix_parada_orden; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_parada_orden ON public.parada USING btree (orden);

--
-- Name: ix_ruta_destino; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_ruta_destino ON public.ruta USING btree (parada_destino_id);

--
-- Name: ix_ruta_origen; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_ruta_origen ON public.ruta USING btree (parada_origen_id);

--
-- Name: ix_unidad_parada_actual; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_unidad_parada_actual ON public.unidad USING btree (parada_actual_id);

--
-- Name: ix_unidad_ruta; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_unidad_ruta ON public.unidad USING btree (ruta_id);

--
-- Name: uq_usuario_correo; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_usuario_correo ON public.usuario USING btree (lower((correo)::text)) WHERE (correo IS NOT NULL);

--
-- Name: uq_usuario_username; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_usuario_username ON public.usuario USING btree (lower((username)::text));

--
-- Name: actividad tg_actividad_usuario; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER tg_actividad_usuario BEFORE INSERT OR UPDATE OF usuario ON public.actividad FOR EACH ROW EXECUTE FUNCTION public.fn_actividad_usuario();

--
-- Name: abordaje abordaje_afluencia_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.abordaje
    ADD CONSTRAINT abordaje_afluencia_id_fkey FOREIGN KEY (afluencia_id) REFERENCES public.afluencia(id) ON DELETE SET NULL;

--
-- Name: abordaje abordaje_parada_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.abordaje
    ADD CONSTRAINT abordaje_parada_id_fkey FOREIGN KEY (parada_id) REFERENCES public.parada(id) ON DELETE CASCADE;

--
-- Name: abordaje abordaje_unidad_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.abordaje
    ADD CONSTRAINT abordaje_unidad_id_fkey FOREIGN KEY (unidad_id) REFERENCES public.unidad(id) ON DELETE CASCADE;

--
-- Name: abordaje abordaje_usuario_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.abordaje
    ADD CONSTRAINT abordaje_usuario_id_fkey FOREIGN KEY (usuario_id) REFERENCES public.usuario(id) ON DELETE SET NULL;

--
-- Name: actividad actividad_usuario_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.actividad
    ADD CONSTRAINT actividad_usuario_id_fkey FOREIGN KEY (usuario_id) REFERENCES public.usuario(id) ON DELETE SET NULL;

--
-- Name: afluencia afluencia_carga_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.afluencia
    ADD CONSTRAINT afluencia_carga_id_fkey FOREIGN KEY (carga_id) REFERENCES public.carga_datos(id) ON DELETE CASCADE;

--
-- Name: afluencia afluencia_lectura_clima_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.afluencia
    ADD CONSTRAINT afluencia_lectura_clima_id_fkey FOREIGN KEY (lectura_clima_id) REFERENCES public.lectura_clima(id) ON DELETE SET NULL;

--
-- Name: afluencia afluencia_parada_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.afluencia
    ADD CONSTRAINT afluencia_parada_id_fkey FOREIGN KEY (parada_id) REFERENCES public.parada(id) ON DELETE CASCADE;

--
-- Name: afluencia afluencia_simulacion_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.afluencia
    ADD CONSTRAINT afluencia_simulacion_id_fkey FOREIGN KEY (simulacion_id) REFERENCES public.simulacion(id) ON DELETE CASCADE;

--
-- Name: alerta alerta_afluencia_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.alerta
    ADD CONSTRAINT alerta_afluencia_id_fkey FOREIGN KEY (afluencia_id) REFERENCES public.afluencia(id) ON DELETE SET NULL;

--
-- Name: alerta alerta_carga_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.alerta
    ADD CONSTRAINT alerta_carga_id_fkey FOREIGN KEY (carga_id) REFERENCES public.carga_datos(id) ON DELETE CASCADE;

--
-- Name: alerta alerta_parada_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.alerta
    ADD CONSTRAINT alerta_parada_id_fkey FOREIGN KEY (parada_id) REFERENCES public.parada(id) ON DELETE CASCADE;

--
-- Name: aviso aviso_parada_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.aviso
    ADD CONSTRAINT aviso_parada_id_fkey FOREIGN KEY (parada_id) REFERENCES public.parada(id) ON DELETE CASCADE;

--
-- Name: aviso aviso_usuario_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.aviso
    ADD CONSTRAINT aviso_usuario_id_fkey FOREIGN KEY (usuario_id) REFERENCES public.usuario(id) ON DELETE CASCADE;

--
-- Name: carga_datos carga_datos_sistema_externo_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.carga_datos
    ADD CONSTRAINT carga_datos_sistema_externo_id_fkey FOREIGN KEY (sistema_externo_id) REFERENCES public.sistema_externo(id) ON DELETE SET NULL;

--
-- Name: carga_datos carga_datos_usuario_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.carga_datos
    ADD CONSTRAINT carga_datos_usuario_id_fkey FOREIGN KEY (usuario_id) REFERENCES public.usuario(id) ON DELETE SET NULL;

--
-- Name: carga_error carga_error_carga_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.carga_error
    ADD CONSTRAINT carga_error_carga_id_fkey FOREIGN KEY (carga_id) REFERENCES public.carga_datos(id) ON DELETE CASCADE;

--
-- Name: carga_error carga_error_parada_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.carga_error
    ADD CONSTRAINT carga_error_parada_id_fkey FOREIGN KEY (parada_id) REFERENCES public.parada(id) ON DELETE SET NULL;

--
-- Name: parada_favorita parada_favorita_parada_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.parada_favorita
    ADD CONSTRAINT parada_favorita_parada_id_fkey FOREIGN KEY (parada_id) REFERENCES public.parada(id) ON DELETE CASCADE;

--
-- Name: parada_favorita parada_favorita_usuario_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.parada_favorita
    ADD CONSTRAINT parada_favorita_usuario_id_fkey FOREIGN KEY (usuario_id) REFERENCES public.usuario(id) ON DELETE CASCADE;

--
-- Name: prueba_estres prueba_estres_carga_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prueba_estres
    ADD CONSTRAINT prueba_estres_carga_id_fkey FOREIGN KEY (carga_id) REFERENCES public.carga_datos(id) ON DELETE CASCADE;

--
-- Name: ruta ruta_parada_destino_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ruta
    ADD CONSTRAINT ruta_parada_destino_id_fkey FOREIGN KEY (parada_destino_id) REFERENCES public.parada(id);

--
-- Name: ruta ruta_parada_origen_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ruta
    ADD CONSTRAINT ruta_parada_origen_id_fkey FOREIGN KEY (parada_origen_id) REFERENCES public.parada(id);

--
-- Name: unidad unidad_parada_actual_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.unidad
    ADD CONSTRAINT unidad_parada_actual_id_fkey FOREIGN KEY (parada_actual_id) REFERENCES public.parada(id) ON DELETE SET NULL;

--
-- Name: unidad unidad_ruta_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.unidad
    ADD CONSTRAINT unidad_ruta_id_fkey FOREIGN KEY (ruta_id) REFERENCES public.ruta(id) ON DELETE SET NULL;

--
-- PostgreSQL database dump complete
--

