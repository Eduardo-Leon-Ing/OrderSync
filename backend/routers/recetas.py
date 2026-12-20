"""Router de recetas, productos y catálogo (equivalente a php/recetas_api.php)."""

import re
import time
from typing import Any

from fastapi import APIRouter, Depends, Query, Request

from backend.archivos import borrar_archivo, es_archivo_subido, guardar_archivo
from backend.db import execute, fetch_all, fetch_one, get_db, transaction
from backend.inventory_utils import cantidad_a_unidad
from backend.security import ApiError, requiere_rol, requiere_sesion, verificar_csrf

router = APIRouter(dependencies=[Depends(verificar_csrf)])

UNIDADES_VALIDAS = {"unidad", "kg", "medio_kg", "libra", "g", "l", "medio_l", "ml", "paquete", "lata"}


def _detectar_ext(data: bytes) -> str | None:
    if data.startswith(b"\xff\xd8\xff"):
        return "jpeg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "png"
    if data.startswith((b"GIF87a", b"GIF89a")):
        return "gif"
    if len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "webp"
    return None


def _rechazar_envasado(conn: Any, producto: str) -> None:
    if fetch_one(conn, "SELECT id FROM productos_info WHERE nombre_producto = %s AND tipo = 'envasado'", (producto,)):
        raise ApiError(f'"{producto}" es una bebida envasada: adminístrala en la sección Bebidas, no en Recetas.')


@router.get("/php/recetas_api.php")
def recetas_get(
    request: Request,
    action: str = Query(default=""),
    categoria: str = Query(default=""),
    conn: Any = Depends(get_db),
):
    if action != "catalogo":
        requiere_rol("admin")(requiere_sesion(request, conn))

    if action == "listar":
        rows = fetch_all(
            conn,
            "SELECT r.id, r.nombre_producto, r.ingrediente_id, r.cantidad_receta, r.unidad_medida, "
            "i.Ingrediente AS ingrediente_nombre, i.Unidad AS unidad, i.cantidad AS stock_actual "
            "FROM recetas r JOIN inventario i ON r.ingrediente_id = i.id "
            "ORDER BY r.nombre_producto ASC, i.Ingrediente ASC",
        )
        agrupado: dict[str, list[dict[str, Any]]] = {}
        for row in rows:
            agrupado.setdefault(row["nombre_producto"], []).append(row)
        return [{"nombre_producto": k, "ingredientes": v} for k, v in agrupado.items()]

    if action == "productos_ventas":
        return [r["producto"] for r in fetch_all(conn, "SELECT DISTINCT producto FROM ventas ORDER BY producto ASC")]

    if action == "ingredientes":
        return fetch_all(conn, "SELECT id, Ingrediente AS nombre, Unidad AS unidad, cantidad FROM inventario ORDER BY Ingrediente ASC")

    if action == "catalogo":
        cat = categoria.strip()
        lista_prod = fetch_all(
            conn,
            "SELECT p.nombre_producto, p.nombre_mostrar, p.descripcion, p.imagen_url, p.precio, p.categoria, "
            "p.tipo, COALESCE(i.cantidad, 0) AS stock_envasado "
            "FROM productos_info p LEFT JOIN inventario i ON i.id = p.inventario_id "
            "WHERE %s = '' OR LOWER(p.categoria) = LOWER(%s) "
            "ORDER BY p.categoria, p.id ASC",
            (cat, cat),
        )
        recetas_por_prod: dict[str, list[dict[str, Any]]] = {}
        for row in fetch_all(
            conn,
            "SELECT r.nombre_producto, r.cantidad_receta, r.unidad_medida, i.cantidad AS stock_actual, i.Unidad AS unidad "
            "FROM recetas r JOIN inventario i ON i.id = r.ingrediente_id",
        ):
            recetas_por_prod.setdefault(row["nombre_producto"], []).append(row)

        productos: list[dict[str, Any]] = []
        total = 0
        for p in lista_prod:
            total += 1
            lineas = recetas_por_prod.get(p["nombre_producto"], [])
            disponible = True
            if p.get("tipo") == "envasado":
                disponible = float(p.get("stock_envasado") or 0) >= 1
                lineas = []
            for linea in lineas:
                stock_en_receta = cantidad_a_unidad(
                    float(linea["stock_actual"]),
                    linea.get("unidad"),
                    linea.get("unidad_medida"),
                )
                if stock_en_receta < float(linea["cantidad_receta"]):
                    disponible = False
                    break
            if disponible:
                p.pop("tipo", None)
                p.pop("stock_envasado", None)
                productos.append(p)
        return {"total": total, "productos": productos}

    if action == "productos_info":
        return fetch_all(
            conn,
            "SELECT nombre_producto, nombre_mostrar, descripcion, imagen_url, precio, categoria "
            "FROM productos_info WHERE tipo <> 'envasado'",
        )

    raise ApiError("Acción no válida", status_code=404)


