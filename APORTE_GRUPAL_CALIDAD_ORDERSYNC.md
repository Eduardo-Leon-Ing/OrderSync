# Aportes para el Capítulo 2 — OrderSync

**Alcance de este aporte:** análisis de proceso del apartado 2.1, abordaje de normas ISO del apartado 2.3 y reporte métrico del apartado 2.4. El texto está preparado para integrarse al documento grupal. Las referencias al final deberán ajustarse a la numeración definitiva de todo el trabajo y al formato IEEE exigido en la asignatura.

## 2.1. Análisis de proceso

### Punto de partida y forma de construcción

OrderSync parte de un programa ya construido y posteriormente modificado. El historial de Git registra la migración a un backend en Python con FastAPI en el commit `8fd22d2`, una integración desde la rama `develop` en `b2782e4` y cambios orientados a la aplicación móvil en `3c5c220` y `f738110`. El repositorio actual contiene código Python, JavaScript, HTML y CSS, además de scripts de base de datos y configuración móvil [5].

Para evaluar la calidad del proceso de construcción se revisaron el historial de cambios, la organización del código, la documentación y los resultados de SonarQube Cloud. La estructura del backend separa las rutas y algunas funciones de seguridad en módulos, lo que favorece la identificación de responsabilidades. El repositorio conserva guías de instalación y despliegue, entre ellas `README.md`, `backend/README.md` y `MOBILE_APK.md` [5].

Estas evidencias muestran uso de control de versiones, modularización y documentación técnica. Por sí solas no permiten reconstruir todas las decisiones del desarrollo original ni demostrar que existiera un proceso formal de calidad durante todas sus etapas.

### Diagnóstico inicial del código existente

El primer análisis disponible en el historial de SonarCloud, asociado al commit `fd66694`, registró 327 hallazgos por tipo [6]:

| Tipo | Cantidad inicial | Significado en el análisis |
| --- | ---: | --- |
| Bugs | 129 | Problemas que la herramienta clasificó como posibles fallos de funcionamiento. |
| Vulnerabilidades | 6 | Hallazgos que la herramienta clasificó como riesgos de seguridad. |
| Code smells | 192 | Problemas de mantenibilidad o prácticas que requieren revisión. |
| **Total** | **327** | **Suma de las tres categorías reportadas.** |

La duplicación total fue de 14,0 % en ese análisis [6]. La revisión posterior encontró, entre otros asuntos, llamadas asíncronas señaladas por falta de manejo, formularios con problemas de asociación de etiquetas, llamadas numéricas que requerían actualización y bloques repetidos entre páginas. El diagnóstico inicial mostró la necesidad de complementar la construcción del producto con revisiones sistemáticas y seguimiento de las correcciones.

### Plan de corrección y seguimiento

El trabajo se organizó en etapas según la información que se pudo verificar en los commits y exportaciones:

1. **Atención inicial.** Se realizaron cambios en el backend, el flujo de compilación Android, JavaScript y formularios. También se eliminaron archivos PHP heredados. Los cambios quedaron registrados en el commit `5848ef9`.
2. **Reducción de duplicación.** Se extrajo lógica compartida del catálogo en `js/catalogo.js`, registrada en `6a7ba3a`. En ese momento se descargó un inventario intermedio de 118 hallazgos abiertos [8].
3. **Corrección de los 118 hallazgos intermedios.** El inventario identificó 77 hallazgos de llamadas numéricas, 39 de accesibilidad HTML y 2 relacionados con promesas. Se actualizaron las llamadas señaladas, se asociaron etiquetas y nombres accesibles, se añadió soporte de teclado y se revisaron las llamadas asíncronas. Los cambios se registraron en `83fb4c7` [5], [8].
4. **Correcciones adicionales y nuevo control.** Un análisis posterior reportó dos problemas adicionales en `js/recetas.js` y una duplicación de 5,3 % en código nuevo. Se cambiaron las dos llamadas señaladas y se extrajo otra función repetida del catálogo en `828eff6`. El análisis siguiente mostró cero hallazgos abiertos, pero la duplicación en código nuevo seguía en 4,8 %, por encima del límite del 3 % [5], [7].
5. **Corrección de duplicación y consulta final.** Se examinó el detalle de los bloques duplicados y se extrajo la cabecera compartida de siete páginas históricas del menú en `8de005f`. La última consulta reportó cero hallazgos abiertos, Quality Gate aprobado y 2,6 % de duplicación en código nuevo [5], [7].

