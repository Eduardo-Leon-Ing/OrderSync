# OrderSync para Windows (.exe)

OrderSync tiene tres versiones y las tres usan **los mismos datos**:

```text
 Navegador (web)      ─┐
 Windows (.exe)       ─┼─ HTTPS ─►  Backend FastAPI (Render)  ─ TLS ─►  MySQL (Aiven)
 Teléfono (APK)       ─┘                                               UNA sola base
```

La versión de Windows está hecha con **Electron**. No lleva una copia propia de las páginas: abre la versión web publicada en Render dentro de una ventana de escritorio. Por eso:

- Un pedido, una venta o un cambio de inventario hecho en el `.exe` aparece al instante en la web y en el APK, y al revés.
- Cuando se publica un cambio en la web (push → Render), el `.exe` lo muestra sin recompilarlo ni reinstalarlo.
- Necesita internet, igual que la web y el APK, porque la base está en la nube.

Lo que añade frente a abrir la web en el navegador:

- Ícono propio en el escritorio y en el menú Inicio, y ventana independiente.
- Pantalla **"Conectando con el servidor…"** mientras Render despierta (plan gratuito), y pantalla de error con **Reintentar**.
- **Cambiar servidor…** desde el menú, sin recompilar.
- WhatsApp, Instagram, correo y teléfono se abren en el navegador o en su aplicación.
- Las exportaciones (CSV, reportes) preguntan dónde guardar el archivo.

> ¿Por qué `.exe` con Electron y no `.jar`? Un `.jar` obligaría a reescribir toda la interfaz en Java y a mantener dos versiones de cada pantalla. Con Electron se reutiliza exactamente la misma web.

---

## Compilar el .exe con GitHub Actions (sin instalar nada)

> **Versión para entregar:** los archivos publicados están en [Releases](https://github.com/Eduardo-Leon-Ing/OrderSync/releases/latest). Los *Artifacts* de esta sección caducan y piden iniciar sesión en GitHub.

1. En GitHub abre **Actions → Build Windows EXE → Run workflow**.
2. Elige la rama (`main`) y escribe en **api_url** la URL de Render, sin `/` al final (ej. `https://ordersync-obc5.onrender.com`).
   Si la dejas vacía, la app pedirá la dirección del servidor la primera vez que se abra.
3. Pulsa **Run workflow** y espera unos 5 minutos a que salga ✅.
4. Abre la ejecución y descarga en **Artifacts** el archivo `OrderSync-windows-N` (un `.zip`). Dentro hay dos archivos:

| Archivo | Para qué |
|---|---|
| `OrderSync-Setup-2.1.N.exe` | **Instalador** (recomendado): crea los accesos en el escritorio y en el menú Inicio, y se desinstala desde *Configuración → Aplicaciones*. |
| `OrderSync-Portable-2.1.N.exe` | **Portable**: se abre con doble clic sin instalar (por ejemplo desde una USB). Tarda un poco más en abrir. |

> **Para no escribir la URL cada vez:** *Settings → Secrets and variables → Actions → Variables → New repository variable* con nombre `ORDERSYNC_API_URL` y la URL de Render. El mismo valor lo usa el workflow del APK.

---

## Instalar en Windows

1. Ejecuta `OrderSync-Setup-…exe`.
2. Windows puede mostrar **"Windows protegió su PC"** (SmartScreen), porque el ejecutable no está firmado con un certificado comercial. Pulsa **Más información → Ejecutar de todas formas**.
3. Elige la carpeta de instalación y termina el asistente.
4. Abre **OrderSync** desde el escritorio o el menú Inicio e inicia sesión con las mismas cuentas de la web.

Para actualizar, instala el nuevo `Setup` encima: se conservan la sesión y el servidor configurado. Normalmente no hace falta, porque los cambios de la web se ven solos; solo hay que reinstalar cuando cambie la propia app de escritorio (carpeta `desktop/`).

---

## Uso

| Menú | Opción |
|---|---|
| **OrderSync** | Inicio (`Alt+Inicio`), Recargar (`F5`), **Cambiar servidor…**, Salir |
| **Navegar** | Atrás (`Alt+←`), Adelante (`Alt+→`) |
| **Ver** | Acercar / Alejar / Tamaño normal, Pantalla completa (`F11`) |
| **Ayuda** | Acerca de OrderSync (versión y servidor en uso) |

- El servidor elegido se guarda en `%APPDATA%\OrderSync\servidor.json` y tiene prioridad sobre el que trae el `.exe`.
- Si el servidor deja de responder durante el uso, la app vuelve a la pantalla de conexión con **Reintentar**.

---

## Para desarrolladores: probar en tu PC

Requiere **Node.js 18 o superior** (se recomienda 22).

```powershell
cd desktop
npm ci
npm start                      # abre la app; la primera vez pide la URL del servidor
npm run dist                   # genera los .exe en desktop/dist (sin URL fija)
```

Para fijar la URL al compilar en local:

```powershell
npx electron-builder --win --x64 --publish never "-c.extraMetadata.ordersyncApiUrl=https://ordersync-obc5.onrender.com"
```

> Si el proyecto está dentro de **OneDrive** y la compilación falla con `EBUSY: resource busy or locked`, compila hacia una carpeta fuera de OneDrive añadiendo `"-c.directories.output=C:\Temp\ordersync-dist"`.

Archivos de la app de escritorio (`desktop/`):

| Archivo | Qué hace |
|---|---|
| `main.js` | Ventana, menú, conexión al servidor (`/healthz`), enlaces externos y permisos |
| `preload.js` | Puente mínimo para la pantalla local de conexión (la web no puede usarlo) |
| `paginas/inicio.*` | Pantallas "Conectando…", error y "Servidor de OrderSync" |
| `package.json` | Versión, dependencias y configuración del instalador (`build`) |
