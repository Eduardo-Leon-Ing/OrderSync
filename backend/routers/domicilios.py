"""Router de pedidos a domicilio (equivalente a php/domicilios_api.php)."""

import re
from typing import Any

from fastapi import APIRouter, Depends, Query, Request

from backend.db import execute, fetch_all, fetch_one, get_db, transaction
from backend.inventory_utils import asegurar_producto, stock_descontar
from backend.security import ApiError, requiere_rol, requiere_sesion, usuario_sesion, verificar_csrf

router = APIRouter(dependencies=[Depends(verificar_csrf)])

METODOS_VALIDOS = {"efectivo", "transferencia", "tarjeta", "nequi", "daviplata"}
ESTADOS_VALIDOS = {"preparacion", "camino", "entregado", "cancelado"}
TIPOS_ENTREGA_VALIDOS = {"domicilio", "recoger"}
NOMBRE_RE = re.compile(r"^[A-Za-zÀ-ÖØ-öø-ÿ\s'.-]{3,150}$")

SELECT_PEDIDO = (
    "p.id, p.cliente, p.telefono, p.direccion, p.tipo_entrega, p.referencia, "
    "p.metodo_pago, p.observaciones, p.total, p.estado, p.repartidor, p.id_usuario, "
    "u.telefono AS telefono_usuario, "
    "DATE_FORMAT(p.fecha,'%%d/%%m/%%Y %%H:%%i') AS fecha_fmt, "
    "DATE_FORMAT(p.hora_salida,'%%d/%%m/%%Y %%H:%%i') AS hora_salida_fmt, "
    "DATE_FORMAT(p.hora_entrega,'%%d/%%m/%%Y %%H:%%i') AS hora_entrega_fmt, "
    "TIMESTAMPDIFF(MINUTE,p.hora_salida,p.hora_entrega) AS tiempo_entrega_min"
)

MENU_FIJO = [
    {"nombre": "Hamburguesa Sencilla", "precio": 12000, "categoria": "Hamburguesas"},
    {"nombre": "Hamburguesa Especial", "precio": 18000, "categoria": "Hamburguesas"},
    {"nombre": "Hamburguesa Full", "precio": 22000, "categoria": "Hamburguesas"},
    {"nombre": "Perro Sencillo", "precio": 8000, "categoria": "Perros"},
    {"nombre": "Perro Especial", "precio": 13000, "categoria": "Perros"},
    {"nombre": "Salchipapas Sencillas", "precio": 9000, "categoria": "Salchipapas"},
    {"nombre": "Salchipapas Especiales", "precio": 14000, "categoria": "Salchipapas"},
    {"nombre": "Arepa Sencilla", "precio": 6000, "categoria": "Arepas"},
    {"nombre": "Arepa Rellena", "precio": 10000, "categoria": "Arepas"},
    {"nombre": "Arepa Full", "precio": 14000, "categoria": "Arepas"},
    {"nombre": "Clubhouse", "precio": 16000, "categoria": "Clubhouse"},
    {"nombre": "Shawarma", "precio": 15000, "categoria": "Shawarma"},
]


def _validar_nombre(s: str) -> bool:
    return bool(NOMBRE_RE.fullmatch(s.strip()))


def _validar_telefono(s: str) -> bool:
    s = s.strip()
    if s == "":
        return True
    digits = re.sub(r"\D", "", s)
    return 7 <= len(digits) <= 10


def _error_contacto(cliente: str | None, tel: str, direccion: str, ref: str, obs: str) -> str | None:
    if cliente is not None and not _validar_nombre(cliente):
        return "Nombre inválido: solo letras y espacios, entre 3 y 150 caracteres"
    if not (5 <= len(direccion.strip()) <= 255):
        return "Dirección inválida: entre 5 y 255 caracteres"
    if not _validar_telefono(tel):
        return "Teléfono inválido: debe tener entre 7 y 10 dígitos"
    if len(ref.strip()) > 255:
        return "Referencia demasiado larga (máx 255 caracteres)"
    if len(obs.strip()) > 500:
        return "Observaciones demasiado largas (máx 500 caracteres)"
    return None


def _consulta_pedidos(separador: str, donde: str) -> str:
    return (
        f"SELECT {SELECT_PEDIDO}, "
        f"GROUP_CONCAT(CONCAT(d.cantidad,'x ',d.producto) ORDER BY d.id SEPARATOR '{separador}') AS detalle "
        "FROM pedidos_domicilio p "
        "LEFT JOIN detalle_pedido_domicilio d ON d.id_pedido = p.id "
        "LEFT JOIN usuarios u ON u.id = p.id_usuario "
        f"{donde} GROUP BY p.id ORDER BY p.id DESC"
    )


