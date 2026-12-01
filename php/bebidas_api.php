<?php
// Bebidas envasadas (gaseosas, agua, jugos de botella): se venden por unidad, sin receta.
// Cada bebida es un producto (productos_info, tipo 'envasado') enlazado a su fila de inventario,
// que guarda el stock en unidades. Solo admin.
//  GET                         → listar
//  POST (multipart)            → crear  |  POST ?id=N (multipart) → editar
//  POST ?action=stock&id=N     → reabastecer { cantidad }
//  DELETE ?id=N                → eliminar
require_once __DIR__ . '/nucleo.php';

requiereRol($conn, 'admin');

$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? '';
$id     = (int) ($_GET['id'] ?? 0);

function bebida(mysqli $conn, int $id): array
{
    $b = fila($conn, "SELECT * FROM productos_info WHERE id = ? AND tipo = 'envasado'", "i", [$id]);
    if (!$b) responderFallo("Bebida no encontrada", 404);
    return $b;
}

function validarBebida(mysqli $conn, ?int $ignorarId): array
{
    $d = [
        'nombre'          => trim($_POST['nombre'] ?? ''),
        'descripcion'     => trim($_POST['descripcion'] ?? ''),
        'precio'          => (float) ($_POST['precio'] ?? 0),
        'stock'           => $_POST['stock'] ?? '',
        'costo'           => (float) ($_POST['costo'] ?? 0),
        'proveedor'       => nulo($_POST['proveedor'] ?? null),
        'fecha_caducidad' => nulo($_POST['fecha_caducidad'] ?? null),
    ];
    if (mb_strlen($d['nombre']) < 2 || mb_strlen($d['nombre']) > 150) responderFallo("Escribe el nombre de la bebida (2 a 150 caracteres)");
    if (mb_strlen($d['descripcion']) > 255) responderFallo("La presentación no puede superar 255 caracteres");
    if ($d['precio'] <= 0 || $d['precio'] > 9999999) responderFallo("El precio de venta debe ser mayor a 0");
    if (!preg_match('/^\d{1,5}$/', (string) $d['stock'])) responderFallo("Las unidades en stock deben ser un número entero (0 o más)");
    $d['stock'] = (int) $d['stock'];
    if ($d['costo'] < 0) responderFallo("El costo no puede ser negativo");
    if ($e = errorFecha($d['fecha_caducidad'], 'fecha de caducidad')) responderFallo($e);

    $repetido = fila($conn, "SELECT id FROM productos_info WHERE LOWER(nombre_producto) = LOWER(?) AND id <> ?", "si", [$d['nombre'], (int) $ignorarId]);
    if ($repetido) responderFallo("Ya existe un producto con ese nombre");
    return $d;
}

function guardarImagenBebida(string $nombre): ?string
{
    $f = $_FILES['imagen'] ?? null;
    if (!$f || $f['error'] === UPLOAD_ERR_NO_FILE) return null;
    $permitidos = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp', 'image/gif' => 'gif'];
    $mime = $f['error'] === UPLOAD_ERR_OK ? (new finfo(FILEINFO_MIME_TYPE))->file($f['tmp_name']) : '';
    if (!isset($permitidos[$mime]) || $f['size'] > 5 * 1024 * 1024) responderFallo("La imagen debe ser JPG, PNG, WEBP o GIF de máximo 5 MB");

    $carpeta = __DIR__ . '/../imagenes/productos';
    if (!is_dir($carpeta)) mkdir($carpeta, 0755, true);
    $archivo = 'bebida_' . preg_replace('/[^a-z0-9]/i', '_', $nombre) . '_' . time() . '.' . $permitidos[$mime];
    if (!move_uploaded_file($f['tmp_name'], "$carpeta/$archivo")) responderFallo("No se pudo guardar la imagen", 500);
    return "imagenes/productos/$archivo";
}

/** Borra la imagen subida de la bebida si ningún otro producto la usa. */
function borrarImagenBebida(mysqli $conn, ?string $ruta, int $idProducto): void
{
    if ($ruta && str_starts_with($ruta, 'imagenes/productos/')
        && !fila($conn, "SELECT id FROM productos_info WHERE imagen_url = ? AND id <> ?", "si", [$ruta, $idProducto])) {
        @unlink(__DIR__ . '/../' . $ruta);
    }
}

function guardarInventarioBebida(mysqli $conn, array $d, ?int $invId): int
{
    $params = [$d['nombre'], $d['stock'], $d['costo'], $d['proveedor'], $d['fecha_caducidad']];
    if ($invId && fila($conn, "SELECT id FROM inventario WHERE id = ?", "i", [$invId])) {
        ejecutar($conn,
            "UPDATE inventario SET Categoria = 'bebidas', Ingrediente = ?, cantidad = ?, Unidad = 'unidades', cantidad_receta = 1,
                    Unidad_receta = 'unidad', precio = ?, Proveedor = ?, Fecha_caducidad = ? WHERE id = ?",
            "sidssi", [...$params, $invId]);
        return $invId;
    }
    ejecutar($conn,
        "INSERT INTO inventario (Categoria, Ingrediente, cantidad, Unidad, cantidad_receta, Unidad_receta, precio, Proveedor, Fecha_caducidad, Observaciones)
         VALUES ('bebidas', ?, ?, 'unidades', 1, 'unidad', ?, ?, ?, 'Bebida envasada (se administra en Bebidas)')",
        "sidss", $params);
    return $conn->insert_id;
}

