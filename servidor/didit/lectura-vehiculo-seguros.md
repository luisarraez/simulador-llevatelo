# Títulos e integración de seguros (Aliados y Centro de Gestión)

**Estado de esta rama:** funciones de dominio preparadas y pruebas aisladas. No está conectada al flujo desplegado. No modifica Dashmin ni el portal de clientes; no contiene datos, títulos ni pólizas reales.

## 1. Vinculación del vehículo
Se aplica a usado y 0 km con título. Nuevo con certificado en blanco es una rama distinta de captura de datos; el resto del proceso permanece igual.

1. Elegir inventario o crear ficha, y elegir tipo de registro.
2. Para vehículo con título, exigir PDF digital (no fotografía, escaneo ni OCR). Validar bytes, MIME y tamaño en el servidor; extraer texto nativo con un lector PDF auditado. No confiar en indicadores enviados por el navegador. Comprobar estructura INTT, bloques repetidos y consistencia. La presencia de texto no prueba autenticidad: verificar firma/QR o registro oficial cuando esté disponible. Si no se puede validar el origen digital, mantener pendiente.
3. Mostrar datos extraídos y permitir completar los no presentes: precio, kilometraje, transmisión, tracción, ubicación exacta y contacto GPS. En inventario, cotejar identificadores; no sobreescribir ficha ante discrepancia. 
4. Guardar el título privado dentro del expediente; mantener su versión y huella. Datos registrales del titular bloqueados; añadir correo, teléfono, cédula/RIF y, para jurídico, nombre/cédula/cargo/facultad del firmante y recaudos de representación aplicables. Tomar documentos ya previstos en el catálogo y validarlos según el proceso de Legal. Una inconsistencia no activa cotización.
5. Solo al quedar completa la vinculación, emitir tarea de Administración y correo de aviso una sola vez. El concesionario no necesita ver proveedores internos.

## 2. Datos para cotizar seguros
Reutilizar el expediente y evitar pedir dos veces: identidad, nacimiento, sexo, ocupación, teléfono, correo, estado/ciudad y dirección de residencia. No usar datos adicionales del seguro para la decisión de crédito. Confirmar campos específicos con aseguradora (p. ej., beneficiario, cobertura, suma asegurada). Completar en Aliados, sin cambiar portal de clientes ni reabrir solicitudes históricas de forma masiva. 
Del vehículo reutilizar marca, modelo, versión, año, condición, valor, placa, VIN, serial de motor, color, clase, carrocería, uso, asientos, carga, transmisión, tracción y combustible.
Generar un descargable privado con únicamente estos datos de cotización. Administración tiene dos espacios para PDF, vida y vehículo.

## 3. Lectura de primas y tabla
- Determinar importe exigible, moneda y periodicidad. No confundir suma asegurada con prima ni sumar copias de un mismo recibo. Si únicamente aparece prima sin impuestos y el impuesto depende del medio de pago, no inventar total.
- Conservar el PDF y evidencia del importe y comprobar en cada cotización que corresponde a esta solicitud y este vehículo. Un documento de otro expediente nunca puede usarse como cotización real.
- Si el formato no es reconocido, el piloto Document AI/Gemini del servidor puede extraer candidatos estructurados, sujetos a validación determinista de importes, moneda, periodicidad, identidad y evidencia. Ante discrepancia, generar tarea de Administración para completar o corregir la información.
- Recalcular con la misma fórmula del simulador, seguro de primer año en inicial y prorrateo de los restantes. Mantener intactos capital, plazo, tasa, comisiones y demás gastos. Reconstruir una tabla base autorizada con el motor vigente; si el vehículo seleccionado altera precio o monto aprobado, requerir validación antes de publicar.
- Si excede capacidad aprobada o hay diferencias, tarea de Crédito; jamás aprobar/rechazar automáticamente por dato no confirmado.
- Publicar nueva versión de tabla y notificar a cliente/concesionario de manera idempotente solo cuando ambas cotizaciones y cálculo estén validados. Pago de seguros es tarea separada luego de aceptación de la tabla y confirmación de inicial. Ningún pago automático.

## Antes del despliegue
Conectar lector PDF nativo en el backend privado y verificar el filtro de escaneos con archivos binarios reales/ficticios. Conectar formularios, reglas de almacenamiento, estado de C04/C05, correo y la generación de tabla versionada. Probar ambos orígenes (inventario/creación), titular natural/jurídico y rechazo de escaneo. Probar con expediente UAT y archivos ficticios correspondientes, validar tareas, dos cotizaciones y correos en modo prueba. No desplegar estas funciones aisladas como si el flujo estuviera listo.
