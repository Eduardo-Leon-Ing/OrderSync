<?php
// =====================================================================
// Núcleo compartido por todas las APIs: sesión, permisos, respuestas JSON,
// contraseñas, fechas y descuento de inventario.
// Uso al inicio de cada *_api.php:   require_once __DIR__ . '/nucleo.php';
// =====================================================================

require_once __DIR__ . '/conexion.php';

header("Content-Type: application/json; charset=UTF-8");
error_reporting(E_ALL);
ini_set('display_errors', 0);

// Cualquier error inesperado responde JSON (el frontend siempre espera { success, error })
set_exception_handler(function ($e) {
    error_log($e);
    http_response_code(500);
    echo json_encode(["success" => false, "error" => "Error del servidor"]);
    exit;
});

// ---------- Sesión (cookie segura; antes el sitio confiaba en localStorage) ----------
session_set_cookie_params([
    'lifetime' => 0,
    'path'     => '/',
    'secure'   => $CONFIG['https'],
    'httponly' => true,
    'samesite' => 'Lax',
]);
session_name('chamo_sesion');
session_start();

// Protección CSRF: las peticiones que modifican datos deben venir del propio sitio
// (app.js agrega este encabezado; un formulario de otro sitio no puede hacerlo).
if ($_SERVER['REQUEST_METHOD'] !== 'GET' && ($_SERVER['HTTP_X_REQUESTED_WITH'] ?? '') !== 'XMLHttpRequest') {
    responderFallo("Petición no permitida. Recarga la página.", 403);
}

