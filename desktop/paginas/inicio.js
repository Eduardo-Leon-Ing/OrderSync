// Pantalla local de la app de escritorio: conectando / error / configurar servidor.
// main.js indica el estado en la URL: inicio.html?estado=conectando&url=https://…
(function () {
  "use strict";

  const puente = window.ordersyncEscritorio;
  const parametros = new URLSearchParams(location.search);
  const estado = parametros.get("estado") || "conectando";
  const url = parametros.get("url") || "";

  const MOTIVOS = {
    "no-ordersync": "Esa dirección responde, pero no es un servidor de OrderSync. Revisa que sea la misma URL de la versión web.",
    "sin-respuesta": "El servidor no respondió. Revisa tu conexión a internet y que la dirección sea correcta; si el servidor estaba dormido, pulsa Reintentar.",
  };

  function mostrar(id) {
    for (const seccion of document.querySelectorAll("main > section")) {
      seccion.hidden = seccion.id !== id;
    }
  }

  for (const el of document.querySelectorAll("[data-url]")) el.textContent = url;
  document.getElementById("motivo").textContent = MOTIVOS[parametros.get("motivo")] || MOTIVOS["sin-respuesta"];

  const campo = document.getElementById("campoServidor");
  const aviso = document.getElementById("avisoServidor");

  async function abrirConfiguracion() {
    mostrar("configurar");
    const actual = url || (await puente.obtenerServidor());
    campo.value = actual || "";
    document.getElementById("btnCancelar").hidden = !actual;
    campo.focus();
    campo.select();
  }

  document.addEventListener("click", (evento) => {
    const accion = evento.target.closest("[data-accion]")?.dataset.accion;
    if (accion === "configurar") void abrirConfiguracion();
    else if (accion === "reintentar") void puente.reintentar();
    else if (accion === "cancelar") void puente.cancelar();
  });

  document.getElementById("formServidor").addEventListener("submit", async (evento) => {
    evento.preventDefault();
    aviso.textContent = "";
    const resultado = await puente.guardarServidor(campo.value);
    if (!resultado?.ok) aviso.textContent = resultado?.error || "No se pudo guardar la dirección.";
  });

  if (estado === "configurar") void abrirConfiguracion();
  else mostrar(estado === "error" ? "error" : "conectando");
})();
