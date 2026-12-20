const API = "php/recetas_api.php";

let ingredientesInventario = [];
let recetas                = [];
let productosInfo          = {}; // { nombre_producto: { descripcion, imagen_url } }
let contadorFilas          = 0;  // id incremental para cada fila de la tabla

const ETIQUETAS_UNIDAD_MEDIDA = {
    unidad:   'unidad(es)',
    unidades: 'unidad(es)',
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

const OPCIONES_UNIDAD_MEDIDA = `
    <option value="">Unidad...</option>
    <option value="unidad">Unidad</option>
    <option value="kg">Kilo (kg)</option>
    <option value="medio_kg">Medio kilo</option>
    <option value="libra">Libra</option>
    <option value="g">Gramos (g)</option>
    <option value="l">Litro (l)</option>
    <option value="medio_l">Medio litro</option>
    <option value="ml">Mililitros (ml)</option>
    <option value="paquete">Paquete</option>
    <option value="lata">Lata</option>
`;

function etiquetaUnidadMedida(codigo) {
    return ETIQUETAS_UNIDAD_MEDIDA[codigo] || codigo || '';
}

// Escapa texto para insertarlo seguro en HTML/atributos (evita XSS y
// ruptura de botones cuando un nombre contiene comillas o < >)
function esc(valor) {
    return String(valor ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

// ============================================================
// Conversión de unidades de medida
// (misma lógica que convertirUnidad() en php/recetas_api.php)
// ============================================================
const FACTORES_MASA    = { g: 1, kg: 1000, medio_kg: 500, libra: 500 };
const FACTORES_VOLUMEN = { ml: 1, l: 1000, medio_l: 500 };
const UNIDADES_PIEZA   = ['unidad', 'unidades', 'unidad(es)', 'paquete', 'lata'];

// Convierte una cantidad de una unidad a otra.
// Devuelve null cuando las unidades no son comparables (masa vs volumen...)
function convertirUnidad(cantidad, desde, hacia) {
    const d = String(desde || '').trim().toLowerCase();
    const h = String(hacia || '').trim().toLowerCase();
    if (!d || !h || d === h) return cantidad;
    if (FACTORES_MASA[d] && FACTORES_MASA[h])       return cantidad * FACTORES_MASA[d] / FACTORES_MASA[h];
    if (FACTORES_VOLUMEN[d] && FACTORES_VOLUMEN[h]) return cantidad * FACTORES_VOLUMEN[d] / FACTORES_VOLUMEN[h];
    if (UNIDADES_PIEZA.includes(d) && UNIDADES_PIEZA.includes(h)) return cantidad;
    return null;
}

// Stock del inventario expresado en la unidad de la receta
function stockDisponibleEnUnidadReceta(ing) {
    const stock      = Number.parseFloat(ing.stock_actual);
    const stockValid = Number.isFinite(stock) ? stock : 0;
    const convertido = convertirUnidad(stockValid, ing.unidad, ing.unidad_medida);
    return convertido === null ? stockValid : convertido;
}

// ¿Alcanza el stock para preparar la receta? (con conversión de unidades)
function tieneStockSuficiente(ing) {
    const requerido = Number.parseFloat(ing.cantidad_receta);
    if (!Number.isFinite(requerido)) return true; // sin cantidad definida no bloquea
    return stockDisponibleEnUnidadReceta(ing) >= requerido;
}

// ============================================================
// Cargar ingredientes del inventario (para poblar los selects de cada fila)
// ============================================================
async function cargarIngredientes() {
    try {
        const res  = await fetch(`${API}?action=ingredientes`);
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const data = await res.json();
        // Si la API responde {"error": "..."} no debe romper el módulo
        ingredientesInventario = Array.isArray(data) ? data : [];

        console.log('✅ Ingredientes cargados:', ingredientesInventario.length);

        // Refrescar los selects de todas las filas existentes con los ingredientes cargados
        document.querySelectorAll('.select-ingrediente-fila').forEach(sel => {
            const valorActual = sel.value;
            sel.innerHTML = opcionesIngredientesHTML();
            sel.value = valorActual;
        });

        // Asegura que exista al menos una fila para empezar a llenar
        // (AHORA SÍ, después de que ingredientesInventario esté lleno)
        if (document.getElementById('filasRecetaBody').children.length === 0) {
            agregarFilaReceta();
        }

    } catch (err) {
        console.error("Error cargando ingredientes:", err);
        alert('❌ Error cargando ingredientes del inventario. Verifica la conexión.');
    }
}

function opcionesIngredientesHTML() {
    if (!ingredientesInventario || ingredientesInventario.length === 0) {
        return '<option value="">⏳ Cargando ingredientes...</option>';
    }
    let html = '<option value="">Seleccionar ingrediente...</option>';
    ingredientesInventario.forEach(ing => {
        html += `<option value="${ing.id}" data-nombre="${ing.nombre.replace(/"/g,'&quot;')}">
                    ${ing.nombre} (${ing.unidad}) — Stock: ${Number.parseFloat(ing.cantidad).toFixed(2)}
                 </option>`;
    });
    return html;
}

// ============================================================
// Llenar el datalist de productos existentes (para reutilizar nombre)
// ============================================================
function cargarListaProductosExistentes() {
    const datalist = document.getElementById('listaProductosExistentes');
    if (!datalist) return;
    datalist.innerHTML = '';
    recetas.forEach(r => {
        const opt = document.createElement('option');
        opt.value = r.nombre_producto;
        datalist.appendChild(opt);
    });
}

// ============================================================
// Agregar una fila nueva y vacía a la tabla de la receta
// ============================================================
function agregarFilaReceta() {
    contadorFilas++;
    const filaId = contadorFilas;
    const body   = document.getElementById('filasRecetaBody');

    const tr = document.createElement('tr');
    tr.id = `filaReceta_${filaId}`;
    tr.innerHTML = `
        <td><select class="select-ingrediente-fila">${opcionesIngredientesHTML()}</select></td>
        <td><input type="number" class="input-cantidad-fila" placeholder="0.00" min="0.01" step="0.01"></td>
        <td><select class="select-unidad-fila">${OPCIONES_UNIDAD_MEDIDA}</select></td>
        <td><button type="button" class="btn-eliminar" onclick="quitarFilaReceta(${filaId})">🗑️</button></td>
    `;
    body.appendChild(tr);
}

function quitarFilaReceta(filaId) {
    const fila = document.getElementById(`filaReceta_${filaId}`);
    if (fila) fila.remove();

    // Siempre dejar al menos una fila disponible
    if (document.getElementById('filasRecetaBody').children.length === 0) {
        agregarFilaReceta();
    }
}

// ============================================================
// Cargar info de productos (descripción e imagen)
// ============================================================
async function cargarProductosInfo() {
    try {
        const res = await fetch(`${API}?action=productos_info`);
        const data = await res.json();
        productosInfo = {};
        if (Array.isArray(data)) {
            data.forEach(p => { productosInfo[p.nombre_producto] = p; });
        }
    } catch (err) {
        console.warn('No se pudo cargar info de productos:', err);
    }
}

// ============================================================
// Renombrar el nombre interno de una receta (y su info de menú)
// ============================================================
async function renombrarReceta(nombreActual) {
    const nombreNuevo = prompt(`Nuevo nombre para "${nombreActual}":`, nombreActual);
    if (nombreNuevo === null) return; // canceló
    const limpio = nombreNuevo.trim();
    if (!limpio || limpio === nombreActual) return;

    try {
        const res = await fetch(`${API}?action=renombrar_producto`, {
            method:  'POST',
            headers: { 'Content-Type': 'application/json' },
            body:    JSON.stringify({ nombre_actual: nombreActual, nombre_nuevo: limpio })
        });
        const result = await res.json();

        if (result.success) {
            alert(`✅ Receta renombrada a "${limpio}"`);
            await mostrarRecetas();
        } else {
            alert('❌ Error: ' + (result.error || 'No se pudo renombrar'));
        }
    } catch (err) {
        alert('❌ Error de conexión');
    }
}

// ============================================================
// Cargar y mostrar recetas
// ============================================================
async function mostrarRecetas() {
    try {
        await cargarProductosInfo();
        const res = await fetch(`${API}?action=listar`);
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const data = await res.json();
        if (data && data.error) throw new Error(data.error);
        recetas = Array.isArray(data) ? data : [];
        cargarListaProductosExistentes();
        filtrarRecetas();
    } catch (err) {
        console.error("Error cargando recetas:", err);
        document.getElementById('listaRecetas').innerHTML =
            `<div class="lista-vacia">Error al cargar las recetas</div>`;
    }
}

// ══════════════════════════════════════════════════════
// CU003: Consultar receta / ingrediente y su stock
// ══════════════════════════════════════════════════════
function filtrarRecetas() {
    const texto      = (document.getElementById('buscarReceta')?.value || '').trim().toLowerCase();
    const soloSinStock = document.getElementById('filtroStockReceta')?.value === 'sin_stock';

    const filtrado = (recetas || []).filter(r => {
        const ingredientes   = Array.isArray(r.ingredientes) ? r.ingredientes : [];
        const nombreProd     = (r.nombre_producto || '').toLowerCase();
        const coincideNombre = !texto || nombreProd.includes(texto) ||
            ingredientes.some(ing => (ing.ingrediente_nombre || '').toLowerCase().includes(texto));
        const tieneSinStock  = ingredientes.some(ing => !tieneStockSuficiente(ing));
        const coincideStock  = !soloSinStock || tieneSinStock;
        return coincideNombre && coincideStock;
    });

    renderResumenRecetas(filtrado);
    renderRecetas(filtrado);
}

function renderResumenRecetas(lista) {
    const el = document.getElementById('recetaResumen');
    if (!el) return;
    const total  = lista.length;
    const alerta = lista.filter(r =>
        (Array.isArray(r.ingredientes) ? r.ingredientes : []).some(ing => !tieneStockSuficiente(ing))
    ).length;
    el.innerHTML = `
        <span>📖 <strong>${total}</strong> receta${total===1?'':'s'} encontrada${total===1?'':'s'}</span>
        <span class="${alerta>0?'r-bajo':''}">${alerta>0?'🔴':'🟢'} <strong>${alerta}</strong> con algún ingrediente sin stock</span>
    `;
}

function renderRecetas(recetasAMostrar) {
        const lista = document.getElementById('listaRecetas');
        lista.innerHTML = '';

        if (!recetasAMostrar || recetasAMostrar.length === 0) {
            lista.innerHTML = '<div class="lista-vacia">No se encontraron recetas con ese criterio de búsqueda</div>';
            return;
        }

        recetasAMostrar.forEach(receta => {
            const nombreProducto = receta.nombre_producto;
            const info = productosInfo[nombreProducto] || {};
            const descripcion   = info.descripcion    || '';
            const imagenUrl     = info.imagen_url     || '';
            const nombreMostrar = info.nombre_mostrar || '';

            let filasIng = '';
            const sinStockSuficiente = receta.ingredientes.some(
                ing => Number.parseFloat(ing.stock_actual) < Number.parseFloat(ing.cantidad_receta)
            );
            receta.ingredientes.forEach(ing => {
                const unidadLinea = ing.unidad_medida ? etiquetaUnidadMedida(ing.unidad_medida) : ing.unidad;
                filasIng += `
                <tr>
                    <td>${ing.ingrediente_nombre}</td>
                    <td>${Number.parseFloat(ing.cantidad_receta).toFixed(3)} ${unidadLinea}</td>
                    <td class="${Number.parseFloat(ing.stock_actual) <= 0 ? 'sin-stock' : 'con-stock'}">
                        ${Number.parseFloat(ing.stock_actual).toFixed(2)} ${ing.unidad}
                    </td>
                    <td>
                        <button class="btn-eliminar" onclick="eliminarLineaReceta(${ing.id})">
                            🗑️ Quitar
                        </button>
                    </td>
                </tr>`;
            });

            lista.innerHTML += `
            <div class="receta-card">
                <div class="receta-header">
                    <div style="display:flex; align-items:center; gap:16px; flex:1;">
                        ${imagenUrl
                            ? `<img src="${window.resolverUrlServidor ? window.resolverUrlServidor(imagenUrl) : imagenUrl}" alt="${nombreProducto}"
                                    style="width:90px; height:90px; object-fit:cover;
                                           border-radius:10px; border:2px solid var(--border);
                                           box-shadow:0 2px 8px rgba(0,0,0,0.2);"
                                    onerror="this.style.display='none'">`
                            : `<div style="width:90px; height:90px; border-radius:10px;
                                           background:rgba(255,255,255,0.03); border:2px dashed var(--border);
                                           display:flex; align-items:center; justify-content:center;
                                           font-size:2.2rem;">🍔</div>`
                        }
                        <div style="flex:1;">
                            <strong style="font-size:1.2rem;">🍔 ${nombreProducto}</strong>
                            ${sinStockSuficiente
                                ? `<span style="display:inline-block;margin-left:8px;padding:3px 10px;border-radius:20px;background:rgba(239,68,68,0.15);color:#ef4444;font-size:0.75rem;font-weight:700;">🔴 Fuera del menú (sin stock)</span>`
                                : `<span style="display:inline-block;margin-left:8px;padding:3px 10px;border-radius:20px;background:rgba(34,197,94,0.15);color:#22c55e;font-size:0.75rem;font-weight:700;">🟢 Visible en el menú</span>`}
                            ${nombreMostrar
                                ? `<p style="margin:4px 0 0; color:var(--accent); font-size:0.88rem;">🏷️ En el menú se ve como: <strong>${nombreMostrar}</strong></p>`
                                : `<p style="margin:4px 0 0; color:var(--muted); font-size:0.82rem;">Sin nombre especial de menú (se muestra "${nombreProducto}")</p>`}
                            ${descripcion
                                ? `<p style="margin:6px 0 0; color:var(--muted); font-size:0.9rem; line-height:1.4;">${descripcion}</p>`
                                : ''}
                        </div>
                    </div>
                    <div style="display:flex; gap:8px; flex-shrink:0;">
                        <button class="btn-editar"
                                onclick="renombrarReceta('${nombreProducto.replace(/'/g, "\\'")}')">
                            ✏️ Renombrar
                        </button>
                        <button class="btn-editar"
                                onclick="abrirModalInfo('${nombreProducto.replace(/'/g, "\\'")}')">
                            🖼️ Info
                        </button>
                        <button class="btn-eliminar btn-eliminar-receta"
                                onclick="eliminarReceta('${nombreProducto.replace(/'/g, "\\'")}')">
                            🗑️ Eliminar receta
                        </button>
                    </div>
                </div>
                <table class="receta-tabla">
                    <thead>
                        <tr>
                            <th>Ingrediente</th>
                            <th>Cantidad/unidad</th>
                            <th>Stock actual</th>
                            <th></th>
                        </tr>
                    </thead>
                    <tbody>${filasIng}</tbody>
                </table>
            </div>`;
        });
}

// ============================================================
// Modal para editar info del producto (descripción e imagen)
// ============================================================
function abrirModalInfo(nombreProducto) {
    const info = productosInfo[nombreProducto] || {};

    // Crear modal si no existe
    let modal = document.getElementById('modalProductoInfo');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'modalProductoInfo';
        modal.style.cssText = `
            position:fixed; inset:0; background:rgba(0,0,0,0.7);
            display:flex; align-items:center; justify-content:center; z-index:9999;`;
        modal.innerHTML = `
            <div style="background:var(--card); border:1px solid var(--border);
                        border-radius:12px; padding:28px; width:420px; max-width:95vw;">
                <h3 style="margin:0 0 16px;">🖼️ Info del Producto</h3>
                <p id="modalInfoNombre" style="font-weight:bold; color:var(--accent); margin:0 0 16px;"></p>

                <div class="form-group">
                    <label>🏷️ Nombre para el Menú <small style="color:var(--muted)">(opcional, para que se vea más cool. Si lo dejas vacío se muestra el nombre de la receta)</small></label>
                    <input type="text" id="modalNombreMostrar"
                           placeholder="Ej: La Bomba Especial"
                           style="width:100%;">
                </div>

                <div class="form-group">
                    <label>📝 Descripción</label>
                    <textarea id="modalDescripcion" rows="3"
                              placeholder="Ej: Hamburguesa doble con queso, lechuga y tomate..."
                              style="width:100%; resize:vertical;"></textarea>
                </div>

                <div class="form-group" style="margin-top:12px;">
                    <label>🖼️ Imagen del Producto</label>
                    <input type="file" id="modalImagenFile" accept="image/jpeg,image/jpg,image/png,image/webp,image/gif"
                           style="width:100%; padding:8px; border:1px solid var(--border); border-radius:6px; background:var(--card); color:#fff;">
                    <small style="color:var(--muted); display:block; margin-top:4px;">O ingresa una URL manualmente:</small>
                    <input type="text" id="modalImagenUrl"
                           placeholder="imagenes/hamburguesa.jpg"
                           style="width:100%; margin-top:6px;">
                    <div id="modalImagenPreview" style="margin-top:8px; text-align:center;"></div>
                </div>

                <div style="display:flex; gap:12px; margin-top:12px;">
                    <div class="form-group" style="flex:1;">
                        <label>💰 Precio ($)</label>
                        <input type="number" id="modalPrecio" placeholder="0" min="0" step="100"
                               style="width:100%;">
                    </div>
                    <div class="form-group" style="flex:1;">
                        <label>🏷️ Categoría del catálogo</label>
                        <select id="modalCategoria" style="width:100%;">
                            <option value="">Sin categoría</option>
                            <option value="hamburguesas">Hamburguesas</option>
                            <option value="perros">Perros</option>
                            <option value="salchipapas">Salchipapas</option>
                            <option value="arepas">Arepas</option>
                            <option value="clubhouse">Clubhouse</option>
                            <option value="shawarma">Shawarma</option>
                            <option value="bebidas">Bebidas</option>
                        </select>
                    </div>
                </div>

                <div style="display:flex; gap:10px; margin-top:20px; justify-content:flex-end;">
                    <button class="btn-cancelar" onclick="cerrarModalInfo()">❌ Cancelar</button>
                    <button class="btn-principal" onclick="guardarInfoProducto()">💾 Guardar</button>
                </div>
            </div>`;
        document.body.appendChild(modal);

        document.getElementById('modalImagenUrl').addEventListener('input', function() {
            const prev = document.getElementById('modalImagenPreview');
            const src = window.resolverUrlServidor ? window.resolverUrlServidor(this.value) : this.value;
            prev.innerHTML = this.value
                ? `<img src="${esc(src)}" alt="preview"
                        style="max-width:180px; max-height:140px; border-radius:8px;
                               border:2px solid var(--border); margin-top:4px;"
                        onerror="this.style.display='none'">`
                : '';
        });

        // Preview cuando se selecciona un archivo
        document.getElementById('modalImagenFile').addEventListener('change', function(e) {
            const file = e.target.files[0];
            if (!file) return;

            // Validar tipo de archivo
            const tiposPermitidos = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];
            if (!tiposPermitidos.includes(file.type)) {
                alert('❌ Solo se permiten imágenes JPG, PNG, WEBP o GIF');
                this.value = '';
                return;
            }

            // Validar tamaño (máximo 5MB)
            if (file.size > 5 * 1024 * 1024) {
                alert('❌ La imagen no puede pesar más de 5 MB');
                this.value = '';
                return;
            }

            // Mostrar preview
            const reader = new FileReader();
            reader.onload = function(e) {
                const prev = document.getElementById('modalImagenPreview');
                prev.innerHTML = `<img src="${e.target.result}" alt="preview"
                                       style="max-width:180px; max-height:140px; border-radius:8px;
                                              border:2px solid var(--border); margin-top:4px;">`;
            };
            reader.readAsDataURL(file);
        });
    }

    modal.dataset.producto = nombreProducto;
    document.getElementById('modalInfoNombre').textContent = nombreProducto;
    document.getElementById('modalNombreMostrar').value = info.nombre_mostrar || '';
    document.getElementById('modalDescripcion').value  = info.descripcion || '';
    document.getElementById('modalImagenUrl').value    = info.imagen_url   || '';
    document.getElementById('modalImagenFile').value   = ''; // Limpiar el input de archivo
    document.getElementById('modalPrecio').value       = info.precio       || '';
    document.getElementById('modalCategoria').value    = info.categoria    || '';
    const prev = document.getElementById('modalImagenPreview');
    prev.innerHTML = info.imagen_url
        ? `<img src="${window.resolverUrlServidor ? window.resolverUrlServidor(info.imagen_url) : info.imagen_url}" alt="preview"
                style="max-width:180px; max-height:140px; border-radius:8px;
                       border:2px solid var(--border);"
                onerror="this.style.display='none'">`
        : '';
    modal.style.display = 'flex';
}

