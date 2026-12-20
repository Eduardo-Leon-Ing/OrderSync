"""Punto de entrada FastAPI para OrderSync.

Un solo servidor atiende a la versión web (sirve el HTML/CSS/JS) y a la app Android (APK),
y ambos usan la misma base de datos MySQL.
"""

import logging
from contextlib import asynccontextmanager
from pathlib import PurePosixPath

import pymysql
from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse, RedirectResponse, Response
from fastapi.staticfiles import StaticFiles
from starlette.middleware.sessions import SessionMiddleware

from backend.archivos import CARPETAS_SUBIDAS, NOMBRE_SEGURO_RE, asegurar_esquema, leer_archivo
from backend.config import ROOT_DIR, settings
from backend.db import get_connection
from backend.routers import (
    apariencia,
    bebidas,
    cartera,
    domicilios,
    inventario,
    proveedores,
    recetas,
    usuarios,
    ventas,
)
from backend.security import ApiError

log = logging.getLogger("ordersync")

# La validación de SECRET_KEY (no arrancar en producción con una clave insegura) está en backend/config.py


@asynccontextmanager
async def lifespan(_app: FastAPI):
    # Crea las tablas nuevas (imágenes subidas, deudas a proveedores) si la base es de una versión anterior
    try:
        conn = get_connection()
        try:
            asegurar_esquema(conn)
        finally:
            conn.close()
    except Exception as exc:  # la app debe arrancar aunque la base no responda todavía
        log.warning("No se pudo verificar el esquema de la base de datos al iniciar: %s", exc)
    yield


app = FastAPI(title="OrderSync API", version="2.1.0", lifespan=lifespan)

_cors_origins = [o.strip() for o in settings.cors_origins.split(",") if o.strip()]

