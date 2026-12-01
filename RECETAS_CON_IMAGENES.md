# Sistema de Recetas con Imágenes - El Chamo Garfield

## 🖼️ Cómo Agregar Imágenes a las Recetas

El sistema de recetas ahora permite agregar imágenes de productos de forma muy sencilla, **sin necesidad de escribir nombres de archivos manualmente**.

---

## 📋 Pasos para Agregar Imagen a un Producto

### 1. Crear la Receta
Primero, crea la receta del producto agregando sus ingredientes como siempre:
- Escribe el nombre del producto (ej: "Hamburguesa Especial")
- Agrega los ingredientes con sus cantidades
- Guarda la receta

### 2. Agregar la Imagen y Descripción
Una vez creada la receta, verás el producto en la lista de "Recetas Definidas". Ahí:

1. **Haz clic en el botón "🖼️ Info"** del producto
2. Se abrirá un modal con varios campos:

#### Campos Disponibles:

**🏷️ Nombre para el Menú** (Opcional)
- Es el nombre "comercial" que se verá en el menú del cliente
- Ejemplo: Si la receta se llama "Hamburguesa", puedes ponerle "La Bomba Especial"
- Si lo dejas vacío, se mostrará el nombre de la receta

**📝 Descripción** (Opcional)
- Una breve descripción del producto
- Ejemplo: "Hamburguesa doble con queso, lechuga, tomate y salsa especial"

**🖼️ Imagen del Producto**
- **OPCIÓN 1 - Subir Archivo (Recomendado):**
  - Haz clic en "Choose File" o "Examinar"
  - Selecciona una imagen de tu computadora
  - Se verá un preview inmediatamente
  - Al guardar, la imagen se subirá automáticamente

- **OPCIÓN 2 - URL Manual:**
  - Si ya tienes la imagen en el servidor, puedes escribir la ruta manualmente
  - Ejemplo: `imagenes/hamburguesa.jpg`

**💰 Precio** (Opcional)
- El precio del producto

**🏷️ Categoría del Catálogo** (Opcional)
- Hamburguesas, Perros, Salchipapas, Arepas, Clubhouse, Shawarma, Bebidas

3. **Haz clic en "💾 Guardar"**

---

## ✨ Características de la Subida de Imágenes

### ✅ Validaciones Automáticas:
- **Formatos permitidos:** JPG, JPEG, PNG, WEBP, GIF
- **Tamaño máximo:** 5 MB
- **Preview en tiempo real:** Ves la imagen antes de guardar
- **Nombres automáticos:** El sistema genera nombres únicos automáticamente

### 📁 Almacenamiento:
- Las imágenes se guardan en: `imagenes/productos/`
- El nombre del archivo se genera automáticamente: `NombreProducto_timestamp.extensión`
- Ejemplo: `Hamburguesa_Especial_1726876543.jpg`

### 🖼️ Visualización:
- En el módulo de recetas, verás las imágenes en tarjetas de **90x90px**
- Si no hay imagen, se muestra un ícono de 🍔
- Las imágenes tienen bordes redondeados y sombras para mejor presentación

---

## 🔄 Actualizar o Cambiar una Imagen

Para cambiar la imagen de un producto existente:

1. Haz clic en "🖼️ Info" del producto
2. Selecciona una nueva imagen con "Choose File"
3. Guarda

La imagen anterior **NO** se elimina automáticamente del servidor (por seguridad), pero la nueva imagen reemplazará la referencia en la base de datos.

---

## 💡 Consejos para Mejores Resultados

### Tamaño de Imagen Recomendado:
- **Mínimo:** 300x300 píxeles
- **Recomendado:** 600x600 píxeles o mayor
- **Formato cuadrado** (1:1) se ve mejor

### Calidad:
- Usa imágenes de buena calidad pero optimizadas
- Evita imágenes muy pesadas (más de 2 MB si es posible)
- JPG es ideal para fotos de comida

### Iluminación:
- Imágenes bien iluminadas se ven más apetecibles
- Fondo claro o neutro funciona mejor

---

## 🔧 Resolución de Problemas

### La imagen no se carga:
1. **Verifica el formato:** Solo JPG, PNG, WEBP o GIF
2. **Revisa el tamaño:** No debe superar 5 MB
3. **Permisos de directorio:** El directorio `imagenes/productos/` debe tener permisos de escritura

### La imagen no se ve en la receta:
1. Verifica que guardaste correctamente en el modal
2. Refresca la página (F5)
3. Revisa la consola del navegador para errores

### Error al subir:
- **"Solo se permiten imágenes JPG, PNG...":** El archivo no es una imagen válida
- **"La imagen no puede pesar más de 5 MB":** Reduce el tamaño de la imagen
- **"Error al mover el archivo...":** Problema de permisos en el servidor

---

## 📊 Ventajas del Nuevo Sistema

✅ **No necesitas escribir nombres de archivo**
- El sistema genera nombres únicos automáticamente

✅ **Preview instantáneo**
- Ves la imagen antes de guardar

✅ **Validación automática**
- Solo acepta formatos válidos y tamaños apropiados

✅ **Organización automática**
- Todas las imágenes en un solo directorio

✅ **Mejor presentación**
- Las imágenes se muestran con diseño profesional

---

## 🎯 Flujo Completo de Ejemplo

1. **Crear receta:**
   ```
   Producto: Hamburguesa Especial
   Ingredientes:
   - Carne molida: 150g
   - Pan: 1 unidad
   - Queso: 2 lonchas
   - Lechuga: 20g
   - Tomate: 30g
   ```

2. **Agregar información:**
   - Clic en "🖼️ Info"
   - Nombre para el menú: "La Bomba Especial"
   - Descripción: "Jugosa hamburguesa doble con queso fundido, lechuga fresca, tomate y nuestra salsa secreta"
   - Subir imagen: Seleccionar `hamburguesa_especial.jpg`
   - Precio: 15000
   - Categoría: Hamburguesas
   - Guardar

3. **Resultado:**
   - La receta ahora tiene imagen de 90x90px
   - Se muestra el nombre "La Bomba Especial" en lugar de "Hamburguesa Especial"
   - La descripción aparece debajo
   - Estado: "🟢 Visible en el menú" (si hay stock)

---

## 🔐 Seguridad

- Las validaciones se realizan tanto en frontend (JavaScript) como en backend (PHP)
- Solo se permiten tipos de archivo específicos
- El tamaño está limitado para prevenir ataques
- Los nombres de archivo se limpian de caracteres especiales

---

## 📞 Soporte

Si tienes problemas con la subida de imágenes, verifica:
1. Permisos del directorio `imagenes/productos/`
2. Límites de subida en `php.ini` (upload_max_filesize, post_max_size)
3. Consola del navegador para ver errores específicos

---

**Última actualización:** Septiembre 21, 2026