@router.post("/php/recetas_api.php")
async def recetas_post(
    request: Request,
    action: str = Query(default=""),
    conn: Any = Depends(get_db),
):
    requiere_rol("admin")(requiere_sesion(request, conn))

    if action == "subir_imagen":
        form = await request.form()
        producto = str(form.get("producto") or "").strip()
        if not producto:
            raise ApiError("Producto no especificado")
        archivo = form.get("imagen")
        if not es_archivo_subido(archivo):
            raise ApiError("No se recibió ninguna imagen válida")
        contenido = await archivo.read()
        if len(contenido) > 5 * 1024 * 1024:
            raise ApiError("La imagen no puede pesar más de 5 MB")
        ext = _detectar_ext(contenido)
        if not ext:
            raise ApiError("Solo se permiten imágenes JPG, PNG, WEBP o GIF")

        limpio = re.sub(r"[^a-z0-9]", "_", producto, flags=re.IGNORECASE)
        nombre_archivo = f"{limpio}_{int(time.time())}.{ext}"
        ruta = guardar_archivo(conn, f"imagenes/productos/{nombre_archivo}", ext, contenido)
        return {
            "success": True,
            "imagen_url": ruta,
            "mensaje": "Imagen subida correctamente",
        }

    try:
        body = await request.json()
    except Exception:
        body = {}
    if not isinstance(body, dict):
        body = {}

    if action == "guardar_info":
        producto = str(body.get("nombre_producto") or "").strip()
        if not producto:
            raise ApiError("Producto no especificado")
        _rechazar_envasado(conn, producto)
        nombre_mostrar = str(body.get("nombre_mostrar") or "").strip() or None
        imagen_nueva = str(body.get("imagen_url") or "").strip()
        previa = fetch_one(conn, "SELECT imagen_url FROM productos_info WHERE nombre_producto = %s", (producto,))
        imagen_previa = str((previa or {}).get("imagen_url") or "")
        execute(
            conn,
            "INSERT INTO productos_info (nombre_producto, nombre_mostrar, descripcion, imagen_url, precio, categoria) "
            "VALUES (%s, %s, %s, %s, %s, %s) "
            "ON DUPLICATE KEY UPDATE nombre_mostrar=VALUES(nombre_mostrar), descripcion=VALUES(descripcion), "
            "imagen_url=VALUES(imagen_url), precio=VALUES(precio), categoria=VALUES(categoria)",
            (
                producto,
                nombre_mostrar,
                str(body.get("descripcion") or "").strip(),
                imagen_nueva,
                float(body.get("precio") or 0),
                str(body.get("categoria") or "").strip(),
            ),
        )
        if (
            imagen_previa.startswith("imagenes/productos/")
            and imagen_previa != imagen_nueva
            and not fetch_one(conn, "SELECT id FROM productos_info WHERE imagen_url = %s LIMIT 1", (imagen_previa,))
        ):
            borrar_archivo(conn, imagen_previa)
        return {"success": True}

    if action == "renombrar_producto":
        actual = str(body.get("nombre_actual") or "").strip()
        nuevo = str(body.get("nombre_nuevo") or "").strip()
        if not actual or not nuevo:
            raise ApiError("Debes indicar el nombre actual y el nuevo nombre")
        if actual.lower() == nuevo.lower():
            raise ApiError("El nuevo nombre es igual al actual")
        _rechazar_envasado(conn, actual)

        if fetch_one(conn, "SELECT id FROM productos_info WHERE LOWER(nombre_producto) = LOWER(%s) LIMIT 1", (nuevo,)):
            raise ApiError(f"Ya existe un producto con el nombre '{nuevo}'. Elige otro nombre.")
        if fetch_one(conn, "SELECT id FROM recetas WHERE LOWER(nombre_producto) = LOWER(%s) LIMIT 1", (nuevo,)):
            raise ApiError(f"Ya existe una receta con el nombre '{nuevo}'. Elige otro nombre.")

        with transaction(conn):
            if not fetch_one(conn, "SELECT id FROM productos_info WHERE nombre_producto = %s LIMIT 1", (actual,)):
                execute(conn, "INSERT INTO productos_info (nombre_producto, precio) VALUES (%s, 0)", (actual,))
            execute(conn, "UPDATE productos_info SET nombre_producto = %s WHERE nombre_producto = %s", (nuevo, actual))
            execute(conn, "UPDATE recetas SET nombre_producto = %s WHERE nombre_producto = %s", (nuevo, actual))
        return {"success": True, "mensaje": f"Receta renombrada a '{nuevo}'"}

    if action == "guardar":
        producto = str(body.get("nombre_producto") or "").strip()
        if not producto:
            raise ApiError("Producto no especificado")
        _rechazar_envasado(conn, producto)

        lineas = body.get("ingredientes")
        if not isinstance(lineas, list) or not lineas:
            lineas = [
                {
                    "ingrediente_id": body.get("ingrediente_id", 0),
                    "cantidad_receta": body.get("cantidad_receta", 0),
                    "unidad_medida": body.get("unidad_medida"),
                }
            ]

        if not fetch_one(conn, "SELECT id FROM productos_info WHERE nombre_producto = %s LIMIT 1", (producto,)):
            execute(conn, "INSERT INTO productos_info (nombre_producto, precio) VALUES (%s, 0)", (producto,))

        guardados = 0
        errores: list[str] = []
        for linea in lineas:
            ing_id = int(linea.get("ingrediente_id") or 0)
            cantidad = float(linea.get("cantidad_receta") or 0)
            unidad = str(linea.get("unidad_medida") or "").strip() or None

            if ing_id <= 0 or cantidad <= 0:
                errores.append(f"Datos inválidos para ingrediente_id={ing_id}")
                continue
            if unidad is not None and unidad not in UNIDADES_VALIDAS:
                errores.append(f"Unidad de medida no válida ('{unidad}') para ingrediente_id={ing_id}")
                continue

            existe = fetch_one(
                conn,
                "SELECT id FROM recetas WHERE nombre_producto = %s AND ingrediente_id = %s",
                (producto, ing_id),
            )
            if existe:
                execute(
                    conn,
                    "UPDATE recetas SET cantidad_receta = %s, unidad_medida = %s WHERE id = %s",
                    (cantidad, unidad, int(existe["id"])),
                )
            else:
                execute(
                    conn,
                    "INSERT INTO recetas (nombre_producto, ingrediente_id, cantidad_receta, unidad_medida) "
                    "VALUES (%s, %s, %s, %s)",
                    (producto, ing_id, cantidad, unidad),
                )
            guardados += 1

        if guardados > 0 and not errores:
            return {"success": True, "mensaje": f"Receta guardada ({guardados} ingrediente(s))"}
        if guardados > 0:
            return {"success": True, "mensaje": f"Guardado parcial ({guardados} ingrediente(s))", "errores": errores}
        raise ApiError("No se pudo guardar ningún ingrediente. " + " | ".join(errores), extra={"errores": errores})

    if action == "eliminar":
        item_id = int(body.get("id") or 0)
        if item_id <= 0:
            raise ApiError("ID inválido")
        execute(conn, "DELETE FROM recetas WHERE id = %s", (item_id,))
        return {"success": True, "mensaje": "Ingrediente eliminado de receta"}

    if action == "eliminar_receta":
        producto = str(body.get("nombre_producto") or "").strip()
        if not producto:
            raise ApiError("Producto no especificado")
        execute(conn, "DELETE FROM recetas WHERE nombre_producto = %s", (producto,))
        return {"success": True, "mensaje": "Receta eliminada"}

    raise ApiError("Acción no válida", status_code=404)