function cerrarModalInfo() {
    const modal = document.getElementById('modalProductoInfo');
    if (modal) modal.style.display = 'none';
}

async function guardarInfoProducto() {
    const modal          = document.getElementById('modalProductoInfo');
    const producto       = modal.dataset.producto;
    const nombre_mostrar = document.getElementById('modalNombreMostrar').value.trim();
    const descripcion    = document.getElementById('modalDescripcion').value.trim();
    const precio         = Number.parseFloat(document.getElementById('modalPrecio').value) || 0;
    const categoria      = document.getElementById('modalCategoria').value;
    const imagenFile     = document.getElementById('modalImagenFile').files[0];
    const imagenUrl      = document.getElementById('modalImagenUrl').value.trim();

    try {
        let imagen_url_final = imagenUrl;

        // Si hay un archivo seleccionado, subirlo primero
        if (imagenFile) {
            const formData = new FormData();
            formData.append('producto', producto);
            formData.append('imagen', imagenFile);

            const uploadRes = await fetch(`${API}?action=subir_imagen`, {
                method: 'POST',
                body: formData
            });
            const uploadResult = await uploadRes.json();

            if (uploadResult.success) {
                imagen_url_final = uploadResult.imagen_url;
            } else {
                alert('❌ Error al subir imagen: ' + (uploadResult.error || 'Error desconocido'));
                return;
            }
        }

        // Guardar toda la información del producto
        const res = await fetch(`${API}?action=guardar_info`, {
            method:  'POST',
            headers: { 'Content-Type': 'application/json' },
            body:    JSON.stringify({ 
                nombre_producto: producto, 
                nombre_mostrar, 
                descripcion, 
                imagen_url: imagen_url_final, 
                precio, 
                categoria 
            })
        });
        const result = await res.json();
        
        if (result.success) {
            cerrarModalInfo();
            await mostrarRecetas();
        } else {
            alert('❌ Error: ' + (result.error || 'No se pudo guardar'));
        }
    } catch (err) {
        alert('❌ Error de conexión: ' + err.message);
    }
}

