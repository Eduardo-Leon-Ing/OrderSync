# Sistema de Validaciones - El Chamo Garfield

## Resumen de Validaciones Implementadas

Se han implementado validaciones completas en todos los formularios del sistema para garantizar la integridad de los datos.

---

## 📋 Validaciones por Tipo de Campo

### 1. **Campos de Texto - Nombres de Personas**
- **Pattern**: `[A-Za-zÀ-ÖØ-öø-ÿ\s'.-]+`
- **Restricción**: Solo letras (incluyendo acentos), espacios, apóstrofos, puntos y guiones
- **Longitud**: Mínimo 3, máximo 150 caracteres
- **Aplicado en**:
  - Nombre de cliente (ventas, cartera, domicilios)
  - Nombre completo (perfil, usuarios)
  - Nombre del repartidor (domicilios)

### 2. **Campos Numéricos**
- **Type**: `number`
- **Atributos**: `min`, `max`, `step`
- **Restricción**: Solo números, validación de rango
- **Aplicado en**:
  - Cantidad (inventario, ventas, recetas)
  - Precio (inventario, ventas, cartera)
  - Stock mínimo (inventario)
  - Total (ventas, cartera)

### 3. **Campos de Teléfono**
- **Type**: `tel`
- **Pattern**: `[0-9]{7,10}`
- **Restricción**: Solo dígitos numéricos, entre 7 y 10 caracteres
- **Aplicado en**:
  - Teléfono de cliente (cartera, domicilios)
  - Teléfono de usuario (perfil, usuarios)

### 4. **Campos de Email**
- **Type**: `email`
- **Restricción**: Formato de email válido
- **Longitud**: Máximo 150 caracteres
- **Aplicado en**:
  - Correo electrónico (perfil, usuarios)

### 5. **Campos de Usuario**
- **Pattern**: `[A-Za-z0-9_.-]+`
- **Restricción**: Solo letras, números, guiones bajos, guiones y puntos
- **Longitud**: Mínimo 3, máximo 50 caracteres
- **Aplicado en**:
  - Nombre de usuario (registro, creación de usuarios)

### 6. **Campos de Contraseña**
- **Type**: `password`
- **Longitud**: Mínimo 6, máximo 255 caracteres
- **Aplicado en**:
  - Contraseñas (login, registro, cambio de contraseña)

### 7. **Campos de Texto Libre**
- **Restricciones de longitud**:
  - Ingredientes: 2-100 caracteres
  - Proveedor: 2-100 caracteres
  - Producto (recetas): 3-100 caracteres
  - Descripción (cartera): 5-255 caracteres
  - Dirección: 5-255 caracteres
  - Referencia: Máximo 255 caracteres
  - Observaciones: Máximo 500 caracteres

### 8. **Campos de Fecha**
- **Type**: `date`
- **Formato**: YYYY-MM-DD
- **Aplicado en**:
  - Fecha de caducidad (inventario)
  - Fecha de vencimiento (cartera)
  - Filtros de fecha (ventas, cartera)

---

## 🔧 Archivo JavaScript de Validaciones

Se ha creado el archivo `js/validaciones.js` que proporciona:

### Funciones de Validación Individual:
- `validarTextoNombre(valor)` - Valida nombres con letras y espacios
- `validarSoloNumeros(valor)` - Valida solo números enteros
- `validarNumeroDecimal(valor)` - Valida números con decimales
- `validarTelefono(valor)` - Valida formato de teléfono (7-10 dígitos)
- `validarEmail(valor)` - Valida formato de email
- `validarUsuario(valor)` - Valida nombre de usuario
- `validarLongitudMinima(valor, min)` - Valida longitud mínima
- `validarLongitudMaxima(valor, max)` - Valida longitud máxima
- `validarRangoNumerico(valor, min, max)` - Valida rango numérico

### Validación en Tiempo Real:
- Se aplica automáticamente a todos los inputs según su tipo y atributos
- Muestra mensajes de error visuales mientras el usuario escribe
- Previene caracteres no válidos en tiempo real

### Validación al Enviar:
- `validarFormulario(formulario)` - Valida todos los campos antes del submit
- `agregarValidacionFormulario(formulario)` - Agrega validación automática

---

## 📝 Cómo Usar las Validaciones

### Validación Automática (Recomendado)
El archivo `validaciones.js` se inicializa automáticamente y valida todos los campos basándose en sus atributos HTML5.

