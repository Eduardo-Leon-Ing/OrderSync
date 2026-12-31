# OrderSync — Versión web + APK Android con la misma base de datos

Esta guía explica cómo dejar funcionando **las dos versiones de OrderSync conectadas a los mismos datos**:

- **Web:** se abre en el navegador, en la dirección del servidor (ej. `https://ordersync.onrender.com`).
- **APK Android:** app instalada en el teléfono, compilada con Capacitor.

---

## Cómo funciona

```text
 Navegador (web)  ─┐
                   ├─ HTTPS ─►  Backend FastAPI (Render)  ─ TLS ─►  MySQL en la nube (Aiven)
 Teléfono (APK)  ──┘            sirve la web + la API              UNA sola base para todos
```

- El teléfono **nunca** se conecta directo a MySQL: siempre pasa por el backend, igual que la web.
- El mismo servidor de Render entrega las páginas web y responde a la app. Un pedido hecho en el APK aparece en la web y al revés.
- Las imágenes que se suben (productos, bebidas, fotos de perfil, Apariencia) se guardan **en la base de datos**, así que las ven ambas versiones y no se pierden cuando Render reinicia.

> Para que web y APK compartan datos, la web que usen debe ser la de Render (o un backend local cuyo `.env` apunte a la **misma** base en la nube). Si abres la web con XAMPP/`localhost` y una base local, verás datos distintos a los del APK.

---

## Resumen

| # | Paso | Dónde | Una vez / cada vez |
|---|------|-------|--------------------|
| 1 | Crear la base MySQL en la nube e importar `SQL/ordersync_cloud.sql` | Aiven | Una vez |
| 2 | Desplegar backend + web con `render.yaml` | Render | Una vez (luego se actualiza solo con cada push) |
| 3 | Compilar el APK | GitHub → Actions | Cada vez que cambie la app |
| 4 | Instalar el APK en el teléfono | Android | Cada versión nueva |

---

## Paso 1 — Base de datos MySQL en la nube

Cualquier MySQL 8 gestionado sirve (Aiven, Railway, AWS RDS…). Ejemplo con **Aiven** (tiene plan gratuito):

1. Crea una cuenta en <https://aiven.io>, luego **Create service → MySQL → plan Free**.
2. Cuando el servicio esté en *Running*, copia de la pestaña **Overview**: `Host`, `Port`, `User` (normalmente `avnadmin`) y `Password`.
3. En la pestaña **Databases** crea una base llamada `ordersync` (o usa la que viene, `defaultdb`).
4. Importa **solo** `SQL/ordersync_cloud.sql` en esa base (la misma que pondrás en `DB_NOMBRE`). Por ejemplo, con HeidiSQL o MySQL Workbench (activa SSL en la conexión) selecciona la base, abre el archivo y ejecútalo; o con la consola de MySQL, desde la carpeta del proyecto:
   ```powershell
   mysql --ssl-mode=REQUIRED -h HOST -P PUERTO -u avnadmin -p ordersync -e "source SQL/ordersync_cloud.sql"
   ```

> ⚠️ No importes `SQL/ordersync.sql` ni los `actualizacion_*.sql` en la nube: fallan con `sql_require_primary_key=ON` (por defecto en Aiven) o son solo para MariaDB. `ordersync_cloud.sql` ya los combina.

El script no crea ningún usuario: el primer administrador se registra desde la app (paso 2.4).

---

## Paso 2 — Backend + versión web en Render

1. Crea una cuenta en <https://render.com> y conecta tu GitHub (si el repositorio es privado, dale acceso a Render).
2. **New → Blueprint** → elige el repositorio `OrderSync`. Render lee `render.yaml` y te pide estos valores:

   | Variable | Valor |
   |---|---|
   | `DB_HOST`, `DB_PORT`, `DB_USUARIO`, `DB_PASSWORD` | Los de Aiven (paso 1.2) |
   | `DB_NOMBRE` | `ordersync` (o `defaultdb` si importaste ahí) |
   | `CODIGO_ADMIN`, `CODIGO_EMPLEADO` | Códigos **largos y privados** para registrar personal (no uses los de ejemplo) |

   `SECRET_KEY` se genera sola; `DB_SSL=true`, `HTTPS=true` y `CORS_ORIGINS` ya vienen configurados.
3. Cuando termine el despliegue, abre `https://TU-APP.onrender.com/healthz?db=1`. Debe responder:
   ```json
   {"ok": true, "servicio": "OrderSync", "version": "2.1.0", "db": true, "esquema": true}
   ```
   - `"db": false` → revisa las variables `DB_*` (paso 2.2).
   - `"esquema": false` → la conexión funciona pero las tablas no están en la base `DB_NOMBRE`: importa `SQL/ordersync_cloud.sql` en esa base (paso 1.4).
