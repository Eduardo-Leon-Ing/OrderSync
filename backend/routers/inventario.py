"""Router de inventario (equivalente a php/inventario_api.php)."""

from typing import Any

from fastapi import APIRouter, Depends, Request

from backend.db import execute, fetch_all, fetch_one, get_db
from backend.security import ApiError, error_fecha, nulo, requiere_rol, requiere_sesion, verificar_csrf

router = APIRouter(dependencies=[Depends(verificar_csrf)])


def _rechazar_bebida(conn: Any, item_id: int) -> None:
    b = fetch_one(
        conn,
        "SELECT nombre_producto FROM productos_info WHERE inventario_id = %s AND tipo = 'envasado'",
        (item_id,),
    )
    if b:
        raise ApiError(
            f'"{b["nombre_producto"]}" es una bebida envasada: edítala o elimínala desde la sección Bebidas.'
        )


def _validar_item(body: dict[str, Any], con_receta: bool) -> dict[str, Any]:
    categoria = str(body.get("categoria") or "").strip()
    ingrediente = str(body.get("ingrediente") or "").strip()
    try:
        cantidad = float(body.get("cantidad") if body.get("cantidad") is not None else -1)
    except (TypeError, ValueError):
        cantidad = -1.0
    unidad = str(body.get("unidad") or "").strip()
    try:
        precio = float(body.get("precio") if body.get("precio") is not None else -1)
    except (TypeError, ValueError):
        precio = -1.0

    fecha_caducidad = nulo(body.get("fecha_caducidad"))
    if not categoria:
        raise ApiError("Debes seleccionar una categoría")
    if len(ingrediente) < 2 or len(ingrediente) > 150:
        raise ApiError("El nombre del ingrediente debe tener entre 2 y 150 caracteres")
    if cantidad < 0 or cantidad > 999999:
        raise ApiError("La cantidad debe ser un número entre 0 y 999.999")
    if not unidad:
        raise ApiError("Debes seleccionar una unidad de medida")
    if precio < 0 or precio > 9999999:
        raise ApiError("El precio debe ser un número válido")
    if err := error_fecha(fecha_caducidad, "fecha de caducidad"):
        raise ApiError(err)

    datos: dict[str, Any] = {
        "categoria": categoria,
        "ingrediente": ingrediente,
        "cantidad": cantidad,
        "unidad": unidad,
        "precio": precio,
        "proveedor": nulo(body.get("proveedor")),
        "fecha_caducidad": fecha_caducidad,
        "observaciones": nulo(body.get("observaciones")),
    }
    if con_receta:
        try:
            datos["cantidad_receta"] = float(body.get("cantidad_receta") or 0)
        except (TypeError, ValueError):
            datos["cantidad_receta"] = 0.0
        datos["unidad_receta"] = nulo(body.get("unidad_receta"))
    return datos


@router.get("/php/inventario_api.php")
def listar_inventario(request: Request, conn: Any = Depends(get_db)):
    requiere_rol("admin", "empleado")(requiere_sesion(request, conn))
    return fetch_all(
        conn,
        "SELECT i.id, i.Categoria AS categoria, i.Ingrediente AS ingrediente, i.cantidad, "
        "i.Unidad AS unidad, i.cantidad_receta, i.Unidad_receta AS unidad_receta, i.precio, "
        "(i.cantidad * i.precio) AS acumulado, i.Proveedor AS proveedor, "
        "i.Fecha_caducidad AS fecha_caducidad, i.Observaciones AS observaciones, "
        "i.Fecha_registro AS fecha_registro, p.nombre_producto AS bebida "
        "FROM inventario i "
        "LEFT JOIN productos_info p ON p.inventario_id = i.id AND p.tipo = 'envasado' "
        "ORDER BY i.id DESC",
    )


@router.post("/php/inventario_api.php")
async def mutar_inventario(request: Request, conn: Any = Depends(get_db)):
    requiere_rol("admin")(requiere_sesion(request, conn))
    try:
        body = await request.json()
    except Exception:
        body = None
    if not isinstance(body, dict) or not body:
        raise ApiError("No se recibieron datos")

    if body.get("action") == "delete":
        item_id = int(body.get("id") or 0)
        if item_id <= 0:
            raise ApiError("ID no válido")
        _rechazar_bebida(conn, item_id)
        execute(conn, "DELETE FROM inventario WHERE id = %s", (item_id,))
        return {"success": True, "mensaje": "Eliminado correctamente"}

    if body.get("id"):
        item_id = int(body["id"])
        _rechazar_bebida(conn, item_id)
        d = _validar_item(body, False)
        execute(
            conn,
            "UPDATE inventario SET Categoria = %s, Ingrediente = %s, cantidad = %s, Unidad = %s, "
            "precio = %s, Proveedor = %s, Fecha_caducidad = %s, Observaciones = %s WHERE id = %s",
            (
                d["categoria"],
                d["ingrediente"],
                d["cantidad"],
                d["unidad"],
                d["precio"],
                d["proveedor"],
                d["fecha_caducidad"],
                d["observaciones"],
                item_id,
            ),
        )
        return {"success": True, "mensaje": "Actualizado correctamente"}

    d = _validar_item(body, True)
    execute(
        conn,
        "INSERT INTO inventario (Categoria, Ingrediente, cantidad, Unidad, cantidad_receta, "
        "Unidad_receta, precio, Proveedor, Fecha_caducidad, Observaciones) "
        "VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)",
        (
            d["categoria"],
            d["ingrediente"],
            d["cantidad"],
            d["unidad"],
            d["cantidad_receta"],
            d["unidad_receta"],
            d["precio"],
            d["proveedor"],
            d["fecha_caducidad"],
            d["observaciones"],
        ),
    )
    return {"success": True, "mensaje": "Guardado correctamente"}
