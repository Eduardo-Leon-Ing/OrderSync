<?php
// Apariencia del sitio (logo, favicon, banner, marca, footer).
//  GET                    → valores actuales (público: lo usa js/app.js en todas las páginas)
//  GET ?action=definicion → campos + valores para el formulario (solo super admin)
//  POST (multipart)       → guardar cambios (solo super admin)
require_once __DIR__ . '/nucleo.php';

const CARPETA_SITIO = 'imagenes/sitio';

$SECCIONES = require __DIR__ . '/apariencia_config.php';
$CAMPOS = [];
foreach ($SECCIONES as $s) $CAMPOS += $s['campos'];

function idYoutube(string $url): ?string
{
    $patron = '~^https?://(?:www\.|m\.)?(?:youtube\.com/(?:watch\?(?:.*&)?v=|embed/|shorts/)|youtu\.be/)([A-Za-z0-9_-]{11})~';
    return preg_match($patron, trim($url), $m) ? $m[1] : null;
}

/** Valores originales + lo que el super admin cambió. */
function valoresSitio(mysqli $conn, array $campos): array
{
    $valores = array_map(fn ($c) => $c['defecto'], $campos);
    foreach (filas($conn, "SELECT clave, valor FROM configuracion_sitio") as $f) {
        if (array_key_exists($f['clave'], $valores) && $f['valor'] !== null && $f['valor'] !== '') {
            $valores[$f['clave']] = $f['valor'];
        }
    }
    return $valores;
}

function guardarValor(mysqli $conn, string $clave, ?string $valor): void
{
    if ($valor === null || $valor === '') {
        ejecutar($conn, "DELETE FROM configuracion_sitio WHERE clave = ?", "s", [$clave]);
    } else {
        ejecutar($conn, "INSERT INTO configuracion_sitio (clave, valor) VALUES (?, ?) ON DUPLICATE KEY UPDATE valor = VALUES(valor)", "ss", [$clave, $valor]);
    }
}

/** Borra la imagen subida anteriormente (nunca las imágenes originales del sitio). */
function borrarImagenSubida(?string $ruta): void
{
    if ($ruta && str_starts_with($ruta, CARPETA_SITIO . '/')) @unlink(__DIR__ . '/../' . $ruta);
}

$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET') {
    $valores = valoresSitio($conn, $CAMPOS);
    $valores['marca_video_embed'] = ($id = idYoutube((string) $valores['marca_video'])) ? "https://www.youtube.com/embed/$id" : null;

    if (($_GET['action'] ?? '') === 'definicion') {
        requiereRol($conn, 'superadmin');
        $personalizados = array_keys(array_filter($CAMPOS, fn ($c, $k) => $valores[$k] !== $c['defecto'], ARRAY_FILTER_USE_BOTH));
        responderExito(["secciones" => $SECCIONES, "valores" => $valores, "personalizados" => $personalizados]);
    }
    responderExito(["valores" => $valores]);
}

if ($method === 'POST') {
    requiereRol($conn, 'superadmin');
    $actuales = valoresSitio($conn, $CAMPOS);
    $errores = [];
    $cambios = [];
    $subidas = [];

    foreach ($CAMPOS as $clave => $c) {
        if (in_array($c['tipo'], ['imagen', 'favicon'], true)) {
            $archivo = $_FILES[$clave] ?? null;
            if ($archivo && $archivo['error'] !== UPLOAD_ERR_NO_FILE) {
                $esFavicon = $c['tipo'] === 'favicon';
                $max = $esFavicon ? 512 * 1024 : 4 * 1024 * 1024;
                $ext = strtolower(pathinfo($archivo['name'], PATHINFO_EXTENSION));
                $mime = $archivo['error'] === UPLOAD_ERR_OK ? (new finfo(FILEINFO_MIME_TYPE))->file($archivo['tmp_name']) : '';
                $permitidos = $esFavicon
                    ? ['image/png' => 'png', 'image/x-icon' => 'ico', 'image/vnd.microsoft.icon' => 'ico']
                    : ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp', 'image/gif' => 'gif'];
                if ($archivo['error'] !== UPLOAD_ERR_OK) {
                    $errores[$clave] = 'No se pudo subir el archivo.';
                } elseif ($archivo['size'] > $max) {
                    $errores[$clave] = 'Es demasiado grande (máximo ' . ($esFavicon ? '512 KB' : '4 MB') . ').';
                } elseif (!isset($permitidos[$mime])) {
                    $errores[$clave] = $esFavicon ? 'Formato no permitido (PNG o ICO).' : 'Formato no permitido (JPG, PNG, WEBP o GIF).';
                } else {
                    $subidas[$clave] = [$archivo['tmp_name'], $permitidos[$mime]];
                }
            } elseif (!empty($_POST["restaurar_$clave"])) {
                $cambios[$clave] = null;
            }
            continue;
        }

        $valor = trim((string) ($_POST[$clave] ?? ''));
        $max = $c['tipo'] === 'textarea' ? 5000 : 255;
        if ($valor !== '') {
            if (mb_strlen($valor) > $max) $errores[$clave] = "Es demasiado largo (máximo $max caracteres).";
            elseif ($c['tipo'] === 'telefono' && !preg_match('/^[0-9]{7,15}$/', $valor)) $errores[$clave] = 'Solo números, con indicativo de país (7 a 15 dígitos).';
            elseif (in_array($c['tipo'], ['url', 'youtube'], true) && !preg_match('~^https://~', $valor)) $errores[$clave] = 'Debe ser un enlace que empiece por https://';
            elseif ($c['tipo'] === 'youtube' && !idYoutube($valor)) $errores[$clave] = 'No es un enlace de video de YouTube válido.';
        }
        // Texto vacío o igual al original = volver al valor original
        $cambios[$clave] = ($valor === '' || $valor === $c['defecto']) ? null : $valor;
    }

    if ($errores) responderFallo("Revisa los campos marcados en rojo. No se guardó ningún cambio.", 422, ["errores" => $errores]);

    $carpeta = __DIR__ . '/../' . CARPETA_SITIO;
    if (!is_dir($carpeta)) mkdir($carpeta, 0755, true);
    foreach ($subidas as $clave => [$tmp, $ext]) {
        $nombre = $clave . '_' . time() . '.' . $ext;
        if (!move_uploaded_file($tmp, "$carpeta/$nombre")) responderFallo("No se pudo guardar la imagen en el servidor", 500);
        borrarImagenSubida($actuales[$clave]);
        $cambios[$clave] = CARPETA_SITIO . '/' . $nombre;
    }
    foreach ($cambios as $clave => $valor) {
        if ($valor === null && in_array($CAMPOS[$clave]['tipo'], ['imagen', 'favicon'], true)) borrarImagenSubida($actuales[$clave]);
        guardarValor($conn, $clave, $valor);
    }

    responderExito(["mensaje" => "✅ Cambios guardados. Ya se ven en el sitio."]);
}

responderFallo("Método no permitido", 405);
