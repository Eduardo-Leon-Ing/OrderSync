const API = "php/inventario_api.php";

let inventario     = [];
let esAdmin        = false;

const ETIQUETAS_UNIDAD_RECETA = {
    unidad:   'unidad(es)',
    kg:       'kg',
    medio_kg: 'medio kilo',
    libra:    'libra',
    g:        'g',
    l:        'l',
    medio_l:  'medio litro',
    ml:       'ml',
    paquete:  'paquete',
    lata:     'lata'
};

function etiquetaUnidadReceta(codigo) {
    return ETIQUETAS_UNIDAD_RECETA[codigo] || codigo || '';
}

async function mostrarInventario() {
    try {
        const res = await fetch(API);
        if (!res.ok) throw new Error("Error en servidor");

        inventario = await res.json();
        filtrarInventario();

    } catch (error) {
        console.error("Error cargando inventario:", error);
        document.getElementById('listaInventario').innerHTML =
            `<div class="lista-vacia">Error al cargar los datos</div>`;
    }
}

// ══════════════════════════════════════════════════════
// CU003: Consultar cantidad disponible (búsqueda + filtro)
// ══════════════════════════════════════════════════════
function filtrarInventario() {
    const texto = (document.getElementById('buscarInv')?.value || '').trim().toLowerCase();
    const cat   = document.getElementById('filtroCategoriaInv')?.value || '';

    const filtrado = (inventario || []).filter(item => {
        const nombre    = (item.ingrediente || '').toLowerCase();
        const categoria = (item.categoria   || '').toLowerCase();
        const coincideTexto = !texto || nombre.includes(texto) || categoria.includes(texto);
        const coincideCat   = !cat   || categoria === cat;
        return coincideTexto && coincideCat;
    });

    renderResumen(filtrado);
    renderLista(filtrado);
}

function renderResumen(lista) {
    const el = document.getElementById('invResumen');
    if (!el) return;
    const total    = lista.length;
    const bajo     = lista.filter(i => {
        const c  = Number.parseFloat(i.cantidad) || 0;
        const cr = Number.parseFloat(i.cantidad_receta) || 0;
        return cr > 0 && c < cr;
    }).length;
    el.innerHTML = `
        <span>📦 <strong>${total}</strong> ítem${total===1?'':'s'} encontrado${total===1?'':'s'}</span>
        <span class="${bajo>0?'r-bajo':''}">${bajo>0?'🔴':'🟢'} <strong>${bajo}</strong> con stock bajo</span>
    `;
}

function renderLista(lista) {
    const el = document.getElementById('listaInventario');
    el.innerHTML = '';

    if (!lista || lista.length === 0) {
        el.innerHTML = '<div class="lista-vacia">No se encontraron ingredientes con ese criterio de búsqueda</div>';
        return;
    }

    lista.forEach(item => {
        const cantidad       = Number.parseFloat(item.cantidad)         || 0;
        const cantReceta     = Number.parseFloat(item.cantidad_receta)  || 0;
        const unidadReceta   = etiquetaUnidadReceta(item.unidad_receta);
        const precio         = Number.parseFloat(item.precio)           || 0;
        const acumulado      = Number.parseFloat(item.acumulado)        || 0;
        const stockBajo      = cantReceta > 0 && cantidad < cantReceta;

        el.innerHTML += `
        <div class="inventario-item ${stockBajo ? 'stock-bajo' : ''}">
            <div class="inventario-info">
                <strong>${item.ingrediente || 'Sin nombre'}</strong>
                <span class="stock-status">
                    ${stockBajo ? '🔴 STOCK BAJO' : '🟢 STOCK OK'}
                </span>
            </div>
            <div class="inventario-detalles">
                <span>📁 ${item.categoria ? item.categoria.toUpperCase() : 'Sin categoría'}</span>
                <span>📦 Cantidad actual: <strong>${cantidad} ${item.unidad || ''}</strong></span>
                ${item.bebida ? '<span>🥤 Bebida envasada · se vende por unidad</span>' : `<span>🍽️ Uso por receta: ${cantReceta} ${unidadReceta}</span>`}
                <span>💰 Precio: $${precio.toFixed(2)}</span>
                <span>📊 Total acumulado: $${acumulado.toFixed(2)}</span>
                ${item.proveedor       ? `<span>🏢 ${item.proveedor}</span>`       : ''}
                ${item.fecha_caducidad ? `<span>📅 ${item.fecha_caducidad}</span>` : ''}
                ${item.observaciones   ? `<span>📝 ${item.observaciones}</span>`   : ''}
            </div>
            <div class="inventario-acciones">
                ${item.bebida
                    ? (esAdmin ? '<a href="gestion-bebidas.html" class="btn-editar" style="text-decoration:none;">🥤 Administrar en Bebidas</a>' : '')
                    : esAdmin ? `
                <button class="btn-editar"   onclick="editarIngrediente(${item.id})">✏️ Editar</button>
                <button class="btn-eliminar" onclick="eliminarIngrediente(${item.id})">🗑️ Eliminar</button>
                ` : '<span style="color:#aaa;font-size:0.85em;">🔒 Solo admin puede editar</span>'}
            </div>
        </div>`;
    });
}

