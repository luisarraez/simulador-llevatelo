// Una sola vez: copia el secreto REVISION_CFG a cyc_tec/config. No imprime su contenido.
import { revisar, escribir, leerDoc } from './revision.mjs';
import '../../alquiler/alq-core.js';
const cfg = JSON.parse(process.env.CFG);
await revisar({ token: process.env.TOKEN, modo: 'preview', cfg });
await escribir('cyc_tec/config', cfg, { merge: false });
const v = await leerDoc('cyc_tec/config');
const orden = x => JSON.stringify(x, (k, y) => y && typeof y === 'object' && !Array.isArray(y) ? Object.fromEntries(Object.entries(y).sort()) : y);
if (orden(v) !== orden(cfg)) throw new Error('La copia no coincide');
console.log('Configuración copiada y comprobada');
