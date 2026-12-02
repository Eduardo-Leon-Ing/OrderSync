"""Conversión de unidades y descuento de stock (equivalente a php/nucleo.php)."""

from typing import Any

from backend.db import execute, fetch_all, fetch_one

UNIDADES_MASA: dict[str, float] = {
    "g": 1.0,
    "kg": 1000.0,
    "medio_kg": 500.0,
    "libra": 500.0,
}

UNIDADES_VOLUMEN: dict[str, float] = {
    "ml": 1.0,
    "l": 1000.0,
    "medio_l": 500.0,
}

UNIDADES_PIEZA: set[str] = {"unidad", "unidades", "unidad(es)", "paquete", "lata"}


def norm_unidad(u: Any) -> str:
    return str(u or "").strip().lower()


def convertir_unidad(cantidad: float, desde: str | None, hacia: str | None) -> float | None:
    d = norm_unidad(desde)
    h = norm_unidad(hacia)
    if d == "" or h == "" or d == h:
        return float(cantidad)
    if d in UNIDADES_MASA and h in UNIDADES_MASA:
        return float(cantidad) * UNIDADES_MASA[d] / UNIDADES_MASA[h]
    if d in UNIDADES_VOLUMEN and h in UNIDADES_VOLUMEN:
        return float(cantidad) * UNIDADES_VOLUMEN[d] / UNIDADES_VOLUMEN[h]
    if d in UNIDADES_PIEZA and h in UNIDADES_PIEZA:
        return float(cantidad)
    return None


def cantidad_a_unidad(cantidad: float, desde: str | None, hacia: str | None) -> float:
    c = convertir_unidad(cantidad, desde, hacia)
    return float(cantidad) if c is None else c


def stock_descontar(conn: Any, producto: str, cantidad: float) -> None:
    """Descuenta inventario al vender (bebidas envasadas o ingredientes de receta)."""
    envasado = fetch_one(
        conn,
        "SELECT inventario_id FROM productos_info WHERE nombre_producto = %s AND tipo = 'envasado'",
        (producto,),
    )
    if envasado:
        if envasado.get("inventario_id"):
            execute(
                conn,
                "UPDATE inventario SET cantidad = GREATEST(0, cantidad - %s) WHERE id = %s",
                (cantidad, int(envasado["inventario_id"])),
            )
        return

    lineas = fetch_all(
        conn,
        "SELECT r.ingrediente_id, r.cantidad_receta, r.unidad_medida, i.Unidad AS inv_unidad "
        "FROM recetas r JOIN inventario i ON i.id = r.ingrediente_id "
        "WHERE r.nombre_producto = %s",
        (producto,),
    )
    for linea in lineas:
        por_unidad = cantidad_a_unidad(
            float(linea["cantidad_receta"]),
            linea.get("unidad_medida"),
            linea.get("inv_unidad"),
        )
        execute(
            conn,
            "UPDATE inventario SET cantidad = GREATEST(0, cantidad - %s) WHERE id = %s",
            (por_unidad * cantidad, int(linea["ingrediente_id"])),
        )


def stock_unidades_envasado(conn: Any, producto: str) -> int | None:
    fila = fetch_one(
        conn,
        "SELECT FLOOR(COALESCE(i.cantidad, 0)) AS stock "
        "FROM productos_info p LEFT JOIN inventario i ON i.id = p.inventario_id "
        "WHERE p.nombre_producto = %s AND p.tipo = 'envasado'",
        (producto,),
    )
    return int(fila["stock"]) if fila else None


def asegurar_producto(conn: Any, producto: str, precio: float) -> None:
    execute(
        conn,
        "INSERT IGNORE INTO productos_info (nombre_producto, precio) VALUES (%s, %s)",
        (producto, precio),
    )
