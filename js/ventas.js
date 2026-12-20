const API = "php/ventas_api.php";

let ventas = [];

// ===============================
// VALIDACIÓN DE CAMPOS DE VENTAS
// ===============================
const RE_NOMBRE_CLIENTE = /^[A-Za-zÀ-ÖØ-öø-ÿ\s'.-]{2,100}$/;
const RE_NOMBRE_PRODUCTO = /^[A-Za-zÀ-ÖØ-öø-ÿ0-9\s'.-]{2,100}$/;

function validarDatosVenta(datos) {
    const errores = [];

    // Validar cliente
    if (!datos.cliente || datos.cliente.length < 2) {
        errores.push("👤 El nombre del cliente debe tener al menos 2 caracteres");
    } else if (datos.cliente.length > 100) {
        errores.push("👤 El nombre del cliente no puede superar 100 caracteres");
    } else if (!RE_NOMBRE_CLIENTE.test(datos.cliente)) {
        errores.push("👤 El cliente solo puede contener letras, espacios y los caracteres: ' . -");
    }

    // Validar producto
    if (!datos.producto || datos.producto.length < 2) {
        errores.push("📦 El nombre del producto debe tener al menos 2 caracteres");
    } else if (datos.producto.length > 100) {
        errores.push("📦 El nombre del producto no puede superar 100 caracteres");
    } else if (!RE_NOMBRE_PRODUCTO.test(datos.producto)) {
        errores.push("📦 El producto solo puede contener letras, números, espacios y: ' . -");
    }

    // Validar cantidad
    if (Number.isNaN(Number(datos.cantidad)) || datos.cantidad <= 0) {
        errores.push("🔢 La cantidad debe ser un número mayor a 0");
    } else if (datos.cantidad > 10000) {
        errores.push("🔢 La cantidad no puede superar 10,000 unidades");
    }

    // Validar precio unitario
    if (Number.isNaN(Number(datos.precio_unitario)) || datos.precio_unitario <= 0) {
        errores.push("💰 El precio unitario debe ser un número mayor a 0");
    } else if (datos.precio_unitario > 9999999) {
        errores.push("💰 El precio unitario no puede superar $9,999,999");
    }

    // Validar total
    if (Number.isNaN(Number(datos.total)) || datos.total <= 0) {
        errores.push("💵 El total debe ser un número mayor a 0");
    } else if (datos.total > 99999999) {
        errores.push("💵 El total no puede superar $99,999,999");
    }

    // Validar tipo de venta
    const tiposValidos = ['local', 'domicilio', 'pedido', 'online'];
    if (!tiposValidos.includes(datos.tipo_venta)) {
        errores.push("🏪 Tipo de venta no válido");
    }

    // Validar método de pago
    const metodosValidos = ['efectivo', 'tarjeta', 'transferencia', 'nequi', 'daviplata'];
    if (!metodosValidos.includes(datos.metodo_pago)) {
        errores.push("💳 Método de pago no válido");
    }

    // Validar observaciones (opcional)
    if (datos.observaciones && datos.observaciones.length > 500) {
        errores.push("📝 Las observaciones no pueden superar 500 caracteres");
    }

    return errores;
}

// ===============================
// CARGAR CLIENTES PARA DATALIST
// ===============================
async function cargarClientes() {
    try {
        const res    = await fetch('php/usuarios_api.php?action=listar');
        const result = await res.json();
        if (!result.success) return;

        const datalist = document.getElementById('listaClientes');
        datalist.innerHTML = '';
        result.usuarios.forEach(u => {
            const opt   = document.createElement('option');
            opt.value   = u.nombre_display;
            opt.dataset.usuario = u.usuario;
            datalist.appendChild(opt);
        });
    } catch(err) {
        console.warn('No se pudieron cargar los clientes:', err);
    }
}

// ===============================
// CARGAR PRODUCTOS DESDE RECETAS (vía ventas_api)
// JOIN entre recetas e inventario hecho en el servidor
// ===============================
async function cargarProductos(valorActual = '') {
    try {
        const res      = await fetch(`${API}?action=productos`);
        const productos = await res.json();
        const select   = document.getElementById('producto');

        const opcionVacia = '<option value="">Seleccionar producto...</option>';

        if (!productos || productos.length === 0) {
            select.innerHTML = opcionVacia +
                '<option value="" disabled>— Agrega recetas primero —</option>';
            return;
        }

        let opciones = opcionVacia;
        productos.forEach(p => {
            const sel     = p.nombre_producto === valorActual ? 'selected' : '';
            // Mostrar cuántos ingredientes tiene como tooltip
            const precio = Number.parseFloat(p.precio) || 0;
            const etiqueta = p.tipo === 'envasado' ? `🥤 ${p.nombre_producto} (${p.stock} disp.)` : p.nombre_producto;
            opciones += `<option value="${p.nombre_producto}" ${sel} data-precio="${precio}"
                          ${p.tipo === 'envasado' && p.stock <= 0 ? 'disabled' : ''}
                          title="${p.ingredientes}">${etiqueta}</option>`;
        });
        select.innerHTML = opciones;

    } catch (err) {
        console.warn('No se pudieron cargar los productos:', err);
    }
}

// ===============================
// CALCULAR TOTAL AUTOMÁTICO
// ===============================
function calcularTotal() {
    const cantidad = Number.parseFloat(document.getElementById('cantidadVenta').value) || 0;
    const precio   = Number.parseFloat(document.getElementById('precioUnitario').value) || 0;
    document.getElementById('totalVenta').value = (cantidad * precio).toFixed(2);
}

// ===============================
// TEXTOS
// ===============================
function obtenerTipoVentaTexto(tipo) {
    const tipos = {
        local:     '🏠 Venta en Local',
        domicilio: '🚚 Domicilio',
        pedido:    '📞 Pedido por Teléfono',
        online:    '🌐 Venta Online'
    };
    return tipos[tipo] || tipo;
}

function obtenerMetodoPagoTexto(metodo) {
    const metodos = {
        efectivo:      '💵 Efectivo',
        tarjeta:       '💳 Tarjeta',
        transferencia: '🏦 Transferencia',
        nequi:         '📱 Nequi',
        daviplata:     '📱 Daviplata'
    };
    return metodos[metodo] || metodo;
}

// ===============================
// CARGAR Y MOSTRAR VENTAS
// ===============================
async function mostrarVentas(ventasFiltradas = null) {
    try {
        const res    = await fetch(API);
        ventas       = await res.json();
        const lista  = document.getElementById('listaVentas');
        lista.innerHTML = '';

        const ventasAMostrar = ventasFiltradas || ventas;

        if (ventasAMostrar.length === 0) {
            lista.innerHTML = `<div class="lista-vacia">No hay ventas registradas</div>`;
            actualizarEstadisticas(ventas);
            return;
        }

        ventasAMostrar.forEach(venta => {
            lista.innerHTML += `
            <div class="inventario-item">

                <div class="inventario-info">
                    <strong>${venta.cliente}</strong>
                    <span style="font-weight:bold; color:#22c55e;">
                        $${Number.parseFloat(venta.total).toFixed(2)}
                    </span>
                </div>

                <div class="inventario-detalles">
                    <span>📦 ${venta.producto}</span>
                    <span>🔢 ${venta.cantidad} unidades</span>
                    <span>💰 $${Number.parseFloat(venta.precio_unitario).toFixed(2)} c/u</span>
                    <span>🏪 ${obtenerTipoVentaTexto(venta.tipo_venta)}</span>
                    <span>💳 ${obtenerMetodoPagoTexto(venta.metodo_pago)}</span>
                    ${venta.observaciones ? `<span>📝 ${venta.observaciones}</span>` : ''}
                    <small>📅 ${venta.fecha_formato || venta.fecha || '—'}</small>
                </div>

                <div class="inventario-acciones">
                    <button class="btn-editar" onclick="editarVenta(${venta.id})">
                        ✏️ Editar
                    </button>
                    <button class="btn-eliminar" onclick="eliminarVenta(${venta.id})">
                        🗑️ Eliminar
                    </button>
                </div>

            </div>`;
        });

        actualizarEstadisticas(ventas);

    } catch(error) {
        console.error(error);
        alert("❌ Error cargando ventas");
    }
}

// ===============================
// EDITAR VENTA
// ===============================
function editarVenta(id) {
    const venta = ventas.find(v => v.id == id);
    if (!venta) return;

    document.getElementById('editIndexVenta').value     = venta.id;
    document.getElementById('cliente').value            = venta.cliente;
    document.getElementById('cantidadVenta').value      = venta.cantidad;
    document.getElementById('precioUnitario').value     = venta.precio_unitario;
    document.getElementById('totalVenta').value         = venta.total;
    document.getElementById('tipoVenta').value          = venta.tipo_venta;
    document.getElementById('metodoPago').value         = venta.metodo_pago;
    document.getElementById('observacionesVenta').value = venta.observaciones;

    // Recargar el select de productos y preseleccionar el de esta venta
    void cargarProductos(venta.producto);

    document.getElementById('formTituloVenta').textContent        = '✏️ Editar Venta';
    document.getElementById('submitButtonVenta').textContent      = '💾 Guardar Cambios';
    document.getElementById('cancelEditButtonVenta').style.display = 'inline-block';

    window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ===============================
// CANCELAR EDICIÓN
// ===============================
function cancelarEdicionVenta() {
    document.getElementById('ventaForm').reset();
    document.getElementById('totalVenta').value                    = '';
    document.getElementById('editIndexVenta').value                = '-1';
    document.getElementById('formTituloVenta').textContent         = 'Nueva Venta';
    document.getElementById('submitButtonVenta').textContent       = '➕ Registrar Venta';
    document.getElementById('cancelEditButtonVenta').style.display = 'none';
}

// ===============================
// ELIMINAR VENTA
// ===============================
async function eliminarVenta(id) {
    if (!confirm('¿Eliminar venta?')) return;
    try {
        await fetch(`${API}?id=${id}`, { method: 'DELETE' });
        alert('✅ Venta eliminada');
        await mostrarVentas();
    } catch(error) {
        alert('❌ Error eliminando venta');
    }
}

// ===============================
// ESTADÍSTICAS
// ===============================
function fechaLocalStr(date) {
    // Devuelve "YYYY-MM-DD" en hora LOCAL del dispositivo (no UTC)
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

function actualizarEstadisticas(todasLasVentas) {

    const hoy        = new Date();
    const hoyStr     = fechaLocalStr(hoy);          // "YYYY-MM-DD" local
    const mesActual  = hoy.getMonth() + 1;
    const anioActual = hoy.getFullYear();

    // Obtener fecha de la venta siempre en local (fecha_solo viene del servidor como "YYYY-MM-DD")
    function getFechaSolo(v) {
        return v.fecha_solo || (v.fecha ? v.fecha.slice(0, 10) : '');
    }

    // Total vendido HOY
    let totalHoy = 0;
    todasLasVentas.forEach(v => {
        if (getFechaSolo(v) === hoyStr) {
            totalHoy += Number.parseFloat(v.total) || 0;
        }
    });

    // Ventas del MES actual
    const ventasMes = todasLasVentas.filter(v => {
        const f = getFechaSolo(v);
        if (!f) return false;
        // Parsear como fecha local añadiendo T00:00:00 para evitar offset UTC
        const d = new Date(f + 'T00:00:00');
        return d.getMonth() + 1 === mesActual && d.getFullYear() === anioActual;
    });

    let totalMes = 0;
    ventasMes.forEach(v => { totalMes += Number.parseFloat(v.total) || 0; });

    // Método más usado
    const metodos = {};
    todasLasVentas.forEach(v => {
        if (v.metodo_pago) metodos[v.metodo_pago] = (metodos[v.metodo_pago] || 0) + 1;
    });
    let popular = '-', max = 0;
    for (let m in metodos) { if (metodos[m] > max) { max = metodos[m]; popular = m; } }

    document.getElementById('totalHoy').textContent      = `$${totalHoy.toFixed(2)}`;
    document.getElementById('ventasMes').textContent     = `${ventasMes.length} ventas · $${totalMes.toFixed(2)}`;
    document.getElementById('metodoPopular').textContent = obtenerMetodoPagoTexto(popular);
}

// ===============================
// FILTROS
// ===============================
async function aplicarFiltros() {
    const desde    = document.getElementById('filtroFechaDesde').value; // "YYYY-MM-DD" o ""
    const hasta    = document.getElementById('filtroFechaHasta').value;
    const filtroTipo = document.getElementById('filtroTipo').value;

    const res  = await fetch(API);
    let data   = await res.json();

    if (desde) {
        data = data.filter(v => {
            const f = v.fecha_solo || (v.fecha ? v.fecha.slice(0, 10) : '');
            return f >= desde;
        });
    }
    if (hasta) {
        data = data.filter(v => {
            const f = v.fecha_solo || (v.fecha ? v.fecha.slice(0, 10) : '');
            return f <= hasta;
        });
    }
    if (filtroTipo) data = data.filter(v => v.tipo_venta === filtroTipo);

    void mostrarVentas(data);
}

function limpiarFiltros() {
    document.getElementById('filtroFechaDesde').value = '';
    document.getElementById('filtroFechaHasta').value = '';
    document.getElementById('filtroTipo').value       = '';
    void mostrarVentas();
}

// ===============================
// INICIAR
// ===============================
document.addEventListener('DOMContentLoaded', function() {

    // Los permisos los valida el servidor (requiereRol en php/ventas_api.php)

    document.getElementById('cantidadVenta').addEventListener('input', calcularTotal);

    // Al elegir un producto se propone su precio de venta configurado (se puede cambiar)
    document.getElementById('producto').addEventListener('change', function () {
        const precio = Number.parseFloat(this.selectedOptions[0]?.dataset.precio) || 0;
        if (precio > 0) {
            document.getElementById('precioUnitario').value = precio;
            calcularTotal();
        }
    });
    document.getElementById('precioUnitario').addEventListener('input', calcularTotal);

    // Cargar productos desde recetas
    void cargarProductos();

    // Cargar clientes para datalist
    void cargarClientes();

    // Botón cancelar edición
    document.getElementById('cancelEditButtonVenta')
        .addEventListener('click', cancelarEdicionVenta);

    // Registrar / Editar venta
    document.getElementById('ventaForm').addEventListener('submit', async function(e) {
        e.preventDefault();

        const editId   = document.getElementById('editIndexVenta').value;
        const cantidad = Number.parseInt(document.getElementById('cantidadVenta').value);
        const precio   = Number.parseFloat(document.getElementById('precioUnitario').value);

        const venta = {
            cliente:         document.getElementById('cliente').value.trim(),
            producto:        document.getElementById('producto').value.trim(),
            cantidad,
            precio_unitario: precio,
            total:           cantidad * precio,
            tipo_venta:      document.getElementById('tipoVenta').value,
            metodo_pago:     document.getElementById('metodoPago').value,
            observaciones:   document.getElementById('observacionesVenta').value.trim()
        };

        if (editId !== '-1') venta.id = editId;

        // Validar datos de la venta
        const errores = validarDatosVenta(venta);
        if (errores.length > 0) {
            alert('❌ Errores de validación:\n\n' + errores.join('\n'));
            return;
        }

        try {
            const response = await fetch(API, {
                method: editId !== '-1' ? 'PUT' : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(venta)
            });

            const result = await response.json();

            if (result.success || result.mensaje) {
                // El servidor descuenta el stock de la receta al registrar la venta
                alert(editId !== '-1' ? '✅ Venta actualizada' : '✅ Venta registrada');
                cancelarEdicionVenta();
                await mostrarVentas();
            } else {
                alert('❌ Error: ' + (result.error || 'Error desconocido'));
            }

        } catch(error) {
            alert('❌ Error registrando venta');
        }
    });

    void mostrarVentas();
});
