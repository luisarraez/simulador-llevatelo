/* Llévatelo · Ventas — interfaz compartida (panel interno, portal de aliados y página del cliente).
   Se monta en un contenedor: VTUI.montar(el, {modo:'interno'|'aliado'|'cliente', actor, firebase}) */
(function(){
'use strict';
const VT = window.VT, U = window.VTUI = {};
const {esc, money, dmy, fh, hoyVE, nowIso, num, norm} = VT;
const R = VT.ROLES;
let S = null, root = null, fb = null, unsubs = [];

/* ---------- utilidades de interfaz ---------- */
const chip = (e, txt) => `<span class="vtc vtc-${esc(String(e).toLowerCase())}">${esc(txt || VT.TEST[e] || VT.DOC_EST[e] || e)}</span>`;
const nombreCli = e => { const p = e.comprador || {}; return (e.tipo === 'juridica' ? p.razonSocial : [p.nombres, p.apellidos].filter(Boolean).join(' ')) || 'Cliente sin nombre'; };
const nombreVeh = e => { const v = e.veh || {}; return v.marca ? [v.marca, v.modelo, v.anio].filter(Boolean).join(' ') : 'Sin vehículo'; };
const misRoles = () => S.actor.roles || [];
const esMio = rol => misRoles().includes(rol) || (S.actor.super && S.modo === 'interno' && rol !== 'ALIADO' && rol !== 'CLIENTE');
const puedeConfig = () => S.modo === 'interno' && (S.actor.super || misRoles().includes('ADMIN'));
const puedeAliados = () => S.modo === 'interno' && (S.actor.super || misRoles().includes('ADMIN') || misRoles().includes('COMERCIAL'));
const ico = {x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>',
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="m15 18-6-6 6-6"/></svg>',
  dl: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 3v12m0 0 4-4m-4 4-4-4M4 19h16"/></svg>',
  up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 19V7m0 0 4 4m-4-4-4 4M4 5h16"/></svg>',
  ok: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="m5 12 5 5 9-10"/></svg>',
  lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>'};
const fld = (n, l, o = {}) => { const v = o.v == null ? '' : o.v, id = 'vf_' + n.replace(/\W/g, '_');
  if (o.t === 'sel') return `<label class="vtf${o.w ? ' w' : ''}" for="${id}"><span>${esc(l)}${o.req ? ' <i>*</i>' : ''}</span><select id="${id}" name="${n}"${o.req ? ' required' : ''}>${o.op.map(x => { const [k, t] = Array.isArray(x) ? x : [x, x]; return `<option value="${esc(k)}"${String(k) === String(v) ? ' selected' : ''}>${esc(t)}</option>`; }).join('')}</select>${o.h ? `<small>${esc(o.h)}</small>` : ''}</label>`;
  if (o.t === 'area') return `<label class="vtf w" for="${id}"><span>${esc(l)}${o.req ? ' <i>*</i>' : ''}</span><textarea id="${id}" name="${n}" rows="${o.rows || 3}"${o.req ? ' required' : ''} maxlength="${o.max || 1500}">${esc(v)}</textarea>${o.h ? `<small>${esc(o.h)}</small>` : ''}</label>`;
  if (o.t === 'chk') return `<label class="vtk${o.w === false ? '' : ' w'}"><input type="checkbox" name="${n}"${v ? ' checked' : ''}${o.req ? ' required' : ''}><span>${esc(l)}</span></label>`;
  if (o.t === 'file') return `<label class="vtf w vtfile" for="${id}"><span>${esc(l)}${o.req ? ' <i>*</i>' : ''}</span><input type="file" id="${id}" name="${n}" accept="application/pdf,image/*"${o.multi ? ' multiple' : ''}${o.req ? ' required' : ''}><small>${esc(o.h || 'PDF o imagen, máximo ' + VT.MAX_MB + ' MB')}</small></label>`;
  return `<label class="vtf${o.w ? ' w' : ''}" for="${id}"><span>${esc(l)}${o.req ? ' <i>*</i>' : ''}</span><input id="${id}" name="${n}" type="${o.t || 'text'}" value="${esc(v)}"${o.req ? ' required' : ''}${o.step ? ` step="${o.step}"` : ''}${o.min != null ? ` min="${o.min}"` : ''}${o.ph ? ` placeholder="${esc(o.ph)}"` : ''} maxlength="${o.max || 200}" autocomplete="off">${o.h ? `<small>${esc(o.h)}</small>` : ''}</label>`; };
const grid = (...x) => `<div class="vtg">${x.join('')}</div>`;
const sec = (t, ...x) => `<fieldset class="vts"><legend>${esc(t)}</legend>${x.join('')}</fieldset>`;
const nota = (t, cls) => `<p class="vtn${cls ? ' ' + cls : ''}">${t}</p>`;

/* ---------- modal propio ---------- */
let modalFn = null, lastFocus = null;
function modal(titulo, cuerpo, fn, o = {}) {
  let m = document.getElementById('vtmodal'); if (!m) { m = document.createElement('div'); m.id = 'vtmodal'; m.className = 'vt vtm'; document.body.appendChild(m); }
  lastFocus = document.activeElement; modalFn = fn;
  m.innerHTML = `<div class="vtmb" role="dialog" aria-modal="true" aria-labelledby="vtmt"><form class="vtmf" novalidate><header><h2 id="vtmt">${esc(titulo)}</h2><button type="button" class="vtx" data-vtclose aria-label="Cerrar">${ico.x}</button></header>
    <div class="vtmc">${cuerpo}<p class="vterr" role="alert" hidden></p></div>
    ${fn ? `<footer><button type="button" class="vtb o" data-vtclose>Cancelar</button><button type="submit" class="vtb">${esc(o.ok || 'Guardar')}</button></footer>` : `<footer><button type="button" class="vtb" data-vtclose>Cerrar</button></footer>`}</form></div>`;
  m.classList.add('on'); document.body.classList.add('vtlock');
  setTimeout(() => { const f = m.querySelector('[autofocus]') || m.querySelector('input:not([type=hidden]),select,textarea') || m.querySelector('button[type=submit]'); f && f.focus(); }, 30);
}
function cerrar() { const m = document.getElementById('vtmodal'); if (!m) return; m.classList.remove('on'); document.body.classList.remove('vtlock'); modalFn = null; if (lastFocus && document.contains(lastFocus)) lastFocus.focus(); }
const datosForm = f => { const o = {}, files = {}; for (const el of f.elements) { if (!el.name) continue;
  if (el.type === 'file') files[el.name] = el.files; else if (el.type === 'checkbox') o[el.name] = el.checked; else if (el.type === 'radio') { if (el.checked) o[el.name] = el.value; } else o[el.name] = el.value.trim(); } return {o, files}; };
document.addEventListener('submit', async e => { const f = e.target; if (!f.classList || !f.classList.contains('vtmf')) return; e.preventDefault();
  if (!modalFn) return; const err = f.querySelector('.vterr'), btn = f.querySelector('button[type=submit]');
  for (const el of f.elements) if (el.required && ((el.type === 'checkbox' && !el.checked) || (el.type === 'file' && !el.files.length) || (el.type !== 'checkbox' && el.type !== 'file' && !String(el.value).trim()))) { err.textContent = 'Completa: ' + ((el.closest('label') || {}).querySelector ? el.closest('label').querySelector('span').textContent.replace('*', '').trim() : el.name) + '.'; err.hidden = false; el.focus(); return; }
  const {o, files} = datosForm(f); btn.disabled = true; btn.textContent = 'Guardando…'; err.hidden = true;
  try { const r = await modalFn(o, files); if (r !== false) { cerrar(); toast('Listo.'); } else { btn.disabled = false; btn.textContent = 'Guardar'; } }
  catch (x) { console.error(x); err.textContent = x.message || String(x); err.hidden = false; btn.disabled = false; btn.textContent = 'Guardar'; } });
document.addEventListener('keydown', e => { const m = document.getElementById('vtmodal'); if (e.key === 'Escape' && m && m.classList.contains('on')) cerrar(); });
function toast(t) { let el = document.getElementById('vttoast'); if (!el) { el = document.createElement('div'); el.id = 'vttoast'; el.className = 'vt vtt'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
  el.textContent = t; el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), 3200); }
U.toast = toast;

/* ---------- montaje y datos ---------- */
U.montar = async (el, o) => {
  U.desmontar(); root = el; fb = o.firebase;
  S = {modo: o.modo, actor: o.actor, vistas: o.vistas || null, vista: o.vista || (o.modo === 'cliente' ? 'exps' : 'tareas'), tabInv: 'EN_REVISION', dealers: null, lista: [], veh: [], orgs: [], q: '', fEst: '', fOrg: '', kan: true, exp: null, c: null, tabE: 'resumen', hist: null, com: null, cargando: true, resp: [], pend: null};
  VT.conectar(fb, Object.assign({}, o.actor, {tipo: o.modo === 'interno' ? 'interno' : o.modo}));
  root.classList.add('vt'); root.innerHTML = '<div class="vtload">Cargando ventas…</div>';
  await VT.cargarConfig();
  const db = VT.db;
  let q = db.collection('vta_exp');
  if (o.modo === 'aliado') q = q.where('orgId', '==', o.actor.uid);
  else if (o.modo === 'cliente') q = q.where('clienteEmail', '==', (o.actor.email || '').toLowerCase());
  unsubs.push(q.onSnapshot(s => { S.lista = s.docs.map(d => Object.assign({id: d.id}, d.data())).sort((a, b) => String(b.actualizado || '').localeCompare(String(a.actualizado || ''))); S.cargando = false;
    if (S.exp && !S.c) abrirExp(S.exp); else if (S.exp) { const e = S.lista.find(x => x.id === S.exp); if (e && S.c && e.actualizado !== S.c.exp.actualizado) recargarExp(); }
    pintar(); }, err => { S.cargando = false; S.error = err.code === 'permission-denied' ? 'No tienes acceso a Ventas todavía. Falta publicar las reglas de seguridad o asignarte el módulo.' : err.message; pintar(); }));
  if (o.modo !== 'cliente') {
    let qv = db.collection('vta_veh'); if (o.modo === 'aliado') qv = qv.where('orgId', '==', o.actor.uid);
    unsubs.push(qv.onSnapshot(s => { S.veh = s.docs.map(d => Object.assign({id: d.id}, d.data())); pintar(); }, () => {}));
  }
  if (o.modo === 'interno') { db.collection('vta_org').get().then(s => { S.orgs = s.docs.map(d => Object.assign({id: d.id}, d.data())); pintar(); }).catch(() => {});
    if (S.actor.super || (S.actor.roles || []).some(r => r === 'ADMIN' || r === 'COMERCIAL')) unsubs.push(db.collection('dealers').onSnapshot(s => { S.dealers = s.docs.map(d => Object.assign({id: d.id}, d.data())); if (S.vista === 'ali' || S.vista === 'tareas') pintar(); }, () => { S.dealers = []; }));
    db.collection('vta_config').doc('pendientes').onSnapshot(s => { S.pend = s.exists ? s.data() : {}; if (S.vista === 'pend') pintar(); }, () => {}); }
  const p = new URLSearchParams(location.search).get('exp'); if (p) { S.exp = p; S.vista = 'exp'; }
  pintar();
};
U.desmontar = () => { unsubs.forEach(u => { try { u(); } catch (e) {} }); unsubs = []; };
U.ir = v => { S.vista = v; S.exp = null; S.c = null; pintar(); };

async function abrirExp(id) { S.exp = id; S.vista = 'exp'; S.c = null; S.hist = null; S.com = null; S.resp = []; pintar();
  try { S.c = await VT.cargar(id); S.R = VT.evaluar(S.c);
    if (S.modo === 'interno') { VT.expRef(id).collection('resp').get().then(s => { S.resp = s.docs.map(d => Object.assign({id: d.id}, d.data())); pintar(); }).catch(() => {}); }
  } catch (e) { S.errExp = e.message; } pintar(); }
async function recargarExp() { if (!S.exp) return; try { S.c = await VT.cargar(S.exp); S.R = VT.evaluar(S.c); if (S.tabE === 'hist') S.hist = await VT.cargarHistorial(S.exp); } catch (e) {} pintar(); }
async function trasAccion(id) { await recargarExp(); }

/* ---------- pintado ---------- */
function pintar() {
  if (!root) return;
  const a = document.activeElement, aid = a && root.contains(a) && a.id, pos = a && a.selectionStart;
  if (S.error) { root.innerHTML = `<div class="vtempty"><b>Ventas no está disponible</b>${esc(S.error)}</div>`; return; }
  const nav = navegacion();
  let body = '';
  if (S.cargando) body = '<div class="vtload">Cargando…</div>';
  else if (S.vista === 'exp') body = vistaExp();
  else if (S.vista === 'exps') body = vistaExps();
  else if (S.vista === 'inv') body = vistaInv();
  else if (S.vista === 'cfg') body = vistaCfg();
  else if (S.vista === 'pend') body = vistaPend();
  else if (S.vista === 'ali') body = vistaAli();
  else body = vistaTareas();
  root.innerHTML = nav + body;
  if (aid) { const n = document.getElementById(aid); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) {} } }
}
function navegacion() {
  if (S.modo === 'cliente') return '';
  let it = [['tareas', 'Mis tareas', contarMias()], ['exps', S.modo === 'aliado' ? 'Mis solicitudes' : 'Expedientes', null], ['inv', S.modo === 'interno' ? 'Vehículos' : 'Inventario', S.modo === 'interno' ? S.veh.filter(v => v.estado === 'EN_REVISION').length : null]];
  if (S.modo === 'interno' && puedeAliados()) it.push(['ali', 'Concesionarios', (S.dealers || []).filter(d => d.estado === 'pendiente').length]);
  if (S.modo === 'interno') it.push(['pend', 'Por definir', null]); if (puedeConfig()) it.push(['cfg', 'Configuración', null]);
  if (S.vistas) it = it.filter(x => S.vistas.includes(x[0]));
  const act = S.vista === 'exp' ? 'exps' : S.vista;
  return `<nav class="vtnav" aria-label="Ventas">${it.map(([k, t, n]) => `<button class="vtnb${act === k ? ' on' : ''}" data-vtv="${k}" aria-current="${act === k}">${t}${n ? `<b>${n}</b>` : ''}</button>`).join('')}
    ${S.modo === 'aliado' || (S.modo === 'interno' && (S.actor.super || misRoles().includes('COMERCIAL'))) ? '<button class="vtb sm" data-vtnew>Nueva venta</button>' : ''}</nav>`;
}
const tareasAbiertas = e => Object.entries((e.resumen || {}).tareas || {}).filter(([k, t]) => VT.ABIERTA(t.e)).map(([k, t]) => Object.assign({code: k}, t));
const mias = () => { const out = [];
  S.lista.forEach(e => { if ((e.resumen || {}).estado === 'CANCELADA') return; tareasAbiertas(e).forEach(t => { if (S.modo === 'aliado' ? t.r === 'ALIADO' : S.modo === 'cliente' ? t.r === 'CLIENTE' : esMio(t.r) && t.r !== 'ALIADO' && t.r !== 'CLIENTE') out.push({e, t}); }); });
  if (S.modo === 'interno' && (esMio('MERCADEO'))) S.veh.filter(v => v.estado === 'EN_REVISION').forEach(v => out.push({v, t: {code: 'A02', r: 'MERCADEO', n: 'Revisar publicación del vehículo', e: 'EN_REVISION'}}));
  return out; };
