const API_URL = "php/cartera_api.php";
const VENTAS_API = "php/ventas_api.php";

let cartera = [];
let ventasEnCartera = [];

// ===============================
// VALIDACIÓN DE CAMPOS DE CARTERA
// ===============================
const RE_NOMBRE_CLIENTE_CARTERA = /^[A-Za-zÀ-ÖØ-öø-ÿ\s'.-]{2,100}$/;
const RE_TELEFONO_CARTERA = /^[0-9]{7,10}$/;

function validarDatosCartera(datos) {
    const errores = [];

    // Validar cliente
    if (!datos.cliente || datos.cliente.length < 2) {
        errores.push("👤 El nombre del cliente debe tener al menos 2 caracteres");
    } else if (datos.cliente.length > 100) {
        errores.push("👤 El nombre del cliente no puede superar 100 caracteres");
    } else if (!RE_NOMBRE_CLIENTE_CARTERA.test(datos.cliente)) {
        errores.push("👤 El cliente solo puede contener letras, espacios y los caracteres: ' . -");
    }

    // Validar monto
    if (Number.isNaN(Number(datos.monto)) || datos.monto <= 0) {
        errores.push("💰 El monto debe ser un número mayor a 0");
    } else if (datos.monto > 99999999) {
        errores.push("💰 El monto no puede superar $99,999,999");
    }

    // Validar fecha de vencimiento
    if (!datos.fecha_vencimiento || datos.fecha_vencimiento.trim().length === 0) {
        errores.push("📅 Debes especificar una fecha de vencimiento");
    }

    // Validar estado
    const estadosValidos = ['pendiente', 'pagado', 'vencido', 'parcial'];
    if (!estadosValidos.includes(datos.estado)) {
        errores.push("📊 Estado no válido");
    }

    // Validar tipo de deuda
    const tiposValidos = ['venta', 'domicilio', 'proveedor', 'prestamo', 'otro'];
    if (!tiposValidos.includes(datos.tipo_deuda)) {
        errores.push("🏷️ Tipo de deuda no válido");
    }

    // Validar teléfono (opcional)
    if (datos.telefono && datos.telefono.length > 0) {
        const telLimpio = datos.telefono.replace(/[^0-9]/g, '');
        if (!RE_TELEFONO_CARTERA.test(telLimpio)) {
            errores.push("📞 El teléfono debe tener entre 7 y 10 dígitos");
        }
    }

    // Validar descripción
    if (!datos.descripcion || datos.descripcion.trim().length === 0) {
        errores.push("📝 Debes proporcionar una descripción");
    } else if (datos.descripcion.length > 255) {
        errores.push("📝 La descripción no puede superar 255 caracteres");
    }

    // Validar observaciones (opcional)
    if (datos.observaciones && datos.observaciones.length > 500) {
        errores.push("💬 Las observaciones no pueden superar 500 caracteres");
    }

    return errores;
}

// ===============================
// CARGAR DATOS DESDE MYSQL
// ===============================
async function cargarCartera() {
    try {
        const [respCartera, respVentas] = await Promise.all([
            fetch(API_URL),
            fetch(`${VENTAS_API}?action=para_cartera`)
        ]);
        cartera          = await respCartera.json();
        ventasEnCartera  = await respVentas.json();
        mostrarCartera();
        actualizarEstadisticas();
    } catch (error) {
        console.error("Error cargando cartera:", error);
    }
}

// ===============================
// ETIQUETAS
// ===============================
function etiquetaEstado(estado) {
    const estados = {
        pagado:   "✅ Pagado",
        vencido:  "🔴 Vencido",
        parcial:  "🟡 Pago Parcial",
        pendiente:"⏰ Pendiente"
    };
    return estados[estado] || estado;
}

function etiquetaTipo(tipo) {
    const tipos = {
        venta:     "🛒 Venta a Crédito",
        domicilio: "🚚 Domicilio Pendiente",
        proveedor: "🏢 Adelanto Proveedor",
        prestamo:  "💸 Préstamo Interno",
        otro:      "📦 Otro"
    };
    return tipos[tipo] || tipo;
}

function colorEstado(estado) {
    const colores = {
        pagado:   "#22c55e",
        vencido:  "#ef4444",
        parcial:  "#eab308",
        pendiente:"#f97316"
    };
    return colores[estado] || "#f97316";
}

// ===============================
// MOSTRAR CARTERA
// ===============================
function etiquetaMetodoPago(metodo) {
    const m = {
        efectivo:      'Efectivo',
        tarjeta:       'Tarjeta',
        transferencia: 'Transferencia',
        nequi:         'Nequi',
        daviplata:     'Daviplata',
        whatsapp:      'WhatsApp',
        online:        'Online'
    };
    return m[metodo] || metodo || 'Desconocido';
}

function mostrarCartera(datos = cartera) {
    const lista = document.getElementById("listaCartera");
    lista.innerHTML = "";

    // ---- SECCIÓN: VENTAS (pedidos pagados) ----
    if (ventasEnCartera && ventasEnCartera.length > 0) {
        lista.innerHTML += `
        <div style="margin-bottom:8px;">
            <h3 style="color:var(--accent); font-size:0.95rem; letter-spacing:0.05em;
                       text-transform:uppercase; border-bottom:1px solid var(--border);
                       padding-bottom:6px; margin-bottom:10px;">
                🛒 Pedidos por WhatsApp (pagados)
            </h3>
        </div>`;

        ventasEnCartera.forEach(venta => {
            const fg = encodeURIComponent(venta.fecha_grupo || '');
            const cl = venta.cliente.replace(/'/g, "\\'");
            const mp = venta.metodo_pago.replace(/'/g, "\\'");
            lista.innerHTML += `
            <div class="inventario-item" style="border-left: 4px solid #22c55e;">
                <div class="inventario-info">
                    <strong>${venta.cliente}</strong>
                    <span style="color:#22c55e; font-weight:bold;">
                        $${Number.parseFloat(venta.monto_total).toFixed(2)}
                    </span>
                </div>
                <div class="inventario-detalles">
                    <span>📊 ✅ Pagado</span>
                    <span>🚚 Domicilio Pendiente</span>
                    <span>📝 Pago realizado por ${etiquetaMetodoPago(venta.metodo_pago)}</span>
                    <span>📦 ${venta.productos}</span>
                    <small>📅 ${venta.fecha_formato}</small>
                </div>
                <div class="inventario-acciones">
                    <button class="btn-editar"
                        onclick="abrirModalWSP('${cl}', '${mp}', '${venta.fecha_grupo || ''}', '${venta.fecha_formato}', ${Number.parseFloat(venta.monto_total).toFixed(2)}, '${venta.productos.replace(/'/g,"\\'")}')">
                        ✏️ Editar
                    </button>
                    <button class="btn-eliminar"
                        onclick="eliminarPedidoWSP('${cl}', '${mp}', '${venta.fecha_grupo || ''}')">
                        🗑️ Eliminar
                    </button>
                </div>
            </div>`;
        });
    }

    // ---- SECCIÓN: CUENTAS MANUALES ----
    if (datos.length === 0 && (!ventasEnCartera || ventasEnCartera.length === 0)) {
        lista.innerHTML = `<div class="lista-vacia">No hay cuentas por cobrar registradas</div>`;
        return;
    }

    if (datos.length > 0) {
        lista.innerHTML += `
        <div style="margin:16px 0 8px;">
            <h3 style="color:var(--muted); font-size:0.95rem; letter-spacing:0.05em;
                       text-transform:uppercase; border-bottom:1px solid var(--border);
                       padding-bottom:6px; margin-bottom:10px;">
                📋 Cuentas manuales
            </h3>
        </div>`;

        datos.forEach(item => {
            const color = colorEstado(item.estado);
            lista.innerHTML += `
            <div class="inventario-item" style="border-left: 4px solid ${color};">
                <div class="inventario-info">
                    <strong>${item.cliente}</strong>
                    <span style="color:${color}; font-weight:bold;">
                        $${Number.parseFloat(item.monto).toFixed(2)}
                    </span>
                </div>
                <div class="inventario-detalles">
                    <span>📅 Vence: ${item.fecha_vencimiento}</span>
                    <span>📊 ${etiquetaEstado(item.estado)}</span>
                    <span>🏷️ ${etiquetaTipo(item.tipo_deuda)}</span>
                    ${item.telefono ? `<span>📞 ${item.telefono}</span>` : ""}
                    <span>📝 ${item.descripcion}</span>
                    ${item.observaciones ? `<span>💬 ${item.observaciones}</span>` : ""}
                    <small>${item.fecha_registro}</small>
                </div>
                <div class="inventario-acciones">
                    <button class="btn-editar" onclick="editarCuenta(${item.id})">
                        ✏️ Editar
                    </button>
                    <button class="btn-eliminar" onclick="eliminarCuenta(${item.id})">
                        🗑️ Eliminar
                    </button>
                </div>
            </div>`;
        });
    }
}

// ===============================
// GUARDAR / EDITAR
// ===============================
document.getElementById("carteraForm").addEventListener("submit", async function(e){
    e.preventDefault();

    const datos = {
        cliente:          document.getElementById("clienteCartera").value.trim(),
        monto:            Number.parseFloat(document.getElementById("monto").value),
        fecha_vencimiento:document.getElementById("fechaVencimiento").value,
        estado:           document.getElementById("estado").value,
        tipo_deuda:       document.getElementById("tipoDeuda").value,
        telefono:         document.getElementById("telefonoCliente").value.trim(),
        descripcion:      document.getElementById("descripcion").value.trim(),
        observaciones:    document.getElementById("observacionesCartera").value.trim()
    };

    if (Number.isNaN(Number(datos.monto))) { alert("Ingrese un monto válido"); return; }

    const editId = document.getElementById("editIndexCartera").value;

    if (editId !== "-1") datos.id = editId;

    const method = editId !== "-1" ? "PUT" : "POST";

    try {
        const response = await fetch(API_URL, {
            method,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(datos)
        });

        const result = JSON.parse(await response.text());

        if (result.success) {
            alert(editId !== "-1" ? "✅ Cuenta actualizada" : "✅ Cuenta agregada");
            document.getElementById("carteraForm").reset();
            cancelarEdicion();
            await cargarCartera();
        } else {
            alert("❌ Error: " + (result.error || "Error desconocido"));
        }
    } catch (error) {
        alert("❌ Error de conexión con el servidor");
    }
});

// ===============================
// EDITAR
// ===============================
function editarCuenta(id){
    const item = cartera.find(c => c.id == id);
    if(!item) return;

    document.getElementById("editIndexCartera").value     = item.id;
    document.getElementById("clienteCartera").value       = item.cliente;
    document.getElementById("monto").value                = item.monto;
    document.getElementById("fechaVencimiento").value     = item.fecha_vencimiento;
    document.getElementById("estado").value               = item.estado;
    document.getElementById("tipoDeuda").value            = item.tipo_deuda;
    document.getElementById("telefonoCliente").value      = item.telefono;
    document.getElementById("descripcion").value          = item.descripcion;
    document.getElementById("observacionesCartera").value = item.observaciones;

    document.getElementById("formTituloCartera").textContent         = "Editar Cuenta";
    document.getElementById("submitButtonCartera").textContent       = "💾 Guardar Cambios";
    document.getElementById("cancelEditButtonCartera").style.display = "inline-block";

    window.scrollTo({ top: 0, behavior: "smooth" });
}

// ===============================
// CANCELAR EDICIÓN
// ===============================
function cancelarEdicion(){
    document.getElementById("carteraForm").reset();
    document.getElementById("editIndexCartera").value                = "-1";
    document.getElementById("formTituloCartera").textContent         = "Nueva Cuenta por Cobrar";
    document.getElementById("submitButtonCartera").textContent       = "➕ Agregar a Cartera";
    document.getElementById("cancelEditButtonCartera").style.display = "none";
}

document.getElementById("cancelEditButtonCartera").addEventListener("click", cancelarEdicion);

// ===============================
// ELIMINAR
// ===============================
async function eliminarCuenta(id){
    if(!confirm("¿Eliminar esta cuenta?")) return;
    try {
        const result = JSON.parse(
            await (await fetch(`${API_URL}?id=${id}`, { method: "DELETE" })).text()
        );
        if(result.success){ alert("✅ Eliminado"); await cargarCartera(); }
        else alert("❌ Error eliminando");
    } catch(e){ alert("❌ Error eliminando"); }
}

// ===============================
// ESTADÍSTICAS
// ===============================
function actualizarEstadisticas(){
    let total = 0, pendientes = 0, vencidos = 0, pagadosHoy = 0;

    // Cuentas manuales
    cartera.forEach(item => {
        total += Number.parseFloat(item.monto);
        if(item.estado === "pendiente") pendientes++;
        if(item.estado === "vencido")   vencidos++;
        if(item.estado === "pagado")    pagadosHoy += Number.parseFloat(item.monto);
    });

    // Ventas (pedidos pagados por WhatsApp)
    if (ventasEnCartera) {
        ventasEnCartera.forEach(v => {
            pagadosHoy += Number.parseFloat(v.monto_total);
        });
    }

    document.getElementById("totalPorCobrar").textContent  = `$${total.toFixed(2)}`;
    document.getElementById("totalPendientes").textContent = pendientes;
    document.getElementById("totalVencidos").textContent   = vencidos;
    document.getElementById("pagadosHoy").textContent      = `$${pagadosHoy.toFixed(2)}`;
}

// ===============================
// FILTROS
// ===============================
function aplicarFiltrosCartera(){
    const estado = document.getElementById("filtroEstado").value;
    const tipo   = document.getElementById("filtroTipo").value;
    let filtrados = cartera;
    if(estado) filtrados = filtrados.filter(i => i.estado     === estado);
    if(tipo)   filtrados = filtrados.filter(i => i.tipo_deuda === tipo);
    mostrarCartera(filtrados);
}

function limpiarFiltrosCartera(){
    document.getElementById("filtroEstado").value = "";
    document.getElementById("filtroTipo").value   = "";
    mostrarCartera();
}

// ===============================
// EXPORTAR
// ===============================
function exportarCartera(){
    let texto = "REPORTE CARTERA\n\n";
    cartera.forEach(item => {
        texto += `Cliente: ${item.cliente}\nMonto: ${item.monto}\nEstado: ${item.estado}\nTipo: ${item.tipo_deuda}\n-------------------------\n`;
    });
    // Web: descarga el archivo. APK: lo guarda y abre "Compartir"
    window.guardarArchivoTexto("reporte_cartera.txt", texto)
        .catch(() => alert("❌ No se pudo exportar el reporte"));
}

// ===============================
// INICIAR
// ===============================
document.addEventListener("DOMContentLoaded", cargarCartera);

// ===============================
// MODAL EDICIÓN PEDIDO WSP
// ===============================
let _wspEditing = {};

function abrirModalWSP(cliente, metodo_pago, fecha_grupo, fecha_formato, monto, productos) {
    _wspEditing = { cliente_original: cliente, metodo_pago_original: metodo_pago, fecha_grupo };

    // Crear modal si no existe
    let modal = document.getElementById("modalWSP");
    if (!modal) {
        modal = document.createElement("div");
        modal.id = "modalWSP";
        modal.style.cssText = `
            position:fixed; inset:0; background:rgba(0,0,0,0.6);
            display:flex; align-items:center; justify-content:center; z-index:9999;`;
        modal.innerHTML = `
        <div style="background:var(--surface,#1e1e2e); border:1px solid var(--border,#333);
                    border-radius:12px; padding:28px; width:90%; max-width:460px; color:var(--text,#fff);">
            <h3 style="margin:0 0 18px; font-size:1.05rem;">✏️ Editar pedido por WhatsApp</h3>

            <div style="margin-bottom:14px;">
                <p style="margin:0 0 12px; font-size:0.82rem; color:var(--muted,#888);">
                    📦 <span id="wspProductos"></span><br>
                    📅 <span id="wspFecha"></span> &nbsp;|&nbsp; 💰 $<span id="wspMonto"></span>
                </p>
            </div>

            <div style="display:flex; flex-direction:column; gap:12px;">
                <div>
                    <label style="font-size:0.82rem; color:var(--muted,#888); display:block; margin-bottom:4px;">👤 Nombre del cliente</label>
                    <input id="wspCliente" type="text"
                           style="width:100%; padding:8px 10px; border-radius:8px;
                                  border:1px solid var(--border,#333); background:var(--bg,#12121a);
                                  color:var(--text,#fff); font-size:0.9rem; box-sizing:border-box;">
                </div>
                <div>
                    <label style="font-size:0.82rem; color:var(--muted,#888); display:block; margin-bottom:4px;">💳 Método de pago</label>
                    <select id="wspMetodoPago"
                            style="width:100%; padding:8px 10px; border-radius:8px;
                                   border:1px solid var(--border,#333); background:var(--bg,#12121a);
                                   color:var(--text,#fff); font-size:0.9rem;">
                        <option value="efectivo">Efectivo</option>
                        <option value="tarjeta">Tarjeta</option>
                        <option value="transferencia">Transferencia</option>
                        <option value="nequi">Nequi</option>
                        <option value="daviplata">Daviplata</option>
                        <option value="whatsapp">WhatsApp</option>
                        <option value="online">Online</option>
                    </select>
                </div>
                <div>
                    <label style="font-size:0.82rem; color:var(--muted,#888); display:block; margin-bottom:4px;">💬 Observaciones</label>
                    <textarea id="wspObservaciones" rows="2"
                              style="width:100%; padding:8px 10px; border-radius:8px;
                                     border:1px solid var(--border,#333); background:var(--bg,#12121a);
                                     color:var(--text,#fff); font-size:0.9rem; resize:vertical; box-sizing:border-box;"
                              placeholder="Notas del pedido..."></textarea>
                </div>
            </div>

            <div style="display:flex; gap:10px; margin-top:20px; justify-content:flex-end;">
                <button onclick="cerrarModalWSP()"
                        style="padding:8px 18px; border-radius:8px; border:1px solid var(--border,#333);
                               background:transparent; color:var(--text,#fff); cursor:pointer; font-size:0.88rem;">
                    ❌ Cancelar
                </button>
                <button onclick="guardarEdicionWSP()"
                        style="padding:8px 18px; border-radius:8px; border:none;
                               background:#f97316; color:#fff; cursor:pointer; font-size:0.88rem; font-weight:600;">
                    💾 Guardar cambios
                </button>
            </div>
        </div>`;
        document.body.appendChild(modal);

        // Cerrar al hacer clic fuera
        modal.addEventListener("click", function(e) {
            if (e.target === modal) cerrarModalWSP();
        });
    }

    // Rellenar datos actuales
    document.getElementById("wspProductos").textContent  = productos;
    document.getElementById("wspFecha").textContent      = fecha_formato;
    document.getElementById("wspMonto").textContent      = Number.parseFloat(monto).toFixed(2);
    document.getElementById("wspCliente").value          = cliente;
    document.getElementById("wspMetodoPago").value       = metodo_pago;
    document.getElementById("wspObservaciones").value    = "";

    modal.style.display = "flex";
}

function cerrarModalWSP() {
    const modal = document.getElementById("modalWSP");
    if (modal) modal.style.display = "none";
    _wspEditing = {};
}

async function guardarEdicionWSP() {
    const cliente_nuevo     = document.getElementById("wspCliente").value.trim();
    const metodo_pago_nuevo = document.getElementById("wspMetodoPago").value;
    const observaciones     = document.getElementById("wspObservaciones").value.trim();

    if (!cliente_nuevo) { alert("El nombre del cliente no puede estar vacío"); return; }

    try {
        const res = await fetch(VENTAS_API, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                cliente_original:    _wspEditing.cliente_original,
                metodo_pago_original: _wspEditing.metodo_pago_original,
                fecha_grupo:         _wspEditing.fecha_grupo,
                cliente_nuevo,
                metodo_pago_nuevo,
                observaciones
            })
        });
        const result = await res.json();
        if (result.success) {
            alert("✅ Pedido actualizado");
            cerrarModalWSP();
            await cargarCartera();
        } else {
            alert("❌ Error: " + (result.error || "Error desconocido"));
        }
    } catch (e) {
        alert("❌ Error de conexión");
    }
}

async function eliminarPedidoWSP(cliente, metodo_pago, fecha_grupo) {
    if (!confirm(`¿Eliminar el pedido de "${cliente}"?\nEsta acción borrará todas las ventas de ese pedido.`)) return;

    const params = new URLSearchParams({
        action:      "eliminar_grupo",
        cliente,
        metodo_pago,
        fecha_grupo
    });

    try {
        const res = await fetch(`${VENTAS_API}?${params.toString()}`, { method: "DELETE" });
        const result = await res.json();
        if (result.success) {
            alert("✅ Pedido eliminado");
            await cargarCartera();
        } else {
            alert("❌ Error: " + (result.error || "Error desconocido"));
        }
    } catch (e) {
        alert("❌ Error de conexión");
    }
}
