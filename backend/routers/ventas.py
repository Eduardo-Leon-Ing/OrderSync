"""Router de ventas y POS (equivalente a php/ventas_api.php)."""

import re
from typing import Any

from fastapi import APIRouter, Depends, Query, Request

from backend.db import execute, fetch_all, fetch_one, get_db, transaction
from backend.inventory_utils import asegurar_producto, stock_descontar, stock_unidades_envasado
from backend.security import ApiError, requiere_rol, requiere_sesion, verificar_csrf

router = APIRouter(dependencies=[Depends(verificar_csrf)])

TIPOS_VENTA = {"local", "domicilio", "pedido", "online"}
METODOS_PAGO = {"efectivo", "tarjeta", "transferencia", "nequi", "daviplata"}
CLIENTE_RE = re.compile(r"^[A-Za-zÀ-ÖØ-öø-ÿ\s'.-]+$")


def _validar_venta(body: dict[str, Any]) -> dict[str, Any]:
    cliente = str(body.get("cliente") or "").strip()
    producto = str(body.get("producto") or "").strip()
    cantidad = int(body.get("cantidad") or 0)
    precio_unitario = float(body.get("precio_unitario") or 0)
    tipo_venta = str(body.get("tipo_venta") or "").strip()
    metodo_pago = str(body.get("metodo_pago") or "").strip()
    observaciones = str(body.get("observaciones") or "").strip()

    if len(cliente) < 2 or len(cliente) > 150 or not CLIENTE_RE.fullmatch(cliente):
        raise ApiError("El cliente solo puede contener letras, espacios y los caracteres: ' . - (2 a 150)")
    if len(producto) < 2 or len(producto) > 150:
        raise ApiError("Producto no válido")
    if cantidad < 1 or cantidad > 10000:
        raise ApiError("La cantidad debe estar entre 1 y 10.000")
    if precio_unitario <= 0 or precio_unitario > 9999999:
        raise ApiError("El precio unitario debe ser mayor a 0")
    if tipo_venta not in TIPOS_VENTA:
        raise ApiError("Tipo de venta no válido")
    if metodo_pago not in METODOS_PAGO:
        raise ApiError("Método de pago no válido")
    if len(observaciones) > 500:
        raise ApiError("Las observaciones no pueden superar 500 caracteres")

    return {
        "cliente": cliente,
        "producto": producto,
        "cantidad": cantidad,
        "precio_unitario": precio_unitario,
        "total": cantidad * precio_unitario,
        "tipo_venta": tipo_venta,
        "metodo_pago": metodo_pago,
        "observaciones": observaciones,
    }


def _partir_fecha_grupo(fecha_grupo: str) -> tuple[str, int, int]:
    partes = fecha_grupo.strip().split(" ")
    dia = partes[0] if partes else ""
    hora_min = partes[1] if len(partes) > 1 else "0:0"
    hm = hora_min.split(":")
    hora = int(hm[0]) if hm and hm[0].isdigit() else 0
    minuto = int(hm[1]) if len(hm) > 1 and hm[1].isdigit() else 0
    return dia, hora, minuto


@router.get("/php/ventas_api.php")
def ventas_get(request: Request, action: str = Query(default=""), conn: Any = Depends(get_db)):
    requiere_rol("admin", "empleado")(requiere_sesion(request, conn))

    if action == "productos":
        con_receta = fetch_all(
            conn,
            "SELECT r.nombre_producto, COUNT(r.id) AS num_ingredientes, "
            "GROUP_CONCAT(i.Ingrediente ORDER BY i.Ingrediente SEPARATOR ', ') AS ingredientes, "
            "COALESCE(MAX(p.precio), 0) AS precio, 'preparado' AS tipo "
            "FROM recetas r "
            "JOIN inventario i ON r.ingrediente_id = i.id "
            "LEFT JOIN productos_info p ON p.nombre_producto = r.nombre_producto "
            "GROUP BY r.nombre_producto",
        )
        envasados = fetch_all(
            conn,
            "SELECT p.nombre_producto, 0 AS num_ingredientes, p.precio, p.tipo, "
            "FLOOR(COALESCE(i.cantidad, 0)) AS stock "
            "FROM productos_info p LEFT JOIN inventario i ON i.id = p.inventario_id "
            "WHERE p.tipo = 'envasado'",
        )
        for e in envasados:
            e["stock"] = int(e["stock"])
            e["ingredientes"] = f"Bebida envasada · {e['stock']} disponibles"
        todos = con_receta + envasados
        todos.sort(key=lambda x: str(x["nombre_producto"]).lower())
        return todos

    if action == "para_cartera":
        requiere_rol("admin")(requiere_sesion(request, conn))
        return fetch_all(
            conn,
            "SELECT MIN(id) AS id, cliente, SUM(total) AS monto_total, metodo_pago, "
            "DATE(MIN(fecha)) AS fecha_venta, "
            "DATE_FORMAT(MIN(fecha), '%%d/%%m/%%Y %%H:%%i') AS fecha_formato, "
            "DATE_FORMAT(MIN(fecha), '%%Y-%%m-%%d %%H:%%i') AS fecha_grupo, "
            "GROUP_CONCAT(producto ORDER BY id SEPARATOR ', ') AS productos "
            "FROM ventas "
            "GROUP BY cliente, metodo_pago, DATE(fecha), HOUR(fecha), MINUTE(fecha) "
            "ORDER BY MIN(id) DESC",
        )

    return fetch_all(
        conn,
        "SELECT id, cliente, producto, cantidad, precio_unitario, total, tipo_venta, metodo_pago, observaciones, "
        "fecha, DATE(fecha) AS fecha_solo, DATE_FORMAT(fecha, '%%d/%%m/%%Y %%H:%%i') AS fecha_formato "
        "FROM ventas ORDER BY id DESC",
    )