const contarMias = () => mias().length;

function vistaTareas() {
  const m = mias();
  if (!m.length) return `<div class="vtempty"><b>No tienes tareas pendientes</b>${S.modo === 'aliado' ? 'Cuando registres una venta, aquí verás lo que te toca en cada paso.' : 'Cuando un expediente necesite algo de tu área, aparecerá aquí.'}</div>`;
  const grupos = {}; m.forEach(x => { (grupos[x.t.r] = grupos[x.t.r] || []).push(x); });
  return Object.entries(grupos).map(([rol, xs]) => `<section class="vtsec"><h3>${esc(R[rol] || rol)} <span>${xs.length}</span></h3><ul class="vtlist">${xs.map(x => x.v
    ? `<li><button class="vtrow" data-vtveh="${esc(x.v.id)}"><span class="vtrm"><b>${esc(x.t.n)}</b><small>${esc([x.v.marca, x.v.modelo, x.v.anio].join(' '))} · ${esc((x.v.org || {}).nombre || '')}</small></span>${chip('EN_REVISION')}</button></li>`
    : `<li><button class="vtrow" data-vtexp="${esc(x.e.id)}" data-vttask="${esc(x.t.code)}"><span class="vtrm"><b>${esc(x.t.n)}</b><small>${esc(x.e.id)} · ${esc(nombreCli(x.e))} · ${esc(nombreVeh(x.e))}${S.modo === 'interno' ? ' · ' + esc((x.e.org || {}).nombre || '') : ''}</small>${x.t.m ? `<small class="vtwhy">${esc(x.t.m)}</small>` : ''}</span>${chip(x.t.e)}</button></li>`).join('')}</ul></section>`).join('');
}

