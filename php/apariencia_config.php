<?php
// Parte visual que el super admin puede cambiar desde apariencia.html.
// "defecto" es el valor original del sitio; se usa cuando el campo se deja vacío.
// Tipos: texto, textarea, telefono, url, youtube, imagen, favicon.

$portada = fn (string $categoria, string $archivo) => [
    'etiqueta' => $categoria, 'tipo' => 'imagen', 'defecto' => "imagenes/$archivo",
];

return [
    'general' => [
        'titulo' => '🏷️ Logo y datos generales',
        'campos' => [
            'logo' => ['etiqueta' => 'Logo', 'tipo' => 'imagen', 'defecto' => 'imagenes/Portada el chamo garfield.jpeg'],
            'favicon' => ['etiqueta' => 'Favicon (ícono de la pestaña)', 'tipo' => 'favicon', 'defecto' => null,
                'ayuda' => 'PNG o ICO cuadrado (ideal 64×64). Si no hay, se usa el logo.'],
            'logo_texto' => ['etiqueta' => 'Nombre (primera parte)', 'tipo' => 'texto', 'defecto' => 'El chamo'],
            'logo_texto_destacado' => ['etiqueta' => 'Nombre (parte resaltada)', 'tipo' => 'texto', 'defecto' => 'garfield'],
            'whatsapp' => ['etiqueta' => 'WhatsApp para pedidos', 'tipo' => 'telefono', 'defecto' => '573228857684',
                'ayuda' => 'Con indicativo de país y sin espacios, ej: 573001234567'],
        ],
    ],
    'banner' => [
        'titulo' => '🖼️ Banner de inicio',
        'campos' => [
            'banner_imagen' => ['etiqueta' => 'Imagen de fondo', 'tipo' => 'imagen', 'defecto' => 'imagenes/fondogris.jpg'],
            'banner_mascota' => ['etiqueta' => 'Imagen central (mascota)', 'tipo' => 'imagen', 'defecto' => 'imagenes/Portada el chamo garfield.jpeg'],
            'banner_titulo' => ['etiqueta' => 'Título', 'tipo' => 'texto', 'defecto' => '¿Qué te provoca hoy?'],
            'banner_eslogan' => ['etiqueta' => 'Eslogan', 'tipo' => 'texto', 'defecto' => 'Pruébalo,'],
            'banner_eslogan_destacado' => ['etiqueta' => 'Eslogan (parte resaltada)', 'tipo' => 'texto', 'defecto' => 'no dejes que te lo cuenten'],
            'banner_subtitulo' => ['etiqueta' => 'Subtítulo', 'tipo' => 'texto', 'defecto' => 'Comida callejera con sabor a hogar — El chamo garfield'],
            'topbar_horario' => ['etiqueta' => 'Barra superior: horario', 'tipo' => 'texto', 'defecto' => '1:00 PM - 11:00 PM'],
            'topbar_ubicacion' => ['etiqueta' => 'Barra superior: ubicación', 'tipo' => 'texto', 'defecto' => 'Portal 20 de Julio'],
        ],
    ],
    'menu' => [
        'titulo' => '🍔 Imágenes de las categorías del menú',
        'campos' => [
            'portada_hamburguesas' => $portada('Hamburguesas', 'hamburguesa1.jpeg'),
            'portada_perros' => $portada('Perros', 'perro1.jpeg'),
            'portada_salchipapas' => $portada('Salchipapas', 'salchipapas1.jpeg'),
            'portada_arepas' => $portada('Arepas', 'arepa1.jpg'),
            'portada_clubhouse' => $portada('Clubhouse', 'clubhouse1.jpg'),
            'portada_shawarma' => $portada('Shawarma', 'shawarma1.jpeg'),
            'portada_bebidas' => $portada('Bebidas', 'fondogris.jpg'),
        ],
    ],
    'marca' => [
        'titulo' => '⭐ Página "Nuestra Marca"',
        'campos' => [
            'marca_titulo' => ['etiqueta' => 'Título', 'tipo' => 'texto', 'defecto' => 'Nuestra Marca'],
            'marca_texto' => ['etiqueta' => 'Texto', 'tipo' => 'textarea', 'ayuda' => 'Deja una línea en blanco entre párrafos.',
                'defecto' => "En El chamo garfield creemos que la comida rápida puede tener el mismo amor y calidad que un plato casero. Nacimos como un pequeño puesto de hamburguesas, y hoy somos una marca reconocida por combinar ingredientes frescos, recetas auténticas y un ambiente familiar.\n\nNuestro objetivo es que cada bocado te transporte a esos sabores de la calle que tanto disfrutas, pero con un toque único que nos caracteriza. Apostamos por la innovación en el menú, pero siempre manteniendo la esencia que nos hizo crecer.\n\nGracias a todos nuestros clientes y amigos por hacer parte de esta familia. Seguimos trabajando para que cada visita a El chamo garfield sea una experiencia llena de sabor y cariño."],
            'marca_imagen' => ['etiqueta' => 'Imagen', 'tipo' => 'imagen', 'defecto' => 'imagenes/Portada el chamo garfield.jpeg'],
            'marca_subtitulo' => ['etiqueta' => 'Subtítulo del video', 'tipo' => 'texto', 'defecto' => 'Nosotros somos'],
            'marca_video' => ['etiqueta' => 'Video de YouTube', 'tipo' => 'youtube', 'defecto' => 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
                'ayuda' => 'Pega el enlace normal del video de YouTube.'],
        ],
    ],
    'footer' => [
        'titulo' => '📞 Contacto y footer',
        'campos' => [
            'contacto_telefonos' => ['etiqueta' => 'Teléfonos de domicilios', 'tipo' => 'texto', 'defecto' => '317 341 2847 / 318 468 2076'],
            'contacto_direccion' => ['etiqueta' => 'Dirección', 'tipo' => 'texto', 'defecto' => 'Portal 20 de Julio'],
            'contacto_email' => ['etiqueta' => 'Correo', 'tipo' => 'texto', 'defecto' => 'elchamogarfield@example.com'],
            'horario_semana' => ['etiqueta' => 'Horario entre semana', 'tipo' => 'texto', 'defecto' => 'Lun - Jue: 1:00 PM - 11:00 PM'],
            'horario_finde' => ['etiqueta' => 'Horario fin de semana', 'tipo' => 'texto', 'defecto' => 'Vie - Dom: 1:00 PM - 12:00 AM'],
            'metodos_pago' => ['etiqueta' => 'Métodos de pago', 'tipo' => 'texto', 'defecto' => 'Efectivo • Nequi • Daviplata'],
            'instagram_url' => ['etiqueta' => 'Enlace de Instagram', 'tipo' => 'url', 'defecto' => null],
            'footer_texto' => ['etiqueta' => 'Texto del footer', 'tipo' => 'texto', 'defecto' => 'Todos los derechos reservados'],
        ],
    ],
];
