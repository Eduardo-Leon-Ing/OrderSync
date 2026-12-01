<?php require_once("vista/layouts/header.php"); ?>

<h1>EDITAR</h1>

<form method="get">

<?php foreach($dato as $value)
foreach($value as $v): ?>

<input type="text" name="nombre" value="<?php echo $v['nombre']; ?>"><br>
<input type="text" name="precio" value="<?php echo $v['precio']; ?>"><br>
<input type="hidden" name="id" value="<?php echo $v['id']; ?>">
<input type="hidden" name="m" value="actualizar">
<input type="submit" value="ACTUALIZAR" class="btn">

<?php endforeach; endforeach; ?>

</form>

<?php require_once("vista/layouts/footer.php"); ?>