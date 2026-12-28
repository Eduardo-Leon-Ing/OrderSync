# Anexo técnico — Historial de análisis de SonarQube Cloud

**Proyecto:** OrderSync
**Identificador:** Eduardo-Leon-Ing_OrderSync
**Periodo de los análisis disponibles:** 20 de diciembre de 2026
**Consulta final archivada:** 20 de diciembre de 2026 a las 13:53:45, hora de Bogotá.

## 1. Objetivo y límites de la evidencia

Este anexo documenta los análisis que aparecen en las exportaciones locales, los resultados agregados, los archivos y reglas del inventario intermedio, y las acciones registradas. Los horarios de la tabla se expresan en hora de Bogotá, UTC−5.

Se dispone de seis puntos históricos de métricas, el detalle de tres revisiones iniciales, una exportación de 118 hallazgos intermedios y una consulta final de cero hallazgos abiertos. No se dispone del inventario individual de los 327 hallazgos iniciales ni del detalle completo de cada análisis histórico. Por lo tanto, las ubicaciones del inventario de la sección 4 corresponden únicamente al análisis intermedio que se exportó, y no deben atribuirse a todos los escaneos.

SonarCloud es una herramienta de análisis estático. Un Quality Gate aprobado o cero hallazgos abiertos no prueban por sí solos la ausencia de fallos, la cobertura completa ni la corrección funcional de la aplicación.

## 2. Resultados por análisis

| N.º | Fecha y hora | Commit identificado | Bugs | Vulnerabilidades | Code smells | Total por tipo | Duplicación total | Quality Gate |
| ---: | --- | --- | ---: | ---: | ---: | ---: | ---: | --- |
| 1 | 20/12/2026 11:54:04 | `fd66694` | 129 | 6 | 192 | 327 | 14,0 % | Sin valor en la exportación |
| 2 | 20/12/2026 12:19:15 | `5848ef9` | 20 | 0 | 97 | 117 | 14,5 % | ERROR |
| 3 | 20/12/2026 12:29:09 | `6a7ba3a` | 21 | 0 | 97 | 118 | 12,5 % | OK |
| 4 | 20/12/2026 13:35:05 | No consta en la exportación de revisiones | 0 | 0 | 2 | 2 | 12,7 % | ERROR |
| 5 | 20/12/2026 13:44:46 | No consta en la exportación de revisiones | 0 | 0 | 0 | 0 | 11,1 % | ERROR |
| 6 | 20/12/2026 13:52:10 | No consta en la exportación de revisiones | 0 | 0 | 0 | 0 | 9,1 % | OK |

Los primeros tres commits fueron recuperados desde `sonar-historial.json`. Para los tres últimos, la exportación de métricas no incluye revisión. Existen commits próximos en el historial de Git, pero una coincidencia temporal no constituye una vinculación concluyente. La columna «total por tipo» suma los valores históricos de bugs, vulnerabilidades y code smells. No añade puntos sensibles de seguridad ni otras categorías.

En los seis puntos, la métrica de cobertura de pruebas aparece sin valor. Eso significa «sin dato» y no debe informarse como una cobertura del 0 %.

## 3. Hallazgos, decisiones y reanálisis

### Análisis 1 — diagnóstico inicial

El primer análisis disponible registró 129 bugs, 6 vulnerabilidades y 192 problemas de mantenibilidad. El historial agregado no permite enumerar los 327 hallazgos, sus reglas ni sus archivos individuales. El trabajo posterior incluyó cambios en backend, JavaScript, formularios, flujo de Android y eliminación de archivos PHP heredados, registrados en el commit `5848ef9`.

### Análisis 2 — primer reanálisis

El historial reportó 117 hallazgos por tipo y un Quality Gate en error. El evento del análisis registra como condición fallida la duplicación en código nuevo superior al 3 %. La duplicación total de 14,5 % corresponde a una métrica diferente. No se conserva una exportación individual de sus 117 hallazgos.

### Análisis 3 — catálogo compartido y exportación intermedia

El commit `6a7ba3a` extrajo la carga de catálogo a `js/catalogo.js`. El análisis registró 118 hallazgos por tipo y Quality Gate aprobado. La exportación de las 13:21:45 conservada en `sonar-resultados.json` contiene los 118 hallazgos abiertos, su archivo, línea, regla y mensaje. El detalle completo está en la sección 4.

