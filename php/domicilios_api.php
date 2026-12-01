<?php
require_once __DIR__ . '/nucleo.php';

$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? '';

$METODOS_VALIDOS       = ['efectivo', 'transferencia', 'tarjeta', 'nequi', 'daviplata'];
$ESTADOS_VALIDOS       = ['preparacion', 'camino', 'entregado', 'cancelado'];
$TIPOS_ENTREGA_VALIDOS = ['domicilio', 'recoger'];

// ── Validadores ──
function validarNombre($s)   { return (bool) preg_match('/^[\p{L}\s\'.-]{3,150}$/u', trim($s)); }
function validarTelefono($s) { $s = trim($s); if ($s === '') return true; return (bool) preg_match('/^[0-9]{7,10}$/', preg_replace('/\D/', '', $s)); }
function validarDireccion($s) { $l = mb_strlen(trim($s)); return $l >= 5 && $l <= 255; }
function validarLongitud($s, $max) { return mb_strlen(trim($s)) <= $max; }

function errorContacto(?string $cliente, string $tel, string $dir, string $ref, string $obs): ?string
{
    if ($cliente !== null && !validarNombre($cliente)) return "Nombre inválido: solo letras y espacios, entre 3 y 150 caracteres";
    if (!validarDireccion($dir)) return "Dirección inválida: entre 5 y 255 caracteres";
    if (!validarTelefono($tel)) return "Teléfono inválido: debe tener entre 7 y 10 dígitos";
    if (!validarLongitud($ref, 255)) return "Referencia demasiado larga (máx 255 caracteres)";
    if (!validarLongitud($obs, 500)) return "Observaciones demasiado largas (máx 500 caracteres)";
    return null;
}

// Columnas comunes de un pedido (u.telefono = teléfono del perfil, respaldo para WhatsApp)
const SELECT_PEDIDO = "p.id, p.cliente, p.telefono, p.direccion, p.tipo_entrega, p.referencia,
    p.metodo_pago, p.observaciones, p.total, p.estado, p.repartidor, p.id_usuario,
    u.telefono AS telefono_usuario,
    DATE_FORMAT(p.fecha,'%d/%m/%Y %H:%i')        AS fecha_fmt,
    DATE_FORMAT(p.hora_salida,'%d/%m/%Y %H:%i')  AS hora_salida_fmt,
    DATE_FORMAT(p.hora_entrega,'%d/%m/%Y %H:%i') AS hora_entrega_fmt,
    TIMESTAMPDIFF(MINUTE,p.hora_salida,p.hora_entrega) AS tiempo_entrega_min";

function consultaPedidos(string $separador, string $donde): string
{
    return "SELECT " . SELECT_PEDIDO . ",
                   GROUP_CONCAT(CONCAT(d.cantidad,'x ',d.producto) ORDER BY d.id SEPARATOR '$separador') AS detalle
            FROM pedidos_domicilio p
            LEFT JOIN detalle_pedido_domicilio d ON d.id_pedido = p.id
            LEFT JOIN usuarios u ON u.id = p.id_usuario
            $donde
            GROUP BY p.id ORDER BY p.id DESC";
}

/**
 * Copia las líneas del pedido a ventas y descuenta su inventario (bebidas y recetas).
 * Solo una vez por pedido (columna venta_registrada).
 */
