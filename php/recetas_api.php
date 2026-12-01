<?php
require_once __DIR__ . '/nucleo.php';

// Las funciones de conversión de unidades (convertirUnidad, cantidadAUnidad) viven en nucleo.php

/** Las bebidas envasadas no llevan receta: se administran en la sección Bebidas. */
function rechazarEnvasado(mysqli $conn, string $producto): void
{
    if (fila($conn, "SELECT id FROM productos_info WHERE nombre_producto = ? AND tipo = 'envasado'", "s", [$producto])) {
        responderFallo("\"$producto\" es una bebida envasada: adminístrala en la sección Bebidas, no en Recetas.");
    }
}

$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? '';

if ($action !== 'catalogo') {
    requiereRol($conn, 'admin');
}

// ============================================================
// GET — Listar recetas (con sus ingredientes) — una sola consulta (sin N+1)
// ============================================================
if ($method === 'GET' && $action === 'listar') {

    $sql = "SELECT r.id, r.nombre_producto, r.ingrediente_id, r.cantidad_receta, r.unidad_medida,
                   i.Ingrediente AS ingrediente_nombre,
                   i.Unidad     AS unidad,
                   i.cantidad   AS stock_actual
            FROM recetas r
            JOIN inventario i ON r.ingrediente_id = i.id
            ORDER BY r.nombre_producto ASC, i.Ingrediente ASC";

    $result = $conn->query($sql);
    if (!$result) {
        echo json_encode(["error" => "Error listando recetas: " . $conn->error]);
        exit;
    }

    $productos = [];
    $indice     = [];
    while ($row = $result->fetch_assoc()) {
        $nombre = $row['nombre_producto'];
        if (!isset($indice[$nombre])) {
            $indice[$nombre] = count($productos);
            $productos[] = ["nombre_producto" => $nombre, "ingredientes" => []];
        }
        $productos[$indice[$nombre]]['ingredientes'][] = $row;
    }

    echo json_encode($productos);
    exit;
}

// ============================================================
// GET — Obtener productos únicos de la tabla ventas
// ============================================================
if ($method === 'GET' && $action === 'productos_ventas') {
    $sql = "SELECT DISTINCT producto FROM ventas ORDER BY producto ASC";
    $result = $conn->query($sql);
    if (!$result) { echo json_encode(["error" => $conn->error]); exit; }
    $data = [];
    while ($row = $result->fetch_assoc()) { $data[] = $row['producto']; }
    echo json_encode($data);
    exit;
}

// ============================================================
// GET — Obtener ingredientes disponibles en inventario
// ============================================================
if ($method === 'GET' && $action === 'ingredientes') {
    $sql = "SELECT id, Ingrediente AS nombre, Unidad AS unidad, cantidad
            FROM inventario ORDER BY Ingrediente ASC";
    $result = $conn->query($sql);
    if (!$result) { echo json_encode(["error" => $conn->error]); exit; }
    $data = [];
    while ($row = $result->fetch_assoc()) { $data[] = $row; }
    echo json_encode($data);
    exit;
}