def _registrar_venta_desde_pedido(conn: Any, id_pedido: int) -> None:
    with transaction(conn):
        p = fetch_one(conn, "SELECT * FROM pedidos_domicilio WHERE id = %s AND venta_registrada = 0 FOR UPDATE", (id_pedido,))
        if not p:
            return
        obs = f"Domicilio #{id_pedido}" + (f" - {p['observaciones']}" if p.get("observaciones") else "")
        items = fetch_all(conn, "SELECT * FROM detalle_pedido_domicilio WHERE id_pedido = %s", (id_pedido,))
        for it in items:
            execute(
                conn,
                "INSERT INTO ventas (id_usuario, cliente, producto, cantidad, precio_unitario, total, "
                "tipo_venta, metodo_pago, observaciones) VALUES (%s, %s, %s, %s, %s, %s, 'online', %s, %s)",
                (
                    p.get("id_usuario"),
                    p["cliente"],
                    it["producto"],
                    int(it["cantidad"]),
                    float(it["precio_unit"]),
                    float(it["subtotal"]),
                    p["metodo_pago"],
                    obs,
                ),
            )
            stock_descontar(conn, it["producto"], float(it["cantidad"]))
        execute(conn, "UPDATE pedidos_domicilio SET venta_registrada = 1 WHERE id = %s", (id_pedido,))


@router.get("/php/domicilios_api.php")
def domicilios_get(
    request: Request,
    action: str = Query(default=""),
    estado: str = Query(default=""),
    id: int = Query(default=0),
    conn: Any = Depends(get_db),
):
    if action == "menu":
        return {"success": True, "menu": MENU_FIJO}

    if action == "historial":
        u = requiere_sesion(request, conn)
        pedidos = fetch_all(conn, _consulta_pedidos(", ", "WHERE p.id_usuario = %s"), (int(u["id"]),))
        return {"success": True, "pedidos": pedidos}

    requiere_rol("admin", "empleado")(requiere_sesion(request, conn))

    if action == "listar":
        if estado and estado not in ESTADOS_VALIDOS:
            raise ApiError("Filtro de estado no válido")
        pedidos = (
            fetch_all(conn, _consulta_pedidos(" | ", "WHERE p.estado = %s"), (estado,))
            if estado
            else fetch_all(conn, _consulta_pedidos(" | ", ""))
        )
        return {"success": True, "pedidos": pedidos}

    if action == "estadisticas":
        s = fetch_one(
            conn,
            "SELECT COUNT(*) AS total, "
            "COALESCE(SUM(estado='preparacion'),0) AS preparacion, "
            "COALESCE(SUM(estado='camino'),0) AS camino, "
            "COALESCE(SUM(estado='entregado'),0) AS entregado, "
            "COALESCE(SUM(estado='cancelado'),0) AS cancelado, "
            "ROUND(AVG(CASE WHEN estado='entregado' AND hora_salida IS NOT NULL AND hora_entrega IS NOT NULL "
            "THEN TIMESTAMPDIFF(MINUTE,hora_salida,hora_entrega) END),1) AS tiempo_prom_min, "
            "COALESCE(SUM(CASE WHEN estado='entregado' AND hora_salida IS NOT NULL AND hora_entrega IS NOT NULL "
            "AND TIMESTAMPDIFF(MINUTE,hora_salida,hora_entrega) <= 45 THEN 1 ELSE 0 END),0) AS a_tiempo, "
            "COALESCE(SUM(CASE WHEN estado='entregado' AND hora_salida IS NOT NULL AND hora_entrega IS NOT NULL "
            "THEN 1 ELSE 0 END),0) AS con_tiempo_medido "
            "FROM pedidos_domicilio",
        ) or {}
        con_tiempo = int(s.get("con_tiempo_medido") or 0)
        a_tiempo = int(s.get("a_tiempo") or 0)
        s["cumplimiento_pct"] = round(a_tiempo / con_tiempo * 100, 1) if con_tiempo > 0 else None
        return {"success": True, "stats": s}

    if action == "detalle":
        ped = fetch_one(
            conn,
            "SELECT *, DATE_FORMAT(fecha,'%%d/%%m/%%Y %%H:%%i') AS fecha_fmt, "
            "DATE_FORMAT(hora_salida,'%%d/%%m/%%Y %%H:%%i') AS hora_salida_fmt, "
            "DATE_FORMAT(hora_entrega,'%%d/%%m/%%Y %%H:%%i') AS hora_entrega_fmt, "
            "TIMESTAMPDIFF(MINUTE,hora_salida,hora_entrega) AS tiempo_entrega_min "
            "FROM pedidos_domicilio WHERE id = %s",
            (id,),
        )
        if not ped:
            raise ApiError("No encontrado", status_code=404)
        items = fetch_all(conn, "SELECT * FROM detalle_pedido_domicilio WHERE id_pedido = %s ORDER BY id", (id,))
        return {"success": True, "pedido": ped, "items": items}

    raise ApiError(f"Ruta no reconocida: GET {action}", status_code=404)


