const API = "php/usuarios_api.php";

let todosLosUsuarios = [];
let usuarioEditando  = null;

// ================================================
// INICIALIZAR
// ================================================
document.addEventListener("DOMContentLoaded", function () {
  // Solo admin (lo valida el servidor con requiereRol en php/usuarios_api.php)
  void cargarUsuarios();

  // Búsqueda en tiempo real
  document.getElementById("inputBuscar").addEventListener("input", aplicarFiltros);
  document.getElementById("filtrTipo").addEventListener("change", aplicarFiltros);

  // Formulario editar
  document.getElementById("formEditar").addEventListener("submit", guardarEdicion);

  // Formulario crear
  document.getElementById("formCrear").addEventListener("submit", crearUsuario);

  // Formulario resetear contraseña
  document.getElementById("formReset").addEventListener("submit", ejecutarReset);
});

// ================================================
// CARGAR USUARIOS
// ================================================
async function cargarUsuarios() {
  mostrarSpinner(true);
  try {
    const res    = await fetch(`${API}?action=listar_admin`);
    const result = await res.json();

    if (!result.success) {
      mostrarToast("error", "❌ " + result.error);
      return;
    }

    todosLosUsuarios = result.usuarios;
    renderStats(result.stats);
    await aplicarFiltros();
  } catch (err) {
    mostrarToast("error", "❌ Error de conexión al cargar usuarios");
  } finally {
    mostrarSpinner(false);
  }
}

// ================================================
// ESTADÍSTICAS
// ================================================
function renderStats(stats) {
  document.getElementById("statTotal").textContent    = stats.total    ?? 0;
  document.getElementById("statAdmin").textContent    = stats.admin    ?? 0;
  document.getElementById("statEmpleado").textContent = stats.empleado ?? 0;
  document.getElementById("statUsuario").textContent  = stats.usuario  ?? 0;
}

// ================================================
// FILTROS Y BÚSQUEDA
// ================================================
function aplicarFiltros() {
  const texto = document.getElementById("inputBuscar").value.toLowerCase().trim();
  const tipo  = document.getElementById("filtrTipo").value;

  const filtrados = todosLosUsuarios.filter(u => {
    const coincideTexto =
      u.usuario.toLowerCase().includes(texto) ||
      (u.nombre  || "").toLowerCase().includes(texto) ||
      (u.correo  || "").toLowerCase().includes(texto);
    const coincideTipo = !tipo || u.tipo === tipo || (tipo === "admin" && u.tipo === "superadmin");
    return coincideTexto && coincideTipo;
  });

  renderTabla(filtrados);
  document.getElementById("contadorResultados").textContent =
    `${filtrados.length} usuario${filtrados.length !== 1 ? "s" : ""}`;
}

