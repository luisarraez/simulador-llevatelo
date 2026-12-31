# Revisión contable (servidor)

Lee la hoja contable de Llévatelo (Google Sheets) y la refleja en el Centro de Gestión (Firestore, proyecto `llevatelo-aliados`).

## Cómo corre

- Es la función programada `revisionContable` de Firebase (`index.mjs`), cada hora de 7:13 a 21:13, hora de Venezuela.
- A mano: Google Cloud → Cloud Scheduler → `firebase-schedule-revisionContable-us-central1` → Forzar ejecución.
- Se publica desde Cloud Shell con `bash servidor/publicar.sh todo`. Antes de publicar se copia aquí `alquiler/alq-core.js`.
- No usa claves guardadas: corre como la cuenta de servicio `revision-drive@llevatelo-aliados.iam.gserviceaccount.com`.
- Permisos de esa cuenta:
  - rol "Usuario de Cloud Datastore" en el proyecto;
  - lector de la hoja contable;
  - editor de la hoja de datos de clientes del equipo.
- La configuración no está en este repositorio, que es público. Vive en Firestore, en `cyc_tec/config`:
  - `hoja`: id de la hoja;
  - `hojaEquipo`: id de la hoja de datos de clientes del equipo;
  - `baseVegas`: línea base por crédito;
  - `cuentas`: `{ "nombre en la plataforma": "patrón en CAJA Y BANCO" }`.

## Modos

- `live` (activo desde el 30/12/2026): aplica el plan y deja el resumen en `cyc_config/drive`, que se ve en el dashboard de Cobranza. También guarda el detalle en `cyc_tec/revision_drive`.
- `preview`: no cambia créditos ni pagos. Solo guarda el plan en `cyc_tec/revision_drive`, que se ve en el módulo **Tecnología**. Se elige con `MODO` en `index.mjs` y volviendo a publicar.

Un crédito cargado solo, sin plan de cuotas ni pagos, sigue el saldo contable hasta que se le define el plan.

## Flota y partidas de alquiler

En los dos modos, el programa también copia a `alq_config/flota` los vehículos del inventario del balance general (en reacondicionamiento, listos para la venta y en tránsito), sin costos. Es la flota del módulo **Alquiler**. La lectura está en `alquiler/alq-core.js` (`flotaDe`), la misma que usa el Centro de Gestión. Si la lectura sale vacía o con menos de la mitad de los carros, se conserva la anterior.

También copia a `alq_config/partidas` las filas con acción `ALQUILER` de RESULTADOS, con el ingreso de CAJA Y BANCO donde entró el dinero (`partidasDe`). Administración las usa para conciliar las órdenes.

## Reglas

1. Un pago registrado en la hoja contable ya está conciliado. Queda con `historico:true` y el monto contable.
2. Nunca se inventa un pago. Solo cuenta una fila de pago de la hoja:
   - Llévatelo: filas de abono del bloque en CUENTAS POR COBRAR. Si hay un movimiento del cliente en CAJA Y BANCO dentro de ±3 días, el monto es el de CAJA Y BANCO.
   - Vegas: lo nuevo en la columna "Pago real" de la tabla `Vnn`, comparado contra la línea base.
3. Ante la duda no se cambia nada y queda como aviso o incongruencia. Ejemplos:
   - montos distintos entre la hoja y lo reportado por cobranza;
   - deuda que no cuadra;
   - pagos de más de $20.000.

## Hoja del equipo

En modo `live`, los créditos que no estén en la hoja de datos de clientes se agregan solos debajo de la última fila, en "Datos por cliente" y en "Valores en la plataforma" (`equipo.mjs`). Nunca se toca una fila con datos, salvo el monto financiado de un crédito sin plan cuando cambia en contabilidad y nadie lo editó.

Lo que el equipo escribe en "Datos por cliente" pasa a la ficha del crédito (`cambiosEquipo`). Un cambio es una celda llena y distinta de su copia en "Valores en la plataforma". Una celda vacía no borra nada, la cuota no se cambia desde la hoja y un dato con formato inválido no se carga: queda el aviso en la columna T. Cada dato cargado se anota en "Registro de cargas".

## Seguridad

El repositorio es público. El programa solo imprime conteos en el registro. El detalle queda en Firestore, protegido por las reglas: `cyc_tec` solo lo leen los superadministradores y quien tenga el módulo Tecnología. Aquí no van datos de clientes, montos, cuentas bancarias ni identificadores de la hoja.

## Probar la lógica localmente

`logica.mjs` es pura. Recibe las pestañas como `{titulo: filas[][]}` (los `formattedValue` de `spreadsheets.get`), los documentos de la plataforma y la configuración, y devuelve el plan.