@router.post("/php/domicilios_api.php")
async def crear_domicilio(request: Request, action: str = Query(default=""), conn: Any = Depends(get_db)):
    if action:
        raise ApiError(f"Ruta no reconocida: POST {action}", status_code=404)

    body = await request.json()
    if not isinstance(body, dict) or not body:
        raise ApiError("Sin datos")

    cliente = str(body.get("cliente") or "").strip()
    telefono = str(body.get("telefono") or "").strip()
    direccion = str(body.get("direccion") or "").strip()
    referencia = str(body.get("referencia") or "").strip()
    metodo = str(body.get("metodo_pago") or "efectivo").strip()
    obs = str(body.get("observaciones") or "").strip()
    tipo_entrega = str(body.get("tipo_entrega") or "domicilio").strip()
    items = body.get("items") or []

    sesion = usuario_sesion(request, conn)
    id_usuario = int(sesion["id"]) if sesion else None

    if tipo_entrega not in TIPOS_ENTREGA_VALIDOS:
        raise ApiError("Tipo de entrega no válido")
    if tipo_entrega == "recoger" and direccion == "":
        direccion = "Recoge en el local"
    if err := _error_contacto(cliente, telefono, direccion, referencia, obs):
        raise ApiError(err)
    if metodo not in METODOS_VALIDOS:
        raise ApiError("Método de pago no válido")
    if not isinstance(items, list) or not items:
        raise ApiError("Agrega al menos un producto")

    lineas: list[tuple[str, int, float, float]] = []
    for it in items:
        prod = str(it.get("producto") or "").strip()
        cant = int(it.get("cantidad") or 0)
        pu = float(it.get("precio_unit") if it.get("precio_unit") is not None else -1)
        if not prod or len(prod) > 150 or cant < 1 or cant > 50 or pu < 0:
            raise ApiError(f'Datos de producto inválidos: "{prod}"')
        lineas.append((prod, cant, pu, pu * cant))

    total = sum(x[3] for x in lineas)
    with transaction(conn):
        _, id_pedido = execute(
            conn,
            "INSERT INTO pedidos_domicilio (id_usuario, cliente, telefono, direccion, tipo_entrega, "
            "referencia, metodo_pago, observaciones, total) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)",
            (id_usuario, cliente, telefono, direccion, tipo_entrega, referencia, metodo, obs, total),
        )
        for prod, cant, pu, sub in lineas:
            asegurar_producto(conn, prod, pu)
            execute(
                conn,
                "INSERT INTO detalle_pedido_domicilio (id_pedido, producto, cantidad, precio_unit, subtotal) "
                "VALUES (%s, %s, %s, %s, %s)",
                (id_pedido, prod, cant, pu, sub),
            )
    return {"success": True, "id": id_pedido, "mensaje": "Pedido registrado"}


