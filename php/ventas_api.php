<?php
require_once __DIR__ . '/nucleo.php';

$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? '';

$TIPOS_VENTA  = ['local', 'domicilio', 'pedido', 'online'];
$METODOS_PAGO = ['efectivo', 'tarjeta', 'transferencia', 'nequi', 'daviplata'];

/** Valida y normaliza una venta. El total se calcula aquí (no se confía en el navegador). */
function validarVenta(array $in): array
{
    global $TIPOS_VENTA, $METODOS_PAGO;
    $v = [
        'cliente'         => trim($in['cliente'] ?? ''),
        'producto'        => trim($in['producto'] ?? ''),
        'cantidad'        => (int) ($in['cantidad'] ?? 0),
        'precio_unitario' => (float) ($in['precio_unitario'] ?? 0),
        'tipo_venta'      => trim($in['tipo_venta'] ?? ''),
        'metodo_pago'     => trim($in['metodo_pago'] ?? ''),
        'observaciones'   => trim($in['observaciones'] ?? ''),
    ];
    if (mb_strlen($v['cliente']) < 2 || mb_strlen($v['cliente']) > 150 || !preg_match("/^[A-Za-zÀ-ÖØ-öø-ÿ\s'.-]+$/u", $v['cliente'])) {
        responderFallo("El cliente solo puede contener letras, espacios y los caracteres: ' . - (2 a 150)");
    }
    if (mb_strlen($v['producto']) < 2 || mb_strlen($v['producto']) > 150) responderFallo("Producto no válido");
    if ($v['cantidad'] < 1 || $v['cantidad'] > 10000) responderFallo("La cantidad debe estar entre 1 y 10.000");
    if ($v['precio_unitario'] <= 0 || $v['precio_unitario'] > 9999999) responderFallo("El precio unitario debe ser mayor a 0");
    if (!in_array($v['tipo_venta'], $TIPOS_VENTA, true)) responderFallo("Tipo de venta no válido");
    if (!in_array($v['metodo_pago'], $METODOS_PAGO, true)) responderFallo("Método de pago no válido");
    if (mb_strlen($v['observaciones']) > 500) responderFallo("Las observaciones no pueden superar 500 caracteres");
    $v['total'] = $v['cantidad'] * $v['precio_unitario'];
    return $v;
}

function partirFechaGrupo(string $fechaGrupo): array
{
    [$dia, $horaMin] = array_pad(explode(' ', trim($fechaGrupo)), 2, '0:0');
    [$hora, $minuto] = array_pad(explode(':', $horaMin), 2, '0');
    return [$dia, (int) $hora, (int) $minuto];
}

