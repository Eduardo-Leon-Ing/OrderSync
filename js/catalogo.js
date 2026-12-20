/**
 * Carga dinámica de tarjetas de producto por categoría (usado en las 7 páginas del menú).
 */
function escHtmlCatalogo(s) {
  return String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function cargarCatalogoCategoria(categoria, imagenPorDefecto) {
  document.addEventListener("DOMContentLoaded", () => {
    void _renderTarjetasCategoria(categoria, imagenPorDefecto);
  });
}

async function _renderTarjetasCategoria(categoria, imagenPorDefecto) {
  const grid = document.getElementById("gridCatalogo");
  if (!grid) return;

  try {
    const res = await fetch(`php/recetas_api.php?action=catalogo&categoria=${encodeURIComponent(categoria)}`);
    const data = await res.json();
    const productos = data.productos || [];
    const total = data.total ?? productos.length;

    if (total === 0) return;

    const sitio = await window.APARIENCIA_LISTA;
    const imagenDefectoRaw = sitio[`portada_${categoria}`] || imagenPorDefecto;
    const imagenDefecto = window.resolverUrlServidor
      ? window.resolverUrlServidor(imagenDefectoRaw)
      : imagenDefectoRaw;

    grid.innerHTML = "";
    if (productos.length === 0) {
      grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:40px 20px;color:var(--muted);">
        😔 <strong>Por ahora no tenemos disponibilidad en esta categoría.</strong><br>
        Estamos reabasteciendo, vuelve a intentarlo pronto.
      </div>`;
      return;
    }

    productos.forEach((p) => {
      const precio = Number.parseFloat(p.precio) || 0;
      const nombre = p.nombre_mostrar && p.nombre_mostrar.trim() ? p.nombre_mostrar : p.nombre_producto;
      const imgSrc = p.imagen_url
        ? (window.resolverUrlServidor ? window.resolverUrlServidor(p.imagen_url) : p.imagen_url)
        : imagenDefecto;
      const card = document.createElement("div");
      card.className = "card";
      card.innerHTML = `
        <img src="${escHtmlCatalogo(imgSrc)}" alt="${escHtmlCatalogo(p.nombre_producto)}">
        <div class="card-title">${escHtmlCatalogo(nombre)}</div>
        ${p.descripcion ? `<p>${escHtmlCatalogo(p.descripcion)}</p>` : ""}
        <div class="card-precio">$${precio.toLocaleString()}</div>
        <button class="btn-agregar">🛒 Agregar al Carrito</button>`;
      card.querySelector("img").addEventListener("error", function () { this.src = imagenDefecto; }, { once: true });
      card.querySelector("button").addEventListener("click", () => agregarAlCarrito(p.nombre_producto, precio, categoria));
      grid.appendChild(card);
    });
  } catch (e) {
    console.warn("No se pudieron cargar productos dinámicos, usando tarjetas de respaldo.");
  }
}
