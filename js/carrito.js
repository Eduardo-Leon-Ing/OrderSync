// Carrito de compras
let carrito = JSON.parse(localStorage.getItem('carrito')) || [];

// Función para guardar carrito en localStorage
function guardarCarrito() {
    localStorage.setItem('carrito', JSON.stringify(carrito));
    actualizarBadge();
}

// Función para actualizar el badge del carrito
function actualizarBadge() {
    const badge = document.getElementById('carritoBadge');
    const totalItems = carrito.reduce((total, item) => total + item.cantidad, 0);
    
    if (badge) {
        badge.textContent = totalItems;
        badge.style.display = totalItems > 0 ? 'flex' : 'none';
    }
}

// Función para agregar producto al carrito
function agregarAlCarrito(nombre, precio, categoria) {
    const productoExistente = carrito.find(item => item.nombre === nombre);
    
    if (productoExistente) {
        productoExistente.cantidad += 1;
    } else {
        carrito.push({
            nombre: nombre,
            precio: precio,
            categoria: categoria,
            cantidad: 1
        });
    }
    
    guardarCarrito();
    mostrarMensaje(`✅ ${nombre} agregado al carrito`);
}

// Función para mostrar mensaje temporal
function mostrarMensaje(mensaje) {
    // Crear elemento de mensaje
    const mensajeDiv = document.createElement('div');
    mensajeDiv.textContent = mensaje;
    mensajeDiv.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: var(--accent);
        color: #071016;
        padding: 12px 20px;
        border-radius: 6px;
        font-weight: 600;
        z-index: 10001;
        animation: fadeInOut 3s ease-in-out;
    `;
    
    document.body.appendChild(mensajeDiv);
    
    // Remover después de 3 segundos
    setTimeout(() => {
        document.body.removeChild(mensajeDiv);
    }, 3000);
}

// Función para mostrar el carrito
function mostrarCarrito() {
    const modal = document.getElementById('carritoModal');
    const itemsContainer = document.getElementById('carritoItems');
    const totalElement = document.getElementById('carritoTotal');
    
    if (carrito.length === 0) {
        itemsContainer.innerHTML = '<div class="carrito-vacio">🛒 Tu carrito está vacío</div>';
        totalElement.textContent = '$0';
        modal.style.display = 'flex';
        return;
    }
    
    // Calcular total
    const total = carrito.reduce((sum, item) => sum + (item.precio * item.cantidad), 0);
    totalElement.textContent = `$${total.toLocaleString()}`;
    
    // Generar HTML de los items
    itemsContainer.innerHTML = carrito.map((item, index) => `
        <div class="carrito-item">
            <div class="carrito-item-info">
                <h4>${item.nombre}</h4>
                <p>${item.categoria} • $${item.precio.toLocaleString()} c/u</p>
            </div>
            <div class="carrito-item-cantidad">
                <button class="cantidad-btn" onclick="cambiarCantidad(${index}, -1)">-</button>
                <span>${item.cantidad}</span>
                <button class="cantidad-btn" onclick="cambiarCantidad(${index}, 1)">+</button>
            </div>
            <div class="carrito-item-precio">
                $${(item.precio * item.cantidad).toLocaleString()}
            </div>
            <button class="eliminar-item" onclick="eliminarDelCarrito(${index})">🗑️</button>
        </div>
    `).join('');
    
    modal.style.display = 'flex';
}

// Función para cambiar cantidad
function cambiarCantidad(index, cambio) {
    const nuevaCantidad = carrito[index].cantidad + cambio;
    
    if (nuevaCantidad <= 0) {
        eliminarDelCarrito(index);
    } else {
        carrito[index].cantidad = nuevaCantidad;
        guardarCarrito();
        mostrarCarrito(); // Refrescar vista
    }
}

// Función para eliminar item del carrito
function eliminarDelCarrito(index) {
    carrito.splice(index, 1);
    guardarCarrito();
    mostrarCarrito(); // Refrescar vista
}

// Función para vaciar carrito
async function vaciarCarrito() {
    if (carrito.length === 0) return;

    if (await uiConfirmar('¿Quieres vaciar el carrito?', '🗑️ Vaciar carrito', 'Sí, vaciar')) {
        carrito = [];
        guardarCarrito();
        mostrarCarrito(); // Refrescar vista
    }
}

// Función para registrar el pedido como DOMICILIO EN PREPARACIÓN
// (ya NO se guarda como compra/venta de una vez). El pedido solo
// pasará a "compras" cuando el cliente confirme que se lo entregaron
// (o el repartidor/admin lo marque como entregado).
async function crearPedidoDomicilio(datos) {
    const items = carrito.map(item => ({
        producto:    item.nombre,
        cantidad:    item.cantidad,
        precio_unit: item.precio,
        subtotal:    item.precio * item.cantidad
    }));

    try {
        const res = await fetch('php/domicilios_api.php', {
            method:  'POST',
            headers: { 'Content-Type': 'application/json' },
            body:    JSON.stringify({ ...datos, items })
        });
        const data = await res.json();
        if (data.success) return data.id;
        console.warn('No se pudo registrar el pedido a domicilio:', data.error);
        void uiAviso('❌ ' + (data.error || 'No se pudo registrar tu pedido. Intenta de nuevo.'), 'No se pudo registrar');
        return null;
    } catch (e) {
        console.warn('Error de conexión registrando el pedido:', e);
        void uiAviso('❌ Error de conexión. Intenta de nuevo o escríbenos por WhatsApp.', 'Error de conexión');
        return null;
    }
}

// Evita registrar el pedido dos veces si se pulsa "Comprar" mientras se envía
let enviandoPedido = false;

// Función para enviar pedido por WhatsApp
async function enviarPorWhatsApp() {
    if (enviandoPedido) return;
    if (carrito.length === 0) {
        void uiAviso('🛒 Tu carrito está vacío');
        return;
    }

    enviandoPedido = true;
    const botonComprar = document.querySelector('#carritoModal .btn-comprar');
    const textoBoton = botonComprar ? botonComprar.textContent : '';
    try {
        await procesarPedido(botonComprar);
    } finally {
        enviandoPedido = false;
        if (botonComprar) {
            botonComprar.disabled = false;
            botonComprar.textContent = textoBoton;
        }
    }
}

async function procesarPedido(botonComprar) {
    // 0) Pedir entrega, contacto y método de pago en un formulario dentro de la página
    const datosPedido = await pedirDatosPedido();
    if (!datosPedido) return; // el cliente canceló

    if (botonComprar) {
        botonComprar.disabled = true;
        botonComprar.textContent = '⏳ Enviando pedido...';
    }

    const { tipoEntrega, direccion, telefono, referencia } = datosPedido;
    const metodoSeleccionado = datosPedido.metodo;
    const etiquetas = METODOS_PAGO;

    const telefonoNegocio = window.SITIO?.whatsapp || '573228857684'; // se cambia en Apariencia
    const usuarioActual   = localStorage.getItem('usuarioNombre') || localStorage.getItem('usuarioActual') || 'Cliente';

    // 1) Registrar el pedido en PREPARACIÓN (todavía no es una compra)
    const idPedido = await crearPedidoDomicilio({
        cliente:        usuarioActual,
        telefono:       telefono,
        direccion:      direccion, // vacío si es "recoger"; el backend lo completa
        tipo_entrega:   tipoEntrega,
        referencia:     referencia,
        metodo_pago:    metodoSeleccionado,
        observaciones:  'Pedido realizado por WhatsApp'
    });
    if (!idPedido) return; // no se pudo registrar, no seguimos con el WhatsApp

    // 2) Armar el mensaje de WhatsApp con los datos ya confirmados
    let mensaje = `¡Hola! Quiero hacer el siguiente pedido (Pedido #${idPedido}):\n\n`;

    carrito.forEach(item => {
        mensaje += `• ${item.cantidad}x ${item.nombre} - $${(item.precio * item.cantidad).toLocaleString()}\n`;
    });

    const total = carrito.reduce((sum, item) => sum + (item.precio * item.cantidad), 0);
    mensaje += `\n💰 *Total: $${total.toLocaleString()}*`;
    mensaje += `\n💳 *Pago:* ${etiquetas[metodoSeleccionado]}`;
    mensaje += `\n\n👤 *Cliente:* ${usuarioActual}`;
    if (tipoEntrega === 'domicilio') {
        mensaje += `\n🛵 *Entrega:* A domicilio`;
        mensaje += `\n📍 *Dirección de entrega:* ${direccion}`;
        if (telefono)   mensaje += `\n📞 *Teléfono de contacto:* ${telefono}`;
        if (referencia) mensaje += `\n🏠 *Referencia:* ${referencia}`;
        mensaje += `\n\n🍳 Tu pedido queda en *preparación*. Cuando te lo entreguen, confirma la recepción desde "Mi Perfil".`;
    } else {
        mensaje += `\n🏪 *Entrega:* Recoge en el local`;
        if (telefono) mensaje += `\n📞 *Teléfono de contacto:* ${telefono}`;
        mensaje += `\n\n🍳 Tu pedido queda en *preparación*. Te avisamos cuando esté listo para recoger.`;
    }

    // 3) Vaciar el carrito (el pedido ya quedó guardado en el servidor)
    carrito = [];
    guardarCarrito();
    cerrarCarrito();

    const mensajeCodificado = encodeURIComponent(mensaje);
    const urlWhatsApp = `https://wa.me/${telefonoNegocio}?text=${mensajeCodificado}`;

    // El enlace se abre con un toque del cliente (window.open tras un await
    // suele ser bloqueado en móviles)
    void uiDialogo({
        titulo: '✅ ¡Pedido registrado!',
        html: `<p class="ui-dialogo-texto">Tu pedido #${escaparHTML(idPedido)} quedó en preparación.
Envíanos el resumen por WhatsApp para confirmarlo. Podrás ver el estado y confirmar la entrega desde "Mi Perfil".</p>`,
        botones: [
            { texto: 'Cerrar', clase: 'btn-vaciar', valor: true },
            { texto: '💬 Enviar por WhatsApp', clase: 'btn-comprar', valor: true, href: urlWhatsApp }
        ]
    });
}

// ================================================
// Ventanas dentro de la página (reemplazan alert/confirm/prompt,
// que en móviles se abren fuera de la página)
// ================================================
// Seguro tanto para texto como para atributos (value="...")
function escaparHTML(texto) {
    return String(texto ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

// Abre una ventana modal. `botones` = [{ texto, clase, valor, href? }]
// (con `href` el botón es un enlace que se abre en otra pestaña/app)
// Devuelve una promesa con el `valor` del botón pulsado
// (o null si se cierra con la X / tocando fuera).
// `alAceptar(valor, caja)` puede devolver false para no cerrar (validación).
function uiDialogo({ titulo, html, botones, alAceptar }) {
    return new Promise(resolve => {
        const fondo = document.createElement('div');
        fondo.className = 'carrito-modal ui-dialogo';
        fondo.style.display = 'flex';
        fondo.innerHTML = `
            <div class="carrito-contenido ui-dialogo-caja" role="dialog" aria-modal="true">
                <div class="carrito-header">
                    <h2>${titulo}</h2>
                    <button type="button" class="cerrar-carrito" data-cerrar>×</button>
                </div>
                <div class="ui-dialogo-cuerpo">${html}</div>
                <div class="carrito-acciones ui-dialogo-acciones">
                    ${botones.map((b, i) => b.href
                        ? `<a href="${b.href}" target="_blank" rel="noopener" class="${b.clase}" data-boton="${i}">${b.texto}</a>`
                        : `<button type="button" class="${b.clase}" data-boton="${i}">${b.texto}</button>`).join('')}
                </div>
            </div>`;

        const caja = fondo.querySelector('.ui-dialogo-caja');
        const cerrar = valor => {
            document.removeEventListener('keydown', alTeclado);
            fondo.remove();
            resolve(valor);
        };
        const alTeclado = e => { if (e.key === 'Escape') cerrar(null); };

        fondo.addEventListener('click', e => {
            if (e.target === fondo || e.target.closest('[data-cerrar]')) return cerrar(null);
            const btn = e.target.closest('[data-boton]');
            if (!btn) return;
            const valor = botones[btn.dataset.boton].valor;
            if (alAceptar && valor && alAceptar(valor, caja) === false) return;
            cerrar(valor);
        });
        document.addEventListener('keydown', alTeclado);

        document.body.appendChild(fondo);
        const enfoque = caja.querySelector('input, select, textarea') || caja.querySelector('[data-boton]:last-child');
        if (enfoque) enfoque.focus();
    });
}

function uiAviso(mensaje, titulo = 'El Chamo Garfield') {
    return uiDialogo({
        titulo,
        html: `<p class="ui-dialogo-texto">${escaparHTML(mensaje)}</p>`,
        botones: [{ texto: 'Entendido', clase: 'btn-comprar', valor: true }]
    });
}

async function uiConfirmar(mensaje, titulo = '¿Estás seguro?', textoSi = 'Sí', textoNo = 'Cancelar') {
    const r = await uiDialogo({
        titulo,
        html: `<p class="ui-dialogo-texto">${escaparHTML(mensaje)}</p>`,
        botones: [
            { texto: textoNo, clase: 'btn-vaciar', valor: false },
            { texto: textoSi, clase: 'btn-comprar', valor: true }
        ]
    });
    return r === true;
}

const METODOS_PAGO = {
    efectivo: 'Efectivo', transferencia: 'Transferencia',
    nequi: 'Nequi', daviplata: 'Daviplata', tarjeta: 'Tarjeta'
};

// Formulario único de entrega + pago. Devuelve los datos o null si se cancela.
async function pedirDatosPedido() {
    let datos = null;
    const total = carrito.reduce((sum, item) => sum + (item.precio * item.cantidad), 0);

    // Datos del perfil (window.SESION lo carga js/app.js desde el servidor); se pueden cambiar solo para este pedido
    const perfil = window.SESION || {};
    const dirPerfil = perfil.direccion || '';
    const telPerfil = perfil.telefono || '';
    const avisoPerfil = window.SESION
        ? ((dirPerfil || telPerfil)
            ? '<p class="ui-nota">ℹ️ Tomamos estos datos de tu perfil. Puedes cambiarlos solo para este pedido.</p>'
            : '<p class="ui-nota">💡 Guarda tu dirección y teléfono en "Mi Perfil" para no escribirlos en cada pedido.</p>')
        : '';

    const r = await uiDialogo({
        titulo: '🛵 Datos de tu pedido',
        html: `
            <form class="ui-form" onsubmit="return false">
                ${avisoPerfil}
                <label class="ui-label">¿Cómo quieres tu pedido?</label>
                <div class="ui-opciones">
                    <label class="ui-opcion"><input type="radio" name="tipoEntrega" value="domicilio" checked> 🛵 A domicilio</label>
                    <label class="ui-opcion"><input type="radio" name="tipoEntrega" value="recoger"> 🏪 Recoger en el local</label>
                </div>

                <div class="ui-solo-domicilio">
                    <label class="ui-label" for="uiDireccion">📍 Dirección de entrega *</label>
                    <input class="ui-input" id="uiDireccion" type="text" autocomplete="street-address" placeholder="Ej: Calle 10 # 20-30" value="${escaparHTML(dirPerfil)}">
                    <small class="ui-error" id="uiDireccionError"></small>

                    <label class="ui-label" for="uiReferencia">🏠 Punto de referencia (opcional)</label>
                    <input class="ui-input" id="uiReferencia" type="text" placeholder="Ej: casa azul, apto 302">
                </div>

                <label class="ui-label" for="uiTelefono">📞 Teléfono de contacto (opcional)</label>
                <input class="ui-input" id="uiTelefono" type="tel" inputmode="tel" autocomplete="tel" placeholder="Ej: 3001234567" value="${escaparHTML(telPerfil)}">
                <small class="ui-error" id="uiTelefonoError"></small>

                <label class="ui-label" for="uiMetodo">💳 Método de pago</label>
                <select class="ui-input" id="uiMetodo">
                    ${Object.entries(METODOS_PAGO).map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}
                </select>

                <p class="ui-total">Total: <strong>$${total.toLocaleString()}</strong></p>
            </form>`,
        botones: [
            { texto: 'Cancelar', clase: 'btn-vaciar', valor: false },
            { texto: 'Confirmar pedido', clase: 'btn-comprar', valor: true }
        ],
        alAceptar: (valor, caja) => {
            const tipoEntrega = caja.querySelector('input[name="tipoEntrega"]:checked').value;
            const direccion   = caja.querySelector('#uiDireccion').value.trim();
            const telefono    = caja.querySelector('#uiTelefono').value.trim();
            const errorDir    = caja.querySelector('#uiDireccionError');
            const errorTel    = caja.querySelector('#uiTelefonoError');
            errorDir.textContent = '';
            errorTel.textContent = '';

            if (tipoEntrega === 'domicilio' && direccion.length < 5) {
                errorDir.textContent = '⚠️ Necesitamos una dirección válida (mínimo 5 caracteres).';
                caja.querySelector('#uiDireccion').focus();
                return false;
            }
            // Misma regla que el servidor: opcional, pero si se escribe, 7 a 10 dígitos
            const digitos = telefono.replace(/\D/g, '');
            if (telefono !== '' && (digitos.length < 7 || digitos.length > 10)) {
                errorTel.textContent = '⚠️ El teléfono debe tener entre 7 y 10 dígitos.';
                caja.querySelector('#uiTelefono').focus();
                return false;
            }
            datos = {
                tipoEntrega,
                direccion:  tipoEntrega === 'domicilio' ? direccion : '',
                referencia: tipoEntrega === 'domicilio' ? caja.querySelector('#uiReferencia').value.trim() : '',
                telefono,
                metodo:     caja.querySelector('#uiMetodo').value
            };
        }
    });

    return r === true ? datos : null;
}

// Mostrar/ocultar los campos de domicilio según la opción elegida
document.addEventListener('change', e => {
    if (e.target.name !== 'tipoEntrega') return;
    const form = e.target.closest('.ui-form');
    form.querySelector('.ui-solo-domicilio').style.display = e.target.value === 'domicilio' ? '' : 'none';
});

// Función para cerrar el carrito
function cerrarCarrito() {
    document.getElementById('carritoModal').style.display = 'none';
}

// Inicializar carrito cuando se carga la página
document.addEventListener('DOMContentLoaded', function() {
    actualizarBadge();
    
    // Cerrar modal al hacer click fuera
    document.getElementById('carritoModal').addEventListener('click', function(e) {
        if (e.target === this) {
            cerrarCarrito();
        }
    });
});

// Agregar animación CSS para los mensajes
const style = document.createElement('style');
style.textContent = `
    @keyframes fadeInOut {
        0% { opacity: 0; transform: translateY(-20px); }
        20% { opacity: 1; transform: translateY(0); }
        80% { opacity: 1; transform: translateY(0); }
        100% { opacity: 0; transform: translateY(-20px); }
    }
    .ui-dialogo { z-index: 10002; }
    .ui-dialogo-texto { color: #ddd; line-height: 1.5; margin-bottom: 18px; white-space: pre-line; }
    .ui-form { display: flex; flex-direction: column; gap: 6px; margin-bottom: 16px; }
    .ui-label { color: var(--accent-gold); font-size: 13px; font-weight: 600; margin-top: 8px; }
    .ui-opciones { display: flex; gap: 8px; flex-wrap: wrap; }
    .ui-opcion {
        flex: 1 1 140px; display: flex; align-items: center; gap: 8px;
        background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1);
        border-radius: 6px; padding: 10px 12px; color: #fff; cursor: pointer; font-size: 14px;
    }
    .ui-opcion:has(input:checked) { border-color: var(--accent); background: rgba(255,122,0,0.12); }
    .ui-solo-domicilio { display: flex; flex-direction: column; gap: 6px; }
    .ui-input {
        width: 100%; box-sizing: border-box; background: rgba(255,255,255,0.05);
        border: 1px solid rgba(255,255,255,0.15); border-radius: 6px; color: #fff;
        padding: 10px 12px; font-size: 16px; font-family: inherit;
    }
    .ui-input:focus { outline: none; border-color: var(--accent); }
    .ui-input option { background: var(--card); color: #fff; }
    .ui-error { color: #ff6b6b; font-size: 12px; min-height: 0; }
    .ui-nota { color: #aaa; font-size: 13px; margin: 0 0 4px; line-height: 1.4; }
    .ui-total { text-align: right; color: var(--accent-gold); margin-top: 10px; }
    .ui-dialogo-acciones a { text-align: center; text-decoration: none; }
`;
document.head.appendChild(style);