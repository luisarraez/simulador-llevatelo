# Revisión contable (servidor)

Lee la hoja contable de Llévatelo (Google Sheets) y la refleja en el Centro de Gestión (Firestore, proyecto `llevatelo-aliados`).

## Cómo corre

- Se lanza desde `.github/workflows/revision-drive.yml` en GitHub Actions.
  - Sola, cada hora de 7:13 a 21:13, hora de Venezuela.
  - A mano: Actions → Revisión del Drive → Run workflow.
- Para entrar a Google no usa claves guardadas. GitHub se autentica con Workload Identity Federation (grupo `github`, proveedor `github`), y solo lo puede hacer este repositorio desde la rama `main`. Con eso actúa como la cuenta de servicio `revision-drive@llevatelo-aliados.iam.gserviceaccount.com`.
- Permisos de esa cuenta:
  - rol "Usuario de Cloud Datastore" en el proyecto;
  - lector de la hoja contable.
- La configuración no está en este repositorio, que es público. Va en el secreto cifrado del repositorio `REVISION_CFG` (JSON) o, si no está, en Firestore, en `cyc_tec/config`:
  - `hoja`: id de la hoja;
  - `baseVegas`: línea base por crédito;
  - `cuentas`: `{ "nombre en la plataforma": "patrón en CAJA Y BANCO" }`.
- No usa dependencias: llama a las API REST de Sheets y Firestore con `fetch` (Node 22).

## Modos

- `preview` (por defecto): no cambia créditos ni pagos. Guarda el plan en `cyc_tec/revision_drive`, que se ve en el Centro de Gestión, módulo **Tecnología**.
- `live`: aplica el plan y deja el resumen en `cyc_config/drive`, que se ve en el dashboard de Cobranza. Se activa con la variable de repositorio `REVISION_DRIVE_MODO=live`. También se puede lanzar a mano en modo `live`.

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

## Seguridad

El repositorio es público, y por eso también lo son los registros de Actions. El programa solo imprime conteos. El detalle queda en Firestore, protegido por las reglas: `cyc_tec` solo lo leen los superadministradores y quien tenga el módulo Tecnología. Aquí no van datos de clientes, montos, cuentas bancarias ni identificadores de la hoja.

## Probar la lógica localmente

`logica.mjs` es pura. Recibe las pestañas como `{titulo: filas[][]}` (los `formattedValue` de `spreadsheets.get`), los documentos de la plataforma y la configuración, y devuelve el plan.
