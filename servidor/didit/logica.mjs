// Estados de la verificación de identidad (Didit) para el Centro de Gestión.
// Lee las sesiones por la API de Didit (GET /v3/sessions, clave con read:sessions) y deja:
//  - en cada solicitud de cyc_analisis que coincide, el campo didit con su última sesión;
//  - en cyc_analisis/_didit, el conteo por estado y la lista de sesiones de los últimos 30 días.
// No guarda fotos ni datos del documento: solo estado, fecha, número de sesión, alertas y coincidencias AML.

export const ESTADOS = {
  'Approved': ['aprobada', 'Aprobada'],
  'In Progress': ['en_curso', 'En curso'],
  'Not Started': ['sin_iniciar', 'Sin iniciar'],
  'In Review': ['en_revision', 'En revisión'],
  'Resubmitted': ['en_revision', 'En revisión'],
  'Declined': ['rechazada', 'Rechazada'],
  'Abandoned': ['abandonada', 'Abandonada o vencida'],
  'Expired': ['abandonada', 'Abandonada o vencida'],
  'Kyc Expired': ['doc_vencido', 'Documento vencido']
};
const estadoDe = s => ESTADOS[s] || ['otro', s || 'Sin estado'];
const digitos = s => String(s == null ? '' : s).replace(/\D/g, '');
const norm = s => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z\s]/g, ' ').replace(/\s+/g, ' ').trim();
/* mismo conjunto de palabras del nombre (el orden puede variar entre dashmin y Didit) */
const mismoNombre = (a, b) => { const x = norm(a).split(' ').filter(w => w.length > 1), y = new Set(norm(b).split(' ').filter(w => w.length > 1));
  if (x.length < 2 || !y.size) return false; const comunes = x.filter(w => y.has(w)).length; return comunes >= Math.min(3, x.length, y.size) && comunes >= 2; };

/* las claves nuevas de Didit empiezan con sk_live_ seguido de 43 caracteres; si al copiarla quedó sin el prefijo, se le agrega */
export const normalizarClave = key => { const k = String(key || '').trim(); return /^[A-Za-z0-9_-]{43}$/.test(k) && !/^sk_(live|test)_/.test(k) ? 'sk_live_' + k : k; };
export async function leerSesiones(key, opts = {}) { const { fetchImpl = fetch, dias = 120, max = 2000 } = opts;
  key = normalizarClave(key);
  const desde = new Date(Date.now() - dias * 864e5).toISOString().slice(0, 10);
  let url = `https://verification.didit.me/v3/sessions/?session_kind=user&limit=100&date_from=${desde}`; const out = [];
  while (url && out.length < max) {
    const r = await fetchImpl(url, { headers: { 'x-api-key': String(key).trim(), accept: 'application/json' } });
    if (!r.ok) { const k = String(key).trim(); /* diagnóstico sin exponer la clave: solo el prefijo público y el largo */
      throw new Error('Didit respondió HTTP ' + r.status + ' (clave ' + (k.startsWith('sk_live_') ? 'sk_live_' : k.startsWith('sk_test_') ? 'sk_test_' : 'sin prefijo') + ', ' + k.length + ' caracteres, termina en ' + k.slice(-4) + (opts.otra && String(opts.otra).trim() === k.replace(/^sk_live_/, '') ? ', es igual a la clave del webhook' : '') + ')'); }
    const j = await r.json(); (j.results || []).forEach(x => out.push(x)); url = j.next || null;
  }
  return out;
}

export function resumirSesion(x) {
  const [estado, estadoTxt] = estadoDe(x.status), ad = x.additional_details || {}, aml = ad.aml || {};
  const alertas = (x.top_warnings || []).map(w => typeof w === 'string' ? w : (w.short_description || w.description || w.risk || '')).filter(Boolean).slice(0, 3);
  return { estado, estadoTxt, estadoDidit: x.status || '', sesion: x.session_id || '', numero: x.session_number || null, fecha: x.created_at || '', nombre: x.full_name || '',
    documento: x.document_type || '', telefonoVerificado: !!(x.phone_number && x.phone_number.is_verified), amlCoincidencias: aml.total_hits != null ? +aml.total_hits : null, alertas,
    esperaDesde: x.waiting_since || '' , _doc: digitos((aml.screened_data || {}).document_number), _vendor: String(x.vendor_data || ''), _email: String((x.email_address || {}).email || '').toLowerCase() };
}

