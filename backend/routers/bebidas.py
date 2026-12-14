"""Router de bebidas envasadas (equivalente a php/bebidas_api.php)."""

import re
import time
from typing import Any

from fastapi import APIRouter, Depends, Query, Request, UploadFile

from backend.config import ROOT_DIR
from backend.db import execute, fetch_all, fetch_one, get_db, transaction
from backend.security import ApiError, error_fecha, nulo, requiere_rol, requiere_sesion, verificar_csrf

router = APIRouter(dependencies=[Depends(verificar_csrf)])


def _detectar_ext(data: bytes) -> str | None:
    if data.startswith(b"\xff\xd8\xff"):
        return "jpg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "png"
    if data.startswith((b"GIF87a", b"GIF89a")):
        return "gif"
    if len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "webp"
    return None


def _obtener_bebida(conn: Any, bebida_id: int) -> dict[str, Any]:
    b = fetch_one(conn, "SELECT * FROM productos_info WHERE id = %s AND tipo = 'envasado'", (bebida_id,))
    if not b:
        raise ApiError("Bebida no encontrada", status_code=404)
    return b


def _validar_bebida(conn: Any, form: Any, ignorar_id: int | None) -> dict[str, Any]:
    nombre = str(form.get("nombre") or "").strip()
    descripcion = str(form.get("descripcion") or "").strip()
    try:
        precio = float(form.get("precio") or 0)
    except (TypeError, ValueError):
        precio = 0.0
    stock_raw = str(form.get("stock") or "")
    try:
        costo = float(form.get("costo") or 0)
    except (TypeError, ValueError):
        costo = 0.0
    proveedor = nulo(form.get("proveedor"))
    fecha_caducidad = nulo(form.get("fecha_caducidad"))

    if len(nombre) < 2 or len(nombre) > 150:
        raise ApiError("Escribe el nombre de la bebida (2 a 150 caracteres)")
    if len(descripcion) > 255:
        raise ApiError("La presentación no puede superar 255 caracteres")
    if precio <= 0 or precio > 9999999:
        raise ApiError("El precio de venta debe ser mayor a 0")
    if not re.fullmatch(r"\d{1,5}", stock_raw):
        raise ApiError("Las unidades en stock deben ser un número entero (0 o más)")
    if costo < 0:
        raise ApiError("El costo no puede ser negativo")
    if err := error_fecha(fecha_caducidad, "fecha de caducidad"):
        raise ApiError(err)

    repetido = fetch_one(
        conn,
        "SELECT id FROM productos_info WHERE LOWER(nombre_producto) = LOWER(%s) AND id <> %s",
        (nombre, int(ignorar_id or 0)),
    )
    if repetido:
        raise ApiError("Ya existe un producto con ese nombre")

    return {
        "nombre": nombre,
        "descripcion": descripcion,
        "precio": precio,
        "stock": int(stock_raw),
        "costo": costo,
        "proveedor": proveedor,
        "fecha_caducidad": fecha_caducidad,
    }


async def _guardar_imagen_bebida(form: Any, nombre: str) -> str | None:
    archivo = form.get("imagen")
    if not isinstance(archivo, UploadFile) or not archivo.filename:
        return None
    contenido = await archivo.read()
    ext = _detectar_ext(contenido)
    if not ext or len(contenido) > 5 * 1024 * 1024:
        raise ApiError("La imagen debe ser JPG, PNG, WEBP o GIF de máximo 5 MB")

    carpeta = ROOT_DIR / "imagenes" / "productos"
    carpeta.mkdir(parents=True, exist_ok=True)
    limpio = re.sub(r"[^a-z0-9]", "_", nombre, flags=re.IGNORECASE)
    archivo_nombre = f"bebida_{limpio}_{int(time.time())}.{ext}"
    (carpeta / archivo_nombre).write_bytes(contenido)
    return f"imagenes/productos/{archivo_nombre}"


def _borrar_imagen_bebida(conn: Any, ruta: str | None, id_producto: int) -> None:
    if (
        ruta
        and ruta.startswith("imagenes/productos/")
        and not fetch_one(conn, "SELECT id FROM productos_info WHERE imagen_url = %s AND id <> %s", (ruta, id_producto))
    ):
        (ROOT_DIR / ruta).unlink(missing_ok=True)


def _guardar_inventario_bebida(conn: Any, d: dict[str, Any], inv_id: int | None) -> int:
    params = (d["nombre"], d["stock"], d["costo"], d["proveedor"], d["fecha_caducidad"])
    if inv_id and fetch_one(conn, "SELECT id FROM inventario WHERE id = %s", (inv_id,)):
        execute(
            conn,
            "UPDATE inventario SET Categoria = 'bebidas', Ingrediente = %s, cantidad = %s, Unidad = 'unidades', "
            "cantidad_receta = 1, Unidad_receta = 'unidad', precio = %s, Proveedor = %s, Fecha_caducidad = %s "
            "WHERE id = %s",
            (*params, inv_id),
        )
        return inv_id
    _, new_id = execute(
        conn,
        "INSERT INTO inventario (Categoria, Ingrediente, cantidad, Unidad, cantidad_receta, Unidad_receta, "
        "precio, Proveedor, Fecha_caducidad, Observaciones) "
        "VALUES ('bebidas', %s, %s, 'unidades', 1, 'unidad', %s, %s, %s, 'Bebida envasada (se administra en Bebidas)')",
        params,
    )
    return new_id


