# OrderSync

**Plataforma web integral de gestión operativa, inventario por recetas, punto de venta (POS) y pedidos a domicilio.**

OrderSync centraliza en un solo sistema la operación comercial y administrativa de negocios gastronómicos y de comida rápida: desde la tienda digital y la toma de pedidos por WhatsApp hasta el control de insumos por receta, registro de ventas, gestión de domicilios, cartera de clientes y personalización visual del sitio.

---

## Enfoque y propósito del proyecto

- **Sincronización pedido → inventario:** Cada venta presencial o pedido a domicilio entregado descuenta automáticamente los insumos según la receta del producto o las unidades disponibles en bebidas envasadas.
- **Control en servidor:** El cálculo de totales, la validación de stock y la verificación de permisos se ejecutan en el backend (**Python + FastAPI**) para evitar manipulaciones desde el navegador.
- **Personalizable (Marca blanca):** Mediante `apariencia.html` y `configuracion_sitio`, un `superadmin` puede cambiar logo, favicon, banners, textos de marca, imágenes de categorías y datos de contacto sin modificar el código.

---

## Stack tecnológico

- **Backend:** Python 3.10+, FastAPI, Uvicorn, PyMySQL, Bcrypt (`backend/`).
- **Frontend:** HTML5, CSS3 (`styles.css`) y JavaScript modular (`js/app.js`, `js/carrito.js`). FastAPI sirve directamente los archivos estáticos del frontend.
- **Base de datos:** MySQL 8.0+ / MariaDB (`SQL/`).

---

## Módulos principales

- **Tienda digital y carrito:** Catálogo por categorías (`indexcliente.html`), marca (`marcacliente.html`), perfil de cliente (`perfilcliente.html`) y envío de pedidos por WhatsApp.
- **Punto de Venta (POS) y Domicilios:** Registro de ventas (`ventas.html`) y gestión de despachos con asignación de repartidor y tiempos (`domicilios.html`).
- **Inventario, Recetas y Bebidas:** Control de insumos con conversión de unidades (`inventario.html`), escandallo por producto (`recetas.html`) y bebidas envasadas por unidad (`gestion-bebidas.html`).
- **Cartera, Usuarios y Apariencia:** Cuentas por cobrar (`cartera.html`), administración de roles (`usuarios.html`) y personalización visual (`apariencia.html`).

---

## Guía para levantar todo el proyecto (Base de datos + Backend + Frontend)

### Requisitos previos
- **Python 3.10 o superior** (con `pip`).
- **MySQL 8.0+** o **MariaDB** (por ejemplo, **Laragon**, XAMPP, o una base MySQL en la nube como Aiven).

---

### 1. Levantar e importar la Base de Datos

1. Inicia tu servidor MySQL (en **Laragon**: clic en **Iniciar Todo**).
2. Abre **HeidiSQL** (o phpMyAdmin) y crea una base de datos llamada **`ordersync`** (`utf8mb4`).
3. Selecciona la base `ordersync` y ejecuta los scripts SQL en este orden:
   - Primero: `SQL/ordersync.sql`
   - Segundo:
     - Si usas **MySQL 8.0+** (como Laragon): ejecuta `SQL/actualizacion_mysql8.sql`
     - Si usas **MariaDB**: ejecuta `SQL/actualizacion_2026_10.sql`

---

### 2. Configurar variables de entorno (`.env`)

En la raíz del proyecto (`OrderSync/`), crea tu archivo `.env` a partir de `.env.example`:

```powershell
Copy-Item .env.example .env
```

Abre `.env` y configura tus credenciales:

```ini
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USUARIO=root
DB_PASSWORD=
DB_NOMBRE=ordersync
DB_SSL=false

# Códigos para registrar/iniciar sesión como Admin o Empleado
CODIGO_ADMIN=admin2026
CODIGO_EMPLEADO=emp2026

# Clave secreta para firmar las cookies de sesión
SECRET_KEY=cambia-esta-clave-secreta-en-produccion
HTTPS=false
```

*(Si usas una base en la nube que requiera conexión segura, cambia `DB_SSL=true` y coloca el `DB_HOST`, `DB_PORT`, `DB_USUARIO` y `DB_PASSWORD` de tu proveedor).*

---

### 3. Instalar dependencias y levantar Backend + Frontend

En PowerShell dentro de la carpeta `OrderSync`:

**Opción A — Instalación directa con Python global:**
```powershell
py -m pip install -r backend/requirements.txt
py -m uvicorn backend.main:app --reload --port 8000
```

**Opción B — Usando entorno virtual (`.venv`):**
```powershell
py -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend/requirements.txt
.\.venv\Scripts\python.exe -m uvicorn backend.main:app --reload --port 8000
```

> **Nota:** `uvicorn` levanta al mismo tiempo el **backend (APIs)** y el **frontend (HTML/CSS/JS)** en el mismo puerto.

---

### 4. Abrir la aplicación

- **Sitio / Frontend:** [http://localhost:8000/](http://localhost:8000/)
- **Documentación interactiva de APIs (Swagger):** [http://localhost:8000/docs](http://localhost:8000/docs)

---

### 5. (Opcional) Activar un Super Administrador

Para acceder al panel de personalización visual (`apariencia.html`), registra primero tu usuario como **Admin** usando el `CODIGO_ADMIN` de tu `.env` y luego ejecuta en tu base de datos:

```sql
UPDATE usuarios SET tipo = 'superadmin' WHERE usuario = 'TU_USUARIO';
```

---

## Seguridad implementada

- Sesiones firmadas en servidor (`SessionMiddleware`) y validación de roles (`usuario`, `empleado`, `admin`, `superadmin`).
- Contraseñas cifradas con `bcrypt` (actualización automática desde hashes SHA-256 heredados).
- Protección CSRF mediante encabezado `X-Requested-With: XMLHttpRequest`.
- Exclusión de credenciales privadas (`.env`) y archivos subidos mediante `.gitignore`.

---

## Versión móvil Android (APK)

OrderSync incluye soporte para empaquetado Android con **Capacitor** conectado al mismo backend FastAPI y base de datos MySQL en la nube. Consulta la guía completa en [MOBILE_APK.md](MOBILE_APK.md).
