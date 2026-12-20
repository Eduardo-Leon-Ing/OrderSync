# Registro de correcciones de SonarCloud

Fecha de referencia: 20 de diciembre de 2026.

## Línea de base

El análisis de SonarCloud correspondiente al commit 6a7ba3a registró 118 hallazgos abiertos. El detalle descargado se encuentra en sonar-resultados.json y el historial en sonar-historial.json.

| Regla | Hallazgos | Trabajo realizado |
| --- | ---: | --- |
| javascript:S7773 | 77 | Se reemplazaron llamadas señaladas de parseFloat y parseInt por las versiones de Number. Para isNaN se agregó Number.isNaN(Number(valor)) para conservar la conversión numérica del comportamiento anterior. |
| Web:InputWithoutLabelCheck | 19 | Se asociaron etiquetas existentes o se añadieron nombres accesibles a los campos señalados. |
| Web:S6853 | 10 | Se vinculó cada etiqueta señalada con el id del campo correspondiente. |
| Web:S6848 | 10 | Se añadieron rol, foco y activación mediante teclado a los elementos interactivos señalados. |
| javascript:S9383 | 2 | Se añadieron esperas a las llamadas señaladas en domicilios y usuarios. |

Los cambios incluyen archivos en imagenes/ porque aparecen en el inventario descargado del análisis automático. La configuración local sonar-project.properties excluye esa carpeta, pero el análisis automático detectó esos archivos. Es necesario aclarar y unificar el alcance de análisis antes de comparar resultados.

## Verificación realizada

- Los siete archivos JavaScript modificados superaron node --check.
- git diff --check no reportó errores de espacios.
- No se han realizado pruebas funcionales ni de accesibilidad en navegador.
- No se ha confirmado el cierre de los hallazgos en SonarCloud.

## Nuevo análisis

Se intentó ejecutar un análisis manual con SonarScanner para NPM y un alcance ampliado. SonarCloud lo rechazó porque el análisis automático del proyecto está activado. No se modificó la configuración de SonarCloud. El nuevo análisis debe ejecutarse a través de la integración automática o tras ajustar expresamente esa configuración.

Las métricas anteriores y posteriores solo son comparables si se explican los cambios de alcance, archivos y reglas. El Quality Gate aprobado del análisis anterior no demuestra que estos cambios posteriores hayan sido analizados.

- Se comprobaron 12 bloques de JavaScript incluidos en las páginas HTML modificadas con node --check.
- Una comprobación local de las 118 ubicaciones encontró cambios en todas ellas. Esto no sustituye la reevaluación de las reglas por SonarCloud.

## Reanálisis posterior al commit 83fb4c7

La exportación indicó 2 hallazgos abiertos de javascript:S7773 en js/recetas.js y Quality Gate ERROR por 5,3 % de duplicación en código nuevo frente al límite de 3 %. Se sustituyeron ambas llamadas isFinite por Number.isFinite en valores ya numéricos. node --check pasó. La resolución en SonarCloud y el origen de la duplicación quedan pendientes de verificar.

La consulta de métricas identificó 18 líneas nuevas duplicadas entre siete páginas de menú en imagenes/ y dos páginas de perfil. Para reducir la duplicación se extrajo la función idéntica cargarTarjetasCategoria de las siete páginas a js/catalogo-imagenes.js. Se verificó la sintaxis del módulo, de los scripts integrados y de js/recetas.js. Queda pendiente el análisis automático para confirmar la nueva métrica, además de pruebas funcionales en navegador.

## Reanálisis del commit 828eff6

SonarCloud reportó cero hallazgos abiertos y 18 líneas nuevas duplicadas de 372 (4,8 %). Las 18 líneas seguían presentes, por lo que la reducción porcentual anterior se debió al aumento del total de líneas nuevas. La API de duplicaciones identificó bloques comunes en cabeceras de las siete páginas históricas de menú y en las páginas de perfil. Se extrajo la cabecera repetida de esas siete páginas a js/cabecera-imagenes.js, que la inserta al cargar. Se verificó sintaxis y equivalencia del contenido de las siete cabeceras. Esta solución requiere JavaScript para mostrar esas cabeceras y está pendiente de prueba en navegador y de reanálisis en SonarCloud.
