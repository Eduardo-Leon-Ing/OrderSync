"""Router de deudas a proveedores (equivalente a php/proveedores_api.php)."""

from typing import Any

from fastapi import APIRouter, Depends, Query, Request

from backend.db import execute, fetch_all, get_db
from backend.security import ApiError, requiere_rol, requiere_sesion, verificar_csrf

router = APIRouter(dependencies=[Depends(verificar_csrf)])


@router.get("/php/proveedores_api.php")
def listar_proveedores(request: Request, conn: Any = Depends(get_db)):
    requiere_rol("admin")(requiere_sesion(request, conn))
    return fetch_all(conn, "SELECT * FROM proveedores_deudas ORDER BY id DESC")


@router.post("/php/proveedores_api.php")
async def crear_proveedor(request: Request, conn: Any = Depends(get_db)):
    requiere_rol("admin")(requiere_sesion(request, conn))
    try:
        body = await request.json()
    except Exception:
        body = None
    if not isinstance(body, dict) or not body:
        raise ApiError("No se recibieron datos")

    proveedor = str(body.get("proveedor") or "").strip()
    concepto = str(body.get("concepto") or "").strip()
    monto = float(body.get("monto") or 0)
    if not proveedor or not concepto or monto <= 0:
        raise ApiError("Proveedor, concepto y monto son obligatorios")

    _, new_id = execute(
        conn,
        "INSERT INTO proveedores_deudas (proveedor, concepto, monto, fecha_vencimiento, estado, categoria, telefono, observaciones) "
        "VALUES (%s, %s, %s, %s, %s, %s, %s, %s)",
        (
            proveedor,
            concepto,
            monto,
            str(body.get("fecha_vencimiento") or "").strip(),
            str(body.get("estado") or "pendiente").strip(),
            str(body.get("categoria") or "insumos").strip(),
            str(body.get("telefono") or "").strip(),
            str(body.get("observaciones") or "").strip(),
        ),
    )
    return {"success": True, "id": new_id, "mensaje": "Deuda registrada correctamente"}


@router.put("/php/proveedores_api.php")
async def editar_proveedor(request: Request, conn: Any = Depends(get_db)):
    requiere_rol("admin")(requiere_sesion(request, conn))
    try:
        body = await request.json()
    except Exception:
        body = None
    if not isinstance(body, dict) or "id" not in body:
        raise ApiError("Datos inválidos o falta ID")

    execute(
        conn,
        "UPDATE proveedores_deudas SET proveedor=%s, concepto=%s, monto=%s, fecha_vencimiento=%s, "
        "estado=%s, categoria=%s, telefono=%s, observaciones=%s WHERE id=%s",
        (
            str(body.get("proveedor") or "").strip(),
            str(body.get("concepto") or "").strip(),
            float(body.get("monto") or 0),
            str(body.get("fecha_vencimiento") or "").strip(),
            str(body.get("estado") or "pendiente").strip(),
            str(body.get("categoria") or "insumos").strip(),
            str(body.get("telefono") or "").strip(),
            str(body.get("observaciones") or "").strip(),
            int(body["id"]),
        ),
    )
    return {"success": True, "mensaje": "Deuda actualizada correctamente"}


@router.delete("/php/proveedores_api.php")
def eliminar_proveedor(request: Request, id: int = Query(default=0), conn: Any = Depends(get_db)):
    requiere_rol("admin")(requiere_sesion(request, conn))
    if id <= 0:
        raise ApiError("ID inválido")
    affected, _ = execute(conn, "DELETE FROM proveedores_deudas WHERE id = %s", (id,))
    if affected == 0:
        raise ApiError("No se encontró el registro", status_code=404)
    return {"success": True, "mensaje": "Deuda eliminada"}
