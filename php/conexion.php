<?php
require_once __DIR__ . '/config.php';

$conn = new mysqli(
    $CONFIG['db_host'],
    $CONFIG['db_usuario'],
    $CONFIG['db_password'],
    $CONFIG['db_nombre']
);

if($conn->connect_error){
    http_response_code(500);
    header("Content-Type: application/json; charset=UTF-8");
    // No se muestra el detalle del error al visitante (podría revelar datos del servidor)
    error_log("Error de conexión: " . $conn->connect_error);
    die(json_encode(["success" => false, "error" => "No se pudo conectar a la base de datos"]));
}

// Zona horaria Colombia (UTC-5) — ajusta si estás en otra zona
$conn->query("SET time_zone = '-05:00'");
$conn->set_charset("utf8mb4");
