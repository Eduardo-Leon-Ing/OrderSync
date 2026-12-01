<?php
require_once __DIR__ . '/nucleo.php';

$method = $_SERVER['REQUEST_METHOD'];

/** Las filas de bebidas envasadas se editan desde la sección Bebidas para no desincronizar el producto. */
function rechazarBebida(mysqli $conn, int $id): void
{
    $b = fila($conn, "SELECT nombre_producto FROM productos_info WHERE inventario_id = ? AND tipo = 'envasado'", "i", [$id]);
    if ($b) responderFallo("\"{$b['nombre_producto']}\" es una bebida envasada: edítala o elimínala desde la sección Bebidas.");
}

function validarItem(array $in, bool $conReceta): array
{
    $d = [
        'categoria'       => trim($in['categoria'] ?? ''),
        'ingrediente'     => trim($in['ingrediente'] ?? ''),
        'cantidad'        => (float) ($in['cantidad'] ?? -1),
        'unidad'          => trim($in['unidad'] ?? ''),
        'precio'          => (float) ($in['precio'] ?? -1),
        'proveedor'       => nulo($in['proveedor'] ?? null),
        'fecha_caducidad' => nulo($in['fecha_caducidad'] ?? null),
        'observaciones'   => nulo($in['observaciones'] ?? null),
    ];
    if ($d['categoria'] === '') responderFallo("Debes seleccionar una categoría");
    if (mb_strlen($d['ingrediente']) < 2 || mb_strlen($d['ingrediente']) > 150) responderFallo("El nombre del ingrediente debe tener entre 2 y 150 caracteres");
    if ($d['cantidad'] < 0 || $d['cantidad'] > 999999) responderFallo("La cantidad debe ser un número entre 0 y 999.999");
    if ($d['unidad'] === '') responderFallo("Debes seleccionar una unidad de medida");
    if ($d['precio'] < 0 || $d['precio'] > 9999999) responderFallo("El precio debe ser un número válido");
    if ($e = errorFecha($d['fecha_caducidad'], 'fecha de caducidad')) responderFallo($e);
    if ($conReceta) {
        $d['cantidad_receta'] = (float) ($in['cantidad_receta'] ?? 0);
        $d['unidad_receta']   = nulo($in['unidad_receta'] ?? null);
    }
    return $d;
}

// ===================== GET: listar (personal) =====================
if ($method === 'GET') {
    requiereRol($conn, 'admin', 'empleado');
    responder(filas($conn,
        "SELECT i.id,
                i.Categoria AS categoria, i.Ingrediente AS ingrediente, i.cantidad, i.Unidad AS unidad,
                i.cantidad_receta, i.Unidad_receta AS unidad_receta, i.precio,
                (i.cantidad * i.precio) AS acumulado,
                i.Proveedor AS proveedor, i.Fecha_caducidad AS fecha_caducidad,
                i.Observaciones AS observaciones, i.Fecha_registro AS fecha_registro,
                p.nombre_producto AS bebida
         FROM inventario i
         LEFT JOIN productos_info p ON p.inventario_id = i.id AND p.tipo = 'envasado'
         ORDER BY i.id DESC"));
}

// ===================== POST: crear / actualizar / eliminar (solo admin) =====================
if ($method === 'POST') {
    requiereRol($conn, 'admin');
    $in = entrada();
    if (!$in) responderFallo("No se recibieron datos");

    if (($in['action'] ?? '') === 'delete') {
        $id = (int) ($in['id'] ?? 0);
        if ($id <= 0) responderFallo("ID no válido");
        rechazarBebida($conn, $id);
        ejecutar($conn, "DELETE FROM inventario WHERE id = ?", "i", [$id]);
        responderExito(["mensaje" => "Eliminado correctamente"]);
    }

    if (!empty($in['id'])) {
        $id = (int) $in['id'];
        rechazarBebida($conn, $id);
        $d = validarItem($in, false);
        ejecutar($conn,
            "UPDATE inventario SET Categoria = ?, Ingrediente = ?, cantidad = ?, Unidad = ?, precio = ?, Proveedor = ?, Fecha_caducidad = ?, Observaciones = ?
             WHERE id = ?", "ssdsdsssi",
            [$d['categoria'], $d['ingrediente'], $d['cantidad'], $d['unidad'], $d['precio'], $d['proveedor'], $d['fecha_caducidad'], $d['observaciones'], $id]);
        responderExito(["mensaje" => "Actualizado correctamente"]);
    }

    $d = validarItem($in, true);
    ejecutar($conn,
        "INSERT INTO inventario (Categoria, Ingrediente, cantidad, Unidad, cantidad_receta, Unidad_receta, precio, Proveedor, Fecha_caducidad, Observaciones)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", "ssdsdsdsss",
        [$d['categoria'], $d['ingrediente'], $d['cantidad'], $d['unidad'], $d['cantidad_receta'], $d['unidad_receta'], $d['precio'], $d['proveedor'], $d['fecha_caducidad'], $d['observaciones']]);
    responderExito(["mensaje" => "Guardado correctamente"]);
}

responderFallo("Método no permitido", 405);