@router.put("/php/domicilios_api.php")
async def actualizar_domicilio(request: Request, action: str = Query(default=""), conn: Any = Depends(get_db)):
    body = await request.json()
    ped_id = int((body or {}).get("id") or 0)

    if action in ("cancelar_cliente", "editar_cliente", "confirmar_entrega"):
        u = requiere_sesion(request, conn)
        if not ped_id:
            raise ApiError("Datos inválidos")

        if action == "cancelar_cliente":
            n, _ = execute(
                conn,
                "UPDATE pedidos_domicilio SET estado = 'cancelado' "
                "WHERE id = %s AND id_usuario = %s AND estado = 'preparacion'",
                (ped_id, int(u["id"])),
            )
            if not n:
                raise ApiError("Este pedido ya no se puede cancelar (ya fue asignado, entregado o no te pertenece)")
            return {"success": True, "mensaje": "Pedido cancelado"}

        if action == "editar_cliente":
            t = str(body.get("telefono") or "").strip()
            d = str(body.get("direccion") or "").strip()
            r = str(body.get("referencia") or "").strip()
            o = str(body.get("observaciones") or "").strip()
            if err := _error_contacto(None, t, d, r, o):
                raise ApiError(err)
            n, _ = execute(
                conn,
                "UPDATE pedidos_domicilio SET telefono = %s, direccion = %s, referencia = %s, observaciones = %s "
                "WHERE id = %s AND id_usuario = %s AND estado = 'preparacion'",
                (t, d, r, o, ped_id, int(u["id"])),
            )
            if not n:
                raise ApiError("Este pedido ya no se puede modificar (ya fue asignado, entregado o no te pertenece)")
            return {"success": True, "mensaje": "Pedido actualizado"}

        n, _ = execute(
            conn,
            "UPDATE pedidos_domicilio SET estado = 'entregado', hora_entrega = IFNULL(hora_entrega, NOW()) "
            "WHERE id = %s AND id_usuario = %s AND estado IN ('preparacion','camino')",
            (ped_id, int(u["id"])),
        )
        if not n:
            raise ApiError("Este pedido ya no se puede confirmar (ya fue entregado, cancelado o no te pertenece)")
        _registrar_venta_desde_pedido(conn, ped_id)
        return {"success": True, "mensaje": "¡Gracias! Pedido marcado como entregado"}

    requiere_rol("admin", "empleado")(requiere_sesion(request, conn))

    if action == "estado":
        estado = str(body.get("estado") or "").strip()
        rep = str(body.get("repartidor") or "").strip()
        pedido = (
            fetch_one(conn, "SELECT id, repartidor, tipo_entrega FROM pedidos_domicilio WHERE id = %s", (ped_id,))
            if ped_id
            else None
        )
        if not pedido or estado not in ESTADOS_VALIDOS:
            raise ApiError("Datos inválidos")
        if rep and not _validar_nombre(rep):
            raise ApiError("Nombre de repartidor inválido: solo letras y espacios, entre 3 y 150 caracteres")
        rep_final = rep or str(pedido.get("repartidor") or "")
        if estado == "camino" and pedido["tipo_entrega"] == "domicilio" and rep_final == "":
            raise ApiError("Indica el repartidor para enviar el pedido")

        execute(
            conn,
            "UPDATE pedidos_domicilio SET estado = %s, repartidor = %s, "
            "hora_salida = IF(%s = 'camino', IFNULL(hora_salida, NOW()), hora_salida), "
            "hora_entrega = IF(%s = 'entregado', IFNULL(hora_entrega, NOW()), hora_entrega) "
            "WHERE id = %s",
            (estado, rep_final or None, estado, estado, ped_id),
        )
        if estado == "entregado":
            _registrar_venta_desde_pedido(conn, ped_id)
        return {"success": True, "mensaje": "Pedido actualizado"}

    if action == "repartidor":
        rep = str(body.get("repartidor") or "").strip()
        if not ped_id:
            raise ApiError("ID requerido")
        if rep and not _validar_nombre(rep):
            raise ApiError("Nombre de repartidor inválido")
        execute(conn, "UPDATE pedidos_domicilio SET repartidor = %s WHERE id = %s", (rep, ped_id))
        return {"success": True}

    if action == "editar":
        if not ped_id:
            raise ApiError("ID requerido")
        c = str(body.get("cliente") or "").strip()
        t = str(body.get("telefono") or "").strip()
        d = str(body.get("direccion") or "").strip()
        r = str(body.get("referencia") or "").strip()
        m = str(body.get("metodo_pago") or "efectivo").strip()
        o = str(body.get("observaciones") or "").strip()
        rp = str(body.get("repartidor") or "").strip()
        e = str(body.get("estado") or "preparacion").strip()

        if err := _error_contacto(c, t, d, r, o):
            raise ApiError(err)
        if m not in METODOS_VALIDOS:
            raise ApiError("Método de pago no válido")
        if e not in ESTADOS_VALIDOS:
            raise ApiError("Estado no válido")
        if rp and not _validar_nombre(rp):
            raise ApiError("Nombre de repartidor inválido")

        execute(
            conn,
            "UPDATE pedidos_domicilio SET cliente=%s, telefono=%s, direccion=%s, referencia=%s, "
            "metodo_pago=%s, observaciones=%s, repartidor=%s, estado=%s WHERE id=%s",
            (c, t, d, r, m, o, rp, e, ped_id),
        )
        return {"success": True, "mensaje": "Pedido actualizado"}

    raise ApiError(f"Ruta no reconocida: PUT {action}", status_code=404)


@router.delete("/php/domicilios_api.php")
def eliminar_domicilio(request: Request, id: int = Query(default=0), conn: Any = Depends(get_db)):
    requiere_rol("admin", "empleado")(requiere_sesion(request, conn))
    if not id:
        raise ApiError("ID requerido")
    execute(conn, "DELETE FROM detalle_pedido_domicilio WHERE id_pedido = %s", (id,))
    affected, _ = execute(conn, "DELETE FROM pedidos_domicilio WHERE id = %s", (id,))
    if not affected:
        raise ApiError("Pedido no encontrado", status_code=404)
    return {"success": True, "mensaje": "Pedido eliminado"}