### Análisis 4 — dos problemas pendientes

El historial reportó dos problemas de mantenibilidad, sin bugs ni vulnerabilidades. El registro de trabajo identifica dos llamadas `isFinite` en `js/recetas.js`, sustituidas por `Number.isFinite` en el commit `828eff6`. El Quality Gate estaba en error por 5,3 % de duplicación en código nuevo. Este dato se conserva en el registro de correcciones y la conversación de trabajo.

### Análisis 5 — cero hallazgos y duplicación pendiente

La consulta reportó cero bugs, vulnerabilidades y code smells. El Quality Gate siguió en error porque la duplicación en código nuevo era 4,8 %, sobre el límite del 3 %. La exportación de duplicaciones del momento registró 18 líneas nuevas duplicadas en 372 líneas nuevas. Los bloques identificados se concentraban en siete copias de páginas del menú dentro de `imagenes/` y en `perfil.html` e `imagenes/perfil.html`.

El descenso de 5,3 % a 4,8 % no implicó una disminución de las 18 líneas duplicadas, sino un cambio del denominador. Los archivos `sonar-duplicaciones.json` y `sonar-bloques-duplicados.json` conservan ese detalle intermedio.

### Análisis 6 — resultado final consultado

La última medición histórica registró cero bugs, vulnerabilidades y problemas de mantenibilidad, 9,1 % de duplicación total y Quality Gate aprobado. La respuesta de la consulta final registró 2,6 % de duplicación en código nuevo frente al límite del 3 %, además de las demás condiciones del Quality Gate aprobadas.

Antes de esa consulta se registró el commit `8de005f`, que extrajo la cabecera repetida de siete páginas históricas a `js/cabecera-imagenes.js`. La nueva cabecera requiere JavaScript para mostrarse. Se comprobó sintaxis y equivalencia del contenido generado, pero no consta una prueba funcional en navegador. La exportación local no confirma independientemente qué revisión exacta produjo el último resultado.

## 4. Inventario de los 118 hallazgos intermedios

La tabla siguiente enumera cada hallazgo de `sonar-resultados.json`. Los números de línea corresponden a la versión analizada cuando se exportó el inventario y pueden haber cambiado después de las correcciones. La columna «tipo de revisión» traduce el propósito de la regla, sin sustituir el mensaje y la severidad originales que se conservan en el JSON.