function registrarVentaDesdePedido(mysqli $conn, int $idPedido): void
{
    $conn->begin_transaction();
    $p = fila($conn, "SELECT * FROM pedidos_domicilio WHERE id = ? AND venta_registrada = 0 FOR UPDATE", "i", [$idPedido]);
    if (!$p) { $conn->commit(); return; }

    $obs = 'Domicilio #' . $idPedido . ($p['observaciones'] ? ' - ' . $p['observaciones'] : '');
    foreach (filas($conn, "SELECT * FROM detalle_pedido_domicilio WHERE id_pedido = ?", "i", [$idPedido]) as $it) {
        ejecutar($conn,
            "INSERT INTO ventas (id_usuario, cliente, producto, cantidad, precio_unitario, total, tipo_venta, metodo_pago, observaciones)
             VALUES (?, ?, ?, ?, ?, ?, 'online', ?, ?)", "issiddss",
            [$p['id_usuario'], $p['cliente'], $it['producto'], (int) $it['cantidad'], (float) $it['precio_unit'], (float) $it['subtotal'], $p['metodo_pago'], $obs]);
        stockDescontar($conn, $it['producto'], (float) $it['cantidad']);
    }
    ejecutar($conn, "UPDATE pedidos_domicilio SET venta_registrada = 1 WHERE id = ?", "i", [$idPedido]);
    $conn->commit();
}

// Menú fijo del formulario "Nuevo pedido"
$MENU = [
    ["nombre" => "Hamburguesa Sencilla",   "precio" => 12000, "categoria" => "Hamburguesas"],
    ["nombre" => "Hamburguesa Especial",   "precio" => 18000, "categoria" => "Hamburguesas"],
    ["nombre" => "Hamburguesa Full",       "precio" => 22000, "categoria" => "Hamburguesas"],
    ["nombre" => "Perro Sencillo",         "precio" => 8000,  "categoria" => "Perros"],
    ["nombre" => "Perro Especial",         "precio" => 13000, "categoria" => "Perros"],
    ["nombre" => "Salchipapas Sencillas",  "precio" => 9000,  "categoria" => "Salchipapas"],
    ["nombre" => "Salchipapas Especiales", "precio" => 14000, "categoria" => "Salchipapas"],
    ["nombre" => "Arepa Sencilla",         "precio" => 6000,  "categoria" => "Arepas"],
    ["nombre" => "Arepa Rellena",          "precio" => 10000, "categoria" => "Arepas"],
    ["nombre" => "Arepa Full",             "precio" => 14000, "categoria" => "Arepas"],
    ["nombre" => "Clubhouse",              "precio" => 16000, "categoria" => "Clubhouse"],
    ["nombre" => "Shawarma",               "precio" => 15000, "categoria" => "Shawarma"],
];

// =================== Público ===================
if ($method === 'GET' && $action === 'menu') {
    responderExito(["menu" => $MENU]);
}

// Crear pedido (carrito o formulario). Si hay sesión, queda a nombre de ese usuario.
if ($method === 'POST' && !$action) {
    $in = entrada();
    if (!$in) responderFallo("Sin datos");

    $cliente     = trim($in['cliente'] ?? '');
    $telefono    = trim($in['telefono'] ?? '');
    $direccion   = trim($in['direccion'] ?? '');
    $referencia  = trim($in['referencia'] ?? '');
    $metodo      = trim($in['metodo_pago'] ?? 'efectivo');
    $obs         = trim($in['observaciones'] ?? '');
    $tipoEntrega = trim($in['tipo_entrega'] ?? 'domicilio');
    $items       = $in['items'] ?? [];
    $sesion      = usuarioSesion($conn);
    $idUsuario   = $sesion ? (int) $sesion['id'] : null; // nunca el que mande el navegador

    if (!in_array($tipoEntrega, $TIPOS_ENTREGA_VALIDOS, true)) responderFallo("Tipo de entrega no válido");
    if ($tipoEntrega === 'recoger' && $direccion === '') $direccion = 'Recoge en el local';
    if ($e = errorContacto($cliente, $telefono, $direccion, $referencia, $obs)) responderFallo($e);
    if (!in_array($metodo, $METODOS_VALIDOS, true)) responderFallo("Método de pago no válido");
    if (!$items || !is_array($items)) responderFallo("Agrega al menos un producto");

    $lineas = [];
    foreach ($items as $it) {
        $prod = trim($it['producto'] ?? '');
        $cant = (int) ($it['cantidad'] ?? 0);
        $pu   = (float) ($it['precio_unit'] ?? -1);
        if ($prod === '' || !validarLongitud($prod, 150) || $cant < 1 || $cant > 50 || $pu < 0) {
            responderFallo("Datos de producto inválidos: \"$prod\"");
        }
        $lineas[] = [$prod, $cant, $pu, $pu * $cant]; // el subtotal se recalcula en el servidor
    }
    $total = array_sum(array_column($lineas, 3));

    $conn->begin_transaction();
    ejecutar($conn,
        "INSERT INTO pedidos_domicilio (id_usuario, cliente, telefono, direccion, tipo_entrega, referencia, metodo_pago, observaciones, total)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)", "isssssssd",
        [$idUsuario, $cliente, $telefono, $direccion, $tipoEntrega, $referencia, $metodo, $obs, $total]);
    $idPedido = $conn->insert_id;
    foreach ($lineas as [$prod, $cant, $pu, $sub]) {
        asegurarProducto($conn, $prod, $pu);
        ejecutar($conn, "INSERT INTO detalle_pedido_domicilio (id_pedido, producto, cantidad, precio_unit, subtotal) VALUES (?, ?, ?, ?, ?)",
            "isidd", [$idPedido, $prod, $cant, $pu, $sub]);
    }
    $conn->commit();
    responderExito(["id" => $idPedido, "mensaje" => "Pedido registrado"]);
}

