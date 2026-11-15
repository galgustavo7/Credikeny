-- =============================================================================
-- Créditos Pollos Keny — Esquema Seguro y Analítico en PostgreSQL 15+
-- Controles de seguridad implementados:
--   1. Extensiones criptográficas pgcrypto y citext
--   2. Cifrado simétrico PGP/AES-256 en bóveda PII (seguridad.usuarios_pii_cifrada)
--   3. Row-Level Security (RLS) estricta por usuario propietario y rol administrativo
--   4. Bitácora append-only protegida por trigger anti-mutación
--   5. Vistas analíticas sin exposición de datos personales (Zero-PII BI)
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS citext;

CREATE SCHEMA IF NOT EXISTS seguridad;
CREATE SCHEMA IF NOT EXISTS analitica;

-- -----------------------------------------------------------------------------
-- 1. Identidad principal de usuarios
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS seguridad.usuarios_identidad (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  firebase_uid TEXT UNIQUE,
  nombre VARCHAR(120) NOT NULL,
  email CITEXT NOT NULL UNIQUE,
  password_hash TEXT,
  rol VARCHAR(20) NOT NULL DEFAULT 'EMPRENDEDOR'
    CHECK (rol IN ('SUPER_ADMIN', 'ADMIN', 'EMPRENDEDOR')),
  email_verificado BOOLEAN NOT NULL DEFAULT FALSE,
  estado_cuenta VARCHAR(20) NOT NULL DEFAULT 'ACTIVA'
    CHECK (estado_cuenta IN ('ACTIVA', 'BLOQUEADA', 'SUSPENDIDA')),
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 2. Bóveda PII cifrada con pgcrypto (pgp_sym_encrypt / AES-256)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS seguridad.usuarios_pii_cifrada (
  usuario_id UUID PRIMARY KEY REFERENCES seguridad.usuarios_identidad(id) ON DELETE RESTRICT,
  telefono_pgp BYTEA NOT NULL,
  email_hmac TEXT NOT NULL,
  granja VARCHAR(120) NOT NULL,
  ubicacion VARCHAR(120) NOT NULL,
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 3. Cartera crediticia y recuperación financiera
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS seguridad.creditos_cartera (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  codigo_externo VARCHAR(40) NOT NULL UNIQUE,
  usuario_id UUID NOT NULL REFERENCES seguridad.usuarios_identidad(id) ON DELETE RESTRICT,
  tipo VARCHAR(12) NOT NULL CHECK (tipo IN ('POLLOS', 'CERDOS')),
  cantidad_animales INTEGER NOT NULL CHECK (cantidad_animales > 0),
  monto_solicitado NUMERIC(14,2) NOT NULL CHECK (monto_solicitado BETWEEN 200.00 AND 50000.00),
  tasa_interes NUMERIC(5,2) NOT NULL CHECK (tasa_interes BETWEEN 0.00 AND 40.00),
  plazo_meses SMALLINT NOT NULL CHECK (plazo_meses BETWEEN 1 AND 24),
  total_pagar NUMERIC(14,2) NOT NULL CHECK (total_pagar >= monto_solicitado),
  monto_pagado NUMERIC(14,2) NOT NULL DEFAULT 0.00 CHECK (monto_pagado >= 0.00 AND monto_pagado <= total_pagar),
  estado VARCHAR(20) NOT NULL DEFAULT 'EN_REVISION'
    CHECK (estado IN ('EN_REVISION', 'APROBADO', 'PAGADO', 'RECHAZADO')),
  fecha_solicitud TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  fecha_aprobacion TIMESTAMPTZ,
  fecha_vencimiento DATE
);

-- -----------------------------------------------------------------------------
-- 4. Auditoría inmutable de accesos y operaciones críticas
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS seguridad.audit_accesos (
  id BIGSERIAL PRIMARY KEY,
  usuario_id UUID,
  email_hmac TEXT,
  accion VARCHAR(80) NOT NULL,
  resultado VARCHAR(20) NOT NULL CHECK (resultado IN ('EXITO', 'DENEGADO', 'ERROR')),
  ip_hmac TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE OR REPLACE FUNCTION seguridad.prevent_audit_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'La tabla seguridad.audit_accesos es de solo inserción (inmutable).';
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_no_update ON seguridad.audit_accesos;
CREATE TRIGGER trg_audit_no_update
  BEFORE UPDATE OR DELETE ON seguridad.audit_accesos
  FOR EACH ROW
  EXECUTE FUNCTION seguridad.prevent_audit_mutation();

-- -----------------------------------------------------------------------------
-- 5. Row-Level Security (RLS): aislamiento estricto por usuario / rol
-- -----------------------------------------------------------------------------
ALTER TABLE seguridad.usuarios_identidad ENABLE ROW LEVEL SECURITY;
ALTER TABLE seguridad.usuarios_identidad FORCE ROW LEVEL SECURITY;

ALTER TABLE seguridad.usuarios_pii_cifrada ENABLE ROW LEVEL SECURITY;
ALTER TABLE seguridad.usuarios_pii_cifrada FORCE ROW LEVEL SECURITY;

ALTER TABLE seguridad.creditos_cartera ENABLE ROW LEVEL SECURITY;
ALTER TABLE seguridad.creditos_cartera FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS p_identidad_owner_or_admin ON seguridad.usuarios_identidad;
CREATE POLICY p_identidad_owner_or_admin ON seguridad.usuarios_identidad
  FOR SELECT
  USING (
    id::text = current_setting('app.current_user_id', true)
    OR current_setting('app.current_user_role', true) IN ('SUPER_ADMIN', 'ADMIN')
  );

DROP POLICY IF EXISTS p_pii_owner_or_admin ON seguridad.usuarios_pii_cifrada;
CREATE POLICY p_pii_owner_or_admin ON seguridad.usuarios_pii_cifrada
  FOR ALL
  USING (
    usuario_id::text = current_setting('app.current_user_id', true)
    OR current_setting('app.current_user_role', true) IN ('SUPER_ADMIN', 'ADMIN')
  )
  WITH CHECK (
    usuario_id::text = current_setting('app.current_user_id', true)
    OR current_setting('app.current_user_role', true) IN ('SUPER_ADMIN', 'ADMIN')
  );

DROP POLICY IF EXISTS p_creditos_owner_or_admin ON seguridad.creditos_cartera;
CREATE POLICY p_creditos_owner_or_admin ON seguridad.creditos_cartera
  FOR SELECT
  USING (
    usuario_id::text = current_setting('app.current_user_id', true)
    OR current_setting('app.current_user_role', true) IN ('SUPER_ADMIN', 'ADMIN')
  );

DROP POLICY IF EXISTS p_creditos_insert_owner ON seguridad.creditos_cartera;
CREATE POLICY p_creditos_insert_owner ON seguridad.creditos_cartera
  FOR INSERT
  WITH CHECK (
    usuario_id::text = current_setting('app.current_user_id', true)
    AND estado = 'EN_REVISION'
    AND monto_pagado = 0.00
  );

DROP POLICY IF EXISTS p_creditos_update_admin ON seguridad.creditos_cartera;
CREATE POLICY p_creditos_update_admin ON seguridad.creditos_cartera
  FOR UPDATE
  USING (current_setting('app.current_user_role', true) IN ('SUPER_ADMIN', 'ADMIN'))
  WITH CHECK (current_setting('app.current_user_role', true) IN ('SUPER_ADMIN', 'ADMIN'));

-- -----------------------------------------------------------------------------
-- 6. Vistas analíticas agregadas (Zero-PII)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE VIEW analitica.resumen_cartera AS
SELECT
  tipo,
  estado,
  COUNT(*) AS total_creditos,
  COALESCE(SUM(cantidad_animales), 0) AS total_animales,
  COALESCE(SUM(monto_solicitado), 0)::NUMERIC(14,2) AS capital_colocado,
  COALESCE(SUM(total_pagar), 0)::NUMERIC(14,2) AS total_proyectado,
  COALESCE(SUM(monto_pagado), 0)::NUMERIC(14,2) AS total_recuperado
FROM seguridad.creditos_cartera
GROUP BY tipo, estado;

CREATE OR REPLACE VIEW analitica.cohortes_mensuales AS
SELECT
  DATE_TRUNC('month', fecha_solicitud) AS mes_cohorte,
  tipo,
  COUNT(*) AS solicitudes,
  ROUND(AVG(tasa_interes), 2) AS tasa_promedio,
  COALESCE(SUM(monto_solicitado), 0)::NUMERIC(14,2) AS capital_solicitado
FROM seguridad.creditos_cartera
GROUP BY DATE_TRUNC('month', fecha_solicitud), tipo
ORDER BY mes_cohorte DESC;

-- -----------------------------------------------------------------------------
-- 7. Roles con privilegios mínimos
-- -----------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'keny_api_role') THEN
    CREATE ROLE keny_api_role NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'keny_analytics_reader') THEN
    CREATE ROLE keny_analytics_reader NOLOGIN;
  END IF;
END
$$;

GRANT USAGE ON SCHEMA seguridad, analitica TO keny_api_role;
GRANT SELECT, INSERT, UPDATE ON seguridad.usuarios_identidad TO keny_api_role;
GRANT SELECT, INSERT, UPDATE ON seguridad.usuarios_pii_cifrada TO keny_api_role;
GRANT SELECT, INSERT, UPDATE ON seguridad.creditos_cartera TO keny_api_role;
GRANT INSERT, SELECT ON seguridad.audit_accesos TO keny_api_role;
GRANT USAGE, SELECT ON SEQUENCE seguridad.audit_accesos_id_seq TO keny_api_role;

GRANT USAGE ON SCHEMA analitica TO keny_analytics_reader;
GRANT SELECT ON analitica.resumen_cartera, analitica.cohortes_mensuales TO keny_analytics_reader;
