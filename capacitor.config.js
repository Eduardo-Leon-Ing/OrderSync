// Configuración de Capacitor para la app Android de OrderSync.
// Por defecto el APK solo se conecta a servidores https:// (producción, p. ej. Render).
// Un APK de pruebas contra un backend http:// en la red local se compila con ORDERSYNC_ALLOW_HTTP=true
// (ver scripts/mobile-env.cjs y MOBILE_APK.md).
const { leerEntornoMovil } = require("./scripts/mobile-env.cjs");

const { permiteHttp } = leerEntornoMovil();

/** @type {import('@capacitor/cli').CapacitorConfig} */
const config = {
  appId: "com.ordersync.app",
  appName: "OrderSync",
  webDir: "www",
  server: {
    androidScheme: "https",
    // http:// solo en APKs de pruebas: Android bloquea el tráfico sin cifrar si no se permite aquí
    ...(permiteHttp ? { cleartext: true } : {}),
  },
  android: {
    // La app se sirve desde https://localhost; para llamar a un backend http:// hace falta permitir contenido mixto
    allowMixedContent: permiteHttp,
  },
};

module.exports = config;
