<?php
require_once __DIR__ . '/nucleo.php';

requiereRol($conn, 'admin');
$method = $_SERVER['REQUEST_METHOD'];

function validarCuenta(array $in): array
{
    $d = [
        'cliente'           => trim($in['cliente'] ?? ''),
        'monto'             => (float) ($in['monto'] ?? -1),
        'fecha_vencimiento' => nulo($in['fecha_vencimiento'] ?? null),
        'estado'            => nulo($in['estado'] ?? null) ?? 'pendiente',
        'tipo_deuda'        => nulo($in['tipo_deuda'] ?? null),
        'telefono'          => nulo($in['telefono'] ?? null),
        'descripcion'       => nulo($in['descripcion'] ?? null),
        'observaciones'     => nulo($in['observaciones'] ?? null),
    ];
    if ($d['cliente'] === '' || mb_strlen($d['cliente']) > 150) responderFallo("El cliente es obligatorio (máx 150 caracteres)");
    if ($d['monto'] < 0) responderFallo("El monto debe ser un número mayor o igual a 0");
    if ($e = errorFecha($d['fecha_vencimiento'], 'fecha de vencimiento')) responderFallo($e);
    return $d;
}

switch ($method) {
    case 'GET':
        responder(filas($conn, "SELECT * FROM cartera ORDER BY id DESC"));

    case 'POST':
        $d = validarCuenta(entrada());
        ejecutar($conn,
            "INSERT INTO cartera (cliente, monto, fecha_vencimiento, estado, tipo_deuda, telefono, descripcion, observaciones)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)", "sdssssss", array_values($d));
        responderExito(["mensaje" => "Cuenta guardada correctamente"]);

    case 'PUT':
        $in = entrada();
        $id = (int) ($in['id'] ?? 0);
        if (!$id || !fila($conn, "SELECT id FROM cartera WHERE id = ?", "i", [$id])) responderFallo("Datos inválidos o falta el ID");
        $d = validarCuenta($in);
        ejecutar($conn,
            "UPDATE cartera SET cliente = ?, monto = ?, fecha_vencimiento = ?, estado = ?, tipo_deuda = ?, telefono = ?, descripcion = ?, observaciones = ?
             WHERE id = ?", "sdssssssi", [...array_values($d), $id]);
        responderExito(["mensaje" => "Cuenta actualizada correctamente"]);

    case 'DELETE':
        $id = (int) ($_GET['id'] ?? 0);
        if ($id <= 0) responderFallo("ID inválido");
        ejecutar($conn, "DELETE FROM cartera WHERE id = ?", "i", [$id]);
        responderExito(["mensaje" => "Cuenta eliminada correctamente"]);
}

responderFallo("Método no permitido", 405);
