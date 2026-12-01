<?php
// =====================================================================
// Configuración del sitio.
// Los valores privados (contraseña de la base, códigos de acceso) NO van aquí:
// copia php/config.local.example.php como php/config.local.php y cámbialos ahí.
// config.local.php no se sube a git.
// =====================================================================

$CONFIG = [
    // Base de datos
    'db_host'     => 'localhost',
    'db_usuario'  => 'root',
    'db_password' => '',
    'db_nombre'   => 'el_chamo_garfield',

    // Códigos para registrarse / iniciar sesión como admin o empleado.
    // Vacíos = nadie puede registrarse con ese tipo (defínelos en config.local.php)
    'codigo_admin'    => '',
    'codigo_empleado' => '',

    // Rango permitido en todos los calendarios (navegador y servidor)
    'fecha_min' => '2026-01-01',
    'fecha_max' => '2070-12-31',

    // Producción: true si el sitio corre con https (cookie de sesión segura)
    'https' => !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
];

if (is_file(__DIR__ . '/config.local.php')) {
    $CONFIG = array_merge($CONFIG, require __DIR__ . '/config.local.php');
}
