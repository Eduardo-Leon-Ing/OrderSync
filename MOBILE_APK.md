# Versión APK Android (Capacitor) — OrderSync

Esta guía explica cómo funciona la versión móvil de **OrderSync** y cómo compilar el archivo `.apk` conectado al mismo backend FastAPI y base de datos MySQL/MariaDB.

---

## Arquitectura de conexión

El teléfono Android **no se conecta directamente al puerto MySQL (3306)** por seguridad. La comunicación funciona así:

```text
APK Android (Capacitor + HTML/CSS/JS)
        │  HTTPS + Authorization: Bearer <token>
        ▼
Backend FastAPI (en la nube)
        │  PyMySQL (TLS/SSL)
        ▼
Base de datos MySQL 8.0+ / MariaDB (la misma de la web)
```

### Adaptaciones incluidas en el proyecto
- **Backend (`backend/`):**
  - `CORSMiddleware` en `backend/main.py` configurable desde `CORS_ORIGINS` en `.env`.
  - Autenticación por **Bearer Token** firmado con `itsdangerous` (`backend/security.py`, `backend/routers/usuarios.py`), compatible tanto con sesiones web por cookie como con el WebView de Capacitor.
- **Frontend (`js/app.js`, `js/api-config.js`, `Iniciar sesion.html`):**
  - Reescritura automática de rutas relativas `php/*_api.php` hacia la URL del servidor (`ORDERSYNC_API_URL`) y envío automático del header `Authorization: Bearer <token>`.
  - Resolución de imágenes dinámicas subidas al servidor (`imagenes/productos/`, `imagenes/perfiles/`, `imagenes/sitio/`) desde la URL del backend.
  - Configuración opcional de URL de servidor en la pantalla de login si compilas un APK sin URL fija.
- **Empaquetado (`package.json`, `capacitor.config.json`, `scripts/build-mobile.mjs`):**
  - Copia únicamente el frontend limpio a `www/`, genera `www/index.html` apuntando a `indexcliente.html` e inyecta `js/api-config.js`.

---

## Paso 1: Desplegar el backend y la base de datos en la nube

1. Sube tu base de datos MySQL (`SQL/ordersync.sql` + `SQL/actualizacion_mysql8.sql` o `SQL/actualizacion_2026_10.sql`) a un servicio gestionado (ej. **Aiven**, **Railway**, **AWS RDS**, o VPS propio).
2. Despliega el backend FastAPI (`uvicorn backend.main:app --host 0.0.0.0 --port $PORT`) en un servicio con HTTPS (ej. **Render**, **Railway**, **Fly.io**, o VPS con Nginx + Certbot).
3. Configura en las variables de entorno del servidor:
   ```ini
   DB_HOST=...
   DB_PORT=3306
   DB_USUARIO=...
   DB_PASSWORD=...
   DB_NOMBRE=ordersync
   DB_SSL=true
   CODIGO_ADMIN=tu-codigo-admin
   CODIGO_EMPLEADO=tu-codigo-empleado
   SECRET_KEY=clave-larga-y-aleatoria
   HTTPS=true
   CORS_ORIGINS=https://localhost,http://localhost,capacitor://localhost,https://tu-dominio.com
   ```

---

## Paso 2: Generar el APK Android

### Opción A — Sin instalar Android Studio (GitHub Actions)

El repositorio incluye el workflow `.github/workflows/android-apk.yml`:

1. Sube tus cambios a GitHub.
2. Ve a la pestaña **Actions** → **Build Android APK** → **Run workflow**.
3. En `api_url` escribe la URL pública HTTPS de tu backend (ej. `https://ordersync-api.onrender.com`).
4. Al finalizar el job, descarga el artefacto **`ordersync-debug-apk`** (`app-debug.apk`) e instálalo en tu teléfono Android.

### Opción B — Compilar localmente en Windows

**Requisitos en tu PC:**
- **Node.js 18 LTS o superior** (Capacitor 6 requiere Node >= 18).
- **Java 17 (JDK)** y **Android Studio / Android SDK**.

**Comandos en PowerShell:**
```powershell
# 1. Instalar dependencias de Node / Capacitor
npm install

# 2. Preparar el bundle web con la URL de tu backend en la nube
$env:ORDERSYNC_API_URL = "https://tu-backend.com"
npm run mobile:prepare

# 3. Crear el proyecto nativo Android (solo la primera vez) y sincronizar
npx cap add android
npx cap sync android

# 4. Compilar el APK debug
cd android
.\gradlew.bat assembleDebug
```

El APK generado quedará en:
`android/app/build/outputs/apk/debug/app-debug.apk`

> Para generar una versión firmada de producción (Google Play o distribución final), abre el proyecto con `npm run mobile:open` en Android Studio y usa **Build → Generate Signed Bundle / APK**.
