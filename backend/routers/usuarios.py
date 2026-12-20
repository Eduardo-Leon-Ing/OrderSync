"""Router de usuarios, autenticación y perfiles (equivalente a php/usuarios_api.php)."""

import re
import time
from typing import Any

from fastapi import APIRouter, Depends, Query, Request

from backend.archivos import borrar_archivo, es_archivo_subido, guardar_archivo
from backend.db import execute, fetch_all, fetch_one, get_db
from backend.security import (
    ApiError,
    codigo_valido,
    crear_token_sesion,
    datos_sesion,
    error_longitud_password,
    es_superadmin,
    hash_password,
    password_valida,
    requiere_rol,
    requiere_sesion,
    usuario_sesion,
    verificar_csrf,
)

router = APIRouter(dependencies=[Depends(verificar_csrf)])

TIPOS_VALIDOS = {"usuario", "empleado", "admin"}
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s.]+\.[^@\s]+$")
USUARIO_RE = re.compile(r"^[A-Za-z0-9_.-]+$")


def _detectar_mime_imagen(data: bytes) -> str | None:
    if data.startswith(b"\xff\xd8\xff"):
        return "jpg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "png"
    if data.startswith((b"GIF87a", b"GIF89a")):
        return "gif"
    if len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "webp"
    return None


def _error_credenciales(usuario: str, password: str, confirmar: str) -> str | None:
    if len(usuario) < 3 or len(usuario) > 50 or not USUARIO_RE.fullmatch(usuario):
        return "El usuario debe tener entre 3 y 50 caracteres (letras, números, punto, guion o guion bajo)"
    if password != confirmar:
        return "Las contraseñas no coinciden"
    if len(password) < 6:
        return "La contraseña debe tener al menos 6 caracteres"
    return error_longitud_password(password)


def _proteger_superadmin(conn: Any, yo: dict[str, Any], id_objetivo: int) -> dict[str, Any]:
    objetivo = fetch_one(conn, "SELECT id, tipo FROM usuarios WHERE id = %s", (id_objetivo,))
    if not objetivo:
        raise ApiError("Usuario no encontrado", status_code=404)
    if es_superadmin(objetivo) and not es_superadmin(yo):
        raise ApiError("No puedes modificar la cuenta del super administrador", status_code=403)
    return objetivo


async def _json_body(request: Request) -> dict[str, Any]:
    try:
        data = await request.json()
        return data if isinstance(data, dict) else {}
    except Exception:
        return {}


