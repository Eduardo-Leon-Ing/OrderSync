/* =====================================================
   domicilios.js  —  El Chamo Garfield
   ===================================================== */
const API = "php/domicilios_api.php";

let _rol = "", _usuario = "", _idUsr = 0;
let _carrito = {};   // { nombre: { precio, cantidad } }
let _menu    = [];
let _pedidos = [];
let _estadoId = null;

// ══════════════════════════════════════════════════════
// INIT
// ══════════════════════════════════════════════════════
document.addEventListener("DOMContentLoaded", async function () {
    // Sesión confirmada por el servidor (js/app.js). Si no hay sesión, app.js lleva al login.
    const sesion = await window.SESION_LISTA;
    if (!sesion) return;
    _usuario = sesion.usuario;
    _rol     = sesion.tipo;
    _idUsr   = sesion.id;

    // La navegación según el rol la dibuja js/app.js

    construirTabs();
    await cargarMenu();

    // Pre-llenar nombre
    const nom = localStorage.getItem("usuarioNombre") || _usuario;
    const inp = document.getElementById("p_cliente");
    if (inp) inp.value = nom;

    document.getElementById("formPedido").addEventListener("submit", enviarPedido);
    document.getElementById("formEditar").addEventListener("submit", guardarEdicion);
});

// ══════════════════════════════════════════════════════
// TABS
// ══════════════════════════════════════════════════════
function construirTabs() {
    const tabs = document.getElementById("domTabs");
    let html = "";
    if (_rol === "admin" || _rol === "empleado") {
        html  = tab("panelGestion",   "📋 Gestión",     true);
        html += tab("panelPedido",    "➕ Nuevo Pedido", false);
        html += tab("panelHistorial", "📜 Historial",   false);
        tabs.innerHTML = html;
        aPanel("panelGestion");
        void cargarGestion();
    } else {
        html  = tab("panelPedido",    "🛵 Pedir",       true);
        html += tab("panelHistorial", "📜 Mis Pedidos", false);
        tabs.innerHTML = html;
        aPanel("panelPedido");
    }
}

function tab(id, label, activo) {
    return `<button class="dom-tab${activo?" activo":""}" onclick="cambiarTab('${id}',this)">${label}</button>`;
}

function cambiarTab(id, btn) {
    aPanel(id);
    document.querySelectorAll(".dom-tab").forEach(b => b.classList.remove("activo"));
    btn.classList.add("activo");
    if (id === "panelGestion")   void cargarGestion();
    if (id === "panelHistorial") void cargarHistorial();
}

function aPanel(id) {
    document.querySelectorAll(".dom-panel").forEach(p => p.classList.remove("activo"));
    const el = document.getElementById(id);
    if (el) el.classList.add("activo");
}

// ══════════════════════════════════════════════════════
// MENÚ
// ══════════════════════════════════════════════════════
async function cargarMenu() {
    try {
        const r = await fetch(`${API}?action=menu`);
        const d = await r.json();
        _menu = d.menu || [];
        renderMenu();
    } catch(_) {
        document.getElementById("menuGrid").innerHTML = '<p style="color:#555;padding:20px;">Error cargando menú</p>';
    }
}

function renderMenu() {
    const g = document.getElementById("menuGrid");
    if (!_menu.length) { g.innerHTML = '<p style="color:#555;">Sin productos</p>'; return; }
    g.innerHTML = _menu.map(p => `
        <div class="menu-item" id="mi_${eId(p.nombre)}" onclick="togProd('${escJs(p.nombre)}',${p.precio})">
            <div class="menu-item-nom">${esc(p.nombre)}</div>
            <div class="menu-item-prec">$${p.precio.toLocaleString("es-CO")}</div>
            <div class="menu-item-cat">${esc(p.categoria)}</div>
            <div class="menu-item-ctrl">
                <button class="qty-btn" onclick="chgQty(event,'${escJs(p.nombre)}',-1)">−</button>
                <span class="qty-num" id="qty_${eId(p.nombre)}">1</span>
                <button class="qty-btn" onclick="chgQty(event,'${escJs(p.nombre)}',+1)">+</button>
            </div>
        </div>`).join("");
}