app.add_middleware(
    SessionMiddleware,
    secret_key=settings.secret_key,
    session_cookie=settings.session_cookie_name,
    same_site="lax",
    https_only=settings.https,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _cabeceras_cors(request: Request) -> dict[str, str]:
    """Cabeceras CORS para respuestas que no pasan por CORSMiddleware (errores 500)."""
    origin = request.headers.get("origin")
    if origin and origin in _cors_origins:
        return {"Access-Control-Allow-Origin": origin, "Access-Control-Allow-Credentials": "true", "Vary": "Origin"}
    return {}


@app.exception_handler(ApiError)
async def api_error_handler(_request: Request, exc: ApiError) -> JSONResponse:
    return JSONResponse(status_code=exc.status_code, content=exc.detail)


ERRORES_CONEXION_BD = {1040, 1045, 2003, 2005, 2006, 2013}


@app.exception_handler(pymysql.err.MySQLError)
async def db_error_handler(request: Request, exc: pymysql.err.MySQLError) -> JSONResponse:
    codigo = exc.args[0] if exc.args else None
    log.error("Error de MySQL en %s %s: %s", request.method, request.url.path, exc)
    if isinstance(exc, pymysql.err.OperationalError) and codigo in ERRORES_CONEXION_BD:
        return JSONResponse(
            status_code=503,
            content={"success": False, "error": "No se pudo conectar con la base de datos. Intenta de nuevo en un momento."},
        )
    return JSONResponse(status_code=500, content={"success": False, "error": "Error de base de datos"})


@app.exception_handler(Exception)
async def server_error_handler(request: Request, exc: Exception) -> JSONResponse:
    # Este manejador corre fuera de CORSMiddleware: sin estas cabeceras el APK vería un "error de red"
    log.error("Error no controlado en %s %s", request.method, request.url.path, exc_info=exc)
    return JSONResponse(
        status_code=500,
        content={"success": False, "error": "Error del servidor"},
        headers=_cabeceras_cors(request),
    )


for router in (
    usuarios.router,
    apariencia.router,
    inventario.router,
    recetas.router,
    bebidas.router,
    proveedores.router,
    ventas.router,
    domicilios.router,
    cartera.router,
):
    app.include_router(router)


@app.api_route("/healthz", methods=["GET", "HEAD"], include_in_schema=False)
def healthz(db: int = Query(default=0)):
    """Comprobación rápida para Render, monitores externos y el botón "Guardar servidor" del APK.

    Con ?db=1 también comprueba la conexión a MySQL ("db") y que las tablas de OrderSync existan ("esquema").
    """
    estado: dict[str, object] = {"ok": True, "servicio": "OrderSync", "version": app.version}
    if db:
        try:
            conn = get_connection()
        except Exception as exc:
            log.warning("healthz: la base de datos no responde: %s", exc)
            estado["db"] = False
            return estado
        estado["db"] = True
        try:
            with conn.cursor() as cur:
                cur.execute("SELECT 1 FROM usuarios LIMIT 1")
            estado["esquema"] = True
        except Exception as exc:
            log.warning("healthz: faltan las tablas de OrderSync en DB_NOMBRE: %s", exc)
            estado["esquema"] = False
        finally:
            conn.close()
    return estado


# ---------------------------------------------------------------------------
# Imágenes subidas: se leen de la tabla archivos_subidos (misma base para web y APK).
# Si no están en la base, se busca el archivo en disco (imágenes incluidas en el repositorio).
# ---------------------------------------------------------------------------
EXTENSIONES_IMAGEN = {".jpg", ".jpeg", ".png", ".webp", ".gif", ".ico"}


def _servir_imagen_subida(carpeta: str, archivo: str) -> Response:
    if not NOMBRE_SEGURO_RE.fullmatch(archivo):
        raise HTTPException(status_code=404)
    fila = None
    try:
        conn = get_connection()
        try:
            fila = leer_archivo(conn, f"imagenes/{carpeta}/{archivo}")
        finally:
            conn.close()
    except pymysql.err.MySQLError as exc:
        log.warning("No se pudo leer la imagen %s/%s de la base: %s", carpeta, archivo, exc)
    if fila:
        return Response(
            content=fila["datos"],
            media_type=fila["mime"],
            headers={"Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff"},
        )
    en_disco = ROOT_DIR / "imagenes" / carpeta / archivo
    if PurePosixPath(archivo).suffix.lower() in EXTENSIONES_IMAGEN and en_disco.is_file():
        return FileResponse(en_disco)
    raise HTTPException(status_code=404)


def _ruta_imagen(carpeta: str):
    def servir(archivo: str) -> Response:
        return _servir_imagen_subida(carpeta, archivo)

    return servir


for _carpeta in CARPETAS_SUBIDAS:
    app.add_api_route(f"/imagenes/{_carpeta}/{{archivo}}", _ruta_imagen(_carpeta), methods=["GET"], include_in_schema=False)


@app.get("/", include_in_schema=False)
def root_redirect():
    return RedirectResponse(url="/indexcliente.html")


# ---------------------------------------------------------------------------
# Frontend estático: solo páginas, estilos, scripts e imágenes. Nunca .env, SQL, código del backend, etc.
# ---------------------------------------------------------------------------
EXTENSIONES_FRONTEND = {".html", ".css", ".js", ".svg", ".woff", ".woff2", ".ttf"} | EXTENSIONES_IMAGEN
CARPETAS_PRIVADAS = {"backend", "sql", "php", "scripts", "node_modules", "www", "android", "assets", "venv", "__pycache__"}


class FrontendStatic(StaticFiles):
    async def get_response(self, path: str, scope):  # type: ignore[override]
        partes = [p for p in PurePosixPath(path.replace("\\", "/")).parts if p not in ("", ".", "/")]
        if partes and (
            any(p.startswith(".") for p in partes)
            or partes[0].lower() in CARPETAS_PRIVADAS
            or PurePosixPath(partes[-1]).suffix.lower() not in EXTENSIONES_FRONTEND
        ):
            raise HTTPException(status_code=404)
        return await super().get_response(path, scope)


app.mount("/", FrontendStatic(directory=str(ROOT_DIR), html=True), name="static")
