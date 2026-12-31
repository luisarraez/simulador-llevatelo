// Revisión de la hoja contable (servidor). La ejecuta index.mjs, función programada de Firebase, cada hora (7:13 a 21:13, hora de Venezuela).
// Sin dependencias: usa la API REST de Google Sheets y de Firestore con el token de la cuenta de servicio
// revision-drive@llevatelo-aliados.iam.gserviceaccount.com (sin claves guardadas).
// La configuración (id de la hoja, líneas base de Vegas, nombres de cuentas) no está en el código: vive en cyc_tec/config (Firestore).
//
// MODO=preview (por defecto): no toca créditos ni pagos. Solo guarda el plan en cyc_tec/revision_drive para revisarlo
//   en el Centro de Gestión (módulo Tecnología).
// MODO=live: además aplica el plan (crea créditos y pagos, marca pagos, guarda cuentas) y el resumen en cyc_config/drive.
//
// El repositorio es público: este programa NUNCA imprime datos de clientes ni montos en el registro, solo conteos.
import { leerDrive, planificar } from './logica.mjs';
import { filasEquipo, cambiosEquipo, T1, T2 } from './equipo.mjs';
// Usa globalThis.ALQC (alquiler/alq-core.js), que carga quien llama: lectura de la flota desde el balance.

let TOKEN = '';
const PROY = 'llevatelo-aliados';
const FS = `https://firestore.googleapis.com/v1/projects/${PROY}/databases/(default)/documents`;