function togProd(nombre, precio) {
    if (_carrito[nombre]) {
        delete _carrito[nombre];
        const el = document.getElementById("mi_" + eId(nombre));
        if (el) el.classList.remove("sel");
    } else {
        _carrito[nombre] = { precio, cantidad: 1 };
        const el = document.getElementById("mi_" + eId(nombre));
        if (el) el.classList.add("sel");
    }
    renderResumen();
}

function chgQty(e, nombre, delta) {
    e.stopPropagation();
    if (!_carrito[nombre]) return;
    _carrito[nombre].cantidad = Math.max(1, _carrito[nombre].cantidad + delta);
    const q = document.getElementById("qty_" + eId(nombre));
    if (q) q.textContent = _carrito[nombre].cantidad;
    renderResumen();
}

function renderResumen() {
    const cont = document.getElementById("resumenItems");
    const tot  = document.getElementById("resumenTot");
    const val  = document.getElementById("resumenVal");
    const its  = Object.entries(_carrito);
    if (!its.length) {
        cont.innerHTML = '<div class="resumen-vacio">Ningún producto seleccionado</div>';
        tot.style.display = "none"; return;
    }
    let suma = 0;
    cont.innerHTML = its.map(([n, d]) => {
        const sub = d.precio * d.cantidad; suma += sub;
        return `<div class="resumen-it"><span>${esc(n)} ×${d.cantidad}</span><span>$${sub.toLocaleString("es-CO")}</span></div>`;
    }).join("");
    val.textContent = "$" + suma.toLocaleString("es-CO");
    tot.style.display = "flex";
}

// ══════════════════════════════════════════════════════
// ENVIAR PEDIDO
// ══════════════════════════════════════════════════════
async function enviarPedido(e) {
    e.preventDefault();
    const its = Object.entries(_carrito);
    if (!its.length) { mMsg("pedidoMsg","error","❌ Selecciona al menos un producto"); return; }

    const datos = {
        cliente:      document.getElementById("p_cliente").value.trim(),
        telefono:     document.getElementById("p_tel").value.trim(),
        direccion:    document.getElementById("p_dir").value.trim(),
        referencia:   document.getElementById("p_ref").value.trim(),
        observaciones:document.getElementById("p_obs").value.trim(),
        metodo_pago:  document.getElementById("p_metodo").value,
    };
    const errores = validarDatosPedido(datos);
    if (errores.length) { mostrarErrores("pedidoMsg", errores); return; }

    const payload = {
        id_usuario:   _idUsr || 0,
        cliente:      datos.cliente,
        telefono:     datos.telefono,
        direccion:    datos.direccion,
        referencia:   datos.referencia,
        metodo_pago:  datos.metodo_pago,
        observaciones:datos.observaciones,
        items: its.map(([producto, d]) => ({
            producto, cantidad: d.cantidad,
            precio_unit: d.precio, subtotal: d.precio * d.cantidad
        }))
    };

    try {
        const r = await fetch(API, { method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify(payload) });
        const d = await r.json();
        if (d.success) {
            toast("success","✅ Pedido #" + d.id + " registrado. ¡En breve lo preparamos!");
            document.getElementById("formPedido").reset();
            _carrito = {};
            document.querySelectorAll(".menu-item.sel").forEach(el => el.classList.remove("sel"));
            renderResumen();
            const nom = localStorage.getItem("usuarioNombre") || _usuario;
            document.getElementById("p_cliente").value = nom;
        } else {
            mMsg("pedidoMsg","error","❌ " + d.error);
        }
    } catch(_) { mMsg("pedidoMsg","error","❌ Error de conexión"); }
}