/* la solicitud de cyc_analisis que corresponde a una sesión: por cédula, correo o nombre */
export function buscarSolicitud(s, solicitudes) {
  const ced = s._doc || digitos(s._vendor);
  if (ced.length >= 6) { const a = solicitudes.find(a => digitos(a.cedula) === ced || digitos(a.id) === ced); if (a) return a; }
  if (s._email) { const a = solicitudes.find(a => String(a.correo || '').toLowerCase() === s._email); if (a) return a; }
  if (s._vendor.includes('@')) { const a = solicitudes.find(a => String(a.correo || '').toLowerCase() === s._vendor.toLowerCase()); if (a) return a; }
  if (s.nombre) { const xs = solicitudes.filter(a => mismoNombre(s.nombre, a.nombre)); if (xs.length === 1) return xs[0]; }
  return null;
}

export function calcular(sesiones, solicitudes, ahora = new Date()) {
  const rs = sesiones.map(resumirSesion).sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
  const porSolicitud = {}, lista = [], cuenta = {}, limite = new Date(ahora.getTime() - 30 * 864e5).toISOString();
  for (const s of rs) {
    const a = buscarSolicitud(s, solicitudes);
    if (a && !porSolicitud[a.id]) porSolicitud[a.id] = s;   /* la más reciente de cada cliente */
    if (String(s.fecha) >= limite) { cuenta[s.estado] = (cuenta[s.estado] || 0) + 1;
      if (lista.length < 300) lista.push({ sesion: s.sesion, nombre: s.nombre || 'Sin nombre todavía', estado: s.estado, estadoTxt: s.estadoTxt, fecha: s.fecha, numero: s.numero, alerta: s.alertas[0] || '', aml: s.amlCoincidencias, solicitud: a ? a.id : '' }); }
  }
  const limpio = s => { const o = {}; for (const k in s) if (!k.startsWith('_')) o[k] = s[k]; return o; };
  const campos = {}; for (const id in porSolicitud) campos[id] = limpio(porSolicitud[id]);
  return { campos, resumen: { actualizado: ahora.toISOString(), total30: lista.length, porEstado: cuenta, sesiones: lista, vinculadas: Object.keys(campos).length } };
}

/* escribe en Firestore (admin SDK): solo el campo didit de cada solicitud y el documento _didit */
export async function sincronizar(key, db, opts = {}) {
  const sesiones = await leerSesiones(key, opts);
  const snap = await db.collection('cyc_analisis').get(), sols = [];
  snap.forEach(d => { if (!d.id.startsWith('_')) sols.push(Object.assign({ id: d.id }, d.data())); });
  const { campos, resumen } = calcular(sesiones, sols);
  const ids = Object.keys(campos);
  for (let i = 0; i < ids.length; i += 400) { const b = db.batch(); ids.slice(i, i + 400).forEach(id => b.update(db.collection('cyc_analisis').doc(id), { didit: campos[id] })); await b.commit(); }
  await db.collection('cyc_analisis').doc('_didit').set(resumen);
  console.log('Didit: ' + sesiones.length + ' sesiones leídas, ' + ids.length + ' solicitudes vinculadas, ' + resumen.total30 + ' en 30 días');
  return { sesiones: sesiones.length, vinculadas: ids.length };
}

