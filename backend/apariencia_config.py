"""Definición de campos visuales personalizables (equivalente a php/apariencia_config.php)."""


def _portada(categoria: str, archivo: str) -> dict:
    return {"etiqueta": categoria, "tipo": "imagen", "defecto": f"imagenes/{archivo}"}


SECCIONES: dict[str, dict] = {
    "general": {
        "titulo": "🏷️ Logo y datos generales",
        "campos": {
            "logo": {"etiqueta": "Logo", "tipo": "imagen", "defecto": "imagenes/ordersync-logo.jpg"},
            "favicon": {
                "etiqueta": "Favicon (ícono de la pestaña)",
                "tipo": "favicon",
                "defecto": None,
                "ayuda": "PNG o ICO cuadrado (ideal 64×64). Si no hay, se usa el logo.",
            },
            "logo_texto": {"etiqueta": "Nombre (primera parte)", "tipo": "texto", "defecto": "Order"},
            "logo_texto_destacado": {"etiqueta": "Nombre (parte resaltada)", "tipo": "texto", "defecto": "Sync"},
            "whatsapp": {
                "etiqueta": "WhatsApp para pedidos",
                "tipo": "telefono",
                "defecto": "573000000000",
                "ayuda": "Con indicativo de país y sin espacios, ej: 573001234567",
            },
        },
    },
    "banner": {
        "titulo": "🖼️ Banner de inicio",
        "campos": {
            "banner_imagen": {"etiqueta": "Imagen de fondo", "tipo": "imagen", "defecto": "imagenes/fondogris.jpg"},
            "banner_mascota": {
                "etiqueta": "Imagen central (mascota)",
                "tipo": "imagen",
                "defecto": "imagenes/ordersync-logo.jpg",
            },
            "banner_titulo": {"etiqueta": "Título", "tipo": "texto", "defecto": "¿Qué te provoca hoy?"},
            "banner_eslogan": {"etiqueta": "Eslogan", "tipo": "texto", "defecto": "Pruébalo,"},
            "banner_eslogan_destacado": {
                "etiqueta": "Eslogan (parte resaltada)",
                "tipo": "texto",
                "defecto": "no dejes que te lo cuenten",
            },
            "banner_subtitulo": {
                "etiqueta": "Subtítulo",
                "tipo": "texto",
                "defecto": "Gestión gastronómica, pedidos y domicilios — OrderSync",
            },
            "topbar_horario": {"etiqueta": "Barra superior: horario", "tipo": "texto", "defecto": "Horas de atención"},
            "topbar_ubicacion": {"etiqueta": "Barra superior: ubicación", "tipo": "texto", "defecto": "Ubicación del establecimiento"},
        },
    },
    "menu": {
        "titulo": "🍔 Imágenes de las categorías del menú",
        "campos": {
            "portada_hamburguesas": _portada("Hamburguesas", "hamburguesa1.jpeg"),
            "portada_perros": _portada("Perros", "perro1.jpeg"),
            "portada_salchipapas": _portada("Salchipapas", "salchipapas1.jpeg"),
            "portada_arepas": _portada("Arepas", "arepa1.jpg"),
            "portada_clubhouse": _portada("Clubhouse", "clubhouse1.jpg"),
            "portada_shawarma": _portada("Shawarma", "shawarma1.jpeg"),
            "portada_bebidas": _portada("Bebidas", "fondogris.jpg"),
        },
    },
    "marca": {
        "titulo": '⭐ Página "Nuestra Marca"',
        "campos": {
            "marca_titulo": {"etiqueta": "Título", "tipo": "texto", "defecto": "Nuestra Marca"},
            "marca_texto": {
                "etiqueta": "Texto",
                "tipo": "textarea",
                "ayuda": "Deja una línea en blanco entre párrafos.",
                "defecto": (
                    "En OrderSync creemos que la comida rápida puede tener el mismo amor y calidad que un plato casero. "
                    "Nacimos para combinar ingredientes frescos, recetas auténticas y una operación ágil.\n\n"
                    "Nuestro objetivo es que cada pedido llegue a tiempo con ese sabor de la calle que tanto disfrutas, "
                    "respaldado por un control ordenado de inventario y entregas.\n\n"
                    "Gracias a todos nuestros clientes y amigos por hacer parte de esta comunidad. Seguimos trabajando "
                    "para que cada experiencia con OrderSync sea sinónimo de calidad y buen servicio."
                ),
            },
            "marca_imagen": {"etiqueta": "Imagen", "tipo": "imagen", "defecto": "imagenes/ordersync-logo.jpg"},
            "marca_subtitulo": {"etiqueta": "Subtítulo del video", "tipo": "texto", "defecto": "Nosotros somos"},
            "marca_video": {
                "etiqueta": "Video de YouTube",
                "tipo": "youtube",
                "defecto": "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
                "ayuda": "Pega el enlace normal del video de YouTube.",
            },
        },
    },
    "footer": {
        "titulo": "📞 Contacto y footer",
        "campos": {
            "contacto_telefonos": {
                "etiqueta": "Teléfonos de domicilios",
                "tipo": "texto",
                "defecto": "Teléfono principal / Teléfono secundario",
            },
            "contacto_direccion": {"etiqueta": "Dirección", "tipo": "texto", "defecto": "Dirección del establecimiento"},
            "contacto_email": {"etiqueta": "Correo", "tipo": "texto", "defecto": "contacto@ordersync.com"},
            "horario_semana": {"etiqueta": "Horario entre semana", "tipo": "texto", "defecto": "Lun - Vie: Horario de atención"},
            "horario_finde": {"etiqueta": "Horario fin de semana", "tipo": "texto", "defecto": "Sáb - Dom: Horario de atención"},
            "metodos_pago": {"etiqueta": "Métodos de pago", "tipo": "texto", "defecto": "Efectivo • Transferencia • Tarjeta"},
            "instagram_url": {"etiqueta": "Enlace de Instagram", "tipo": "url", "defecto": None},
            "footer_texto": {"etiqueta": "Texto del footer", "tipo": "texto", "defecto": "Todos los derechos reservados"},
        },
    },
}

CAMPOS: dict[str, dict] = {}
for _sec in SECCIONES.values():
    CAMPOS.update(_sec["campos"])
