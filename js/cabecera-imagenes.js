/* Cabecera compartida por las páginas de menú históricas. */
document.currentScript.insertAdjacentHTML('beforebegin', 
`<header class="header">
    <div class="logo">
      <img src="imagenes/Portada el chamo garfield.jpeg" alt="El chamo Garfield">
      <span class="logo-text">El chamo <strong>garfield</strong></span>
    </div>
    <nav class="nav">
      <ul>
        <li><a href="indexcliente.html">Inicio</a></li>
        <li class="has-dropdown">
          <a href="#">Nuestro Menú ▾</a>
          <ul class="dropdown">
            <li><a href="hamburguesas.html">Hamburguesas</a></li>
            <li><a href="perros.html">Perros</a></li>
            <li><a href="salchipapas.html">Salchipapas</a></li>
            <li><a href="arepas.html">Arepas</a></li>
            <li><a href="clubhouse.html">clubhouse</a></li>
            <li><a href="Shawarma.html">Shawarma</a></li>
            <li><a href="bebidas.html">Bebidas</a></li>
          </ul>
        </li>
        <li><a href="marcacliente.html">Nuestra Marca</a></li>
        <li><a href="indexcliente.html#contacto">Contacto</a></li>
        
        <!-- PERFIL DE USUARIO/ADMIN -->
        <li id="authSection">
          <a href="Iniciar sesion.html" id="loginLink">Inicia Sesion</a>
          <div id="userProfile" class="user-profile oculto">
            <span id="profileName">👤 Usuario</span>
            <div class="profile-dropdown">
              <div id="adminPanelLink" class="oculto">
                <a href="domicilios.html">Panel Admin</a>
              </div>
              <a href="#" onclick="cerrarSesion()">Cerrar Sesión</a>
            </div>
          </div>
        </li>

        <!-- ICONO DEL CARRITO -->
        <li>
          <div aria-label="Abrir carrito" role="button" tabindex="0" onkeydown="if(event.key === &quot;Enter&quot; || event.key === &quot; &quot;) { event.preventDefault(); this.click(); }" class="carrito-icon" onclick="mostrarCarrito()">
            🛒
            <div id="carritoBadge" class="carrito-badge" style="display: none;">0</div>
          </div>
        </li>
      </ul>
    </nav>
    <div class="actions">
      <a class="btn order-btn" href="https://wa.me/573000000000" target="_blank">PEDIR DOMICILIO</a>
    </div>
  </header>`);
