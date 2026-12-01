<?php
// Test simple para verificar ingredientes
include "php/conexion.php";

header("Content-Type: application/json; charset=UTF-8");

echo "=== TEST DE INGREDIENTES ===\n\n";

// 1. Verificar conexión
if (!$conn) {
    echo "❌ Error de conexión: " . mysqli_connect_error() . "\n";
    exit;
}
echo "✅ Conexión establecida\n\n";

// 2. Verificar tabla inventario
$result = $conn->query("SHOW TABLES LIKE 'inventario'");
if ($result->num_rows === 0) {
    echo "❌ La tabla 'inventario' no existe\n";
    exit;
}
echo "✅ Tabla 'inventario' existe\n\n";

// 3. Contar registros
$result = $conn->query("SELECT COUNT(*) as total FROM inventario");
$row = $result->fetch_assoc();
echo "📊 Total de registros en inventario: " . $row['total'] . "\n\n";

// 4. Probar la consulta exacta que usa la API
$sql = "SELECT id, Ingrediente AS nombre, Unidad AS unidad, cantidad
        FROM inventario ORDER BY Ingrediente ASC";
$result = $conn->query($sql);

if (!$result) {
    echo "❌ Error en consulta: " . $conn->error . "\n";
    exit;
}

$data = [];
while ($row = $result->fetch_assoc()) {
    $data[] = $row;
}

echo "✅ Consulta exitosa, " . count($data) . " ingredientes encontrados\n\n";
echo "📦 DATOS:\n";
echo json_encode($data, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);
?>