// =================== Cliente con sesión: sus propios pedidos ===================
if ($method === 'GET' && $action === 'historial') {
    $u = requiereSesion($conn);
    responderExito(["pedidos" => filas($conn, consultaPedidos(', ', 'WHERE p.id_usuario = ?'), "i", [(int) $u['id']])]);
}

if ($method === 'PUT' && in_array($action, ['cancelar_cliente', 'editar_cliente', 'confirmar_entrega'], true)) {
    $u  = requiereSesion($conn);
    $in = entrada();
    $id = (int) ($in['id'] ?? 0);
    if (!$id) responderFallo("Datos inválidos");

    if ($action === 'cancelar_cliente') {
        $n = ejecutar($conn, "UPDATE pedidos_domicilio SET estado = 'cancelado' WHERE id = ? AND id_usuario = ? AND estado = 'preparacion'", "ii", [$id, (int) $u['id']]);
        if (!$n) responderFallo("Este pedido ya no se puede cancelar (ya fue asignado, entregado o no te pertenece)");
        responderExito(["mensaje" => "Pedido cancelado"]);
    }

    if ($action === 'editar_cliente') {
        $t = trim($in['telefono'] ?? ''); $d = trim($in['direccion'] ?? '');
        $r = trim($in['referencia'] ?? ''); $o = trim($in['observaciones'] ?? '');
        if ($e = errorContacto(null, $t, $d, $r, $o)) responderFallo($e);
        $n = ejecutar($conn,
            "UPDATE pedidos_domicilio SET telefono = ?, direccion = ?, referencia = ?, observaciones = ?
             WHERE id = ? AND id_usuario = ? AND estado = 'preparacion'", "ssssii", [$t, $d, $r, $o, $id, (int) $u['id']]);
        if (!$n) responderFallo("Este pedido ya no se puede modificar (ya fue asignado, entregado o no te pertenece)");
        responderExito(["mensaje" => "Pedido actualizado"]);
    }

    // confirmar_entrega
    $n = ejecutar($conn,
        "UPDATE pedidos_domicilio SET estado = 'entregado', hora_entrega = IFNULL(hora_entrega, NOW())
         WHERE id = ? AND id_usuario = ? AND estado IN ('preparacion','camino')", "ii", [$id, (int) $u['id']]);
    if (!$n) responderFallo("Este pedido ya no se puede confirmar (ya fue entregado, cancelado o no te pertenece)");
    registrarVentaDesdePedido($conn, $id);
    responderExito(["mensaje" => "¡Gracias! Pedido marcado como entregado"]);
}

// =================== Gestión (admin y empleados) ===================
requiereRol($conn, 'admin', 'empleado');

if ($method === 'GET' && $action === 'listar') {
    $estado = $_GET['estado'] ?? '';
    if ($estado && !in_array($estado, $ESTADOS_VALIDOS, true)) responderFallo("Filtro de estado no válido");
    $pedidos = $estado
        ? filas($conn, consultaPedidos(' | ', 'WHERE p.estado = ?'), "s", [$estado])
        : filas($conn, consultaPedidos(' | ', ''));
    responderExito(["pedidos" => $pedidos]);
}

// Tiempos de entrega y cumplimiento (entregas en 45 minutos o menos)
if ($method === 'GET' && $action === 'estadisticas') {
    $s = fila($conn,
        "SELECT COUNT(*) AS total,
                COALESCE(SUM(estado='preparacion'),0) AS preparacion,
                COALESCE(SUM(estado='camino'),0)      AS camino,
                COALESCE(SUM(estado='entregado'),0)   AS entregado,
                COALESCE(SUM(estado='cancelado'),0)   AS cancelado,
                ROUND(AVG(CASE WHEN estado='entregado' AND hora_salida IS NOT NULL AND hora_entrega IS NOT NULL
                               THEN TIMESTAMPDIFF(MINUTE,hora_salida,hora_entrega) END),1) AS tiempo_prom_min,
                COALESCE(SUM(CASE WHEN estado='entregado' AND hora_salida IS NOT NULL AND hora_entrega IS NOT NULL
                         AND TIMESTAMPDIFF(MINUTE,hora_salida,hora_entrega) <= 45 THEN 1 ELSE 0 END),0) AS a_tiempo,
                COALESCE(SUM(CASE WHEN estado='entregado' AND hora_salida IS NOT NULL AND hora_entrega IS NOT NULL
                         THEN 1 ELSE 0 END),0) AS con_tiempo_medido
         FROM pedidos_domicilio");
    $s['cumplimiento_pct'] = $s['con_tiempo_medido'] > 0 ? round($s['a_tiempo'] / $s['con_tiempo_medido'] * 100, 1) : null;
    responderExito(["stats" => $s]);
}

if ($method === 'GET' && $action === 'detalle') {
    $id = (int) ($_GET['id'] ?? 0);
    $ped = fila($conn,
        "SELECT *, DATE_FORMAT(fecha,'%d/%m/%Y %H:%i') AS fecha_fmt,
                DATE_FORMAT(hora_salida,'%d/%m/%Y %H:%i')  AS hora_salida_fmt,
                DATE_FORMAT(hora_entrega,'%d/%m/%Y %H:%i') AS hora_entrega_fmt,
                TIMESTAMPDIFF(MINUTE,hora_salida,hora_entrega) AS tiempo_entrega_min
         FROM pedidos_domicilio WHERE id = ?", "i", [$id]);
    if (!$ped) responderFallo("No encontrado", 404);
    responderExito(["pedido" => $ped, "items" => filas($conn, "SELECT * FROM detalle_pedido_domicilio WHERE id_pedido = ? ORDER BY id", "i", [$id])]);
}

/**
 * Actualizar pedido: estado y repartidor en un solo paso (aquí también se asigna el repartidor).
 * - "En camino": exige repartidor (si es a domicilio) y registra la hora de salida.
 * - "Entregado": registra la hora de entrega y el pedido pasa a ventas (descontando inventario).
 */
if ($method === 'PUT' && $action === 'estado') {
    $in     = entrada();
    $id     = (int) ($in['id'] ?? 0);
    $estado = trim($in['estado'] ?? '');
    $rep    = trim($in['repartidor'] ?? '');

    $pedido = $id ? fila($conn, "SELECT id, repartidor, tipo_entrega FROM pedidos_domicilio WHERE id = ?", "i", [$id]) : null;
    if (!$pedido || !in_array($estado, $ESTADOS_VALIDOS, true)) responderFallo("Datos inválidos");
    if ($rep !== '' && !validarNombre($rep)) responderFallo("Nombre de repartidor inválido: solo letras y espacios, entre 3 y 150 caracteres");

    $rep = $rep !== '' ? $rep : (string) $pedido['repartidor'];
    if ($estado === 'camino' && $pedido['tipo_entrega'] === 'domicilio' && $rep === '') {
        responderFallo("Indica el repartidor para enviar el pedido");
    }

    ejecutar($conn,
        "UPDATE pedidos_domicilio SET estado = ?, repartidor = ?,
                hora_salida  = IF(? = 'camino', IFNULL(hora_salida, NOW()), hora_salida),
                hora_entrega = IF(? = 'entregado', IFNULL(hora_entrega, NOW()), hora_entrega)
         WHERE id = ?", "ssssi", [$estado, $rep !== '' ? $rep : null, $estado, $estado, $id]);

    if ($estado === 'entregado') registrarVentaDesdePedido($conn, $id);
    responderExito(["mensaje" => "Pedido actualizado"]);
}

if ($method === 'PUT' && $action === 'repartidor') {
    $in  = entrada();
    $id  = (int) ($in['id'] ?? 0);
    $rep = trim($in['repartidor'] ?? '');
    if (!$id) responderFallo("ID requerido");
    if ($rep !== '' && !validarNombre($rep)) responderFallo("Nombre de repartidor inválido");
    ejecutar($conn, "UPDATE pedidos_domicilio SET repartidor = ? WHERE id = ?", "si", [$rep, $id]);
    responderExito();
}

if ($method === 'PUT' && $action === 'editar') {
    $in = entrada();
    $id = (int) ($in['id'] ?? 0);
    if (!$id) responderFallo("ID requerido");
    $c = trim($in['cliente'] ?? '');    $t = trim($in['telefono'] ?? '');
    $d = trim($in['direccion'] ?? '');  $r = trim($in['referencia'] ?? '');
    $m = trim($in['metodo_pago'] ?? 'efectivo'); $o = trim($in['observaciones'] ?? '');
    $rp = trim($in['repartidor'] ?? ''); $e = trim($in['estado'] ?? 'preparacion');

    if ($err = errorContacto($c, $t, $d, $r, $o)) responderFallo($err);
    if (!in_array($m, $METODOS_VALIDOS, true)) responderFallo("Método de pago no válido");
    if (!in_array($e, $ESTADOS_VALIDOS, true)) responderFallo("Estado no válido");
    if ($rp !== '' && !validarNombre($rp)) responderFallo("Nombre de repartidor inválido");

    ejecutar($conn,
        "UPDATE pedidos_domicilio SET cliente = ?, telefono = ?, direccion = ?, referencia = ?, metodo_pago = ?, observaciones = ?, repartidor = ?, estado = ?
         WHERE id = ?", "ssssssssi", [$c, $t, $d, $r, $m, $o, $rp, $e, $id]);
    responderExito(["mensaje" => "Pedido actualizado"]);
}

if ($method === 'DELETE') {
    $id = (int) ($_GET['id'] ?? 0);
    if (!$id) responderFallo("ID requerido");
    // El detalle se borra explícitamente (en bases creadas con la actualización no hay FK en cascada)
    ejecutar($conn, "DELETE FROM detalle_pedido_domicilio WHERE id_pedido = ?", "i", [$id]);
    if (!ejecutar($conn, "DELETE FROM pedidos_domicilio WHERE id = ?", "i", [$id])) responderFallo("Pedido no encontrado", 404);
    responderExito(["mensaje" => "Pedido eliminado"]);
}

responderFallo("Ruta no reconocida: $method $action", 404);
