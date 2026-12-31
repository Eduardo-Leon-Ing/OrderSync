const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'js', 'usuarios.js'), 'utf8');

function crearEntorno(respuestas) {
  const elementos = {
    editId: { value: '12' },
    editTipo: { value: 'usuario', disabled: false },
    editNombre: { value: 'Bro bro' },
    editCorreo: { value: '' },
    editTelefono: { value: '' },
    editDireccion: { value: '' },
    editMsg: { innerHTML: '' },
    resetId: { value: '12' },
    resetPass: { value: 'clave123' },
    resetConfirmar: { value: 'clave123' },
    resetMsg: { innerHTML: '' },
  };
  const peticiones = [];
  const contexto = vm.createContext({
    document: {
      addEventListener() {},
      getElementById(id) { return elementos[id]; },
    },
    localStorage: { getItem() { return 'admin'; } },
    fetch: async (url, opciones) => {
      peticiones.push({ url, opciones });
      const respuesta = respuestas.shift();
      if (!respuesta) throw new Error('Petición inesperada');
      return { ok: respuesta.ok, status: respuesta.status, json: async () => respuesta.body };
    },
  });
  vm.runInContext(source, contexto);
  vm.runInContext(`
    usuarioEditando = { id: 12, tipo: 'usuario' };
    mostrarToast = () => {};
    cerrarModal = () => {};
    cargarUsuarios = async () => {};
  `, contexto);
  return { contexto, elementos, peticiones };
}

test('editar con un solo campo opcional envía POST sin cambiar el rol', async () => {
  const { contexto, peticiones } = crearEntorno([{ ok: true, status: 200, body: { success: true } }]);
  await contexto.guardarEdicion({ preventDefault() {} });
  assert.equal(peticiones.length, 1);
  assert.match(peticiones[0].url, /action=editar_usuario/);
  assert.equal(peticiones[0].opciones.method, 'POST');
  assert.deepEqual(JSON.parse(peticiones[0].opciones.body), {
    solicitante: 'admin', id: 12, nombre: 'Bro bro', correo: '', telefono: '', direccion: '',
  });
});

test('muestra el detalle HTTP y escapa el texto del servidor', async () => {
  const { contexto, elementos } = crearEntorno([
    { ok: false, status: 405, body: { detail: 'Método <no permitido>' } },
  ]);
  await contexto.guardarEdicion({ preventDefault() {} });
  assert.match(elementos.editMsg.innerHTML, /Método &lt;no permitido&gt;/);
  assert.doesNotMatch(elementos.editMsg.innerHTML, /undefined/);
});

test('informa cuando el perfil se guardó pero el cambio de rol falló', async () => {
  const { contexto, elementos, peticiones } = crearEntorno([
    { ok: true, status: 200, body: { success: true } },
    { ok: false, status: 403, body: { error: 'Sin permiso' } },
  ]);
  elementos.editTipo.value = 'empleado';
  await contexto.guardarEdicion({ preventDefault() {} });
  assert.equal(peticiones[1].opciones.method, 'POST');
  assert.match(elementos.editMsg.innerHTML, /Los datos se guardaron/);
  assert.match(elementos.editMsg.innerHTML, /Sin permiso/);
});

test('el restablecimiento de contraseña usa POST', async () => {
  const { contexto, peticiones } = crearEntorno([{ ok: true, status: 200, body: { success: true } }]);
  await contexto.ejecutarReset({ preventDefault() {} });
  assert.equal(peticiones[0].opciones.method, 'POST');
  assert.match(peticiones[0].url, /action=resetear_password/);
});
