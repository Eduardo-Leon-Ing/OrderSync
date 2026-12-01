<?php require_once("vista/layouts/header.php"); ?>

<h1>NUEVO</h1>

<form method="get">
<input type="text" name="nombre" placeholder="Nombre"><br>
<input type="text" name="precio" placeholder="Precio"><br>
<input type="hidden" name="m" value="guardar">
<input type="submit" value="GUARDAR" class="btn">
</form>

<?php require_once("vista/layouts/footer.php"); ?>