// ══════════════════════════════════════════════════════
// CARGAR GESTIÓN (admin/empleado)
// ══════════════════════════════════════════════════════
async function cargarGestion() {
    const estado = document.getElementById("filtrEstado")?.value || "";
    const tbody  = document.getElementById("tablaG");
    tbody.innerHTML = `<tr><td colspan="10" style="text-align:center;padding:30px;"><div class="dom-sp" style="padding:0;"><div class="sp-ring"></div></div></td></tr>`;
    try {
        const url = `${API}?action=listar${estado?"&estado="+estado:""}`;
        const r   = await fetch(url);
        const d   = await r.json();
        if (!d.success) { tbody.innerHTML=`<tr><td colspan="10" style="text-align:center;padding:30px;color:#555;">Error</td></tr>`; return; }
        _pedidos = d.pedidos || [];
        renderStats();
        filtrarTabla();
        await cargarEstadisticas();
    } catch(_) { tbody.innerHTML=`<tr><td colspan="10" style="text-align:center;padding:30px;color:#555;">Error de conexión</td></tr>`; }
}

function renderStats() {
    const c = {preparacion:0,camino:0,entregado:0,cancelado:0};
    _pedidos.forEach(p => { if(c[p.estado]!==undefined) c[p.estado]++; });
    document.getElementById("stTotal").textContent = _pedidos.length;
    document.getElementById("stPrep").textContent  = c.preparacion;
    document.getElementById("stCam").textContent   = c.camino;
    document.getElementById("stEnt").textContent   = c.entregado;
    document.getElementById("stCan").textContent   = c.cancelado;
}

// ══════════════════════════════════════════════════════
// CU005: ESTADÍSTICAS (tiempos de entrega y cumplimiento)
// ══════════════════════════════════════════════════════
async function cargarEstadisticas() {
    const elProm = document.getElementById("stProm");
    const elCump = document.getElementById("stCump");
    if (!elProm || !elCump) return;
    try {
        const r = await fetch(`${API}?action=estadisticas`);
        const d = await r.json();
        if (!d.success) return;
        const s = d.stats;
        elProm.textContent = (s.tiempo_prom_min !== null && s.tiempo_prom_min !== undefined) ? `${s.tiempo_prom_min}m` : "—";
        elCump.textContent = (s.cumplimiento_pct !== null && s.cumplimiento_pct !== undefined) ? `${s.cumplimiento_pct}%` : "—";
    } catch(_) { /* silencioso */ }
}

function filtrarTabla() {
    const q    = (document.getElementById("filtrBuscar")?.value||"").toLowerCase();
    const list = q ? _pedidos.filter(p=>(p.cliente||"").toLowerCase().includes(q)) : _pedidos;
    document.getElementById("gCnt").textContent = `${list.length} pedido${list.length!==1?"s":""}`;
    const tbody = document.getElementById("tablaG");
    if (!list.length) { tbody.innerHTML=`<tr><td colspan="10" style="text-align:center;padding:30px;color:#555;">Sin resultados</td></tr>`; return; }
    tbody.innerHTML = list.map(p=>`
        <tr>
            <td><strong style="color:var(--accent-gold);">#${p.id}</strong></td>
            <td>${esc(p.cliente)}<br><small style="color:#555;">${esc(p.telefono||"")}</small></td>
            <td style="max-width:150px;word-break:break-word;font-size:0.82rem;">
                ${p.tipo_entrega === "recoger" ? '<span style="color:#eab308;">🏪 Recoger en el local</span>' : `🛵 ${esc(p.direccion)}`}
            </td>
            <td style="max-width:170px;font-size:0.76rem;color:#aaa;">${esc(p.detalle||"—")}</td>
            <td><strong style="color:var(--accent-gold);">$${Number.parseFloat(p.total||0).toLocaleString("es-CO")}</strong></td>
            <td style="font-size:0.8rem;">${esc(p.metodo_pago||"—")}</td>
            <td><span class="eb e-${p.estado}">${lEst(p.estado)}</span></td>
            <td style="font-size:0.78rem;color:#aaa;">${esc(p.repartidor||"—")}</td>
            <td style="font-size:0.76rem;color:#555;">${esc(p.fecha_fmt||"")}</td>
            <td><div class="tac">
                <button class="bt bt-v" onclick="verDetalle(${p.id})" title="Ver">👁️</button>
                ${botonWhatsApp(p)}
                <button class="bt bt-e" onclick="abrirEstado(${p.id})" title="Actualizar estado y repartidor">🔄</button>
                <button class="bt bt-e" onclick="abrirEditar(${p.id})" title="Editar">✏️</button>
                <button class="bt bt-d" onclick="confirmarElim(${p.id})" title="Eliminar">🗑️</button>
            </div></td>
        </tr>`).join("");
}

