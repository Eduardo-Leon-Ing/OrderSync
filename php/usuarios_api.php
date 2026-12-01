<?php
require_once __DIR__ . '/nucleo.php';

$action = $_GET['action'] ?? '';
$TIPOS  = ['usuario', 'empleado', 'admin']; // "superadmin" solo desde phpMyAdmin (ver README)

/** Reglas compartidas por el registro público y la creación desde el panel. */
function errorCredenciales(string $usuario, string $password, string $confirmar): ?string
{
    if (mb_strlen($usuario) < 3 || mb_strlen($usuario) > 50 || !preg_match('/^[A-Za-z0-9_.-]+$/', $usuario)) {
        return "El usuario debe tener entre 3 y 50 caracteres (letras, números, punto, guion o guion bajo)";
    }
    if ($password !== $confirmar) return "Las contraseñas no coinciden";
    if (mb_strlen($password) < 6) return "La contraseña debe tener al menos 6 caracteres";
    return null;
}

/** Solo un super admin puede modificar la cuenta de otro super admin. */
function protegerSuperAdmin(mysqli $conn, array $yo, int $idObjetivo): array
{
    $objetivo = fila($conn, "SELECT id, tipo FROM usuarios WHERE id = ?", "i", [$idObjetivo]);
    if (!$objetivo) responderFallo("Usuario no encontrado", 404);
    if (esSuperAdmin($objetivo) && !esSuperAdmin($yo)) {
        responderFallo("No puedes modificar la cuenta del super administrador", 403);
    }
    return $objetivo;
}