Se comprobó la sintaxis de los archivos JavaScript modificados y de los bloques de código de las páginas HTML revisadas. También se comparó el contenido de las cabeceras generadas con sus versiones anteriores. No se dispone de resultados documentados de una campaña funcional completa ni de pruebas de accesibilidad en navegador.

### Interpretación de la evolución de 327 a 0

La comparación de 327 hallazgos iniciales con cero abiertos en la última consulta describe los resultados agregados informados por SonarCloud. Las exportaciones disponibles permiten verificar los conteos y conservar el detalle de los 118 hallazgos de la etapa intermedia, pero no contienen el listado completo ni la historia individual de los 327 iniciales. Por ello, no es posible demostrar con la evidencia disponible que cada uno de esos 327 se cerró por una corrección individual.

La comparación también está condicionada por cambios en los archivos y por el alcance del análisis. El archivo local `sonar-project.properties` excluye carpetas que aparecen en los resultados del análisis automático. El dato de cero hallazgos abiertos se limita al alcance y las reglas de la última consulta. No demuestra que el producto esté libre de fallos ni sustituye las pruebas funcionales.

En conjunto, la evidencia permite identificar un proceso de mejora con control de versiones, diagnóstico estático, correcciones y reanálisis. Como oportunidades pendientes se identifican la confirmación del alcance de SonarCloud, la documentación de pruebas y resultados, la medición de cobertura y el seguimiento de requisitos y responsables.
## 2.3. Abordaje de normas ISO

La revisión relaciona prácticas y evidencias del proyecto con el propósito de las normas. Los resultados son una aproximación académica a sus lineamientos y no constituyen una certificación ni una auditoría completa de cumplimiento organizacional.

### 2.3.1. ISO 9001 — gestión de la calidad en el proceso

ISO 9001 establece requisitos para un sistema de gestión de la calidad [1]. En OrderSync se identificaron prácticas relacionadas con la documentación, el control de cambios y la mejora continua.

| Lineamiento abordado | Evidencia en el proyecto | Evaluación |
| --- | --- | --- |
| Control y trazabilidad de cambios | Historial de Git y commits que registran correcciones [5]. | Aplicado en el código revisado. |
| Información documentada | Archivos README y `REGISTRO_CORRECCIONES_SONAR.md` [5]. | Existe documentación técnica y un registro de correcciones. |
| Seguimiento y mejora | Escaneos sucesivos y reporte final de SonarCloud [6], [7]. | Se observa un ciclo de detección, corrección y revisión. |
| Gestión formal de la calidad | No se identificó evidencia suficiente de auditorías internas, revisión por la dirección o responsables de calidad. | Pendiente de evaluar con el grupo u organización responsable. |

### 2.3.2. ISO/IEC 27001 — seguridad de la información

ISO/IEC 27001 aborda la gestión de la seguridad de la información mediante un sistema basado en riesgos [2]. Se revisaron las siguientes evidencias técnicas.

| Lineamiento abordado | Evidencia en el proyecto | Evaluación |
| --- | --- | --- |
| Autenticación y protección de contraseñas | `backend/security.py` utiliza bcrypt e incluye verificación de contraseñas heredadas [5]. | Implementación identificada en el código. Falta documentar pruebas de autenticación y migración. |
| Control de acceso | `requiere_sesion` y `requiere_rol` en `backend/security.py` [5]. | Implementación identificada. Falta probar accesos permitidos y denegados por rol. |
| Gestión de secretos | `backend/config.py` valida condiciones de configuración de `SECRET_KEY` y HTTPS [5]. | Se requiere verificar la configuración real, acceso y rotación de secretos en cada ambiente. |
| Detección de vulnerabilidades | La última consulta de SonarCloud reportó cero vulnerabilidades abiertas [7]. | Resultado del análisis estático, que debe complementarse con otras verificaciones de seguridad. |
| Gestión de riesgos | No se encontró una evaluación formal en las evidencias revisadas. | Pendiente de documentar activos, riesgos, incidentes y responsables. |

### 2.3.3. ISO/IEC 25010 — calidad del producto software

