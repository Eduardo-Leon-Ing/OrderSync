-- phpMyAdmin SQL Dump
-- version 4.8.5
-- https://www.phpmyadmin.net/
--
-- Servidor: 127.0.0.1
-- Tiempo de generación: 31-08-2026 a las 19:52:24
-- Versión del servidor: 10.1.40-MariaDB
-- Versión de PHP: 7.3.5

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
SET AUTOCOMMIT = 0;
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Base de datos: `el_chamo_garfield`
--

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `cartera`
--

CREATE TABLE `cartera` (
  `id` int(11) NOT NULL,
  `id_usuario` int(11) DEFAULT NULL,
  `cliente` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `monto` double NOT NULL DEFAULT '0',
  `fecha_vencimiento` date DEFAULT NULL,
  `estado` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT 'pendiente',
  `tipo_deuda` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `telefono` varchar(30) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `descripcion` text COLLATE utf8mb4_unicode_ci,
  `observaciones` text COLLATE utf8mb4_unicode_ci,
  `fecha_registro` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `detalle_pedido_domicilio`
--

CREATE TABLE `detalle_pedido_domicilio` (
  `id` int(11) NOT NULL,
  `id_pedido` int(11) NOT NULL,
  `producto` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `cantidad` int(11) NOT NULL DEFAULT '1',
  `precio_unit` double NOT NULL DEFAULT '0',
  `subtotal` double NOT NULL DEFAULT '0'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `inventario`
--

CREATE TABLE `inventario` (
  `id` int(11) NOT NULL,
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
  `Fecha_registro` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Volcado de datos para la tabla `inventario`
--

INSERT INTO `inventario` (`id`, `Categoria`, `Ingrediente`, `cantidad`, `Unidad`, `cantidad_receta`, `Unidad_receta`, `precio`, `Proveedor`, `Fecha_caducidad`, `Observaciones`, `Fecha_registro`) VALUES
(1, 'carnes', 'carne hamburguesa', 4450, 'g', 110, 'g', 15, 'pepito', '2026-06-30', '', '2026-08-26 20:52:13'),
(2, 'panaderia', 'Pan hamburguesa normal', 9, 'unidades', 1, 'unidad', 1200, 'jumbo', '2026-07-26', '', '2026-08-26 20:52:13'),
(3, 'vegetales', 'tomate', 4850, 'g', 50, 'g', 100, 'fruder esquina', '2026-06-26', '', '2026-08-26 20:52:13'),
(4, 'vegetales', 'lechuga', 1940, 'g', 20, 'g', 250, 'fruder esquina', '2026-06-26', '', '2026-08-26 20:52:13');

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `pedidos_domicilio`
--

CREATE TABLE `pedidos_domicilio` (
  `id` int(11) NOT NULL,
  `id_usuario` int(11) DEFAULT NULL,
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
  `fecha` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `productos_info`
--

CREATE TABLE `productos_info` (
  `id` int(11) NOT NULL,
  `nombre_producto` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `nombre_mostrar` varchar(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `descripcion` text COLLATE utf8mb4_unicode_ci,
  `imagen_url` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `precio` double NOT NULL DEFAULT '0',
  `categoria` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Volcado de datos para la tabla `productos_info`
--

INSERT INTO `productos_info` (`id`, `nombre_producto`, `nombre_mostrar`, `descripcion`, `imagen_url`, `precio`, `categoria`) VALUES
(1, 'Hamburguesa', 'Hamburguesa Clásica', NULL, NULL, 20000, 'Hamburguesas');

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `recetas`
--

CREATE TABLE `recetas` (
  `id` int(11) NOT NULL,
  `nombre_producto` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `ingrediente_id` int(11) NOT NULL,
  `cantidad_receta` double NOT NULL DEFAULT '0',
  `unidad_medida` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Volcado de datos para la tabla `recetas`
--

INSERT INTO `recetas` (`id`, `nombre_producto`, `ingrediente_id`, `cantidad_receta`, `unidad_medida`) VALUES
(1, 'Hamburguesa', 1, 110, 'g'),
(2, 'Hamburguesa', 4, 20, 'g'),
(3, 'Hamburguesa', 2, 1, 'unidad'),
(4, 'Hamburguesa', 3, 50, 'g');

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `usuarios`
--

CREATE TABLE `usuarios` (
  `id` int(11) NOT NULL,
  `usuario` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `password` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `tipo` enum('usuario','empleado','admin') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'usuario',
  `nombre` varchar(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `correo` varchar(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `telefono` varchar(30) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `direccion` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `foto_perfil` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `fecha_registro` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Volcado de datos para la tabla `usuarios`
--

INSERT INTO `usuarios` (`id`, `usuario`, `password`, `tipo`, `nombre`, `correo`, `telefono`, `direccion`, `foto_perfil`, `fecha_registro`) VALUES
(1, 'sherman', '0fd48be54a1de7fba6f0d75e232a2982160aa03c70a10e0145d368054198ead4', 'admin', NULL, NULL, NULL, NULL, NULL, '2026-08-26 20:52:12');

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `ventas`
--

CREATE TABLE `ventas` (
  `id` int(11) NOT NULL,
  `id_usuario` int(11) DEFAULT NULL,
  `cliente` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `producto` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `cantidad` int(11) NOT NULL DEFAULT '1',
  `precio_unitario` double NOT NULL DEFAULT '0',
  `total` double NOT NULL DEFAULT '0',
  `tipo_venta` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `metodo_pago` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `observaciones` text COLLATE utf8mb4_unicode_ci,
  `fecha` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Índices para tablas volcadas
--

--
-- Indices de la tabla `cartera`
--
ALTER TABLE `cartera`
  ADD PRIMARY KEY (`id`),
  ADD KEY `fk_cartera_usuario_idx` (`id_usuario`);

--
-- Indices de la tabla `detalle_pedido_domicilio`
--
ALTER TABLE `detalle_pedido_domicilio`
  ADD PRIMARY KEY (`id`),
  ADD KEY `fk_det_pedido_idx` (`id_pedido`),
  ADD KEY `fk_det_producto_idx` (`producto`);

--
-- Indices de la tabla `inventario`
--
ALTER TABLE `inventario`
  ADD PRIMARY KEY (`id`);

--
-- Indices de la tabla `pedidos_domicilio`
--
ALTER TABLE `pedidos_domicilio`
  ADD PRIMARY KEY (`id`),
  ADD KEY `fk_pedido_usuario_idx` (`id_usuario`);

--
-- Indices de la tabla `productos_info`
--
ALTER TABLE `productos_info`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uq_pi_nombre` (`nombre_producto`);

--
-- Indices de la tabla `recetas`
--
ALTER TABLE `recetas`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uq_producto_ing` (`nombre_producto`,`ingrediente_id`),
  ADD KEY `fk_receta_inventario_idx` (`ingrediente_id`),
  ADD KEY `fk_receta_producto_idx` (`nombre_producto`);

--
-- Indices de la tabla `usuarios`
--
ALTER TABLE `usuarios`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uq_usuario` (`usuario`);

--
-- Indices de la tabla `ventas`
--
ALTER TABLE `ventas`
  ADD PRIMARY KEY (`id`),
  ADD KEY `fk_venta_usuario_idx` (`id_usuario`),
  ADD KEY `fk_venta_producto_idx` (`producto`);

--
-- AUTO_INCREMENT de las tablas volcadas
--

--
-- AUTO_INCREMENT de la tabla `cartera`
--
ALTER TABLE `cartera`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT de la tabla `detalle_pedido_domicilio`
--
ALTER TABLE `detalle_pedido_domicilio`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT de la tabla `inventario`
--
ALTER TABLE `inventario`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=5;

--
-- AUTO_INCREMENT de la tabla `pedidos_domicilio`
--
ALTER TABLE `pedidos_domicilio`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT de la tabla `productos_info`
--
ALTER TABLE `productos_info`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

--
-- AUTO_INCREMENT de la tabla `recetas`
--
ALTER TABLE `recetas`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=5;

--
-- AUTO_INCREMENT de la tabla `usuarios`
--
ALTER TABLE `usuarios`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

--
-- AUTO_INCREMENT de la tabla `ventas`
--
ALTER TABLE `ventas`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT;

--
-- Restricciones para tablas volcadas
--

--
-- Filtros para la tabla `cartera`
--
ALTER TABLE `cartera`
  ADD CONSTRAINT `fk_cartera_usuario` FOREIGN KEY (`id_usuario`) REFERENCES `usuarios` (`id`) ON DELETE SET NULL ON UPDATE CASCADE;

--
-- Filtros para la tabla `detalle_pedido_domicilio`
--
ALTER TABLE `detalle_pedido_domicilio`
  ADD CONSTRAINT `fk_det_pedido` FOREIGN KEY (`id_pedido`) REFERENCES `pedidos_domicilio` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_det_producto` FOREIGN KEY (`producto`) REFERENCES `productos_info` (`nombre_producto`) ON UPDATE CASCADE;

--
-- Filtros para la tabla `pedidos_domicilio`
--
ALTER TABLE `pedidos_domicilio`
  ADD CONSTRAINT `fk_pedido_usuario` FOREIGN KEY (`id_usuario`) REFERENCES `usuarios` (`id`) ON DELETE SET NULL ON UPDATE CASCADE;

--
-- Filtros para la tabla `recetas`
--
ALTER TABLE `recetas`
  ADD CONSTRAINT `fk_receta_inventario` FOREIGN KEY (`ingrediente_id`) REFERENCES `inventario` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_receta_producto` FOREIGN KEY (`nombre_producto`) REFERENCES `productos_info` (`nombre_producto`) ON DELETE CASCADE ON UPDATE CASCADE;

--
-- Filtros para la tabla `ventas`
--
ALTER TABLE `ventas`
  ADD CONSTRAINT `fk_venta_producto` FOREIGN KEY (`producto`) REFERENCES `productos_info` (`nombre_producto`) ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_venta_usuario` FOREIGN KEY (`id_usuario`) REFERENCES `usuarios` (`id`) ON DELETE SET NULL ON UPDATE CASCADE;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
