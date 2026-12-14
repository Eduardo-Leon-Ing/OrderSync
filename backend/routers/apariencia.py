"""Router de apariencia del sitio (equivalente a php/apariencia_api.php)."""

import re
import time
from typing import Any

from fastapi import APIRouter, Depends, Query, Request, UploadFile

from backend.apariencia_config import CAMPOS, SECCIONES
from backend.config import ROOT_DIR
from backend.db import execute, fetch_all, get_db
from backend.security import ApiError, requiere_rol, requiere_sesion, verificar_csrf

router = APIRouter(dependencies=[Depends(verificar_csrf)])

CARPETA_SITIO = "imagenes/sitio"
YOUTUBE_RE = re.compile(
    r"^https?://(?:www\.|m\.)?(?:youtube\.com/(?:watch\?(?:.*&)?v=|embed/|shorts/)|youtu\.be/)([A-Za-z0-9_-]{11})"
)


def _id_youtube(url: str) -> str | None:
    m = YOUTUBE_RE.match(url.strip())
    return m.group(1) if m else None


def _valores_sitio(conn: Any) -> dict[str, Any]:
    valores: dict[str, Any] = {k: c["defecto"] for k, c in CAMPOS.items()}
    for fila in fetch_all(conn, "SELECT clave, valor FROM configuracion_sitio"):
        clave = fila["clave"]
        val = fila["valor"]
        if clave in valores and val is not None and val != "":
            valores[clave] = val
    return valores


def _guardar_valor(conn: Any, clave: str, valor: str | None) -> None:
    if not valor:
        execute(conn, "DELETE FROM configuracion_sitio WHERE clave = %s", (clave,))
    else:
        execute(
            conn,
            "INSERT INTO configuracion_sitio (clave, valor) VALUES (%s, %s) "
            "ON DUPLICATE KEY UPDATE valor = VALUES(valor)",
            (clave, valor),
        )


def _borrar_imagen_subida(ruta: str | None) -> None:
    if ruta and ruta.startswith(f"{CARPETA_SITIO}/"):
        (ROOT_DIR / ruta).unlink(missing_ok=True)


def _detectar_ext(data: bytes, es_favicon: bool) -> str | None:
    if es_favicon:
        if data.startswith(b"\x89PNG\r\n\x1a\n"):
            return "png"
        if data[:4] == b"\x00\x00\x01\x00":
            return "ico"
        return None
    if data.startswith(b"\xff\xd8\xff"):
        return "jpg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "png"
    if data.startswith((b"GIF87a", b"GIF89a")):
        return "gif"
    if len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "webp"
    return None


@router.get("/php/apariencia_api.php")
def obtener_apariencia(
    request: Request,
    action: str = Query(default=""),
    conn: Any = Depends(get_db),
):
    valores = _valores_sitio(conn)
    yt_id = _id_youtube(str(valores.get("marca_video") or ""))
    valores["marca_video_embed"] = f"https://www.youtube.com/embed/{yt_id}" if yt_id else None

    if action == "definicion":
        requiere_rol("superadmin")(requiere_sesion(request, conn))
        personalizados = [k for k, c in CAMPOS.items() if valores.get(k) != c["defecto"]]
        return {
            "success": True,
            "secciones": SECCIONES,
            "valores": valores,
            "personalizados": personalizados,
        }

    return {"success": True, "valores": valores}


@router.post("/php/apariencia_api.php")
async def guardar_apariencia(request: Request, conn: Any = Depends(get_db)):
    requiere_rol("superadmin")(requiere_sesion(request, conn))
    actuales = _valores_sitio(conn)
    form = await request.form()

    errores: dict[str, str] = {}
    cambios: dict[str, str | None] = {}
    subidas: dict[str, tuple[bytes, str]] = {}

    for clave, c in CAMPOS.items():
        tipo = c["tipo"]
        if tipo in ("imagen", "favicon"):
            archivo = form.get(clave)
            if isinstance(archivo, UploadFile) and archivo.filename:
                contenido = await archivo.read()
                es_favicon = tipo == "favicon"
                max_bytes = 512 * 1024 if es_favicon else 4 * 1024 * 1024
                ext = _detectar_ext(contenido, es_favicon)
                if len(contenido) > max_bytes:
                    errores[clave] = f"Es demasiado grande (máximo {'512 KB' if es_favicon else '4 MB'})."
                elif not ext:
                    errores[clave] = (
                        "Formato no permitido (PNG o ICO)."
                        if es_favicon
                        else "Formato no permitido (JPG, PNG, WEBP o GIF)."
                    )
                else:
                    subidas[clave] = (contenido, ext)
            elif form.get(f"restaurar_{clave}"):
                cambios[clave] = None
            continue

        valor = str(form.get(clave) or "").strip()
        max_len = 5000 if tipo == "textarea" else 255
        if valor:
            if len(valor) > max_len:
                errores[clave] = f"Es demasiado largo (máximo {max_len} caracteres)."
            elif tipo == "telefono" and not re.fullmatch(r"[0-9]{7,15}", valor):
                errores[clave] = "Solo números, con indicativo de país (7 a 15 dígitos)."
            elif tipo in ("url", "youtube") and not valor.startswith("https://"):
                errores[clave] = "Debe ser un enlace que empiece por https://"
            elif tipo == "youtube" and not _id_youtube(valor):
                errores[clave] = "No es un enlace de video de YouTube válido."

        cambios[clave] = None if (valor == "" or valor == c["defecto"]) else valor

    if errores:
        raise ApiError(
            "Revisa los campos marcados en rojo. No se guardó ningún cambio.",
            status_code=422,
            extra={"errores": errores},
        )

    carpeta = ROOT_DIR / CARPETA_SITIO
    carpeta.mkdir(parents=True, exist_ok=True)
    ts = int(time.time())
    for clave, (contenido, ext) in subidas.items():
        nombre = f"{clave}_{ts}.{ext}"
        (carpeta / nombre).write_bytes(contenido)
        _borrar_imagen_subida(actuales.get(clave))
        cambios[clave] = f"{CARPETA_SITIO}/{nombre}"

    for clave, valor in cambios.items():
        if valor is None and CAMPOS[clave]["tipo"] in ("imagen", "favicon"):
            _borrar_imagen_subida(actuales.get(clave))
        _guardar_valor(conn, clave, valor)

    return {"success": True, "mensaje": "✅ Cambios guardados. Ya se ven en el sitio."}
