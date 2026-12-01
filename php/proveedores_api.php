<?php
require_once __DIR__ . '/nucleo.php';

// Ninguna página usa esta API todavía; queda restringida a administradores
requiereRol($conn, 'admin');

$method = $_SERVER['REQUEST_METHOD'];

switch ($method) {

    // ===========================
    // LISTAR
    // ===========================
    case 'GET':
        $sql    = "SELECT * FROM proveedores_deudas ORDER BY id DESC";
        $result = $conn->query($sql);
        if (!$result) {
            echo json_encode(["success"=>false,"error"=>$conn->error]); exit;
        }
        $data = [];
        while ($row = $result->fetch_assoc()) { $data[] = $row; }
        echo json_encode($data);
    break;

    // ===========================
    // CREAR
    // ===========================
    case 'POST':
        $input = json_decode(file_get_contents("php://input"), true);
        if (!$input) {
            echo json_encode(["success"=>false,"error"=>"No se recibieron datos"]); exit;
        }

        $proveedor         = trim($input['proveedor']         ?? '');
        $concepto          = trim($input['concepto']          ?? '');
        $monto             = floatval($input['monto']         ?? 0);
        $fecha_vencimiento = trim($input['fecha_vencimiento'] ?? '');
        $estado            = trim($input['estado']            ?? 'pendiente');
        $categoria         = trim($input['categoria']         ?? 'insumos');
        $telefono          = trim($input['telefono']          ?? '');
        $observaciones     = trim($input['observaciones']     ?? '');

        if (!$proveedor || !$concepto || $monto <= 0) {
            echo json_encode(["success"=>false,"error"=>"Proveedor, concepto y monto son obligatorios"]); exit;
        }

        $stmt = $conn->prepare(
            "INSERT INTO proveedores_deudas
             (proveedor, concepto, monto, fecha_vencimiento, estado, categoria, telefono, observaciones)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
        );
        if (!$stmt) {
            echo json_encode(["success"=>false,"error"=>"Error prepare: ".$conn->error]); exit;
        }

        // s=proveedor s=concepto d=monto s=fecha s=estado s=categoria s=telefono s=observaciones
        $stmt->bind_param("ssdsssss",
            $proveedor, $concepto, $monto,
            $fecha_vencimiento, $estado, $categoria,
            $telefono, $observaciones
        );

        if ($stmt->execute()) {
            echo json_encode(["success"=>true,"id"=>$conn->insert_id,"mensaje"=>"Deuda registrada correctamente"]);
        } else {
            echo json_encode(["success"=>false,"error"=>"Error al insertar: ".$stmt->error]);
        }
    break;

    // ===========================
    // EDITAR
    // ===========================
    case 'PUT':
        $input = json_decode(file_get_contents("php://input"), true);
        if (!$input || !isset($input['id'])) {
            echo json_encode(["success"=>false,"error"=>"Datos inválidos o falta ID"]); exit;
        }

        $id                = intval($input['id']);
        $proveedor         = trim($input['proveedor']         ?? '');
        $concepto          = trim($input['concepto']          ?? '');
        $monto             = floatval($input['monto']         ?? 0);
        $fecha_vencimiento = trim($input['fecha_vencimiento'] ?? '');
        $estado            = trim($input['estado']            ?? 'pendiente');
        $categoria         = trim($input['categoria']         ?? 'insumos');
        $telefono          = trim($input['telefono']          ?? '');
        $observaciones     = trim($input['observaciones']     ?? '');

        $stmt = $conn->prepare(
            "UPDATE proveedores_deudas
             SET proveedor=?, concepto=?, monto=?, fecha_vencimiento=?,
                 estado=?, categoria=?, telefono=?, observaciones=?
             WHERE id=?"
        );
        if (!$stmt) {
            echo json_encode(["success"=>false,"error"=>"Error prepare: ".$conn->error]); exit;
        }

        $stmt->bind_param("ssdsssssi",
            $proveedor, $concepto, $monto,
            $fecha_vencimiento, $estado, $categoria,
            $telefono, $observaciones, $id
        );

        if ($stmt->execute()) {
            echo json_encode(["success"=>true,"mensaje"=>"Deuda actualizada correctamente"]);
        } else {
            echo json_encode(["success"=>false,"error"=>"Error al actualizar: ".$stmt->error]);
        }
    break;

    // ===========================
    // ELIMINAR
    // ===========================
    case 'DELETE':
        $id = intval($_GET['id'] ?? 0);
        if ($id <= 0) {
            echo json_encode(["success"=>false,"error"=>"ID inválido"]); exit;
        }

        $stmt = $conn->prepare("DELETE FROM proveedores_deudas WHERE id=?");
        $stmt->bind_param("i", $id);

        if ($stmt->execute() && $stmt->affected_rows > 0) {
            echo json_encode(["success"=>true,"mensaje"=>"Deuda eliminada"]);
        } else {
            echo json_encode(["success"=>false,"error"=>"No se encontró el registro"]);
        }
    break;

    default:
        echo json_encode(["success"=>false,"error"=>"Método no permitido"]);
}
?>