@router.post("/php/ventas_api.php")
async def crear_venta(request: Request, conn: Any = Depends(get_db)):
    requiere_rol("admin", "empleado")(requiere_sesion(request, conn))
    body = await request.json()
    v = _validar_venta(body)

    id_usuario = int(body.get("id_usuario") or 0) or None
    if id_usuario and not fetch_one(conn, "SELECT id FROM usuarios WHERE id = %s", (id_usuario,)):
        id_usuario = None

    disponibles = stock_unidades_envasado(conn, v["producto"])
    if disponibles is not None and disponibles < v["cantidad"]:
        msg = (
            f'Solo quedan {disponibles} unidades de "{v["producto"]}"'
            if disponibles > 0
            else f'"{v["producto"]}" está agotado. Reabastécelo en Bebidas.'
        )
        raise ApiError(msg)

    with transaction(conn):
        asegurar_producto(conn, v["producto"], v["precio_unitario"])
        execute(
            conn,
            "INSERT INTO ventas (id_usuario, cliente, producto, cantidad, precio_unitario, total, "
            "tipo_venta, metodo_pago, observaciones) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)",
            (
                id_usuario,
                v["cliente"],
                v["producto"],
                v["cantidad"],
                v["precio_unitario"],
                v["total"],
                v["tipo_venta"],
                v["metodo_pago"],
                v["observaciones"],
            ),
        )
        stock_descontar(conn, v["producto"], float(v["cantidad"]))

    return {"success": True, "mensaje": "Venta registrada correctamente"}


@router.put("/php/ventas_api.php")
async def editar_venta(request: Request, conn: Any = Depends(get_db)):
    requiere_rol("admin", "empleado")(requiere_sesion(request, conn))
    body = await request.json()
    venta_id = int(body.get("id") or 0)
    if not venta_id or not fetch_one(conn, "SELECT id FROM ventas WHERE id = %s", (venta_id,)):
        raise ApiError("Datos inválidos o falta el ID")
    v = _validar_venta(body)
    asegurar_producto(conn, v["producto"], v["precio_unitario"])
    execute(
        conn,
        "UPDATE ventas SET cliente = %s, producto = %s, cantidad = %s, precio_unitario = %s, total = %s, "
        "tipo_venta = %s, metodo_pago = %s, observaciones = %s WHERE id = %s",
        (
            v["cliente"],
            v["producto"],
            v["cantidad"],
            v["precio_unitario"],
            v["total"],
            v["tipo_venta"],
            v["metodo_pago"],
            v["observaciones"],
            venta_id,
        ),
    )
    return {"success": True, "mensaje": "Venta actualizada correctamente"}


@router.delete("/php/ventas_api.php")
def eliminar_venta(
    request: Request,
    action: str = Query(default=""),
    id: int = Query(default=0),
    cliente: str = Query(default=""),
    metodo_pago: str = Query(default=""),
    fecha_grupo: str = Query(default=""),
    conn: Any = Depends(get_db),
):
    if action == "eliminar_grupo":
        requiere_rol("admin")(requiere_sesion(request, conn))
        dia, hora, minuto = _partir_fecha_grupo(fecha_grupo)
        execute(
            conn,
            "DELETE FROM ventas WHERE cliente = %s AND metodo_pago = %s "
            "AND DATE(fecha) = %s AND HOUR(fecha) = %s AND MINUTE(fecha) = %s",
            (cliente, metodo_pago, dia, hora, minuto),
        )
        return {"success": True, "mensaje": "Pedido eliminado"}

    requiere_rol("admin", "empleado")(requiere_sesion(request, conn))
    execute(conn, "DELETE FROM ventas WHERE id = %s", (id,))
    return {"success": True, "mensaje": "Venta eliminada"}


@router.patch("/php/ventas_api.php")
async def editar_grupo_venta(request: Request, conn: Any = Depends(get_db)):
    requiere_rol("admin")(requiere_sesion(request, conn))
    body = await request.json()
    if not body.get("cliente_original") or not body.get("metodo_pago_original") or not body.get("fecha_grupo"):
        raise ApiError("Datos insuficientes")
    dia, hora, minuto = _partir_fecha_grupo(str(body["fecha_grupo"]))
    execute(
        conn,
        "UPDATE ventas SET cliente = %s, metodo_pago = %s, observaciones = %s "
        "WHERE cliente = %s AND metodo_pago = %s AND DATE(fecha) = %s AND HOUR(fecha) = %s AND MINUTE(fecha) = %s",
        (
            body.get("cliente_nuevo") or body["cliente_original"],
            body.get("metodo_pago_nuevo") or body["metodo_pago_original"],
            body.get("observaciones") or "",
            body["cliente_original"],
            body["metodo_pago_original"],
            dia,
            hora,
            minuto,
        ),
    )
    return {"success": True, "mensaje": "Pedido actualizado"}