| N.º | Archivo | Línea en el análisis | Regla | Tipo de revisión |
| ---: | --- | ---: | --- | --- |
| 1 | `imagenes/arepas.html` | 51 | `Web:S6848` | Accesibilidad de elemento interactivo |
| 2 | `imagenes/arepas.html` | 176 | `javascript:S7773` | Usar Number.parseFloat |
| 3 | `imagenes/bebidas.html` | 51 | `Web:S6848` | Accesibilidad de elemento interactivo |
| 4 | `imagenes/bebidas.html` | 176 | `javascript:S7773` | Usar Number.parseFloat |
| 5 | `imagenes/cartera.html` | 126 | `Web:InputWithoutLabelCheck` | Asociar etiqueta o nombre accesible |
| 6 | `imagenes/cartera.html` | 133 | `Web:InputWithoutLabelCheck` | Asociar etiqueta o nombre accesible |
| 7 | `imagenes/cartera.html` | 141 | `Web:InputWithoutLabelCheck` | Asociar etiqueta o nombre accesible |
| 8 | `imagenes/clubhouse.html` | 51 | `Web:S6848` | Accesibilidad de elemento interactivo |
| 9 | `imagenes/clubhouse.html` | 179 | `javascript:S7773` | Usar Number.parseFloat |
| 10 | `imagenes/hamburguesas.html` | 50 | `Web:S6848` | Accesibilidad de elemento interactivo |
| 11 | `imagenes/hamburguesas.html` | 169 | `javascript:S7773` | Usar Number.parseFloat |
| 12 | `imagenes/indexcliente.html` | 50 | `Web:S6848` | Accesibilidad de elemento interactivo |
| 13 | `imagenes/Iniciar sesion.html` | 131 | `Web:S6848` | Accesibilidad de elemento interactivo |
| 14 | `imagenes/Iniciar sesion.html` | 132 | `Web:S6848` | Accesibilidad de elemento interactivo |
| 15 | `imagenes/Iniciar sesion.html` | 145 | `Web:InputWithoutLabelCheck` | Asociar etiqueta o nombre accesible |
| 16 | `imagenes/Iniciar sesion.html` | 146 | `Web:InputWithoutLabelCheck` | Asociar etiqueta o nombre accesible |
| 17 | `imagenes/Iniciar sesion.html` | 148 | `Web:S6853` | Asociar etiqueta a control |
| 18 | `imagenes/Iniciar sesion.html` | 149 | `Web:InputWithoutLabelCheck` | Asociar etiqueta o nombre accesible |
| 19 | `imagenes/Iniciar sesion.html` | 159 | `Web:InputWithoutLabelCheck` | Asociar etiqueta o nombre accesible |
| 20 | `imagenes/Iniciar sesion.html` | 160 | `Web:InputWithoutLabelCheck` | Asociar etiqueta o nombre accesible |
| 21 | `imagenes/Iniciar sesion.html` | 161 | `Web:InputWithoutLabelCheck` | Asociar etiqueta o nombre accesible |
| 22 | `imagenes/Iniciar sesion.html` | 163 | `Web:S6853` | Asociar etiqueta a control |
| 23 | `imagenes/Iniciar sesion.html` | 164 | `Web:InputWithoutLabelCheck` | Asociar etiqueta o nombre accesible |
| 24 | `imagenes/perfil.html` | 119 | `Web:S6853` | Asociar etiqueta a control |
| 25 | `imagenes/perfil.html` | 120 | `Web:InputWithoutLabelCheck` | Asociar etiqueta o nombre accesible |
| 26 | `imagenes/perfil.html` | 123 | `Web:S6853` | Asociar etiqueta a control |
| 27 | `imagenes/perfil.html` | 124 | `Web:InputWithoutLabelCheck` | Asociar etiqueta o nombre accesible |
| 28 | `imagenes/perfil.html` | 127 | `Web:S6853` | Asociar etiqueta a control |
| 29 | `imagenes/perfil.html` | 128 | `Web:InputWithoutLabelCheck` | Asociar etiqueta o nombre accesible |
| 30 | `imagenes/perfil.html` | 131 | `Web:S6853` | Asociar etiqueta a control |
| 31 | `imagenes/perfil.html` | 132 | `Web:InputWithoutLabelCheck` | Asociar etiqueta o nombre accesible |
| 32 | `imagenes/perfil.html` | 135 | `Web:S6853` | Asociar etiqueta a control |
| 33 | `imagenes/perfil.html` | 136 | `Web:InputWithoutLabelCheck` | Asociar etiqueta o nombre accesible |
| 34 | `imagenes/perfil.html` | 148 | `Web:S6853` | Asociar etiqueta a control |
| 35 | `imagenes/perfil.html` | 149 | `Web:InputWithoutLabelCheck` | Asociar etiqueta o nombre accesible |
| 36 | `imagenes/perfil.html` | 152 | `Web:S6853` | Asociar etiqueta a control |
| 37 | `imagenes/perfil.html` | 153 | `Web:InputWithoutLabelCheck` | Asociar etiqueta o nombre accesible |
| 38 | `imagenes/perfil.html` | 156 | `Web:S6853` | Asociar etiqueta a control |
| 39 | `imagenes/perfil.html` | 157 | `Web:InputWithoutLabelCheck` | Asociar etiqueta o nombre accesible |
| 40 | `imagenes/perros.html` | 51 | `Web:S6848` | Accesibilidad de elemento interactivo |
| 41 | `imagenes/perros.html` | 176 | `javascript:S7773` | Usar Number.parseFloat |
| 42 | `imagenes/salchipapas.html` | 51 | `Web:S6848` | Accesibilidad de elemento interactivo |
| 43 | `imagenes/salchipapas.html` | 176 | `javascript:S7773` | Usar Number.parseFloat |
| 44 | `imagenes/Shawarma.html` | 51 | `Web:S6848` | Accesibilidad de elemento interactivo |
| 45 | `imagenes/Shawarma.html` | 176 | `javascript:S7773` | Usar Number.parseFloat |
| 46 | `imagenes/ventas.html` | 135 | `Web:InputWithoutLabelCheck` | Asociar etiqueta o nombre accesible |
| 47 | `js/cartera.js` | 26 | `javascript:S7773` | Revisar uso de isNaN |
| 48 | `js/cartera.js` | 164 | `javascript:S7773` | Usar Number.parseFloat |
| 49 | `js/cartera.js` | 176 | `javascript:S7773` | Usar Number.parseFloat |
| 50 | `js/cartera.js` | 211 | `javascript:S7773` | Usar Number.parseFloat |
| 51 | `js/cartera.js` | 244 | `javascript:S7773` | Usar Number.parseFloat |
| 52 | `js/cartera.js` | 253 | `javascript:S7773` | Revisar uso de isNaN |
| 53 | `js/cartera.js` | 342 | `javascript:S7773` | Usar Number.parseFloat |
| 54 | `js/cartera.js` | 345 | `javascript:S7773` | Usar Number.parseFloat |
| 55 | `js/cartera.js` | 351 | `javascript:S7773` | Usar Number.parseFloat |
| 56 | `js/cartera.js` | 482 | `javascript:S7773` | Usar Number.parseFloat |
| 57 | `js/domicilios.js` | 373 | `javascript:S9383` | Gestionar promesa |
| 58 | `js/inventario.js` | 62 | `javascript:S7773` | Usar Number.parseFloat |
| 59 | `js/inventario.js` | 63 | `javascript:S7773` | Usar Number.parseFloat |
| 60 | `js/inventario.js` | 82 | `javascript:S7773` | Usar Number.parseFloat |
| 61 | `js/inventario.js` | 83 | `javascript:S7773` | Usar Number.parseFloat |
| 62 | `js/inventario.js` | 85 | `javascript:S7773` | Usar Number.parseFloat |
| 63 | `js/inventario.js` | 86 | `javascript:S7773` | Usar Number.parseFloat |
| 64 | `js/inventario.js` | 185 | `javascript:S7773` | Revisar uso de isNaN |
| 65 | `js/inventario.js` | 198 | `javascript:S7773` | Revisar uso de isNaN |
| 66 | `js/inventario.js` | 223 | `javascript:S7773` | Revisar uso de isNaN |
| 67 | `js/inventario.js` | 244 | `javascript:S7773` | Usar Number.parseFloat |
| 68 | `js/inventario.js` | 246 | `javascript:S7773` | Usar Number.parseFloat |
| 69 | `js/inventario.js` | 253 | `javascript:S7773` | Usar Number.parseInt |
| 70 | `js/inventario.js` | 255 | `javascript:S7773` | Usar Number.parseFloat |
| 71 | `js/recetas.js` | 73 | `javascript:S7773` | Usar Number.parseFloat |
| 72 | `js/recetas.js` | 74 | `javascript:S7773` | Actualizar método numérico |
| 73 | `js/recetas.js` | 81 | `javascript:S7773` | Usar Number.parseFloat |
| 74 | `js/recetas.js` | 82 | `javascript:S7773` | Actualizar método numérico |
| 75 | `js/recetas.js` | 125 | `javascript:S7773` | Usar Number.parseFloat |
| 76 | `js/recetas.js` | 290 | `javascript:S7773` | Usar Number.parseFloat |
| 77 | `js/recetas.js` | 290 | `javascript:S7773` | Usar Number.parseFloat |
| 78 | `js/recetas.js` | 297 | `javascript:S7773` | Usar Number.parseFloat |
| 79 | `js/recetas.js` | 298 | `javascript:S7773` | Usar Number.parseFloat |
| 80 | `js/recetas.js` | 299 | `javascript:S7773` | Usar Number.parseFloat |
| 81 | `js/recetas.js` | 511 | `javascript:S7773` | Usar Number.parseFloat |
| 82 | `js/recetas.js` | 595 | `javascript:S7773` | Usar Number.parseInt |
| 83 | `js/recetas.js` | 596 | `javascript:S7773` | Usar Number.parseFloat |
| 84 | `js/recetas.js` | 605 | `javascript:S7773` | Revisar uso de isNaN |
| 85 | `js/usuarios.js` | 43 | `javascript:S9383` | Gestionar promesa |
| 86 | `js/validaciones.js` | 76 | `javascript:S7773` | Usar Number.parseFloat |
| 87 | `js/validaciones.js` | 77 | `javascript:S7773` | Revisar uso de isNaN |
| 88 | `js/validaciones.js` | 233 | `javascript:S7773` | Usar Number.parseFloat |
| 89 | `js/validaciones.js` | 234 | `javascript:S7773` | Usar Number.parseFloat |
| 90 | `js/validaciones.js` | 235 | `javascript:S7773` | Usar Number.parseFloat |
| 91 | `js/validaciones.js` | 237 | `javascript:S7773` | Revisar uso de isNaN |
| 92 | `js/validaciones.js` | 268 | `javascript:S7773` | Usar Number.parseInt |
| 93 | `js/validaciones.js` | 269 | `javascript:S7773` | Usar Number.parseInt |
| 94 | `js/validaciones.js` | 273 | `javascript:S7773` | Usar Number.parseInt |
| 95 | `js/validaciones.js` | 274 | `javascript:S7773` | Usar Number.parseInt |
| 96 | `js/validaciones.js` | 282 | `javascript:S7773` | Usar Number.parseInt |
| 97 | `js/validaciones.js` | 289 | `javascript:S7773` | Usar Number.parseInt |
| 98 | `js/validaciones.js` | 302 | `javascript:S7773` | Usar Number.parseInt |
| 99 | `js/validaciones.js` | 364 | `javascript:S7773` | Usar Number.parseInt |
| 100 | `js/validaciones.js` | 373 | `javascript:S7773` | Usar Number.parseInt |
| 101 | `js/validaciones.js` | 374 | `javascript:S7773` | Usar Number.parseInt |
| 102 | `js/validaciones.js` | 382 | `javascript:S7773` | Usar Number.parseFloat |
| 103 | `js/validaciones.js` | 383 | `javascript:S7773` | Revisar uso de isNaN |
| 104 | `js/validaciones.js` | 389 | `javascript:S7773` | Usar Number.parseFloat |
| 105 | `js/validaciones.js` | 395 | `javascript:S7773` | Usar Number.parseFloat |
| 106 | `js/ventas.js` | 33 | `javascript:S7773` | Revisar uso de isNaN |
| 107 | `js/ventas.js` | 40 | `javascript:S7773` | Revisar uso de isNaN |
| 108 | `js/ventas.js` | 47 | `javascript:S7773` | Revisar uso de isNaN |
| 109 | `js/ventas.js` | 117 | `javascript:S7773` | Usar Number.parseFloat |
| 110 | `js/ventas.js` | 134 | `javascript:S7773` | Usar Number.parseFloat |
| 111 | `js/ventas.js` | 135 | `javascript:S7773` | Usar Number.parseFloat |
| 112 | `js/ventas.js` | 188 | `javascript:S7773` | Usar Number.parseFloat |
| 113 | `js/ventas.js` | 195 | `javascript:S7773` | Usar Number.parseFloat |
| 114 | `js/ventas.js` | 301 | `javascript:S7773` | Usar Number.parseFloat |
| 115 | `js/ventas.js` | 315 | `javascript:S7773` | Usar Number.parseFloat |
| 116 | `js/ventas.js` | 376 | `javascript:S7773` | Usar Number.parseFloat |
| 117 | `js/ventas.js` | 399 | `javascript:S7773` | Usar Number.parseInt |
| 118 | `js/ventas.js` | 400 | `javascript:S7773` | Usar Number.parseFloat |