// ============================================================
// GET — Catálogo: productos_info de una categoría específica
// (CU: si a un producto se le acaban los ingredientes de su
//  receta, deja de aparecer en el catálogo hasta que se reestoque)
// Se calcula en PHP para poder convertir unidades de medida
// (la comparación en SQL comparaba gramos contra kilos, etc.)
// ============================================================
if ($method === 'GET' && $action === 'catalogo') {
    $categoria = trim($_GET['categoria'] ?? '');

    $listaProd = filas($conn,
        "SELECT p.nombre_producto, p.nombre_mostrar, p.descripcion, p.imagen_url, p.precio, p.categoria,
                p.tipo, COALESCE(i.cantidad, 0) AS stock_envasado
         FROM productos_info p LEFT JOIN inventario i ON i.id = p.inventario_id
         WHERE ? = '' OR LOWER(p.categoria) = LOWER(?)
         ORDER BY p.categoria, p.id ASC", "ss", [$categoria, $categoria]);

    // Recetas + stock de sus ingredientes (una sola consulta)
    $recetasPorProducto = [];
    $resRec = $conn->query(
        "SELECT r.nombre_producto, r.cantidad_receta, r.unidad_medida,
                i.cantidad AS stock_actual, i.Unidad AS unidad
         FROM recetas r
         JOIN inventario i ON i.id = r.ingrediente_id"
    );
    if ($resRec) {
        while ($row = $resRec->fetch_assoc()) {
            $recetasPorProducto[$row['nombre_producto']][] = $row;
        }
    }

    $productos  = [];
    $total      = 0;
    foreach ($listaProd as $p) {
        $total++;
        $lineas      = $recetasPorProducto[$p['nombre_producto']] ?? [];
        $disponible  = true; // sin receta definida → siempre disponible
        if ($p['tipo'] === 'envasado') {
            $disponible = (float) $p['stock_envasado'] >= 1; // bebida agotada: no se muestra
            $lineas = [];
        }
        foreach ($lineas as $l) {
            $stockEnUnidadReceta = cantidadAUnidad($l['stock_actual'], $l['unidad'], $l['unidad_medida']);
            if ($stockEnUnidadReceta < (float)$l['cantidad_receta']) {
                $disponible = false;
                break;
            }
        }
        if ($disponible) {
            unset($p['tipo'], $p['stock_envasado']);
            $productos[] = $p;
        }
    }

    // "total" = cuántos productos hay configurados en esta categoría (disponibles o no).
    echo json_encode(["total" => $total, "productos" => $productos]);
    exit;
}


if ($method === 'GET' && $action === 'productos_info') {
    $result = $conn->query("SELECT nombre_producto, nombre_mostrar, descripcion, imagen_url, precio, categoria FROM productos_info WHERE tipo <> 'envasado'");
    $data = [];
    if ($result) { while ($row = $result->fetch_assoc()) { $data[] = $row; } }
    echo json_encode($data);
    exit;
}

// ============================================================
// POST — Subir imagen de producto
// ============================================================
if ($method === 'POST' && $action === 'subir_imagen') {
    $producto = trim($_POST['producto'] ?? '');

    if (!$producto) {
        echo json_encode(["error" => "Producto no especificado"]);
        exit;
    }

    if (!isset($_FILES['imagen']) || $_FILES['imagen']['error'] !== UPLOAD_ERR_OK) {
        echo json_encode(["error" => "No se recibió ninguna imagen válida"]);
        exit;
    }

    $archivo    = $_FILES['imagen'];
    $nombre_original = $archivo['name'];
    $tmp_name   = $archivo['tmp_name'];
    $size       = $archivo['size'];
    $tipo       = $archivo['type']; // solo informativo, la validación real es con finfo

    // Validar tipo declarado por el cliente (feedback temprano)
    $tipos_permitidos = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];
    if (!in_array($tipo, $tipos_permitidos)) {
        echo json_encode(["error" => "Solo se permiten imágenes JPG, PNG, WEBP o GIF"]);
        exit;
    }

    // Validar tamaño (máximo 5MB)
    if ($size > 5 * 1024 * 1024) {
        echo json_encode(["error" => "La imagen no puede pesar más de 5 MB"]);
        exit;
    }

    // Validar la extensión real del archivo (allowlist) — evita subir .php, .phtml, etc.
    $extension = strtolower(pathinfo($nombre_original, PATHINFO_EXTENSION));
    $extensiones_permitidas = ['jpg', 'jpeg', 'png', 'webp', 'gif'];
    if (!in_array($extension, $extensiones_permitidas, true)) {
        echo json_encode(["error" => "Extensión de archivo no permitida. Usa JPG, PNG, WEBP o GIF"]);
        exit;
    }
    if ($extension === 'jpg') $extension = 'jpeg';

    // Validar el MIME real del contenido (no confiar en $_FILES['type'], es manipulable)
    $mimeReal = '';
    if (function_exists('finfo_open')) {
        $finfo   = finfo_open(FILEINFO_MIME_TYPE);
        $mimeReal = finfo_file($finfo, $tmp_name);
        finfo_close($finfo);
    }
    $mime_permitido = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    if ($mimeReal !== '' && !in_array($mimeReal, $mime_permitido, true)) {
        echo json_encode(["error" => "El archivo no es una imagen real (contenido: $mimeReal)"]);
        exit;
    }

    // Generar nombre único y seguro para el archivo
    $nombre_limpio   = preg_replace('/[^a-z0-9]/i', '_', $producto);
    $nombre_archivo  = $nombre_limpio . '_' . time() . '.' . $extension;

    // Definir directorio de destino
    $directorio = '../imagenes/productos/';

    if (!file_exists($directorio)) {
        mkdir($directorio, 0755, true);
    }

    $ruta_destino   = $directorio . $nombre_archivo;
    $ruta_relativa  = 'imagenes/productos/' . $nombre_archivo;

    if (move_uploaded_file($tmp_name, $ruta_destino)) {
        echo json_encode([
            "success" => true,
            "imagen_url" => $ruta_relativa,
            "mensaje" => "Imagen subida correctamente"
        ]);
    } else {
        echo json_encode(["error" => "Error al mover el archivo al directorio de destino"]);
    }
    exit;
}