ISO/IEC 25010 define un modelo de calidad del producto que sirve como referencia para especificar y evaluar características del software [3]. Se examinaron las siguientes características a partir de las evidencias disponibles.

| Característica | Evidencia en OrderSync | Evaluación pendiente |
| --- | --- | --- |
| Adecuación funcional | El repositorio contiene módulos de ventas, inventario, domicilios y usuarios [5]. | Verificar que cada función cumpla sus requisitos mediante casos de prueba. |
| Fiabilidad | El último análisis estático reportó cero bugs abiertos [7]. | Probar fallos de red, recuperación, concurrencia y comportamiento del sistema. |
| Seguridad | Existen implementaciones de contraseñas y roles en el backend [5]. | Ejecutar pruebas de autenticación, autorización y manejo de sesiones. |
| Mantenibilidad | El código está modularizado y se extrajeron funciones repetidas de catálogo y cabecera [5]. | Medir complejidad y evaluar cambios futuros. |
| Capacidad de interacción | Se corrigieron etiquetas y controles de teclado señalados por SonarCloud [5]. | Ejecutar pruebas de accesibilidad en navegador y con tecnologías de apoyo. |

Las características anteriores fueron seleccionadas por su relación con las evidencias revisadas. No se calificó la totalidad del modelo de calidad.

### 2.3.4. ISO/IEC/IEEE 29119 — pruebas de software

La serie ISO/IEC/IEEE 29119 orienta las actividades de pruebas. Su parte 2 describe procesos para gobernar, gestionar e implementar las pruebas [4]. En el proyecto se ejecutaron análisis estáticos y comprobaciones de sintaxis JavaScript. También se verificó la equivalencia del contenido de las cabeceras extraídas [5].

No se dispone de resultados documentados de una campaña funcional completa ni de una cifra de cobertura de pruebas en la exportación de SonarCloud. Se propone registrar los siguientes casos antes de concluir la evaluación.

| Caso | Resultado esperado | Estado |
| --- | --- | --- |
| Inicio de sesión con datos válidos e inválidos | Acceso permitido o rechazado según corresponda. | Pendiente de ejecutar y registrar. |
| Acceso a funciones administrativas por distintos roles | Solo los roles autorizados pueden ejecutar la operación. | Pendiente de ejecutar y registrar. |
| Registro de venta e impacto en inventario | Los valores de venta y existencias coinciden con las reglas esperadas. | Pendiente de ejecutar y registrar. |
| Navegación por teclado de los formularios corregidos | Los controles reciben foco y se pueden identificar y activar. | Pendiente de ejecutar y registrar. |
| Cabeceras de las páginas de menú modificadas | La navegación, el carrito y el catálogo funcionan con JavaScript habilitado. | Pendiente de ejecutar y registrar. |

Para cada prueba se deben conservar la fecha, el entorno, los datos de entrada, el resultado esperado, el resultado observado y la evidencia correspondiente.

## 2.4. Reporte métrico

Las métricas siguientes se obtuvieron del historial de Git y de las exportaciones de SonarCloud [5]–[7]. La consulta final se realizó el 20 de diciembre de 2026 a las 13:53:45, hora de Bogotá. El primer y el último análisis registrados en el historial de métricas ocurrieron el mismo día.

### 2.4.1. Métricas de proyecto

| Indicador | Resultado | Interpretación |
| --- | --- | --- |
| Tiempo transcurrido entre el primer y último análisis registrados | 1 hora, 58 minutos y 6 segundos | Intervalo de reloj entre las 11:54:04 y las 13:52:10, hora de Bogotá. No representa horas efectivas de trabajo ni la duración total del proyecto. |
| Etapas principales de cambio identificadas | 5 commits | Commits `5848ef9`, `6a7ba3a`, `83fb4c7`, `828eff6` y `8de005f`. Es un conteo de cambios identificados, no una medida de productividad. |
| Avance de cierre de hallazgos reportados | De 327 iniciales a 0 abiertos en la última consulta | Variación agregada del 100 %. No equivale al avance total del proyecto y no demuestra el cierre individual de cada hallazgo original. |
| Cumplimiento de planificación | No disponible | No se cuenta con cronograma, fechas comprometidas ni registro de esfuerzo del grupo para calcularlo. |

### 2.4.2. Métricas de proceso