### Resumen por regla

| Regla | Cantidad |
| --- | ---: |
| `javascript:S7773` | 77 |
| `Web:InputWithoutLabelCheck` | 19 |
| `Web:S6853` | 10 |
| `Web:S6848` | 10 |
| `javascript:S9383` | 2 |

## 5. Archivos incluidos en la consulta de componentes

La exportación de duplicaciones realizada a las 13:47:39 contiene 79 componentes de tipo archivo y siete directorios. La lista corresponde a esa consulta intermedia, posterior al análisis de las 13:44:46. No garantiza que los mismos archivos integraran el primer análisis o el último. La herramienta decide qué reglas y lenguajes aplicar a cada componente.

| Archivo | Lenguaje reportado |
| --- | --- |
| `.github/workflows/android-apk.yml` | yaml |
| `apariencia.html` | web |
| `arepas.html` | web |
| `backend/__init__.py` | py |
| `backend/apariencia_config.py` | py |
| `backend/archivos.py` | py |
| `backend/config.py` | py |
| `backend/db.py` | py |
| `backend/inventory_utils.py` | py |
| `backend/main.py` | py |
| `backend/routers/__init__.py` | py |
| `backend/routers/apariencia.py` | py |
| `backend/routers/bebidas.py` | py |
| `backend/routers/cartera.py` | py |
| `backend/routers/domicilios.py` | py |
| `backend/routers/inventario.py` | py |
| `backend/routers/proveedores.py` | py |
| `backend/routers/recetas.py` | py |
| `backend/routers/usuarios.py` | py |
| `backend/routers/ventas.py` | py |
| `backend/security.py` | py |
| `bebidas.html` | web |
| `capacitor.config.js` | js |
| `cartera.html` | web |
| `clubhouse.html` | web |
| `domicilios.html` | web |
| `gestion-bebidas.html` | web |
| `hamburguesas.html` | web |
| `imagenes/arepas.html` | web |
| `imagenes/bebidas.html` | web |
| `imagenes/cartera.html` | web |
| `imagenes/clubhouse.html` | web |
| `imagenes/domicilios.html` | web |
| `imagenes/hamburguesas.html` | web |
| `imagenes/indexcliente.html` | web |
| `imagenes/Iniciar sesion.html` | web |
| `imagenes/inventario.html` | web |
| `imagenes/marcacliente.html` | web |
| `imagenes/perfil.html` | web |
| `imagenes/perros.html` | web |
| `imagenes/recetas.html` | web |
| `imagenes/salchipapas.html` | web |
| `imagenes/Shawarma.html` | web |
| `imagenes/styles.css` | css |
| `imagenes/ventas.html` | web |
| `indexcliente.html` | web |
| `Iniciar sesion.html` | web |
| `inventario.html` | web |
| `js/apariencia.js` | js |
| `js/api-config.js` | js |
| `js/app.js` | js |
| `js/bebidas.js` | js |
| `js/carrito.js` | js |
| `js/cartera.js` | js |
| `js/catalogo.js` | js |
| `js/catalogo-imagenes.js` | js |
| `js/domicilios.js` | js |
| `js/inventario.js` | js |
| `js/perfil.js` | js |
| `js/recetas.js` | js |
| `js/usuarios.js` | js |
| `js/validaciones.js` | js |
| `js/ventas.js` | js |
| `marcacliente.html` | web |
| `perfil.html` | web |
| `perfilcliente.html` | web |
| `perros.html` | web |
| `recetas.html` | web |
| `salchipapas.html` | web |
| `scripts/build-mobile.mjs` | js |
| `scripts/mobile-env.cjs` | js |
| `Shawarma.html` | web |
| `SQL/actualizacion_2026_10.sql` | plsql |
| `SQL/actualizacion_mysql8.sql` | plsql |
| `SQL/ordersync.sql` | plsql |
| `SQL/ordersync_cloud.sql` | plsql |
| `styles.css` | css |
| `usuarios.html` | web |
| `ventas.html` | web |