@router.get("/php/bebidas_api.php")
def listar_bebidas(request: Request, conn: Any = Depends(get_db)):
    requiere_rol("admin")(requiere_sesion(request, conn))
    lista = fetch_all(
        conn,
        "SELECT p.id, p.nombre_producto, p.descripcion, p.precio, p.imagen_url, p.inventario_id, "
        "FLOOR(COALESCE(i.cantidad, 0)) AS stock, i.precio AS costo, i.Proveedor AS proveedor, "
        "i.Fecha_caducidad AS fecha_caducidad "
        "FROM productos_info p LEFT JOIN inventario i ON i.id = p.inventario_id "
        "WHERE p.tipo = 'envasado' ORDER BY p.nombre_producto",
    )
    for b in lista:
        b["stock"] = int(b["stock"])
    return lista


@router.post("/php/bebidas_api.php")
async def mutar_bebidas(
    request: Request,
    action: str = Query(default=""),
    id: int = Query(default=0),
    conn: Any = Depends(get_db),
):
    requiere_rol("admin")(requiere_sesion(request, conn))

    if action == "stock":
        b = _obtener_bebida(conn, id)
        try:
            body = await request.json()
        except Exception:
            body = {}
        cantidad = int((body or {}).get("cantidad") or 0)
        if cantidad < 1 or cantidad > 99999:
            raise ApiError("Indica cuántas unidades llegaron (número entero mayor a 0)")
        execute(conn, "UPDATE inventario SET cantidad = cantidad + %s WHERE id = %s", (cantidad, int(b["inventario_id"])))
        row = fetch_one(conn, "SELECT FLOOR(cantidad) AS c FROM inventario WHERE id = %s", (int(b["inventario_id"]),))
        return {
            "success": True,
            "mensaje": f"+{cantidad} unidades de {b['nombre_producto']}",
            "stock": int(row["c"]) if row else 0,
        }

    form = await request.form()
    if id:
        b = _obtener_bebida(conn, id)
        d = _validar_bebida(conn, form, id)
        imagen = await _guardar_imagen_bebida(form, d["nombre"])
        with transaction(conn):
            inv_id = _guardar_inventario_bebida(conn, d, int(b["inventario_id"]) if b.get("inventario_id") else None)
            execute(
                conn,
                "UPDATE productos_info SET nombre_producto = %s, descripcion = %s, precio = %s, "
                "categoria = 'Bebidas', inventario_id = %s, imagen_url = COALESCE(%s, imagen_url) WHERE id = %s",
                (d["nombre"], d["descripcion"], d["precio"], inv_id, imagen, id),
            )
        if imagen:
            _borrar_imagen_bebida(conn, b.get("imagen_url"), id)
        return {"success": True, "mensaje": "Bebida actualizada"}

    nombre = str(form.get("nombre") or "").strip()
    existente = (
        fetch_one(conn, "SELECT * FROM productos_info WHERE LOWER(nombre_producto) = LOWER(%s)", (nombre,))
        if nombre
        else None
    )
    if existente and existente.get("tipo") == "envasado":
        raise ApiError(f'Ya existe la bebida "{nombre}"')
    if existente and fetch_one(conn, "SELECT id FROM recetas WHERE nombre_producto = %s LIMIT 1", (existente["nombre_producto"],)):
        raise ApiError(f'"{nombre}" ya existe como producto con receta. Usa otro nombre.')

    d = _validar_bebida(conn, form, int(existente["id"]) if existente else None)
    imagen = await _guardar_imagen_bebida(form, d["nombre"])
    with transaction(conn):
        inv_id = _guardar_inventario_bebida(conn, d, None)
        if existente:
            execute(
                conn,
                "UPDATE productos_info SET nombre_producto = %s, descripcion = %s, precio = %s, "
                "categoria = 'Bebidas', tipo = 'envasado', inventario_id = %s, "
                "imagen_url = COALESCE(%s, imagen_url) WHERE id = %s",
                (d["nombre"], d["descripcion"], d["precio"], inv_id, imagen, int(existente["id"])),
            )
        else:
            execute(
                conn,
                "INSERT INTO productos_info (nombre_producto, descripcion, precio, categoria, tipo, inventario_id, imagen_url) "
                "VALUES (%s, %s, %s, 'Bebidas', 'envasado', %s, %s)",
                (d["nombre"], d["descripcion"], d["precio"], inv_id, imagen),
            )
    return {"success": True, "mensaje": f'Bebida "{d["nombre"]}" agregada'}


@router.delete("/php/bebidas_api.php")
def eliminar_bebida(request: Request, id: int = Query(default=0), conn: Any = Depends(get_db)):
    requiere_rol("admin")(requiere_sesion(request, conn))
    b = _obtener_bebida(conn, id)
    usada = fetch_one(
        conn,
        "SELECT 1 FROM ventas WHERE producto = %s UNION SELECT 1 FROM detalle_pedido_domicilio WHERE producto = %s LIMIT 1",
        (b["nombre_producto"], b["nombre_producto"]),
    )
    if usada:
        raise ApiError(
            "Esta bebida tiene ventas o pedidos registrados y no se puede borrar (se perdería el historial). "
            "Si ya no la vendes, déjala en 0 unidades: así deja de aparecer en el menú."
        )
    with transaction(conn):
        execute(conn, "DELETE FROM productos_info WHERE id = %s", (id,))
        if b.get("inventario_id"):
            execute(conn, "DELETE FROM inventario WHERE id = %s", (int(b["inventario_id"]),))
    _borrar_imagen_bebida(conn, b.get("imagen_url"), id)
    return {"success": True, "mensaje": "Bebida eliminada"}