// ================================================
// RENDERIZAR TABLA
// ================================================
function renderTabla(lista) {
  const tbody = document.getElementById("tablaUsuarios");
  const usuarioActual = localStorage.getItem("usuarioActual");

  if (lista.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="7" style="text-align:center; padding:40px; color:#666;">
          😕 No se encontraron usuarios
        </td>
      </tr>`;
    return;
  }

  tbody.innerHTML = lista.map(u => {
    const esSelf    = u.usuario === usuarioActual;
    const badgeInfo = getBadgeInfo(u.tipo);
    const nombre    = u.nombre || "—";
    const correo    = u.correo || "—";
    const fecha     = u.fecha_registro ? u.fecha_registro.split(" ")[0] : "—";
    const inicial   = (u.nombre || u.usuario).charAt(0).toUpperCase();

    return `
      <tr data-id="${u.id}">
        <td>
          <div class="usr-cell">
            <div class="usr-avatar">${inicial}</div>
            <div>
              <div class="usr-name">${escHtml(u.usuario)}</div>
              <div class="usr-sub">${escHtml(nombre)}</div>
            </div>
          </div>
        </td>
        <td>${escHtml(correo)}</td>
        <td><span class="badge-tipo ${badgeInfo.cls}">${badgeInfo.label}</span></td>
        <td>${escHtml(u.telefono || "—")}</td>
        <td>${fecha}</td>
        <td>
          <div class="acciones-cell">
            <button class="btn-accion btn-editar"   onclick="abrirEditar(${u.id})"    title="Editar">✏️</button>
            <button class="btn-accion btn-pass"      onclick="abrirReset(${u.id})"    title="Resetear contraseña">🔑</button>
            <button class="btn-accion btn-eliminar ${esSelf ? 'btn-disabled' : ''}"
                    onclick="${esSelf ? 'void(0)' : `confirmarEliminar(${u.id}, '${escHtml(u.usuario)}')`}"
                    title="${esSelf ? 'No puedes eliminarte a ti mismo' : 'Eliminar usuario'}"
                    ${esSelf ? 'disabled' : ''}>🗑️</button>
          </div>
        </td>
      </tr>`;
  }).join("");
}

// ================================================
// BADGE HELPER
// ================================================
function getBadgeInfo(tipo) {
  const map = {
    superadmin: { label: "👑 Super Admin", cls: "badge-admin" },
    admin:    { label: "🔐 Admin",    cls: "badge-admin"    },
    empleado: { label: "👷 Empleado", cls: "badge-empleado" },
    usuario:  { label: "👤 Usuario",  cls: "badge-usuario"  },
  };
  return map[tipo] || { label: tipo, cls: "" };
}

// ================================================
// VALIDACIÓN DE CAMPOS DE USUARIOS
// ================================================
const RE_NOMBRE = /^[A-Za-zÀ-ÖØ-öø-ÿ\s'.-]{2,100}$/;
const RE_USUARIO = /^[A-Za-z0-9_-]{3,50}$/;
const RE_EMAIL = /^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
const RE_TELEFONO = /^[0-9]{7,10}$/;

function validarDatosUsuario(datos) {
  const errores = [];

  // Validar nombre (opcional pero si existe debe ser válido)
  if (datos.nombre && datos.nombre.length > 0) {
    if (datos.nombre.length < 2) {
      errores.push("👤 El nombre debe tener al menos 2 caracteres");
    } else if (datos.nombre.length > 100) {
      errores.push("👤 El nombre no puede superar 100 caracteres");
    } else if (!RE_NOMBRE.test(datos.nombre)) {
      errores.push("👤 El nombre solo puede contener letras, espacios y los caracteres: ' . -");
    }
  }

  // Validar correo (opcional pero si existe debe ser válido)
  if (datos.correo && datos.correo.length > 0) {
    if (datos.correo.length > 100) {
      errores.push("📧 El correo no puede superar 100 caracteres");
    } else if (!RE_EMAIL.test(datos.correo)) {
      errores.push("📧 El formato del correo electrónico no es válido");
    }
  }

  // Validar teléfono (opcional pero si existe debe ser válido)
  if (datos.telefono && datos.telefono.length > 0) {
    const telLimpio = datos.telefono.replace(/[^0-9]/g, '');
    if (!RE_TELEFONO.test(telLimpio)) {
      errores.push("📞 El teléfono debe tener entre 7 y 10 dígitos");
    }
  }

  // Validar dirección (opcional)
  if (datos.direccion && datos.direccion.length > 255) {
    errores.push("📍 La dirección no puede superar 255 caracteres");
  }

  return errores;
}

function validarUsuarioCreacion(datos) {
  const errores = [];

  // Validar nombre de usuario
  if (!datos.usuario || datos.usuario.length < 3) {
    errores.push("👤 El nombre de usuario debe tener al menos 3 caracteres");
  } else if (datos.usuario.length > 50) {
    errores.push("👤 El nombre de usuario no puede superar 50 caracteres");
  } else if (!RE_USUARIO.test(datos.usuario)) {
    errores.push("👤 El usuario solo puede contener letras, números, guiones y guiones bajos");
  }

  // Validar contraseña
  if (!datos.password || datos.password.length < 6) {
    errores.push("🔑 La contraseña debe tener al menos 6 caracteres");
  } else if (datos.password.length > 100) {
    errores.push("🔑 La contraseña no puede superar 100 caracteres");
  }

  // Validar confirmación
  if (datos.password !== datos.confirmar) {
    errores.push("🔑 Las contraseñas no coinciden");
  }

  return errores;
}

// ================================================
// ABRIR MODAL EDITAR
// ================================================
function abrirEditar(id) {
  const u = todosLosUsuarios.find(x => x.id == id);
  if (!u) return;

  usuarioEditando = u;

  document.getElementById("editId").value        = u.id;
  document.getElementById("editUsuario").value   = u.usuario;
  document.getElementById("editNombre").value    = u.nombre    || "";
  document.getElementById("editCorreo").value    = u.correo    || "";
  document.getElementById("editTelefono").value  = u.telefono  || "";
  document.getElementById("editDireccion").value = u.direccion || "";

  // Selector tipo
  const sel = document.getElementById("editTipo");
  // El super admin no aparece en el selector: se asigna solo desde la consola
  sel.value = u.tipo === "superadmin" ? "admin" : u.tipo;
  // Deshabilitar cambio de tipo si es el propio admin o un super admin
  sel.disabled = (u.usuario === localStorage.getItem("usuarioActual")) || u.tipo === "superadmin";

  document.getElementById("editMsg").innerHTML = "";
  abrirModal("modalEditar");
}

// ================================================
// GUARDAR EDICIÓN
// ================================================
async function guardarEdicion(e) {
  e.preventDefault();
  const solicitante = localStorage.getItem("usuarioActual");
  const id          = Number.parseInt(document.getElementById("editId").value);
  const nuevoTipo   = document.getElementById("editTipo").value;

  const datos = {
    solicitante,
    id,
    nombre:    document.getElementById("editNombre").value.trim(),
    correo:    document.getElementById("editCorreo").value.trim(),
    telefono:  document.getElementById("editTelefono").value.trim(),
    direccion: document.getElementById("editDireccion").value.trim(),
  };

  // Validar datos
  const errores = validarDatosUsuario(datos);
  if (errores.length > 0) {
    mostrarMsgModal("editMsg", "error", "❌ " + errores.join("<br>❌ "));
    return;
  }

  try {
    // 1. Actualizar datos del perfil
    const r1 = await fetch(`${API}?action=editar_usuario`, {
      method:  "POST",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify(datos),
    });
    const res1 = await r1.json();
    if (!r1.ok || !res1.success) {
      mostrarMsgModal("editMsg", "error", "❌ " + escHtml(mensajeErrorRespuesta(res1, r1.status)));
      return;
    }

    // 2. Cambiar tipo si cambió y no está deshabilitado
    const sel = document.getElementById("editTipo");
    if (!sel.disabled && usuarioEditando && nuevoTipo !== usuarioEditando.tipo) {
      const r2 = await fetch(`${API}?action=cambiar_tipo`, {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ solicitante, id, tipo: nuevoTipo }),
      });
      const res2 = await r2.json();
      if (!r2.ok || !res2.success) {
        mostrarMsgModal("editMsg", "error", "❌ Los datos se guardaron, pero no se pudo cambiar el tipo de cuenta: " + escHtml(mensajeErrorRespuesta(res2, r2.status)));
        return;
      }
    }

    mostrarToast("success", "✅ Usuario actualizado correctamente");
    cerrarModal("modalEditar");
    await cargarUsuarios();
  } catch (err) {
    mostrarMsgModal("editMsg", "error", "❌ Error de conexión");
  }
}

// ================================================
// ABRIR MODAL RESETEAR CONTRASEÑA
// ================================================
function abrirReset(id) {
  const u = todosLosUsuarios.find(x => x.id == id);
  if (!u) return;

  document.getElementById("resetId").value       = id;
  document.getElementById("resetUsuarioNombre").textContent = u.usuario;
  document.getElementById("resetPass").value     = "";
  document.getElementById("resetConfirmar").value = "";
  document.getElementById("resetMsg").innerHTML  = "";
  abrirModal("modalReset");
}

// ================================================
// EJECUTAR RESET DE CONTRASEÑA
// ================================================
async function ejecutarReset(e) {
  e.preventDefault();
  const solicitante  = localStorage.getItem("usuarioActual");
  const id           = Number.parseInt(document.getElementById("resetId").value);
  const nueva        = document.getElementById("resetPass").value;
  const confirmar    = document.getElementById("resetConfirmar").value;

  if (nueva !== confirmar) {
    mostrarMsgModal("resetMsg", "error", "❌ Las contraseñas no coinciden");
    return;
  }
  if (nueva.length < 6) {
    mostrarMsgModal("resetMsg", "error", "❌ Mínimo 6 caracteres");
    return;
  }

  try {
    const res    = await fetch(`${API}?action=resetear_password`, {
      method:  "POST",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify({ solicitante, id, nueva_password: nueva }),
    });
    const result = await res.json();

    if (res.ok && result.success) {
      mostrarToast("success", "✅ Contraseña reseteada correctamente");
      cerrarModal("modalReset");
    } else {
      mostrarMsgModal("resetMsg", "error", "❌ " + escHtml(mensajeErrorRespuesta(result, res.status)));
    }
  } catch (err) {
    mostrarMsgModal("resetMsg", "error", "❌ Error de conexión");
  }
}

// ================================================
// ABRIR MODAL CREAR
// ================================================
function abrirCrear() {
  document.getElementById("formCrear").reset();
  document.getElementById("crearMsg").innerHTML = "";
  abrirModal("modalCrear");
}

// ================================================
// CREAR USUARIO
// ================================================
async function crearUsuario(e) {
  e.preventDefault();

  const usuario   = document.getElementById("crearUsuario").value.trim();
  const password  = document.getElementById("crearPassword").value;
  const confirmar = document.getElementById("crearConfirmar").value;
  const tipo      = document.getElementById("crearTipo").value;

  // Validar datos de creación
  const erroresCreacion = validarUsuarioCreacion({ usuario, password, confirmar });
  if (erroresCreacion.length > 0) {
    mostrarMsgModal("crearMsg", "error", "❌ " + erroresCreacion.join("<br>❌ "));
    return;
  }

  // El admin crea cuentas de cualquier tipo sin códigos de acceso (lo valida el servidor)
  try {
    const res    = await fetch(`${API}?action=crear`, {
      method:  "POST",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify({
        usuario,
        password,
        confirmar,
        tipo,
      }),
    });
    const result = await res.json();

    if (result.success) {
      mostrarToast("success", "✅ Usuario creado correctamente");
      cerrarModal("modalCrear");
      await cargarUsuarios();
    } else {
      mostrarMsgModal("crearMsg", "error", "❌ " + result.error);
    }
  } catch (err) {
    mostrarMsgModal("crearMsg", "error", "❌ Error de conexión");
  }
}

// ================================================
// CONFIRMAR Y ELIMINAR
// ================================================
function confirmarEliminar(id, nombreUsuario) {
  document.getElementById("eliminarNombre").textContent = nombreUsuario;
  document.getElementById("btnConfirmarEliminar").onclick = () => eliminarUsuario(id);
  abrirModal("modalEliminar");
}

async function eliminarUsuario(id) {
  try {
    const res    = await fetch(`${API}?action=eliminar`, {
      method:  "POST",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify({ id }),
    });
    const result = await res.json();

    if (result.success) {
      mostrarToast("success", "✅ Usuario eliminado");
      cerrarModal("modalEliminar");
      await cargarUsuarios();
    } else {
      mostrarToast("error", "❌ " + result.error);
      cerrarModal("modalEliminar");
    }
  } catch (err) {
    mostrarToast("error", "❌ Error de conexión");
  }
}

// ================================================
// EXPORTAR CSV
// ================================================
function exportarCSV() {
  if (todosLosUsuarios.length === 0) {
    mostrarToast("error", "No hay datos para exportar");
    return;
  }

  const cabeceras = ["ID", "Usuario", "Nombre", "Correo", "Tipo", "Teléfono", "Fecha Registro"];
  const filas = todosLosUsuarios.map(u => [
    u.id,
    u.usuario,
    u.nombre    || "",
    u.correo    || "",
    u.tipo,
    u.telefono  || "",
    u.fecha_registro ? u.fecha_registro.split(" ")[0] : "",
  ]);

  const csv  = [cabeceras, ...filas].map(r => r.map(v => `"${String(v).replace(/"/g,'""')}"`).join(",")).join("\n");
  const nombre = `usuarios_${new Date().toISOString().split("T")[0]}.csv`;
  // Web: descarga el archivo. APK: lo guarda y abre "Compartir" (Drive, WhatsApp, correo...)
  window.guardarArchivoTexto(nombre, "\uFEFF" + csv, "text/csv;charset=utf-8")
    .then(r => { if (r !== "cancelado") mostrarToast("success", "✅ CSV exportado"); })
    .catch(() => mostrarToast("error", "No se pudo exportar el CSV"));
}