function vistaExps() {
  let xs = S.lista.slice(); const q = norm(S.q);
  if (q) xs = xs.filter(e => norm([e.id, nombreCli(e), nombreVeh(e), (e.org || {}).nombre, (e.comprador || {}).cedula].join(' ')).includes(q));
  if (S.fOrg) xs = xs.filter(e => e.orgId === S.fOrg);
  const orgs = [...new Map(S.lista.map(e => [e.orgId, (e.org || {}).nombre || e.orgId])).entries()];
  const head = `<div class="vtbar"><label class="vtsearch"><span class="vh">Buscar</span><input id="vtq" type="search" placeholder="Buscar por expediente, cliente, cédula o vehículo" value="${esc(S.q)}" autocomplete="off"></label>
    ${S.modo === 'interno' && orgs.length > 1 ? `<select id="vtforg" aria-label="Concesionario"><option value="">Todos los concesionarios</option>${orgs.map(([k, n]) => `<option value="${esc(k)}"${S.fOrg === k ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select>` : ''}
    ${S.modo !== 'cliente' ? `<div class="vtseg" role="radiogroup" aria-label="Vista"><button role="radio" aria-checked="${S.kan}" data-vtkan="1">Tablero</button><button role="radio" aria-checked="${!S.kan}" data-vtkan="0">Lista</button></div>` : ''}</div>`;
  if (!S.lista.length) return head + `<div class="vtempty"><b>${S.modo === 'cliente' ? 'No tienes solicitudes registradas' : 'Todavía no hay ventas'}</b>${S.modo === 'aliado' ? 'Pulsa «Nueva venta» para registrar a tu primer cliente.' : S.modo === 'cliente' ? 'Si tu concesionario ya registró tu solicitud, revisa que entraste con el mismo correo que les diste.' : 'Los expedientes aparecerán cuando los concesionarios registren ventas.'}</div>`;
  const card = e => { const r = e.resumen || {}, ab = tareasAbiertas(e), mine = ab.filter(t => S.modo === 'aliado' ? t.r === 'ALIADO' : S.modo === 'cliente' ? t.r === 'CLIENTE' : esMio(t.r));
    return `<button class="vtcard${mine.length ? ' mine' : ''}" data-vtexp="${esc(e.id)}"><span class="vtcid">${esc(e.id)}</span><b>${esc(nombreCli(e))}</b><span>${esc(nombreVeh(e))}</span>${S.modo === 'interno' ? `<span class="vtmut">${esc((e.org || {}).nombre || '')}</span>` : ''}
      <span class="vtcf">${chip(r.estado || 'BORRADOR_REGISTRO', VT.ESTADOS[r.estado] || 'Borrador')}${mine.length ? `<span class="vtmine">${mine.length} ${mine.length === 1 ? 'tarea tuya' : 'tareas tuyas'}</span>` : ab.length ? `<span class="vtmut">${ab.length} abiertas</span>` : ''}</span></button>`; };
  if (S.kan && S.modo !== 'cliente') return head + `<div class="vtkan">${VT.KANBAN.map(([t, ests]) => { const c = xs.filter(e => ests.includes((e.resumen || {}).estado || 'BORRADOR_REGISTRO')); return `<section class="vtcol"><h3>${esc(t)} <span>${c.length}</span></h3>${c.map(card).join('') || '<p class="vtmut">—</p>'}</section>`; }).join('')}</div>`;
  return head + `<div class="vtcards">${xs.map(card).join('') || '<p class="vtmut">Sin resultados.</p>'}</div>`;
}

/* ---------- expediente ---------- */
const FASES_ORDEN = ['B', 'C', 'D', 'E', 'F', 'G', 'H'];
function vistaExp() {
  if (S.errExp) return `<div class="vtempty"><b>No se pudo abrir el expediente</b>${esc(S.errExp)}</div>`;
  const c = S.c; if (!c) return '<div class="vtload">Abriendo expediente…</div>';
  const e = c.exp, Rr = S.R = VT.evaluar(c), est = VT.estadoGeneral(c, Rr);
  const tabs = [['resumen', 'Qué falta'], ['tareas', 'Tareas'], ['docs', 'Documentos'], ['datos', 'Datos']];
  if (S.modo === 'interno') tabs.push(['hist', 'Historial'], ['com', 'Avisos']);
  const fases = FASES_ORDEN.map(f => { const ts = Object.values(Rr).filter(t => t.fase === f && t.estado !== 'NO_APLICA' && !t.code.startsWith('R.')); const ok = ts.filter(t => t.estado === 'COMPLETADA').length; return {f, n: ts.length, ok}; });
  const head = `<div class="vthead"><button class="vtback" data-vtv="${S.modo === 'cliente' ? 'exps' : 'exps'}">${ico.back}<span>${S.modo === 'aliado' ? 'Mis ventas' : 'Expedientes'}</span></button>
    <div class="vtht"><span class="vtcid">${esc(c.id)}</span><h2>${esc(nombreCli(e))}</h2><p>${esc(nombreVeh(e))}${S.modo !== 'aliado' ? ' · ' + esc((e.org || {}).nombre || '') : ''}</p></div>
    <div class="vthe">${chip(est, VT.ESTADOS[est])}${S.modo === 'interno' && (S.actor.super || misRoles().includes('ADMIN')) && est !== 'CANCELADA' && !VT.dec(c, 'entrega') ? '<button class="vtb o sm" data-vtcancel>Cancelar venta</button>' : ''}</div></div>
    <ol class="vtfases">${fases.map(x => `<li class="${x.n && x.ok === x.n ? 'ok' : x.ok ? 'mid' : ''}"><b>${esc(VT.FASES[x.f])}</b><span>${x.ok}/${x.n}</span><i style="--p:${x.n ? Math.round(x.ok / x.n * 100) : 0}%"></i></li>`).join('')}</ol>
    ${c.parcial && S.modo === 'interno' ? nota('Parte del expediente no se pudo leer. Revisa que las reglas de seguridad estén publicadas.', 'warn') : ''}
    <div class="vttabs" role="tablist">${tabs.map(([k, t]) => `<button role="tab" aria-selected="${S.tabE === k}" data-vttab="${k}">${t}</button>`).join('')}</div>`;
  let b = '';
  if (S.tabE === 'tareas') b = expTareas(c, Rr);
  else if (S.tabE === 'docs') b = expDocs(c);
  else if (S.tabE === 'datos') b = expDatos(c);
  else if (S.tabE === 'hist') b = expHist();
  else if (S.tabE === 'com') b = expCom();
  else b = expResumen(c, Rr);
  return head + `<div class="vtbody">${b}</div>`;
}
const accionable = t => VT.ABIERTA(t.estado) && ACC[accKey(t.code)] && puedeAccion(t);
const accKey = code => code.startsWith('B03.') ? 'B03' : code.startsWith('R.') ? 'R' : code;
function puedeAccion(t) { const a = ACC[accKey(t.code)]; if (!a) return false;
  if (S.modo === 'aliado') return t.rol === 'ALIADO'; if (S.modo === 'cliente') return t.rol === 'CLIENTE';
  if (t.rol === 'ALIADO' || t.rol === 'CLIENTE') return false;
  const roles = a.roles ? a.roles(t) : [t.rol]; return S.actor.super || roles.some(r => misRoles().includes(r)); }
function filaTarea(t) {
  const btn = accionable(t) ? `<button class="vtb sm" data-vtacc="${esc(t.code)}">${esc((ACC[accKey(t.code)] || {}).btn || 'Atender')}</button>` : '';
  const why = t.estado === 'BLOQUEADA' && t.faltan.length ? `<small class="vtwhy">${ico.lock} Falta: ${t.faltan.map(f => `${esc(f.t)} <em>(${esc(R[f.r] || f.r)})</em>`).join(' · ')}</small>` : t.motivo ? `<small class="vtwhy">${esc(t.motivo)}</small>` : '';
  return `<li class="vtt-${t.estado.toLowerCase()}"><div class="vtrm"><b>${esc(t.nombre)}</b><small>${esc(R[t.rol] || t.rol)}${t.auto ? ' · automática' : ''}${t.externo ? ' · proveedor externo' : ''}${t.opcional ? ' · opcional' : ''}</small>${why}${t.pendiente ? `<small class="vtpend">Por definir: ${esc(t.pendiente)}</small>` : ''}${t.integracion ? `<small class="vtpend">${esc(t.integracion)}</small>` : ''}</div>${chip(t.estado)}${btn}</li>`;
}
function expResumen(c, Rr) {
  const ab = Object.values(Rr).filter(t => VT.ABIERTA(t.estado)), bl = Object.values(Rr).filter(t => t.estado === 'BLOQUEADA');
  const mine = ab.filter(t => accionable(t));
  const otros = ab.filter(t => !mine.includes(t));
  const quien = {}; ab.forEach(t => { quien[t.rol] = (quien[t.rol] || 0) + 1; });
  let h = '';
  if (VT.dec(c, 'cancel')) h += nota('Venta cancelada: ' + esc(VT.dec(c, 'cancel').motivo || ''), 'bad');
  if (mine.length) h += `<section class="vtsec"><h3>Te toca a ti <span>${mine.length}</span></h3><ul class="vttl">${mine.map(filaTarea).join('')}</ul></section>`;
  h += `<section class="vtsec"><h3>En manos de otros <span>${otros.length}</span></h3>${otros.length ? `<p class="vtmut">${Object.entries(quien).filter(([r]) => otros.some(t => t.rol === r)).map(([r, n]) => `${esc(R[r] || r)}: ${n}`).join(' · ')}</p><ul class="vttl">${otros.map(filaTarea).join('')}</ul>` : '<p class="vtmut">Nadie más tiene tareas abiertas.</p>'}</section>`;
  if (Rr.H02 && Rr.H02.estado !== 'COMPLETADA' && (VT.inicialOk(c))) h += `<section class="vtsec"><h3>Liberación de entrega</h3><ul class="vtchk">${VT.checkEntrega(c).map(x => `<li class="${x.ok ? 'ok' : ''}">${x.ok ? ico.ok : '<i></i>'}<span>${esc(x.t)}</span><small>${esc(R[x.r] || x.r)}</small></li>`).join('')}</ul></section>`;
  if (bl.length && S.modo === 'interno') h += `<details class="vtsec vtdet"><summary>Bloqueadas por pasos anteriores (${bl.length})</summary><ul class="vttl">${bl.map(filaTarea).join('')}</ul></details>`;
  const t = VT.tablaVigente(c); if (t) h += `<section class="vtsec"><h3>Tabla definitiva vigente · versión ${t.version}</h3>${tablaHtml(t)}</section>`;
  return h;
}
function expTareas(c, Rr) { return FASES_ORDEN.map(f => { const ts = Object.values(Rr).filter(t => t.fase === f && t.estado !== 'NO_APLICA'); if (!ts.length) return ''; return `<section class="vtsec"><h3>${esc(VT.FASES[f])}</h3><ul class="vttl">${ts.map(filaTarea).join('')}</ul></section>`; }).join(''); }
const tablaHtml = t => `<dl class="vtdl"><div><dt>Monto financiado</dt><dd>${money(t.monto)}</dd></div><div><dt>Inicial</dt><dd>${money(t.inicial)}</dd></div><div><dt>Plazo</dt><dd>${esc(t.plazo)} meses</dd></div><div><dt>Tasa anual</dt><dd>${esc(t.tasa)} %</dd></div><div><dt>Cuota</dt><dd>${money(t.cuota)}</dd></div><div><dt>Primera cuota</dt><dd>${esc(dmy(t.primera))}</dd></div><div><dt>Seguros (año)</dt><dd>${money(t.seguro)}</dd></div><div><dt>GPS</dt><dd>${t.gpsAnos ? esc(t.gpsAnos) + ' años' : '—'}</dd></div></dl>${t.nota ? nota(esc(t.nota)) : ''}`;

/* documentos */
function puedeSubir(d) { if (S.modo === 'cliente') return (d.vis || []).includes('CLIENTE') && ['comprador'].includes(d.grupo);
  if (S.modo === 'aliado') return (d.vis || []).includes('ALIADO') && ['comprador', 'tercero', 'vehiculo', 'vendedor'].includes(d.grupo);
  return true; }
function expDocs(c) {
  const reqs = VT.reqs(c, d => d.grupo !== 'proceso'), proc = VT.DOCS.filter(d => d.grupo === 'proceso' && c.docs[d.tipo] && (S.modo === 'interno' || (d.vis || []).includes(S.modo === 'aliado' ? 'ALIADO' : 'CLIENTE')));
  const porParte = {}; reqs.forEach(d => (porParte[d.parte] = porParte[d.parte] || []).push(d));
  const fila = d => { const e = VT.docEstado(c, d.tipo), x = c.docs[d.tipo] || {}, vs = x.versiones || [], cur = vs[vs.length - 1];
    const ver = S.modo === 'interno' || (d.vis || []).includes(S.modo === 'aliado' ? 'ALIADO' : 'CLIENTE');
    const rev = S.modo === 'interno' && e === 'CARGADO' && d.rev && (S.actor.super || misRoles().includes(d.rev));
    return `<li><div class="vtrm"><b>${esc(d.nombre)}</b><small>Lo solicita: ${esc(d.solicita)}${d.rev ? ' · valida ' + esc(R[d.rev] || d.rev) : ''}${d.vence ? ' · debe estar vigente' : ''}${d.periodo ? ' · últimos 3 meses' : ''}</small>
      ${x.obs && e === 'OBSERVADO' ? `<small class="vtwhy">Corregir: ${esc(x.obs)}</small>` : ''}${d.pendiente ? `<small class="vtpend">Por definir: ${esc(d.pendiente)}</small>` : ''}
      ${cur && ver ? `<span class="vtfiles">${cur.archivos.map((a, i) => `<button class="vtlink" data-vtdl="${esc(d.tipo)}" data-vti="${i}">${ico.dl}${esc(a.nombre)}</button>`).join('')}<small class="vtmut">v${cur.v} · ${esc(fh(cur.en))}${vs.length > 1 ? ` · <button class="vtlink" data-vtvers="${esc(d.tipo)}">${vs.length} versiones</button>` : ''}</small></span>` : ''}</div>
      ${chip(e)}<span class="vtacts">${puedeSubir(d) && !VT.dec(c, 'cancel') ? `<button class="vtb o sm" data-vtup="${esc(d.tipo)}">${ico.up}${cur ? 'Sustituir' : 'Cargar'}</button>` : ''}${rev ? `<button class="vtb sm" data-vtrev="${esc(d.tipo)}">Revisar</button>` : ''}</span></li>`; };
  let h = Object.entries(porParte).map(([p, ds]) => `<section class="vtsec"><h3>${esc(VT.PARTES[p] || p)}</h3><ul class="vttl vtdocs">${ds.map(fila).join('')}</ul></section>`).join('');
  if (proc.length) h += `<section class="vtsec"><h3>Documentos del proceso</h3><ul class="vttl vtdocs">${proc.map(fila).join('')}</ul></section>`;
  if (!VT.conVeh(c)) h += nota('Cuando se vincule el vehículo aparecerán los documentos del vehículo y del vendedor.');
  return h;
}
function expDatos(c) {
  const e = c.exp, p = e.comprador || {}, v = e.veh || {}, u = e.ubicacion || {}, vd = e.vendedor || {}, i = e.inicial || {}, t = e.tercero || {};
  const dl = arr => `<dl class="vtdl">${arr.filter(x => x[1] != null && x[1] !== '').map(([k, val]) => `<div><dt>${esc(k)}</dt><dd>${esc(val)}</dd></div>`).join('') || '<p class="vtmut">Sin datos.</p>'}</dl>`;
  const edit = S.modo !== 'cliente' && !VT.dec(c, 'cancel');
  const ECIV = {soltero: 'Soltero(a)', casado: 'Casado(a)', divorciado: 'Divorciado(a)', viudo: 'Viudo(a)'};
  return `<section class="vtsec"><h3>Comprador ${edit ? '<button class="vtlink" data-vtedit="cli">Editar</button>' : ''}</h3>${dl(e.tipo === 'juridica' ? [['Razón social', p.razonSocial], ['RIF', p.rif], ['Correo', p.email], ['Teléfono', p.telefono], ['Representante', (p.rep || {}).nombre], ['Cédula del representante', (p.rep || {}).cedula], ['Firma con poder', p.conPoder ? 'Sí' : 'No']]
      : [['Nombres', p.nombres], ['Apellidos', p.apellidos], ['Cédula', p.cedula], ['RIF', p.rif], ['Fecha de nacimiento', dmy(p.nacimiento)], ['Correo', p.email], ['Teléfono', p.telefono], ['Estado civil', ECIV[p.estadoCivil] || p.estadoCivil], ['Situación laboral', p.laboral === 'dependiente' ? 'Relación de dependencia' : p.laboral === 'independiente' ? 'Independiente' : ''], ['Declara ISLR', p.declaraIslr === false ? 'No' : p.declaraIslr ? 'Sí' : ''], ['Monto solicitado', e.montoSolicitado ? money(e.montoSolicitado) : '']])}</section>
    <section class="vtsec"><h3>Pago de la inicial ${edit ? '<button class="vtlink" data-vtedit="ini">Editar</button>' : ''}</h3>${dl([['Paga desde', {titular: 'Cuenta del titular', tercero: 'Cuenta de un tercero', por_definir: 'Por definir'}[i.origen] || 'Por definir'], ['Tercero', t.nombre], ['Cédula o RIF del tercero', t.cedula], ['Relación con el comprador', t.relacion], ['Recibe la inicial', {ALIADO: 'El concesionario', LLEVATELO: 'Llévatelo'}[e.receptorInicial || 'ALIADO']]])}</section>
    <section class="vtsec"><h3>Vehículo ${edit ? `<button class="vtlink" data-vtedit="veh">${e.vehId ? 'Cambiar' : 'Vincular del inventario'}</button>` : ''}</h3>${e.vehId ? dl([['Marca', v.marca], ['Modelo', v.modelo], ['Versión', v.version], ['Año', v.anio], ['Condición', v.condicion === 'NUEVO' ? '0 km' : 'Usado'], ['Color', v.color], ['Serial (VIN)', v.vin], ['Placa', v.placa], ['Precio', money(v.precio, v.moneda)]]) : '<p class="vtmut">Aprobada sin vehículo todavía. El crédito puede evaluarse; seguros y tabla esperan el vehículo.</p>'}</section>
    ${e.vehId ? `<section class="vtsec"><h3>Ubicación del vehículo y firma ${edit ? '<button class="vtlink" data-vtedit="ubi">Editar</button>' : ''}</h3>${dl([['Dirección', u.direccion], ['Google Maps', u.maps], ['Contacto', u.contacto], ['Teléfono de contacto', u.telefono], ['Notas', u.notas], ['Ciudad de firma', e.ciudadFirma]])}</section>
    <section class="vtsec"><h3>Vendedor (propietario real) ${edit ? '<button class="vtlink" data-vtedit="vend">Editar</button>' : ''}</h3>${dl([['Tipo', vd.tipo === 'juridica' ? 'Persona jurídica' : vd.tipo === 'natural' ? 'Persona natural' : ''], ['Nombre o razón social', vd.nombre], ['Cédula o RIF', vd.doc], ['Correo', vd.email], ['Teléfono', vd.telefono], ['Estado civil', ECIV[vd.estadoCivil]], ['Firma con poder', vd.conPoder ? 'Sí' : '']])}</section>` : ''}
    ${S.modo === 'interno' && VT.dec(c, 'credito') ? `<section class="vtsec"><h3>Decisión de crédito</h3>${(() => { const k = VT.dec(c, 'credito'); return dl([['Resultado', {APROBADO: 'Aprobado', RECHAZADO: 'Rechazado', OBSERVADO: 'Observado'}[k.estado]], ['Monto máximo', money(k.monto)], ['Plazo', k.plazo ? k.plazo + ' meses' : ''], ['Condiciones', k.condiciones], ['Motivo', k.motivo], ['Registró', k.por], ['Fecha', fh(k.en)]]); })()}</section>` : ''}`;
}
async function cargarHist() { S.hist = await VT.cargarHistorial(S.exp); pintar(); }
function expHist() { if (!S.hist) { cargarHist(); return '<div class="vtload">Cargando historial…</div>'; }
  return `<ol class="vthist">${S.hist.map(h => `<li><time>${esc(fh(h.en))}</time><b>${esc(String(h.accion).replace(/_/g, ' ').toLowerCase().replace(/^./, x => x.toUpperCase()))}</b><span>${esc(h.detalle)}</span><small>${esc(h.por)}${h.rol ? ' · ' + esc(R[h.rol] || h.rol) : ''}</small></li>`).join('') || '<p class="vtmut">Sin eventos.</p>'}</ol>`; }
async function cargarCom() { S.com = await VT.cargarCom(S.exp); pintar(); }
function expCom() { if (!S.com) { cargarCom(); return '<div class="vtload">Cargando avisos…</div>'; }
  const EST = {PENDIENTE: 'En cola', ENVIADO: 'Enviado', SANDBOX: 'Enviado en modo prueba', ERROR: 'Error', SIN_DESTINATARIO: 'Sin destinatario', NO_ENVIADO: 'No enviado: falta el correo'};
  return (VT.config.sandbox ? nota('Modo prueba activo: los correos solo llegan a ' + esc(VT.config.sandboxEmail) + '.', 'warn') : '') +
    `<ul class="vttl">${S.com.map(m => `<li><div class="vtrm"><b>${esc(m.asunto)}</b><small>Para: ${esc(R[m.rol] || m.rol)}${(m.para || []).length ? ' · ' + esc(m.para.join(', ')) : ''} · ${esc(fh(m.creado))}</small>${m.error ? `<small class="vtwhy">${esc(m.error)}</small>` : ''}</div>${chip(m.estado, EST[m.estado] || m.estado)}</li>`).join('') || '<p class="vtmut">Todavía no hay avisos.</p>'}</ul>`; }

/* ---------- acciones por tarea ---------- */
const subir = async (id, tipo, files, extra) => { if (files && files.length) return VT.subirDoc(id, tipo, files, extra); };
const fileReq = (n, l, o) => fld(n, l, Object.assign({t: 'file', req: true}, o || {}));
const pagoForm = (concepto, o = {}) => grid(fld('monto', 'Monto pagado (USD)', {t: 'number', step: '0.01', min: 0, req: true, v: o.monto}), fld('fecha', 'Fecha del pago', {t: 'date', req: true, v: o.fecha || hoyVE()}), fld('ref', 'Referencia', {req: true, v: o.ref}), fld('medio', 'Medio o cuenta', {v: o.medio, ph: 'Zelle, transferencia, USDT…'}));
async function registrarPago(id, concepto, o, files, tipoDoc, estado) {
  if (!(num(o.monto) > 0)) throw new Error('Indica el monto pagado.');
  const pid = concepto + '-' + o.ref.replace(/[^\w-]/g, '').slice(0, 40);
  const ref = VT.expRef(id).collection('pagos').doc(pid);
  const s = await ref.get().catch(() => null); if (s && s.exists && s.data().estado !== 'OBSERVADO' && s.data().estado !== 'ANULADO') throw new Error('Ya existe un pago con esa referencia.');
  if (tipoDoc && files && files.comp && files.comp.length) await VT.subirDoc(id, tipoDoc, files.comp, {pago: pid});
  await ref.set({concepto, monto: num(o.monto), moneda: 'USD', fecha: o.fecha, ref: o.ref, medio: o.medio || '', estado, por: S.actor.email, en: nowIso(), doc: tipoDoc || ''});
  await VT.evento(id, 'PAGO_' + (estado === 'VALIDADO' ? 'REGISTRADO' : 'REPORTADO'), concepto + ' · ' + money(o.monto) + ' · ref. ' + o.ref + ' · ' + dmy(o.fecha));
  return VT.sincronizar(id);
}
const ACC = {
  B01: {btn: 'Completar', form: c => formCliente(c), run: (c, o) => guardarCliente(c, o)},
  B02: {btn: 'Registrar', t: 'Activación de cuenta y KYC', form: c => nota('La conexión con la plataforma de clientes (KYC) está pendiente. Registra aquí el resultado informado por esa plataforma.') + grid(fld('estado', 'Resultado', {t: 'sel', op: [['COMPLETADO', 'KYC completado'], ['FALLIDO', 'No se completó']], req: true}), fld('ref', 'Referencia o usuario en la plataforma')) + fld('nota', 'Observación', {t: 'area'}),
    run: (c, o) => VT.decidir(c.id, 'kyc', {estado: o.estado, ref: o.ref, nota: o.nota}, 'KYC_' + o.estado, o.nota)},
  B04: {btn: 'Firmar', t: 'Declaraciones juradas', form: c => formDecl(c), run: (c, o) => firmarDecl(c, o), ok: 'Firmar'},
  B05: {btn: 'Definir', form: c => formInicial(c), run: (c, o) => guardarInicial(c, o)},
  B05V: {btn: 'Validar', t: 'Validar al tercero pagador', form: c => { const t = c.exp.tercero || {}; return `<dl class="vtdl"><div><dt>Tercero</dt><dd>${esc(t.nombre || '')}</dd></div><div><dt>Cédula o RIF</dt><dd>${esc(t.cedula || '')}</dd></div><div><dt>Relación</dt><dd>${esc(t.relacion || '')}</dd></div></dl>` + nota('Los criterios exactos de validación del tercero están por definir.', 'warn') + grid(fld('estado', 'Resultado', {t: 'sel', op: [['VALIDADO', 'Validado'], ['RECHAZADO', 'Rechazado']]})) + fld('motivo', 'Motivo u observación', {t: 'area'}); },
    run: (c, o) => { if (o.estado === 'RECHAZADO' && !o.motivo) throw new Error('Indica el motivo.'); return VT.decidir(c.id, 'tercero', {estado: o.estado, motivo: o.motivo}, 'TERCERO_' + o.estado, o.motivo); }},
  B06: {btn: 'Vincular', form: c => formVehiculo(c), run: (c, o) => vincularVeh(c, o)},
  B06U: {btn: 'Completar', form: c => formUbic(c), run: (c, o) => guardarUbic(c, o)},
  B06V: {btn: 'Completar', form: c => formVend(c), run: (c, o) => guardarVend(c, o)},
  B07: {btn: 'Enviar', t: 'Enviar la solicitud a Crédito y Cobranza', ok: 'Enviar a evaluación', form: c => nota('Crédito y Cobranza recibirá el aviso para evaluar la solicitud con los recaudos cargados.') + fld('nota', 'Comentario para Crédito (opcional)', {t: 'area'}),
    run: (c, o) => VT.decidir(c.id, 'envio', {estado: 'ENVIADA', nota: o.nota}, 'SOLICITUD_ENVIADA_A_CREDITO', o.nota)},
  B08: {btn: 'Decidir', t: 'Decisión crediticia', form: c => formCredito(c), run: (c, o) => guardarCredito(c, o)},
  B03: {btn: 'Cargar', form: (c, t) => formSubir(t.doc), run: (c, o, f, t) => VT.subirDoc(c.id, t.doc, f.arch, {nota: o.nota})},
  R: {btn: 'Revisar', roles: t => [VT.DOC[t.doc].rev], form: (c, t) => formRevisar(c, t.doc), run: (c, o, f, t) => VT.revisarDoc(c.id, t.doc, o.res === 'ok', o.obs)},
  C01: {btn: 'Registrar', t: 'Valor asegurable', form: c => nota('Mientras Finanzas define la fórmula, el valor se registra manualmente y queda autorizado por quien lo carga.', 'warn') + `<dl class="vtdl"><div><dt>Precio del vehículo</dt><dd>${money((c.exp.veh || {}).precio, (c.exp.veh || {}).moneda)}</dd></div></dl>` + grid(fld('monto', 'Valor asegurable (USD)', {t: 'number', step: '0.01', min: 0, req: true, v: (VT.dec(c, 'valaseg') || {}).monto}), fld('base', 'Base usada', {ph: 'Factura, proforma, tasación…'})),
    run: (c, o) => { if (!(num(o.monto) > 0)) throw new Error('Indica el valor asegurable.'); return VT.decidir(c.id, 'valaseg', {estado: 'VALIDADO', monto: num(o.monto), moneda: 'USD', base: o.base, manual: true}, 'VALOR_ASEGURABLE', money(o.monto) + (o.base ? ' · ' + o.base : '')); }},
  C03: {btn: 'Registrar', roles: () => ['COMERCIAL', 'OPERACIONES'], t: 'Cotización del seguro del vehículo', form: c => formCot(c, 'VEH'), run: (c, o, f) => guardarCot(c, 'VEH', o, f)},
  C04: {btn: 'Registrar', roles: () => ['COMERCIAL', 'OPERACIONES'], t: 'Cotización del seguro de vida', form: c => formCot(c, 'VIDA'), run: (c, o, f) => guardarCot(c, 'VIDA', o, f)},
  C05: {btn: 'Publicar tabla', t: 'Tabla de amortización definitiva', form: c => formTabla(c), run: (c, o, f) => publicarTabla(c, o, f)},
  C06: {btn: 'Revisar y aceptar', t: 'Tu tabla definitiva', form: c => formAceptar(c), run: (c, o) => aceptarTabla(c, o), ok: 'Confirmar'},
  D01: {btn: 'Registrar pago', t: 'Pago de la inicial', form: c => nota('Registra el pago que recibiste del cliente. Administración lo confirmará.') + pagoForm('INICIAL') + fileReq('comp', 'Comprobante del pago'),
    run: (c, o, f) => registrarPago(c.id, 'INICIAL', o, f, 'COMP_INICIAL', 'REPORTADO')},
  D01V: {btn: 'Confirmar', t: 'Confirmar la inicial', form: c => formConfInicial(c), run: (c, o, f) => confInicial(c, o, f)},
  E01: {btn: 'Registrar', roles: () => ['OPERACIONES'], t: 'Constancia de contratación de seguros', form: c => respProv(c, ['CONST_CONTRAT']) + fileReq('arch', 'Constancia de contratación') + fld('nota', 'Observación', {t: 'area'}),
    run: async (c, o, f) => { await VT.subirDoc(c.id, 'CONST_CONTRAT', f.arch); return VT.decidir(c.id, 'segcontrat', {estado: 'VALIDADA', nota: o.nota}, 'CONTRATACION_SEGUROS_REGISTRADA', o.nota); }},
  E02: {btn: 'Registrar pago', t: 'Pago de las pólizas', form: () => pagoForm('SEGURO') + fileReq('comp', 'Comprobante de pago de las pólizas'), run: (c, o, f) => registrarPago(c.id, 'SEGURO', o, f, 'COMP_SEG', 'VALIDADO')},
  E03: {btn: 'Registrar', roles: () => ['OPERACIONES'], t: 'Pólizas emitidas y activas', form: c => respProv(c, ['POL_VEH', 'POL_VIDA']) + grid(fld('nveh', 'N.º póliza del vehículo', {req: true}), fld('nvida', 'N.º póliza de vida', {req: true}), fld('desde', 'Vigente desde', {t: 'date', req: true}), fld('hasta', 'Vigente hasta', {t: 'date', req: true})) + fileReq('pveh', 'Póliza del vehículo') + fileReq('pvida', 'Póliza de vida'),
    run: async (c, o, f) => { await VT.subirDoc(c.id, 'POL_VEH', f.pveh, {numero: o.nveh}); await VT.subirDoc(c.id, 'POL_VIDA', f.pvida, {numero: o.nvida}); return VT.decidir(c.id, 'polizas', {estado: 'LISTO', nveh: o.nveh, nvida: o.nvida, desde: o.desde, hasta: o.hasta}, 'POLIZAS_ACTIVAS', 'Vehículo ' + o.nveh + ' · Vida ' + o.nvida); }},
  E05: {btn: 'Registrar pago', t: 'Pago del GPS', form: () => nota('Responsable, importe y momento del pago del GPS están por confirmar.', 'warn') + pagoForm('GPS') + fileReq('comp', 'Comprobante del pago del GPS'), run: (c, o, f) => registrarPago(c.id, 'GPS', o, f, 'COMP_GPS', 'VALIDADO')},
  E06: {btn: 'Confirmar', t: 'GPS instalado', form: c => { const g = VT.dec(c, 'gpsorden') || {}; return (g.fechaPropuesta ? nota('Tracker propuso instalar el ' + esc(dmy(g.fechaPropuesta)) + '.') : '') + grid(fld('res', 'Resultado', {t: 'sel', op: [['ok', 'Quedó instalado'], ['inc', 'Hubo un problema']]}), fld('fecha', 'Fecha de instalación', {t: 'date', v: hoyVE()})) + fld('nota', 'Observación (obligatoria si hubo un problema)', {t: 'area'}); },
    run: (c, o) => { if (o.res === 'inc' && !o.nota) throw new Error('Describe el problema.'); return VT.decidir(c.id, 'gps', o.res === 'ok' ? {instalado: true, fecha: o.fecha, nota: o.nota, incidencia: ''} : {instalado: false, incidencia: o.nota}, o.res === 'ok' ? 'GPS_INSTALADO' : 'GPS_INCIDENCIA', o.nota); }},
  E07I: {btn: 'Cargar', roles: () => ['OPERACIONES'], t: 'Revisión de tránsito (INTT)', form: () => nota('Responsable, documentos y momento de esta revisión están por definir.', 'warn') + fileReq('arch', 'Soporte de la revisión INTT'), run: (c, o, f) => VT.subirDoc(c.id, 'INTT', f.arch)},
  E07G: {btn: 'Registrar', t: 'Asistencia vial (Tu Gruero)', form: () => nota('Quién contrata y paga este servicio está por definir.', 'warn') + grid(fld('numero', 'N.º de afiliación', {req: true}), fld('desde', 'Activo desde', {t: 'date', req: true, v: hoyVE()})),
    run: (c, o) => VT.decidir(c.id, 'servicios', {tugruero: {estado: 'ACTIVO', numero: o.numero, desde: o.desde}}, 'TU_GRUERO_ACTIVO', o.numero)},
  F01: {btn: 'Validar', t: 'Importes para contrato y liquidación', form: c => formFinval(c), run: (c, o) => guardarFinval(c, o)},
  F02: {btn: 'Autorizar', roles: () => [VT.config.autorizaLiquidacion || 'FINANZAS'], t: 'Autorizar la liquidación al concesionario', form: c => { const x = VT.dec(c, 'finval') || {}; return `<dl class="vtdl"><div><dt>Liquidación validada</dt><dd>${money(x.liquidacion)}</dd></div><div><dt>Concesionario</dt><dd>${esc((c.exp.org || {}).nombre || '')}</dd></div></dl>` + nota('El momento exacto del desembolso está por definir.', 'warn') + fld('monto', 'Monto autorizado (USD)', {t: 'number', step: '0.01', req: true, v: x.liquidacion}); },
    run: (c, o) => VT.decidir(c.id, 'liqauth', {estado: 'AUTORIZADA', monto: num(o.monto)}, 'LIQUIDACION_AUTORIZADA', money(o.monto))},
  F03: {btn: 'Registrar pago', t: 'Pago al concesionario', form: c => `<dl class="vtdl"><div><dt>Autorizado</dt><dd>${money((VT.dec(c, 'liqauth') || {}).monto)}</dd></div></dl>` + pagoForm('LIQUIDACION', {monto: (VT.dec(c, 'liqauth') || {}).monto}) + fileReq('comp', 'Comprobante del pago'),
    run: (c, o, f) => registrarPago(c.id, 'LIQUIDACION', o, f, 'COMP_LIQ', 'VALIDADO')},
  F04: {btn: 'Confirmar', t: 'Recepción del pago del vehículo', form: c => { const p = VT.pagosDe(c, 'LIQUIDACION').find(x => x.estado === 'VALIDADO') || {}; return `<dl class="vtdl"><div><dt>Monto</dt><dd>${money(p.monto)}</dd></div><div><dt>Fecha</dt><dd>${esc(dmy(p.fecha))}</dd></div><div><dt>Referencia</dt><dd>${esc(p.ref || '')}</dd></div></dl>` + grid(fld('res', '¿Lo recibiste?', {t: 'sel', op: [['RECIBIDO', 'Sí, lo recibí completo'], ['DISCREPANCIA', 'Hay una diferencia']]})) + fld('nota', 'Detalle de la diferencia', {t: 'area'}); },
    run: (c, o) => { if (o.res === 'DISCREPANCIA' && !o.nota) throw new Error('Describe la diferencia.'); return VT.decidir(c.id, 'liqacuse', {estado: o.res, nota: o.nota}, 'LIQUIDACION_' + o.res, o.nota); }},
  G02: {btn: 'Registrar', t: 'Contrato y anexos', form: () => fileReq('arch', 'Contrato y anexos', {multi: true}) + fld('notaria', 'Revisión notarial completada', {t: 'chk', req: true}), run: async (c, o, f) => { await VT.subirDoc(c.id, 'CONTRATO', f.arch); return VT.decidir(c.id, 'legal', {contrato: {estado: 'REVISADO_NOTARIA', en: nowIso()}}, 'CONTRATO_LISTO', 'Contrato con revisión notarial'); }},
  G03: {btn: 'Designar', t: 'Apoderado', form: c => { const ap = VT.config.apoderados || []; return (ap.length ? fld('sel', 'Apoderado', {t: 'sel', op: [['', 'Elegir…']].concat(ap.map((a, i) => [String(i), a.nombre + (a.ciudad ? ' · ' + a.ciudad : '')]))}) + '<p class="vtmut">O escribe otro:</p>' : '') + grid(fld('nombre', 'Nombre del apoderado'), fld('email', 'Correo del apoderado', {t: 'email'})) + nota('Ciudad de firma: ' + esc(c.exp.ciudadFirma || 'sin definir')); },
    run: (c, o) => { const ap = VT.config.apoderados || []; const a = o.sel !== '' && o.sel != null && ap[+o.sel] ? ap[+o.sel] : {nombre: o.nombre, email: o.email}; if (!a.nombre) throw new Error('Elige o escribe el apoderado.'); return VT.decidir(c.id, 'legal', {apoderado: a}, 'APODERADO_DESIGNADO', a.nombre); }},
  G04: {btn: 'Cargar PUB', t: 'Planilla Única Bancaria', form: () => fileReq('arch', 'PUB') + fld('monto', 'Monto a pagar (USD o Bs según la planilla)', {t: 'number', step: '0.01', req: true}), run: async (c, o, f) => { await VT.subirDoc(c.id, 'PUB', f.arch); return VT.decidir(c.id, 'legal', {pub: {solicitada: true, monto: num(o.monto)}}, 'PUB_SOLICITADA', money(o.monto)); }},
  G05: {btn: 'Registrar pago', t: 'Pago de la PUB', form: c => `<dl class="vtdl"><div><dt>Monto de la PUB</dt><dd>${esc(((VT.dec(c, 'legal') || {}).pub || {}).monto || '')}</dd></div></dl>` + pagoForm('PUB') + fileReq('comp', 'Comprobante de pago de la PUB'), run: (c, o, f) => registrarPago(c.id, 'PUB', o, f, 'COMP_PUB', 'VALIDADO')},
  G06: {btn: 'Programar', t: 'Firma en notaría', form: c => { const ci = (VT.dec(c, 'legal') || {}).cita || {}; return grid(fld('fecha', 'Fecha', {t: 'date', req: true, v: ci.fecha}), fld('hora', 'Hora', {t: 'time', req: true, v: ci.hora}), fld('ciudad', 'Ciudad', {req: true, v: ci.ciudad || c.exp.ciudadFirma}), fld('lugar', 'Notaría o lugar', {req: true, v: ci.lugar})) + fld('instrucciones', 'Instrucciones para las partes', {t: 'area', v: ci.instrucciones}); },
    run: (c, o) => { const prev = (VT.dec(c, 'legal') || {}).cita || {}; return VT.decidir(c.id, 'legal', {cita: {fecha: o.fecha, hora: o.hora, ciudad: o.ciudad, lugar: o.lugar, instrucciones: o.instrucciones, v: (prev.v || 0) + 1}}, 'FIRMA_PROGRAMADA', dmy(o.fecha) + ' ' + o.hora + ' · ' + o.lugar); }},
  G07: {btn: 'Registrar', t: 'Resultado de la firma', form: () => grid(fld('res', 'Resultado', {t: 'sel', op: [['CONFIRMADA', 'Se firmó'], ['FALLIDA', 'No se firmó']]})) + fld('arch', 'Contrato firmado y documentación final', {t: 'file', multi: true, h: 'Obligatorio si se firmó'}) + fld('nota', 'Observación', {t: 'area'}),
    run: async (c, o, f) => { if (o.res === 'CONFIRMADA') { if (!f.arch || !f.arch.length) throw new Error('Carga el contrato firmado.'); await VT.subirDoc(c.id, 'CONTRATO_FIRMADO', f.arch); } else if (!o.nota) throw new Error('Indica qué pasó.');
      return VT.decidir(c.id, 'legal', {firma: {estado: o.res, nota: o.nota, en: nowIso()}}, 'FIRMA_' + o.res, o.nota); }},
  H01: {btn: 'Confirmar', t: 'Carpeta y material POP', form: () => nota('El estándar exacto del material está por definir con Mercadeo.', 'warn') + grid(fld('res', 'Estado', {t: 'sel', op: [['CONFIRMADO', 'Listo para la entrega'], ['FALTANTE', 'Falta material']]})) + fld('nota', 'Detalle', {t: 'area'}),
    run: (c, o) => VT.decidir(c.id, 'material', {estado: o.res, nota: o.nota}, 'MATERIAL_' + o.res, o.nota)},
  H03: {btn: 'Confirmar entrega', t: 'Entrega del vehículo', form: c => `<ul class="vtchk">${VT.checkEntrega(c).map(x => `<li class="ok">${ico.ok}<span>${esc(x.t)}</span></li>`).join('')}</ul>` + grid(fld('fecha', 'Fecha de entrega', {t: 'date', req: true, v: hoyVE()}), fld('recibe', 'Recibió', {req: true, v: nombreCli(c.exp)})) + fld('nota', 'Observación', {t: 'area'}),
    run: async (c, o) => { const r = await VT.decidir(c.id, 'entrega', {fecha: o.fecha, recibe: o.recibe, nota: o.nota}, 'VEHICULO_ENTREGADO', dmy(o.fecha) + ' · ' + o.recibe);
      if (c.exp.vehId) await VT.db.collection('vta_veh').doc(c.exp.vehId).set({estado: 'VENDIDO', actualizado: nowIso()}, {merge: true}).catch(() => {}); return r; }},
  H04: {btn: 'Subir foto', t: 'Foto de entrega', form: () => nota('Cliente, vehículo, carpeta Llévatelo y material POP en la misma foto.') + fileReq('arch', 'Foto de entrega', {multi: true}), run: (c, o, f) => VT.subirDoc(c.id, 'FOTO_ENTREGA', f.arch)},
  H05: {btn: 'Incorporar', t: 'Incorporación a la cartera', form: c => nota('El crédito aparece en la cartera cuando contabilidad lo registra. Aquí se deja constancia de que Cobranza recibió el expediente y la tabla aceptada.') + fld('nota', 'Observación', {t: 'area'}),
    run: (c, o) => VT.decidir(c.id, 'cobranza', {estado: 'INCORPORADO', nota: o.nota}, 'INCORPORADO_A_COBRANZA', o.nota)}
};
U.ACC = ACC;

/* formularios de datos del expediente */
function formCliente(c) { const e = c ? c.exp : {}, p = e.comprador || {}, tipo = e.tipo || 'natural';
  return `<div class="vtseg vttipo" role="radiogroup" aria-label="Tipo de comprador"><label><input type="radio" name="tipo" value="natural"${tipo === 'natural' ? ' checked' : ''}> Persona natural</label><label><input type="radio" name="tipo" value="juridica"${tipo === 'juridica' ? ' checked' : ''}> Persona jurídica</label></div>
  <div data-tipo="natural"${tipo === 'natural' ? '' : ' hidden'}>${grid(fld('nombres', 'Nombres', {v: p.nombres}), fld('apellidos', 'Apellidos', {v: p.apellidos}), fld('cedula', 'Cédula', {v: p.cedula, ph: 'V-12345678'}), fld('rif', 'RIF', {v: p.rif, ph: 'V-12345678-9'}), fld('nacimiento', 'Fecha de nacimiento', {t: 'date', v: p.nacimiento}),
    fld('estadoCivil', 'Estado civil', {t: 'sel', v: p.estadoCivil, op: [['', 'Elegir…'], ['soltero', 'Soltero(a)'], ['casado', 'Casado(a)'], ['divorciado', 'Divorciado(a)'], ['viudo', 'Viudo(a)']]}), fld('laboral', 'Situación laboral', {t: 'sel', v: p.laboral, op: [['', 'Elegir…'], ['dependiente', 'Relación de dependencia'], ['independiente', 'Independiente']]}), fld('declaraIslr', '¿Declara ISLR?', {t: 'sel', v: p.declaraIslr === false ? 'no' : p.declaraIslr ? 'si' : '', op: [['', 'Elegir…'], ['si', 'Sí'], ['no', 'No']]}))}</div>
  <div data-tipo="juridica"${tipo === 'juridica' ? '' : ' hidden'}>${grid(fld('razonSocial', 'Razón social', {v: p.razonSocial}), fld('rifj', 'RIF de la empresa', {v: p.rif}), fld('repNombre', 'Representante que firmará', {v: (p.rep || {}).nombre}), fld('repCedula', 'Cédula del representante', {v: (p.rep || {}).cedula}), fld('conPoder', 'Firma con poder de representación', {t: 'sel', v: p.conPoder ? 'si' : 'no', op: [['no', 'No'], ['si', 'Sí']]}))}</div>
  ${grid(fld('email', 'Correo del cliente', {t: 'email', req: true, v: p.email, h: 'Con este correo el cliente entra a firmar y aceptar su tabla'}), fld('telefono', 'Teléfono', {t: 'tel', req: true, v: p.telefono}), fld('montoSolicitado', 'Monto a financiar estimado (USD)', {t: 'number', step: '0.01', v: e.montoSolicitado}))}`; }
const SI = v => v === 'si' ? true : v === 'no' ? false : null;
async function guardarCliente(c, o) { const tipo = o.tipo || 'natural';
  const comp = tipo === 'juridica' ? {razonSocial: o.razonSocial, rif: o.rifj, email: o.email.toLowerCase(), telefono: o.telefono, rep: {nombre: o.repNombre, cedula: o.repCedula}, conPoder: o.conPoder === 'si'}
    : {nombres: o.nombres, apellidos: o.apellidos, cedula: o.cedula, rif: o.rif, nacimiento: o.nacimiento, email: o.email.toLowerCase(), telefono: o.telefono, estadoCivil: o.estadoCivil, laboral: o.laboral, declaraIslr: SI(o.declaraIslr)};
  if (tipo === 'natural' && !(o.nombres && o.apellidos && o.cedula)) throw new Error('Nombres, apellidos y cédula son obligatorios.');
  if (tipo === 'juridica' && !(o.razonSocial && o.rifj)) throw new Error('Razón social y RIF son obligatorios.');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(o.email)) throw new Error('Revisa el correo del cliente.');
  const datos = {tipo, comprador: comp, clienteEmail: comp.email, montoSolicitado: num(o.montoSolicitado)};
  if (!c) return datos;
  await VT.actualizarExp(c.id, datos, 'Datos del comprador'); }
function formInicial(c) { const e = c ? c.exp : {}, i = e.inicial || {}, t = e.tercero || {};
  return grid(fld('origen', '¿Desde qué cuenta se pagará la inicial?', {t: 'sel', v: i.origen || '', op: [['', 'Elegir…'], ['titular', 'Cuenta del titular'], ['tercero', 'Cuenta de un tercero'], ['por_definir', 'Por definir']]}), fld('receptor', '¿Quién recibe la inicial?', {t: 'sel', v: e.receptorInicial || 'ALIADO', op: [['ALIADO', 'El concesionario'], ['LLEVATELO', 'Llévatelo']], h: 'Por defecto la recibe el concesionario'}))
    + `<div class="vtsub">${grid(fld('tnombre', 'Nombre del tercero', {v: t.nombre}), fld('tcedula', 'Cédula o RIF del tercero', {v: t.cedula}), fld('trelacion', 'Relación con el comprador', {v: t.relacion}))}<small class="vtmut">Solo si paga un tercero.</small></div>`; }
async function guardarInicial(c, o) { if (o.origen === 'tercero' && !(o.tnombre && o.tcedula)) throw new Error('Indica nombre y cédula o RIF del tercero.');
  const datos = {inicial: {origen: o.origen || 'por_definir'}, receptorInicial: o.receptor || 'ALIADO', tercero: o.origen === 'tercero' ? {nombre: o.tnombre, cedula: o.tcedula, relacion: o.trelacion} : {}};
  if (!c) return datos; await VT.actualizarExp(c.id, datos, 'Origen de la inicial'); }
function formVehiculo(c) { const disp = S.veh.filter(v => (!v.expId || (c && v.expId === c.id)) && ['PUBLICADO', 'APROBADO', 'EN_REVISION', 'RESERVADO'].includes(v.estado) && (S.modo !== 'interno' || !c || v.orgId === c.exp.orgId));
  if (!disp.length) return nota('No hay vehículos disponibles en tu flota. Carga uno en «Mi flota» y vuelve aquí.', 'warn');
  return fld('veh', 'Vehículo del inventario', {t: 'sel', req: true, v: c && c.exp.vehId, op: [['', 'Elegir…']].concat(disp.map(v => [v.id, [v.marca, v.modelo, v.anio, v.condicion === 'NUEVO' ? '0 km' : 'usado', v.placa || v.vin || ''].filter(Boolean).join(' · ') + ' · ' + money(v.precio, v.moneda)]))}); }
async function vincularVeh(c, o) { const v = S.veh.find(x => x.id === o.veh); if (!v) throw new Error('Elige un vehículo.');
  const prev = c.exp.vehId; const snap = {marca: v.marca, modelo: v.modelo, version: v.version || '', anio: v.anio, condicion: v.condicion, color: v.color || '', vin: v.vin || '', placa: v.placa || '', precio: v.precio, moneda: v.moneda || 'USD'};
  const datos = {vehId: v.id, veh: snap}; if (!c.exp.vendedor || !c.exp.vendedor.nombre) datos.vendedor = v.vendedor || {}; if (!c.exp.ubicacion || !c.exp.ubicacion.direccion) datos.ubicacion = v.ubicacion || {};
  if (prev && prev !== v.id) { await VT.db.collection('vta_veh').doc(prev).set({expId: null, estado: 'APROBADO', actualizado: nowIso()}, {merge: true}).catch(() => {});
    /* un cambio de vehículo anula lo que dependía del anterior */
    for (const n of ['valaseg', 'segsol', 'gpsorden', 'finval']) if (VT.dec(c, n)) await VT.decidir(c.id, n, {estado: 'ANULADO'}, 'ANULADO_POR_CAMBIO_DE_VEHICULO', n);
    for (const k of Object.keys(c.cotiz || {})) await VT.expRef(c.id).collection('cotiz').doc(k).set({estado: 'ANULADA'}, {merge: true}); }
  await VT.db.collection('vta_veh').doc(v.id).set({expId: c.id, estado: 'RESERVADO', actualizado: nowIso()}, {merge: true});
  await VT.actualizarExp(c.id, datos, 'Vehículo vinculado: ' + [snap.marca, snap.modelo, snap.anio].join(' ')); }
function formUbic(c) { const u = (c && c.exp.ubicacion) || {}; return grid(fld('direccion', 'Dirección donde está el vehículo', {req: true, v: u.direccion, w: true}), fld('maps', 'Enlace de Google Maps', {v: u.maps}), fld('contacto', 'Persona de contacto', {req: true, v: u.contacto}), fld('telefono', 'Teléfono de contacto', {t: 'tel', req: true, v: u.telefono}), fld('ciudadFirma', 'Ciudad de firma', {req: true, v: c && c.exp.ciudadFirma})) + fld('notas', 'Notas para seguros y GPS', {t: 'area', v: u.notas}); }
async function guardarUbic(c, o) { await VT.actualizarExp(c.id, {ubicacion: {direccion: o.direccion, maps: o.maps, contacto: o.contacto, telefono: o.telefono, notas: o.notas}, ciudadFirma: o.ciudadFirma}, 'Ubicación y ciudad de firma'); }
function formVend(c, v) { v = v || (c && c.exp.vendedor) || {}; return grid(fld('vtipo', 'Tipo de vendedor', {t: 'sel', req: true, v: v.tipo, op: [['', 'Elegir…'], ['natural', 'Persona natural'], ['juridica', 'Persona jurídica']]}), fld('vnombre', 'Nombre o razón social', {req: true, v: v.nombre}), fld('vdoc', 'Cédula o RIF', {v: v.doc}), fld('vemail', 'Correo', {t: 'email', req: true, v: v.email}), fld('vtel', 'Teléfono', {t: 'tel', req: true, v: v.telefono}),
  fld('vcivil', 'Estado civil (persona natural)', {t: 'sel', v: v.estadoCivil, op: [['', '—'], ['soltero', 'Soltero(a)'], ['casado', 'Casado(a)'], ['divorciado', 'Divorciado(a)'], ['viudo', 'Viudo(a)']]}), fld('vpoder', 'Firma con poder (persona jurídica)', {t: 'sel', v: v.conPoder ? 'si' : 'no', op: [['no', 'No'], ['si', 'Sí']]})); }
const leerVend = o => ({tipo: o.vtipo, nombre: o.vnombre, doc: o.vdoc, email: (o.vemail || '').toLowerCase(), telefono: o.vtel, estadoCivil: o.vcivil, conPoder: o.vpoder === 'si'});
async function guardarVend(c, o) { await VT.actualizarExp(c.id, {vendedor: leerVend(o)}, 'Datos del vendedor'); }

function formSubir(tipo) { const d = VT.DOC[tipo] || {}; return nota(`<b>${esc(d.nombre)}</b> · lo solicita ${esc(d.solicita || 'Llévatelo')}${d.vence ? '. Debe estar vigente y legible.' : '.'}${d.periodo ? ' Carga los tres meses (puedes seleccionar varios archivos).' : ''}`) + fileReq('arch', 'Archivo', {multi: true}) + fld('nota', 'Comentario (opcional)', {t: 'area', rows: 2}); }
function formRevisar(c, tipo) { const d = VT.DOC[tipo], x = c.docs[tipo] || {}, cur = (x.versiones || []).slice(-1)[0];
  return nota(`<b>${esc(d.nombre)}</b> · versión ${cur ? cur.v : '—'}`) + (cur ? `<p class="vtfiles">${cur.archivos.map((a, i) => `<button type="button" class="vtlink" data-vtdl="${esc(tipo)}" data-vti="${i}">${ico.dl}${esc(a.nombre)}</button>`).join('')}</p>` : '')
    + grid(fld('res', 'Resultado', {t: 'sel', op: [['ok', 'Validado: cumple'], ['obs', 'Observado: hay que corregirlo']]})) + fld('obs', 'Qué hay que corregir (obligatorio si se observa)', {t: 'area'}); }
function formCredito(c) { const k = VT.dec(c, 'credito') || {};
  const docs = VT.reqs(c, d => d.credito && VT.docCargado(c, d.tipo));
  return `<p class="vtmut">Revisa cada recaudo en la pestaña Documentos antes de decidir.</p>` + grid(fld('estado', 'Decisión', {t: 'sel', req: true, v: k.estado, op: [['', 'Elegir…'], ['APROBADO', 'Aprobar'], ['OBSERVADO', 'Observar: pedir correcciones'], ['RECHAZADO', 'Rechazar']]}),
    fld('monto', 'Monto máximo aprobado (USD)', {t: 'number', step: '0.01', v: k.monto}), fld('plazo', 'Plazo máximo (meses)', {t: 'number', v: k.plazo}), fld('tasa', 'Tasa anual (%)', {t: 'number', step: '0.01', v: k.tasa}))
    + fld('condiciones', 'Condiciones de la aprobación', {t: 'area', v: k.condiciones}) + fld('motivo', 'Motivo (obligatorio si se observa o rechaza)', {t: 'area', v: k.motivo})
    + (docs.length ? sec('Documentos a corregir (si observas)', docs.map(d => fld('obsdoc_' + d.tipo, d.nombre, {t: 'chk'})).join('')) : ''); }
async function guardarCredito(c, o) { if (o.estado === 'APROBADO' && !(num(o.monto) > 0 && num(o.plazo) > 0)) throw new Error('Indica monto y plazo aprobados.');
  if (o.estado !== 'APROBADO' && !o.motivo) throw new Error('Indica el motivo.');
  const obs = []; if (o.estado === 'OBSERVADO') for (const k of Object.keys(o)) if (k.startsWith('obsdoc_') && o[k]) { const t = k.slice(7); obs.push({doc: t}); await VT.revisarDoc(c.id, t, false, o.motivo); }
  if (o.estado === 'OBSERVADO' && !obs.length) obs.push({texto: o.motivo, resuelta: false});
  return VT.decidir(c.id, 'credito', {estado: o.estado, monto: num(o.monto), moneda: 'USD', plazo: num(o.plazo), tasa: num(o.tasa), condiciones: o.condiciones, motivo: o.estado === 'APROBADO' ? '' : o.motivo, obs}, 'CREDITO_' + o.estado, o.estado === 'APROBADO' ? money(o.monto) + ' · ' + o.plazo + ' meses' : o.motivo); }
function respProv(c, tipos) { const rs = S.resp.filter(r => tipos.includes(r.tipo)); if (!rs.length) return '';
  return sec('Recibido por el enlace del proveedor', rs.map(r => `<p class="vtfiles"><b>${esc((VT.DOC[r.tipo] || {}).nombre || r.tipo)}</b> ${r.monto ? '· ' + money(r.monto) : ''} ${r.nota ? '· ' + esc(r.nota) : ''} <small class="vtmut">${esc(fh(r.en))}</small> ${(r.archivos || []).map((a, i) => `<button type="button" class="vtlink" data-vtdlr="${esc(r.id)}" data-vti="${i}">${ico.dl}${esc(a.nombre)}</button>`).join('')}</p>`).join('') + nota('Descarga lo recibido y cárgalo aquí para registrarlo oficialmente.')); }
function formCot(c, k) { const x = (c.cotiz || {})[k] || {}, doc = k === 'VEH' ? 'COT_VEH' : 'COT_VIDA', yaRecibida = x.estado === 'RECIBIDA';
  const val = S.actor.super || misRoles().includes('COMERCIAL');
  if (yaRecibida && val) return `<dl class="vtdl"><div><dt>Aseguradora</dt><dd>${esc(x.aseguradora || '')}</dd></div><div><dt>Prima anual</dt><dd>${money(x.prima)}</dd></div><div><dt>Registró</dt><dd>${esc(x.por || '')}</dd></div></dl>` + grid(fld('res', 'Resultado', {t: 'sel', op: [['VALIDADA', 'Validar la cotización'], ['OBSERVADA', 'Observar']]})) + fld('motivo', 'Observación', {t: 'area'}) + '<input type="hidden" name="modo" value="validar">';
  return respProv(c, [doc]) + grid(fld('aseguradora', 'Aseguradora', {req: true, v: x.aseguradora}), fld('prima', 'Prima anual (USD)', {t: 'number', step: '0.01', req: true, v: x.prima})) + fileReq('arch', 'Cotización formal') + (k === 'VIDA' ? nota('Beneficiario del seguro de vida: Llévatelo.') : '') + (val ? '' : nota('Comercial validará la cotización.')); }
async function guardarCot(c, k, o, f) { const ref = VT.expRef(c.id).collection('cotiz').doc(k), val = S.actor.super || misRoles().includes('COMERCIAL');
  if (o.modo === 'validar') { if (o.res === 'OBSERVADA' && !o.motivo) throw new Error('Indica la observación.'); await ref.set({estado: o.res, motivo: o.motivo || '', validadoPor: S.actor.email, validadoEn: nowIso()}, {merge: true}); await VT.evento(c.id, 'COTIZACION_' + k + '_' + o.res, o.motivo); return VT.sincronizar(c.id); }
  await VT.subirDoc(c.id, k === 'VEH' ? 'COT_VEH' : 'COT_VIDA', f.arch);
  await ref.set({estado: val ? 'VALIDADA' : 'RECIBIDA', aseguradora: o.aseguradora, prima: num(o.prima), por: S.actor.email, en: nowIso(), motivo: ''});
  await VT.evento(c.id, 'COTIZACION_' + k + (val ? '_VALIDADA' : '_RECIBIDA'), o.aseguradora + ' · ' + money(o.prima)); return VT.sincronizar(c.id); }
function formTabla(c) { const k = VT.dec(c, 'credito') || {}, t = VT.tablaVigente(c) || {}, v = c.exp.veh || {}, cv = (c.cotiz || {}).VEH || {}, cvi = (c.cotiz || {}).VIDA || {};
  return `<dl class="vtdl"><div><dt>Aprobado</dt><dd>${money(k.monto)} · ${esc(k.plazo || '')} meses</dd></div><div><dt>Precio del vehículo</dt><dd>${money(v.precio, v.moneda)}</dd></div><div><dt>Seguros (prima anual)</dt><dd>${money((cv.prima || 0) + (cvi.prima || 0))}</dd></div></dl>`
    + nota('La regla de la fecha de primera cuota está por definir: se registra manualmente.', 'warn')
    + grid(fld('monto', 'Monto financiado (USD)', {t: 'number', step: '0.01', req: true, v: t.monto}), fld('inicial', 'Inicial (USD)', {t: 'number', step: '0.01', req: true, v: t.inicial}), fld('plazo', 'Plazo (meses)', {t: 'number', req: true, v: t.plazo || k.plazo}), fld('tasa', 'Tasa anual (%)', {t: 'number', step: '0.01', req: true, v: t.tasa || k.tasa}),
      fld('cuota', 'Cuota mensual (USD)', {t: 'number', step: '0.01', req: true, v: t.cuota}), fld('primera', 'Fecha de la primera cuota', {t: 'date', req: true, v: t.primera}), fld('seguro', 'Seguros anuales (USD)', {t: 'number', step: '0.01', v: t.seguro || ((cv.prima || 0) + (cvi.prima || 0)) || ''}), fld('gpsAnos', 'Años de servicio GPS', {t: 'number', req: true, v: t.gpsAnos}))
    + fileReq('arch', 'Tabla de amortización (PDF)') + fld('nota', 'Nota para el cliente', {t: 'area', v: t.nota}); }
async function publicarTabla(c, o, f) { const prev = (c.tablas || []).filter(t => t.estado === 'PUBLICADA'); const v = Math.max(0, ...(c.tablas || []).map(t => t.version || 0)) + 1;
  const k = VT.dec(c, 'credito') || {}; if (k.monto && num(o.monto) > k.monto + 0.005) throw new Error('El monto financiado supera el aprobado por Crédito (' + money(k.monto) + ').');
  await VT.subirDoc(c.id, 'TABLA_DEF', f.arch, {version: v});
  for (const p of prev) await VT.expRef(c.id).collection('tablas').doc(p.id).set({estado: 'SUSTITUIDA'}, {merge: true});
  await VT.expRef(c.id).collection('tablas').doc('v' + v).set({version: v, estado: 'PUBLICADA', monto: num(o.monto), inicial: num(o.inicial), plazo: num(o.plazo), tasa: num(o.tasa), cuota: num(o.cuota), primera: o.primera, seguro: num(o.seguro), gpsAnos: num(o.gpsAnos), nota: o.nota, por: S.actor.email, en: nowIso()});
  await VT.evento(c.id, 'TABLA_PUBLICADA', 'Versión ' + v + ' · ' + money(o.monto) + ' · ' + o.plazo + ' meses · cuota ' + money(o.cuota)); return VT.sincronizar(c.id); }
function formAceptar(c) { const t = VT.tablaVigente(c); if (!t) return nota('Todavía no hay tabla publicada.');
  const cur = ((c.docs.TABLA_DEF || {}).versiones || []).slice(-1)[0];
  return tablaHtml(t) + (cur ? `<p class="vtfiles">${cur.archivos.map((a, i) => `<button type="button" class="vtlink" data-vtdl="TABLA_DEF" data-vti="${i}">${ico.dl}${esc(a.nombre)}</button>`).join('')}</p>` : '')
    + grid(fld('res', 'Tu respuesta', {t: 'sel', op: [['ACEPTADA', 'Acepto la tabla definitiva'], ['RECHAZADA', 'No estoy de acuerdo']]}), fld('nombre', 'Tu nombre completo', {req: true}), fld('cedula', 'Tu cédula', {req: true})) + fld('motivo', 'Si no estás de acuerdo, cuéntanos por qué', {t: 'area'}); }
async function aceptarTabla(c, o) { const t = VT.tablaVigente(c); const p = c.exp.comprador || {};
  if (o.res === 'RECHAZADA' && !o.motivo) throw new Error('Cuéntanos el motivo.');
  if (p.cedula && norm(o.cedula).replace(/\W/g, '') !== norm(p.cedula).replace(/\W/g, '')) throw new Error('La cédula no coincide con la registrada en tu solicitud.');
  await VT.decidir(c.id, 'aceptacion', {version: t.version, estado: o.res, nombre: o.nombre, cedula: o.cedula, motivo: o.motivo, ua: navigator.userAgent.slice(0, 200)}, 'TABLA_' + o.res, 'Versión ' + t.version + (o.motivo ? ' · ' + o.motivo : '')); return VT.sincronizar(c.id); }
const TXT_DECL = {ORIGEN: 'Declaro bajo fe de juramento que los fondos con los que pagaré la inicial y las cuotas de este financiamiento provienen de actividades lícitas, y que no guardan relación con legitimación de capitales, financiamiento al terrorismo ni otros delitos.',
  DATOS: 'Autorizo a Llévatelo a tratar mis datos personales y los documentos que entrego para evaluar, formalizar y administrar este financiamiento, y a compartirlos con las aseguradoras, el proveedor de GPS y la notaría solo para ese fin.',
  DIVISAS: 'Declaro que conozco y acepto que las obligaciones de este financiamiento se pagan en dólares de los Estados Unidos de América.'};
function formDecl(c) { return nota('Texto provisional: el texto definitivo y el mecanismo de firma están pendientes de validación por Legal.', 'warn') + VT.DECL.map(d => { const f = (c.firmas || {})[d.id];
  return sec(d.nombre, `<p class="vtdecl">${esc(TXT_DECL[d.id])}</p>`, f ? nota('Firmada el ' + esc(fh(f.en)) + '.', 'ok') : fld('d_' + d.id, 'Leí y acepto esta declaración', {t: 'chk', req: true})); }).join('')
  + grid(fld('nombre', 'Tu nombre completo', {req: true}), fld('cedula', 'Tu cédula', {req: true})); }
async function firmarDecl(c, o) { const p = c.exp.comprador || {};
  if (p.cedula && norm(o.cedula).replace(/\W/g, '') !== norm(p.cedula).replace(/\W/g, '')) throw new Error('La cédula no coincide con la registrada en tu solicitud.');
  for (const d of VT.DECL) { if ((c.firmas || {})[d.id]) continue; const texto = TXT_DECL[d.id];
    const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto)))].map(x => x.toString(16).padStart(2, '0')).join('');
    await VT.expRef(c.id).collection('firmas').doc(d.id).set({decl: d.id, nombre: o.nombre, cedula: o.cedula, email: S.actor.email, en: nowIso(), textoHash: h, textoVersion: 'provisional-1', ua: navigator.userAgent.slice(0, 200)});
    await VT.evento(c.id, 'DECLARACION_FIRMADA', d.nombre); }
  return VT.sincronizar(c.id); }
function formConfInicial(c) { const ps = VT.pagosDe(c, 'INICIAL').filter(p => p.estado === 'REPORTADO'), t = VT.tablaVigente(c) || {};
  return `<dl class="vtdl"><div><dt>Inicial según la tabla</dt><dd>${money(t.inicial)}</dd></div>${ps.map(p => `<div><dt>Reportado por el concesionario</dt><dd>${money(p.monto)} · ${esc(dmy(p.fecha))} · ref. ${esc(p.ref)}</dd></div>`).join('')}</dl>`
    + grid(fld('res', 'Resultado', {t: 'sel', op: [['ok', 'Confirmar la recepción'], ['obs', 'Observar el pago reportado']]}), fld('monto', 'Monto recibido (USD)', {t: 'number', step: '0.01', v: (ps[0] || {}).monto}), fld('fecha', 'Fecha', {t: 'date', v: (ps[0] || {}).fecha || hoyVE()}), fld('ref', 'Referencia', {v: (ps[0] || {}).ref}), fld('cuenta', 'Cuenta donde se recibió', {ph: 'Banco o cuenta'}))
    + fld('motivo', 'Observación (obligatoria si se observa)', {t: 'area'}); }
async function confInicial(c, o) { const ps = VT.pagosDe(c, 'INICIAL').filter(p => p.estado === 'REPORTADO');
  if (o.res === 'obs') { if (!o.motivo) throw new Error('Indica la observación.'); for (const p of ps) await VT.expRef(c.id).collection('pagos').doc(p.id).set({estado: 'OBSERVADO', obs: o.motivo, revisadoPor: S.actor.email, revisadoEn: nowIso()}, {merge: true}); await VT.evento(c.id, 'INICIAL_OBSERVADA', o.motivo); return VT.sincronizar(c.id); }
  if (!(num(o.monto) > 0) || !o.ref) throw new Error('Indica monto y referencia recibidos.');
  for (const p of ps) await VT.expRef(c.id).collection('pagos').doc(p.id).set({estado: 'VALIDADO', revisadoPor: S.actor.email, revisadoEn: nowIso()}, {merge: true});
  if (!ps.length) await VT.expRef(c.id).collection('pagos').doc('INICIAL-' + o.ref.replace(/[^\w-]/g, '').slice(0, 40)).set({concepto: 'INICIAL', monto: num(o.monto), moneda: 'USD', fecha: o.fecha, ref: o.ref, medio: o.cuenta || '', estado: 'VALIDADO', por: S.actor.email, en: nowIso()});
  return VT.decidir(c.id, 'inicial', {estado: 'CONFIRMADA', monto: num(o.monto), fecha: o.fecha, ref: o.ref, cuenta: o.cuenta}, 'INICIAL_CONFIRMADA', money(o.monto) + ' · ref. ' + o.ref); }
function formFinval(c) { const t = VT.tablaVigente(c) || {}, v = c.exp.veh || {}, x = VT.dec(c, 'finval') || {};
  return nota('El cálculo de la liquidación por convenio, impuestos y ajustes de notaría está por definir: registra los importes validados.', 'warn')
    + grid(fld('precio', 'Precio del vehículo (USD)', {t: 'number', step: '0.01', req: true, v: x.precio || v.precio}), fld('inicial', 'Inicial (USD)', {t: 'number', step: '0.01', req: true, v: x.inicial || t.inicial}), fld('financiado', 'Monto financiado (USD)', {t: 'number', step: '0.01', req: true, v: x.financiado || t.monto}), fld('liquidacion', 'Liquidación al concesionario (USD)', {t: 'number', step: '0.01', req: true, v: x.liquidacion}))
    + fld('nota', 'Detalle (retenciones, comisiones, ajustes)', {t: 'area', v: x.nota}); }
async function guardarFinval(c, o) { const t = VT.tablaVigente(c) || {};
  return VT.decidir(c.id, 'finval', {estado: 'VALIDADA', tablaV: t.version, precio: num(o.precio), inicial: num(o.inicial), financiado: num(o.financiado), liquidacion: num(o.liquidacion), nota: o.nota}, 'IMPORTES_VALIDADOS', 'Liquidación ' + money(o.liquidacion) + ' · tabla v' + t.version); }

/* nueva venta */
function formNueva() { const orgSel = S.modo === 'interno' ? fld('org', 'Concesionario', {t: 'sel', req: true, op: [['', 'Elegir…']].concat(S.orgs.map(o => [o.id, o.nombre || o.email]))}) : '';
  return (S.modo === 'interno' && !S.orgs.length ? nota('Todavía no hay concesionarios con perfil de ventas. Cada concesionario completa su perfil desde su portal.', 'warn') : '') + orgSel + sec('Cliente', formCliente(null)) + sec('Pago de la inicial', formInicial(null)) + (S.veh.length ? sec('Vehículo (opcional)', fld('veh', 'Vehículo del inventario', {t: 'sel', op: [['', 'Todavía no']].concat(S.veh.filter(v => !v.expId && ['PUBLICADO', 'APROBADO', 'EN_REVISION'].includes(v.estado)).map(v => [v.id, [v.marca, v.modelo, v.anio, v.placa || ''].filter(Boolean).join(' · ')]))})) : ''); }
async function crearNueva(o) { const datos = Object.assign({}, await guardarCliente(null, o), await guardarInicial(null, o));
  let org; if (S.modo === 'aliado') org = {id: S.actor.uid, nombre: (S.actor.org || {}).nombre || S.actor.nombre || '', email: (S.actor.org || {}).email || S.actor.email};
  else { const x = S.orgs.find(z => z.id === o.org); if (!x) throw new Error('Elige el concesionario.'); org = {id: x.id, nombre: x.nombre || '', email: x.email || ''}; }
  Object.assign(datos, {orgId: org.id, org: {nombre: org.nombre, email: org.email}, canal: S.modo});
  const id = await VT.crearExpediente(datos);
  if (o.veh) { const c = await VT.cargar(id); await vincularVeh(c, {veh: o.veh}); }
  S.tabE = 'resumen'; abrirExp(id); }

/* ---------- inventario ---------- */
const VEH_TABS = [['EN_REVISION', 'Por aprobar'], ['PUBLICADO', 'Publicados'], ['RESERVADO', 'Reservados'], ['OBSERVADO', 'Rechazados'], ['VENDIDO', 'Vendidos'], ['RETIRADO', 'Retirados']];
const vehGrupo = e => e === 'APROBADO' ? 'PUBLICADO' : e === 'NO_DISPONIBLE' ? 'RETIRADO' : e;
function vistaInv() {
  if (S.modo === 'aliado') return `<div class="vtempty"><b>Inventario</b>Gestiona tus vehículos en «Mi flota».</div>`;
  const vs = S.veh.filter(v => v.estado && v.estado !== 'BORRADOR'), cnt = {}; vs.forEach(v => { const g = vehGrupo(v.estado); cnt[g] = (cnt[g] || 0) + 1; });
  const xs = vs.filter(v => vehGrupo(v.estado) === S.tabInv).sort((a, b) => String(a.enviadoEn || a.actualizado || '').localeCompare(String(b.enviadoEn || b.actualizado || '')));
  const head = `<div class="vtbar"><div class="vtseg" role="tablist">${VEH_TABS.map(([k, t]) => `<button role="tab" aria-checked="${S.tabInv === k}" data-vtinv="${k}">${t} ${cnt[k] ? `(${cnt[k]})` : ''}</button>`).join('')}</div><p class="vtmut">Mercadeo valida fotos, documentos y precio en máximo 24 horas.</p></div>`;
  if (!xs.length) return head + `<div class="vtempty"><b>Nada en esta vista</b>${S.tabInv === 'EN_REVISION' ? 'No hay vehículos esperando aprobación.' : ''}</div>`;
  return head + `<div class="vtcards">${xs.map(v => { const h = v.enviadoEn ? (Date.now() - Date.parse(v.enviadoEn)) / 36e5 : 0;
    return `<button class="vtcard" data-vtveh="${esc(v.id)}"><span class="vtcid">${esc((v.org || {}).nombre || '')}</span><b>${esc([v.marca, v.modelo, v.anio].filter(Boolean).join(' '))}</b><span>${esc([v.version, v.condicion === 'NUEVO' ? '0 km' : 'Usado', v.placa].filter(Boolean).join(' · '))}</span><span>${money(v.precioWeb || v.precio)} web · recibe ${money(v.recibe || v.precio)}</span>
      <span class="vtcf">${chip(v.estado, VT.VEH_EST[v.estado])}${v.estado === 'EN_REVISION' ? `<span class="${h > 24 ? 'vtwhy' : 'vtmut'}">${h > 24 ? 'SLA excedido · ' + Math.floor(h) + ' h' : Math.max(0, Math.ceil(24 - h)) + ' h para responder'}</span>` : ''}${v.expId ? `<span class="vtmut">${esc(v.expId)}</span>` : ''}</span></button>`; }).join('')}</div>`;
}
function formVeh(v) { v = v || {}; const u = v.ubicacion || {};
  return sec('Vehículo', grid(fld('marca', 'Marca', {req: true, v: v.marca}), fld('modelo', 'Modelo', {req: true, v: v.modelo}), fld('version', 'Versión', {v: v.version}), fld('anio', 'Año', {t: 'number', req: true, v: v.anio}), fld('condicion', 'Condición', {t: 'sel', req: true, v: v.condicion, op: [['', 'Elegir…'], ['NUEVO', '0 km'], ['USADO', 'Usado']]}), fld('km', 'Kilometraje', {t: 'number', v: v.km}),
      fld('color', 'Color', {v: v.color}), fld('vin', 'Serial (VIN)', {v: v.vin}), fld('placa', 'Placa', {v: v.placa}), fld('precio', 'Precio (USD)', {t: 'number', step: '0.01', req: true, v: v.precio})) + fld('desc', 'Descripción para el catálogo', {t: 'area', v: v.desc}))
    + sec('Ubicación', grid(fld('direccion', 'Dirección', {v: u.direccion, w: true}), fld('maps', 'Google Maps', {v: u.maps}), fld('contacto', 'Contacto', {v: u.contacto}), fld('telefono', 'Teléfono', {t: 'tel', v: u.telefono})))
    + sec('Vendedor (propietario real)', formVend(null, v.vendedor || {}))
    + sec('Fotos', fld('fotos', 'Fotos del vehículo', {t: 'file', multi: true, h: 'JPG, PNG o WEBP · los requisitos mínimos de fotos están por definir con Mercadeo'}) + ((v.fotos || []).length ? `<p class="vtmut">${v.fotos.length} fotos cargadas.</p>` : ''))
    + fld('enviar', 'Enviar a revisión de Mercadeo para publicarlo', {t: 'chk', v: !v.id || v.estado === 'EN_REVISION'}); }
async function guardarVeh(id, o, f) { const db = VT.db, ref = id ? db.collection('vta_veh').doc(id) : db.collection('vta_veh').doc();
  const prev = S.veh.find(x => x.id === id) || {};
  const data = {orgId: S.actor.uid, org: {nombre: (S.actor.org || {}).nombre || '', email: (S.actor.org || {}).email || S.actor.email}, marca: o.marca, modelo: o.modelo, version: o.version, anio: num(o.anio), condicion: o.condicion, km: num(o.km), color: o.color, vin: o.vin, placa: o.placa, precio: num(o.precio), moneda: 'USD', desc: o.desc,
    ubicacion: {direccion: o.direccion, maps: o.maps, contacto: o.contacto, telefono: o.telefono}, vendedor: leerVend(o), actualizado: nowIso()};
  if (!prev.expId && !['VENDIDO', 'RESERVADO'].includes(prev.estado)) data.estado = o.enviar ? 'EN_REVISION' : (prev.estado === 'PUBLICADO' ? 'PUBLICADO' : 'BORRADOR');
  if (!id) { data.creado = nowIso(); data.fotos = []; }
  await ref.set(data, {merge: true});
  if (f.fotos && f.fotos.length) { const paths = (prev.fotos || []).slice(); for (const x of f.fotos) paths.push(await VT.subirFoto(ref.id, x)); await ref.set({fotos: paths}, {merge: true}); }
}
async function notifAliado(v, titulo, cuerpo, tono, plantilla) {
  try { await VT.db.collection('vta_notif').add({orgId: v.orgId, vehId: v.id, titulo, cuerpo, icono: 'car', tono, en: nowIso(), leida: false}); } catch (e) {}
  try { await VT.db.collection('vta_outbox').add({exp: '', orgId: v.orgId, vehId: v.id, plantilla, rol: 'ALIADO', clave: plantilla + '_' + v.id, para: [], asunto: '[Llévatelo] ' + titulo, cuerpo: cuerpo + '\n\nhttps://aliadosllevatelo.com/#flota', estado: 'PENDIENTE', intentos: 0, error: '', creado: nowIso(), creadoPor: S.actor.email}); } catch (e) {}
}
function verVeh(id) { const v = S.veh.find(x => x.id === id);
  if (S.modo === 'aliado' || !v) return; const merc = S.actor.super || misRoles().includes('MERCADEO');
  const nombre = [v.marca, v.modelo, v.version, v.anio].filter(Boolean).join(' '), u = v.ubicacion || {};
  const docs = Object.entries(v.docs || {}).map(([k, d]) => `<button type="button" class="vtlink" data-vtvdoc="${esc(d.path)}" data-vtvn="${esc(d.nombre || k)}">${esc({TITULO: 'Título de propiedad', REGISTRO: 'Certificado de registro', ORIGEN: 'Certificado de origen', FACTURA: 'Factura'}[k] || k)}</button>`).join(' · ');
  const info = `<dl class="vtdl">${[['Concesionario', (v.org || {}).nombre], ['Vehículo', nombre], ['Condición', v.condicion === 'NUEVO' ? '0 km' : 'Usado'], ['Kilometraje', v.condicion === 'NUEVO' ? '' : v.km], ['Color', v.color], ['Placa', v.placa], ['Combustible', v.combustible], ['Transmisión', v.transmision], ['Motor', v.motor],
      ['Precio del concesionario', money(v.precio)], ['Precio publicado web', money(v.precioWeb || v.precio)], ['Recibe el concesionario', money(v.recibe || v.precio)], ['Comisión', (v.modalidad === 'SUMAR' ? 'Sumada' : 'Incluida') + ' · ' + (v.margenPct != null ? v.margenPct : 3) + '%'],
      ['Stock', v.condicion === 'NUEVO' ? (v.variantes || []).map(x => x.color + ': ' + x.stock).join(', ') : ''], ['Ubicación', [u.ciudad, u.direccion].filter(Boolean).join(' · ')], ['Estado', VT.VEH_EST[v.estado]], ['Expediente', v.expId]].filter(x => x[1] != null && x[1] !== '').map(([k, x]) => `<div><dt>${esc(k)}</dt><dd>${esc(x)}</dd></div>`).join('')}</dl>
    ${v.desc ? nota(esc(v.desc)) : ''}${docs ? `<p class="vtfiles"><b>Documentos:</b> ${docs}</p>` : nota('No cargó documentos legales.', 'warn')}<div class="vtfotos" data-vtfotos="${esc(v.id)}"></div>`;
  if (!merc || !['EN_REVISION', 'APROBADO', 'PUBLICADO', 'OBSERVADO', 'RESERVADO'].includes(v.estado)) { modal('Vehículo', info, null); cargarFotos(v); return; }
  const ops = v.estado === 'PUBLICADO' || v.estado === 'APROBADO' ? [['MANTENER', 'Mantener publicado'], ['RETIRAR', 'Retirar del catálogo']] : [['PUBLICAR', 'Aprobar y publicar'], ['OBSERVADO', 'Rechazar: hay que corregir']];
  modal('Revisión del vehículo', info + grid(fld('res', 'Decisión', {t: 'sel', op: ops})) + fld('obs', 'Motivo (obligatorio si se rechaza; lo ve el concesionario)', {t: 'area', v: v.obs}),
    async o => { if (o.res === 'MANTENER') return; if (o.res === 'OBSERVADO' && !o.obs) throw new Error('Escribe el motivo del rechazo.');
      const ref = VT.db.collection('vta_veh').doc(v.id);
      if (o.res === 'PUBLICAR') { const pubs = []; for (const p of (v.fotos || []).slice(0, 12)) { try { const r = await fetch(await VT.verFoto(p)); const b = await r.blob(); pubs.push(await VT.subirFoto(v.id, new File([b], p.split('/').pop(), {type: b.type || 'image/jpeg'}), 'pub')); } catch (e) {} }
        await VT.db.collection('vta_pub').doc(v.id).set({orgId: v.orgId, marca: v.marca, modelo: v.modelo, version: v.version || '', anio: v.anio, condicion: v.condicion, km: v.km || null, color: v.color || '', combustible: v.combustible || '', transmision: v.transmision || '', precio: v.precioWeb || v.precio, moneda: 'USD', desc: v.desc || '', fotos: pubs, aliado: (v.org || {}).nombre || '', ciudad: (v.ubicacion || {}).ciudad || '', publicado: nowIso()});
        await ref.set({estado: v.expId ? v.estado : 'PUBLICADO', publicado: true, obs: '', revisadoPor: S.actor.email, revisadoEn: nowIso()}, {merge: true});
        await notifAliado(v, 'Vehículo aprobado: ' + nombre, 'Llévatelo aprobó tu ' + nombre + '. Ya está publicado y disponible para la venta.', 'green', 'VEHICULO_APROBADO'); return; }
      if (o.res === 'RETIRAR') { await VT.db.collection('vta_pub').doc(v.id).delete().catch(() => {}); await ref.set({estado: v.expId ? v.estado : 'RETIRADO', publicado: false, obs: o.obs}, {merge: true});
        await notifAliado(v, 'Vehículo retirado del catálogo: ' + nombre, o.obs || 'Llévatelo retiró la publicación de este vehículo.', 'amber', 'VEHICULO_RETIRADO'); return; }
      await VT.db.collection('vta_pub').doc(v.id).delete().catch(() => {});
      await ref.set({estado: 'OBSERVADO', publicado: false, obs: o.obs, revisadoPor: S.actor.email, revisadoEn: nowIso()}, {merge: true});
      await notifAliado(v, 'Vehículo rechazado: ' + nombre, 'Motivo: ' + o.obs + '. Corrige los datos o las fotos y vuelve a enviarlo a aprobación.', 'red', 'VEHICULO_RECHAZADO'); }, {ok: 'Guardar decisión'});
  cargarFotos(v); }

/* ---------- concesionarios (aprobación, tipo de aliado, comisión y recaudos) ---------- */
const DEST = {pendiente: ['Por aprobar', 'pendiente'], aprobado: ['Aprobado', 'completada'], rechazado: ['Rechazado', 'rechazada'], suspendido: ['Suspendido', 'cancelada']};
function vistaAli() { if (!S.dealers) return '<div class="vtload">Cargando concesionarios…</div>';
  const orden = {pendiente: 0, aprobado: 1, suspendido: 2, rechazado: 3}, xs = S.dealers.slice().sort((a, b) => (orden[a.estado] - orden[b.estado]) || String(a.nombre).localeCompare(String(b.nombre)));
  const org = id => (S.orgs.find(o => o.id === id) || {});
  if (!xs.length) return '<div class="vtempty"><b>Sin concesionarios</b>Los concesionarios se registran en aliadosllevatelo.com.</div>';
  return `<ul class="vtlist">${xs.map(d => { const o = org(d.id), nv = S.veh.filter(v => v.orgId === d.id && v.estado && v.estado !== 'BORRADOR').length, ne = S.lista.filter(e => e.orgId === d.id).length;
    return `<li><button class="vtrow" data-vtali="${esc(d.id)}"><span class="vtrm"><b>${esc(d.nombre || '')}</b><small>${esc([d.razonSocial, o.rif, d.email].filter(Boolean).join(' · '))}</small><small>${d.estado === 'aprobado' ? `${o.tipo === 'A' ? 'Tipo A · nuevos y usados' : 'Tipo B · usados'} · comisión ${o.margenPct != null ? o.margenPct : 3}% · ${nv} vehículo(s) · ${ne} solicitud(es)` : esc([d.contacto, d.telefono, d.direccion].filter(Boolean).join(' · '))}</small></span>${chip(DEST[d.estado] ? DEST[d.estado][1].toUpperCase() : 'PENDIENTE', (DEST[d.estado] || [d.estado])[0])}</button></li>`; }).join('')}</ul>`; }
async function verAli(id) { const d = (S.dealers || []).find(x => x.id === id); if (!d) return; let o = S.orgs.find(x => x.id === id) || {};
  try { const s = await VT.db.collection('vta_org').doc(id).get(); if (s.exists) o = Object.assign({id}, s.data()); } catch (e) {}
  let recs = []; try { const s = await VT.db.collection('vta_org').doc(id).collection('recaudos').get(); recs = s.docs.map(x => Object.assign({id: x.id}, x.data())); } catch (e) {}
  const RN = {RIF: 'RIF de la empresa', ACTA: 'Documento constitutivo', CED_REP: 'Cédula del representante legal', BANCO: 'Datos bancarios'};
  const info = `<dl class="vtdl">${[['Razón social', d.razonSocial], ['Nombre comercial', d.nombre], ['RIF', o.rif], ['Correo', d.email], ['Contacto', d.contacto], ['Teléfono', o.telefono || d.telefono], ['Ciudad', o.ciudad], ['Dirección', o.direccion || d.direccion], ['Red social o web', o.red || d.red], ['Representante legal', [o.repNombre, o.repCedula].filter(Boolean).join(' · ')], ['Registrado', d.creado && d.creado.toDate ? fh(d.creado.toDate().toISOString()) : '']].filter(x => x[1]).map(([k, x]) => `<div><dt>${esc(k)}</dt><dd>${esc(x)}</dd></div>`).join('')}</dl>
    ${sec('Recaudos corporativos', recs.length ? recs.map(r => `<p class="vtfiles"><b>${esc(RN[r.id] || r.id)}</b> <button type="button" class="vtlink" data-vtvdoc="${esc(r.path)}" data-vtvn="${esc(r.nombre || r.id)}">${esc(r.nombre || 'Ver')}</button> ${chip(r.estado || 'CARGADO')}</p>`).join('') + fld('recval', 'Marcar todos los recaudos cargados como validados', {t: 'chk'}) : '<p class="vtmut">Todavía no ha cargado recaudos.</p>')}`;
  modal(d.nombre || 'Concesionario', info + grid(fld('estado', 'Estado', {t: 'sel', v: d.estado, op: [['pendiente', 'Por aprobar'], ['aprobado', 'Aprobado'], ['rechazado', 'Rechazado'], ['suspendido', 'Suspendido']]}), fld('tipo', 'Tipo de aliado', {t: 'sel', v: o.tipo || 'B', op: [['A', 'Tipo A · nuevos y usados'], ['B', 'Tipo B · usados multimarca']]}),
      fld('margenPct', 'Comisión de Llévatelo (%)', {t: 'number', step: '0.1', v: o.margenPct != null ? o.margenPct : 3}), fld('modalidad', 'Modalidad sugerida', {t: 'sel', v: o.modalidad || 'INCLUIDO', op: [['INCLUIDO', 'Incluida en el precio'], ['SUMAR', 'Se suma al precio']]})) + fld('nota', 'Nota para el concesionario', {t: 'area', v: d.nota}),
    async x => { const pct = num(x.margenPct); if (!(pct >= 0 && pct <= 30)) throw new Error('Revisa la comisión.');
      if (x.estado !== d.estado || (x.nota || '') !== (d.nota || '')) await VT.db.collection('dealers').doc(id).update({estado: x.estado, nota: x.nota || '', revisadoPor: S.actor.email, revisadoEn: firebase.firestore.FieldValue.serverTimestamp()});
      await VT.db.collection('vta_org').doc(id).set({tipo: x.tipo, margenPct: pct, modalidad: x.modalidad, condPor: S.actor.email, condEn: nowIso()}, {merge: true});
      if (x.recval) for (const r of recs) await VT.db.collection('vta_org').doc(id).collection('recaudos').doc(r.id).set({estado: 'VALIDADO', validadoPor: S.actor.email, validadoEn: nowIso()}, {merge: true});
      try { const s = await VT.db.collection('vta_org').get(); S.orgs = s.docs.map(q => Object.assign({id: q.id}, q.data())); } catch (e) {} }); }
async function cargarFotos(v) { const box = document.querySelector('[data-vtfotos="' + v.id + '"]'); if (!box) return;
  for (const p of (v.fotos || []).slice(0, 8)) { try { const u = await VT.verFoto(p); const im = document.createElement('img'); im.src = u; im.alt = 'Foto del vehículo'; box.appendChild(im); } catch (e) {} } }

/* ---------- configuración y pendientes ---------- */
function vistaCfg() { const c = VT.config, dep = c.deptEmails || {}, pr = c.proveedores || {}, en = c.entrega || {};
  return `<form class="vtcfg" id="vtcfg">${sec('Correos', fld('sandbox', 'Modo prueba: todos los avisos van solo al correo de prueba', {t: 'chk', v: c.sandbox}) + fld('sandboxEmail', 'Correo de prueba', {t: 'email', v: c.sandboxEmail}) + grid(...['CREDITO', 'COMERCIAL', 'FINANZAS', 'ADMIN', 'LEGAL', 'MERCADEO', 'OPERACIONES', 'COBRANZA'].map(r => fld('dep_' + r, R[r], {v: (dep[r] || []).join(', '), ph: 'correo@llevatelo.com.ve', h: 'Separa varios con coma'}))))}
    ${sec('Proveedores', grid(fld('seg_nombre', 'Seguros: empresa', {v: (pr.SEGUROS || {}).nombre}), fld('seg_contacto', 'Seguros: contacto', {v: (pr.SEGUROS || {}).contacto}), fld('seg_email', 'Seguros: correo', {t: 'email', v: (pr.SEGUROS || {}).email}), fld('trk_nombre', 'Tracker GPS: empresa', {v: (pr.TRACKER || {}).nombre}), fld('trk_contacto', 'Tracker GPS: contacto', {v: (pr.TRACKER || {}).contacto}), fld('trk_email', 'Tracker GPS: correo', {t: 'email', v: (pr.TRACKER || {}).email})))}
    ${sec('Reglas del flujo', fld('reqKyc', 'Exigir KYC completo antes de enviar a Crédito', {t: 'chk', v: (c.envioCredito || {}).requiereKyc}) + fld('reqDecl', 'Exigir declaraciones firmadas antes de enviar a Crédito', {t: 'chk', v: (c.envioCredito || {}).requiereDeclaraciones})
      + grid(fld('aceptacion', 'Aceptación de la tabla', {t: 'sel', v: c.aceptacion, op: [['expresa', 'Expresa del cliente'], ['por_pago', 'Se entiende aceptada con el pago de la inicial']]}), fld('autorizaLiquidacion', 'Autoriza la liquidación', {t: 'sel', v: c.autorizaLiquidacion, op: [['FINANZAS', 'Finanzas'], ['ADMIN', 'Administración']]}))
      + fld('liqFirma', 'La liquidación se autoriza después de la firma', {t: 'chk', v: c.liquidacionTrasFirma}))}
    ${sec('Requisitos para liberar la entrega', [['inicial', 'Inicial recibida'], ['gps', 'GPS instalado'], ['seguro', 'Seguro listo'], ['firma', 'Firma de Legal'], ['material', 'Carpeta y material POP'], ['usados', 'Certicar, INTT y Tu Gruero (usados)'], ['liquidacion', 'Liquidación al concesionario']].map(([k, t]) => fld('ent_' + k, t, {t: 'chk', v: k === 'liquidacion' ? !!en[k] : en[k] !== false})).join(''))}
    ${sec('Apoderados de Legal', fld('apoderados', 'Uno por línea: Nombre | correo | ciudad', {t: 'area', rows: 4, v: (c.apoderados || []).map(a => [a.nombre, a.email, a.ciudad].join(' | ')).join('\n')}))}
    <div class="vtfoot"><button class="vtb" type="submit">Guardar configuración</button></div></form>`; }
async function guardarCfg(f) { const {o} = datosForm(f); const lista = s => String(s || '').split(/[,;\s]+/).map(x => x.trim().toLowerCase()).filter(x => /^[^@]+@[^@]+\.[^@]+$/.test(x));
  const cfg = {sandbox: !!o.sandbox, sandboxEmail: o.sandboxEmail, deptEmails: {}, proveedores: {SEGUROS: {nombre: o.seg_nombre, contacto: o.seg_contacto, email: (o.seg_email || '').toLowerCase()}, TRACKER: {nombre: o.trk_nombre, contacto: o.trk_contacto, email: (o.trk_email || '').toLowerCase()}},
    envioCredito: {requiereKyc: !!o.reqKyc, requiereDeclaraciones: !!o.reqDecl}, aceptacion: o.aceptacion, autorizaLiquidacion: o.autorizaLiquidacion, liquidacionTrasFirma: !!o.liqFirma,
    entrega: {inicial: !!o.ent_inicial, gps: !!o.ent_gps, seguro: !!o.ent_seguro, firma: !!o.ent_firma, material: !!o.ent_material, usados: !!o.ent_usados, liquidacion: !!o.ent_liquidacion},
    apoderados: String(o.apoderados || '').split('\n').map(l => l.split('|').map(x => x.trim())).filter(x => x[0]).map(([nombre, email, ciudad]) => ({nombre, email: (email || '').toLowerCase(), ciudad: ciudad || ''})), urlBase: VT.CONFIG_DEF.urlBase, actualizadoPor: S.actor.email, actualizado: nowIso()};
  ['CREDITO', 'COMERCIAL', 'FINANZAS', 'ADMIN', 'LEGAL', 'MERCADEO', 'OPERACIONES', 'COBRANZA'].forEach(r => cfg.deptEmails[r] = lista(o['dep_' + r]));
  await VT.db.collection('vta_config').doc('general').set(cfg); await VT.cargarConfig(); toast('Configuración guardada.'); pintar(); }
function vistaPend() { const st = (S.pend || {}).items || {};
  return `<p class="vtmut">Decisiones abiertas del proceso de ventas. Mientras no se definan, la plataforma usa un registro manual y lo marca como «Por definir».</p><ul class="vttl">${VT.PENDIENTES_DEF.map(([r, t], i) => { const x = st[i] || {}; return `<li><div class="vtrm"><b>${esc(t)}</b><small>Responsable: ${esc(R[r] || r)}${x.nota ? ' · ' + esc(x.nota) : ''}${x.por ? ' · ' + esc(x.por) + ', ' + esc(fh(x.en)) : ''}</small></div>${chip(x.estado === 'DEFINIDO' ? 'COMPLETADA' : 'PENDIENTE', x.estado === 'DEFINIDO' ? 'Definido' : 'Por definir')}${S.actor.super || misRoles().includes(r) || misRoles().includes('ADMIN') ? `<button class="vtb o sm" data-vtpend="${i}">Actualizar</button>` : ''}</li>`; }).join('')}</ul>`; }

/* ---------- eventos ---------- */
document.addEventListener('click', async e => {
  if (e.target.closest('[data-vtclose]')) { cerrar(); return; }
  const m = document.getElementById('vtmodal'); if (m && m.classList.contains('on') && e.target === m) { cerrar(); return; }
  const b = e.target.closest('button'); if (!b || !S || !(root && root.contains(b) || (m && m.contains(b)))) return;
  const d = b.dataset;
  if (d.vtv) { U.ir(d.vtv); return; }
  if (d.vtkan) { S.kan = d.vtkan === '1'; pintar(); return; }
  if (d.vtexp) { S.tabE = 'resumen'; abrirExp(d.vtexp); return; }
  if (d.vttab) { S.tabE = d.vttab; pintar(); return; }
  if (d.vtnew !== undefined) { modal('Nueva venta', formNueva(), o => crearNueva(o), {ok: 'Crear expediente'}); return; }
  if (d.vtveh !== undefined) { verVeh(d.vtveh); return; }
  if (d.vtinv) { S.tabInv = d.vtinv; pintar(); return; }
  if (d.vtali) { verAli(d.vtali); return; }
  if (d.vtvdoc) { try { const u = await VT.verFoto(d.vtvdoc); const a = document.createElement('a'); a.href = u; a.download = d.vtvn || 'documento'; a.target = '_blank'; document.body.appendChild(a); a.click(); a.remove(); } catch (x) { toast('No se pudo abrir el documento.'); } return; }
  if (d.vtpend !== undefined) { const i = +d.vtpend, x = ((S.pend || {}).items || {})[i] || {};
    modal('Decisión pendiente', nota(esc(VT.PENDIENTES_DEF[i][1])) + grid(fld('estado', 'Estado', {t: 'sel', v: x.estado || 'ABIERTO', op: [['ABIERTO', 'Por definir'], ['DEFINIDO', 'Definido']]})) + fld('nota', 'Qué se decidió o qué falta', {t: 'area', v: x.nota}),
      async o => { await VT.db.collection('vta_config').doc('pendientes').set({items: {[i]: {estado: o.estado, nota: o.nota, por: S.actor.email, en: nowIso()}}}, {merge: true}); }); return; }
  if (!S.c && !d.vtdl) return;
  const c = S.c;
  if (d.vtacc) { const t = S.R[d.vtacc]; const a = ACC[accKey(d.vtacc)]; if (!t || !a) return;
    modal(a.t || t.nombre, a.form(c, t), async (o, f) => { await a.run(c, o, f, t); await trasAccion(c.id); }, {ok: a.ok}); return; }
  if (d.vtup) { const tipo = d.vtup; modal(VT.DOC[tipo].nombre, formSubir(tipo), async (o, f) => { await VT.subirDoc(c.id, tipo, f.arch, {nota: o.nota}); await trasAccion(c.id); }, {ok: 'Cargar'}); return; }
  if (d.vtrev) { const tipo = d.vtrev; modal('Revisar documento', formRevisar(c, tipo), async o => { await VT.revisarDoc(c.id, tipo, o.res === 'ok', o.obs); await trasAccion(c.id); }); return; }
  if (d.vtdl) { const x = (S.c.docs[d.vtdl] || {}), cur = (x.versiones || []).slice(-1)[0]; if (!cur) return; try { await VT.descargar(c.id, d.vtdl, cur.archivos[+d.vti], cur.v); } catch (x2) { toast(x2.message); } return; }
  if (d.vtdlr) { const r = S.resp.find(x => x.id === d.vtdlr); if (!r) return; try { await VT.descargar(c.id, r.tipo, r.archivos[+d.vti], 'proveedor'); } catch (x2) { toast(x2.message); } return; }
  if (d.vtvers) { const x = c.docs[d.vtvers] || {}; modal('Versiones · ' + VT.DOC[d.vtvers].nombre, `<ol class="vthist">${(x.versiones || []).slice().reverse().map(v => `<li><time>${esc(fh(v.en))}</time><b>Versión ${v.v}</b><span>${v.archivos.map(a => esc(a.nombre)).join(', ')}</span><small>${esc(v.por)}</small></li>`).join('')}</ol>`, null); return; }
  if (d.vtedit) { const k = d.vtedit;
    const F = {cli: ['Datos del comprador', () => formCliente(c), o => guardarCliente(c, o)], ini: ['Pago de la inicial', () => formInicial(c), o => guardarInicial(c, o)], veh: ['Vehículo', () => formVehiculo(c), o => vincularVeh(c, o)], ubi: ['Ubicación y firma', () => formUbic(c), o => guardarUbic(c, o)], vend: ['Vendedor', () => formVend(c), o => guardarVend(c, o)]}[k];
    modal(F[0], F[1](), async o => { await F[2](o); await trasAccion(c.id); }); return; }
  if (d.vtcancel !== undefined) { modal('Cancelar la venta', nota('La cancelación detiene todas las tareas abiertas y libera el vehículo. Queda registrada en el historial.', 'warn') + fld('motivo', 'Motivo', {t: 'area', req: true}),
    async o => { await VT.decidir(c.id, 'cancel', {motivo: o.motivo}, 'VENTA_CANCELADA', o.motivo); if (c.exp.vehId) await VT.db.collection('vta_veh').doc(c.exp.vehId).set({expId: null, estado: 'APROBADO'}, {merge: true}).catch(() => {}); await trasAccion(c.id); }, {ok: 'Cancelar venta'}); return; }
});
document.addEventListener('change', e => { const t = e.target; if (!S) return;
  if (t.name === 'tipo' && t.closest('.vtm')) { const f = t.closest('form'); f.querySelectorAll('[data-tipo]').forEach(x => x.hidden = x.dataset.tipo !== t.value); }
  if (t.id === 'vtforg') { S.fOrg = t.value; pintar(); } });
document.addEventListener('input', e => { if (e.target.id === 'vtq' && S) { S.q = e.target.value; pintar(); } });
document.addEventListener('submit', async e => { if (e.target.id !== 'vtcfg') return; e.preventDefault(); try { await guardarCfg(e.target); } catch (x) { toast(x.message); } });
U.abrir = id => abrirExp(id);
U.estado = () => S;
})();
