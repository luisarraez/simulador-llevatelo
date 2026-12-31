// Prueba las reglas de acceso ANTES de publicarlas (API de pruebas de Firebase; no toca datos). Desde Cloud Shell:
//   TOKEN=$(gcloud auth print-access-token) node servidor/probar-reglas.mjs
import fs from 'node:fs';
const P = 'llevatelo-aliados', raiz = new URL('..', import.meta.url), H = { Authorization: 'Bearer ' + process.env.TOKEN, 'Content-Type': 'application/json', 'x-goog-user-project': P };
const EXT = fs.readFileSync(new URL('centro-gestion/app.js', raiz), 'utf8').match(/'([^']+)':\['alquiler'\]/)[1];
const perf = (modulos, x = {}) => ({ activo: true, superadmin: false, modulos, ...x }), A = perf(['alquiler']);
const ext = { email: EXT, email_verified: true }, gab = { email: 'x@llevatelo.com.ve', email_verified: true }, luis = { email: 'luis@llevatelo.com.ve', email_verified: true };
const doc = '/databases/(default)/documents/';
const F = (que, ok, tok, perfil, ruta, metodo = 'get', nuevo, viejo = {}) => ({ que, t: { expectation: ok ? 'ALLOW' : 'DENY', request: { auth: { uid: 'u1', token: tok }, path: doc + ruta, method: metodo, time: '2026-12-31T12:00:00Z', ...(nuevo ? { resource: { data: nuevo } } : {}) }, ...(metodo === 'create' ? {} : { resource: { data: viejo } }),
  functionMocks: [{ function: 'exists', args: [{ exactValue: doc + 'cyc_perfiles/' + tok.email }], result: { value: !!perfil } }, { function: 'get', args: [{ exactValue: doc + 'cyc_perfiles/' + tok.email }], result: { value: { data: perfil || {} } } }, { function: 'exists', args: [{ anyValue: {} }], result: { value: false } }] } });
