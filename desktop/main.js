// OrderSync para Windows (Electron).
//
// La app de escritorio NO tiene una copia propia de la interfaz: abre la versión web publicada
// (el mismo backend FastAPI de Render), así que usa la misma base de datos que la web y el APK,
// y cualquier cambio de la web aparece aquí sin volver a compilar el .exe.
//
// Esta ventana añade lo propio de una app de escritorio:
//   - pantalla "Conectando…" mientras el servidor despierta (plan gratuito de Render);
//   - configurar o cambiar la dirección del servidor (menú OrderSync → Cambiar servidor…);
//   - WhatsApp, Instagram, correo y teléfono se abren en el navegador o en su app;
//   - las exportaciones (CSV, reportes) piden dónde guardar el archivo.
const { app, BrowserWindow, Menu, dialog, ipcMain, net, session, shell } = require("electron");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const pkg = require("./package.json");

const PAGINA_LOCAL = path.join(__dirname, "paginas", "inicio.html");
const URL_PAGINA_LOCAL = pathToFileURL(PAGINA_LOCAL).href;
const ESPERA_MAX_MS = 120_000; // Render gratis puede tardar ~1 min en despertar
const PAUSA_REINTENTO_MS = 3_000;
const TIMEOUT_PETICION_MS = 20_000;
const PROTOCOLOS_EXTERNOS = new Set(["https:", "http:", "mailto:", "tel:", "whatsapp:"]);

let ventana = null;
let intentoActual = 0;

// ---------------------------------------------------------------------
// Dirección del servidor: la guardada por el usuario, o la fijada al compilar (package.json → ordersyncApiUrl)
// ---------------------------------------------------------------------
function rutaConfig() {
  return path.join(app.getPath("userData"), "servidor.json");
}

/** Devuelve el origen (https://host[:puerto]) o null si no es una URL http(s) válida; "" si está vacía. */
function normalizarServidor(valor) {
  const texto = String(valor || "").trim();
  if (!texto) return "";
  try {
    const url = new URL(texto);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return url.origin;
  } catch {
    return null;
  }
}

function servidorActual() {
  try {
    const guardado = JSON.parse(fs.readFileSync(rutaConfig(), "utf8"));
    const url = normalizarServidor(guardado.servidor);
    if (url) return url;
  } catch {
    // Sin configuración guardada: se usa la de la compilación
  }
  return normalizarServidor(pkg.ordersyncApiUrl) || "";
}

function guardarServidor(url) {
  fs.mkdirSync(path.dirname(rutaConfig()), { recursive: true });
  fs.writeFileSync(rutaConfig(), JSON.stringify({ servidor: url }, null, 2), "utf8");
}

// ---------------------------------------------------------------------
// Conexión
// ---------------------------------------------------------------------
const esperar = (ms) => new Promise((resolver) => setTimeout(resolver, ms));

/** Espera a que /healthz responda. Devuelve "ok", "no-ordersync", "cancelado" o "sin-respuesta". */
async function esperarServidor(url, intento) {
  const limite = Date.now() + ESPERA_MAX_MS;
  while (Date.now() < limite) {
    if (intento !== intentoActual) return "cancelado";
    try {
      const respuesta = await net.fetch(`${url}/healthz`, {
        cache: "no-store",
        signal: AbortSignal.timeout(TIMEOUT_PETICION_MS),
      });
      if (respuesta.ok) {
        const datos = await respuesta.json().catch(() => null);
        return datos?.servicio === "OrderSync" ? "ok" : "no-ordersync";
      }
      // 4xx: esa dirección responde pero no es OrderSync (p. ej. un servicio de Render que no existe).
      // 5xx: el servidor está despertando o reiniciándose, así que se sigue esperando.
      if (respuesta.status >= 400 && respuesta.status < 500) return "no-ordersync";
    } catch {
      // Sin red, DNS o el servidor aún despertando: se reintenta
    }
    await esperar(PAUSA_REINTENTO_MS);
  }
  return "sin-respuesta";
}

function mostrarPaginaLocal(estado, datos = {}) {
  if (!ventana) return;
  ventana.loadFile(PAGINA_LOCAL, { query: { estado, ...datos } });
}

async function conectar() {
  const intento = ++intentoActual;
  const url = servidorActual();
  if (!url) {
    mostrarPaginaLocal("configurar");
    return;
  }
  mostrarPaginaLocal("conectando", { url });
  const resultado = await esperarServidor(url, intento);
  if (resultado === "cancelado" || intento !== intentoActual) return;
  if (resultado === "ok") {
    ventana.loadURL(`${url}/`);
  } else {
    mostrarPaginaLocal("error", { url, motivo: resultado });
  }
}

// ---------------------------------------------------------------------
// Navegación: dentro de la ventana solo el servidor de OrderSync y las páginas locales
// ---------------------------------------------------------------------
function esDelServidor(destino) {
  const servidor = servidorActual();
  try {
    return Boolean(servidor) && new URL(destino).origin === servidor;
  } catch {
    return false;
  }
}

function abrirFuera(destino) {
  try {
    if (PROTOCOLOS_EXTERNOS.has(new URL(destino).protocol)) void shell.openExternal(destino);
  } catch {
    // URL inválida: se ignora
  }
}

