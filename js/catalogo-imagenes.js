    async function cargarTarjetasCategoria(categoria, gridId, imagenPorDefecto) {
      const grid = document.getElementById(gridId);
      try {
        const res  = await fetch(`php/recetas_api.php?action=catalogo&categoria=${categoria}`);
        const data = await res.json();
        if (!data || data.length === 0) return; // conserva las tarjetas estáticas

        grid.innerHTML = ''; // reemplaza las estáticas solo si hay datos en la BD
        data.forEach(p => {
          const precio = Number.parseFloat(p.precio) || 0;
          const img    = p.imagen_url || imagenPorDefecto;
          const desc   = p.descripcion || '';
          grid.innerHTML += `
            <div class="card">
              <img src="${img}" alt="${p.nombre_producto}" onerror="this.src='${imagenPorDefecto}'">
              <div class="card-title">${p.nombre_producto}</div>
              ${desc ? `<p>${desc}</p>` : ''}
              <div class="card-precio">$${precio.toLocaleString()}</div>
              <button class="btn-agregar"
                      onclick="agregarAlCarrito('${p.nombre_producto.replace(/'/g,"\\'")}', ${precio}, '${categoria}')">
                🛒 Agregar al Carrito
              </button>
            </div>`;
        });
      } catch(e) {
        console.warn('No se pudieron cargar productos dinámicos, usando tarjetas estáticas.');
      }
    }

