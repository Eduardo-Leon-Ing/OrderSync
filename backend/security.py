"""Seguridad, sesiones, CSRF, roles y contraseñas (equivalente a php/nucleo.php)."""

import hashlib
import hmac
import re
from datetime import date, datetime
from typing import Any

import bcrypt
from fastapi import Depends, HTTPException, Request
from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer

from backend.config import settings
from backend.db import execute, fetch_one, get_db


class ApiError(HTTPException):
    """Error HTTP con el formato JSON esperado por el frontend: {success: False, error: ...}."""

    def __init__(self, message: str, status_code: int = 422, extra: dict[str, Any] | None = None):
        detail = {"success": False, "error": message}
        if extra:
            detail.update(extra)
        super().__init__(status_code=status_code, detail=detail)


def verificar_csrf(request: Request) -> None:
    """Exige X-Requested-With: XMLHttpRequest en métodos distintos de GET (como nucleo.php)."""
    if request.method != "GET" and request.headers.get("X-Requested-With", "") != "XMLHttpRequest":
        raise ApiError("Petición no permitida. Recarga la página.", status_code=403)


PASSWORD_MAX_BYTES = 72  # límite de bcrypt


def error_longitud_password(password: str) -> str | None:
    if len(password.encode("utf-8")) > PASSWORD_MAX_BYTES:
        return "La contraseña es demasiado larga (máximo 72 caracteres sin tildes ni emojis)"
    return None


def hash_password(password: str) -> str:
    if err := error_longitud_password(password):
        raise ApiError(err)
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def password_valida(conn: Any, id_usuario: int, guardado: str, password: str) -> bool:
    """Valida bcrypt o SHA-256 heredado (actualizando automáticamente a bcrypt si coincide)."""
    if re.fullmatch(r"[a-f0-9]{64}", guardado, flags=re.IGNORECASE):
        calculado = hashlib.sha256(password.encode("utf-8")).hexdigest()
        if not hmac.compare_digest(guardado.lower(), calculado):
            return False
        nuevo_hash = hash_password(password)
        execute(conn, "UPDATE usuarios SET password = %s WHERE id = %s", (nuevo_hash, id_usuario))
        return True

    try:
        return bcrypt.checkpw(password.encode("utf-8"), guardado.encode("utf-8"))
    except ValueError:
        return False


def codigo_valido(codigo: str, clave: str) -> bool:
    esperado = str(getattr(settings, clave, "") or "")
    return bool(esperado) and hmac.compare_digest(esperado, codigo)


def _token_serializer() -> URLSafeTimedSerializer:
    return URLSafeTimedSerializer(settings.secret_key, salt="ordersync-auth")


def _huella_password(hash_guardado: str) -> str:
    """Huella corta del hash de la contraseña: si la contraseña cambia, los tokens viejos dejan de valer."""
    return hashlib.sha256(f"ordersync-token:{hash_guardado}".encode("utf-8")).hexdigest()[:16]


def crear_token_sesion(usuario_id: int, hash_guardado: str) -> str:
    """Genera un token firmado para clientes móviles (Capacitor / API)."""
    return _token_serializer().dumps({"uid": int(usuario_id), "pv": _huella_password(hash_guardado)})


def leer_token_sesion(token: str) -> tuple[int, str] | None:
    try:
        data = _token_serializer().loads(token, max_age=settings.token_max_age_seconds)
        uid = int(data.get("uid") or 0)
        huella = str(data.get("pv") or "")
        return (uid, huella) if uid > 0 and huella else None
    except (BadSignature, SignatureExpired, TypeError, ValueError, AttributeError):
        return None


def usuario_sesion(request: Request, conn: Any = Depends(get_db)) -> dict[str, Any] | None:
    huella: str | None = None
    auth = request.headers.get("Authorization", "").strip()
    if auth.lower().startswith("bearer "):
        token = auth[7:].strip()
        datos = leer_token_sesion(token) if token else None
        if not datos:
            return None
        uid, huella = datos
    else:
        uid = request.session.get("usuario_id")

    if not uid:
        return None
    u = fetch_one(
        conn,
        "SELECT id, usuario, tipo, nombre, correo, telefono, direccion, foto_perfil, fecha_registro, password "
        "FROM usuarios WHERE id = %s",
        (int(uid),),
    )
    if not u:
        return None
    hash_guardado = str(u.pop("password") or "")
    if huella is not None and not hmac.compare_digest(huella, _huella_password(hash_guardado)):
        return None
    return u


def es_superadmin(u: dict[str, Any] | None) -> bool:
    return (u or {}).get("tipo") == "superadmin"


def es_admin(u: dict[str, Any] | None) -> bool:
    return (u or {}).get("tipo") in ("admin", "superadmin")


def es_personal(u: dict[str, Any] | None) -> bool:
    return (u or {}).get("tipo") in ("admin", "empleado", "superadmin")


def requiere_sesion(request: Request, conn: Any = Depends(get_db)) -> dict[str, Any]:
    u = usuario_sesion(request, conn)
    if not u:
        raise ApiError("Debes iniciar sesión", status_code=401)
    return u


def requiere_rol(*roles: str):
    """Dependencia FastAPI que valida sesión y rol (superadmin pasa siempre)."""

    def _checker(u: dict[str, Any] = Depends(requiere_sesion)) -> dict[str, Any]:
        if not es_superadmin(u) and u.get("tipo") not in roles:
            raise ApiError("Acceso denegado: no tienes permisos", status_code=403)
        return u

    return _checker


def datos_sesion(u: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": int(u["id"]),
        "usuario": u["usuario"],
        "tipo": "admin" if es_superadmin(u) else u["tipo"],
        "superadmin": es_superadmin(u),
        "nombre": u["nombre"],
        "telefono": u["telefono"],
        "direccion": u["direccion"],
    }


def error_fecha(valor: str | None, nombre: str) -> str | None:
    val = (valor or "").strip()
    if not val:
        return None
    try:
        parsed = datetime.strptime(val, "%Y-%m-%d").date()
    except ValueError:
        return f"📅 La {nombre} no es una fecha válida"

    f_min = date.fromisoformat(settings.fecha_min)
    f_max = date.fromisoformat(settings.fecha_max)
    if parsed < f_min or parsed > f_max:
        return f"📅 La {nombre} debe estar entre {f_min.strftime('%d/%m/%Y')} y {f_max.strftime('%d/%m/%Y')}"
    return None


def nulo(v: Any) -> Any:
    if isinstance(v, str):
        v = v.strip()
    return None if v in ("", None) else v