// ---------- Respuestas ----------
function responder(array $datos, int $status = 200): void
{
    http_response_code($status);
    echo json_encode($datos, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function responderExito(array $datos = []): void
{
    responder(["success" => true] + $datos);
}

function responderFallo(string $mensaje, int $status = 422, array $extra = []): void
{
    responder(["success" => false, "error" => $mensaje] + $extra, $status);
}

/** Cuerpo JSON de la petición (o [] si no hay). */
function entrada(): array
{
    static $datos = null;
    if ($datos === null) {
        $datos = json_decode(file_get_contents("php://input"), true) ?: [];
    }
    return $datos;
}

// ---------- Consultas ----------
/** Ejecuta un SELECT preparado y devuelve las filas (sin depender de mysqlnd). */
function filas(mysqli $conn, string $sql, string $tipos = '', array $params = []): array
{
    $stmt = $conn->prepare($sql);
    if ($tipos !== '') {
        $stmt->bind_param($tipos, ...$params);
    }
    $stmt->execute();
    $meta = $stmt->result_metadata();
    if (!$meta) {
        return [];
    }
    $campos = [];
    $fila = [];
    while ($f = $meta->fetch_field()) {
        $campos[] = $f->name;
        $fila[$f->name] = null;
    }
    $refs = [];
    foreach ($campos as $c) {
        $refs[] = &$fila[$c];
    }
    $stmt->bind_result(...$refs);
    $salida = [];
    while ($stmt->fetch()) {
        $copia = [];
        foreach ($campos as $c) {
            $copia[$c] = $fila[$c];
        }
        $salida[] = $copia;
    }
    $stmt->close();
    return $salida;
}

function fila(mysqli $conn, string $sql, string $tipos = '', array $params = []): ?array
{
    return filas($conn, $sql, $tipos, $params)[0] ?? null;
}

/** Ejecuta INSERT/UPDATE/DELETE preparado; devuelve filas afectadas. */
function ejecutar(mysqli $conn, string $sql, string $tipos = '', array $params = []): int
{
    $stmt = $conn->prepare($sql);
    if ($tipos !== '') {
        $stmt->bind_param($tipos, ...$params);
    }
    $stmt->execute();
    $n = $stmt->affected_rows;
    $stmt->close();
    return $n;
}

// ---------- Usuario con sesión y permisos ----------
function usuarioSesion(mysqli $conn): ?array
{
    static $usuario = false;
    if ($usuario === false) {
        $usuario = empty($_SESSION['usuario_id']) ? null : fila(
            $conn,
            "SELECT id, usuario, tipo, nombre, correo, telefono, direccion, foto_perfil, fecha_registro FROM usuarios WHERE id = ?",
            "i", [(int) $_SESSION['usuario_id']]
        );
    }
    return $usuario;
}

function esSuperAdmin(?array $u): bool { return ($u['tipo'] ?? '') === 'superadmin'; }
function esAdmin(?array $u): bool      { return in_array($u['tipo'] ?? '', ['admin', 'superadmin'], true); }
function esPersonal(?array $u): bool   { return in_array($u['tipo'] ?? '', ['admin', 'empleado', 'superadmin'], true); }

function requiereSesion(mysqli $conn): array
{
    $u = usuarioSesion($conn);
    if (!$u) {
        responderFallo("Debes iniciar sesión", 401);
    }
    return $u;
}

/** El super admin pasa por todas las restricciones de rol. */
function requiereRol(mysqli $conn, string ...$roles): array
{
    $u = requiereSesion($conn);
    if (!esSuperAdmin($u) && !in_array($u['tipo'], $roles, true)) {
        responderFallo("Acceso denegado: no tienes permisos", 403);
    }
    return $u;
}

/** Lo que el navegador necesita saber de la sesión (los scripts viejos comparan tipo con 'admin'). */
function datosSesion(array $u): array
{
    return [
        "id"         => (int) $u['id'],
        "usuario"    => $u['usuario'],
        "tipo"       => esSuperAdmin($u) ? 'admin' : $u['tipo'],
        "superadmin" => esSuperAdmin($u),
        "nombre"     => $u['nombre'],
        "telefono"   => $u['telefono'],
        "direccion"  => $u['direccion'],
    ];
}

// ---------- Contraseñas ----------
/**
 * Acepta bcrypt y el SHA-256 sin sal del sistema anterior.
 * Si la contraseña es correcta con el hash viejo, se vuelve a guardar con bcrypt.
 */
function passwordValida(mysqli $conn, int $idUsuario, string $guardado, string $password): bool
{
    if (preg_match('/^[a-f0-9]{64}$/i', $guardado)) {
        if (!hash_equals(strtolower($guardado), hash('sha256', $password))) {
            return false;
        }
        ejecutar($conn, "UPDATE usuarios SET password = ? WHERE id = ?", "si", [password_hash($password, PASSWORD_BCRYPT), $idUsuario]);
        return true;
    }
    return password_verify($password, $guardado);
}

function codigoValido(string $codigo, string $clave): bool
{
    global $CONFIG;
    $esperado = (string) ($CONFIG[$clave] ?? '');
    return $esperado !== '' && hash_equals($esperado, $codigo);
}

// ---------- Fechas (todos los calendarios: 2026-01-01 a 2070-12-31) ----------
/** Devuelve null si la fecha es válida o vacía; si no, el mensaje de error. */
function errorFecha(?string $valor, string $nombre): ?string
{
    global $CONFIG;
    $valor = trim((string) $valor);
    if ($valor === '') {
        return null;
    }
    $d = DateTime::createFromFormat('!Y-m-d', $valor);
    if (!$d || $d->format('Y-m-d') !== $valor) {
        return "📅 La $nombre no es una fecha válida";
    }
    if ($valor < $CONFIG['fecha_min'] || $valor > $CONFIG['fecha_max']) {
        $f = fn ($x) => date('d/m/Y', strtotime($x));
        return "📅 La $nombre debe estar entre " . $f($CONFIG['fecha_min']) . " y " . $f($CONFIG['fecha_max']);
    }
    return null;
}

// ---------- Unidades de medida (receta ↔ inventario) ----------
// Debe mantenerse sincronizado con FACTORES_* en js/recetas.js
const UNIDADES_MASA    = ['g' => 1.0, 'kg' => 1000.0, 'medio_kg' => 500.0, 'libra' => 500.0];
const UNIDADES_VOLUMEN = ['ml' => 1.0, 'l' => 1000.0, 'medio_l' => 500.0];
const UNIDADES_PIEZA   = ['unidad', 'unidades', 'unidad(es)', 'paquete', 'lata'];

function normUnidad($u) { return strtolower(trim((string) $u)); }

/** Convierte una cantidad de una unidad a otra; null si no son comparables (masa vs volumen...). */
function convertirUnidad($cantidad, $desde, $hacia)
{
    $d = normUnidad($desde);
    $h = normUnidad($hacia);
    if ($d === '' || $h === '' || $d === $h) return (float) $cantidad;
    if (isset(UNIDADES_MASA[$d], UNIDADES_MASA[$h])) return $cantidad * UNIDADES_MASA[$d] / UNIDADES_MASA[$h];
    if (isset(UNIDADES_VOLUMEN[$d], UNIDADES_VOLUMEN[$h])) return $cantidad * UNIDADES_VOLUMEN[$d] / UNIDADES_VOLUMEN[$h];
    if (in_array($d, UNIDADES_PIEZA, true) && in_array($h, UNIDADES_PIEZA, true)) return (float) $cantidad;
    return null;
}

/** Como convertirUnidad(), pero si no son comparables devuelve la cantidad tal cual. */
function cantidadAUnidad($cantidad, $desde, $hacia)
{
    $c = convertirUnidad($cantidad, $desde, $hacia);
    return $c === null ? (float) $cantidad : $c;
}

// ---------- Stock ----------
/**
 * Descuenta inventario al vender (ventas del panel y pedidos a domicilio entregados).
 * - Bebida envasada: descuenta unidades de su fila de inventario.
 * - Producto preparado: descuenta los ingredientes de su receta, convirtiendo unidades.
 */
function stockDescontar(mysqli $conn, string $producto, float $cantidad): void
{
    $envasado = fila($conn, "SELECT inventario_id FROM productos_info WHERE nombre_producto = ? AND tipo = 'envasado'", "s", [$producto]);
    if ($envasado) {
        if ($envasado['inventario_id']) {
            ejecutar($conn, "UPDATE inventario SET cantidad = GREATEST(0, cantidad - ?) WHERE id = ?", "di", [$cantidad, (int) $envasado['inventario_id']]);
        }
        return;
    }

    $lineas = filas($conn,
        "SELECT r.ingrediente_id, r.cantidad_receta, r.unidad_medida, i.Unidad AS inv_unidad
         FROM recetas r JOIN inventario i ON i.id = r.ingrediente_id
         WHERE r.nombre_producto = ?", "s", [$producto]);

    foreach ($lineas as $l) {
        $porUnidad = cantidadAUnidad((float) $l['cantidad_receta'], $l['unidad_medida'], $l['inv_unidad']);
        ejecutar($conn, "UPDATE inventario SET cantidad = GREATEST(0, cantidad - ?) WHERE id = ?", "di",
            [$porUnidad * $cantidad, (int) $l['ingrediente_id']]);
    }
}

/** Unidades disponibles de una bebida envasada, o null si el producto no es envasado. */
function stockUnidadesEnvasado(mysqli $conn, string $producto): ?int
{
    $f = fila($conn,
        "SELECT FLOOR(COALESCE(i.cantidad, 0)) AS stock
         FROM productos_info p LEFT JOIN inventario i ON i.id = p.inventario_id
         WHERE p.nombre_producto = ? AND p.tipo = 'envasado'", "s", [$producto]);
    return $f ? (int) $f['stock'] : null;
}

/** Garantiza que el producto exista en productos_info (ventas y pedidos tienen FK hacia ahí). */
function asegurarProducto(mysqli $conn, string $producto, float $precio): void
{
    ejecutar($conn, "INSERT IGNORE INTO productos_info (nombre_producto, precio) VALUES (?, ?)", "sd", [$producto, $precio]);
}

function nulo($v)
{
    $v = is_string($v) ? trim($v) : $v;
    return ($v === '' || $v === null) ? null : $v;
}
