# OrderSync

**Plataforma web integral de gestión operativa, inventario por recetas, punto de venta (POS) y pedidos a domicilio.**

OrderSync centraliza en un solo sistema la operación comercial y administrativa de negocios gastronómicos y de comida rápida: desde la tienda digital y la toma de pedidos por WhatsApp hasta el control de insumos por receta, registro de ventas, gestión de domicilios, cartera de clientes y personalización visual del sitio.

---

## Enfoque y propósito del proyecto

El proyecto está diseñado para resolver la desconexión habitual entre la **venta al cliente** y el **control interno del negocio**:

- **Sincronización pedido → inventario:** Cada venta presencial o pedido a domicilio entregado descuenta automáticamente los insumos según la receta del producto o las unidades disponibles en bebidas envasadas.
- **Control en servidor:** El cálculo de totales, la validación de stock y la verificación de permisos se ejecutan en el backend (PHP) para evitar manipulaciones desde el navegador.
- **Adaptable a cualquier marca (Marca blanca):** Mediante el panel de apariencia (`apariencia.html`) y la tabla `configuracion_sitio`, es posible personalizar logo, favicon, banners, textos de marca, imágenes de categorías y datos de contacto sin modificar el código.

---

## Módulos principales

### 1. Tienda digital y experiencia del cliente
- **Catálogo por categorías:** Hamburguesas, perros, salchipapas, arepas, clubhouse, shawarma y bebidas (`indexcliente.html`).
- **Carrito de compras y WhatsApp:** Validación de datos de contacto/dirección desde el perfil del cliente (`perfilcliente.html`) y envío directo del pedido por WhatsApp.
- **Identidad de marca:** Página institucional configurable (`marcacliente.html`).

### 2. Punto de Venta (POS) y Domicilios
- **Ventas (`ventas.html`):** Registro de ventas con precio sugerido por producto y descuento automático de inventario en el servidor.
- **Domicilios (`domicilios.html`):** Seguimiento de estados, asignación de repartidor, registro de hora de salida, confirmación rápida por WhatsApp y paso automático a ventas al entregarse.

### 3. Inventario, Recetas y Bebidas
- **Inventario (`inventario.html`):** Control de ingredientes con manejo de unidad de compra y unidad de receta, proveedores, fechas de caducidad y observaciones.
- **Recetas / Escandallo (`recetas.html`):** Asociación de ingredientes y cantidades exactas por producto.
- **Bebidas envasadas (`gestion-bebidas.html`):** Control de stock por unidades sin necesidad de receta, ocultamiento automático al agotarse y bloqueo de ventas por encima del disponible.

### 4. Cartera y Administración
- **Cartera (`cartera.html`):** Registro y seguimiento de cuentas por cobrar / deudas de clientes con fechas de vencimiento y estados.
- **Usuarios y roles (`usuarios.html`):** Control de acceso por roles (`cliente`, `empleado`, `admin`, `superadmin`) con sesiones en servidor, contraseñas con `bcrypt` y protección CSRF.
- **Apariencia (`apariencia.html`):** Panel exclusivo para `superadmin` para administrar la imagen y configuración del sitio.

---

## Stack tecnológico

- **Frontend:** HTML5, CSS3 (`styles.css`) y JavaScript modular (`js/app.js`, `js/carrito.js`).
- **Backend:** PHP con APIs dedicadas en `php/` (`nucleo.php`, `ventas_api.php`, `inventario_api.php`, `recetas_api.php`, `domicilios_api.php`, `cartera_api.php`, `bebidas_api.php`, `proveedores_api.php`, `usuarios_api.php`, `apariencia_api.php`).
- **Base de datos:** MySQL / MariaDB (`SQL/el_chamo_garfield.sql` y `SQL/actualizacion_2026_10.sql`).

---

## Instalación rápida

1. **Base de datos:** Importa `SQL/el_chamo_garfield.sql` en MySQL/MariaDB (phpMyAdmin) y ejecuta `SQL/actualizacion_2026_10.sql` para asegurar las tablas y columnas más recientes.
2. **Configuración privada:** Copia `php/config.local.example.php` como `php/config.local.php` y configura las credenciales de tu base de datos y los códigos de acceso de administrador/empleado (este archivo está excluido de Git mediante `.gitignore`).
3. **Permisos de escritura:** Asegúrate de que las carpetas `imagenes/perfiles`, `imagenes/sitio` e `imagenes/productos` tengan permisos de escritura.
4. **Superadministrador:** Asigna el rol `superadmin` en la tabla `usuarios` al usuario encargado de administrar la apariencia del sitio.

---

## Seguridad implementada

- Sesiones y validación de roles directamente en el servidor (`php/nucleo.php`).
- Hash de contraseñas con `bcrypt`.
- Protección CSRF en peticiones que modifican datos.
- Exclusión de credenciales privadas y archivos subidos mediante `.gitignore`.
