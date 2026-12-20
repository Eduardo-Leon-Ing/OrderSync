/* =====================================================
   bebidas.js — Bebidas envasadas (solo admin)
   Todos los mensajes se muestran dentro de la página (sin alert/confirm)
   ===================================================== */
const API = 'php/bebidas_api.php';
const STOCK_BAJO = 5;              // a partir de aquí se marca en amarillo
const IMAGEN_DEFECTO = '🥤';

let bebidas = [];

const $ = id => document.getElementById(id);

function escHtml(s) {
    return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
const pesos = n => '$' + (Number.parseFloat(n) || 0).toLocaleString('es-CO');

function aviso(contenedor, tipo, texto) {
    contenedor.innerHTML = texto ? `<div class="beb-aviso ${tipo}">${escHtml(texto)}</div>` : '';
}

// ── Cargar y mostrar ─────────────────────────────────
async function cargarBebidas() {
    try {
        const res = await fetch(API);
        bebidas = await res.json();
        if (!Array.isArray(bebidas)) throw new Error();
        mostrarBebidas();
    } catch (_) {
        $('bebLista').innerHTML = '<div class="lista-vacia">No se pudieron cargar las bebidas</div>';
    }
}

function estadoStock(stock) {
    if (stock <= 0) return { clase: 'agotado', texto: '🔴 Agotada (no se muestra en el menú)' };
    if (stock <= STOCK_BAJO) return { clase: 'bajo', texto: `🟡 Quedan ${stock}` };
    return { clase: '', texto: `🟢 ${stock} unidades` };
}

function mostrarBebidas() {
    const filtro = $('bebBuscar').value.trim().toLowerCase();
    const lista = bebidas.filter(b => !filtro || b.nombre_producto.toLowerCase().includes(filtro));

    const agotadas = bebidas.filter(b => b.stock <= 0).length;
    const bajas = bebidas.filter(b => b.stock > 0 && b.stock <= STOCK_BAJO).length;
    $('bebResumen').innerHTML = `
        <span>🥤 <strong>${bebidas.length}</strong> bebida${bebidas.length === 1 ? '' : 's'}</span>
        <span class="${bajas ? 'r-alerta' : ''}">🟡 <strong>${bajas}</strong> con poco stock</span>
        <span class="${agotadas ? 'r-alerta' : ''}">🔴 <strong>${agotadas}</strong> agotada${agotadas === 1 ? '' : 's'}</span>`;

    if (!lista.length) {
        $('bebLista').innerHTML = `<div class="lista-vacia">${bebidas.length ? 'Ninguna bebida coincide con la búsqueda' : 'Aún no hay bebidas. Agrega la primera con el formulario.'}</div>`;
        return;
    }

    $('bebLista').innerHTML = lista.map(b => {
        const est = estadoStock(b.stock);
        const imgUrl = b.imagen_url ? (window.resolverUrlServidor ? window.resolverUrlServidor(b.imagen_url) : b.imagen_url) : '';
        const img = imgUrl
            ? `<img src="${escHtml(imgUrl)}" alt="" onerror="this.outerHTML='<div class=&quot;beb-sin-img&quot;>${IMAGEN_DEFECTO}</div>'">`
            : `<div class="beb-sin-img">${IMAGEN_DEFECTO}</div>`;
        return `
        <div class="beb-item ${est.clase}" data-id="${b.id}">
            ${img}
            <div>
                <div class="beb-cabecera">
                    <strong>${escHtml(b.nombre_producto)}</strong>
                    <span class="beb-precio">${pesos(b.precio)}</span>
                </div>
                <div class="beb-detalles">
                    <span class="beb-stock">${est.texto}</span>
                    ${b.descripcion ? `<span>📝 ${escHtml(b.descripcion)}</span>` : ''}
                    ${Number.parseFloat(b.costo) > 0 ? `<span>🏷️ Costo ${pesos(b.costo)}</span>` : ''}
                    ${b.proveedor ? `<span>🏢 ${escHtml(b.proveedor)}</span>` : ''}
                    ${b.fecha_caducidad ? `<span>📅 Vence ${escHtml(b.fecha_caducidad)}</span>` : ''}
                </div>
                <div class="beb-acciones">
                    <form class="beb-reabastecer" data-accion="sumar">
                        <input type="number" min="1" step="1" placeholder="+ uds" aria-label="Unidades que llegaron" required>
                        <button type="submit" class="btn-sumar" title="Sumar al stock">➕ Sumar</button>
                    </form>
                    <button type="button" class="btn-editar" data-accion="editar">✏️ Editar</button>
                    <button type="button" class="btn-eliminar" data-accion="eliminar">🗑️ Eliminar</button>
                    <div class="beb-msg"></div>
                </div>
            </div>
        </div>`;
    }).join('');
}

// ── Acciones de cada tarjeta (delegación de eventos) ─
$('bebLista')?.addEventListener('submit', async e => {
    const form = e.target.closest('[data-accion="sumar"]');
    if (!form) return;
    e.preventDefault();
    const item = form.closest('.beb-item');
    const msg = item.querySelector('.beb-msg');
    const cantidad = Number.parseInt(form.querySelector('input').value, 10);
    if (!cantidad || cantidad < 1) {
        msg.className = 'beb-msg error'; msg.textContent = 'Escribe cuántas unidades llegaron';
        return;
    }
    const r = await (await fetch(`${API}?action=stock&id=${item.dataset.id}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ cantidad }),
    })).json();
    if (r.success) {
        const b = bebidas.find(x => x.id == item.dataset.id);
        if (b) b.stock = r.stock;
        mostrarBebidas();
        const nuevo = document.querySelector(`.beb-item[data-id="${item.dataset.id}"] .beb-msg`);
        if (nuevo) { nuevo.className = 'beb-msg ok'; nuevo.textContent = '✅ ' + r.mensaje; }
    } else {
        msg.className = 'beb-msg error'; msg.textContent = '❌ ' + r.error;
    }
});

$('bebLista')?.addEventListener('click', async e => {
    const boton = e.target.closest('button[data-accion]');
    if (!boton) return;
    const item = boton.closest('.beb-item');
    const b = bebidas.find(x => x.id == item.dataset.id);

    if (boton.dataset.accion === 'editar') return editarBebida(b);

    if (boton.dataset.accion === 'eliminar') {
        // Confirmación dentro de la tarjeta
        const msg = item.querySelector('.beb-msg');
        msg.className = 'beb-confirmar';
        msg.innerHTML = `¿Eliminar "${escHtml(b.nombre_producto)}"?
            <button type="button" class="btn-eliminar" data-accion="confirmar-eliminar">Sí, eliminar</button>
            <button type="button" class="btn-cancelar" data-accion="cancelar-eliminar">No</button>`;
        return;
    }
    if (boton.dataset.accion === 'cancelar-eliminar') {
        const msg = item.querySelector('.beb-confirmar');
        msg.className = 'beb-msg'; msg.innerHTML = '';
        return;
    }
    if (boton.dataset.accion === 'confirmar-eliminar') {
        const r = await (await fetch(`${API}?id=${b.id}`, { method: 'DELETE' })).json();
        if (r.success) {
            if ($('bebId').value == b.id) limpiarFormulario();
            await cargarBebidas();
        } else {
            const msg = item.querySelector('.beb-confirmar');
            msg.className = 'beb-msg error'; msg.textContent = '❌ ' + r.error;
        }
    }
});

// ── Formulario (crear / editar) ──────────────────────
function editarBebida(b) {
    $('bebId').value = b.id;
    $('bebNombre').value = b.nombre_producto;
    $('bebDescripcion').value = b.descripcion || '';
    $('bebPrecio').value = Number.parseFloat(b.precio) || '';
    $('bebStock').value = b.stock;
    $('bebCosto').value = Number.parseFloat(b.costo) || '';
    $('bebProveedor').value = b.proveedor || '';
    $('bebCaducidad').value = b.fecha_caducidad || '';
    $('bebImagen').value = '';
    const imgEdit = b.imagen_url ? (window.resolverUrlServidor ? window.resolverUrlServidor(b.imagen_url) : b.imagen_url) : '';
    $('bebVista').outerHTML = imgEdit
        ? `<img id="bebVista" src="${escHtml(imgEdit)}" alt="">`
        : `<div class="beb-sin-img" id="bebVista">${IMAGEN_DEFECTO}</div>`;

    $('bebTitulo').textContent = '✏️ Editar bebida';
    $('bebStockLabel').textContent = '📦 Unidades en stock (ajuste exacto) *';
    $('bebGuardar').textContent = '💾 Guardar cambios';
    $('bebCancelar').hidden = false;
    aviso($('bebAvisoForm'), '', '');
    $('bebNombre').focus();
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function limpiarFormulario() {
    $('bebForm').reset();
    $('bebId').value = '';
    $('bebVista').outerHTML = `<div class="beb-sin-img" id="bebVista">${IMAGEN_DEFECTO}</div>`;
    $('bebTitulo').textContent = 'Agregar bebida';
    $('bebStockLabel').textContent = '📦 Unidades en stock *';
    $('bebGuardar').textContent = '➕ Agregar bebida';
    $('bebCancelar').hidden = true;
}

$('bebImagen')?.addEventListener('change', function () {
    const archivo = this.files[0];
    if (!archivo) return;
    $('bebVista').outerHTML = `<img id="bebVista" src="${URL.createObjectURL(archivo)}" alt="">`;
});

$('bebCancelar')?.addEventListener('click', () => { limpiarFormulario(); aviso($('bebAvisoForm'), '', ''); });

$('bebForm')?.addEventListener('submit', async e => {
    e.preventDefault();
    const form = e.target;
    // Validación del navegador (incluye el rango de fechas 2026-2070), mostrada en el campo
    if (!form.reportValidity()) return;

    const id = $('bebId').value;
    const boton = $('bebGuardar');
    boton.disabled = true;
    try {
        const res = await fetch(id ? `${API}?id=${id}` : API, { method: 'POST', body: new FormData(form) });
        const r = await res.json();
        if (r.success) {
            limpiarFormulario();
            aviso($('bebAvisoForm'), 'ok', '✅ ' + r.mensaje);
            await cargarBebidas();
        } else {
            aviso($('bebAvisoForm'), 'error', '❌ ' + r.error);
        }
    } catch (_) {
        aviso($('bebAvisoForm'), 'error', '❌ Error de conexión');
    } finally {
        boton.disabled = false;
    }
});

$('bebBuscar')?.addEventListener('input', mostrarBebidas);
document.addEventListener('DOMContentLoaded', cargarBebidas);
