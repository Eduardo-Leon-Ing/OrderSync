const API = "php/usuarios_api.php";

// ===============================
// INICIAR
// ===============================
document.addEventListener("DOMContentLoaded", async function() {

    // Sesión confirmada por el servidor (js/app.js). Si no hay sesión, app.js lleva al login.
    const sesion = await window.SESION_LISTA;
    if (!sesion) return;
    const usuario = sesion.usuario;
    const tipo    = sesion.tipo;

    cargarPerfil(usuario, tipo);

    // Formulario perfil
    document.getElementById("perfilForm").addEventListener("submit", async function(e) {
        e.preventDefault();
        await guardarPerfil(usuario);
    });

    // Formulario contraseña
    document.getElementById("passwordForm").addEventListener("submit", async function(e) {
        e.preventDefault();
        await cambiarPassword(usuario);
    });
});

// ===============================
// CARGAR PERFIL
// ===============================
async function cargarPerfil(usuario, tipo) {
    try {
        const res    = await fetch(`${API}?action=perfil&usuario=${encodeURIComponent(usuario)}`);
        const result = await res.json();

        if(!result.success) {
            mostrarMsg("perfilMsg", "error", "❌ Error cargando perfil");
            return;
        }

        const p = result.perfil;

        document.getElementById("perfilUsuario").value  = p.usuario;
        document.getElementById("perfilNombre").value   = p.nombre   || "";
        document.getElementById("perfilCorreo").value   = p.correo   || "";
        document.getElementById("perfilTelefono").value = p.telefono || "";
        document.getElementById("perfilDireccion").value= p.direccion|| "";

        // Header
        document.getElementById("perfilNombreHeader").textContent = p.nombre || p.usuario;
        document.getElementById("perfilFecha").textContent        = p.fecha_registro ? p.fecha_registro.split(" ")[0] : "-";

        // Avatar letra
        const inicial = (p.nombre || p.usuario).charAt(0).toUpperCase();
        document.getElementById("perfilAvatar").textContent = inicial;

        // Badge tipo
        const badge = document.getElementById("perfilBadge");
        const tipos = { admin: ["🔐 Administrador","badge-admin"], empleado: ["👷 Empleado","badge-empleado"], usuario: ["👤 Usuario","badge-usuario"] };
        const [label, cls] = tipos[p.tipo] || ["👤 Usuario","badge-usuario"];
        badge.textContent = label;
        badge.className   = `badge-tipo ${cls}`;

    } catch(err) {
        mostrarMsg("perfilMsg", "error", "❌ Error de conexión");
    }
}

// ===============================
// GUARDAR PERFIL
// ===============================
async function guardarPerfil(usuario) {
    const datos = {
        usuario,
        nombre:    document.getElementById("perfilNombre").value.trim(),
        correo:    document.getElementById("perfilCorreo").value.trim(),
        telefono:  document.getElementById("perfilTelefono").value.trim(),
        direccion: document.getElementById("perfilDireccion").value.trim()
    };

    try {
        const res    = await fetch(`${API}?action=actualizar`, {
            method:  "POST",
            headers: { "Content-Type": "application/json" },
            body:    JSON.stringify(datos)
        });
        const result = await res.json();

        if(result.success) {
            mostrarMsg("perfilMsg", "success", "✅ Perfil actualizado correctamente");
            // Actualizar nombre en localStorage
            localStorage.setItem("usuarioNombre", datos.nombre || usuario);
            document.getElementById("perfilNombreHeader").textContent = datos.nombre || usuario;
            document.getElementById("perfilAvatar").textContent = (datos.nombre || usuario).charAt(0).toUpperCase();
        } else {
            mostrarMsg("perfilMsg", "error", "❌ " + result.error);
        }
    } catch(err) {
        mostrarMsg("perfilMsg", "error", "❌ Error de conexión");
    }
}

// ===============================
// CAMBIAR CONTRASEÑA
// ===============================
async function cambiarPassword(usuario) {
    const actual    = document.getElementById("passActual").value;
    const nueva     = document.getElementById("passNueva").value;
    const confirmar = document.getElementById("passConfirmar").value;

    if(nueva !== confirmar) {
        mostrarMsg("passwordMsg", "error", "❌ Las contraseñas nuevas no coinciden");
        return;
    }

    if(nueva.length < 6) {
        mostrarMsg("passwordMsg", "error", "❌ La contraseña debe tener al menos 6 caracteres");
        return;
    }

    try {
        const res    = await fetch(`${API}?action=cambiar_password`, {
            method:  "POST",
            headers: { "Content-Type": "application/json" },
            body:    JSON.stringify({ usuario, actual, nueva, confirmar })
        });
        const result = await res.json();

        if(result.success) {
            if (result.token && localStorage.getItem("authToken")) localStorage.setItem("authToken", result.token);
            mostrarMsg("passwordMsg", "success", "✅ Contraseña cambiada correctamente");
            document.getElementById("passwordForm").reset();
        } else {
            mostrarMsg("passwordMsg", "error", "❌ " + result.error);
        }
    } catch(err) {
        mostrarMsg("passwordMsg", "error", "❌ Error de conexión");
    }
}

// ===============================
// HELPER MENSAJES
// ===============================
function mostrarMsg(id, tipo, texto) {
    const el = document.getElementById(id);
    el.innerHTML = `<div class="msg ${tipo}">${texto}</div>`;
    setTimeout(() => { el.innerHTML = ""; }, 4000);
}