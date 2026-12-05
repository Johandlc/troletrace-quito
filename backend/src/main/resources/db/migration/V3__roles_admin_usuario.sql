-- =====================================================================
--  V3 · Dos roles: ADMIN (administrador) y USUARIO (pasajero)
--  Los antiguos OPERADOR y LECTOR pasan a USUARIO: sólo el administrador edita.
-- =====================================================================
ALTER TABLE usuario DROP CONSTRAINT IF EXISTS usuario_rol_check;
UPDATE usuario SET rol = 'USUARIO' WHERE rol IN ('OPERADOR', 'LECTOR');
ALTER TABLE usuario ADD CONSTRAINT usuario_rol_check CHECK (rol IN ('ADMIN', 'USUARIO'));
COMMENT ON COLUMN usuario.rol IS 'ADMIN: todo el CRM. USUARIO: planificador, flujo, corredor 3D y rutas (sólo lectura).';