/* ===== Webhook: Didit avisa cada cambio de estado al instante ===== */
import { createHmac, timingSafeEqual } from 'node:crypto';
/* verifica X-Signature (HMAC-SHA256 de los bytes crudos con la clave del destino) y que el aviso no tenga más de 5 minutos */
export function firmaValida(raw, headers, secreto, ahora = Date.now()) {
  const ts = +(headers['x-timestamp'] || 0); if (!ts || Math.abs(ahora / 1000 - ts) > 300) return false;
  const esperado = createHmac('sha256', String(secreto).trim()).update(raw).digest('hex');
  return [headers['x-signature'], headers['x-signature-previous']].filter(Boolean).some(f => { const a = Buffer.from(String(f)), b = Buffer.from(esperado); return a.length === b.length && timingSafeEqual(a, b); });
}
/* convierte el aviso de Didit en el mismo formato que la lectura por API */
export function sesionDeWebhook(p) {
  const d = p.decision || {}, idv = (d.id_verifications || [])[0] || d.id_verification || {}, aml = (d.aml_screenings || [])[0] || d.aml || {};
  const nombre = idv.full_name || [idv.first_name, idv.last_name].filter(Boolean).join(' ') || '';
  const warnings = [].concat(...['id_verifications', 'liveness_checks', 'face_matches', 'aml_screenings'].map(k => (d[k] || []).flatMap(x => x.warnings || [])));
  return { session_id: p.session_id, session_number: d.session_number || null, status: p.status, full_name: nombre, created_at: d.created_at || new Date((+p.created_at || +p.timestamp || Date.now() / 1000) * 1000).toISOString(),
    vendor_data: p.vendor_data || '', top_warnings: warnings.map(w => ({ short_description: w.short_description || w.description || w.risk || '' })),
    additional_details: { aml: { total_hits: aml.total_hits != null ? aml.total_hits : null, screened_data: { document_number: idv.document_number || idv.personal_number || '' } } } };
}
/* aplica un aviso: actualiza la solicitud que coincide y la lista y el conteo de los últimos 30 días */
export async function aplicarWebhook(p, db, ahora = new Date()) {
  if (!p || !p.session_id || !p.status) return { ok: false, motivo: 'sin sesión' };
  const x = resumirSesion(sesionDeWebhook(p));
  const col = db.collection('cyc_analisis'), snap = await col.get(), sols = []; let res = null;
  snap.forEach(d => { if (d.id === '_didit') res = d.data(); else if (!d.id.startsWith('_')) sols.push(Object.assign({ id: d.id }, d.data())); });
  const a = buscarSolicitud(x, sols), limpio = {}; for (const k in x) if (!k.startsWith('_')) limpio[k] = x[k];
  const previo = a && a.didit; if (a && !(previo && previo.sesion !== x.sesion && String(previo.fecha) > String(x.fecha))) await col.doc(a.id).update({ didit: limpio });
  res = res || { sesiones: [] }; const ses = (res.sesiones || []).filter(s => s.sesion !== x.sesion && !(x.numero && s.numero === x.numero));
  const anterior = (res.sesiones || []).find(s => s.sesion === x.sesion || (x.numero && s.numero === x.numero)) || {};
  ses.unshift({ sesion: x.sesion, nombre: x.nombre || anterior.nombre || 'Sin nombre todavía', estado: x.estado, estadoTxt: x.estadoTxt, fecha: anterior.fecha || x.fecha, numero: x.numero || anterior.numero || null, alerta: x.alertas[0] || '', aml: x.amlCoincidencias, solicitud: a ? a.id : (anterior.solicitud || '') });
  const limite = new Date(ahora.getTime() - 30 * 864e5).toISOString(), lista = ses.filter(s => String(s.fecha) >= limite).slice(0, 300), cuenta = {};
  lista.forEach(s => { cuenta[s.estado] = (cuenta[s.estado] || 0) + 1; });
  await col.doc('_didit').set({ actualizado: ahora.toISOString(), total30: lista.length, porEstado: cuenta, sesiones: lista, vinculadas: res.vinculadas || 0, ultimoAviso: { estado: x.estadoTxt, en: ahora.toISOString() } });
  return { ok: true, solicitud: a ? a.id : '' };
}