// ===================== Listar =====================
if ($method === 'GET') {
    $lista = filas($conn,
        "SELECT p.id, p.nombre_producto, p.descripcion, p.precio, p.imagen_url, p.inventario_id,
                FLOOR(COALESCE(i.cantidad, 0)) AS stock, i.precio AS costo, i.Proveedor AS proveedor, i.Fecha_caducidad AS fecha_caducidad
         FROM productos_info p LEFT JOIN inventario i ON i.id = p.inventario_id
         WHERE p.tipo = 'envasado' ORDER BY p.nombre_producto");
    foreach ($lista as &$b) $b['stock'] = (int) $b['stock'];
    responder($lista);
}

// ===================== Reabastecer =====================
if ($method === 'POST' && $action === 'stock') {
    $b = bebida($conn, $id);
    $cantidad = (int) (entrada()['cantidad'] ?? 0);
    if ($cantidad < 1 || $cantidad > 99999) responderFallo("Indica cuántas unidades llegaron (número entero mayor a 0)");
    ejecutar($conn, "UPDATE inventario SET cantidad = cantidad + ? WHERE id = ?", "ii", [$cantidad, (int) $b['inventario_id']]);
    $stock = (int) fila($conn, "SELECT FLOOR(cantidad) AS c FROM inventario WHERE id = ?", "i", [(int) $b['inventario_id']])['c'];
    responderExito(["mensaje" => "+$cantidad unidades de {$b['nombre_producto']}", "stock" => $stock]);
}

// ===================== Editar =====================
if ($method === 'POST' && $id) {
    $b = bebida($conn, $id);
    $d = validarBebida($conn, $id);
    $imagen = guardarImagenBebida($d['nombre']);

    $conn->begin_transaction();
    $invId = guardarInventarioBebida($conn, $d, $b['inventario_id'] ? (int) $b['inventario_id'] : null);
    // Cambiar el nombre propaga a ventas y pedidos si la base tiene la FK ON UPDATE CASCADE
    ejecutar($conn,
        "UPDATE productos_info SET nombre_producto = ?, descripcion = ?, precio = ?, categoria = 'Bebidas', inventario_id = ?, imagen_url = COALESCE(?, imagen_url)
         WHERE id = ?", "ssdisi", [$d['nombre'], $d['descripcion'], $d['precio'], $invId, $imagen, $id]);
    $conn->commit();
    if ($imagen) borrarImagenBebida($conn, $b['imagen_url'], $id);

    responderExito(["mensaje" => "Bebida actualizada"]);
}

// ===================== Crear =====================
if ($method === 'POST') {
    // Si el producto ya existe sin receta (p. ej. se vendió desde las tarjetas del menú),
    // se convierte en bebida en vez de dar error, conservando su historial de ventas
    $nombre = trim($_POST['nombre'] ?? '');
    $existente = $nombre === '' ? null : fila($conn, "SELECT * FROM productos_info WHERE LOWER(nombre_producto) = LOWER(?)", "s", [$nombre]);
    if ($existente && $existente['tipo'] === 'envasado') responderFallo("Ya existe la bebida \"$nombre\"");
    if ($existente && fila($conn, "SELECT id FROM recetas WHERE nombre_producto = ? LIMIT 1", "s", [$existente['nombre_producto']])) {
        responderFallo("\"$nombre\" ya existe como producto con receta. Usa otro nombre.");
    }

    $d = validarBebida($conn, $existente ? (int) $existente['id'] : null);
    $imagen = guardarImagenBebida($d['nombre']);

    $conn->begin_transaction();
    $invId = guardarInventarioBebida($conn, $d, null);
    if ($existente) {
        ejecutar($conn,
            "UPDATE productos_info SET nombre_producto = ?, descripcion = ?, precio = ?, categoria = 'Bebidas', tipo = 'envasado',
                    inventario_id = ?, imagen_url = COALESCE(?, imagen_url) WHERE id = ?",
            "ssdisi", [$d['nombre'], $d['descripcion'], $d['precio'], $invId, $imagen, (int) $existente['id']]);
    } else {
        ejecutar($conn,
            "INSERT INTO productos_info (nombre_producto, descripcion, precio, categoria, tipo, inventario_id, imagen_url)
             VALUES (?, ?, ?, 'Bebidas', 'envasado', ?, ?)", "ssdis", [$d['nombre'], $d['descripcion'], $d['precio'], $invId, $imagen]);
    }
    $conn->commit();
    responderExito(["mensaje" => "Bebida \"{$d['nombre']}\" agregada"]);
}

// ===================== Eliminar =====================
if ($method === 'DELETE') {
    $b = bebida($conn, $id);
    // Con ventas o pedidos registrados no se borra: se perdería el historial
    $usada = fila($conn, "SELECT 1 FROM ventas WHERE producto = ? UNION SELECT 1 FROM detalle_pedido_domicilio WHERE producto = ? LIMIT 1",
        "ss", [$b['nombre_producto'], $b['nombre_producto']]);
    if ($usada) {
        responderFallo("Esta bebida tiene ventas o pedidos registrados y no se puede borrar (se perdería el historial). "
            . "Si ya no la vendes, déjala en 0 unidades: así deja de aparecer en el menú.");
    }
    $conn->begin_transaction();
    ejecutar($conn, "DELETE FROM productos_info WHERE id = ?", "i", [$id]);
    if ($b['inventario_id']) ejecutar($conn, "DELETE FROM inventario WHERE id = ?", "i", [(int) $b['inventario_id']]);
    $conn->commit();
    borrarImagenBebida($conn, $b['imagen_url'], $id);
    responderExito(["mensaje" => "Bebida eliminada"]);
}

responderFallo("Método no permitido", 405);