4. Abre `https://TU-APP.onrender.com/` → **esa es la versión web**. Ve a *Iniciar sesión → Crear cuenta*, elige **Admin** y usa tu `CODIGO_ADMIN`. Para habilitar la pantalla **Apariencia**, conviértelo en superadmin desde tu cliente MySQL:
   ```sql
   UPDATE usuarios SET tipo = 'superadmin' WHERE usuario = 'TU_USUARIO';
   ```

> **Plan gratuito de Render:** el servidor se duerme tras ~15 minutos sin uso y tarda hasta un minuto en despertar. Mientras tanto, la web y la app muestran el aviso "⏳ Conectando con el servidor…". Si quieres evitarlo, programa un monitor gratuito (UptimeRobot, cron-job.org) que visite `https://TU-APP.onrender.com/healthz` cada 10 minutos.

---

## Paso 3 — Compilar el APK con GitHub Actions (sin instalar nada)

> **Versión para entregar:** los archivos publicados están en [Releases](https://github.com/Eduardo-Leon-Ing/OrderSync/releases/latest). Los *Artifacts* de esta sección caducan y piden iniciar sesión en GitHub.

1. En GitHub abre **Actions → Build Android APK → Run workflow**.
2. Elige la rama y completa:
   - **api_url:** la URL de Render, ej. `https://ordersync.onrender.com` (sin `/` al final). Si la dejas vacía, la app pedirá la dirección del servidor al abrirse.
   - **permitir_http:** déjalo **desmarcado** (solo para pruebas en red local, ver más abajo).
3. Pulsa **Run workflow** y espera unos 3–5 minutos a que salga ✅.
4. Abre la ejecución y descarga en **Artifacts** el archivo `OrderSync-apk-N` (un `.zip` con `OrderSync-N.apk`).

> **Para no escribir la URL cada vez:** *Settings → Secrets and variables → Actions → Variables → New repository variable* con nombre `ORDERSYNC_API_URL` y la URL de Render.

### Recomendado: firma fija (para actualizar sin desinstalar)

Sin una firma fija, cada APK compilado sale con una firma distinta y Android muestra **"App no instalada"** al intentar instalarlo encima del anterior. Tendrías que desinstalar primero, y eso borra la sesión y el servidor guardados en la app.

1. En la carpeta `firma-android/` del proyecto (privada, no se sube a git) está `ANDROID_DEBUG_KEYSTORE_BASE64.txt`. Si no la tienes, genérala desde la carpeta del proyecto. Necesitas un JDK o Android Studio instalado: `keytool` no suele estar en el PATH, así que se usa con su ruta completa (ajústala a tu instalación, por ejemplo `C:\Program Files\Android\Android Studio\jbr\bin\keytool.exe`):
   ```powershell
   New-Item -ItemType Directory -Force firma-android | Out-Null
   & "C:\Program Files\Java\jdk-17\bin\keytool.exe" -genkeypair -keystore firma-android\debug.keystore -storepass android -alias androiddebugkey -keypass android -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Android Debug,O=Android,C=US"
   [Convert]::ToBase64String([IO.File]::ReadAllBytes((Resolve-Path firma-android\debug.keystore).Path)) | Set-Content firma-android\ANDROID_DEBUG_KEYSTORE_BASE64.txt -NoNewline
   ```
2. En GitHub: **Settings → Secrets and variables → Actions → New repository secret**
   - Name: `ANDROID_DEBUG_KEYSTORE_BASE64`
   - Secret: pega **todo** el contenido del archivo `.txt`.
3. Guarda una copia de `debug.keystore`: si se pierde, habrá que desinstalar la app una vez para cambiar de firma.

Desde ese momento todos los APK que compile el workflow comparten firma y se instalan como actualización. El `versionCode` sube solo con cada ejecución.

> Si ya tenías instalado un APK compilado **antes** de configurar la firma (por ejemplo el primer `ordersync-debug-apk`), desinstálalo **una vez**: tiene otra firma y Android no deja reemplazarlo. A partir del siguiente APK ya no hace falta.

---

## Paso 4 — Instalar en el teléfono

1. Pasa el `.apk` al teléfono (cable, Drive, WhatsApp…) y ábrelo.
2. Android pedirá permitir **instalar apps de origen desconocido** para esa aplicación: acéptalo.
3. Abre **OrderSync**:
   - Si el APK se compiló con `api_url`, ya está conectado.
   - Si no, se abre la pantalla de inicio de sesión con el recuadro **🌐 Servidor API**: escribe la URL de Render y pulsa **Guardar servidor**. La app comprueba la conexión (`/healthz`) antes de guardarla.
4. Inicia sesión con las mismas cuentas de la web.

### Qué hace la app en el teléfono

- El botón **Atrás** de Android cierra primero el menú, el carrito o un diálogo abiertos; si no hay nada abierto vuelve a la pantalla anterior, y en la primera pantalla sale de la app.
- **Exportar CSV / reportes** (Usuarios, Cartera) abre el menú **Compartir** de Android para guardar el archivo en Drive, enviarlo por WhatsApp, correo, etc.
- Los enlaces de WhatsApp, teléfono, correo e Instagram se abren en la app correspondiente.
- La sesión dura 30 días. Si un admin resetea la contraseña de un usuario, o el usuario la cambia en otro dispositivo, las sesiones abiertas en los teléfonos se cierran (en el teléfono donde se cambia, la sesión sigue abierta).
- Si no hay internet o el servidor no responde, aparece un aviso en la parte inferior de la pantalla.

---

## Opcional — Probar contra tu PC en la red local (http)

Sirve para probar cambios del backend sin desplegarlos. **No lo uses para la versión final.**

1. En tu PC, con un `.env` que apunte a la **misma** base que quieras usar (y con tu propia `SECRET_KEY`), ejecuta:
   ```powershell
   py -m uvicorn backend.main:app --host 0.0.0.0 --port 8000
   ```
   (Permite Python en el Firewall de Windows si lo pregunta.)
2. Averigua la IP de tu PC con `ipconfig` (ej. `192.168.1.50`); el teléfono debe estar en la misma red WiFi.
3. Compila el APK con **api_url** = `http://192.168.1.50:8000` y **permitir_http** marcado.

Un APK normal (sin `permitir_http`) solo acepta servidores `https://`: Android bloquea el tráfico sin cifrar.

---

## Opcional — Compilar en tu PC

Requisitos: **Node.js 18 o superior** (recomendado 22 LTS), **JDK 17** y **Android Studio** (SDK Platform 34 + Build-Tools). Configura `ANDROID_HOME` (normalmente `%LOCALAPPDATA%\Android\Sdk`).

```powershell
npm ci
$env:ORDERSYNC_API_URL = "https://ordersync.onrender.com"
npm run mobile:prepare          # copia el frontend a www/ con la URL del servidor
npx cap add android             # solo la primera vez (crea android/, que no se sube a git)
npm run mobile:sync             # cada vez que cambie el HTML/CSS/JS (regenera www/ y sincroniza android/)
npm run mobile:icons            # iconos y pantalla de inicio con el logo de OrderSync
cd android
.\gradlew.bat assembleDebug
```

El APK queda en `android/app/build/outputs/apk/debug/app-debug.apk`. Para un APK firmado de Google Play: `npm run mobile:open` y en Android Studio **Build → Generate Signed Bundle / APK**.

---

## Solución de problemas

| Síntoma | Causa probable y solución |
|---|---|
| La app dice "No se pudo conectar con el servidor" | URL mal escrita, sin `https://`, o Render dormido. Abre `https://TU-APP.onrender.com/healthz` en el navegador del teléfono, espera a que responda y reintenta. |
| "App no instalada" al actualizar | El APK nuevo tiene otra firma. Configura la firma fija (paso 3) y desinstala una vez la versión anterior. |
| La web inicia sesión pero el APK no | `CORS_ORIGINS` en Render debe incluir `https://localhost`. |
| `/healthz?db=1` responde `"db": false` | Revisa `DB_HOST`, `DB_PORT`, `DB_USUARIO`, `DB_PASSWORD`, `DB_NOMBRE` y que `DB_SSL=true`. |
| `/healthz?db=1` responde `"esquema": false` o el registro da "Error de base de datos" | Las tablas no están en la base `DB_NOMBRE`: importa `SQL/ordersync_cloud.sql` en esa base. |
| Un admin no puede resetear su propia contraseña desde Usuarios | Es intencional: usa **Cambiar contraseña** en tu perfil. |
| Render no arranca: "SECRET_KEY no es segura" | Define `SECRET_KEY` (el Blueprint la genera solo; en un servicio manual créala tú con 32+ caracteres). |
| La web y el APK muestran datos distintos | Estás abriendo la web con otra base (XAMPP/local). Usa la URL de Render o apunta tu `.env` a la base de la nube. |
| Admin: "Código de administrador incorrecto" | `CODIGO_ADMIN` vacío o distinto en Render. |

---

## Archivos de la versión móvil

| Archivo | Para qué sirve |
|---|---|
| `capacitor.config.js` | Identidad de la app (`com.ordersync.app`) y modo https / http de pruebas |
| `scripts/build-mobile.mjs` | Copia el frontend a `www/` e inyecta la URL del servidor (`js/api-config.js`) |
| `scripts/mobile-env.cjs` | Lee `ORDERSYNC_API_URL` y `ORDERSYNC_ALLOW_HTTP` |
| `assets/logo.png` | Logo para generar iconos y pantalla de inicio (`npm run mobile:icons`) |
| `.github/workflows/android-apk.yml` | Compilación del APK en GitHub Actions |
| `js/app.js` | Redirige las llamadas `php/*` al servidor, envía el token, avisos de conexión y exportación en Android |
| `backend/main.py` | Sirve web + API, CORS para la app, `/healthz` e imágenes guardadas en la base |
| `render.yaml` | Despliegue del backend y la web en Render |
| `SQL/ordersync_cloud.sql` | Estructura de la base en la nube |
