// Función programada: cada 30 minutos lee los estados de verificación de Didit por API y los deja en el análisis de solicitudes.
// La clave de la API vive en Secret Manager (DIDIT_API_KEY); no está en el código.
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { defineSecret } from 'firebase-functions/params';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { sincronizar } from './logica.mjs';

const DIDIT_API_KEY = defineSecret('DIDIT_API_KEY');
initializeApp();

export const diditEstados = onSchedule({
  schedule: 'every 30 minutes', timeZone: 'America/Caracas', region: 'us-central1',
  secrets: [DIDIT_API_KEY], memory: '256MiB', timeoutSeconds: 300, maxInstances: 1, retryCount: 0
}, async () => { await sincronizar(DIDIT_API_KEY.value(), getFirestore()); });