switch ($action) {

    // ==========================
    // SESIÓN ACTUAL (la usa js/app.js en todas las páginas)
    // ==========================
    case 'sesion':
        $u = usuarioSesion($conn);
        responderExito(["sesion" => $u ? datosSesion($u) : null]);

    // ==========================
    // REGISTRO
    // ==========================
    case 'registro':
        $in = entrada();
        $usuario   = trim($in['usuario']   ?? '');
        $password  = trim($in['password']  ?? '');
        $confirmar = trim($in['confirmar'] ?? '');
        $tipo      = trim($in['tipo']      ?? 'usuario');
        $codigo    = trim($in['codigo']    ?? '');

        if ($usuario === '' || $password === '') responderFallo("Usuario y contraseña son obligatorios");
        if ($e = errorCredenciales($usuario, $password, $confirmar)) responderFallo($e);
        if (!in_array($tipo, $TIPOS, true)) responderFallo("Tipo de cuenta inválido");
        if ($tipo === 'admin' && !codigoValido($codigo, 'codigo_admin')) responderFallo("Código de administrador incorrecto");
        if ($tipo === 'empleado' && !codigoValido($codigo, 'codigo_empleado')) responderFallo("Código de empleado incorrecto");
        if (fila($conn, "SELECT id FROM usuarios WHERE usuario = ?", "s", [$usuario])) responderFallo("Este usuario ya existe");

        ejecutar($conn, "INSERT INTO usuarios (usuario, password, tipo) VALUES (?, ?, ?)", "sss",
            [$usuario, password_hash($password, PASSWORD_BCRYPT), $tipo]);
        responderExito(["mensaje" => "Registro exitoso"]);

    // ==========================
    // LOGIN (crea la sesión en el servidor)
    // ==========================
    case 'login':
        $in = entrada();
        $usuario  = trim($in['usuario']  ?? '');
        $password = trim($in['password'] ?? '');
        $tipo     = trim($in['tipo']     ?? 'usuario');
        $codigo   = trim($in['codigo']   ?? '');

        if ($usuario === '' || $password === '') responderFallo("Completa todos los campos");
        if ($tipo === 'admin' && !codigoValido($codigo, 'codigo_admin')) responderFallo("Código de administrador incorrecto");

        $cuenta = fila($conn, "SELECT id, password, tipo FROM usuarios WHERE usuario = ?", "s", [$usuario]);
        if (!$cuenta || !passwordValida($conn, (int) $cuenta['id'], $cuenta['password'], $password)) {
            responderFallo("Usuario o contraseña incorrectos", 401);
        }
        // El super admin entra por la opción "Admin"
        $tipoCuenta = $cuenta['tipo'] === 'superadmin' ? 'admin' : $cuenta['tipo'];
        if ($tipoCuenta !== $tipo) responderFallo("Tipo de cuenta incorrecto. Tu cuenta es de tipo: " . $tipoCuenta);

        session_regenerate_id(true);
        $_SESSION['usuario_id'] = (int) $cuenta['id'];
        $u = fila($conn, "SELECT id, usuario, tipo, nombre, telefono, direccion FROM usuarios WHERE id = ?", "i", [(int) $cuenta['id']]);
        responderExito(datosSesion($u));

    case 'logout':
        $_SESSION = [];
        session_destroy();
        responderExito(["mensaje" => "Sesión cerrada"]);

    // ==========================
    // PERFIL PROPIO (siempre el de la sesión, no el que mande el navegador)
    // ==========================
    case 'perfil':
        $u = requiereSesion($conn);
        responderExito(["perfil" => $u]);

    case 'subir_foto':
        $u = requiereSesion($conn);
        if (empty($_FILES['foto']) || $_FILES['foto']['error'] !== UPLOAD_ERR_OK) responderFallo("No se recibió ninguna foto válida");
        $archivo = $_FILES['foto'];
        if ($archivo['size'] > 3 * 1024 * 1024) responderFallo("La foto no puede pesar más de 3 MB");

        $info = @getimagesize($archivo['tmp_name']);
        $EXT = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp', 'image/gif' => 'gif'];
        if (!$info || !isset($EXT[$info['mime']])) responderFallo("Formato no permitido. Usa JPG, PNG, WEBP o GIF");

        $carpeta = __DIR__ . "/../imagenes/perfiles";
        if (!is_dir($carpeta)) mkdir($carpeta, 0755, true);
        $nombre = preg_replace('/[^a-zA-Z0-9_-]/', '_', $u['usuario']) . '_' . time() . '.' . $EXT[$info['mime']];
        if (!move_uploaded_file($archivo['tmp_name'], "$carpeta/$nombre")) responderFallo("No se pudo guardar la foto en el servidor", 500);

        if (!empty($u['foto_perfil']) && str_starts_with($u['foto_perfil'], 'imagenes/perfiles/')) {
            @unlink(__DIR__ . "/../" . $u['foto_perfil']);
        }
        $ruta = "imagenes/perfiles/$nombre";
        ejecutar($conn, "UPDATE usuarios SET foto_perfil = ? WHERE id = ?", "si", [$ruta, (int) $u['id']]);
        responderExito(["mensaje" => "Foto actualizada", "foto_perfil" => $ruta]);

    case 'actualizar':
        $u = requiereSesion($conn);
        $in = entrada();
        $correo = trim($in['correo'] ?? '');
        if ($correo !== '' && !filter_var($correo, FILTER_VALIDATE_EMAIL)) responderFallo("El correo no es válido");
        ejecutar($conn, "UPDATE usuarios SET nombre = ?, correo = ?, telefono = ?, direccion = ? WHERE id = ?", "ssssi", [
            mb_substr(trim($in['nombre'] ?? ''), 0, 150), $correo,
            mb_substr(trim($in['telefono'] ?? ''), 0, 30), mb_substr(trim($in['direccion'] ?? ''), 0, 255), (int) $u['id'],
        ]);
        responderExito(["mensaje" => "Perfil actualizado correctamente"]);

    case 'cambiar_password':
        $u = requiereSesion($conn);
        $in = entrada();
        $actual    = trim($in['actual'] ?? '');
        $nueva     = trim($in['nueva'] ?? '');
        $confirmar = trim($in['confirmar'] ?? '');
        if ($nueva !== $confirmar) responderFallo("Las contraseñas nuevas no coinciden");
        if (mb_strlen($nueva) < 6) responderFallo("La nueva contraseña debe tener al menos 6 caracteres");

        $guardado = fila($conn, "SELECT password FROM usuarios WHERE id = ?", "i", [(int) $u['id']])['password'];
        if (!passwordValida($conn, (int) $u['id'], $guardado, $actual)) responderFallo("La contraseña actual es incorrecta");

        ejecutar($conn, "UPDATE usuarios SET password = ? WHERE id = ?", "si", [password_hash($nueva, PASSWORD_BCRYPT), (int) $u['id']]);
        responderExito(["mensaje" => "Contraseña actualizada correctamente"]);

    // Compras del usuario con sesión (por su id o por su usuario/nombre en ventas viejas)
    case 'historial_compras':
        $u = requiereSesion($conn);
        $compras = filas($conn,
            "SELECT id, producto, cantidad, precio_unitario, total, tipo_venta, metodo_pago, observaciones,
                    DATE_FORMAT(fecha,'%d/%m/%Y %H:%i') AS fecha_formato,
                    DATE_FORMAT(fecha,'%Y-%m-%d') AS fecha_orden
             FROM ventas
             WHERE id_usuario = ? OR LOWER(cliente) = LOWER(?) OR (? <> '' AND LOWER(cliente) = LOWER(?))
             ORDER BY fecha DESC",
            "isss", [(int) $u['id'], $u['usuario'], (string) $u['nombre'], (string) $u['nombre']]);
        responderExito([
            "compras"       => $compras,
            "total_pedidos" => count($compras),
            "total_gastado" => array_sum(array_map('floatval', array_column($compras, 'total'))),
        ]);

    // ==========================
    // PANEL (personal / admin)
    // ==========================
    case 'listar': // datalist de clientes en ventas
        requiereRol($conn, 'admin', 'empleado');
        responderExito(["usuarios" => filas($conn,
            "SELECT id, usuario, COALESCE(nombre, usuario) AS nombre_display, tipo FROM usuarios ORDER BY usuario ASC")]);

    case 'listar_admin':
        requiereRol($conn, 'admin');
        $rows = filas($conn,
            "SELECT id, usuario, tipo, COALESCE(nombre,'') AS nombre, COALESCE(correo,'') AS correo,
                    COALESCE(telefono,'') AS telefono, COALESCE(direccion,'') AS direccion, foto_perfil, fecha_registro
             FROM usuarios ORDER BY fecha_registro DESC");
        $stats = ["total" => count($rows), "admin" => 0, "empleado" => 0, "usuario" => 0];
        foreach ($rows as $r) {
            $stats[$r['tipo'] === 'superadmin' ? 'admin' : $r['tipo']]++; // el super admin cuenta como admin
        }
        responderExito(["usuarios" => $rows, "stats" => $stats]);

    // El admin crea cuentas de cualquier tipo sin necesitar los códigos de acceso
    case 'crear':
        requiereRol($conn, 'admin');
        $in = entrada();
        $usuario = trim($in['usuario'] ?? '');
        $password = trim($in['password'] ?? '');
        $tipo = trim($in['tipo'] ?? 'usuario');
        if ($e = errorCredenciales($usuario, $password, trim($in['confirmar'] ?? ''))) responderFallo($e);
        if (!in_array($tipo, $TIPOS, true)) responderFallo("Tipo inválido");
        if (fila($conn, "SELECT id FROM usuarios WHERE usuario = ?", "s", [$usuario])) responderFallo("Este usuario ya existe");
        ejecutar($conn, "INSERT INTO usuarios (usuario, password, tipo) VALUES (?, ?, ?)", "sss",
            [$usuario, password_hash($password, PASSWORD_BCRYPT), $tipo]);
        responderExito(["mensaje" => "Usuario creado correctamente"]);

    case 'cambiar_tipo':
        $yo = requiereRol($conn, 'admin');
        $in = entrada();
        $id = (int) ($in['id'] ?? 0);
        $tipo = trim($in['tipo'] ?? '');
        if (!in_array($tipo, $TIPOS, true)) responderFallo("Tipo inválido");
        if ($id === (int) $yo['id']) responderFallo("No puedes cambiar tu propio tipo de cuenta");
        protegerSuperAdmin($conn, $yo, $id);
        ejecutar($conn, "UPDATE usuarios SET tipo = ? WHERE id = ?", "si", [$tipo, $id]);
        responderExito(["mensaje" => "Tipo actualizado correctamente"]);

    case 'editar_usuario':
        $yo = requiereRol($conn, 'admin');
        $in = entrada();
        $id = (int) ($in['id'] ?? 0);
        if (!$id) responderFallo("ID de usuario inválido");
        protegerSuperAdmin($conn, $yo, $id);
        ejecutar($conn, "UPDATE usuarios SET nombre = ?, correo = ?, telefono = ?, direccion = ? WHERE id = ?", "ssssi", [
            trim($in['nombre'] ?? ''), trim($in['correo'] ?? ''), trim($in['telefono'] ?? ''), trim($in['direccion'] ?? ''), $id,
        ]);
        responderExito(["mensaje" => "Usuario actualizado correctamente"]);

    case 'resetear_password':
        $yo = requiereRol($conn, 'admin');
        $in = entrada();
        $id = (int) ($in['id'] ?? 0);
        $nueva = trim($in['nueva_password'] ?? '');
        if (mb_strlen($nueva) < 6) responderFallo("La contraseña debe tener al menos 6 caracteres");
        protegerSuperAdmin($conn, $yo, $id);
        ejecutar($conn, "UPDATE usuarios SET password = ? WHERE id = ?", "si", [password_hash($nueva, PASSWORD_BCRYPT), $id]);
        responderExito(["mensaje" => "Contraseña reseteada correctamente"]);

    case 'eliminar':
        $yo = requiereRol($conn, 'admin');
        $id = (int) (entrada()['id'] ?? 0);
        if ($id === (int) $yo['id']) responderFallo("No puedes eliminar tu propia cuenta");
        protegerSuperAdmin($conn, $yo, $id);
        ejecutar($conn, "DELETE FROM usuarios WHERE id = ?", "i", [$id]);
        responderExito(["mensaje" => "Usuario eliminado correctamente"]);

    default:
        responderFallo("Acción no válida", 404);
}
