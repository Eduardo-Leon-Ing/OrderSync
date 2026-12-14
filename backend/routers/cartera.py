"""Router de cartera / cuentas por cobrar (equivalente a php/cartera_api.php)."""

from typing import Any

from fastapi import APIRouter, Depends, Query, Request

from backend.db import execute, fetch_all, fetch_one, get_db
from backend.security import ApiError, error_fecha, nulo, requiere_rol, requiere_sesion, verificar_csrf

router = APIRouter(dependencies=[Depends(verificar_csrf)])


def _validar_cuenta(body: dict[str, Any]) -> dict[str, Any]:
    cliente = str(body.get("cliente") or "").strip()
    try:
        monto = float(body.get("monto") if body.get("monto") is not None else -1)
    except (TypeError, ValueError):
        monto = -1.0
    fecha_venc = nulo(body.get("fecha_vencimiento"))

    if not cliente or len(cliente) > 150:
        raise ApiError("El cliente es obligatorio (máx 150 caracteres)")
    if monto < 0:
        raise ApiError("El monto debe ser un número mayor o igual a 0")
    if err := error_fecha(fecha_venc, "fecha de vencimiento"):
        raise ApiError(err)

    return {
        "cliente": cliente,
        "monto": monto,
        "fecha_vencimiento": fecha_venc,
        "estado": nulo(body.get("estado")) or "pendiente",
        "tipo_deuda": nulo(body.get("tipo_deuda")),
        "telefono": nulo(body.get("telefono")),
        "descripcion": nulo(body.get("descripcion")),
        "observaciones": nulo(body.get("observaciones")),
    }


@router.get("/php/cartera_api.php")
def listar_cartera(request: Request, conn: Any = Depends(get_db)):
    requiere_rol("admin")(requiere_sesion(request, conn))
    return fetch_all(conn, "SELECT * FROM cartera ORDER BY id DESC")


@router.post("/php/cartera_api.php")
async def crear_cuenta(request: Request, conn: Any = Depends(get_db)):
    requiere_rol("admin")(requiere_sesion(request, conn))
    d = _validar_cuenta(await request.json())
    execute(
        conn,
        "INSERT INTO cartera (cliente, monto, fecha_vencimiento, estado, tipo_deuda, telefono, descripcion, observaciones) "
        "VALUES (%s, %s, %s, %s, %s, %s, %s, %s)",
        tuple(d.values()),
    )
    return {"success": True, "mensaje": "Cuenta guardada correctamente"}


@router.put("/php/cartera_api.php")
async def editar_cuenta(request: Request, conn: Any = Depends(get_db)):
    requiere_rol("admin")(requiere_sesion(request, conn))
    body = await request.json()
    cuenta_id = int(body.get("id") or 0)
    if not cuenta_id or not fetch_one(conn, "SELECT id FROM cartera WHERE id = %s", (cuenta_id,)):
        raise ApiError("Datos inválidos o falta el ID")
    d = _validar_cuenta(body)
    execute(
        conn,
        "UPDATE cartera SET cliente=%s, monto=%s, fecha_vencimiento=%s, estado=%s, "
        "tipo_deuda=%s, telefono=%s, descripcion=%s, observaciones=%s WHERE id=%s",
        (*d.values(), cuenta_id),
    )
    return {"success": True, "mensaje": "Cuenta actualizada correctamente"}


@router.delete("/php/cartera_api.php")
def eliminar_cuenta(request: Request, id: int = Query(default=0), conn: Any = Depends(get_db)):
    requiere_rol("admin")(requiere_sesion(request, conn))
    if id <= 0:
        raise ApiError("ID inválido")
    execute(conn, "DELETE FROM cartera WHERE id = %s", (id,))
    return {"success": True, "mensaje": "Cuenta eliminada correctamente"}
