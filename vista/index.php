<?php require_once("vista/layouts/header.php"); ?>

<a href="index.php?m=nuevo" class="btn">NUEVO</a>

<table>
<tr>
<td>ID</td>
<td>NOMBRE</td>
<td>ACCIONES</td>
</tr>

<?php
if(!empty($dato)):
foreach($dato as $value)
foreach($value as $v):
?>

<tr>
<td><?php echo $v['id']; ?></td>
<td><?php echo $v['nombre']; ?></td>
<td>
<a class="btn" href="index.php?m=editar&id=<?php echo $v['id']?>">EDITAR</a>
<a class="btn" href="index.php?m=eliminar&id=<?php echo $v['id']?>">ELIMINAR</a>
</td>
</tr>

<?php endforeach; endforeach; endif; ?>
</table>

<?php require_once("vista/layouts/footer.php"); ?>