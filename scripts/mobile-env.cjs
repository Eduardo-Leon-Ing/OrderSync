// Variables de entorno de la compilación móvil (las usan capacitor.config.js y scripts/build-mobile.mjs).
//
//   ORDERSYNC_API_URL     URL del backend FastAPI que usará el APK (la misma de la versión web).
//                         Vacía = el APK pide la URL en la pantalla de login.
//   ORDERSYNC_ALLOW_HTTP  "true" para un APK de PRUEBAS que pueda hablar con un backend http://
//                         en la red local (ej. http://192.168.1.50:8000). Se activa solo si la URL empieza por http://.
const VERDADERO = /^(1|true|si|sí|yes)$/i;

function leerEntornoMovil(env = process.env) {
  let apiUrl = String(env.ORDERSYNC_API_URL || "").trim();
  while (apiUrl.endsWith("/")) apiUrl = apiUrl.slice(0, -1);
  const permiteHttp = VERDADERO.test(String(env.ORDERSYNC_ALLOW_HTTP || "").trim()) || /^http:\/\//i.test(apiUrl);
  return { apiUrl, permiteHttp };
}

module.exports = { leerEntornoMovil };