// ============================================================
// POST — Guardar/actualizar info de producto
// ============================================================
if ($method === 'POST' && $action === 'guardar_info') {
    $input         = json_decode(file_get_contents("php://input"), true);
    $producto      = trim($input['nombre_producto'] ?? '');
    $nombreMostrar = trim($input['nombre_mostrar']  ?? '');
    $descripcion   = trim($input['descripcion']     ?? '');
    $imagen_url    = trim($input['imagen_url']      ?? '');
    $precio        = floatval($input['precio']      ?? 0);
    $categoria     = trim($input['categoria']       ?? '');
    $nombreMostrar = $nombreMostrar !== '' ? $nombreMostrar : null;

    if (!$producto) { echo json_encode(["error" => "Producto no especificado"]); exit; }
    rechazarEnvasado($conn, $producto);

    $stmt = $conn->prepare(
        "INSERT INTO productos_info (nombre_producto, nombre_mostrar, descripcion, imagen_url, precio, categoria)
         VALUES (?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
             nombre_mostrar = VALUES(nombre_mostrar),
             descripcion    = VALUES(descripcion),
             imagen_url     = VALUES(imagen_url),
             precio         = VALUES(precio),
             categoria      = VALUES(categoria)"
    );
    if (!$stmt) { echo json_encode(["error" => $conn->error]); exit; }
    $stmt->bind_param("ssssds", $producto, $nombreMostrar, $descripcion, $imagen_url, $precio, $categoria);

    if ($stmt->execute()) {
        echo json_encode(["success" => true]);
    } else {
        echo json_encode(["error" => $stmt->error]);
    }
    exit;
}

// ============================================================
// POST — Renombrar una receta (nombre interno del producto)
// Recibe: { nombre_actual: "Hamburguesa", nombre_nuevo: "Hamburguesa Especial" }
// Orden correcto: primero productos_info (con ON UPDATE CASCADE-propagate),
// luego recetas. Se valida contra productos_info y en una transacción.
// ============================================================
if ($method === 'POST' && $action === 'renombrar_producto') {
    $input        = json_decode(file_get_contents("php://input"), true);
    $nombreActual = trim($input['nombre_actual'] ?? '');
    $nombreNuevo  = trim($input['nombre_nuevo']  ?? '');

    if (!$nombreActual || !$nombreNuevo) {
        echo json_encode(["error" => "Debes indicar el nombre actual y el nuevo nombre"]);
        exit;
    }

    if (strcasecmp($nombreActual, $nombreNuevo) === 0) {
        echo json_encode(["error" => "El nuevo nombre es igual al actual"]);
        exit;
    }
    rechazarEnvasado($conn, $nombreActual);

    // El nuevo nombre no debe existir en productos_info (clave única) ni en recetas
    $nombreNuevoEsc = $conn->real_escape_string($nombreNuevo);

    $existeProd = $conn->query(
        "SELECT id FROM productos_info WHERE LOWER(nombre_producto) = LOWER('$nombreNuevoEsc') LIMIT 1"
    );
    if ($existeProd && $existeProd->num_rows > 0) {
        echo json_encode(["error" => "Ya existe un producto con el nombre '$nombreNuevo'. Elige otro nombre."]);
        exit;
    }

    $existeRec = $conn->query(
        "SELECT id FROM recetas WHERE LOWER(nombre_producto) = LOWER('$nombreNuevoEsc') LIMIT 1"
    );
    if ($existeRec && $existeRec->num_rows > 0) {
        echo json_encode(["error" => "Ya existe una receta con el nombre '$nombreNuevo'. Elige otro nombre."]);
        exit;
    }

    $conn->begin_transaction();
    $ok = true;
    $error = "";

    // 1) Asegurar que el producto actual exista en productos_info
    $chk = $conn->prepare("SELECT id FROM productos_info WHERE nombre_producto = ? LIMIT 1");
    $chk->bind_param("s", $nombreActual);
    if ($chk->execute()) {
        $chk->store_result();
        if ($chk->num_rows === 0) {
            $ins = $conn->prepare("INSERT INTO productos_info (nombre_producto, precio) VALUES (?, 0)");
            $ins->bind_param("s", $nombreActual);
            if (!$ins->execute()) { $ok = false; $error = $ins->error; }
        }
    } else {
        $ok = false; $error = $chk->error;
    }

    // 2) Renombrar en productos_info PRIMERO (la FK ON UPDATE CASCADE
    //    propaga el cambio a recetas, ventas y detalle_pedido_domicilio)
    if ($ok) {
        $stmt2 = $conn->prepare("UPDATE productos_info SET nombre_producto = ? WHERE nombre_producto = ?");
        $stmt2->bind_param("ss", $nombreNuevo, $nombreActual);
        if (!$stmt2->execute()) { $ok = false; $error = $stmt2->error; }
    }

    // 3) Renombrar en recetas (necesario si la BD no tiene la FK/cascade;
    //    si el cascade ya lo hizo, esta sentencia no afecta filas)
    if ($ok) {
        $stmt1 = $conn->prepare("UPDATE recetas SET nombre_producto = ? WHERE nombre_producto = ?");
        $stmt1->bind_param("ss", $nombreNuevo, $nombreActual);
        if (!$stmt1->execute()) { $ok = false; $error = $stmt1->error; }
    }

    if ($ok) {
        $conn->commit();
        echo json_encode(["success" => true, "mensaje" => "Receta renombrada a '$nombreNuevo'"]);
    } else {
        $conn->rollback();
        echo json_encode(["error" => "Error al renombrar: " . $error]);
    }
    exit;
}


if ($method === 'POST' && $action === 'guardar') {
    $input    = json_decode(file_get_contents("php://input"), true);
    $producto = trim($input['nombre_producto'] ?? '');

    if (!$producto) {
        echo json_encode(["error" => "Producto no especificado"]);
        exit;
    }
    rechazarEnvasado($conn, $producto);

    // Acepta un arreglo "ingredientes" (varios a la vez) o los campos
    // sueltos de siempre (ingrediente_id, cantidad_receta) para compatibilidad
    if (!empty($input['ingredientes']) && is_array($input['ingredientes'])) {
        $lineas = $input['ingredientes'];
    } else {
        $lineas = [[
            'ingrediente_id'  => $input['ingrediente_id']  ?? 0,
            'cantidad_receta' => $input['cantidad_receta'] ?? 0,
            'unidad_medida'   => $input['unidad_medida']   ?? null
        ]];
    }

    // recetas.nombre_producto tiene FK → productos_info.nombre_producto:
    // el producto DEBE existir en productos_info antes de insertar la receta
    $chkProd = $conn->prepare("SELECT id FROM productos_info WHERE nombre_producto = ? LIMIT 1");
    if ($chkProd) {
        $chkProd->bind_param("s", $producto);
        if ($chkProd->execute()) {
            $chkProd->store_result();
            if ($chkProd->num_rows === 0) {
                $insProd = $conn->prepare("INSERT INTO productos_info (nombre_producto, precio) VALUES (?, 0)");
                if ($insProd) {
                    $insProd->bind_param("s", $producto);
                    if (!$insProd->execute()) {
                        echo json_encode(["error" => "No se pudo crear el producto '" . $producto . "': " . $insProd->error]);
                        exit;
                    }
                }
            }
        }
    }

    $productoEsc = $conn->real_escape_string($producto);
    $guardados   = 0;
    $errores     = [];

    // Unidades aceptadas (misma lista que el formulario)
    $unidadesValidas = ['unidad', 'kg', 'medio_kg', 'libra', 'g', 'l', 'medio_l', 'ml', 'paquete', 'lata'];

    foreach ($lineas as $linea) {
        $ingrediente_id = intval($linea['ingrediente_id']  ?? 0);
        $cantidad       = floatval($linea['cantidad_receta'] ?? 0);
        $unidad_medida  = trim($linea['unidad_medida'] ?? '');
        $unidad_medida  = $unidad_medida !== '' ? $unidad_medida : null;

        if ($ingrediente_id <= 0 || $cantidad <= 0) {
            $errores[] = "Datos inválidos para ingrediente_id=$ingrediente_id";
            continue;
        }

        if ($unidad_medida !== null && !in_array($unidad_medida, $unidadesValidas, true)) {
            $errores[] = "Unidad de medida no válida ('$unidad_medida') para ingrediente_id=$ingrediente_id";
            continue;
        }

        // Evitar duplicados: si ya existe esa combinación producto+ingrediente, actualizar
        $checkResult = $conn->query(
            "SELECT id FROM recetas WHERE nombre_producto = '$productoEsc' AND ingrediente_id = $ingrediente_id"
        );
        $existe = $checkResult ? $checkResult->fetch_assoc() : null;

        if ($existe) {
            $stmt = $conn->prepare("UPDATE recetas SET cantidad_receta = ?, unidad_medida = ? WHERE id = ?");
            if (!$stmt) { $errores[] = $conn->error; continue; }
            $stmt->bind_param("dsi", $cantidad, $unidad_medida, $existe['id']);
        } else {
            $stmt = $conn->prepare(
                "INSERT INTO recetas (nombre_producto, ingrediente_id, cantidad_receta, unidad_medida) VALUES (?, ?, ?, ?)"
            );
            if (!$stmt) { $errores[] = $conn->error; continue; }
            $stmt->bind_param("sids", $producto, $ingrediente_id, $cantidad, $unidad_medida);
        }

        if ($stmt->execute()) {
            $guardados++;
        } else {
            $errores[] = "Error en ingrediente_id=$ingrediente_id: " . $stmt->error;
        }
    }

    if ($guardados > 0 && empty($errores)) {
        echo json_encode(["success" => true, "mensaje" => "Receta guardada ($guardados ingrediente(s))"]);
    } elseif ($guardados > 0) {
        echo json_encode([
            "success"  => true,
            "mensaje"  => "Guardado parcial ($guardados ingrediente(s))",
            "errores"  => $errores
        ]);
    } else {
        echo json_encode([
            "error"   => "No se pudo guardar ningún ingrediente. " . implode(' | ', $errores),
            "errores" => $errores
        ]);
    }
    exit;
}

// ============================================================
// POST — Eliminar línea de receta por id
// ============================================================
if ($method === 'POST' && $action === 'eliminar') {
    $input = json_decode(file_get_contents("php://input"), true);
    $id    = intval($input['id'] ?? 0);

    if ($id <= 0) { echo json_encode(["error" => "ID inválido"]); exit; }

    $stmt = $conn->prepare("DELETE FROM recetas WHERE id = ?");
    if (!$stmt) { echo json_encode(["error" => $conn->error]); exit; }
    $stmt->bind_param("i", $id);

    if ($stmt->execute()) {
        echo json_encode(["success" => true, "mensaje" => "Ingrediente eliminado de receta"]);
    } else {
        echo json_encode(["error" => $stmt->error]);
    }
    exit;
}

// ============================================================
// POST — Eliminar receta completa (todos los ingredientes de un producto)
// ============================================================
if ($method === 'POST' && $action === 'eliminar_receta') {
    $input   = json_decode(file_get_contents("php://input"), true);
    $producto = trim($input['nombre_producto'] ?? '');

    if (!$producto) { echo json_encode(["error" => "Producto no especificado"]); exit; }

    $stmt = $conn->prepare("DELETE FROM recetas WHERE nombre_producto = ?");
    if (!$stmt) { echo json_encode(["error" => $conn->error]); exit; }
    $stmt->bind_param("s", $producto);

    if ($stmt->execute()) {
        echo json_encode(["success" => true, "mensaje" => "Receta eliminada"]);
    } else {
        echo json_encode(["error" => $stmt->error]);
    }
    exit;
}

// (La acción "descontar" se quitó: ahora ventas_api.php descuenta el stock en el servidor)

echo json_encode(["error" => "Acción no válida"]);