// ══════════════════════════════════════════════════════
// VER DETALLE
// ══════════════════════════════════════════════════════
async function verDetalle(id) {
    const cont = document.getElementById("mDetCont");
    cont.innerHTML = '<div class="dom-sp"><div class="sp-ring"></div></div>';
    oModal("mDetalle");
    try {
        const r = await fetch(`${API}?action=detalle&id=${id}`);
        const d = await r.json();
        if (!d.success) { cont.innerHTML='<p style="color:#ef4444;">Error</p>'; return; }
        const p = d.pedido; const items = d.items||[];
        cont.innerHTML = `
            <div style="display:flex;flex-direction:column;gap:0;margin-bottom:14px;">
                ${dr("Pedido","#"+p.id)}${dr("Cliente",p.cliente)}${dr("Teléfono",p.telefono||"—")}
                ${dr("Dirección",p.direccion)}${dr("Referencia",p.referencia||"—")}
                ${dr("Pago",p.metodo_pago)}
                ${dr("Estado",`<span class="eb e-${p.estado}">${lEst(p.estado)}</span>`)}
                ${dr("Repartidor",p.repartidor||"—")}${dr("Obs",p.observaciones||"—")}${dr("Fecha pedido",p.fecha_fmt)}
                ${dr("🏍️ Hora de salida",p.hora_salida_fmt||"—")}
                ${dr("✅ Hora de entrega",p.hora_entrega_fmt||"—")}
                ${dr("⏱️ Tiempo de entrega",p.tiempo_entrega_min!=null?`${p.tiempo_entrega_min} min`:"—")}
            </div>
            <p style="font-weight:700;color:var(--accent-gold);margin-bottom:8px;">🛒 Productos</p>
            ${items.map(i=>`<div class="det-row"><span>${esc(i.producto)} ×${i.cantidad}</span><span>$${Number.parseFloat(i.subtotal).toLocaleString("es-CO")}</span></div>`).join("")}
            <div class="det-row" style="font-weight:800;color:var(--accent-gold);margin-top:4px;">
                <span>Total</span><span>$${Number.parseFloat(p.total).toLocaleString("es-CO")}</span>
            </div>`;
    } catch(_) { cont.innerHTML='<p style="color:#ef4444;">Error de conexión</p>'; }
}
function dr(k,v){ return `<div class="det-row"><span class="det-k">${k}</span><span>${v}</span></div>`; }

// ══════════════════════════════════════════════════════
// CONFIRMAR EL PEDIDO CON EL CLIENTE POR WHATSAPP
// (el repartidor se asigna desde "Actualizar pedido" 🔄)
// ══════════════════════════════════════════════════════
const INDICATIVO_PAIS = "57"; // Colombia

// Número de WhatsApp del cliente: el del pedido o, si no tiene, el de su perfil.
// Solo celulares (10 dígitos que empiezan por 3, o con el 57 delante); un fijo no tiene WhatsApp.
function numeroWhatsApp(p) {
    for (const tel of [p.telefono, p.telefono_usuario]) {
        const d = String(tel || "").replace(/\D/g, "");
        if (d.length === 10 && d.startsWith("3")) return INDICATIVO_PAIS + d;
        if (d.length === 12 && d.startsWith(INDICATIVO_PAIS + "3")) return d;
    }
    return null;
}