## 6. Alcance, pruebas y documentación pendiente

- `sonar-project.properties` excluye determinadas carpetas, entre ellas `imagenes/`, `SQL/` y `scripts/`. El análisis automático incluyó componentes de esas rutas. Debe verificarse la configuración efectiva antes de afirmar que ambos mecanismos usan el mismo alcance.
- No se dispone de las listas individuales de cada escaneo histórico ni de evidencia suficiente para asociar cada reducción de conteo con un arreglo individual. Las eliminaciones y los cambios de alcance también afectan las comparaciones.
- Se registraron comprobaciones de sintaxis JavaScript y comparación del contenido de las cabeceras. Permanecen pendientes las pruebas funcionales y de accesibilidad en navegador.
- Antes de compartir los JSON originales, deben revisarse porque el detalle puede contener nombres de usuario, identificadores o correos. Este anexo omite esos datos.
- La exportación final utilizada en este anexo es del 20 de diciembre de 2026. Cualquier análisis posterior debe consultarse por separado.

## 7. Fuentes de evidencia

1. `sonar-historial.json` — revisiones, fechas y métricas de los tres primeros análisis.
2. `sonar-estadisticas.json` — historial de seis mediciones y estado del Quality Gate en la consulta final.
3. `sonar-resultados.json` — inventario intermedio de 118 hallazgos.
4. `sonar-duplicaciones.json` y `sonar-bloques-duplicados.json` — componentes y bloques de duplicación de una etapa intermedia.
5. `REGISTRO_CORRECCIONES_SONAR.md` — correcciones y verificaciones registradas.
6. Historial local de Git — commits y archivos modificados.