@router.api_route("/php/usuarios_api.php", methods=["GET", "POST"])
async def usuarios_api(
    request: Request,
    action: str = Query(default=""),
    conn: Any = Depends(get_db),
):
    if action == "sesion":
        u = usuario_sesion(request, conn)
        return {"success": True, "sesion": datos_sesion(u) if u else None}

    if action == "registro":
        body = await _json_body(request)
        usuario = str(body.get("usuario") or "").strip()
        password = str(body.get("password") or "").strip()
        confirmar = str(body.get("confirmar") or "").strip()
        tipo = str(body.get("tipo") or "usuario").strip()
        codigo = str(body.get("codigo") or "").strip()

        if not usuario or not password:
            raise ApiError("Usuario y contraseña son obligatorios")
        if err := _error_credenciales(usuario, password, confirmar):
            raise ApiError(err)
        if tipo not in TIPOS_VALIDOS:
            raise ApiError("Tipo de cuenta inválido")
        if tipo == "admin" and not codigo_valido(codigo, "codigo_admin"):
            raise ApiError("Código de administrador incorrecto")
        if tipo == "empleado" and not codigo_valido(codigo, "codigo_empleado"):
            raise ApiError("Código de empleado incorrecto")
        if fetch_one(conn, "SELECT id FROM usuarios WHERE usuario = %s", (usuario,)):
            raise ApiError("Este usuario ya existe")

        execute(
            conn,
            "INSERT INTO usuarios (usuario, password, tipo) VALUES (%s, %s, %s)",
            (usuario, hash_password(password), tipo),
        )
        return {"success": True, "mensaje": "Registro exitoso"}

    if action == "login":
        body = await _json_body(request)
        usuario = str(body.get("usuario") or "").strip()
        password = str(body.get("password") or "").strip()
        tipo = str(body.get("tipo") or "usuario").strip()
        codigo = str(body.get("codigo") or "").strip()

        if not usuario or not password:
            raise ApiError("Completa todos los campos")
        if tipo == "admin" and not codigo_valido(codigo, "codigo_admin"):
            raise ApiError("Código de administrador incorrecto")

        cuenta = fetch_one(conn, "SELECT id, password, tipo FROM usuarios WHERE usuario = %s", (usuario,))
        if not cuenta or not password_valida(conn, int(cuenta["id"]), cuenta["password"], password):
            raise ApiError("Usuario o contraseña incorrectos", status_code=401)

        tipo_cuenta = "admin" if cuenta["tipo"] == "superadmin" else cuenta["tipo"]
        if tipo_cuenta != tipo:
            raise ApiError(f"Tipo de cuenta incorrecto. Tu cuenta es de tipo: {tipo_cuenta}")

        request.session.clear()
        request.session["usuario_id"] = int(cuenta["id"])
        # Se relee la fila: password_valida() pudo actualizar un hash SHA-256 antiguo a bcrypt
        u = fetch_one(
            conn,
            "SELECT id, usuario, tipo, nombre, telefono, direccion, password FROM usuarios WHERE id = %s",
            (int(cuenta["id"]),),
        )
        token = crear_token_sesion(int(u["id"]), str(u.pop("password") or ""))
        return {"success": True, "token": token, **datos_sesion(u)}

    if action == "logout":
        request.session.clear()
        return {"success": True, "mensaje": "Sesión cerrada"}

    if action == "perfil":
        u = requiere_sesion(request, conn)
        return {"success": True, "perfil": u}

    if action == "subir_foto":
        u = requiere_sesion(request, conn)
        form = await request.form()
        foto = form.get("foto")
        if not es_archivo_subido(foto):
            raise ApiError("No se recibió ninguna foto válida")
        contenido = await foto.read()
        if len(contenido) > 3 * 1024 * 1024:
            raise ApiError("La foto no puede pesar más de 3 MB")
        ext = _detectar_mime_imagen(contenido)
        if not ext:
            raise ApiError("Formato no permitido. Usa JPG, PNG, WEBP o GIF")

        seguro = re.sub(r"[^a-zA-Z0-9_-]", "_", u["usuario"])
        nombre_archivo = f"{seguro}_{int(time.time())}.{ext}"
        ruta = guardar_archivo(conn, f"imagenes/perfiles/{nombre_archivo}", ext, contenido)

        foto_anterior = u.get("foto_perfil") or ""
        if foto_anterior != ruta:
            borrar_archivo(conn, foto_anterior)

        execute(conn, "UPDATE usuarios SET foto_perfil = %s WHERE id = %s", (ruta, int(u["id"])))
        return {"success": True, "mensaje": "Foto actualizada", "foto_perfil": ruta}

    if action == "actualizar":
        u = requiere_sesion(request, conn)
        body = await _json_body(request)
        correo = str(body.get("correo") or "").strip()
        if correo and not EMAIL_RE.fullmatch(correo):
            raise ApiError("El correo no es válido")
        execute(
            conn,
            "UPDATE usuarios SET nombre = %s, correo = %s, telefono = %s, direccion = %s WHERE id = %s",
            (
                str(body.get("nombre") or "").strip()[:150],
                correo,
                str(body.get("telefono") or "").strip()[:30],
                str(body.get("direccion") or "").strip()[:255],
                int(u["id"]),
            ),
        )
        return {"success": True, "mensaje": "Perfil actualizado correctamente"}

    if action == "cambiar_password":
        u = requiere_sesion(request, conn)
        body = await _json_body(request)
        actual = str(body.get("actual") or "").strip()
        nueva = str(body.get("nueva") or "").strip()
        confirmar = str(body.get("confirmar") or "").strip()
        if nueva != confirmar:
            raise ApiError("Las contraseñas nuevas no coinciden")
        if len(nueva) < 6:
            raise ApiError("La nueva contraseña debe tener al menos 6 caracteres")
        if err := error_longitud_password(nueva):
            raise ApiError(err)

        row = fetch_one(conn, "SELECT password FROM usuarios WHERE id = %s", (int(u["id"]),))
        if not row or not password_valida(conn, int(u["id"]), row["password"], actual):
            raise ApiError("La contraseña actual es incorrecta")

        nuevo_hash = hash_password(nueva)
        execute(conn, "UPDATE usuarios SET password = %s WHERE id = %s", (nuevo_hash, int(u["id"])))
        # Los tokens anteriores dejan de valer: se entrega uno nuevo para que el APK siga con la sesión abierta
        return {
            "success": True,
            "mensaje": "Contraseña actualizada correctamente",
            "token": crear_token_sesion(int(u["id"]), nuevo_hash),
        }

    if action == "historial_compras":
        u = requiere_sesion(request, conn)
        nombre = str(u.get("nombre") or "")
        compras = fetch_all(
            conn,
            "SELECT id, producto, cantidad, precio_unitario, total, tipo_venta, metodo_pago, observaciones, "
            "DATE_FORMAT(fecha,'%%d/%%m/%%Y %%H:%%i') AS fecha_formato, "
            "DATE_FORMAT(fecha,'%%Y-%%m-%%d') AS fecha_orden "
            "FROM ventas "
            "WHERE id_usuario = %s OR LOWER(cliente) = LOWER(%s) OR (%s <> '' AND LOWER(cliente) = LOWER(%s)) "
            "ORDER BY fecha DESC",
            (int(u["id"]), u["usuario"], nombre, nombre),
        )
        total_gastado = sum(float(c.get("total") or 0) for c in compras)
        return {
            "success": True,
            "compras": compras,
            "total_pedidos": len(compras),
            "total_gastado": total_gastado,
        }

    if action == "listar":
        requiere_rol("admin", "empleado")(requiere_sesion(request, conn))
        usuarios = fetch_all(
            conn,
            "SELECT id, usuario, COALESCE(nombre, usuario) AS nombre_display, tipo FROM usuarios ORDER BY usuario ASC",
        )
        return {"success": True, "usuarios": usuarios}

    if action == "listar_admin":
        requiere_rol("admin")(requiere_sesion(request, conn))
        rows = fetch_all(
            conn,
            "SELECT id, usuario, tipo, COALESCE(nombre,'') AS nombre, COALESCE(correo,'') AS correo, "
            "COALESCE(telefono,'') AS telefono, COALESCE(direccion,'') AS direccion, foto_perfil, fecha_registro "
            "FROM usuarios ORDER BY fecha_registro DESC",
        )
        stats = {"total": len(rows), "admin": 0, "empleado": 0, "usuario": 0}
        for r in rows:
            clave = "admin" if r["tipo"] == "superadmin" else r["tipo"]
            if clave in stats:
                stats[clave] += 1
        return {"success": True, "usuarios": rows, "stats": stats}

    if action == "crear":
        requiere_rol("admin")(requiere_sesion(request, conn))
        body = await _json_body(request)
        usuario = str(body.get("usuario") or "").strip()
        password = str(body.get("password") or "").strip()
        confirmar = str(body.get("confirmar") or "").strip()
        tipo = str(body.get("tipo") or "usuario").strip()
        if err := _error_credenciales(usuario, password, confirmar):
            raise ApiError(err)
        if tipo not in TIPOS_VALIDOS:
            raise ApiError("Tipo inválido")
        if fetch_one(conn, "SELECT id FROM usuarios WHERE usuario = %s", (usuario,)):
            raise ApiError("Este usuario ya existe")
        execute(
            conn,
            "INSERT INTO usuarios (usuario, password, tipo) VALUES (%s, %s, %s)",
            (usuario, hash_password(password), tipo),
        )
        return {"success": True, "mensaje": "Usuario creado correctamente"}

    if action == "cambiar_tipo":
        yo = requiere_rol("admin")(requiere_sesion(request, conn))
        body = await _json_body(request)
        id_obj = int(body.get("id") or 0)
        tipo = str(body.get("tipo") or "").strip()
        if tipo not in TIPOS_VALIDOS:
            raise ApiError("Tipo inválido")
        if id_obj == int(yo["id"]):
            raise ApiError("No puedes cambiar tu propio tipo de cuenta")
        _proteger_superadmin(conn, yo, id_obj)
        execute(conn, "UPDATE usuarios SET tipo = %s WHERE id = %s", (tipo, id_obj))
        return {"success": True, "mensaje": "Tipo actualizado correctamente"}

    if action == "editar_usuario":
        yo = requiere_rol("admin")(requiere_sesion(request, conn))
        body = await _json_body(request)
        id_obj = int(body.get("id") or 0)
        if not id_obj:
            raise ApiError("ID de usuario inválido")
        _proteger_superadmin(conn, yo, id_obj)
        execute(
            conn,
            "UPDATE usuarios SET nombre = %s, correo = %s, telefono = %s, direccion = %s WHERE id = %s",
            (
                str(body.get("nombre") or "").strip(),
                str(body.get("correo") or "").strip(),
                str(body.get("telefono") or "").strip(),
                str(body.get("direccion") or "").strip(),
                id_obj,
            ),
        )
        return {"success": True, "mensaje": "Usuario actualizado correctamente"}

    if action == "resetear_password":
        yo = requiere_rol("admin")(requiere_sesion(request, conn))
        body = await _json_body(request)
        id_obj = int(body.get("id") or 0)
        nueva = str(body.get("nueva_password") or "").strip()
        if len(nueva) < 6:
            raise ApiError("La contraseña debe tener al menos 6 caracteres")
        if err := error_longitud_password(nueva):
            raise ApiError(err)
        if id_obj == int(yo["id"]):
            raise ApiError("Para cambiar tu propia contraseña usa la opción Cambiar contraseña de tu perfil")
        _proteger_superadmin(conn, yo, id_obj)
        execute(conn, "UPDATE usuarios SET password = %s WHERE id = %s", (hash_password(nueva), id_obj))
        return {"success": True, "mensaje": "Contraseña reseteada correctamente"}

    if action == "eliminar":
        yo = requiere_rol("admin")(requiere_sesion(request, conn))
        body = await _json_body(request)
        id_obj = int(body.get("id") or 0)
        if id_obj == int(yo["id"]):
            raise ApiError("No puedes eliminar tu propia cuenta")
        _proteger_superadmin(conn, yo, id_obj)
        execute(conn, "DELETE FROM usuarios WHERE id = %s", (id_obj,))
        return {"success": True, "mensaje": "Usuario eliminado correctamente"}

    raise ApiError("Acción no válida", status_code=404)