function mensajeConfirmacion(p) {
    const negocio   = window.SITIO?.nombre || "OrderSync";
    const productos = (p.detalle || "").split(" | ").filter(Boolean).map(l => `• ${l}`).join("\n");
    const entrega   = p.tipo_entrega === "recoger" ? "🏪 Recoges en el local" : `🛵 Entrega en: ${p.direccion}`;
    return `¡Hola ${p.cliente}! 👋 Te escribimos de ${negocio} para confirmar tu pedido #${p.id}:\n\n`
         + `${productos}\n\n`
         + `💰 Total: $${Number.parseFloat(p.total || 0).toLocaleString("es-CO")}\n`
         + `💳 Pago: ${p.metodo_pago || "—"}\n`
         + `${entrega}\n\n`
         + `¿Nos confirmas que todo está correcto? 🙌`;
}

function botonWhatsApp(p) {
    const numero = numeroWhatsApp(p);
    if (!numero) {
        return `<span class="bt bt-w sin-numero" title="El cliente no tiene un celular registrado">💬</span>`;
    }
    const url = `https://wa.me/${numero}?text=${encodeURIComponent(mensajeConfirmacion(p))}`;
    return `<a class="bt bt-w" href="${url}" target="_blank" rel="noopener" title="Confirmar el pedido por WhatsApp">💬</a>`;
}

// ══════════════════════════════════════════════════════
// CAMBIAR ESTADO
// ══════════════════════════════════════════════════════
function abrirEstado(id) {
    const p = _pedidos.find(x=>x.id==id); if(!p) return;
    _estadoId = id;
    document.getElementById("eId").textContent  = "#"+id;
    document.getElementById("eCli").textContent = p.cliente;
    document.getElementById("nuevoEstado").value = p.estado;
    document.getElementById("nuevoRep").value    = p.repartidor||"";
    document.getElementById("eEntrega").textContent = p.tipo_entrega === "recoger" ? "🏪 Recoge en el local" : `📍 ${p.direccion}`;
    document.getElementById("estadoMsg").innerHTML = "";
    oModal("mEstado");
}

async function guardarEstado() {
    const estado = document.getElementById("nuevoEstado").value;
    const rep    = document.getElementById("nuevoRep").value.trim();
    const p      = _pedidos.find(x => x.id == _estadoId);
    if (!ESTADOS_VALIDOS.includes(estado)) { mMsg("estadoMsg","error","❌ Estado no válido"); return; }
    if (rep && !esNombreValido(rep)) { mMsg("estadoMsg","error","❌ El nombre del repartidor debe tener entre 3 y 150 letras"); return; }
    if (estado === "camino" && p?.tipo_entrega !== "recoger" && !rep) {
        mMsg("estadoMsg","error","🏍️ Indica el repartidor para enviar el pedido");
        document.getElementById("nuevoRep").focus();
        return;
    }
    try {
        // Estado y repartidor van juntos: aquí es donde se asigna el repartidor
        const r = await fetch(`${API}?action=estado`,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:_estadoId,estado,repartidor:rep})});
        const d = await r.json();
        if (!d.success) { mMsg("estadoMsg","error","❌ "+esc(d.error)); return; }
        toast("success","✅ Pedido actualizado");
        cModal("mEstado"); await cargarGestion();
    } catch(_) { mMsg("estadoMsg","error","❌ Error de conexión"); }
}

// ══════════════════════════════════════════════════════
// EDITAR PEDIDO
// ══════════════════════════════════════════════════════
function abrirEditar(id) {
    const p = _pedidos.find(x=>x.id==id); if(!p) return;
    document.getElementById("eEditId").value = p.id;
    document.getElementById("e_cli").value   = p.cliente;
    document.getElementById("e_tel").value   = p.telefono||"";
    document.getElementById("e_dir").value   = p.direccion;
    document.getElementById("e_ref").value   = p.referencia||"";
    document.getElementById("e_met").value   = p.metodo_pago;
    document.getElementById("e_est").value   = p.estado;
    document.getElementById("e_rep").value   = p.repartidor||"";
    document.getElementById("e_obs").value   = p.observaciones||"";
    document.getElementById("eMsg").innerHTML= "";
    oModal("mEditar");
}