| Indicador | Resultado | Evidencia o limitación |
| --- | ---: | --- |
| Hallazgos de la primera medición disponible | 327 | Suma de 129 bugs, 6 vulnerabilidades y 192 code smells [6]. |
| Hallazgos abiertos en una etapa intermedia | 118 | Inventario exportado antes de las correcciones posteriores [8]. |
| Hallazgos abiertos después de la primera ronda del inventario intermedio | 2 | La exportación histórica registra 2 code smells en el análisis de las 13:35:05 [7]. |
| Hallazgos abiertos en la consulta final | 0 | La última consulta de SonarCloud reportó cero abiertos [7]. |
| Cobertura de pruebas | Sin dato | La métrica consultada no tiene valor. No debe interpretarse como 0 % de cobertura. |
| Defectos detectados por fase de desarrollo | No disponible | No existe una clasificación histórica verificable por fase de requisitos, diseño, construcción o pruebas. Las cifras anteriores corresponden a momentos de análisis, no a esas fases. |

### 2.4.3. Métricas de producto

| Indicador | Primera medición | Última medición | Interpretación |
| --- | ---: | ---: | --- |
| Bugs | 129 | 0 | Conteo reportado por SonarCloud [6], [7]. |
| Vulnerabilidades | 6 | 0 | Conteo reportado por SonarCloud [6], [7]. |
| Code smells | 192 | 0 | Indicador de problemas de mantenibilidad detectados por las reglas aplicadas [6], [7]. |
| Duplicación total del código analizado | 14,0 % | 9,1 % | Disminución de 4,9 puntos porcentuales. |
| Duplicación en código nuevo | Sin dato de línea base | 2,6 % | Cumple el límite configurado de 3 % en la consulta final [7]. |
| Complejidad del código | No disponible | No disponible | No se descargó una métrica de complejidad verificable. |
| Densidad de fallos | No disponible | No disponible | No se cuenta con un denominador y definición consistentes para calcularla. |

Las comparaciones deben leerse con precaución. El archivo local `sonar-project.properties` excluye algunas carpetas que sí aparecen en los resultados del análisis automático. Además, se eliminaron o modificaron archivos durante el proceso. Por tanto, el cambio de cifras refleja el resultado de los análisis disponibles y no demuestra por sí solo que todos los hallazgos iniciales se resolvieran mediante correcciones individuales.

### 2.4.4. Informe detallado de los escaneos

El archivo [ANEXO_ESCANEOS_SONARCLOUD.md](ANEXO_ESCANEOS_SONARCLOUD.md) complementa este reporte con los seis análisis históricos disponibles, la relación de sus métricas, un inventario individual de 118 hallazgos intermedios y la lista de 79 archivos incluidos en una consulta de componentes. El anexo también precisa las correcciones registradas y las limitaciones para reconstruir los 327 hallazgos iniciales.

Los resultados documentados corresponden a las exportaciones disponibles del 20 de diciembre de 2026. Si se realizan análisis posteriores, se debe actualizar la evidencia y este reporte.
## Referencias para integrar al documento grupal

[1] ISO, “ISO 9001:2026 — Quality management systems — Requirements.” [En línea]. Disponible en: https://www.iso.org/standard/9001. [Consultado: 20-dic-2026].

[2] ISO, “ISO/IEC 27001:2022 — Information security management systems.” [En línea]. Disponible en: https://www.iso.org/standard/27001. [Consultado: 20-dic-2026].

[3] ISO, “ISO/IEC 25010:2023 — Product quality model.” [En línea]. Disponible en: https://www.iso.org/standard/78176.html. [Consultado: 20-dic-2026].

[4] ISO, “ISO/IEC/IEEE 29119-2:2021 — Software testing — Part 2: Test processes.” [En línea]. Disponible en: https://www.iso.org/standard/79428.html. [Consultado: 20-dic-2026].

[5] OrderSync, repositorio e historial de Git, documentos de proyecto y registro de correcciones. Evidencia local consultada el 20-dic-2026.

[6] OrderSync, `sonar-historial.json`, exportación del historial inicial de SonarQube Cloud, 20-dic-2026.

[7] OrderSync, `sonar-estadisticas.json`, exportación de Quality Gate, historial y hallazgos, 20-dic-2026.

[8] OrderSync, `sonar-resultados.json`, exportación del inventario intermedio de 118 hallazgos, 20-dic-2026.
