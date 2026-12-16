"""Punto de entrada FastAPI para OrderSync."""

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from starlette.middleware.sessions import SessionMiddleware

from backend.config import ROOT_DIR, settings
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

app = FastAPI(title="OrderSync API", version="2.0.0")

_cors_origins = [o.strip() for o in settings.cors_origins.split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.add_middleware(
    SessionMiddleware,
    secret_key=settings.secret_key,
    session_cookie=settings.session_cookie_name,
    same_site="lax",
    https_only=settings.https,
)


@app.exception_handler(ApiError)
async def api_error_handler(_request: Request, exc: ApiError) -> JSONResponse:
    return JSONResponse(status_code=exc.status_code, content=exc.detail)


@app.exception_handler(Exception)
async def server_error_handler(_request: Request, _exc: Exception) -> JSONResponse:
    return JSONResponse(status_code=500, content={"success": False, "error": "Error del servidor"})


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


@app.get("/", include_in_schema=False)
def root_redirect():
    return RedirectResponse(url="/indexcliente.html")


app.mount("/", StaticFiles(directory=str(ROOT_DIR), html=True), name="static")
