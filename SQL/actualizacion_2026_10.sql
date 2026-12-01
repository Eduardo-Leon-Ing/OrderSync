-- =====================================================================
-- Actualización 2026-10 — El Chamo Garfield (sitio PHP)
-- Lleva cualquier versión anterior de la base al esquema actual.
-- Se puede ejecutar varias veces: solo crea/agrega lo que falte.
-- Ejecútalo en phpMyAdmin sobre la base del sitio (pestaña SQL).
-- =====================================================================

SET NAMES utf8mb4;

-- ---------- usuarios: bcrypt, super admin y foto ----------
ALTER TABLE usuarios MODIFY password VARCHAR(255) NOT NULL;
ALTER TABLE usuarios MODIFY tipo ENUM('usuario','empleado','admin','superadmin') NOT NULL DEFAULT 'usuario';
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS foto_perfil VARCHAR(255) DEFAULT NULL;

-- ---------- inventario ----------
ALTER TABLE inventario ADD COLUMN IF NOT EXISTS Unidad_receta VARCHAR(50) DEFAULT NULL AFTER cantidad_receta;

-- ---------- productos: bebidas envasadas ----------
ALTER TABLE productos_info ADD COLUMN IF NOT EXISTS nombre_mostrar VARCHAR(150) DEFAULT NULL AFTER nombre_producto;
ALTER TABLE productos_info ADD COLUMN IF NOT EXISTS precio DOUBLE NOT NULL DEFAULT 0;
ALTER TABLE productos_info ADD COLUMN IF NOT EXISTS categoria VARCHAR(100) DEFAULT NULL;
-- tipo: 'preparado' (lleva receta) o 'envasado' (gaseosa, agua... se vende por unidad)
ALTER TABLE productos_info ADD COLUMN IF NOT EXISTS tipo VARCHAR(20) NOT NULL DEFAULT 'preparado';
-- fila de inventario que guarda el stock (en unidades) de la bebida envasada
ALTER TABLE productos_info ADD COLUMN IF NOT EXISTS inventario_id INT(11) DEFAULT NULL;
ALTER TABLE productos_info ADD INDEX IF NOT EXISTS idx_productos_inventario (inventario_id);

-- ---------- ventas: id_usuario (versiones viejas usaban usuario_id) ----------
ALTER TABLE ventas ADD COLUMN IF NOT EXISTS id_usuario INT(11) DEFAULT NULL AFTER id;

-- ---------- pedidos a domicilio ----------
CREATE TABLE IF NOT EXISTS pedidos_domicilio (
  id INT(11) NOT NULL AUTO_INCREMENT,
  id_usuario INT(11) DEFAULT NULL,
  cliente VARCHAR(150) NOT NULL,
  telefono VARCHAR(30) DEFAULT NULL,
  direccion VARCHAR(255) NOT NULL,
  tipo_entrega ENUM('domicilio','recoger') NOT NULL DEFAULT 'domicilio',
  referencia VARCHAR(255) DEFAULT NULL,
  metodo_pago ENUM('efectivo','transferencia','tarjeta','nequi','daviplata') NOT NULL DEFAULT 'efectivo',
  observaciones TEXT DEFAULT NULL,
  total DOUBLE NOT NULL DEFAULT 0,
  estado ENUM('preparacion','camino','entregado','cancelado') NOT NULL DEFAULT 'preparacion',
  repartidor VARCHAR(150) DEFAULT NULL,
  hora_salida DATETIME DEFAULT NULL,
  hora_entrega DATETIME DEFAULT NULL,
  venta_registrada TINYINT(1) NOT NULL DEFAULT 0,
  fecha TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY fk_pedido_usuario_idx (id_usuario)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS detalle_pedido_domicilio (
  id INT(11) NOT NULL AUTO_INCREMENT,
  id_pedido INT(11) NOT NULL,
  producto VARCHAR(150) NOT NULL,
  cantidad INT(11) NOT NULL DEFAULT 1,
  precio_unit DOUBLE NOT NULL DEFAULT 0,
  subtotal DOUBLE NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  KEY fk_det_pedido_idx (id_pedido)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE pedidos_domicilio ADD COLUMN IF NOT EXISTS tipo_entrega ENUM('domicilio','recoger') NOT NULL DEFAULT 'domicilio' AFTER direccion;
ALTER TABLE pedidos_domicilio ADD COLUMN IF NOT EXISTS venta_registrada TINYINT(1) NOT NULL DEFAULT 0;

-- ---------- cartera ----------
CREATE TABLE IF NOT EXISTS cartera (
  id INT(11) NOT NULL AUTO_INCREMENT,
  id_usuario INT(11) DEFAULT NULL,
  cliente VARCHAR(150) NOT NULL,
  monto DOUBLE NOT NULL DEFAULT 0,
  fecha_vencimiento DATE DEFAULT NULL,
  estado VARCHAR(50) DEFAULT 'pendiente',
  tipo_deuda VARCHAR(50) DEFAULT NULL,
  telefono VARCHAR(30) DEFAULT NULL,
  descripcion TEXT DEFAULT NULL,
  observaciones TEXT DEFAULT NULL,
  fecha_registro TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- apariencia del sitio (logo, banner, footer...; la edita el super admin) ----------
CREATE TABLE IF NOT EXISTS configuracion_sitio (
  clave VARCHAR(100) NOT NULL,
  valor TEXT DEFAULT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (clave)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
