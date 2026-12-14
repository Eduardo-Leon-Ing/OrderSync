-- =====================================================================
-- Actualización compatible con MySQL 8.0+ (sin sintaxis exclusiva de MariaDB)
-- Ejecutar después de importar SQL/ordersync.sql en la base `ordersync`.
-- =====================================================================

SET NAMES utf8mb4;

-- ---------- usuarios: bcrypt y superadmin ----------
ALTER TABLE usuarios MODIFY password VARCHAR(255) NOT NULL;
ALTER TABLE usuarios MODIFY tipo ENUM('usuario','empleado','admin','superadmin') NOT NULL DEFAULT 'usuario';

-- ---------- productos_info: soporte para bebidas envasadas ----------
ALTER TABLE productos_info
  ADD COLUMN tipo VARCHAR(20) NOT NULL DEFAULT 'preparado',
  ADD COLUMN inventario_id INT(11) DEFAULT NULL,
  ADD INDEX idx_productos_inventario (inventario_id);

-- ---------- apariencia del sitio ----------
CREATE TABLE IF NOT EXISTS configuracion_sitio (
  clave VARCHAR(100) NOT NULL,
  valor TEXT DEFAULT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (clave)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