async function guardarEdicion(e) {
    e.preventDefault();
    const datos = {
        id:          Number.parseInt(document.getElementById("eEditId").value),
        cliente:     document.getElementById("e_cli").value.trim(),
        telefono:    document.getElementById("e_tel").value.trim(),
        direccion:   document.getElementById("e_dir").value.trim(),
        referencia:  document.getElementById("e_ref").value.trim(),
        metodo_pago: document.getElementById("e_met").value,
        estado:      document.getElementById("e_est").value,
        repartidor:  document.getElementById("e_rep").value.trim(),
        observaciones:document.getElementById("e_obs").value.trim(),
    };
    const errores = validarDatosPedido(datos);
    if (datos.repartidor && !esNombreValido(datos.repartidor))
        errores.push("🏍️ El nombre del repartidor debe tener entre 3 y 150 letras.");
    if (!ESTADOS_VALIDOS.includes(datos.estado))
        errores.push("📊 Estado no válido.");
    if (errores.length) { mostrarErrores("eMsg", errores); return; }
    try {
        const r = await fetch(`${API}?action=editar`,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(datos)});
        const d = await r.json();
        if (d.success) { toast("success","✅ Pedido actualizado"); cModal("mEditar"); await cargarGestion(); }
        else mMsg("eMsg","error","❌ "+d.error);
    } catch(_) { mMsg("eMsg","error","❌ Error de conexión"); }
}

// ══════════════════════════════════════════════════════
// ELIMINAR
// ══════════════════════════════════════════════════════
function confirmarElim(id) {
    document.getElementById("elimId").textContent = "#"+id;
    document.getElementById("btnElimOk").onclick = () => eliminarPedido(id);
    oModal("mEliminar");
}

async function eliminarPedido(id) {
    try {
        const r = await fetch(`${API}?id=${id}`,{method:"DELETE"});
        const d = await r.json();
        if (d.success) { toast("success","✅ Pedido eliminado"); cModal("mEliminar"); await cargarGestion(); }
        else toast("error","❌ "+d.error);
    } catch(_) { toast("error","❌ Error de conexión"); }
}

// ══════════════════════════════════════════════════════
// HISTORIAL
// ══════════════════════════════════════════════════════
async function cargarHistorial() {
    const cont = document.getElementById("histCont");
    cont.innerHTML = '<div class="dom-sp"><div class="sp-ring"></div></div>';
    try {
        let url;
        if (_rol==="admin"||_rol==="empleado") {
            url = `${API}?action=listar`;
        } else {
            url = `${API}?action=historial`;
        }
        const r    = await fetch(url);
        const data = await r.json();
        const list = data.pedidos || data || [];
        if (!list.length) {
            cont.innerHTML='<div class="hist-vacio"><span>🛵</span>No hay pedidos registrados aún.</div>'; return;
        }
        cont.innerHTML = list.map(p=>`
            <div class="hist-card">
                <div class="hist-head">
                    <span class="hist-id">Pedido #${p.id} — ${esc(p.cliente)}</span>
                    <span class="hist-tot">$${Number.parseFloat(p.total||0).toLocaleString("es-CO")}</span>
                </div>
                <div class="hist-meta">
                    <span class="eb e-${p.estado}">${lEst(p.estado)}</span>
                    <span>📍 ${esc(p.direccion)}</span>
                    <span>💳 ${esc(p.metodo_pago||"")}</span>
                    ${p.repartidor?`<span>🏍️ ${esc(p.repartidor)}</span>`:""}
                    ${p.tiempo_entrega_min!=null?`<span>⏱️ ${p.tiempo_entrega_min} min</span>`:""}
                    <span>🗓️ ${esc(p.fecha_fmt||"")}</span>
                </div>
                ${p.detalle?`<p style="font-size:0.76rem;color:#555;margin-top:7px;">${esc(p.detalle)}</p>`:""}
            </div>`).join("");
    } catch(_) {
        cont.innerHTML='<div class="hist-vacio"><span>⚠️</span>Error de conexión.</div>';
    }
}