// ============================================================
// Guardar TODAS las filas de la tabla de la receta en un solo envío
// ============================================================
async function guardarReceta(e) {
    e.preventDefault();

    const producto = document.getElementById('nombreProducto').value.trim();

    if (!producto) {
        alert('❌ Escribe el nombre del producto');
        return;
    }

    const filas = Array.from(document.querySelectorAll('#filasRecetaBody tr'));
    const ingredientes = [];
    let filasIncompletas = 0;

    console.log('🔍 Debug - Total de filas encontradas:', filas.length);

    filas.forEach((fila, index) => {
        const select        = fila.querySelector('.select-ingrediente-fila');
        const inputCantidad = fila.querySelector('.input-cantidad-fila');
        const selectUnidad  = fila.querySelector('.select-unidad-fila');

        console.log(`🔍 Fila ${index + 1}:`, {
            select_value: select?.value,
            cantidad_value: inputCantidad?.value,
            unidad_value: selectUnidad?.value
        });

        const ingrediente_id = Number.parseInt(select.value);
        const cantidad        = Number.parseFloat(inputCantidad.value);
        const unidad_medida   = selectUnidad.value;

        // Fila totalmente vacía: se ignora sin avisar (es normal dejar filas de sobra)
        if (!select.value && !inputCantidad.value && !unidad_medida) {
            console.log(`  ➜ Fila ${index + 1} está totalmente vacía (ignorada)`);
            return;
        }

        if (!ingrediente_id || Number.isNaN(Number(cantidad)) || cantidad <= 0 || !unidad_medida) {
            console.log(`  ➜ Fila ${index + 1} está incompleta`);
            filasIncompletas++;
            return;
        }

        console.log(`  ✅ Fila ${index + 1} válida, agregando a ingredientes`);
        ingredientes.push({ ingrediente_id, cantidad_receta: cantidad, unidad_medida });
    });

    console.log('📊 Resultado:', {
        filasIncompletas,
        ingredientesValidos: ingredientes.length,
        ingredientes
    });

    if (filasIncompletas > 0) {
        alert(`❌ Hay ${filasIncompletas} fila(s) incompletas. Completa ingrediente, cantidad y unidad, o déjalas totalmente vacías.`);
        return;
    }

    if (ingredientes.length === 0) {
        alert('❌ Llena al menos una fila con ingrediente, cantidad y unidad antes de guardar');
        return;
    }

    try {
        console.log('📤 Enviando al servidor:', { nombre_producto: producto, ingredientes });

        const res = await fetch(`${API}?action=guardar`, {
            method:  'POST',
            headers: { 'Content-Type': 'application/json' },
            body:    JSON.stringify({ nombre_producto: producto, ingredientes })
        });

        const result = await res.json();
        console.log('📥 Respuesta del servidor:', result);

        if (result.success) {
            alert(`✅ ${ingredientes.length} ingrediente(s) guardados en la receta de "${producto}"`);
            document.getElementById('nombreProducto').value = '';
            document.getElementById('filasRecetaBody').innerHTML = '';
            agregarFilaReceta();
            // Recargar recetas
            await mostrarRecetas();
        } else {
            alert('❌ Error: ' + (result.error || 'No se pudo guardar'));
        }
    } catch (err) {
        console.error('❌ Error de conexión:', err);
        alert('❌ Error de conexión: ' + err.message);
    }
}

