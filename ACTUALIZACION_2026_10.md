# Actualización 2026-10 (sitio PHP)

Mejoras traídas desde la versión Laravel, reescritas para este sitio en PHP/HTML.

## Instalación (local o en el hosting)

1. **Base de datos**: en phpMyAdmin abre la base del sitio → pestaña **SQL** → pega y ejecuta
   `SQL/actualizacion_2026_10.sql`. Se puede ejecutar varias veces: solo crea lo que falte.
   Si tu base es muy vieja y la tabla `ventas` tiene la columna `usuario_id`, ejecuta además:
   ```sql
   UPDATE ventas SET id_usuario = usuario_id WHERE id_usuario IS NULL AND usuario_id IS NOT NULL;
   ```
2. **Configuración privada**: copia `php/config.local.example.php` como `php/config.local.php`
   y pon la conexión a la base y **códigos de acceso nuevos** (los anteriores quedaron públicos en el repositorio).
   `config.local.php` no se sube a git.
3. **Super admin** (puede cambiar la apariencia del sitio). En phpMyAdmin:
   ```sql
   UPDATE usuarios SET tipo = 'superadmin' WHERE usuario = 'TU_USUARIO';
   ```
   Inicia sesión eligiendo **Admin** con el código de admin.
4. Las carpetas `imagenes/perfiles`, `imagenes/sitio` e `imagenes/productos` deben poder escribirse.

## Qué cambió

### Seguridad
- **Sesión en el servidor** (`php/nucleo.php`): antes cada API confiaba en lo que mandaba el navegador
  (`?usuario=`, `solicitante`), así que cualquiera podía ver o borrar datos ajenos. Ahora cada API revisa
  la sesión y el rol: público, cliente con sesión, personal (admin/empleado) o solo admin.
- **Contraseñas bcrypt**: los hashes SHA-256 viejos se actualizan solos la primera vez que cada usuario inicia sesión.
- **Protección CSRF**: las peticiones que cambian datos deben traer el encabezado que agrega `js/app.js`.
- Los códigos de admin/empleado ya no están escritos en `usuarios.js`; viven en `php/config.local.php`.
- El servidor calcula el total de ventas y pedidos (antes lo mandaba el navegador).
- Se quitó texto basura que había al final de `recetas_api.php`.

### Partes comunes (`js/app.js`)
Cada página tiene solo `<header data-cabecera="...">` y `<footer id="pieSitio">`; `app.js` los dibuja:
- **Menú hamburguesa** en pantallas de menos de 1200px, submenús que abren con un toque.
- **Logo** que lleva al inicio.
- **Footer** nuevo con contacto, horarios, redes y medios de pago (la sección "Contáctanos" del inicio pasó aquí).
- Todos los **calendarios** limitados a 2026–2070 (también se valida en el servidor).
- Protección de páginas por rol (`data-roles`), además de la del servidor.

### Funciones nuevas
- **Bebidas envasadas** (`gestion-bebidas.html`, solo admin): gaseosas, agua, jugos de botella con stock por
  unidades. Se venden sin receta, no se puede vender más de lo disponible y se ocultan del menú al agotarse.
- **Pedidos a domicilio**: al entregarse descuentan inventario (bebidas y recetas) y pasan a ventas una sola vez.
- **Botón de WhatsApp** en la gestión de domicilios para confirmar el pedido con el cliente (mensaje ya escrito).
  El repartidor se asigna desde "🔄 Actualizar pedido"; al pasar a "En camino" se registra la hora de salida.
- **Apariencia** (`apariencia.html`, solo super admin): logo, favicon, banner, imágenes del menú, página de marca,
  contacto y footer. Lo cambiado se guarda en la tabla `configuracion_sitio` y las imágenes en `imagenes/sitio/`.
- **Carrito**: no registra el pedido dos veces, valida el teléfono y propone la dirección y el teléfono del perfil.
- **Ventas**: el stock se descuenta en el servidor, el precio se propone al elegir el producto y los empleados
  ya pueden entrar (antes la página los expulsaba).
