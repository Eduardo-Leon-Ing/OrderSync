/**
 * Validaciones.js - Sistema de validación de formularios para El Chamo Garfield
 * Valida que los campos cumplan con los tipos de datos correctos
 */

// ========================================
// VALIDADORES INDIVIDUALES
// ========================================

/**
 * Valida que un valor solo contenga letras, espacios y caracteres especiales básicos
 */
function validarTextoNombre(valor) {
  const patron = /^[A-Za-zÀ-ÖØ-öø-ÿ\s'.-]+$/;
  return patron.test(valor);
}

/**
 * Valida que un valor solo contenga números
 */
function validarSoloNumeros(valor) {
  const patron = /^[0-9]+$/;
  return patron.test(valor);
}

/**
 * Valida que un valor sea un número decimal válido (puede tener decimales)
 */
function validarNumeroDecimal(valor) {
  const patron = /^[0-9]+(?:\.[0-9]+)?$/;
  return patron.test(valor);
}

/**
 * Valida formato de teléfono (7-10 dígitos)
 */
function validarTelefono(valor) {
  const patron = /^[0-9]{7,10}$/;
  return patron.test(valor);
}

/**
 * Valida formato de email
 */
function validarEmail(valor) {
  const patron = /^[^\s@]+@[^\s@.]+\.[^\s@]+$/;
  return patron.test(valor);
}

/**
 * Valida que un nombre de usuario solo contenga letras, números, guiones y guiones bajos
 */
function validarUsuario(valor) {
  const patron = /^[A-Za-z0-9_.-]+$/;
  return patron.test(valor);
}

/**
 * Valida longitud mínima
 */
function validarLongitudMinima(valor, minimo) {
  return valor.length >= minimo;
}

/**
 * Valida longitud máxima
 */
function validarLongitudMaxima(valor, maximo) {
  return valor.length <= maximo;
}

/**
 * Valida rango numérico
 */
function validarRangoNumerico(valor, min, max) {
  const num = Number.parseFloat(valor);
  if (Number.isNaN(Number(num))) return false;
  if (min !== undefined && num < min) return false;
  if (max !== undefined && num > max) return false;
  return true;
}

// ========================================
// VALIDACIÓN EN TIEMPO REAL
// ========================================

/**
 * Agrega validación en tiempo real a un input
 */
function agregarValidacionTiempoReal(input, tipoValidacion, opciones = {}) {
  input.addEventListener('input', function(e) {
    const valor = e.target.value.trim();
    
    // Si el campo está vacío y no es requerido, no validar
    if (valor === '' && !input.hasAttribute('required')) {
      removerEstiloError(input);
      return;
    }
    
    let esValido = true;
    let mensajeError = '';
    
    switch(tipoValidacion) {
      case 'nombre':
        esValido = validarTextoNombre(valor);
        mensajeError = 'Solo se permiten letras, espacios y caracteres especiales básicos';
        break;
        
      case 'solo-numeros':
        esValido = validarSoloNumeros(valor);
        mensajeError = 'Solo se permiten números';
        break;
        
      case 'numero-decimal':
        esValido = validarNumeroDecimal(valor);
        mensajeError = 'Debe ser un número válido';
        break;
        
      case 'telefono':
        if (valor !== '') {
          esValido = validarTelefono(valor);
          mensajeError = 'Debe contener entre 7 y 10 dígitos';
        }
        break;
        
      case 'email':
        if (valor !== '') {
          esValido = validarEmail(valor);
          mensajeError = 'Formato de correo electrónico inválido';
        }
        break;
        
      case 'usuario':
        esValido = validarUsuario(valor);
        mensajeError = 'Solo se permiten letras, números, guiones y guiones bajos';
        break;
    }
    
    // Validar longitud si está especificada
    if (esValido && opciones.minLength) {
      if (!validarLongitudMinima(valor, opciones.minLength)) {
        esValido = false;
        mensajeError = `Mínimo ${opciones.minLength} caracteres`;
      }
    }
    
    if (esValido && opciones.maxLength) {
      if (!validarLongitudMaxima(valor, opciones.maxLength)) {
        esValido = false;
        mensajeError = `Máximo ${opciones.maxLength} caracteres`;
      }
    }
    
    // Validar rango numérico si está especificado
    if (esValido && (opciones.min !== undefined || opciones.max !== undefined)) {
      if (!validarRangoNumerico(valor, opciones.min, opciones.max)) {
        esValido = false;
        if (opciones.min !== undefined && opciones.max !== undefined) {
          mensajeError = `Debe estar entre ${opciones.min} y ${opciones.max}`;
        } else if (opciones.min !== undefined) {
          mensajeError = `Debe ser mayor o igual a ${opciones.min}`;
        } else {
          mensajeError = `Debe ser menor o igual a ${opciones.max}`;
        }
      }
    }
    
    if (esValido) {
      removerEstiloError(input);
    } else {
      mostrarEstiloError(input, mensajeError);
    }
  });
}

/**
 * Muestra estilo de error en un input
 */
function mostrarEstiloError(input, mensaje) {
  input.style.borderColor = '#ef4444';
  input.style.backgroundColor = 'rgba(239, 68, 68, 0.05)';
  
  // Agregar mensaje de error si no existe
  let errorMsg = input.parentElement.querySelector('.error-validacion');
  if (!errorMsg) {
    errorMsg = document.createElement('div');
    errorMsg.className = 'error-validacion';
    errorMsg.style.cssText = 'color: #ef4444; font-size: 0.75rem; margin-top: 4px;';
    input.parentElement.appendChild(errorMsg);
  }
  errorMsg.textContent = mensaje;
}

/**
 * Remueve estilo de error de un input
 */
function removerEstiloError(input) {
  input.style.borderColor = '';
  input.style.backgroundColor = '';
  
  const errorMsg = input.parentElement.querySelector('.error-validacion');
  if (errorMsg) {
    errorMsg.remove();
  }
}

// ========================================
// INICIALIZACIÓN AUTOMÁTICA
// ========================================

/**
 * Inicializa validaciones automáticamente basándose en los atributos del input
 */
function inicializarValidacionesAutomaticas() {
  document.addEventListener('DOMContentLoaded', function() {
    
    // Validar inputs de tipo number para solo aceptar números
    document.querySelectorAll('input[type="number"]').forEach(input => {
      input.addEventListener('keypress', function(e) {
        // Permitir: números, punto decimal, teclas de control
        const char = String.fromCharCode(e.which || e.keyCode);
        const esNumero = /[0-9]/.test(char);
        const esPunto = char === '.' && !this.value.includes('.');
        const esControl = e.which === 8 || e.which === 0; // backspace, tab, etc.
        
        if (!esNumero && !esPunto && !esControl) {
          e.preventDefault();
        }
      });
      
      // Validar en blur que el valor esté dentro del rango
      input.addEventListener('blur', function() {
        const valor = Number.parseFloat(this.value);
        const min = this.hasAttribute('min') ? Number.parseFloat(this.getAttribute('min')) : undefined;
        const max = this.hasAttribute('max') ? Number.parseFloat(this.getAttribute('max')) : undefined;
        
        if (!Number.isNaN(Number(valor))) {
          if (min !== undefined && valor < min) {
            this.value = min;
          }
          if (max !== undefined && valor > max) {
            this.value = max;
          }
        }
      });
    });
    
    // Validar inputs de tipo tel para solo aceptar números
    document.querySelectorAll('input[type="tel"]').forEach(input => {
      input.addEventListener('keypress', function(e) {
        const char = String.fromCharCode(e.which || e.keyCode);
        if (!/[0-9]/.test(char) && e.which !== 8) {
          e.preventDefault();
        }
      });
      
      // Agregar validación en tiempo real si tiene pattern de teléfono
      if (input.hasAttribute('pattern') && input.getAttribute('pattern').includes('[0-9]{7,10}')) {
        agregarValidacionTiempoReal(input, 'telefono');
      }
    });
    
    // Validar inputs con pattern para nombres (solo letras)
    document.querySelectorAll('input[pattern*="A-Za-z"]').forEach(input => {
      const pattern = input.getAttribute('pattern');
      if (pattern && pattern.includes('A-Za-zÀ-ÖØ-öø-ÿ')) {
        agregarValidacionTiempoReal(input, 'nombre', {
          minLength: input.hasAttribute('minlength') ? Number.parseInt(input.getAttribute('minlength')) : undefined,
          maxLength: input.hasAttribute('maxlength') ? Number.parseInt(input.getAttribute('maxlength')) : undefined
        });
      } else if (pattern && pattern.includes('A-Za-z0-9_.-')) {
        agregarValidacionTiempoReal(input, 'usuario', {
          minLength: input.hasAttribute('minlength') ? Number.parseInt(input.getAttribute('minlength')) : undefined,
          maxLength: input.hasAttribute('maxlength') ? Number.parseInt(input.getAttribute('maxlength')) : undefined
        });
      }
    });
    
    // Validar inputs de tipo email
    document.querySelectorAll('input[type="email"]').forEach(input => {
      agregarValidacionTiempoReal(input, 'email', {
        maxLength: input.hasAttribute('maxlength') ? Number.parseInt(input.getAttribute('maxlength')) : undefined
      });
    });
    
    // Validar passwords
    document.querySelectorAll('input[type="password"]').forEach(input => {
      if (input.hasAttribute('minlength')) {
        const minLength = Number.parseInt(input.getAttribute('minlength'));
        input.addEventListener('blur', function() {
          if (this.value.length > 0 && this.value.length < minLength) {
            mostrarEstiloError(this, `La contraseña debe tener al menos ${minLength} caracteres`);
          } else {
            removerEstiloError(this);
          }
        });
      }
    });
    
    // Validar textarea con maxlength
    document.querySelectorAll('textarea[maxlength]').forEach(textarea => {
      const maxLength = Number.parseInt(textarea.getAttribute('maxlength'));
      const contadorDiv = document.createElement('div');
      contadorDiv.style.cssText = 'font-size: 0.75rem; color: #666; text-align: right; margin-top: 4px;';
      textarea.parentElement.appendChild(contadorDiv);
      
      function actualizarContador() {
        const restantes = maxLength - textarea.value.length;
        contadorDiv.textContent = `${restantes} caracteres restantes`;
        if (restantes < 20) {
          contadorDiv.style.color = '#ef4444';
        } else {
          contadorDiv.style.color = '#666';
        }
      }
      
      actualizarContador();
      textarea.addEventListener('input', actualizarContador);
    });
    
    // Prevenir espacios al inicio en todos los inputs de texto
    document.querySelectorAll('input[type="text"], input[type="email"], input[type="tel"]').forEach(input => {
      input.addEventListener('input', function() {
        if (this.value.startsWith(' ')) {
          this.value = this.value.trimStart();
        }
      });
    });
  });
}

// ========================================
// VALIDACIÓN DE FORMULARIO COMPLETO
// ========================================

/**
 * Valida un formulario completo antes de enviarlo
 */
function validarFormulario(formulario) {
  let esValido = true;
  const inputs = formulario.querySelectorAll('input, textarea, select');
  
  inputs.forEach(input => {
    // Validar campos requeridos
    if (input.hasAttribute('required') && !input.value.trim()) {
      mostrarEstiloError(input, 'Este campo es obligatorio');
      esValido = false;
      return;
    }
    
    // Validar pattern si existe
    if (input.hasAttribute('pattern') && input.value.trim() !== '') {
      const pattern = new RegExp(input.getAttribute('pattern'));
      if (!pattern.test(input.value)) {
        const mensaje = input.getAttribute('title') || 'Formato inválido';
        mostrarEstiloError(input, mensaje);
        esValido = false;
        return;
      }
    }
    
    // Validar minlength
    if (input.hasAttribute('minlength') && input.value.trim() !== '') {
      const minLength = Number.parseInt(input.getAttribute('minlength'));
      if (input.value.length < minLength) {
        mostrarEstiloError(input, `Mínimo ${minLength} caracteres`);
        esValido = false;
        return;
      }
    }
    
    // Validar maxlength
    if (input.hasAttribute('maxlength') && input.value.length > Number.parseInt(input.getAttribute('maxlength'))) {
      const maxLength = Number.parseInt(input.getAttribute('maxlength'));
      mostrarEstiloError(input, `Máximo ${maxLength} caracteres`);
      esValido = false;
      return;
    }
    
    // Validar tipo number
    if (input.type === 'number' && input.value.trim() !== '') {
      const valor = Number.parseFloat(input.value);
      if (Number.isNaN(Number(valor))) {
        mostrarEstiloError(input, 'Debe ser un número válido');
        esValido = false;
        return;
      }
      
      if (input.hasAttribute('min') && valor < Number.parseFloat(input.getAttribute('min'))) {
        mostrarEstiloError(input, `Valor mínimo: ${input.getAttribute('min')}`);
        esValido = false;
        return;
      }
      
      if (input.hasAttribute('max') && valor > Number.parseFloat(input.getAttribute('max'))) {
        mostrarEstiloError(input, `Valor máximo: ${input.getAttribute('max')}`);
        esValido = false;
        return;
      }
    }
    
    // Si llegó aquí, el campo es válido
    removerEstiloError(input);
  });
  
  return esValido;
}

/**
 * Agrega validación a un formulario antes de submit
 */
function agregarValidacionFormulario(formulario) {
  formulario.addEventListener('submit', function(e) {
    if (!validarFormulario(formulario)) {
      e.preventDefault();
      e.stopPropagation();
      
      // Scroll al primer error
      const primerError = formulario.querySelector('.error-validacion');
      if (primerError) {
        primerError.parentElement.querySelector('input, textarea, select').scrollIntoView({ 
          behavior: 'smooth', 
          block: 'center' 
        });
      }
      
      return false;
    }
  });
}

// ========================================
// INICIALIZAR
// ========================================

// Inicializar validaciones automáticas cuando se cargue el DOM
inicializarValidacionesAutomaticas();

// Exportar funciones para uso manual
window.Validaciones = {
  validarTextoNombre,
  validarSoloNumeros,
  validarNumeroDecimal,
  validarTelefono,
  validarEmail,
  validarUsuario,
  validarLongitudMinima,
  validarLongitudMaxima,
  validarRangoNumerico,
  agregarValidacionTiempoReal,
  validarFormulario,
  agregarValidacionFormulario,
  mostrarEstiloError,
  removerEstiloError
};
