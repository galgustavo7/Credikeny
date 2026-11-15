-- =============================================================================
-- Créditos Pollos Keny — Esquema Transaccional Seguro en MySQL 8.0
-- Protección de datos de usuarios:
--   1. Separación de identidad (usuarios) vs PII sensible (usuarios_pii_segura)
--   2. Cifrado AES-256-GCM en capa de aplicación (ciphertext + IV + auth tag)
--   3. Índices ciegos HMAC-SHA256 para búsqueda sin exponer texto plano
--   4. Tokens de verificación y sesiones almacenados únicamente como hash SHA-256
--   5. Bitácora de seguridad inmutable (triggers BEFORE UPDATE / DELETE)
--   6. Principio de mínimo privilegio mediante roles dedicados
-- =============================================================================

CREATE DATABASE IF NOT EXISTS keny_credits
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE keny_credits;

-- -----------------------------------------------------------------------------
-- 1. Tabla principal de identidad y control de acceso
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS usuarios (
  id CHAR(36) NOT NULL,
  firebase_uid VARCHAR(128) NULL,
  nombre VARCHAR(120) NOT NULL,
  email_hmac CHAR(64) NOT NULL COMMENT 'HMAC-SHA256 del correo normalizado para búsquedas seguras',
  email_enmascarado VARCHAR(180) NOT NULL COMMENT 'Ej: m***@polloskeny.com',
  granja VARCHAR(120) NOT NULL,
  ubicacion VARCHAR(120) NOT NULL,
  password_hash VARCHAR(255) NULL COMMENT 'bcrypt cost >= 12 o Argon2id',
  rol ENUM('SUPER_ADMIN', 'ADMIN', 'EMPRENDEDOR') NOT NULL DEFAULT 'EMPRENDEDOR',
  email_verificado TINYINT(1) NOT NULL DEFAULT 0,
  estado_cuenta ENUM('ACTIVA', 'BLOQUEADA', 'SUSPENDIDA') NOT NULL DEFAULT 'ACTIVA',
  intentos_fallidos TINYINT UNSIGNED NOT NULL DEFAULT 0,
  bloqueado_hasta DATETIME(3) NULL,
  ultimo_acceso_en DATETIME(3) NULL,
  creado_en DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  actualizado_en DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_usuarios_email_hmac (email_hmac),
  UNIQUE KEY uq_usuarios_firebase_uid (firebase_uid),
  KEY idx_usuarios_rol_estado (rol, estado_cuenta)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 2. Bóveda aislada de PII sensible (cifrada con AES-256-GCM)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS usuarios_pii_segura (
  usuario_id CHAR(36) NOT NULL,
  email_cifrado VARBINARY(512) NOT NULL,
  email_iv VARBINARY(16) NOT NULL,
  email_tag VARBINARY(16) NOT NULL,
  telefono_cifrado VARBINARY(512) NOT NULL,
  telefono_iv VARBINARY(16) NOT NULL,
  telefono_tag VARBINARY(16) NOT NULL,
  documento_fiscal_cifrado VARBINARY(512) NULL COMMENT 'CURP / RFC cifrado opcional',
  documento_fiscal_iv VARBINARY(16) NULL,
  documento_fiscal_tag VARBINARY(16) NULL,
  key_version SMALLINT UNSIGNED NOT NULL DEFAULT 1,
  actualizado_en DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (usuario_id),
  CONSTRAINT fk_pii_usuario
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 3. Tokens de verificación y recuperación (solo hash SHA-256, un solo uso)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS tokens_verificacion (
  id CHAR(36) NOT NULL,
  usuario_id CHAR(36) NOT NULL,
  token_hash CHAR(64) NOT NULL,
  tipo ENUM('REGISTRO', 'RESET_PASSWORD', 'CAMBIO_CORREO') NOT NULL,
  expira_en DATETIME(3) NOT NULL,
  usado TINYINT(1) NOT NULL DEFAULT 0,
  usado_en DATETIME(3) NULL,
  creado_en DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_tokens_hash (token_hash),
  KEY idx_tokens_usuario_tipo (usuario_id, tipo, usado),
  CONSTRAINT fk_tokens_usuario
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 4. Control de sesiones activas y revocación de JWT
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sesiones_activas (
  id CHAR(36) NOT NULL,
  usuario_id CHAR(36) NOT NULL,
  jti_hash CHAR(64) NOT NULL,
  ip_hmac CHAR(64) NOT NULL,
  user_agent_resumen VARCHAR(255) NULL,
  expira_en DATETIME(3) NOT NULL,
  revocada TINYINT(1) NOT NULL DEFAULT 0,
  creado_en DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_sesiones_jti (jti_hash),
  KEY idx_sesiones_usuario_exp (usuario_id, revocada, expira_en),
  CONSTRAINT fk_sesiones_usuario
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 5. Líneas de crédito agropecuario
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS creditos (
  id CHAR(36) NOT NULL,
  usuario_id CHAR(36) NOT NULL,
  tipo ENUM('POLLOS', 'CERDOS') NOT NULL,
  cantidad_animales INT UNSIGNED NOT NULL,
  monto_solicitado DECIMAL(14,2) NOT NULL,
  tasa_interes DECIMAL(5,2) NOT NULL,
  plazo_meses TINYINT UNSIGNED NOT NULL,
  total_pagar DECIMAL(14,2) NOT NULL,
  monto_pagado DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  estado ENUM('EN_REVISION', 'APROBADO', 'PAGADO', 'RECHAZADO') NOT NULL DEFAULT 'EN_REVISION',
  descripcion VARCHAR(600) NOT NULL,
  motivo_rechazo VARCHAR(400) NULL,
  factura_numero VARCHAR(40) NULL,
  fecha_solicitud DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  fecha_aprobacion DATETIME(3) NULL,
  fecha_vencimiento DATE NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_creditos_factura (factura_numero),
  KEY idx_creditos_usuario_estado (usuario_id, estado),
  CONSTRAINT fk_creditos_usuario
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT chk_creditos_animales CHECK (cantidad_animales > 0),
  CONSTRAINT chk_creditos_monto CHECK (monto_solicitado BETWEEN 200.00 AND 50000.00),
  CONSTRAINT chk_creditos_tasa CHECK (tasa_interes BETWEEN 0.00 AND 40.00),
  CONSTRAINT chk_creditos_plazo CHECK (plazo_meses BETWEEN 1 AND 24),
  CONSTRAINT chk_creditos_pagos CHECK (monto_pagado >= 0.00 AND monto_pagado <= total_pagar)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 6. Abonos y liquidaciones
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS pagos (
  id CHAR(36) NOT NULL,
  credito_id CHAR(36) NOT NULL,
  usuario_id CHAR(36) NOT NULL,
  monto DECIMAL(14,2) NOT NULL,
  metodo ENUM('TRANSFERENCIA', 'EFECTIVO', 'DEPOSITO', 'USDC') NOT NULL,
  referencia VARCHAR(120) NOT NULL,
  notas VARCHAR(300) NULL,
  fecha_pago DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_pagos_credito (credito_id, fecha_pago),
  KEY idx_pagos_usuario (usuario_id),
  CONSTRAINT fk_pagos_credito
    FOREIGN KEY (credito_id) REFERENCES creditos(id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_pagos_usuario
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT chk_pagos_monto CHECK (monto > 0.00)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 7. Facturación oficial
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS facturas (
  id CHAR(36) NOT NULL,
  credito_id CHAR(36) NOT NULL,
  usuario_id CHAR(36) NOT NULL,
  numero VARCHAR(40) NOT NULL,
  subtotal DECIMAL(14,2) NOT NULL,
  intereses DECIMAL(14,2) NOT NULL,
  total DECIMAL(14,2) NOT NULL,
  emitida_en DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  vencimiento DATE NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_facturas_credito (credito_id),
  UNIQUE KEY uq_facturas_numero (numero),
  CONSTRAINT fk_facturas_credito
    FOREIGN KEY (credito_id) REFERENCES creditos(id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_facturas_usuario
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT chk_facturas_totales CHECK (total >= subtotal AND intereses >= 0.00)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 8. Bitácora de auditoría de seguridad (Solo inserción / Append-Only)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS bitacora_seguridad (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  usuario_id CHAR(36) NULL,
  email_hmac CHAR(64) NULL,
  accion VARCHAR(80) NOT NULL,
  entidad VARCHAR(60) NOT NULL,
  entidad_id VARCHAR(64) NULL,
  resultado ENUM('EXITO', 'DENEGADO', 'ERROR') NOT NULL,
  ip_hmac CHAR(64) NULL,
  detalle_json JSON NULL,
  creado_en DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_bitacora_usuario_fecha (usuario_id, creado_en),
  KEY idx_bitacora_accion_fecha (accion, creado_en)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

DELIMITER $$
CREATE TRIGGER trg_bitacora_no_update
BEFORE UPDATE ON bitacora_seguridad
FOR EACH ROW
BEGIN
  SIGNAL SQLSTATE '45000'
    SET MESSAGE_TEXT = 'Operación prohibida: bitacora_seguridad es inmutable.';
END$$

CREATE TRIGGER trg_bitacora_no_delete
BEFORE DELETE ON bitacora_seguridad
FOR EACH ROW
BEGIN
  SIGNAL SQLSTATE '45000'
    SET MESSAGE_TEXT = 'Operación prohibida: no se permite eliminar registros de auditoría.';
END$$
DELIMITER ;

-- -----------------------------------------------------------------------------
-- 9. Control de privilegios mínimos (Least Privilege)
-- -----------------------------------------------------------------------------
CREATE ROLE IF NOT EXISTS 'keny_app_rw', 'keny_audit_writer', 'keny_readonly_bi';

GRANT SELECT, INSERT, UPDATE ON keny_credits.usuarios TO 'keny_app_rw';
GRANT SELECT, INSERT, UPDATE ON keny_credits.usuarios_pii_segura TO 'keny_app_rw';
GRANT SELECT, INSERT, UPDATE, DELETE ON keny_credits.tokens_verificacion TO 'keny_app_rw';
GRANT SELECT, INSERT, UPDATE, DELETE ON keny_credits.sesiones_activas TO 'keny_app_rw';
GRANT SELECT, INSERT, UPDATE ON keny_credits.creditos TO 'keny_app_rw';
GRANT SELECT, INSERT ON keny_credits.pagos TO 'keny_app_rw';
GRANT SELECT, INSERT ON keny_credits.facturas TO 'keny_app_rw';
GRANT INSERT ON keny_credits.bitacora_seguridad TO 'keny_audit_writer';

-- Rol de solo lectura sin acceso a la bóveda PII
GRANT SELECT ON keny_credits.creditos TO 'keny_readonly_bi';
GRANT SELECT ON keny_credits.pagos TO 'keny_readonly_bi';
GRANT SELECT ON keny_credits.facturas TO 'keny_readonly_bi';
