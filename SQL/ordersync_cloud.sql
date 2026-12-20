-- =====================================================================
-- Script unificado para despliegue en MySQL 8.0+ en la nube (Aiven, RDS, Railway)
-- Combina SQL/ordersync.sql + SQL/actualizacion_mysql8.sql con PRIMARY KEY
-- inline para compatibilidad con sql_require_primary_key = ON.
--
-- Es la ÚNICA base que usan la versión web y la app Android (APK): ambas
-- hablan con el mismo backend FastAPI, que se conecta a esta base.
--
-- No crea usuarios: el primer administrador se registra desde la app
-- (pestaña Registro, tipo Admin, con el CODIGO_ADMIN del servidor).
-- Ver el final del archivo para convertirlo en superadmin.
-- =====================================================================

SET NAMES utf8mb4;
SET time_zone = "+00:00";

CREATE TABLE IF NOT EXISTS `usuarios` (
  `id` int NOT NULL AUTO_INCREMENT,
  `usuario` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `password` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `tipo` enum('usuario','empleado','admin','superadmin') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'usuario',
  `nombre` varchar(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `correo` varchar(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `telefono` varchar(30) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `direccion` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `foto_perfil` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `fecha_registro` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_usuario` (`usuario`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `inventario` (
  `id` int NOT NULL AUTO_INCREMENT,
  `Categoria` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `Ingrediente` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `cantidad` double NOT NULL DEFAULT '0',
  `Unidad` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `cantidad_receta` double NOT NULL DEFAULT '0',
  `Unidad_receta` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `precio` double NOT NULL DEFAULT '0',
  `Proveedor` varchar(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `Fecha_caducidad` date DEFAULT NULL,
  `Observaciones` text COLLATE utf8mb4_unicode_ci,
  `Fecha_registro` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO `inventario` (`id`, `Categoria`, `Ingrediente`, `cantidad`, `Unidad`, `cantidad_receta`, `Unidad_receta`, `precio`, `Proveedor`, `Fecha_caducidad`, `Observaciones`, `Fecha_registro`) VALUES
(1, 'carnes', 'carne hamburguesa', 4450, 'g', 110, 'g', 15, 'pepito', '2026-06-30', '', '2026-08-26 20:52:13'),
(2, 'panaderia', 'Pan hamburguesa normal', 9, 'unidades', 1, 'unidad', 1200, 'jumbo', '2026-07-26', '', '2026-08-26 20:52:13'),
(3, 'vegetales', 'tomate', 4850, 'g', 50, 'g', 100, 'fruder esquina', '2026-06-26', '', '2026-08-26 20:52:13'),
(4, 'vegetales', 'lechuga', 1940, 'g', 20, 'g', 250, 'fruder esquina', '2026-06-26', '', '2026-08-26 20:52:13');

CREATE TABLE IF NOT EXISTS `productos_info` (
  `id` int NOT NULL AUTO_INCREMENT,
  `nombre_producto` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `nombre_mostrar` varchar(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `descripcion` text COLLATE utf8mb4_unicode_ci,
  `imagen_url` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `precio` double NOT NULL DEFAULT '0',
  `categoria` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `tipo` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'preparado',
  `inventario_id` int DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_pi_nombre` (`nombre_producto`),
  KEY `idx_productos_inventario` (`inventario_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO `productos_info` (`id`, `nombre_producto`, `nombre_mostrar`, `descripcion`, `imagen_url`, `precio`, `categoria`) VALUES
(1, 'Hamburguesa', 'Hamburguesa Clásica', NULL, NULL, 20000, 'Hamburguesas');

CREATE TABLE IF NOT EXISTS `recetas` (
  `id` int NOT NULL AUTO_INCREMENT,
  `nombre_producto` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `ingrediente_id` int NOT NULL,
  `cantidad_receta` double NOT NULL DEFAULT '0',
  `unidad_medida` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_producto_ing` (`nombre_producto`, `ingrediente_id`),
  KEY `fk_receta_inventario_idx` (`ingrediente_id`),
  KEY `fk_receta_producto_idx` (`nombre_producto`),
  CONSTRAINT `fk_receta_inventario` FOREIGN KEY (`ingrediente_id`) REFERENCES `inventario` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_receta_producto` FOREIGN KEY (`nombre_producto`) REFERENCES `productos_info` (`nombre_producto`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO `recetas` (`id`, `nombre_producto`, `ingrediente_id`, `cantidad_receta`, `unidad_medida`) VALUES
(1, 'Hamburguesa', 1, 110, 'g'),
(2, 'Hamburguesa', 4, 20, 'g'),
(3, 'Hamburguesa', 2, 1, 'unidad'),
(4, 'Hamburguesa', 3, 50, 'g');

CREATE TABLE IF NOT EXISTS `pedidos_domicilio` (
  `id` int NOT NULL AUTO_INCREMENT,
  `id_usuario` int DEFAULT NULL,
  `cliente` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `telefono` varchar(30) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `direccion` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `tipo_entrega` enum('domicilio','recoger') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'domicilio',
  `referencia` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `metodo_pago` enum('efectivo','transferencia','tarjeta','nequi','daviplata') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'efectivo',
  `observaciones` text COLLATE utf8mb4_unicode_ci,
  `total` double NOT NULL DEFAULT '0',
  `estado` enum('preparacion','camino','entregado','cancelado') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'preparacion',
  `repartidor` varchar(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `hora_salida` datetime DEFAULT NULL,
  `hora_entrega` datetime DEFAULT NULL,
  `venta_registrada` tinyint(1) NOT NULL DEFAULT '0',
  `fecha` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `fk_pedido_usuario_idx` (`id_usuario`),
  CONSTRAINT `fk_pedido_usuario` FOREIGN KEY (`id_usuario`) REFERENCES `usuarios` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `detalle_pedido_domicilio` (
  `id` int NOT NULL AUTO_INCREMENT,
  `id_pedido` int NOT NULL,
  `producto` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `cantidad` int NOT NULL DEFAULT '1',
  `precio_unit` double NOT NULL DEFAULT '0',
  `subtotal` double NOT NULL DEFAULT '0',
  PRIMARY KEY (`id`),
  KEY `fk_det_pedido_idx` (`id_pedido`),
  KEY `fk_det_producto_idx` (`producto`),
  CONSTRAINT `fk_det_pedido` FOREIGN KEY (`id_pedido`) REFERENCES `pedidos_domicilio` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_det_producto` FOREIGN KEY (`producto`) REFERENCES `productos_info` (`nombre_producto`) ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `ventas` (
  `id` int NOT NULL AUTO_INCREMENT,
  `id_usuario` int DEFAULT NULL,
  `cliente` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `producto` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `cantidad` int NOT NULL DEFAULT '1',
  `precio_unitario` double NOT NULL DEFAULT '0',
  `total` double NOT NULL DEFAULT '0',
  `tipo_venta` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `metodo_pago` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `observaciones` text COLLATE utf8mb4_unicode_ci,
  `fecha` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `fk_venta_usuario_idx` (`id_usuario`),
  KEY `fk_venta_producto_idx` (`producto`),
  CONSTRAINT `fk_venta_producto` FOREIGN KEY (`producto`) REFERENCES `productos_info` (`nombre_producto`) ON UPDATE CASCADE,
  CONSTRAINT `fk_venta_usuario` FOREIGN KEY (`id_usuario`) REFERENCES `usuarios` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `cartera` (
  `id` int NOT NULL AUTO_INCREMENT,
  `id_usuario` int DEFAULT NULL,
  `cliente` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `monto` double NOT NULL DEFAULT '0',
  `fecha_vencimiento` date DEFAULT NULL,
  `estado` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT 'pendiente',
  `tipo_deuda` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `telefono` varchar(30) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `descripcion` text COLLATE utf8mb4_unicode_ci,
  `observaciones` text COLLATE utf8mb4_unicode_ci,
  `fecha_registro` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `fk_cartera_usuario_idx` (`id_usuario`),
  CONSTRAINT `fk_cartera_usuario` FOREIGN KEY (`id_usuario`) REFERENCES `usuarios` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `configuracion_sitio` (
  `clave` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `valor` text COLLATE utf8mb4_unicode_ci,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`clave`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Imágenes subidas desde la web o el APK (productos, bebidas, fotos de perfil, Apariencia).
-- Se guardan en la base para que ambas versiones las vean y no se pierdan al reiniciar el servidor.
CREATE TABLE IF NOT EXISTS `archivos_subidos` (
  `ruta` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `mime` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `datos` mediumblob NOT NULL,
  `creado` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`ruta`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Deudas con proveedores (backend/routers/proveedores.py)
CREATE TABLE IF NOT EXISTS `proveedores_deudas` (
  `id` int NOT NULL AUTO_INCREMENT,
  `proveedor` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `concepto` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `monto` double NOT NULL DEFAULT '0',
  `fecha_vencimiento` date DEFAULT NULL,
  `estado` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT 'pendiente',
  `categoria` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT 'insumos',
  `telefono` varchar(30) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `observaciones` text COLLATE utf8mb4_unicode_ci,
  `fecha_registro` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Después de registrar tu primer administrador desde la app, conviértelo en superadmin
-- (necesario para la pantalla Apariencia):
--   UPDATE usuarios SET tipo = 'superadmin' WHERE usuario = 'TU_USUARIO';
