"""Imágenes subidas por los usuarios, guardadas en la base de datos.

Las fotos de perfil, imágenes de productos/bebidas y las imágenes de Apariencia se guardan en la
tabla `archivos_subidos` (y no en el disco del servidor) por dos razones:
  - La web y el APK leen la MISMA base de datos, así que ven las mismas imágenes.
  - En hostings gratuitos (Render free) el disco se borra en cada reinicio o despliegue.

La ruta que se guarda en las demás tablas sigue siendo relativa (p. ej. `imagenes/productos/x.jpg`);
el backend la sirve en GET /imagenes/{carpeta}/{archivo} (ver backend/main.py).
"""

import logging
import re
from typing import Any

from starlette.datastructures import UploadFile as StarletteUploadFile

from backend.config import ROOT_DIR
from backend.db import execute, fetch_one

log = logging.getLogger("ordersync.archivos")

CARPETAS_SUBIDAS = ("productos", "perfiles", "sitio")
# Sin "/" ni "\\" y sin empezar por "." (los nombres generados pueden empezar por "_" o "-", p. ej. "Ñame" -> "_ame")
NOMBRE_SEGURO_RE = re.compile(r"^[A-Za-z0-9_-][A-Za-z0-9_.-]{0,200}$")

MIME_POR_EXT = {
    "jpg": "image/jpeg",
    "jpeg": "image/jpeg",
    "png": "image/png",
    "gif": "image/gif",
    "webp": "image/webp",
    "ico": "image/x-icon",
}

ESQUEMA_SQL = (
    """
    CREATE TABLE IF NOT EXISTS `archivos_subidos` (
      `ruta` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
      `mime` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
      `datos` mediumblob NOT NULL,
      `creado` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (`ruta`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    """,
    """
    CREATE TABLE IF NOT EXISTS `proveedores_deudas` (
      `id` int NOT NULL AUTO_INCREMENT,
      `proveedor` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
      `concepto` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
      `monto` double NOT NULL DEFAULT '0',
      `fecha_vencimiento` date DEFAULT NULL,
      `estado` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT 'pendiente',
      `categoria` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT 'insumos',
      `telefono` varchar(30) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
      `observaciones` text COLLATE utf8mb4_unicode_ci,
      `fecha_registro` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (`id`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    """,
)


def asegurar_esquema(conn: Any) -> None:
    """Crea las tablas nuevas si no existen (bases importadas antes de esta versión)."""
    for sql in ESQUEMA_SQL:
        execute(conn, sql)


def es_archivo_subido(valor: Any) -> bool:
    """True si el campo del formulario es un archivo con nombre.

    request.form() devuelve el UploadFile de Starlette; el de FastAPI es una subclase,
    por eso se compara contra la clase de Starlette.
    """
    return isinstance(valor, StarletteUploadFile) and bool(valor.filename)


def guardar_archivo(conn: Any, ruta: str, ext: str, datos: bytes) -> str:
    """Guarda la imagen en la base y devuelve la misma ruta relativa."""
    mime = MIME_POR_EXT.get(ext.lower(), "application/octet-stream")
    execute(
        conn,
        "INSERT INTO archivos_subidos (ruta, mime, datos) VALUES (%s, %s, %s) "
        "ON DUPLICATE KEY UPDATE mime = VALUES(mime), datos = VALUES(datos)",
        (ruta, mime, datos),
    )
    return ruta


def borrar_archivo(conn: Any, ruta: str | None) -> None:
    """Borra una imagen subida (de la base y, si existe, la copia antigua en disco)."""
    if not ruta:
        return
    partes = ruta.split("/")
    if len(partes) != 3 or partes[0] != "imagenes" or partes[1] not in CARPETAS_SUBIDAS:
        return
    if not NOMBRE_SEGURO_RE.fullmatch(partes[2]):
        return
    execute(conn, "DELETE FROM archivos_subidos WHERE ruta = %s", (ruta,))
    try:
        (ROOT_DIR / "imagenes" / partes[1] / partes[2]).unlink(missing_ok=True)
    except OSError:
        log.warning("No se pudo borrar el archivo en disco %s", ruta)


def leer_archivo(conn: Any, ruta: str) -> dict[str, Any] | None:
    return fetch_one(conn, "SELECT mime, datos FROM archivos_subidos WHERE ruta = %s", (ruta,))