function configurarContenido(contents) {
  contents.on("will-navigate", (evento, destino) => {
    if (esDelServidor(destino) || esPaginaLocal(destino)) return;
    evento.preventDefault();
    abrirFuera(destino);
  });

  // target="_blank" y window.open: WhatsApp, Instagram… van al navegador; páginas propias, a esta ventana
  contents.setWindowOpenHandler(({ url }) => {
    if (esDelServidor(url)) ventana?.loadURL(url);
    else abrirFuera(url);
    return { action: "deny" };
  });

  // Si el servidor se cae durante el uso, se vuelve a la pantalla de conexión
  contents.on("did-fail-load", (_evento, codigo, _descripcion, urlFallida, esPrincipal) => {
    if (!esPrincipal || codigo === -3 /* ERR_ABORTED: navegación interrumpida */) return;
    if (esDelServidor(urlFallida)) mostrarPaginaLocal("error", { url: servidorActual(), motivo: "sin-respuesta" });
  });
}

// ---------------------------------------------------------------------
// Comunicación con la página local (inicio.html), solo desde archivos locales
// ---------------------------------------------------------------------
function esPaginaLocal(destino) {
  return String(destino || "").split(/[?#]/)[0] === URL_PAGINA_LOCAL;
}

function desdePaginaLocal(evento) {
  return esPaginaLocal(evento.senderFrame?.url);
}

ipcMain.handle("servidor:obtener", (evento) => (desdePaginaLocal(evento) ? servidorActual() : ""));

ipcMain.handle("servidor:guardar", (evento, valor) => {
  if (!desdePaginaLocal(evento)) return { ok: false, error: "No permitido" };
  const url = normalizarServidor(valor);
  if (!url) return { ok: false, error: "Escribe una dirección válida que empiece por https:// (o http:// para pruebas)." };
  guardarServidor(url);
  void conectar();
  return { ok: true, url };
});

ipcMain.handle("servidor:reintentar", (evento) => {
  if (desdePaginaLocal(evento)) void conectar();
});

ipcMain.handle("servidor:cancelar", (evento) => {
  // "Cancelar" en la pantalla de configuración: vuelve al servidor guardado, si hay uno
  if (desdePaginaLocal(evento) && servidorActual()) void conectar();
});

// ---------------------------------------------------------------------
// Ventana y menú
// ---------------------------------------------------------------------
function historial() {
  const contents = ventana?.webContents;
  return contents?.navigationHistory || contents;
}

function crearMenu() {
  const plantilla = [
    {
      label: "OrderSync",
      submenu: [
        { label: "Inicio", accelerator: "Alt+Home", click: () => void conectar() },
        { label: "Recargar", accelerator: "F5", click: () => ventana?.webContents.reload() },
        { type: "separator" },
        {
          label: "Cambiar servidor…",
          click: () => {
            intentoActual++; // cancela una conexión en curso
            mostrarPaginaLocal("configurar", { url: servidorActual() });
          },
        },
        { type: "separator" },
        { label: "Salir", role: "quit" },
      ],
    },
    {
      label: "Navegar",
      submenu: [
        { label: "Atrás", accelerator: "Alt+Left", click: () => historial()?.canGoBack() && historial().goBack() },
        { label: "Adelante", accelerator: "Alt+Right", click: () => historial()?.canGoForward() && historial().goForward() },
      ],
    },
    {
      label: "Ver",
      submenu: [
        { label: "Acercar", role: "zoomIn", accelerator: "CommandOrControl+Plus" },
        { label: "Alejar", role: "zoomOut" },
        { label: "Tamaño normal", role: "resetZoom" },
        { type: "separator" },
        { label: "Pantalla completa", role: "togglefullscreen" },
        { label: "Herramientas de desarrollo", role: "toggleDevTools" },
      ],
    },
    {
      label: "Ayuda",
      submenu: [
        {
          label: "Acerca de OrderSync",
          click: () =>
            void dialog.showMessageBox(ventana, {
              type: "info",
              title: "Acerca de OrderSync",
              message: `OrderSync para Windows ${app.getVersion()}`,
              detail: `Servidor: ${servidorActual() || "(sin configurar)"}\n\nUsa la misma base de datos que la versión web y la app Android.`,
            }),
        },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(plantilla));
}

function crearVentana() {
  ventana = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    title: "OrderSync",
    backgroundColor: "#181a19",
    show: false,
    // En el .exe el ícono viene del ejecutable; al probar con "npm start" se usa el logo del proyecto
    ...(app.isPackaged ? {} : { icon: path.join(__dirname, "..", "assets", "logo.png") }),
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  ventana.once("ready-to-show", () => ventana.show());
  ventana.on("closed", () => {
    ventana = null;
  });
  void conectar();
}

// ---------------------------------------------------------------------
// Arranque
// ---------------------------------------------------------------------
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (!ventana) return;
    if (ventana.isMinimized()) ventana.restore();
    ventana.focus();
  });

  app.on("web-contents-created", (_evento, contents) => configurarContenido(contents));

  app.whenReady().then(() => {
    // OrderSync no usa cámara, micrófono, ubicación ni notificaciones
    session.defaultSession.setPermissionRequestHandler((_contents, _permiso, responder) => responder(false));
    crearMenu();
    crearVentana();
  });

  app.on("window-all-closed", () => app.quit());
}
