// URL base del backend FastAPI para la app móvil (Capacitor).
// En despliegue web normal déjala vacía ("") para usar el mismo origen.
// En compilaciones móviles, scripts/build-mobile.mjs puede inyectar ORDERSYNC_API_URL.
window.ORDERSYNC_API_URL = window.ORDERSYNC_API_URL || "";