// ============================================================
// Eliminar una línea de receta
// ============================================================
async function eliminarLineaReceta(id) {
    if (!confirm('¿Quitar este ingrediente de la receta?')) return;

    try {
        const res    = await fetch(`${API}?action=eliminar`, {
            method:  'POST',
            headers: { 'Content-Type': 'application/json' },
            body:    JSON.stringify({ id })
        });
        const result = await res.json();

        if (result.success) {
            await mostrarRecetas();
        } else {
            alert('❌ Error: ' + (result.error || 'No se pudo eliminar'));
        }
    } catch (err) {
        alert('❌ Error de conexión');
    }
}

// ============================================================
// Eliminar receta completa de un producto
// ============================================================
async function eliminarReceta(nombreProducto) {
    if (!confirm(`¿Eliminar toda la receta de "${nombreProducto}"?`)) return;

    try {
        const res    = await fetch(`${API}?action=eliminar_receta`, {
            method:  'POST',
            headers: { 'Content-Type': 'application/json' },
            body:    JSON.stringify({ nombre_producto: nombreProducto })
        });
        const result = await res.json();

        if (result.success) {
            alert(`✅ Receta de "${nombreProducto}" eliminada`);
            await mostrarRecetas();
        } else {
            alert('❌ Error: ' + (result.error || 'No se pudo eliminar'));
        }
    } catch (err) {
        alert('❌ Error de conexión');
    }
}

// ============================================================
// Init
// ============================================================
document.addEventListener('DOMContentLoaded', async function () {

    // Solo admin: app.js redirige si no hay sesión o no es admin (y el servidor bloquea los datos)
    const sesion = await window.SESION_LISTA;
    if (!sesion || sesion.tipo !== 'admin') return;

    document.getElementById('btnAgregarFila').addEventListener('click', agregarFilaReceta);
    document.getElementById('recetaForm').addEventListener('submit', guardarReceta);
    document.getElementById('buscarReceta').addEventListener('input', filtrarRecetas);
    document.getElementById('filtroStockReceta').addEventListener('change', filtrarRecetas);

    await cargarIngredientes();
    await mostrarRecetas();
});
