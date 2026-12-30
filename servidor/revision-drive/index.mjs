// Función programada de Firebase: corre la revisión contable cada hora, de 7:13 a 21:13, hora de Venezuela.
// Actúa como la cuenta de servicio revision-drive@…, con el token que Google le da a la función (sin claves guardadas).
import { onSchedule } from 'firebase-functions/v2/scheduler';
import './alq-core.js'; // copia de alquiler/alq-core.js que hace firebase.json antes de publicar
import { revisar } from './revision.mjs';

// 'preview' no toca créditos ni pagos. 'live' aplica los cambios.
const MODO = 'preview';
const SCOPES = ['datastore', 'spreadsheets.readonly', 'cloud-platform'].map(s => 'https://www.googleapis.com/auth/' + s).join(',');

async function token() {
  const r = await fetch('http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token?scopes=' + encodeURIComponent(SCOPES), { headers: { 'Metadata-Flavor': 'Google' } });
  if (!r.ok) throw new Error('Google no dio el token de la función: HTTP ' + r.status);
  return (await r.json()).access_token;
}

export const revisionContable = onSchedule({
  schedule: '13 7-21 * * *', timeZone: 'America/Caracas', region: 'us-central1',
  serviceAccount: 'revision-drive@llevatelo-aliados.iam.gserviceaccount.com',
  memory: '512MiB', timeoutSeconds: 300, maxInstances: 1, retryCount: 0
}, async () => { await revisar({ token: await token(), modo: MODO }); });
