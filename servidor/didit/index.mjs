// Tiempo real: Didit avisa cada cambio por webhook (diditWebhook) y se refleja al instante en el Centro de Gestión.
// Respaldo: cada 30 minutos se leen los estados de verificación de Didit por API y los deja en el análisis de solicitudes.
// La clave de la API vive en Secret Manager (DIDIT_API_KEY); no está en el código.
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { onRequest } from 'firebase-functions/v2/https';
import { defineSecret } from 'firebase-functions/params';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { sincronizar, firmaValida, aplicarWebhook } from './logica.mjs';

const DIDIT_API_KEY = defineSecret('DIDIT_API_KEY');
const DIDIT_WEBHOOK_SECRET = defineSecret('DIDIT_WEBHOOK_SECRET');
initializeApp();

export const diditEstados = onSchedule({
  schedule: 'every 30 minutes', timeZone: 'America/Caracas', region: 'us-central1',
  secrets: [DIDIT_API_KEY, DIDIT_WEBHOOK_SECRET], memory: '256MiB', timeoutSeconds: 300, maxInstances: 1, retryCount: 0
}, async () => { await sincronizar(DIDIT_API_KEY.value(), getFirestore(), { otra: DIDIT_WEBHOOK_SECRET.value() }); });

/* aviso de Didit: se verifica la firma con la clave del destino (DIDIT_WEBHOOK_SECRET) y se aplica al instante */
export const diditWebhook = onRequest({ region: 'us-central1', secrets: [DIDIT_WEBHOOK_SECRET], memory: '256MiB', timeoutSeconds: 30, maxInstances: 5, invoker: 'public' }, async (req, res) => {
  if (req.method !== 'POST') { res.status(405).send('Método no permitido'); return; }
  if (!firmaValida(req.rawBody, req.headers, DIDIT_WEBHOOK_SECRET.value())) { res.status(401).send('Firma no válida'); return; }
  try { const r = await aplicarWebhook(req.body, getFirestore()); res.status(200).json(r); }
  catch (e) { console.error('Webhook Didit', e); res.status(500).send('Error'); }
});