// ================================================
// HELPERS MODALES
// ================================================
function abrirModal(id) {
  document.getElementById(id).classList.add("activo");
  document.body.style.overflow = "hidden";
}

function cerrarModal(id) {
  document.getElementById(id).classList.remove("activo");
  document.body.style.overflow = "";
}

// Cerrar modales al hacer clic fuera
document.addEventListener("click", function (e) {
  document.querySelectorAll(".modal-overlay.activo").forEach(m => {
    if (e.target === m) cerrarModal(m.id);
  });
});

// ================================================
// HELPERS UI
// ================================================
function mostrarSpinner(show) {
  const el = document.getElementById("spinner");
  if (el) el.style.display = show ? "flex" : "none";
}

function mostrarToast(tipo, texto) {
  const toast = document.getElementById("toast");
  toast.textContent = texto;
  toast.className   = `toast toast-${tipo} activo`;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => toast.classList.remove("activo"), 3500);
}

function mostrarMsgModal(id, tipo, texto) {
  document.getElementById(id).innerHTML =
    `<div class="msg ${tipo}">${texto}</div>`;
}

function mensajeErrorRespuesta(resultado, estado) {
  if (typeof resultado?.error === "string" && resultado.error) return resultado.error;
  if (typeof resultado?.detail === "string" && resultado.detail) return resultado.detail;
  if (typeof resultado?.detail?.error === "string" && resultado.detail.error) return resultado.detail.error;
  return estado ? `No se pudo completar la operación (HTTP ${estado}).` : "No se pudo completar la operación.";
}

function escHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