// ===================== GET =====================
if ($method === 'GET') {
    requiereRol($conn, 'admin', 'empleado');

    // Productos vendibles: con receta + bebidas envasadas (con su stock)
    if ($action === 'productos') {
        $conReceta = filas($conn,
            "SELECT r.nombre_producto, COUNT(r.id) AS num_ingredientes,
                    GROUP_CONCAT(i.Ingrediente ORDER BY i.Ingrediente SEPARATOR ', ') AS ingredientes,
                    COALESCE(MAX(p.precio), 0) AS precio, 'preparado' AS tipo
             FROM recetas r
             JOIN inventario i ON r.ingrediente_id = i.id
             LEFT JOIN productos_info p ON p.nombre_producto = r.nombre_producto
             GROUP BY r.nombre_producto");
        $envasados = filas($conn,
            "SELECT p.nombre_producto, 0 AS num_ingredientes, p.precio, p.tipo, FLOOR(COALESCE(i.cantidad, 0)) AS stock
             FROM productos_info p LEFT JOIN inventario i ON i.id = p.inventario_id
             WHERE p.tipo = 'envasado'");
        foreach ($envasados as &$e) {
            $e['stock'] = (int) $e['stock'];
            $e['ingredientes'] = "Bebida envasada · {$e['stock']} disponibles";
        }
        unset($e);
        $todos = array_merge($conReceta, $envasados);
        usort($todos, fn ($a, $b) => strnatcasecmp($a['nombre_producto'], $b['nombre_producto']));
        responder($todos);
    }

    // Ventas agrupadas por pedido para la página de cartera
    if ($action === 'para_cartera') {
        requiereRol($conn, 'admin');
        responder(filas($conn,
            "SELECT MIN(id) AS id, cliente, SUM(total) AS monto_total, metodo_pago,
                    DATE(MIN(fecha)) AS fecha_venta,
                    DATE_FORMAT(MIN(fecha), '%d/%m/%Y %H:%i') AS fecha_formato,
                    DATE_FORMAT(MIN(fecha), '%Y-%m-%d %H:%i') AS fecha_grupo,
                    GROUP_CONCAT(producto ORDER BY id SEPARATOR ', ') AS productos
             FROM ventas
             GROUP BY cliente, metodo_pago, DATE(fecha), HOUR(fecha), MINUTE(fecha)
             ORDER BY MIN(id) DESC"));
    }

    // Historial de ventas
    responder(filas($conn,
        "SELECT id, cliente, producto, cantidad, precio_unitario, total, tipo_venta, metodo_pago, observaciones,
                fecha, DATE(fecha) AS fecha_solo, DATE_FORMAT(fecha, '%d/%m/%Y %H:%i') AS fecha_formato
         FROM ventas ORDER BY id DESC"));
}

// ===================== POST: registrar venta =====================
if ($method === 'POST') {
    requiereRol($conn, 'admin', 'empleado');
    $in = entrada();
    $v = validarVenta($in);

    $idUsuario = (int) ($in['id_usuario'] ?? 0) ?: null;
    if ($idUsuario && !fila($conn, "SELECT id FROM usuarios WHERE id = ?", "i", [$idUsuario])) $idUsuario = null;

    // Las bebidas envasadas no se pueden vender si no hay botellas suficientes
    $disponibles = stockUnidadesEnvasado($conn, $v['producto']);
    if ($disponibles !== null && $disponibles < $v['cantidad']) {
        responderFallo($disponibles > 0
            ? "Solo quedan {$disponibles} unidades de \"{$v['producto']}\""
            : "\"{$v['producto']}\" está agotado. Reabastécelo en Bebidas.");
    }

    $conn->begin_transaction();
    asegurarProducto($conn, $v['producto'], $v['precio_unitario']);
    ejecutar($conn,
        "INSERT INTO ventas (id_usuario, cliente, producto, cantidad, precio_unitario, total, tipo_venta, metodo_pago, observaciones)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)", "issiddsss",
        [$idUsuario, $v['cliente'], $v['producto'], $v['cantidad'], $v['precio_unitario'], $v['total'], $v['tipo_venta'], $v['metodo_pago'], $v['observaciones']]);
    // Antes lo hacía el navegador llamando a recetas_api.php?action=descontar
    stockDescontar($conn, $v['producto'], $v['cantidad']);
    $conn->commit();

    responderExito(["mensaje" => "Venta registrada correctamente"]);
}

// ===================== PUT: editar venta =====================
if ($method === 'PUT') {
    requiereRol($conn, 'admin', 'empleado');
    $in = entrada();
    $id = (int) ($in['id'] ?? 0);
    if (!$id || !fila($conn, "SELECT id FROM ventas WHERE id = ?", "i", [$id])) responderFallo("Datos inválidos o falta el ID");
    $v = validarVenta($in);
    asegurarProducto($conn, $v['producto'], $v['precio_unitario']);
    ejecutar($conn,
        "UPDATE ventas SET cliente = ?, producto = ?, cantidad = ?, precio_unitario = ?, total = ?, tipo_venta = ?, metodo_pago = ?, observaciones = ?
         WHERE id = ?", "ssiddsssi",
        [$v['cliente'], $v['producto'], $v['cantidad'], $v['precio_unitario'], $v['total'], $v['tipo_venta'], $v['metodo_pago'], $v['observaciones'], $id]);
    responderExito(["mensaje" => "Venta actualizada correctamente"]);
}

// ===================== DELETE =====================
if ($method === 'DELETE') {
    // Pedido agrupado de cartera (cliente + método + minuto): solo admin
    if ($action === 'eliminar_grupo') {
        requiereRol($conn, 'admin');
        [$dia, $hora, $minuto] = partirFechaGrupo($_GET['fecha_grupo'] ?? '');
        ejecutar($conn,
            "DELETE FROM ventas WHERE cliente = ? AND metodo_pago = ? AND DATE(fecha) = ? AND HOUR(fecha) = ? AND MINUTE(fecha) = ?",
            "sssii", [$_GET['cliente'] ?? '', $_GET['metodo_pago'] ?? '', $dia, $hora, $minuto]);
        responderExito(["mensaje" => "Pedido eliminado"]);
    }

    requiereRol($conn, 'admin', 'empleado');
    ejecutar($conn, "DELETE FROM ventas WHERE id = ?", "i", [(int) ($_GET['id'] ?? 0)]);
    responderExito(["mensaje" => "Venta eliminada"]);
}

// ===================== PATCH: editar pedido agrupado (cartera) =====================
if ($method === 'PATCH') {
    requiereRol($conn, 'admin');
    $in = entrada();
    if (empty($in['cliente_original']) || empty($in['metodo_pago_original']) || empty($in['fecha_grupo'])) responderFallo("Datos insuficientes");
    [$dia, $hora, $minuto] = partirFechaGrupo($in['fecha_grupo']);
    ejecutar($conn,
        "UPDATE ventas SET cliente = ?, metodo_pago = ?, observaciones = ?
         WHERE cliente = ? AND metodo_pago = ? AND DATE(fecha) = ? AND HOUR(fecha) = ? AND MINUTE(fecha) = ?",
        "ssssssii", [
            $in['cliente_nuevo'] ?? $in['cliente_original'], $in['metodo_pago_nuevo'] ?? $in['metodo_pago_original'],
            $in['observaciones'] ?? '', $in['cliente_original'], $in['metodo_pago_original'], $dia, $hora, $minuto,
        ]);
    responderExito(["mensaje" => "Pedido actualizado"]);
}

responderFallo("Método no permitido", 405);
