<?php
class Modelo{
    private $db;
    private $datos;

    public function __construct(){
        $this->datos = array();
        $this->db = new PDO('mysql:host=localhost;dbname=mvc',"root","");
    }

    public function insertar($tabla, $data){
        $consulta="insert into ".$tabla." values(null,". $data .")";
        return $this->db->query($consulta);
    }

    public function mostrar($tabla,$condicion){
        $consulta="select * from ".$tabla." where ".$condicion;
        $resultado=$this->db->query($consulta);

        while($filas = $resultado->fetchAll(PDO::FETCH_ASSOC)){
            $this->datos[]=$filas;
        }
        return $this->datos;
    }

    public function actualizar($tabla, $data, $condicion){
        $consulta="update ".$tabla." set ".$data." where ".$condicion;
        return $this->db->query($consulta);
    }

    public function eliminar($tabla, $condicion){
        $consulta="delete from ".$tabla." where ".$condicion;
        return $this->db->query($consulta);
    }
}
?>