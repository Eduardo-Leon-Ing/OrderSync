/* =====================================================================
   app.js — se carga en el <head> de TODAS las páginas, antes que los demás scripts.

   Hace en el navegador lo que en otros proyectos hace un "layout":
   - Dibuja el header (con menú hamburguesa) y el footer de cada página.
   - Mantiene la sesión sincronizada con el servidor (php/usuarios_api.php?action=sesion).
   - Agrega a todas las llamadas fetch() el encabezado que exige el servidor (protección CSRF).
   - Aplica la Apariencia del sitio (logo, nombre, WhatsApp, footer) que define el super admin.
   - Limita todos los calendarios a 2026–2070.

   En cada página:
     <header class="header" data-cabecera="cliente"></header>                → header público
     <header class="header" data-cabecera="admin" data-activa="ventas"
             data-roles="admin,empleado"></header>                           → header del panel
     <footer id="pieSitio"></footer>  (o data-variante="compacto" en el panel)
   ===================================================================== */

(function () {'use strict';

const RUTA_LOGIN  = 'Iniciar sesion.html';
const RUTA_INICIO = 'indexcliente.html';

const esCapacitor = Boolean(window.Capacitor?.isNativePlatform?.() || location.protocol === 'capacitor:');

function obtenerApiBase() {
    let raw = '';
    try {
        raw = String(window.ORDERSYNC_API_URL || localStorage.getItem('ordersync_api_url') || '').trim();
    } catch (_) {
        raw = String(window.ORDERSYNC_API_URL || '').trim();
    }
    return raw.replace(/\/+$/, '');
}

function esRutaServidorDinamica(ruta) {
    return /^(?:\/)?imagenes\/(?:productos|perfiles|sitio)\//i.test(String(ruta || '').trim());
}

function resolverUrlServidor(ruta) {
    const val = String(ruta || '').trim();
    if (!val) return val;
    if (/^(?:https?:|data:|blob:)/i.test(val)) return val;
    const base = obtenerApiBase();
    if (base && esRutaServidorDinamica(val)) {
        return `${base}/${val.replace(/^\/+/, '')}`;
    }
    return val;
}
window.obtenerApiBase = obtenerApiBase;
window.resolverUrlServidor = resolverUrlServidor;
window.esAppMovil = () => esCapacitor;
// true solo en APKs compilados para pruebas con un servidor http:// en la red local (ver MOBILE_APK.md)
window.APP_PERMITE_HTTP = Boolean(window.ORDERSYNC_PERMITE_HTTP);

// APK sin servidor configurado: se abre directamente el login, donde se escribe la URL del servidor
const paginaActual = decodeURIComponent(location.pathname.split('/').pop() || '');
if (esCapacitor && !obtenerApiBase() && paginaActual !== RUTA_LOGIN) {
    location.replace(RUTA_LOGIN);
    return;
}

// ---------------------------------------------------------------------
// Exportar un archivo de texto (CSV, reportes):
//   web → descarga normal; APK → se guarda y se abre el menú "Compartir" de Android
// ---------------------------------------------------------------------
async function guardarArchivoTexto(nombre, contenido, tipo = 'text/plain;charset=utf-8') {
    const plugins = window.Capacitor?.Plugins;
    if (esCapacitor && plugins?.Filesystem && plugins?.Share) {
        const escrito = await plugins.Filesystem.writeFile({ path: nombre, data: contenido, directory: 'CACHE', encoding: 'utf8' });
        try {
            await plugins.Share.share({ title: nombre, files: [escrito.uri], dialogTitle: `Guardar o enviar ${nombre}` });
        } catch (e) {
            if (/cancel/i.test(String(e?.message || e))) return 'cancelado';
            throw e;
        }
        return 'compartido';
    }
    const url = URL.createObjectURL(new Blob([contenido], { type: tipo }));
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = nombre;
    document.body.appendChild(enlace);
    enlace.click();
    enlace.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return 'descargado';
}
window.guardarArchivoTexto = guardarArchivoTexto;

// ---------------------------------------------------------------------
// Botón "Atrás" de Android: primero cierra un diálogo, el menú o el carrito abiertos;
// si no hay nada abierto vuelve a la página anterior, y en la primera pantalla cierra la app.
// ---------------------------------------------------------------------
const visible = el => Boolean(el) && getComputedStyle(el).display !== 'none';
function cerrarCapaAbierta() {
    if (document.querySelector('.ui-dialogo') || document.body.classList.contains('menu-abierto')) {
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        return true;
    }
    // Modales de usuarios.html (clase .modal-overlay.activo)
    const overlay = document.querySelector('.modal-overlay.activo');
    if (overlay && typeof window.cerrarModal === 'function') {
        window.cerrarModal(overlay.id);
        return true;
    }
    // Modales que se muestran con style.display: [id, función que los cierra]
    const modales = [
        ['carritoModal', 'cerrarCarrito'],
        ['modalWSP', 'cerrarModalWSP'],
        ['modalProductoInfo', 'cerrarModalInfo'],
        ['mEditarPedido', 'cerrarModalEditar'],
    ];
    for (const [id, cerrar] of modales) {
        const el = document.getElementById(id);
        if (visible(el)) {
            if (typeof window[cerrar] === 'function') window[cerrar]();
            else el.style.display = 'none';
            return true;
        }
    }
    return false;
}
if (esCapacitor && window.Capacitor?.Plugins?.App?.addListener) {
    window.Capacitor.Plugins.App.addListener('backButton', ({ canGoBack }) => {
        if (cerrarCapaAbierta()) return;
        if (canGoBack) history.back();
        else window.Capacitor.Plugins.App.exitApp();
    });
}

const CATEGORIAS_MENU = [
    ['hamburguesas', 'Hamburguesas', 'hamburguesas.html'],
    ['perros', 'Perros', 'perros.html'],
    ['salchipapas', 'Salchipapas', 'salchipapas.html'],
    ['arepas', 'Arepas', 'arepas.html'],
    ['clubhouse', 'Clubhouse', 'clubhouse.html'],
    ['shawarma', 'Shawarma', 'Shawarma.html'],
    ['bebidas', 'Bebidas', 'bebidas.html'],
];

// Valores por defecto de la apariencia (mientras llega la respuesta del servidor)
window.SITIO = {
    logo: 'imagenes/ordersync-logo.jpg', favicon: null,
    logo_texto: 'Order', logo_texto_destacado: 'Sync',
    whatsapp: '573000000000', banner_subtitulo: 'Gestión gastronómica, pedidos y domicilios — OrderSync',
    contacto_telefonos: 'Teléfono principal / Teléfono secundario', contacto_direccion: 'Dirección del establecimiento',
    contacto_email: 'contacto@ordersync.com', horario_semana: 'Lun - Vie: Horario de atención',
    horario_finde: 'Sáb - Dom: Horario de atención', metodos_pago: 'Efectivo • Transferencia • Tarjeta',
    instagram_url: null, footer_texto: 'Todos los derechos reservados',
    fechaMin: '2026-01-01', fechaMax: '2070-12-31',
};

function escHtml(s) {
    return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
const nombreSitio = () => `${window.SITIO.logo_texto} ${window.SITIO.logo_texto_destacado}`.trim();

// ---------------------------------------------------------------------
// fetch(): encabezado anti-CSRF + cookie de sesión; si la sesión venció, al login
// ---------------------------------------------------------------------
// Aviso flotante del estado del servidor: "conectando…" si tarda (p. ej. Render gratuito despertando),
// "sin conexión" si la petición falla o el teléfono pierde internet.
const avisoServidor = (function () {
    let pendientes = 0, temporizador = null, ocultarTras = null, el = null;
    function caja() {
        if (!el) {
            el = document.createElement('div');
            el.id = 'avisoServidor';
            el.setAttribute('role', 'status');
            el.style.cssText = 'position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:99999;'
                + 'max-width:92vw;padding:10px 16px;border-radius:10px;font:500 14px/1.35 system-ui,sans-serif;'
                + 'color:#fff;text-align:center;box-shadow:0 4px 16px rgba(0,0,0,.35);display:none';
            (document.body || document.documentElement).appendChild(el);
        }
        return el;
    }
    function mostrar(texto, color, ms) {
        const c = caja();
        c.textContent = texto;
        c.style.background = color;
        c.style.display = 'block';
        clearTimeout(ocultarTras);
        if (ms) ocultarTras = setTimeout(ocultar, ms);
    }
    function ocultar() { if (el) el.style.display = 'none'; }
    return {
        inicio() {
            pendientes++;
            if (!temporizador) {
                temporizador = setTimeout(() => {
                    if (pendientes > 0) mostrar('⏳ Conectando con el servidor… (si estaba inactivo puede tardar hasta un minuto)', '#9a5b00');
                }, 3000);
            }
        },
        fin() {
            pendientes = Math.max(0, pendientes - 1);
            if (pendientes === 0) {
                clearTimeout(temporizador);
                temporizador = null;
                ocultar();
            }
        },
        error() {
            mostrar(navigator.onLine === false
                ? '📴 Sin conexión a internet'
                : '⚠️ No se pudo conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.', '#c62828', 7000);
        },
        sinInternet() { mostrar('📴 Sin conexión a internet', '#c62828'); },
        ocultar,
    };
})();
window.addEventListener('offline', () => avisoServidor.sinInternet());
window.addEventListener('online', () => avisoServidor.ocultar());

(function prepararFetch() {
    const fetchOriginal = window.fetch.bind(window);
    window.fetch = function (url, opciones = {}) {
        const base = obtenerApiBase();
        let destino = String(url || '');
        const esApi = /^\/?php\//i.test(destino);
        if (base && esApi) {
            destino = `${base}/${destino.replace(/^\/+/, '')}`;
        }

        const headers = new Headers(opciones.headers || {});
        headers.set('X-Requested-With', 'XMLHttpRequest');
        if (!headers.has('Accept')) headers.set('Accept', 'application/json');
        try {
            const token = localStorage.getItem('authToken');
            if (token && !headers.has('Authorization')) {
                headers.set('Authorization', `Bearer ${token}`);
            }
        } catch (_) {}

        const credenciales = base ? 'omit' : 'same-origin';
        if (esApi) avisoServidor.inicio();
        return fetchOriginal(destino, { credentials: credenciales, ...opciones, headers }).then(res => {
            if (esApi) avisoServidor.fin();
            if (res.status === 401 && localStorage.getItem('usuarioActual') && !destino.includes('action=login')) {
                limpiarSesionLocal();
                window.location.replace(RUTA_LOGIN);
            }
            return res;
        }, err => {
            if (esApi) {
                avisoServidor.fin();
                if (err?.name !== 'AbortError') avisoServidor.error();
            }
            throw err;
        });
    };
})();

// ---------------------------------------------------------------------
// Sesión: el servidor manda; localStorage solo sirve para mostrar nombre y rol rápido
// ---------------------------------------------------------------------
function limpiarSesionLocal() {
    try { ['usuarioActual', 'userType', 'usuarioId', 'usuarioNombre', 'loginTime', 'authToken', 'esSuperAdmin'].forEach(k => localStorage.removeItem(k)); } catch (_) {}
}

function sesionLocal() {
    try {
        const usuario = localStorage.getItem('usuarioActual');
        return usuario ? {
            usuario, tipo: localStorage.getItem('userType'), id: parseInt(localStorage.getItem('usuarioId')) || null,
            nombre: localStorage.getItem('usuarioNombre'), superadmin: localStorage.getItem('esSuperAdmin') === '1',
        } : null;
    } catch (_) { return null; }
}

window.SESION = sesionLocal();

window.SESION_LISTA = fetch('php/usuarios_api.php?action=sesion')
    .then(r => r.json())
    .then(d => {
        const s = d.sesion || null;
        try {
            if (s) {
                localStorage.setItem('usuarioActual', s.usuario);
                localStorage.setItem('userType', s.tipo);
                localStorage.setItem('usuarioId', s.id);
                localStorage.setItem('usuarioNombre', s.nombre || s.usuario);
                localStorage.setItem('esSuperAdmin', s.superadmin ? '1' : '0');
            } else {
                limpiarSesionLocal();
                localStorage.removeItem('esSuperAdmin');
            }
        } catch (_) {}
        window.SESION = s;
        return s;
    })
    .catch(() => window.SESION);

const esPersonal = s => s && ['admin', 'empleado'].includes(s.tipo);
const esAdmin    = s => s && s.tipo === 'admin';

async function cerrarSesion() {
    try { await fetch('php/usuarios_api.php?action=logout', { method: 'POST' }); } catch (_) {}
    limpiarSesionLocal();
    try { localStorage.removeItem('esSuperAdmin'); } catch (_) {}
    window.location.replace(RUTA_LOGIN);
}

// ---------------------------------------------------------------------
// Header público
// ---------------------------------------------------------------------
function htmlLogo() {
    const s = window.SITIO;
    return `<a href="${RUTA_INICIO}" class="logo" aria-label="Ir al inicio">
        <img src="${escHtml(resolverUrlServidor(s.logo))}" alt="${escHtml(nombreSitio())}">
        <span class="logo-text">${escHtml(s.logo_texto)} <strong>${escHtml(s.logo_texto_destacado)}</strong></span>
    </a>`;
}

const botonMenu = `<button type="button" class="menu-toggle" aria-controls="menuPrincipal" aria-expanded="false" aria-label="Abrir menú">
    <span></span><span></span><span></span></button>`;

function enlacesPanel(s) {
    const enlaces = [['domicilios.html', '🛵 Domicilios']];
    if (esPersonal(s)) enlaces.push(['ventas.html', 'Ventas'], ['inventario.html', 'Inventario']);
    if (esAdmin(s)) enlaces.push(['recetas.html', 'Recetas'], ['gestion-bebidas.html', 'Bebidas'], ['cartera.html', 'Cartera'], ['usuarios.html', 'Usuarios']);
    if (s && s.superadmin) enlaces.push(['apariencia.html', '🎨 Apariencia']);
    return enlaces;
}

function htmlCabeceraCliente(s) {
    const pagina = location.pathname.split('/').pop();
    const wa = `https://wa.me/${escHtml(window.SITIO.whatsapp)}`;
    const perfil = s ? `
        <div id="userProfile" class="user-profile" tabindex="0">
          <span id="profileName">${esAdmin(s) ? '👑' : '👤'} ${escHtml(s.usuario)} <span class="flecha">▾</span></span>
          <div class="profile-dropdown">
            <a href="perfilcliente.html">👤 Mi Perfil</a>
            ${enlacesPanel(s).map(([h, t]) => `<a href="${h}">${t}</a>`).join('')}
            <a href="javascript:void(0)" onclick="cerrarSesion()">Cerrar Sesión</a>
          </div>
        </div>` : `<a href="${RUTA_LOGIN}" id="loginLink">Inicia Sesion</a>`;

    return `${htmlLogo()}
      <nav class="nav menu-movil" id="menuPrincipal" aria-label="Navegación principal">
        <ul>
          <li><a href="${RUTA_INICIO}" class="${pagina === RUTA_INICIO ? 'active' : ''}">Inicio</a></li>
          <li class="has-dropdown">
            <a href="javascript:void(0)" aria-haspopup="true" aria-expanded="false">Nuestro Menú <span class="flecha">▾</span></a>
            <ul class="dropdown">${CATEGORIAS_MENU.map(([, t, h]) => `<li><a href="${h}">${t}</a></li>`).join('')}</ul>
          </li>
          <li><a href="marcacliente.html" class="${pagina === 'marcacliente.html' ? 'active' : ''}">Nuestra Marca</a></li>
          <li><a href="#contacto">Contacto</a></li>
          <li id="authSection">${perfil}</li>
          <li class="solo-movil"><a class="menu-pedir" href="${wa}" target="_blank" rel="noopener">🛵 Pedir domicilio</a></li>
        </ul>
      </nav>
      <div class="header-acciones">
        <a class="btn order-btn btn-pedir-header" href="${wa}" target="_blank" rel="noopener">PEDIR DOMICILIO</a>
        <button type="button" class="carrito-icon" onclick="typeof mostrarCarrito === 'function' ? mostrarCarrito() : (location.href='${RUTA_INICIO}')" aria-label="Ver carrito">
          🛒 <span id="carritoBadge" class="carrito-badge" style="display: none;">0</span>
        </button>
        ${botonMenu}
      </div>`;
}

// ---------------------------------------------------------------------
// Header del panel de administración
// ---------------------------------------------------------------------
function htmlCabeceraAdmin(s, activa) {
    const enlaces = esPersonal(s)
        ? [['domicilios.html', '🛵 Domicilios', 'domicilios'], ['inventario.html', '📦 Inventario', 'inventario'], ['ventas.html', '💰 Ventas', 'ventas']]
        : [['domicilios.html', '🛵 Mis pedidos', 'domicilios'], ['perfilcliente.html', '👤 Mi Perfil', 'mi-perfil']];
    if (esAdmin(s)) {
        enlaces.push(['recetas.html', '🍔 Recetas', 'recetas'], ['gestion-bebidas.html', '🥤 Bebidas', 'gestion-bebidas'],
            ['cartera.html', '📒 Cartera', 'cartera'], ['usuarios.html', '👥 Usuarios', 'usuarios']);
    }
    if (s && s.superadmin) enlaces.push(['apariencia.html', '🎨 Apariencia', 'apariencia']);
    if (esPersonal(s)) enlaces.push(['perfil.html', '👤 Mi Perfil', 'perfil']);

    const nav = `<nav class="nav-admin menu-movil" id="menuPrincipal" aria-label="Menú del panel">
        <a href="${RUTA_INICIO}">🏠 Inicio</a>
        ${enlaces.map(([h, t, k]) => `<a href="${h}" class="${k === activa ? 'active' : ''}" ${k === activa ? 'aria-current="page"' : ''}>${t}</a>`).join('')}
        <a href="javascript:void(0)" onclick="cerrarSesion()" class="nav-salir">🚪 Cerrar Sesión</a>
      </nav>`;

    const cabecera = `${htmlLogo()}
      <div class="header-acciones">
        <span class="header-usuario">${s ? (esAdmin(s) ? '👑 ' : '👤 ') + escHtml(s.usuario) : ''}</span>
        ${botonMenu}
      </div>`;
    return [cabecera, nav];
}

function pintarCabecera() {
    const header = document.querySelector('header[data-cabecera]');
    if (!header) return;
    const s = window.SESION;

    if (header.dataset.cabecera === 'admin') {
        const [cabecera, nav] = htmlCabeceraAdmin(s, header.dataset.activa || '');
        header.innerHTML = cabecera;
        document.getElementById('menuPrincipal')?.remove();
        header.insertAdjacentHTML('afterend', nav);
    } else {
        header.innerHTML = htmlCabeceraCliente(s);
    }
    iniciarMenuMovil();
    if (typeof actualizarBadge === 'function') actualizarBadge(); // contador del carrito
}

/** Páginas con data-roles: sin sesión → login; sin permiso → inicio (el servidor igual bloquea los datos). */
function protegerPagina(s) {
    const header = document.querySelector('header[data-cabecera]');
    const roles = header?.dataset.roles;
    if (roles === undefined) return;
    if (!s) { window.location.replace(RUTA_LOGIN); return; }
    const permitidos = roles.split(',').map(r => r.trim()).filter(Boolean);
    const ok = permitidos.length === 0 || s.superadmin || permitidos.includes(s.tipo);
    if (!ok) window.location.replace(RUTA_INICIO);
}

// ---------------------------------------------------------------------
// Footer
// ---------------------------------------------------------------------
function pintarFooter() {
    const pie = document.getElementById('pieSitio');
    if (!pie) return;
    const s = window.SITIO;
    const anio = new Date().getFullYear();

    if (pie.dataset.variante === 'compacto') {
        pie.className = 'footer footer-compacto';
        pie.innerHTML = `<div class="container">© ${anio} ${escHtml(nombreSitio())} — ${escHtml(s.footer_texto)}</div>`;
        return;
    }

    const wa = `https://wa.me/${escHtml(s.whatsapp)}`;
    const telefonos = String(s.contacto_telefonos || '').split(/\s*[/,]\s*/).filter(Boolean)
        .map(t => `<a href="tel:${escHtml(t.replace(/[^0-9+]/g, ''))}">${escHtml(t)}</a>`).join('<br>');
    const icono = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
    const ICONO_WA = 'M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2c-1.5 0-3-.4-4.3-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a.9.9 0 0 0-.7.3 2.8 2.8 0 0 0-.9 2.1 4.9 4.9 0 0 0 1 2.6 11.2 11.2 0 0 0 4.3 3.8c1.6.7 2.2.7 3 .6a2.6 2.6 0 0 0 1.7-1.2 2.1 2.1 0 0 0 .1-1.2c0-.1-.2-.2-.4-.3Z';
    const ICONO_IG = 'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10Zm0 8.2a3.2 3.2 0 1 1 0-6.4 3.2 3.2 0 0 1 0 6.4ZM17.3 5.5a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4ZM21.9 7.1a5.8 5.8 0 0 0-1.6-4.1 5.8 5.8 0 0 0-4.1-1.6C14.6 1.3 9.4 1.3 7.8 1.4a5.8 5.8 0 0 0-4.1 1.6 5.8 5.8 0 0 0-1.6 4.1c-.1 1.6-.1 6.8 0 8.4a5.8 5.8 0 0 0 1.6 4.1 5.8 5.8 0 0 0 4.1 1.6c1.6.1 6.8.1 8.4 0a5.8 5.8 0 0 0 4.1-1.6 5.8 5.8 0 0 0 1.6-4.1c.1-1.6.1-6.8 0-8.4Zm-2.1 10.2a3.3 3.3 0 0 1-1.9 1.9c-1.3.5-4.4.4-5.9.4s-4.6.1-5.9-.4a3.3 3.3 0 0 1-1.9-1.9c-.5-1.3-.4-4.4-.4-5.9s-.1-4.6.4-5.9a3.3 3.3 0 0 1 1.9-1.9c1.3-.5 4.4-.4 5.9-.4s4.6-.1 5.9.4a3.3 3.3 0 0 1 1.9 1.9c.5 1.3.4 4.4.4 5.9s.1 4.6-.4 5.9Z';
    const ICONO_MAIL = 'M20 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2Zm0 4.2-8 5-8-5V6l8 5 8-5Z';

    pie.className = 'footer footer-pro';
    pie.id = 'pieSitio';
    pie.innerHTML = `
      <div class="container footer-grid" id="contacto">
        <div class="footer-col footer-marca">
          <a href="${RUTA_INICIO}" class="footer-logo">
            <img src="${escHtml(resolverUrlServidor(s.logo))}" alt="${escHtml(nombreSitio())}">
            <span>${escHtml(s.logo_texto)} <strong>${escHtml(s.logo_texto_destacado)}</strong></span>
          </a>
          <p class="footer-lema">${escHtml(s.banner_subtitulo)}</p>
          <div class="footer-redes">
            <a href="${wa}" target="_blank" rel="noopener" aria-label="WhatsApp" title="WhatsApp">${icono(ICONO_WA)}</a>
            ${s.instagram_url ? `<a href="${escHtml(s.instagram_url)}" target="_blank" rel="noopener" aria-label="Instagram" title="Instagram">${icono(ICONO_IG)}</a>` : ''}
            ${s.contacto_email ? `<a href="mailto:${escHtml(s.contacto_email)}" aria-label="Correo" title="Correo">${icono(ICONO_MAIL)}</a>` : ''}
          </div>
        </div>
        <nav class="footer-col" aria-label="Menú del pie de página">
          <h4>Nuestro menú</h4>
          <ul class="footer-enlaces">${CATEGORIAS_MENU.map(([, t, h]) => `<li><a href="${h}">${t}</a></li>`).join('')}</ul>
        </nav>
        <div class="footer-col">
          <h4>Contacto</h4>
          <ul class="footer-datos">
            ${telefonos ? `<li><span class="footer-icono">📞</span><span>${telefonos}</span></li>` : ''}
            ${s.contacto_direccion ? `<li><span class="footer-icono">📍</span><span>${escHtml(s.contacto_direccion)}</span></li>` : ''}
            ${s.contacto_email ? `<li><span class="footer-icono">✉️</span><a href="mailto:${escHtml(s.contacto_email)}">${escHtml(s.contacto_email)}</a></li>` : ''}
          </ul>
        </div>
        <div class="footer-col">
          <h4>Horario</h4>
          <ul class="footer-datos">
            ${[s.horario_semana, s.horario_finde].filter(Boolean).map(h => `<li><span class="footer-icono">🕒</span><span>${escHtml(h)}</span></li>`).join('')}
          </ul>
          ${s.metodos_pago ? `<h4 class="footer-sub">Medios de pago</h4><p class="footer-pagos">${escHtml(s.metodos_pago)}</p>` : ''}
          <a class="footer-cta" href="${wa}" target="_blank" rel="noopener">Pide a domicilio</a>
        </div>
      </div>
      <div class="footer-base">
        <div class="container footer-base-fila">
          <span>© ${anio} ${escHtml(nombreSitio())}. ${escHtml(s.footer_texto)}.</span>
          <span class="footer-base-enlaces">
            <a href="marcacliente.html">Nuestra marca</a>
            <a href="#contacto">Contáctanos</a>
            ${window.SESION ? '' : `<a href="${RUTA_LOGIN}">Iniciar sesión</a>`}
          </span>
        </div>
      </div>`;
}

// ---------------------------------------------------------------------
// Apariencia: elementos marcados con data-sitio / data-sitio-img / data-sitio-wa
// ---------------------------------------------------------------------
function aplicarApariencia() {
    const s = window.SITIO;
    document.querySelectorAll('[data-sitio]').forEach(el => { el.textContent = s[el.dataset.sitio] ?? ''; });
    document.querySelectorAll('[data-sitio-img]').forEach(el => { if (s[el.dataset.sitioImg]) el.src = resolverUrlServidor(s[el.dataset.sitioImg]); });
    document.querySelectorAll('[data-sitio-wa]').forEach(el => { el.href = `https://wa.me/${s.whatsapp}`; });
    // Imagen de fondo del banner (con la misma capa oscura del CSS original)
    document.querySelectorAll('[data-sitio-fondo]').forEach(el => {
        const url = String(resolverUrlServidor(s[el.dataset.sitioFondo]) || '').replace(/'/g, '%27');
        if (url) el.style.background = `linear-gradient(rgba(0,0,0,0.45), rgba(0,0,0,0.45)), url('${url}') no-repeat center/cover`;
    });
    // Texto con párrafos (separados por una línea en blanco): se escapa, nunca se inserta HTML
    document.querySelectorAll('[data-sitio-parrafos]').forEach(el => {
        el.innerHTML = String(s[el.dataset.sitioParrafos] || '').split(/\n\s*\n/).map(p => p.trim()).filter(Boolean)
            .map(p => `<p>${escHtml(p).replace(/\n/g, '<br>')}</p>`).join('');
    });
    // Video de YouTube (solo se aceptan enlaces de YouTube; el servidor da la dirección "embed")
    document.querySelectorAll('[data-sitio-video]').forEach(el => {
        el.hidden = !s.marca_video_embed;
        const iframe = el.querySelector('iframe');
        if (iframe && s.marca_video_embed && iframe.src !== s.marca_video_embed) iframe.src = s.marca_video_embed;
    });

    let icono = document.querySelector('link[rel="icon"]');
    if (!icono) { icono = document.createElement('link'); icono.rel = 'icon'; document.head.appendChild(icono); }
    icono.href = resolverUrlServidor(s.favicon || s.logo);

    document.dispatchEvent(new CustomEvent('apariencia-lista', { detail: s }));
}

window.APARIENCIA_LISTA = fetch('php/apariencia_api.php')
    .then(r => r.json())
    .then(d => {
        if (d.success) Object.assign(window.SITIO, d.valores);
        window.SITIO.nombre = nombreSitio(); // lo usa el mensaje de WhatsApp de domicilios
        return window.SITIO;
    })
    .catch(() => window.SITIO);

// ---------------------------------------------------------------------
// Menú hamburguesa (< 1200px; debe coincidir con el bloque "MENÚ HAMBURGUESA" de styles.css)
// ---------------------------------------------------------------------
const MOVIL = window.matchMedia('(max-width: 1199px)');
let cerrarMenuActual = null;

function iniciarMenuMovil() {
    const boton = document.querySelector('.menu-toggle');
    const menu  = boton && document.getElementById(boton.getAttribute('aria-controls'));
    if (!menu) return;
    const header = document.querySelector('.header');

    const fijar = abierto => {
        if (abierto && header) menu.style.top = Math.max(0, header.getBoundingClientRect().bottom) + 'px';
        menu.classList.toggle('abierto', abierto);
        boton.classList.toggle('abierto', abierto);
        boton.setAttribute('aria-expanded', String(abierto));
        boton.setAttribute('aria-label', abierto ? 'Cerrar menú' : 'Abrir menú');
        document.body.classList.toggle('menu-abierto', abierto);
        if (!abierto) menu.querySelectorAll('.abierto').forEach(el => el.classList.remove('abierto'));
    };
    cerrarMenuActual = () => fijar(false);

    boton.addEventListener('click', () => fijar(!menu.classList.contains('abierto')));
    menu.addEventListener('click', e => {
        // Submenús ("Nuestro Menú", perfil): en celular se abren con un toque, no con hover
        const desplegable = e.target.closest('.has-dropdown, .user-profile');
        const disparador  = desplegable && (e.target.closest('.has-dropdown > a') || e.target.closest('#profileName'));
        if (MOVIL.matches && disparador) {
            e.preventDefault();
            const abrir = !desplegable.classList.contains('abierto');
            desplegable.classList.toggle('abierto', abrir);
            disparador.setAttribute('aria-expanded', String(abrir));
            return;
        }
        const enlace = e.target.closest('a[href]');
        if (enlace && !enlace.getAttribute('href').startsWith('javascript')) fijar(false);
    });
}

document.addEventListener('keydown', e => { if (e.key === 'Escape' && cerrarMenuActual) cerrarMenuActual(); });
MOVIL.addEventListener('change', e => { if (!e.matches && cerrarMenuActual) cerrarMenuActual(); });

// ---------------------------------------------------------------------
// Calendarios: solo fechas entre 2026 y 2070 (también los creados después con JS)
// ---------------------------------------------------------------------
function limitarCalendarios() {
    const min = window.SITIO.fechaMin, max = window.SITIO.fechaMax;
    const formato = f => f.split('-').reverse().join('/');
    const mensaje = `La fecha debe estar entre ${formato(min)} y ${formato(max)}`;

    const aplicar = raiz => {
        if (!(raiz instanceof Element || raiz instanceof Document)) return;
        const inputs = [...raiz.querySelectorAll('input[type="date"]')];
        if (raiz.matches?.('input[type="date"]')) inputs.push(raiz);
        inputs.forEach(i => { i.min = min; i.max = max; });
    };
    aplicar(document);
    new MutationObserver(c => c.forEach(m => m.addedNodes.forEach(aplicar))).observe(document.body, { childList: true, subtree: true });

    document.addEventListener('change', e => {
        const i = e.target;
        if (!(i instanceof HTMLInputElement) || i.type !== 'date') return;
        const v = i.value;
        // length !== 10 detecta años de 5 o más cifras, que al comparar como texto parecerían válidos
        const fuera = v && (v.length !== 10 || v < min || v > max);
        i.setCustomValidity(fuera ? mensaje : '');
        if (fuera) i.reportValidity();
    });
}

// ---------------------------------------------------------------------
// Inicio
// ---------------------------------------------------------------------
document.addEventListener('DOMContentLoaded', () => {
    pintarCabecera();
    pintarFooter();
    limitarCalendarios();
    const anio = document.getElementById('year');
    if (anio) anio.textContent = new Date().getFullYear();

    // Cuando llegan la sesión real y la apariencia, se vuelve a pintar con los datos del servidor
    window.SESION_LISTA.then(s => { protegerPagina(s); pintarCabecera(); pintarFooter(); });
    window.APARIENCIA_LISTA.then(() => { pintarCabecera(); pintarFooter(); aplicarApariencia(); });
});

// Lo único que se expone a las páginas (botones "Cerrar Sesión" con onclick)
window.cerrarSesion = cerrarSesion;
})();