const pf = (e, modulos, superadmin = false) => ({ email: e, nombre: 'S', modulos, superadmin, activo: true, actualizadoPor: luis.email, actualizado: 'x' });
const casos = [
  ...['alq_veh/a', 'alq_ord/a', 'alq_config/flota', 'alq_conc/a', 'alq_aliados/rg', 'cyc_perfiles/' + EXT].map(r => F('externo lee ' + r.split('/')[0], true, ext, A, r)),
  F('externo guarda ficha de carro', true, ext, A, 'alq_veh/a', 'update', { km: 1 }),
  ...['cyc_creditos/a', 'cyc_pagos/a', 'cyc_validaciones/a', 'cyc_gestiones/a', 'cyc_config/drive', 'cyc_tec/config', 'cyc_fin/principal', 'cyc_analisis/a', 'cyc_perfiles/luis@llevatelo.com.ve', 'cyc_scores/a', 'cyc_reportes/a', 'vta_exp/a', 'dealers/otro', 'propuestas/a'].map(r => F('externo NO lee ' + r, false, ext, A, r)),
  F('externo NO concilia', false, ext, A, 'alq_ord/a', 'update', { estado: 'activa', cobros: { x: 1 } }, { estado: 'activa', cobros: {} }),
  ...[['con motivo SÍ', true, {}, {}], ['sin motivo NO', false, {}, { motivo: '' }], ['con el carro ya entregado NO', false, { estado: 'activa' }, {}], ['a nombre de otro NO', false, {}, { por: 'x@llevatelo.com.ve' }], ['con tarifa anterior falsa NO', false, {}, { tarifa0: 1 }]].map(([q, ok, o, c]) => {
    const h = [{ tipo: 'cambio', motivo: 'Se extendió' }], v = { estado: 'reservada', tarifa: 9000, com: 1500, cobros: {}, cambios: h, ...o }; return F('externo corrige tarifa ' + q, ok, ext, A, 'alq_ord/a', 'update', { ...v, tarifa: 8000, cambios: h.concat([{ tipo: 'tarifa', tarifa0: 9000, tarifa: 8000, motivo: 'Monto errado', por: EXT, ...c }]) }, v); }),
  F('externo corrige tarifa en orden sin cambios previos', true, ext, A, 'alq_ord/a', 'update', { estado: 'reservada', tarifa: 8000, cambios: [{ tipo: 'tarifa', tarifa0: 9000, tarifa: 8000, motivo: 'Monto errado', por: EXT }] }, { estado: 'reservada', tarifa: 9000, cambios: [] }),
  F('externo cambia tarifa sin historial NO', false, ext, A, 'alq_ord/a', 'update', { estado: 'reservada', tarifa: 8000, cambios: [] }, { estado: 'reservada', tarifa: 9000, cambios: [] }),
  F('externo borra historial NO', false, ext, A, 'alq_ord/a', 'update', { estado: 'reservada', tarifa: 8000, cambios: [{ tipo: 'x' }, { tipo: 'tarifa', tarifa0: 9000, tarifa: 8000, motivo: 'Monto errado', por: EXT }] }, { estado: 'reservada', tarifa: 9000, cambios: [{ tipo: 'cambio' }] }),
  F('externo completa fechas de alquiler realizado', true, ext, A, 'alq_ord/a', 'update', { estado: 'cerrada', hist: true, dias: 3, tarifa: 7000, fechasPend: false, ini: 'c', fin: 'd', cambios: [{}] }, { estado: 'cerrada', hist: true, dias: 3, tarifa: 7000, fechasPend: true, ini: 'a', fin: 'b', cambios: [] }),
  F('externo corrige fechas con motivo', true, ext, A, 'alq_ord/a', 'update', { estado: 'cerrada', hist: true, dias: 3, tarifa: 7000, fechasPend: false, ini: 'c', cambios: [{ motivo: 'Fecha errada' }] }, { estado: 'cerrada', hist: true, dias: 3, tarifa: 7000, fechasPend: false, ini: 'a', cambios: [] }),
  F('externo NO corrige fechas sin motivo', false, ext, A, 'alq_ord/a', 'update', { estado: 'cerrada', hist: true, dias: 3, tarifa: 7000, fechasPend: false, ini: 'c', cambios: [{ motivo: '' }] }, { estado: 'cerrada', hist: true, dias: 3, tarifa: 7000, fechasPend: false, ini: 'a', cambios: [] }),
  F('externo NO cambia fechas de una orden cerrada normal', false, ext, A, 'alq_ord/a', 'update', { estado: 'cerrada', tarifa: 7000, ini: 'c', cambios: [{ motivo: 'Fecha errada' }] }, { estado: 'cerrada', tarifa: 7000, ini: 'a', cambios: [] }),
  F('externo NO cambia días al completar fechas', false, ext, A, 'alq_ord/a', 'update', { estado: 'cerrada', dias: 1, tarifa: 7000, fechasPend: false, cambios: [{}] }, { estado: 'cerrada', dias: 3, tarifa: 7000, fechasPend: true, cambios: [] }),
  F('externo NO marca ya realizado', false, ext, A, 'alq_ord/a', 'update', { estado: 'cerrada', tarifa: 7000, hist: true, fechasPend: true, dias: 3, cambios: [{}] }, { estado: 'reservada', tarifa: 7000, cambios: [] }),
  F('externo NO agrega descuentos', false, ext, A, 'alq_ord/a', 'update', { estado: 'reservada', tarifa: 7000, ajustes: [{ monto: 1 }] }, { estado: 'reservada', tarifa: 7000 }),
  F('superadmin marca ya realizado', true, luis, perf([], { superadmin: true }), 'alq_ord/a', 'update', { estado: 'cerrada', tarifa: 7000, hist: true, fechasPend: true, dias: 3, cambios: [{}] }, { estado: 'reservada', tarifa: 9000, cambios: [] }),
  F('superadmin agrega descuento', true, luis, perf([], { superadmin: true }), 'alq_ord/a', 'update', { estado: 'reservada', tarifa: 8000, ajustes: [{ monto: 1000 }] }, { estado: 'reservada', tarifa: 8000 }),
  F('administración NO agrega descuentos', false, gab, perf(['admin']), 'alq_ord/a', 'update', { estado: 'cerrada', ajustes: [{ monto: 1 }] }, { estado: 'cerrada' }),
  F('externo cambia fechas', true, ext, A, 'alq_ord/a', 'update', { estado: 'reservada', tarifa: 9000, fin: 'b', cambios: [{ tipo: 'cambio' }] }, { estado: 'reservada', tarifa: 9000, fin: 'a', cambios: [] }),
  F('externo sin verificar correo NO entra', false, { ...ext, email_verified: false }, A, 'alq_ord/a'),
  F('externo sin perfil NO entra', false, ext, null, 'alq_ord/a'),
  F('externo desactivado NO entra', false, ext, { ...A, activo: false }, 'alq_ord/a'),
  F('externo con más módulos NO ve cartera', false, ext, perf(['alquiler', 'cobranza', 'admin']), 'cyc_creditos/a'),
  F('externo marcado super NO ve cartera', false, ext, perf(['alquiler'], { superadmin: true }), 'cyc_creditos/a'),
  F('otro Gmail NO entra', false, { email: 'otro@gmail.com', email_verified: true }, A, 'alq_ord/a'),
  F('superadmin da Alquiler al externo', true, luis, perf([], { superadmin: true }), 'cyc_perfiles/' + EXT, 'create', pf(EXT, ['alquiler'])),
  F('nadie da otro módulo al externo', false, luis, perf([], { superadmin: true }), 'cyc_perfiles/' + EXT, 'create', pf(EXT, ['alquiler', 'cobranza'])),
  F('cumplimiento externo sigue igual', true, { email: 'jaregon5@gmail.com', email_verified: true }, perf(['cumplimiento']), 'cyc_analisis/a'),
  F('cumplimiento externo NO ve alquiler', false, { email: 'jaregon5@gmail.com', email_verified: true }, perf(['cumplimiento']), 'alq_ord/a'),
  F('administración lee cartera', true, gab, perf(['admin']), 'cyc_creditos/a'), F('administración lee alquiler', true, gab, perf(['admin']), 'alq_ord/a'),
  F('superadmin concilia', true, luis, perf([], { superadmin: true }), 'alq_ord/a', 'update', { estado: 'cerrada', cobros: { x: 1 } }, { estado: 'cerrada', cobros: {} }),
  F('administración NO toca una reserva', false, gab, perf(['admin']), 'alq_ord/a', 'update', { estado: 'activa', tarifa: 1, cambios: [] }, { estado: 'reservada', tarifa: 1, cambios: [] }),
  F('superadmin con módulo Alquiler corrige tarifa', true, luis, perf([], { superadmin: true }), 'alq_ord/a', 'update', { estado: 'reservada', tarifa: 8000, cambios: [{ tipo: 'tarifa', tarifa0: 9000, tarifa: 8000, motivo: 'Monto errado', por: luis.email }] }, { estado: 'reservada', tarifa: 9000, cambios: [] }),
  F('externo registra la entrega', true, ext, A, 'alq_ord/a', 'update', { estado: 'activa', tarifa: 9000, entrega: 'x', cobros: {} }, { estado: 'reservada', tarifa: 9000, cobros: {} }),
  F('externo NO reabre una orden cerrada', false, ext, A, 'alq_ord/a', 'update', { estado: 'activa', tarifa: 9000 }, { estado: 'cerrada', tarifa: 9000 }),
  F('administración concilia', true, gab, perf(['admin']), 'alq_ord/a', 'update', { estado: 'activa', cobros: { x: 1 } }, { estado: 'activa', cobros: {} })
];
const r = await fetch(`https://firebaserules.googleapis.com/v1/projects/${P}:test`, { method: 'POST', headers: H, body: JSON.stringify({ source: { files: [{ name: 'firestore.rules', content: fs.readFileSync(new URL('firestore.rules', raiz), 'utf8') }] }, testSuite: { testCases: casos.map(c => c.t) } }) });
const j = await r.json(); if (!r.ok || !j.testResults) { console.log('No se pudo probar:', JSON.stringify(j).slice(0, 1200)); process.exit(1); }
const mal = j.testResults.map((x, i) => [casos[i].que, x]).filter(x => x[1].state !== 'SUCCESS');
mal.forEach(([q, x]) => console.log('FALLA', q, JSON.stringify(x.debugMessages || x.errorPosition || '').slice(0, 200)));
const s = await fetch(`https://firebaserules.googleapis.com/v1/projects/${P}:test`, { method: 'POST', headers: H, body: JSON.stringify({ source: { files: [{ name: 'storage.rules', content: fs.readFileSync(new URL('storage.rules', raiz), 'utf8') }] } }) }), k = await s.json();
console.log(`${casos.length - mal.length} de ${casos.length} pruebas de acceso correctas · reglas de archivos: ${s.ok && !(k.issues || []).some(x => x.severity === 'ERROR') ? 'compilan' : JSON.stringify(k).slice(0, 400)}`);
process.exit(mal.length ? 1 : 0);
