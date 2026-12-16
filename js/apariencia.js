/* =====================================================
   apariencia.js — Apariencia del sitio (solo super admin)
   Arma el formulario con la definición de php/apariencia_config.php.
   Todos los mensajes se muestran dentro de la página.
   ===================================================== */
const API_APARIENCIA = 'php/apariencia_api.php';

function escA(s) {
    return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function htmlCampo(clave, campo, valor, personalizado) {
    const esImagen = campo.tipo === 'imagen' || campo.tipo === 'favicon';
    const ancho = campo.tipo === 'textarea' ? ' ancho' : '';
    const etiqueta = `<label for="${clave}">${escA(campo.etiqueta)}${personalizado ? ' <span class="apa-etiqueta-custom">· personalizado</span>' : ''}</label>`;
    let control;

    if (esImagen) {
        const srcImg = valor && window.resolverUrlServidor ? window.resolverUrlServidor(valor) : valor;
        const vista = srcImg
            ? `<img src="${escA(srcImg)}" alt="" data-vista="${clave}">`
            : `<div class="apa-vacia" data-vista="${clave}">Sin imagen</div>`;
        const acepta = campo.tipo === 'favicon' ? '.png,.ico' : 'image/jpeg,image/png,image/webp,image/gif';
        control = `<div class="apa-img">${vista}
            <div class="apa-img-controles">
              <input type="file" id="${clave}" name="${clave}" accept="${acepta}">
              ${personalizado ? `<label class="apa-restaurar"><input type="checkbox" name="restaurar_${clave}" value="1"> Volver a la imagen original</label>` : ''}
            </div></div>`;
    } else if (campo.tipo === 'textarea') {
        control = `<textarea id="${clave}" name="${clave}" placeholder="${escA(campo.defecto)}">${escA(valor)}</textarea>`;
    } else {
        const tipo = campo.tipo === 'url' || campo.tipo === 'youtube' ? 'url' : 'text';
        control = `<input type="${tipo}" id="${clave}" name="${clave}" value="${escA(valor)}" placeholder="${escA(campo.defecto)}"${campo.tipo === 'telefono' ? ' inputmode="numeric"' : ''}>`;
    }

    return `<div class="apa-campo${ancho}" data-campo="${clave}">
        ${etiqueta}
        ${control}
        ${campo.ayuda ? `<span class="apa-ayuda">${escA(campo.ayuda)}</span>` : ''}
        <span class="apa-error"></span>
      </div>`;
}

async function cargarFormulario() {
    const cont = document.getElementById('apaSecciones');
    try {
        const d = await (await fetch(`${API_APARIENCIA}?action=definicion`)).json();
        if (!d.success) { cont.innerHTML = `<div class="apa-aviso error">❌ ${escA(d.error)}</div>`; return; }

        cont.innerHTML = Object.values(d.secciones).map(sec => `
          <section class="apa-seccion">
            <h2>${escA(sec.titulo)}</h2>
            <div class="apa-grid">
              ${Object.entries(sec.campos).map(([k, c]) => htmlCampo(k, c, d.valores[k], d.personalizados.includes(k))).join('')}
            </div>
          </section>`).join('');

        // Vista previa de la imagen elegida antes de guardar
        cont.querySelectorAll('.apa-img input[type=file]').forEach(input => input.addEventListener('change', function () {
            const archivo = this.files[0];
            const vista = cont.querySelector(`[data-vista="${this.name}"]`);
            if (!archivo || !vista) return;
            const img = vista.tagName === 'IMG' ? vista : document.createElement('img');
            img.src = URL.createObjectURL(archivo);
            img.dataset.vista = this.name;
            if (vista !== img) vista.replaceWith(img);
        }));
    } catch (_) {
        cont.innerHTML = '<div class="apa-aviso error">❌ No se pudo cargar la configuración</div>';
    }
}

document.getElementById('apaForm')?.addEventListener('submit', async e => {
    e.preventDefault();
    const aviso = document.getElementById('apaAviso');
    const boton = document.getElementById('apaGuardar');
    document.querySelectorAll('.apa-error').forEach(el => { el.textContent = ''; });
    boton.disabled = true;
    try {
        const r = await (await fetch(API_APARIENCIA, { method: 'POST', body: new FormData(e.target) })).json();
        if (r.success) {
            aviso.innerHTML = `<div class="apa-aviso ok">${escA(r.mensaje)}</div>`;
            await cargarFormulario(); // muestra lo guardado (y las marcas "personalizado")
        } else {
            aviso.innerHTML = `<div class="apa-aviso error">❌ ${escA(r.error)}</div>`;
            Object.entries(r.errores || {}).forEach(([campo, msg]) => {
                const el = document.querySelector(`[data-campo="${campo}"] .apa-error`);
                if (el) el.textContent = msg;
            });
        }
    } catch (_) {
        aviso.innerHTML = '<div class="apa-aviso error">❌ Error de conexión</div>';
    } finally {
        boton.disabled = false;
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }
});

document.addEventListener('DOMContentLoaded', cargarFormulario);