function editarIngrediente(id) {
    if (!esAdmin) { alert('🔒 Solo el administrador puede editar el inventario'); return; }

    const item = inventario.find(i => i.id == id);
    if (!item) return;

    document.getElementById('editIndex').value         = item.id;
    document.getElementById('categoria').value         = item.categoria       || '';
    document.getElementById('ingrediente').value       = item.ingrediente     || '';
    document.getElementById('cantidad').value          = item.cantidad        || 0;
    document.getElementById('unidadMedida').value      = item.unidad          || '';
    document.getElementById('precio').value            = item.precio          || 0;
    document.getElementById('proveedor').value         = item.proveedor       || '';
    document.getElementById('fechaCaducidad').value    = item.fecha_caducidad || '';
    document.getElementById('observacionesInv').value  = item.observaciones   || '';

    document.getElementById('formTitulo').textContent         = '✏️ Editar Ingrediente';
    document.getElementById('submitButton').textContent       = '💾 Guardar Cambios';
    document.getElementById('cancelEditButton').style.display = 'inline-block';

    // Al editar, ocultar "Cantidad en Receta" / "Unidad de Medida Receta" (no se cambian desde edición)
    const filaRecetaInv = document.getElementById('filaRecetaInv');
    document.getElementById('stockMinimo').removeAttribute('required');
    document.getElementById('unidadReceta').removeAttribute('required');
    filaRecetaInv.style.display = 'none';

    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function cancelarEdicion() {
    document.getElementById('inventarioForm').reset();
    document.getElementById('editIndex').value                = '-1';
    document.getElementById('formTitulo').textContent         = 'Agregar Ingrediente';
    document.getElementById('submitButton').textContent       = '➕ Agregar al Inventario';
    document.getElementById('cancelEditButton').style.display = 'none';

    const filaRecetaInv = document.getElementById('filaRecetaInv');
    document.getElementById('stockMinimo').setAttribute('required', 'required');
    document.getElementById('unidadReceta').setAttribute('required', 'required');
    filaRecetaInv.style.display = '';
}

// ══════════════════════════════════════════════════════
// VALIDACIÓN DE CAMPOS DE INVENTARIO
// ══════════════════════════════════════════════════════
const RE_NOMBRE_INGREDIENTE = /^[A-Za-zÀ-ÖØ-öø-ÿ0-9\s'.-]{2,100}$/;
const RE_PROVEEDOR = /^[A-Za-zÀ-ÖØ-öø-ÿ0-9\s&'.,()-]{2,100}$/;

function validarDatosInventario(datos) {
    const errores = [];

    // Validar ingrediente
    if (!datos.ingrediente || datos.ingrediente.length < 2) {
        errores.push("📦 El nombre del ingrediente debe tener al menos 2 caracteres");
    } else if (datos.ingrediente.length > 100) {
        errores.push("📦 El nombre del ingrediente no puede superar 100 caracteres");
    } else if (!RE_NOMBRE_INGREDIENTE.test(datos.ingrediente)) {
        errores.push("📦 El ingrediente solo puede contener letras, números, espacios y los caracteres: ' . -");
    }

    // Validar categoría
    if (!datos.categoria || datos.categoria.trim().length === 0) {
        errores.push("📁 Debes seleccionar una categoría");
    }

    // Validar cantidad
    if (Number.isNaN(Number(datos.cantidad)) || datos.cantidad < 0) {
        errores.push("🔢 La cantidad debe ser un número válido mayor o igual a 0");
    }
    if (datos.cantidad > 999999) {
        errores.push("🔢 La cantidad no puede superar 999,999 unidades");
    }

    // Validar unidad de medida
    if (!datos.unidad || datos.unidad.trim().length === 0) {
        errores.push("📏 Debes seleccionar una unidad de medida");
    }

    // Validar precio
    if (Number.isNaN(Number(datos.precio)) || datos.precio < 0) {
        errores.push("💰 El precio debe ser un número válido mayor o igual a 0");
    }
    if (datos.precio > 9999999) {
        errores.push("💰 El precio no puede superar $9,999,999");
    }

    // Validar proveedor (opcional)
    if (datos.proveedor && datos.proveedor.length > 0) {
        if (datos.proveedor.length < 2) {
            errores.push("🏢 El nombre del proveedor debe tener al menos 2 caracteres");
        } else if (datos.proveedor.length > 100) {
            errores.push("🏢 El nombre del proveedor no puede superar 100 caracteres");
        } else if (!RE_PROVEEDOR.test(datos.proveedor)) {
            errores.push("🏢 El proveedor solo puede contener letras, números y los caracteres: & ' . , ( ) -");
        }
    }

    // Validar observaciones (opcional)
    if (datos.observaciones && datos.observaciones.length > 500) {
        errores.push("📝 Las observaciones no pueden superar 500 caracteres");
    }

    // Validar cantidad_receta (solo al crear nuevo ingrediente)
    if (datos.cantidad_receta !== undefined) {
        if (Number.isNaN(Number(datos.cantidad_receta)) || datos.cantidad_receta < 0) {
            errores.push("🍽️ La cantidad en receta debe ser un número válido mayor o igual a 0");
        }
        if (datos.cantidad_receta > 999999) {
            errores.push("🍽️ La cantidad en receta no puede superar 999,999");
        }
    }

    return errores;
}

async function guardarInventario(e) {
    e.preventDefault();

    if (!esAdmin) { alert('🔒 Solo el administrador puede modificar el inventario'); return; }

    const editId = document.getElementById('editIndex').value;

    const datos = {
        categoria:       document.getElementById('categoria').value,
        ingrediente:     document.getElementById('ingrediente').value.trim(),
        cantidad:        Number.parseFloat(document.getElementById('cantidad').value)  || 0,
        unidad:          document.getElementById('unidadMedida').value,
        precio:          Number.parseFloat(document.getElementById('precio').value)    || 0,
        proveedor:       document.getElementById('proveedor').value.trim(),
        fecha_caducidad: document.getElementById('fechaCaducidad').value,
        observaciones:   document.getElementById('observacionesInv').value.trim()
    };

    if (editId !== '-1') {
        datos.id = Number.parseInt(editId);
    } else {
        datos.cantidad_receta = Number.parseFloat(document.getElementById('stockMinimo').value) || 0;
        datos.unidad_receta   = document.getElementById('unidadReceta').value;
    }

    // Validar datos
    const errores = validarDatosInventario(datos);
    if (errores.length > 0) {
        alert('❌ Errores de validación:\n\n' + errores.join('\n'));
        return;
    }

    try {
        const res = await fetch(API, {
            method: 'POST', // con id = actualizar, sin id = crear
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(datos)
        });

        const result = await res.json();

        if (result.success || result.mensaje) {
            alert(editId !== '-1' ? '✅ Ingrediente actualizado' : '✅ Ingrediente agregado');
            cancelarEdicion();
            await mostrarInventario();
        } else {
            alert('❌ Error: ' + (result.error || 'No se pudo guardar'));
        }
    } catch (error) {
        console.error("Error al guardar:", error);
        alert('❌ Error de conexión');
    }
}

async function eliminarIngrediente(id) {
    if (!esAdmin) { alert('🔒 Solo el administrador puede eliminar ingredientes'); return; }
    if (!id) { alert('Error: ID no válido'); return; }
    if (!confirm('¿Eliminar este ingrediente?')) return;

    try {
        const res = await fetch(API, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'delete', id })
        });

        const result = await res.json();

        if (result.success || result.mensaje) {
            alert('✅ Ingrediente eliminado');
            await mostrarInventario();
        } else {
            alert('❌ Error: ' + (result.error || 'No se pudo eliminar'));
        }
    } catch (error) {
        console.error("Error al eliminar:", error);
        alert('❌ Error de conexión');
    }
}

document.addEventListener('DOMContentLoaded', async function () {

    // Ver el inventario: admin y empleados (lo valida el servidor). Editar: solo admin.
    // Sesión confirmada por el servidor (js/app.js). Si no hay sesión, app.js lleva al login.
    esAdmin = (await window.SESION_LISTA)?.tipo === 'admin';

    // Si no es admin, ocultar el formulario de agregar
    if (!esAdmin) {
        const formSection = document.querySelector('.admin-form');
        if (formSection) {
            formSection.innerHTML = `
                <div style="padding:20px; text-align:center; color:#aaa;">
                    🔒 Solo el administrador puede agregar o editar ingredientes.
                </div>`;
        }
    } else {
        document.getElementById('cancelEditButton')
            .addEventListener('click', cancelarEdicion);
        document.getElementById('inventarioForm')
            .addEventListener('submit', guardarInventario);
    }

    void mostrarInventario();

    document.getElementById('buscarInv')
        .addEventListener('input', filtrarInventario);
    document.getElementById('filtroCategoriaInv')
        .addEventListener('change', filtrarInventario);
});