// ══════════════════════════════════════════════════════
// HELPERS
// ══════════════════════════════════════════════════════
function oModal(id){ document.getElementById(id).classList.add("activo");    document.body.style.overflow="hidden"; }
function cModal(id){ document.getElementById(id).classList.remove("activo"); document.body.style.overflow=""; }

document.addEventListener("click", e=>{
    document.querySelectorAll(".dom-modal.activo").forEach(m=>{ if(e.target===m) cModal(m.id); });
});

function toast(tipo,texto){
    const t=document.getElementById("domToast");
    t.textContent=texto; t.className=`dom-toast ${tipo} activo`;
    clearTimeout(t._t); t._t=setTimeout(()=>t.classList.remove("activo"),3800);
}
function mMsg(id,tipo,texto){ document.getElementById(id).innerHTML=`<div class="msg ${tipo}">${texto}</div>`; }
function lEst(e){ return {preparacion:"🍳 Preparación",camino:"🛵 En camino",entregado:"✅ Entregado",cancelado:"❌ Cancelado"}[e]||e; }
function eId(s){ return String(s).replace(/[^a-zA-Z0-9]/g,"_"); }
function escJs(s){ return String(s).replace(/\\/g,"\\\\").replace(/'/g,"\\'"); }
function esc(s){ return String(s??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;"); }

// ══════════════════════════════════════════════════════
// VALIDACIÓN DE CAMPOS
// ══════════════════════════════════════════════════════
const RE_NOMBRE     = /^[A-Za-zÀ-ÖØ-öø-ÿ\s'.-]{3,150}$/;
const RE_TELEFONO   = /^[0-9]{7,10}$/;
const METODOS_PAGO  = ["efectivo","transferencia","tarjeta","nequi","daviplata"];
const ESTADOS_VALIDOS = ["preparacion","camino","entregado","cancelado"];

function limpiarTel(s){ return String(s||"").replace(/[^0-9]/g,""); }
function esNombreValido(s){ return RE_NOMBRE.test(String(s||"").trim()); }
function esTelefonoValido(s){ const t=String(s||"").trim(); if(!t) return true; return RE_TELEFONO.test(limpiarTel(t)); }
function esDireccionValida(s){ const l=String(s||"").trim().length; return l>=5 && l<=255; }
function esLongitudValida(s,max){ return String(s||"").trim().length<=max; }

// Valida los datos comunes de un pedido (nuevo o editado).
// Devuelve un array de mensajes de error; vacío si todo está bien.
function validarDatosPedido({cliente,telefono,direccion,referencia,observaciones,metodo_pago}) {
    const errores = [];
    if (!esNombreValido(cliente))
        errores.push("👤 El nombre debe tener entre 3 y 150 letras (sin números ni símbolos raros).");
    if (!esDireccionValida(direccion))
        errores.push("📍 La dirección debe tener entre 5 y 255 caracteres.");
    if (!esTelefonoValido(telefono))
        errores.push("📞 El teléfono debe tener entre 7 y 10 dígitos.");
    if (!esLongitudValida(referencia, 255))
        errores.push("🗺️ La referencia no puede superar 255 caracteres.");
    if (!esLongitudValida(observaciones, 500))
        errores.push("💬 Las observaciones no pueden superar 500 caracteres.");
    if (metodo_pago !== undefined && !METODOS_PAGO.includes(metodo_pago))
        errores.push("💳 Método de pago no válido.");
    return errores;
}

function mostrarErrores(idMsg, errores) {
    mMsg(idMsg, "error", errores.map(e=>`❌ ${e}`).join("<br>"));
}