**Para incluirlo en un archivo HTML:**
```html
<script src="js/validaciones.js"></script>
```

### Validación Manual
Si necesitas validar manualmente:
```javascript
// Validar un formulario antes de enviarlo
const formulario = document.getElementById('miFormulario');
if (Validaciones.validarFormulario(formulario)) {
  // El formulario es válido, proceder con el envío
} else {
  // Hay errores, el usuario ya los ve en pantalla
}

// Agregar validación a un campo específico
const input = document.getElementById('nombreCliente');
Validaciones.agregarValidacionTiempoReal(input, 'nombre', {
  minLength: 3,
  maxLength: 150
});
```

---

## ✅ Archivos Actualizados con Validaciones

### Formularios HTML:
1. ✅ **inventario.html** - Ingredientes, cantidades, precios, proveedores
2. ✅ **ventas.html** - Clientes, productos, cantidades, precios
3. ✅ **recetas.html** - Productos, ingredientes
4. ✅ **cartera.html** - Clientes, montos, teléfonos, descripciones
5. ✅ **domicilios.html** - Clientes, teléfonos, direcciones (ya tenía validaciones)
6. ✅ **usuarios.html** - Usuarios, nombres, correos, teléfonos, contraseñas
7. ✅ **perfil.html** - Datos personales, contraseñas
8. ✅ **perfilcliente.html** - Datos personales, contraseñas
9. ✅ **Iniciar sesion.html** - Usuario, contraseña

---

## 🎯 Características de las Validaciones

### HTML5 Native Validation:
- ✅ Atributo `required` para campos obligatorios
- ✅ Atributo `type` para tipos de datos específicos
- ✅ Atributo `pattern` para expresiones regulares
- ✅ Atributos `minlength` y `maxlength` para longitud
- ✅ Atributos `min`, `max` y `step` para números
- ✅ Atributo `title` para mensajes de ayuda

### JavaScript Enhanced Validation:
- ✅ Validación en tiempo real mientras el usuario escribe
- ✅ Prevención de caracteres no válidos
- ✅ Mensajes de error claros y específicos
- ✅ Estilo visual para campos con error
- ✅ Auto-scroll al primer error en el formulario
- ✅ Contador de caracteres para campos con límite
- ✅ Prevención de espacios al inicio

---

## 🔒 Seguridad

Las validaciones implementadas son de **FRONTEND** y sirven para:
- ✅ Mejorar la experiencia del usuario
- ✅ Prevenir errores de entrada accidental
- ✅ Proporcionar feedback inmediato

**IMPORTANTE**: Estas validaciones deben complementarse con validaciones en el **BACKEND** (PHP) para garantizar la seguridad, ya que las validaciones de frontend pueden ser evadidas.

---

## 📚 Ejemplos de Uso

### Ejemplo 1: Campo de Nombre
```html
<input 
  type="text" 
  id="nombreCliente" 
  placeholder="Nombre del cliente"
  minlength="3" 
  maxlength="150" 
  pattern="[A-Za-zÀ-ÖØ-öø-ÿ\s'.-]+" 
  title="Solo letras, espacios y caracteres especiales básicos"
  required
/>
```

### Ejemplo 2: Campo de Teléfono
```html
<input 
  type="tel" 
  id="telefono" 
  placeholder="Número de contacto"
  pattern="[0-9]{7,10}" 
  title="Debe contener entre 7 y 10 dígitos"
/>
```

### Ejemplo 3: Campo Numérico
```html
<input 
  type="number" 
  id="precio" 
  placeholder="0.00"
  min="0" 
  step="0.01"
  required
/>
```

---

## 🐛 Solución de Problemas

### Problema: Las validaciones no funcionan
**Solución**: Asegúrate de incluir el archivo `validaciones.js` en tu HTML:
```html
<script src="js/validaciones.js"></script>
```

### Problema: Un campo acepta caracteres no válidos
**Solución**: Verifica que el input tenga los atributos correctos (`type`, `pattern`, etc.)

### Problema: Los mensajes de error no se muestran
**Solución**: Asegúrate de que el input esté dentro de un contenedor (div) que permita agregar el mensaje de error

---

## 📞 Contacto y Soporte

Si encuentras algún problema con las validaciones o necesitas agregar nuevas validaciones personalizadas, contacta al desarrollador del sistema.

---

**Última actualización**: Septiembre 21, 2026
