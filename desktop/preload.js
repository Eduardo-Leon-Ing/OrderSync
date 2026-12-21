// Puente mínimo entre la pantalla local de conexión (paginas/inicio.html) y main.js.
// main.js solo atiende estas llamadas cuando vienen de esa página local, nunca del sitio web.
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("ordersyncEscritorio", {
  obtenerServidor: () => ipcRenderer.invoke("servidor:obtener"),
  guardarServidor: (url) => ipcRenderer.invoke("servidor:guardar", String(url || "")),
  reintentar: () => ipcRenderer.invoke("servidor:reintentar"),
  cancelar: () => ipcRenderer.invoke("servidor:cancelar"),
});