async function api(url, opt = {}) {
  for (let i = 0; i < 3; i++) {
    const r = await fetch(url, Object.assign({}, opt, { headers: Object.assign({ Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' }, opt.headers || {}) }));
    if (r.ok) return r.status === 204 ? null : r.json();
    if (r.status >= 500 || r.status === 429) { await new Promise(s => setTimeout(s, 2000 * (i + 1))); continue; }
    const e = new Error(`HTTP ${r.status} en ${url.split('?')[0].replace(FS, 'firestore').replace(/spreadsheets\/[^/?]+/, 'spreadsheets/…')}`); e.status = r.status; throw e;
  }
  throw new Error('Google no respondió después de 3 intentos');
}

// ---- Firestore (valores tipados ↔ JS) ----
function dec(v) {
  if (!v) return null;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return +v.integerValue;
  if ('doubleValue' in v) return +v.doubleValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('nullValue' in v) return null;
  if ('timestampValue' in v) return v.timestampValue;
  if ('mapValue' in v) return Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, dec(x)]));
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(dec);
  return null;
}
function enc(x) {
  if (x === null || x === undefined) return { nullValue: null };
  if (typeof x === 'boolean') return { booleanValue: x };
  if (typeof x === 'number') return Number.isInteger(x) ? { integerValue: String(x) } : { doubleValue: x };
  if (typeof x === 'string') return { stringValue: x };
  if (Array.isArray(x)) return { arrayValue: { values: x.map(enc) } };
  return { mapValue: { fields: Object.fromEntries(Object.entries(x).filter(([, v]) => v !== undefined).map(([k, v]) => [k, enc(v)])) } };
}
async function coleccion(nombre) {
  const out = []; let tok = '';
  do {
    const j = await api(`${FS}/${nombre}?pageSize=300${tok ? '&pageToken=' + encodeURIComponent(tok) : ''}`);
    (j.documents || []).forEach(d => out.push(Object.assign({ id: d.name.split('/').pop() }, dec({ mapValue: { fields: d.fields || {} } }))));
    tok = j.nextPageToken || '';
  } while (tok);
  return out;
}
async function leerDoc(ruta) { try { const d = await api(`${FS}/${ruta}`); return dec({ mapValue: { fields: d.fields || {} } }); } catch (e) { if (e.status === 404) return null; throw e; } }
// merge: solo los campos dados; crear: falla si ya existe
async function escribir(ruta, datos, { crear = false, merge = true } = {}) {
  const qs = [];
  if (merge) Object.keys(datos).forEach(k => qs.push('updateMask.fieldPaths=' + encodeURIComponent(k)));
  if (crear) qs.push('currentDocument.exists=false');
  await api(`${FS}/${ruta}${qs.length ? '?' + qs.join('&') : ''}`, { method: 'PATCH', body: JSON.stringify({ fields: enc(datos).mapValue.fields }) });
}

// ---- Drive ----
async function leerHojas(DRIVE) {
  const meta = await api(`https://sheets.googleapis.com/v4/spreadsheets/${DRIVE}?fields=sheets.properties.title`);
  const titulos = meta.sheets.map(s => s.properties.title);
  const q = (t, r) => `'${t.replace(/'/g, "''")}'!${r}`;
  const rangos = [q('CUENTAS POR COBRAR', 'A1:JE300'), q('POR COBRAR CARTERA', 'A1:JE300'), q('PRINCIPAL', 'A1:AD300'), q('CAJA Y BANCO', 'A1:CM2500'), q('RESULTADOS', 'A1:N1500')]
    .concat(titulos.filter(t => /^V\d+\s/.test(t)).map(t => q(t, 'A1:K90')));
  const j = await api(`https://sheets.googleapis.com/v4/spreadsheets/${DRIVE}?fields=${encodeURIComponent('sheets.properties.title,sheets.data.rowData.values.formattedValue')}&` + rangos.map(r => 'ranges=' + encodeURIComponent(r)).join('&'));
  const hojas = {};
  for (const s of j.sheets) if (s.data) hojas[s.properties.title] = ((s.data[0] || {}).rowData || []).map(r => (r.values || []).map(v => v.formattedValue ?? ''));
  return hojas;
}

const hoyVE = () => new Date(Date.now() - 4 * 3600e3).toISOString().slice(0, 10);

export { leerDoc, escribir };
export async function revisar({ token, modo, cfg = null }) {
  if (!token) throw new Error('Falta el token de Google');
  TOKEN = token;
  const MODO = modo === 'live' ? 'live' : 'preview', t0 = Date.now();
  let fallo = '';
  if (!cfg) cfg = await leerDoc('cyc_tec/config');
  if (!cfg || !cfg.hoja) throw new Error('Falta la configuración (cyc_tec/config)');
  const [hojas, creditos, pagos, validaciones, configDrive] = await Promise.all([leerHojas(cfg.hoja), coleccion('cyc_creditos'), coleccion('cyc_pagos'), coleccion('cyc_validaciones'), leerDoc('cyc_config/drive')]);
  const drive = leerDrive(hojas, cfg);
  const plan = planificar({ drive, creditos, pagos, validaciones, hoy: hoyVE(), configDrive, cfg });
  const ahora = new Date().toISOString();
  const aplicados = { creditos: 0, saldos: 0, pagos: 0, marcados: 0, cuentas: 0, errores: [] };

  if (MODO === 'live') {
    for (const c of plan.creditosNuevos) { try { await escribir(`cyc_creditos/${c.id}`, c.doc, { crear: true, merge: false }); aplicados.creditos++; } catch (e) { aplicados.errores.push(`Crédito ${c.id}: ${e.message}`); } }
    for (const k of plan.saldosNuevos) { try { await escribir(`cyc_creditos/${k.id}`, { saldo: k.saldo, financiado: k.saldo }); aplicados.saldos++; } catch (e) { aplicados.errores.push(`Saldo ${k.id}: ${e.message}`); } }
    for (const p of plan.pagosNuevos) { try { await escribir(`cyc_pagos/${p.pagoId}`, Object.assign({}, p.doc, { en: ahora }, p.doc.caja ? { caja: Object.assign({}, p.doc.caja, { en: ahora }) } : {}), { crear: true, merge: false }); aplicados.pagos++; } catch (e) { aplicados.errores.push(`Pago ${p.pagoId}: ${e.message}`); } }
    for (const m of plan.marcar) { try { await escribir(`cyc_pagos/${m.pagoId}`, { historico: true, monto: m.monto, montoReportado: m.montoReportado, conciliado: { en: ahora, drive: m.drive }, nota: m.nota }); aplicados.marcados++; } catch (e) { aplicados.errores.push(`Marcar ${m.pagoId}: ${e.message}`); } }
    for (const k of plan.cuentas.filter(x => x.set)) { try { await escribir(`cyc_pagos/${k.pagoId}`, { cuenta: k.set.cuenta, caja: Object.assign({}, k.set.caja, { en: ahora }) }); aplicados.cuentas++; } catch (e) { aplicados.errores.push(`Cuenta ${k.pagoId}: ${e.message}`); } }
    const hoy = hoyVE(); const prev = (configDrive && (configDrive.nuevos || []).filter(n => (n.fecha || '') === hoy)) || [];
    const nuevos = plan.pagosNuevos.map(p => ({ cliente: p.cliente, monto: p.monto, fecha: p.fecha, detalle: 'Registro contable' })).concat(plan.marcar.map(m => ({ cliente: m.cliente, monto: m.monto, fecha: m.fecha, detalle: 'Reportado por cobranza, ya registrado contablemente' })));
    const partes = [plan.creditosNuevos.length && `${plan.creditosNuevos.length} crédito${plan.creditosNuevos.length > 1 ? 's' : ''} nuevo${plan.creditosNuevos.length > 1 ? 's' : ''}`, nuevos.length && `${nuevos.length} pago${nuevos.length > 1 ? 's' : ''} contable${nuevos.length > 1 ? 's' : ''}`].filter(Boolean);
    await escribir('cyc_config/drive', {
      en: ahora, estado: partes.join(' · ') || 'Sin novedades', nuevos: nuevos.length ? nuevos : prev,
      pendientes: plan.pendientes.map(p => ({ cliente: p.cliente, monto: p.monto })), creditosNuevos: plan.creditosNuevos.map(c => ({ id: c.id, cliente: c.cliente, saldo: c.saldo })),
      nota: plan.avisos.concat(plan.saldosNuevos.map(k => `${k.cliente}: saldo actualizado de $${k.antes} a $${k.saldo} según contabilidad`)).concat(plan.incongruencias.map(i => `${i.cliente}: ${i.campo.toLowerCase()} $${i.plataforma} en la plataforma y $${i.drive} en contabilidad`)).concat(aplicados.errores).join(' · ').slice(0, 3000), fuente: 'servidor'
    }, { merge: false });
  }

  // Flota del módulo Alquiler: los vehículos del inventario en el balance (sin costos), y las partidas "ALQUILER" para conciliar. No toca créditos ni pagos, corre en ambos modos.
  let flota = 'sin cambios';
  try {
    const nueva = globalThis.ALQC.flotaDe(hojas['PRINCIPAL']), prev = await leerDoc('alq_config/flota');
    if (!globalThis.ALQC.flotaValida(nueva, prev && prev.vehiculos)) flota = 'lectura incompleta, se conserva la anterior';
    else { await escribir('alq_config/flota', { vehiculos: nueva, en: ahora, por: 'servidor' }, { merge: false }); flota = nueva.length + ' vehículos'; }
    const part = globalThis.ALQC.partidasDe(hojas['RESULTADOS'], hojas['CAJA Y BANCO']);
    if (part.length) await escribir('alq_config/partidas', { lista: part, en: ahora, por: 'servidor' }, { merge: false });
    flota += `, ${part.length} partidas de alquiler`;
  } catch (e) { flota = 'no se pudo actualizar (' + e.message + ')'; fallo = 'La flota de alquiler no se pudo actualizar'; }

  // Hoja de datos de clientes del equipo: agrega los créditos que falten. Si falla, no afecta lo anterior.
  let equipo = 'sin configurar';
  if (MODO === 'live' && cfg.hojaEquipo) {
    try {
      const H = `https://sheets.googleapis.com/v4/spreadsheets/${cfg.hojaEquipo}`, q = h => 'ranges=' + encodeURIComponent(`'${h}'!A6:T500`);
      const [vr, actuales] = await Promise.all([api(`${H}/values:batchGet?valueRenderOption=UNFORMATTED_VALUE&${q(T1)}&${q(T2)}`), coleccion('cyc_creditos')]);
      const [f1, f2] = vr.valueRanges.map(x => x.values || []);
      const { datos, nuevos } = filasEquipo({ creditos: actuales, f1, f2, saldos: plan.saldosNuevos, hoy: hoyVE() });
      if (datos.length) await api(`${H}/values:batchUpdate`, { method: 'POST', body: JSON.stringify({ valueInputOption: 'RAW', data: datos }) });
      equipo = `${nuevos.length} clientes agregados`;
      // Datos que escribió el equipo → ficha del crédito. Primero la plataforma; la hoja se marca solo si se guardó.
      const vf = await api(`${H}/values:batchGet?${q(T1)}&${q(T2)}`), [g1, g2] = vf.valueRanges.map(x => x.values || []);
      const ve = new Date(Date.now() - 4 * 3600e3).toISOString(), momento = `${ve.slice(8, 10)}/${ve.slice(5, 7)}/${ve.slice(0, 4)} ${ve.slice(11, 16)}`;
      const { cambios, avisos } = cambiosEquipo({ creditos: actuales, f1: g1, f2: g2, momento });
      const escritas = [], registro = []; let malas = 0;
      for (const c of cambios) { try { await escribir(`cyc_creditos/${c.id}`, c.datos); escritas.push(...c.celdas); registro.push(...c.registro); } catch (e) { malas++; } }
      const marcas = escritas.concat(avisos);
      if (marcas.length) await api(`${H}/values:batchUpdate`, { method: 'POST', body: JSON.stringify({ valueInputOption: 'RAW', data: marcas }) });
      if (registro.length) await api(`${H}/values/${encodeURIComponent("'Registro de cargas'!A1:G1")}:append?valueInputOption=RAW&insertDataOption=OVERWRITE`, { method: 'POST', body: JSON.stringify({ values: registro }) });
      equipo += `, ${registro.length} datos cargados de ${cambios.length - malas} clientes`;
      if (malas) { equipo += `, ${malas} con error`; fallo = 'Hubo datos de la hoja del equipo que no se pudieron guardar'; }
    } catch (e) { equipo = 'no se pudo actualizar (' + e.message + ')'; fallo = 'La hoja del equipo no se pudo actualizar'; }
  }

  // Vista previa / bitácora para el Centro de Gestión (módulo Tecnología). Se reemplaza en cada ejecución.
  const lim = (l, n = 60) => l.slice(0, n);
  await escribir('cyc_tec/revision_drive', {
    en: ahora, modo: MODO, segundos: Math.round((Date.now() - t0) / 1000), hoy: hoyVE(),
    leidos: { creditos: creditos.length, pagos: pagos.length, bloquesLlevatelo: drive.ll.length, bloquesVegas: drive.vg.length, tablasVegas: Object.keys(drive.tablas).length, movimientosCaja: drive.caja.length },
    resumen: plan.resumen, aplicados,
    creditosNuevos: lim(plan.creditosNuevos.map(c => ({ id: c.id, origen: c.origen, cliente: c.cliente, saldo: c.saldo, detalle: c.detalle, obs: c.doc.obs }))),
    saldosNuevos: lim(plan.saldosNuevos),
    pagosNuevos: lim(plan.pagosNuevos.map(p => ({ pagoId: p.pagoId, id: p.id, cliente: p.cliente, monto: p.monto, fecha: p.fecha, detalle: p.detalle.slice(0, 300), cuenta: p.doc.cuenta || '', nota: p.doc.nota }))),
    marcar: lim(plan.marcar.map(m => ({ pagoId: m.pagoId, id: m.id, cliente: m.cliente, monto: m.monto, montoReportado: m.montoReportado, fecha: m.fecha, drive: m.drive }))),
    cuentas: lim(plan.cuentas.map(k => ({ pagoId: k.pagoId, id: k.id, cliente: k.cliente, monto: k.monto, fecha: k.fecha, cuenta: k.cuenta || '' })), 100),
    pendientes: lim(plan.pendientes), incongruencias: lim(plan.incongruencias), saldos: lim(plan.saldos), avisos: lim(plan.avisos.map(String)),
    revisados: lim(plan.revisados, 80)
  }, { merge: false });

  console.log(`Revisión contable · modo ${MODO} · ${Math.round((Date.now() - t0) / 1000)} s`);
  console.log(`Leídos: ${creditos.length} créditos, ${pagos.length} pagos, ${Object.keys(hojas).length} pestañas de la hoja contable`);
  console.log(`Plan: ${plan.creditosNuevos.length} créditos nuevos, ${plan.pagosNuevos.length} pagos nuevos, ${plan.marcar.length} por marcar, ${plan.resumen.cuentas} cuentas, ${plan.incongruencias.length} incongruencias, ${plan.avisos.length} avisos`);
  console.log(`Flota de alquiler: ${flota}`);
  console.log(`Hoja del equipo: ${equipo}`);
  if (MODO === 'live') console.log(`Aplicados: ${aplicados.creditos} créditos, ${aplicados.pagos} pagos, ${aplicados.marcados} marcados, ${aplicados.cuentas} cuentas, ${aplicados.errores.length} errores`);
  if (aplicados.errores.length) fallo = `${aplicados.errores.length} cambios no se pudieron aplicar`;
  if (fallo) throw new Error(fallo);
}
