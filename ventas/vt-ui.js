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
const nombreVeh = e => { const v = e.veh || {}, f = e.financiamiento || {}; return v.marca ? [v.marca, v.modelo, v.anio].filter(Boolean).join(' ') : f.vehiculo || (+f.precio > 0 ? 'Vehículo por definir' : 'Sin vehículo'); };
const misRoles = () => S.actor.roles || [];
const vistaAdmin=()=>S.modo==='interno'&&S.actor.modulo==='admin';
const pruebaAliado=e=>S.modo==='aliado'&&S.uat?.[e.id]||null;
const admitePrueba=e=>S.modo==='aliado'&&/@llevatelo\.com\.ve$/i.test(S.actor.email||'')&&typeof e.id==='string';
async function apiPrueba(e,accion='estadoPruebaCredito',vehiculo){
 const u=fb.auth().currentUser;if(!u||!admitePrueba(e))return null;
 const r=await fetch('https://us-central1-llevatelo-aliados.cloudfunctions.net/diditSesion',{method:'POST',cache:'no-store',redirect:'error',headers:{Authorization:'Bearer '+await u.getIdToken(),'Content-Type':'application/json'},body:JSON.stringify({exp:e.id,org:S.actor.uid,asesor:e.asesorUid,accion,vehiculo}),signal:typeof AbortSignal.timeout==='function'?AbortSignal.timeout(12000):undefined});
 const j=await r.json().catch(()=>({}));if(!r.ok)throw Error(j.error||'No se pudo consultar el proceso de prueba.');
 return j.prueba?.modo==='SOLO_PRUEBA'&&j.prueba?.estado==='APROBADO'?j.prueba:null;
}
async function refrescarPrueba(inst){
 const candidatos=inst.lista.filter(admitePrueba);const pairs=await Promise.all(candidatos.map(async e=>[e.id,await apiPrueba(e).catch(()=>{console.warn('No se pudo consultar el estado de simulación.');return null;})]));
 if(S!==inst||inst.desmontada)return;
 const map=Object.fromEntries(pairs.filter(x=>x[1]));if(JSON.stringify(inst.uat)!==JSON.stringify(map)){inst.uat=map;pintar();}
}
const estadoAliado=e=>pruebaAliado(e)?'APROBADA_SIN_VEHICULO':(e.resumen||{}).estado||'BORRADOR_REGISTRO';
const etiquetaPrueba=e=>pruebaAliado(e)?'Crédito aprobado · PRUEBA':'';
const avancePrueba=e=>{const p=pruebaAliado(e);if(!p)return '';return `<section class="vtux-panel"><h3>Crédito aprobado · PRUEBA</h3><p class="vtmut">Simulación interna; no representa aprobación real ni reserva de inventario.</p>${p.vehiculo?`<p><b>Vehículo de prueba:</b> ${esc([p.vehiculo.marca,p.vehiculo.modelo,p.vehiculo.anio].join(' '))}</p><p>Siguiente paso: cotización de seguros (prueba).</p>`:`<p><b>Siguiente paso del concesionario:</b> vincular el vehículo.</p><button class="vtb" data-vtuat="1">Vincular vehículo de prueba</button>`}</section>`;};
const tituloReal=(c,est)=>S.modo==='aliado'&&VT.APROBADOS.includes(VT.dec(c,'credito')?.estado)?VT.ESTADOS[est]:VT.etiquetaRevision(VT.revisionDocumental(c))||VT.ESTADOS[est];
const esMio = rol => misRoles().includes(rol) || (S.actor.super && S.modo === 'interno' && rol !== 'ALIADO' && rol !== 'CLIENTE');
const puedeConfig = () => S.modo === 'interno' && (S.actor.super || misRoles().includes('ADMIN'));
const puedeFirm = () => S.modo === 'interno' && (S.actor.super || misRoles().includes('LEGAL'));
const puedeAliados = () => S.modo === 'interno' && (S.actor.super || misRoles().includes('ADMIN') || misRoles().includes('COMERCIAL') || misRoles().includes('ALIADOS'));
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
  if (o.t === 'file') return `<label class="vtf w vtfile" for="${id}"><span>${esc(l)}${o.req ? ' <i>*</i>' : ''}</span><input type="file" id="${id}" name="${n}" accept="${o.pdf?'application/pdf':o.video ? 'image/*,video/*' : 'application/pdf,image/*'}"${o.multi ? ' multiple' : ''}${o.req ? ' required' : ''}><small>${esc(o.h || 'PDF o imagen, máximo ' + VT.MAX_MB + ' MB')}</small></label>`;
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
  const {o, files} = datosForm(f); const original = btn.textContent; btn.disabled = true; btn.textContent = 'Guardando…'; err.hidden = true;
  try { const r = await modalFn(o, files); if (r !== false) { cerrar(); toast('Listo.'); } else { btn.disabled = false; btn.textContent = original; } }
  catch (x) { console.error(x); err.textContent = x.message || String(x); err.hidden = false; btn.disabled = false; btn.textContent = original; } });
document.addEventListener('keydown', e => { const m = document.getElementById('vtmodal'); if (e.key === 'Escape' && m && m.classList.contains('on')) cerrar(); });
function toast(t) { let el = document.getElementById('vttoast'); if (!el) { el = document.createElement('div'); el.id = 'vttoast'; el.className = 'vt vtt'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
  el.textContent = t; el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), 3200); }
U.toast = toast;

/* ---------- montaje y datos ---------- */
U.montar = async (el, o) => {
  U.desmontar(); root = el; fb = o.firebase;
  S = {modo: o.modo, actor: o.actor, vistas: o.vistas || null, vista: o.vista || (o.modo === 'cliente' ? 'exps' : 'tareas'), tabInv: 'EN_REVISION', dealers: null, lista: [], veh: [], orgs: [], q: '', fEst: '', fOrg: '', kan: true, exp: null, c: null, tabE: 'resumen', hist: null, com: null, cargando: true, resp: [], pend: null, uat:{}};
  VT.conectar(fb, Object.assign({}, o.actor, {tipo: o.modo === 'interno' ? 'interno' : o.modo}));
  root.classList.add('vt'); root.innerHTML = '<div class="vtload">Cargando ventas…</div>';
  const instancia=S, activo=()=>instancia===S&&!instancia.desmontada;
  await VT.cargarConfig();
  if(!activo())return;
  const db = VT.db;
  let q = db.collection('vta_exp');
  const qs = [];
  if (o.modo === 'aliado') { q = q.where('orgId', '==', o.actor.uid); if (o.actor.asesor) q = q.where('asesorUid', '==', o.actor.yo); qs.push(q); }
  else if (o.modo === 'cliente') { qs.push(q.where('clienteUid', '==', o.actor.yo || '')); if (o.actor.verificado) qs.push(db.collection('vta_exp').where('clienteEmail', '==', (o.actor.email || '').toLowerCase())); }
  else qs.push(q);
  const parts = qs.map(() => null);
  let secuencia=0;
  qs.forEach((qq, i) => unsubs.push(qq.onSnapshot(async s => { if(!activo())return; parts[i] = s.docs.map(d => Object.assign({id: d.id}, d.data()));
    const m = {}; parts.forEach(p => (p || []).forEach(x => { m[x.id] = x; }));
    if(o.modo==='interno' && o.actor.modulo==='credito'){
      const seq=++secuencia;
      try{
        const ids=await window.CentroDidit.ids();
        if(seq!==secuencia||!activo())return;
        S.error='';
        for(const id of Object.keys(m))if(!ids.has(id))delete m[id];
        if(S.exp&&!ids.has(S.exp)){S.exp=null;S.c=null;S.vista='exps';recordarExp()}
      }catch{
        if(seq!==secuencia||!activo())return;
        S.lista=[];S.c=null;S.error='No se pudo validar la bandeja de Crédito. Recarga para reintentar.';pintar();return;
      }
    }
    S.lista = Object.values(m).sort((a, b) => String(b.actualizado || '').localeCompare(String(a.actualizado || ''))); S.cargando = false; if(o.modo==='aliado')refrescarPrueba(instancia);
    if (S.modo === 'cliente' && !S.exp && S.lista.length === 1) { S.tabE = 'sol'; abrirExp(S.lista[0].id); return; }
    if (S.exp && !S.c) abrirExp(S.exp); else if (S.exp) { const e = S.lista.find(x => x.id === S.exp); if (e && S.c && e.actualizado !== S.c.exp.actualizado) recargarExp(); }
    pintar(); }, err => { if (i > 0 || !activo()) return; S.cargando = false; S.error = err.code === 'permission-denied' ? 'No tienes acceso a Ventas todavía. Falta publicar las reglas de seguridad o asignarte el módulo.' : err.message; pintar(); })));
  if (o.modo !== 'cliente') {
    let qv = db.collection('vta_veh'); if (o.modo === 'aliado') qv = qv.where('orgId', '==', o.actor.uid);
    unsubs.push(qv.onSnapshot(s => { S.veh = s.docs.map(d => Object.assign({id: d.id}, d.data())); pintar(); }, () => {}));
  }
  if (o.modo === 'interno') { db.collection('vta_org').get().then(s => { if (!activo()) return; S.orgs = s.docs.map(d => Object.assign({id: d.id}, d.data())); pintar(); }).catch(() => {});
    if (S.actor.super || (S.actor.roles || []).some(r => r === 'ADMIN' || r === 'COMERCIAL' || r === 'ALIADOS')) unsubs.push(db.collection('dealers').onSnapshot(s => { S.dealers = s.docs.map(d => Object.assign({id: d.id}, d.data())); if (S.vista === 'ali' || S.vista === 'tareas') pintar(); }, () => { S.dealers = []; }));
    unsubs.push(db.collection('vta_config').doc('pendientes').onSnapshot(s => { S.pend = s.exists ? s.data() : {}; if (S.vista === 'pend') pintar(); }, () => {})); }
  const p = o.actor.abrirId || new URLSearchParams(location.search).get('exp'); if (p) { S.exp = p; S.vista = 'exp';
    if (S.modo==='cliente') {
      S.tabE='sol';
      if (new URLSearchParams(location.search).get('didit')==='1') {
        history.replaceState(null,'',location.pathname+'?exp='+encodeURIComponent(p));
        solicitarDidit(p,'consultar').catch(()=>toast('Consulta el estado de Didit en tu solicitud.'));
      }
    }
  }
  else { const r = recuerdo(); if (r && r.exp) { S.exp = r.exp; S.vista = 'exp'; if (r.tab) S.tabE = r.tab; } }
  pintar();
};
/* si la página se recarga (actualización o recarga manual), se vuelve al mismo expediente y pestaña en esta pestaña del navegador */
const recKey = () => 'vt-abierto:' + (S.modo || '') + ':' + ((S.actor || {}).uid || (S.actor || {}).email || '');
function recuerdo() { try { return JSON.parse(sessionStorage.getItem(recKey()) || 'null'); } catch (e) { return null; } }
function recordarExp() { try { if (S.vista === 'exp' && S.exp) sessionStorage.setItem(recKey(), JSON.stringify({exp: S.exp, tab: S.tabE})); else sessionStorage.removeItem(recKey()); } catch (e) {} }
U.desmontar = () => { if (S) S.desmontada = true; unsubs.forEach(u => { try { u(); } catch (e) {} }); unsubs = []; };
U.ir = v => { S.vista = v; S.exp = null; S.c = null; recordarExp(); pintar(); };

async function abrirExp(id) {
  if(S.actor.modulo==='credito'&&!S.lista.some(x=>x.id===id))return;
  const instancia=S;
  const vigente=()=>instancia===S&&!S.desmontada&&S.exp===id;
  S.exp = id; S.vista = 'exp'; S.c = null; S.errExp = null; S.hist = null; S.com = null; S.resp = []; recordarExp(); pintar();
  try { const c=await cargarConDidit(id);if(!vigente())return; S.c=c; S.errExp=null; S.R = VT.evaluar(S.c); if(admitePrueba({...c.exp,id:c.id}))refrescarPrueba(instancia);
    if (S.modo === 'interno') { VT.expRef(id).collection('resp').get().then(s => { if(!vigente())return; S.resp = s.docs.map(d => Object.assign({id: d.id}, d.data())); pintar(); }).catch(() => {}); }
  } catch (e) { if(!vigente())return; S.errExp = e.message; } if(vigente())pintar(); }
async function recargarExp() {
  if (!S.exp) return;
  const instancia=S,id=S.exp,vigente=()=>instancia===S&&!S.desmontada&&S.exp===id;
  try { const c=await cargarConDidit(id);if(!vigente())return; S.c=c; S.errExp=null; S.R=VT.evaluar(c);
    if(S.tabE==='hist') {const hist=await VT.cargarHistorial(id);if(vigente()&&S.tabE==='hist')S.hist=hist;}
  } catch(e) {} if(vigente())pintar();
}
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
  else if (S.vista === 'firm') body = vistaFirm();
  else if (S.vista === 'ali') body = vistaAli();
  else body = vistaTareas();
  root.innerHTML = nav + body;
  if (aid) { const n = document.getElementById(aid); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) {} } }
}
function navegacion() {
  if (S.modo === 'cliente') return '';
  let it = [['tareas', 'Mis tareas', contarMias()], ['exps', S.modo === 'aliado' ? 'Mis solicitudes' : 'Expedientes', null], ['inv', S.modo === 'interno' ? 'Vehículos' : 'Inventario', S.modo === 'interno' ? S.veh.filter(v => v.estado === 'EN_REVISION').length : null]];
  if (S.modo === 'interno' && puedeAliados()) it.push(['ali', 'Concesionarios', (S.dealers || []).filter(d => d.estado === 'pendiente').length]);
  if (puedeFirm()) it.push(['firm', 'Firmantes', null]); if (puedeConfig()) it.push(['cfg', 'Configuración', null]);
  if(vistaAdmin())it=[['tareas','Mis tareas',contarMias()],['exps','Procesos',null]].concat(S.actor.super?[['cfg','Configuración',null]]:[]);
  if (S.vistas) it = it.filter(x => S.vistas.includes(x[0]));
  /* Una sola vista y sin botón de crear (p. ej. Aliados en el Centro): no hace falta barra */
  if (S.vistas && it.length <= 1 && !S.vistas.includes('exps')) return '';
  const act = S.vista === 'exp' ? 'exps' : S.vista;
  return `<nav class="vtnav" aria-label="Ventas">${it.map(([k, t, n]) => `<button class="vtnb${act === k ? ' on' : ''}" data-vtv="${k}" aria-current="${act === k}">${t}${n ? `<b>${n}</b>` : ''}</button>`).join('')}
    ${!vistaAdmin() && (!S.vistas || S.vistas.includes('exps')) && (S.modo === 'aliado' || (S.modo === 'interno' && (S.actor.super || misRoles().includes('COMERCIAL')))) ? `<button class="vtb sm" data-vtnew>${S.modo === 'aliado' ? 'Nueva solicitud' : 'Nueva venta'}</button>` : ''}</nav>`;
}
const tareasAbiertas = e => pruebaAliado(e)?(pruebaAliado(e).vehiculo?[]:[{code:'UAT_VEH',r:'ALIADO',n:'Vincular vehículo de prueba',e:'PENDIENTE',m:'Crédito aprobado · PRUEBA'}]):Object.entries((e.resumen || {}).tareas || {}).filter(([k, t]) => VT.ABIERTA(t.e)).map(([k, t]) => Object.assign({code: k}, t));
/* El asesor carga solicitudes y carros y sigue a sus clientes; lo administrativo (pagos, liquidación) lo ve la cuenta titular */
const esAse = () => S.modo === 'aliado' && !!(S.actor && S.actor.asesor);
const ADMIN_ALI = ['B05', 'D01', 'D02', 'F04'], DOCS_ADMIN = ['COMP_INICIAL', 'COMP_LIQ'];
const tareaAdmin = code => ADMIN_ALI.includes(code) || DOCS_ADMIN.some(d => code === 'B03.' + d);
/* Un solo criterio para «Mis tareas» y para el contador de cada tarjeta */
const esTareaMia = t => !(esAse() && tareaAdmin(t.code)) && (S.modo === 'aliado' ? t.r === 'ALIADO' : S.modo === 'cliente' ? t.r === 'CLIENTE' : (S.actor.modulo==='admin'?t.r==='ADMIN':esMio(t.r)) && t.r !== 'ALIADO' && t.r !== 'CLIENTE');
const mias = () => { const out = [];
  S.lista.forEach(e => { if(vistaAdmin()){VT.procesosAdmin(e).filter(x=>x.active).forEach(x=>out.push({e,t:{...x.t,code:x.code,n:x.n}}));return;} if ((e.resumen || {}).estado === 'CANCELADA') return; tareasAbiertas(e).forEach(t => { if (esTareaMia(t)) out.push({e, t}); }); });
  if (S.modo === 'interno' && S.actor.modulo!=='admin' && (esMio('MERCADEO'))) S.veh.filter(v => v.estado === 'EN_REVISION').forEach(v => out.push({v, t: {code: 'A02', r: 'MERCADEO', n: 'Revisar publicación del vehículo', e: 'EN_REVISION'}}));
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

function vistaProcesosAdmin(){
  const q=norm(S.q);
  const items=S.lista.filter(e=>!q||norm([e.id,nombreCli(e),nombreVeh(e),(e.org||{}).nombre].join(' ')).includes(q)).flatMap(e=>VT.procesosAdmin(e).map(p=>({e,...p})));
  const card=x=>`<button class="vtcard${x.active?' mine':''}" data-vtexp="${esc(x.e.id)}"${x.code?` data-vttask="${esc(x.code)}"`:''}><span class="vtcid">${esc(x.e.id)}</span><b>${esc(nombreCli(x.e))}</b><span>${esc(nombreVeh(x.e))}</span><span class="vtmut">${esc((x.e.org||{}).nombre||'')}</span><span class="vtcf">${chip(x.active?x.t.e:'BLOQUEADA',x.n)}</span></button>`;
  const grupos=VT.ADMIN_PROCESOS.map(([k,n])=>({k,n,xs:items.filter(x=>x.key===k)})).filter(g=>g.k!=='TABLA'||g.xs.length);
  const otros=items.filter(x=>!VT.ADMIN_PROCESOS.some(g=>g[0]===x.key));if(otros.length)grupos.push({k:'OTRAS',n:'Otras tareas de Administración',xs:otros});
  return `<div class="vtbar"><label class="vtsearch"><span class="vh">Buscar</span><input id="vtq" type="search" placeholder="Buscar por cliente, expediente o vehículo" value="${esc(S.q)}" autocomplete="off"></label><div class="vtseg" role="radiogroup" aria-label="Vista"><button role="radio" aria-checked="${S.kan}" data-vtkan="1">Tablero</button><button role="radio" aria-checked="${!S.kan}" data-vtkan="0">Lista</button></div></div>`+
  (S.kan?`<div class="vtadmin-board">${grupos.map(g=>`<section class="vtcol"><h3>${esc(g.n)} <span>${g.xs.length}</span></h3>${g.xs.map(card).join('')||'<p class="vtmut">Sin expedientes</p>'}</section>`).join('')}</div>`:`<div class="vtcards">${items.map(card).join('')||'<p class="vtmut">Sin procesos de Administración pendientes.</p>'}</div>`);
}
function vistaExps() {
  if(vistaAdmin())return vistaProcesosAdmin();
  let xs = S.lista.slice(); const q = norm(S.q);
  if (q) xs = xs.filter(e => norm([e.id, nombreCli(e), nombreVeh(e), (e.org || {}).nombre, (e.comprador || {}).cedula].join(' ')).includes(q));
  if (S.fOrg) xs = xs.filter(e => e.orgId === S.fOrg);
  const orgs = [...new Map(S.lista.map(e => [e.orgId, (e.org || {}).nombre || e.orgId])).entries()];
  const head = `<div class="vtbar"><label class="vtsearch"><span class="vh">Buscar</span><input id="vtq" type="search" placeholder="Buscar por expediente, cliente, cédula o vehículo" value="${esc(S.q)}" autocomplete="off"></label>
    ${S.modo === 'interno' && orgs.length > 1 ? `<select id="vtforg" aria-label="Concesionario"><option value="">Todos los concesionarios</option>${orgs.map(([k, n]) => `<option value="${esc(k)}"${S.fOrg === k ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select>` : ''}
    ${S.modo !== 'cliente' ? `<div class="vtseg" role="radiogroup" aria-label="Vista"><button role="radio" aria-checked="${S.kan}" data-vtkan="1">Tablero</button><button role="radio" aria-checked="${!S.kan}" data-vtkan="0">Lista</button></div>` : ''}</div>`;
  if (!S.lista.length) return head + `<div class="vtempty"><b>${S.modo === 'cliente' ? 'No tienes solicitudes registradas' : S.modo === 'aliado' ? 'Todavía no hay solicitudes' : 'Todavía no hay ventas'}</b>${S.modo === 'aliado' ? 'Pulsa «Nueva solicitud» para registrar a tu primer cliente.' : S.modo === 'cliente' ? 'Si tu concesionario ya registró tu solicitud, revisa que entraste con el mismo correo que les diste.' : 'Los expedientes aparecerán cuando los concesionarios registren ventas.'}</div>`;
  const card = e => { const r = e.resumen || {}, ab = tareasAbiertas(e), mine = (r.estado === 'CANCELADA') ? [] : ab.filter(esTareaMia);
    return `<button class="vtcard${mine.length ? ' mine' : ''}" data-vtexp="${esc(e.id)}"><span class="vtcid">${esc(e.id)}</span><b>${esc(nombreCli(e))}</b><span>${esc(nombreVeh(e))}</span>${S.modo === 'interno' ? `<span class="vtmut">${esc((e.org || {}).nombre || '')}</span>` : ''}
      <span class="vtcf">${chip(estadoAliado(e), etiquetaPrueba(e)||((S.modo==='aliado'&&['APROBADA_SIN_VEHICULO','EN_COTIZACION','PENDIENTE_ACEPTACION'].includes(r.estado))?VT.ESTADOS[r.estado]:VT.etiquetaRevision(r.revisionDocumental)||VT.ESTADOS[r.estado]||'Borrador'))}${mine.length ? `<span class="vtmine">${mine.length} ${mine.length === 1 ? 'tarea tuya' : 'tareas tuyas'}</span>` : ab.length ? `<span class="vtmut">${ab.length} abiertas</span>` : ''}</span></button>`; };
  if (S.kan && S.modo !== 'cliente') return head + `<div class="vtkan">${VT.KANBAN.map(([t, ests]) => { const c = xs.filter(e => ests.includes(estadoAliado(e))); return `<section class="vtcol"><h3>${esc(t)} <span>${c.length}</span></h3>${c.map(card).join('') || '<p class="vtmut">—</p>'}</section>`; }).join('')}</div>`;
  return head + `<div class="vtcards">${xs.map(card).join('') || '<p class="vtmut">Sin resultados.</p>'}</div>`;
}

/* ---------- expediente ---------- */
const ETAPA_TXT = ['Datos del cliente, solicitud y recaudos que carga el concesionario', 'Activación y KYC, declaraciones del cliente, envío a Crédito y su decisión', 'Vincular el vehículo, seguros y tabla definitiva; aprobación final del concesionario o del cliente', 'Solo usados: revisión mecánica y del INTT', 'Inicial, documentos de la venta, contrato, GPS, notaría, firma y entrega', 'El crédito pasa a la cartera activa'];
function vistaExp() {
  if (S.errExp) return `<div class="vtempty"><b>No se pudo abrir el expediente</b>${esc(S.errExp)}</div>`;
  const c = S.c; if (!c) return '<div class="vtload">Abriendo expediente…</div>';
  if(vistaAdmin())return vistaExpAdmin(c);
  const e = c.exp, Rr = S.R = VT.evaluar(c), p=pruebaAliado({...e,id:c.id}), est = p?'APROBADA_SIN_VEHICULO':VT.estadoGeneral(c, Rr);
  const tabs = esAse() ? [['sol', 'Solicitud de crédito'], ['proc', 'Proceso del cliente'], ['docs', 'Documentos'], ['datos', 'Datos']]
    : [['sol', 'Solicitud de crédito'], ['resumen', 'Qué falta'], ['tareas', 'Tareas'], ['docs', 'Documentos'], ['datos', 'Datos']];
  if (esAse() && !tabs.some(x => x[0] === S.tabE)) S.tabE = 'proc';
  if (S.modo === 'interno') tabs.push(['hist', 'Historial'], ['com', 'Avisos']);
  const fases = VT.etapasProceso(c, Rr).map(x=>p&&x.f===1?{...x,ok:x.n,completa:true}:x);
  const rech = est === 'RECHAZADA' || est === 'CANCELADA';
  // Etapa actual: la primera fase con tareas pendientes
  const cur = rech ? -1 : p?2:(fases.find(x => x.n && !x.completa) || {}).f;
  const fecha = e.creado ? ' · Creada el ' + dmy(String(e.creado).slice(0, 10)) : '';
  const veh = (e.veh || {}).marca || (e.financiamiento || {}).vehiculo ? nombreVeh(e) : 'Vehículo por asignar';
  const volver = S.modo === 'aliado' ? 'Mis solicitudes' : 'Expedientes';
  const head = `<nav class="vtcrumb" aria-label="Ruta"><button type="button" data-vtv="exps">${ico.back}<span>${volver}</span></button><span aria-hidden="true">/</span><span aria-current="page">${esc(c.id)}</span></nav>
    <div class="vthead"><div class="vtht"><span class="vtcid">Expediente ${esc(c.id)}</span><h2>${esc(nombreCli(e))}</h2><p>${esc(veh)}${S.modo !== 'aliado' ? ' · ' + esc((e.org || {}).nombre || '') : ''}${esc(fecha)}</p></div>
    <div class="vthe"><div class="vtest"><span>Estado</span>${chip(est,p?'Crédito aprobado · PRUEBA':tituloReal(c,est))}</div>${S.modo === 'interno' && (S.actor.super || misRoles().includes('ADMIN')) && est !== 'CANCELADA' && !VT.dec(c, 'entrega') ? '<button class="vtb o sm" data-vtcancel>Cancelar venta</button>' : ''}</div></div>
    <ol class="vtstep" aria-label="Etapas del proceso">${fases.map((x, i) => { const done = x.completa, now = x.f === cur;
      return `<li class="${x.na ? 'na' : done ? 'done' : now ? 'cur' : ''}"${now ? ' aria-current="step"' : ''}><span class="vtsn" aria-hidden="true">${done ? '✓' : i + 1}</span><div><b>${esc(x.nom)}</b><small>${x.na ? 'No aplica (vehículo nuevo)' : x.registro && !rech ? x.ok + ' de ' + x.n + ' secciones' + (x.ok === x.n && !x.completa ? (x.enviada ? ' · pendiente de validación' : ' · pendiente de envío') : '') : done ? 'Completada' : rech ? '—' : x.n ? x.ok + ' de ' + x.n + ' tareas' : 'Sin tareas'}</small><i style="--p:${x.n ? Math.round(x.ok / x.n * 100) : 0}%"></i></div></li>`; }).join('')}</ol>
    ${c.parcial && S.modo === 'interno' ? nota('Parte del expediente no se pudo leer. Revisa que las reglas de seguridad estén publicadas.', 'warn') : ''}
    <div class="vttabs" role="tablist">${tabs.map(([k, t]) => `<button role="tab" aria-selected="${S.tabE === k}" data-vttab="${k}">${t}</button>`).join('')}</div>`;
  let b = '';
  if (S.tabE === 'sol') b = expSolicitud(c, Rr);
  else if (S.tabE === 'proc') b = expProceso(c, Rr);
  else if (S.tabE === 'tareas') b = expTareas(c, Rr);
  else if (S.tabE === 'docs') b = expDocs(c);
  else if (S.tabE === 'datos') b = expDatos(c);
  else if (S.tabE === 'hist') b = expHist();
  else if (S.tabE === 'com') b = expCom();
  else b = expResumen(c, Rr);
  return head + `<div class="vtbody">${p&&S.tabE!=='sol'&&S.tabE!=='proc'?avancePrueba({...e,id:c.id}):''}${b}</div>`;
}
function vistaExpAdmin(c){
  const e=c.exp,Rr=S.R=VT.evaluar(c),res=VT.resumen(c),ps=VT.procesosAdmin({...e,resumen:res}),ts=Object.values(Rr).filter(t=>t.rol==='ADMIN'&&t.estado==='COMPLETADA');
  const abiertas=ps.filter(p=>p.active),espera=ps.filter(p=>!p.active);
  const archivos=['COT_VIDA','COT_VEH','TABLA_DEF','COMP_INICIAL','COMP_SEG','POL_VIDA','POL_VEH','TARJETA_GRUERO','COMP_LIQ'].filter(k=>VT.docCargado(c,k));
  const doc=k=>{const v=(c.docs[k]?.versiones||[]).slice(-1)[0];return v?`<li><div class="vtrm"><b>${esc(VT.DOC[k]?.nombre||k)}</b>${v.archivos.map((a,i)=>`<button class="vtlink" data-vtdl="${k}" data-vti="${i}">${ico.dl}${esc(a.nombre)}</button>`).join('')}</div></li>`:''};
  return `<nav class="vtcrumb" aria-label="Ruta"><button type="button" data-vtv="exps">${ico.back}<span>Procesos</span></button><span>/</span><span>${esc(c.id)}</span></nav>
  <div class="vthead"><div class="vtht"><span class="vtcid">Expediente ${esc(c.id)}</span><h2>${esc(nombreCli(e))}</h2><p>${esc(nombreVeh(e))} · ${esc((e.org||{}).nombre||'')}</p></div></div>
  <section class="vtsec"><h3>Tareas pendientes <span>${abiertas.length}</span></h3>${abiertas.length?`<ul class="vttl">${abiertas.map(p=>filaTarea({...Rr[p.code],nombre:p.n})).join('')}</ul>`:'<p class="vtmut">No hay tareas de Administración pendientes.</p>'}</section>
  ${espera.length?`<section class="vtsec"><h3>En espera</h3>${espera.map(p=>`<p class="vtmut">${esc(p.n)}</p>`).join('')}</section>`:''}
  ${archivos.length?`<section class="vtsec"><h3>Archivos de Administración</h3><ul class="vttl">${archivos.map(doc).join('')}</ul></section>`:''}
  ${ts.length?`<details class="vtsec vtdet"><summary>Procesos completados (${ts.length})</summary><ul class="vttl">${ts.map(filaTarea).join('')}</ul></details>`:''}`;
}
const accionable = t => VT.ABIERTA(t.estado) && ACC[accKey(t.code)] && puedeAccion(t);
const accKey = code => code.startsWith('B03.') ? 'B03' : code.startsWith('R.') ? 'R' : code;
function puedeAccion(t) { const a = ACC[accKey(t.code)]; if (!a || t.rol==='SISTEMA') return false;
  if (t.code==='B01B' && t.estado==='EN_REVISION') return false;
  if (S.modo === 'aliado') return t.rol === 'ALIADO' && !(esAse() && tareaAdmin(t.code)); if (S.modo === 'cliente') return t.rol === 'CLIENTE';
  if (t.rol === 'ALIADO' || t.rol === 'CLIENTE' || (vistaAdmin()&&t.rol!=='ADMIN')) return false;
  const roles = a.roles ? a.roles(t) : [t.rol]; return S.actor.super || roles.some(r => misRoles().includes(r)); }
function filaTarea(t) {
  const btn = accionable(t) ? `<button class="vtb sm" data-vtacc="${esc(t.code)}">${esc((t.code==='C05'&&vistaAdmin()&&VT.cotizacionesCargadas(S.c)?'Revisar tabla':(ACC[accKey(t.code)] || {}).btn) || 'Atender')}</button>` : '';
  const why = t.estado === 'BLOQUEADA' && t.faltan.length ? `<small class="vtwhy">${ico.lock} Falta: ${t.faltan.map(f => `${esc(f.t)} <em>(${esc(R[f.r] || f.r)})</em>`).join(' · ')}</small>` : t.motivo ? `<small class="vtwhy">${esc(t.motivo)}</small>` : '';
  return `<li class="vtt-${t.estado.toLowerCase()}"><div class="vtrm"><b>${esc(t.nombre)}</b><small>${S.modo === 'aliado' && t.rol === 'ALIADO' ? 'Tú' : esc(R[t.rol] || t.rol)}${t.auto ? ' · automática' : ''}${t.externo ? ' · proveedor externo' : ''}${t.opcional ? ' · opcional' : ''}</small>${why}${t.integracion ? `<small class="vtpend">${esc(t.integracion)}</small>` : ''}</div>${chip(t.estado)}${btn}</li>`;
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
  h = cardBio(c) + creditoBox(c) + cuentasBox(c) + h;
  if (VT.ventaLista(c) && !VT.firmaOk(c)) h += `<section class="vtsec"><h3>Para la firma y entrega</h3><ul class="vtchk">${VT.checkCierre(c).map(x => `<li class="${x.ok ? 'ok' : ''}">${x.ok ? ico.ok : '<i></i>'}<span>${esc(x.t)}</span><small>${esc(R[x.r] || x.r)}</small></li>`).join('')}</ul></section>`;
  const cb = VT.dec(c, 'cobranza'); if (cb) h = nota('En la cartera activa de Cobranza · entrega ' + esc(dmy(cb.fechaEntrega)) + ' · primer cobro ' + esc(dmy(cb.primerCobro)) + '.', 'ok') + h;
  if (bl.length && S.modo === 'interno') h += `<details class="vtsec vtdet"><summary>Bloqueadas por pasos anteriores (${bl.length})</summary><ul class="vttl">${bl.map(filaTarea).join('')}</ul></details>`;
  const t = VT.tablaVigente(c); if (t) h += `<section class="vtsec"><h3>Tabla definitiva vigente · versión ${t.version}</h3>${tablaHtml(t)}</section>`;
  return h;
}
/* proceso del cliente, visto por el asesor: en qué va, qué le toca a él y qué sigue */
function expProceso(c, Rr) { if(pruebaAliado({...c.exp,id:c.id}))return avancePrueba({...c.exp,id:c.id}); const est = VT.estadoGeneral(c, Rr), quien = r => r === 'ALIADO' ? 'Tú' : r === 'CLIENTE' ? 'El cliente' : 'Equipo de Llévatelo';
  const ab = Object.values(Rr).filter(t => VT.ABIERTA(t.estado) && !tareaAdmin(t.code) && !t.code.startsWith('R.'));
  const mine = ab.filter(t => accionable(t)), otros = ab.filter(t => !mine.includes(t));
  let h = '';
  if (VT.dec(c, 'cancel')) h += nota('Venta cancelada: ' + esc(VT.dec(c, 'cancel').motivo || ''), 'bad');
  h += `<section class="vtsec"><h3>Estado actual</h3><p>${chip(est,tituloReal(c,est))}</p></section>` + avisoRevision(c) + creditoBox(c) + cuentasBox(c);
  if (mine.length) h += `<section class="vtsec"><h3>Te toca a ti <span>${mine.length}</span></h3><ul class="vttl">${mine.map(filaTarea).join('')}</ul></section>`;
  if (otros.length) h += `<section class="vtsec"><h3>En este momento</h3><ul class="vttl">${otros.map(t => `<li><div class="vtrm"><b>${esc(t.nombre)}</b><small>${esc(quien(t.rol))}</small></div>${chip(t.estado)}</li>`).join('')}</ul></section>`;
  const fs = VT.etapasProceso(c, Rr).filter(x=>!x.na);
  h += `<section class="vtsec"><h3>Etapas</h3><ul class="vttl">${fs.filter(Boolean).map(x => { const e = x.completa ? 'COMPLETADA' : x.abierta || x.ok ? 'EN_CURSO' : 'PENDIENTE';
    return `<li><div class="vtrm"><b>${esc(x.nom)}</b><small>${esc(ETAPA_TXT[x.f] || '')}</small></div>${chip(e === 'EN_CURSO' ? 'PENDIENTE' : e, {COMPLETADA: 'Completada', EN_CURSO: 'En curso', PENDIENTE: 'Por venir'}[e])}</li>`; }).join('')}</ul></section>`;
  const t = VT.tablaVigente(c); if (t) h += `<section class="vtsec"><h3>Condiciones del crédito</h3>${tablaHtml(t)}</section>`;
  return h; }
function expTareas(c, Rr) { return VT.ETAPAS.map(([nom, en]) => { const ts = Object.values(Rr).filter(t => (en(t) || (t.code.startsWith('R.') && en(Object.assign({}, t, {code: ''})))) && t.estado !== 'NO_APLICA'); if (!ts.length) return ''; return `<section class="vtsec"><h3>${esc(nom)}</h3><ul class="vttl">${ts.map(filaTarea).join('')}</ul></section>`; }).join(''); }
const tablaHtml = t => `<dl class="vtdl"><div><dt>Monto financiado</dt><dd>${money(t.monto)}</dd></div><div><dt>Inicial</dt><dd>${money(t.inicial)}</dd></div><div><dt>Plazo</dt><dd>${esc(VT.plazoTxt(t.plazo))}</dd></div>${t.tasa != null ? `<div><dt>Tasa anual</dt><dd>${esc(t.tasa)} %</dd></div>` : ''}<div><dt>Cuota mensual</dt><dd>${money(t.cuota)}</dd></div>${t.vida != null ? `<div><dt>Seguro de vida (año)</dt><dd>${money(t.vida)}</dd></div><div><dt>Seguro del vehículo (año)</dt><dd>${money(t.vehiculo)}</dd></div>` : `<div><dt>Seguros (año)</dt><dd>${money(t.seguro)}</dd></div>`}${t.primera ? `<div><dt>Primera cuota</dt><dd>${esc(dmy(t.primera))}</dd></div>` : ''}${t.gpsAnos ? `<div><dt>GPS</dt><dd>${esc(t.gpsAnos)} años</dd></div>` : ''}</dl>${t.nota ? nota(esc(t.nota)) : ''}`;
const CRED_TXT = {APROBADO: 'Aprobado', APROBADO_COND: 'Aprobado con condiciones', OBSERVADO: 'Se solicita más documentación', RECHAZADO: 'Rechazado'};
/* resultado del análisis de crédito: con la aprobación se ven explícitos el monto y el plazo */
function creditoBox(c) { const k = VT.dec(c, 'credito'); if (!k || !k.estado || k.estado === 'EN_REVISION') return '';
  const ap = VT.APROBADOS.includes(k.estado);
  return `<section class="vtsec"><h3>Análisis de crédito</h3>${nota(`<b>${esc(CRED_TXT[k.estado] || k.estado)}</b>${ap ? ` · monto aprobado <b>${money(k.monto)}</b> · plazo <b>${esc(VT.plazoTxt(k.plazo))}</b>` : ''}${k.condiciones && ap ? '<br>Condiciones: ' + esc(k.condiciones) : ''}${!ap && k.motivo ? '<br>' + esc(k.motivo) : ''}`, ap ? 'ok' : k.estado === 'RECHAZADO' ? 'bad' : 'warn')}</section>`; }
/* si la inicial se paga a Llévatelo, el concesionario ve las cuentas autorizadas */
function cuentasBox(c) { return ''; }
function cuentasBoxLlv(c) { if (VT.receptor(c) !== 'LLEVATELO' || VT.inicialOk(c) || !VT.tablaVigente(c) || S.modo === 'cliente') return '';
  const t = String(VT.config.cuentasLlevatelo || '').trim();
  return `<section class="vtsec"><h3>Cuentas de Llévatelo para la inicial</h3>${t ? `<p class="vtn" style="white-space:pre-line">${esc(t)}</p>` : nota('Administración todavía no cargó las cuentas de Llévatelo en la configuración.', 'warn')}</section>`; }

/* documentos */
function archivosRevisionHtml(c,t,cur){
  if(!cur)return '';
  const r=VT.revisionDocumental(c), activos=['pendiente','correccion','aprobada'].includes(r.estado)&&VT.esRecaudoInicial(VT.DOC[t]);
  const rev=activos?VT.archivosRevision(c,t):[];
  if(S.modo==='aliado')return `<ul class="vtux-files" aria-label="Archivos cargados">${cur.archivos.map((a,i)=>{
    const x=rev[i], estado=x?.estado, label={aprobado:'Aprobado por Crédito',rechazado:'Rechazado por Crédito',pendiente:'Por revisar'}[estado];
    return `<li class="vtux-file${estado==='rechazado'?' rejected':''}"><button type="button" class="vtux-download" data-vtdl="${esc(t)}" data-vti="${i}" title="Descargar archivo">${ico.dl}<span>${esc(a.nombre)}</span></button>${label?chip(estado==='aprobado'?'VALIDADO':estado==='rechazado'?'OBSERVADO':'CARGADO',label):''}
      ${x?.nota?'<div class="vtux-reason"><b>Motivo del rechazo</b><span>'+esc(x.nota)+'</span></div>':''}
      ${estado==='rechazado'&&!VT.dec(c,'cancel')?`<button type="button" class="vtb o sm vtux-replace" data-vtreplace="${esc(t)}" data-vti="${i}">${ico.up}Sustituir archivo</button>`:''}</li>`;
  }).join('')}</ul>`;
  return `<span class="vtfiles">${cur.archivos.map((a,i)=>{
    const x=rev[i];
    return `<span style="display:block;margin:4px 0"><button type="button" class="vtlink" data-vtdl="${esc(t)}" data-vti="${i}">${ico.dl}${esc(a.nombre)}</button>${x?' '+chip(x.estado==='aprobado'?'VALIDADO':x.estado==='rechazado'?'OBSERVADO':'CARGADO',({aprobado:'Aprobado por Crédito',rechazado:'Rechazado por Crédito',pendiente:'Por revisar'})[x.estado]):''}
      ${x?.nota?`<small class="vtwhy">Corregir: ${esc(x.nota)}</small>`:''}
      ${x?.estado==='rechazado'&&S.modo==='aliado'&&!VT.dec(c,'cancel')?`<button type="button" class="vtb o sm" data-vtreplace="${esc(t)}" data-vti="${i}">${ico.up}Sustituir este archivo</button>`:''}</span>`;
  }).join('')}</span>`;
}
function avisoRevision(c){
  const r=VT.revisionDocumental(c), label=VT.etiquetaRevision(r);
  if(!label)return '';
  return nota('<b>'+esc(label)+'</b> · '+r.aprobados+' de '+r.total+' archivos aprobados.'+
    (r.rechazados?' Revisa los motivos y sustituye los archivos rechazados en Documentos.':r.estado==='aprobada'?' La documentación fue aprobada. Crédito continuará con el análisis de la solicitud.':' Crédito está revisando los recaudos.'),r.rechazados?'warn':r.estado==='aprobada'?'ok':'');
}
function puedeSubir(d) { if (S.modo === 'cliente') return (d.vis || []).includes('CLIENTE') && ['comprador', 'fiador'].includes(d.grupo) && !(S.c && VT.dec(S.c, 'envio') && VT.docEstado(S.c, d.tipo) !== 'OBSERVADO');
  if (S.modo === 'aliado' && S.c && VT.esRecaudoInicial(d) && VT.enviado(S.c) && (S.c.docs[d.tipo]?.versiones||[]).length && !VT.aprobado(S.c)) return false;
  if (S.modo === 'aliado') return (d.vis || []).includes('ALIADO') && (['comprador', 'fiador', 'tercero', 'vehiculo', 'vendedor'].includes(d.grupo) || d.tipo === 'FOTO_ENTREGA');
  return true; }
function expDocs(c) {
  const base = VT.reqs(c, d => d.grupo !== 'proceso');
  const reqs = [...base, ...VT.DOCS.filter(d => VT.esRecaudoInicial(d) && !base.some(x => x.tipo === d.tipo) && (c.docs[d.tipo]?.versiones || []).length && (S.modo === 'interno' || (d.vis || []).includes(S.modo === 'aliado' ? 'ALIADO' : 'CLIENTE')))];
  const proc = VT.DOCS.filter(d => d.grupo === 'proceso' && c.docs[d.tipo] && !(esAse() && DOCS_ADMIN.includes(d.tipo)) && (S.modo === 'interno' || (d.vis || []).includes(S.modo === 'aliado' ? 'ALIADO' : 'CLIENTE')));
  const porParte = {}; reqs.forEach(d => (porParte[d.parte] = porParte[d.parte] || []).push(d));
  const fila = d => { const e0 = VT.docEstado(c, d.tipo), x = c.docs[d.tipo] || {}, vs = x.versiones || [], cur = vs[vs.length - 1];
    const rr=VT.revisionDocumental(c), activa=VT.esRecaudoInicial(d)&&['pendiente','correccion','aprobada'].includes(rr.estado);
    const archivos=activa?VT.archivosRevision(c,d.tipo):[];
    const e=activa&&archivos.length?(archivos.some(a=>a.estado==='rechazado')?'OBSERVADO':archivos.every(a=>a.estado==='aprobado')?'VALIDADO':'CARGADO'):e0;
    const ver = S.modo === 'interno' || (d.vis || []).includes(S.modo === 'aliado' ? 'ALIADO' : 'CLIENTE');
    const rev = !activa && S.modo === 'interno' && e === 'CARGADO' && d.rev && (S.actor.super || misRoles().includes(d.rev));
    if(S.modo==='aliado')return filaDocAliado(c,d,{x,cur,e,archivos,ver,vs,detalle:true,subir:puedeSubir(d)&&!VT.dec(c,'cancel')});
    return `<li><div class="vtrm"><b>${esc(d.nombre)}</b><small>Lo solicita: ${esc(d.solicita)}${d.rev ? ' · valida ' + esc(R[d.rev] || d.rev) : ''}${d.vence ? ' · debe estar vigente' : ''}${d.periodo ? ' · últimos 3 meses' : ''}</small>
      ${x.obs && e === 'OBSERVADO' ? `<small class="vtwhy">Corregir: ${esc(x.obs)}</small>` : ''}
      ${cur && ver ? archivosRevisionHtml(c,d.tipo,cur)+`<small class="vtmut">v${cur.v} · ${esc(fh(cur.en))}${vs.length > 1 ? ` · <button class="vtlink" data-vtvers="${esc(d.tipo)}">${vs.length} versiones</button>` : ''}</small>` : ''}</div>
      ${chip(e)}<span class="vtacts">${puedeSubir(d) && !VT.dec(c, 'cancel') ? `<button class="vtb o sm" data-vtup="${esc(d.tipo)}">${ico.up}${cur ? 'Sustituir' : 'Cargar'}</button>` : ''}${rev ? `<button class="vtb sm" data-vtrev="${esc(d.tipo)}">Revisar</button>` : ''}</span></li>`; };
  let h = Object.entries(porParte).map(([p, ds]) => `<section class="vtsec"><h3>${esc(VT.PARTES[p] || p)}</h3><ul class="vttl vtdocs">${ds.map(fila).join('')}</ul></section>`).join('');
  if (proc.length) h += `<section class="vtsec"><h3>Documentos del proceso</h3><ul class="vttl vtdocs">${proc.map(fila).join('')}</ul></section>`;
  if (!VT.conVeh(c)) h += nota('Cuando se vincule el vehículo aparecerán los documentos del vehículo y del vendedor.');
  return S.modo==='aliado'?'<div class="vtux-docs">'+avisoRevision(c)+h+'</div>':avisoRevision(c)+h;
}
/* ---------- solicitud de crédito (lo mismo que el cliente completa en la plataforma de Llévatelo) ---------- */
const SIN = v => v === true ? 'Sí' : v === false ? 'No' : '';
const lab = (arr, v) => (arr.find(x => x[0] === v) || [])[1] || '';
const ECIV2 = [['soltero', 'Soltero(a)'], ['casado', 'Casado(a)'], ['divorciado', 'Divorciado(a)'], ['viudo', 'Viudo(a)'], ['concubinato', 'Unión estable de hecho']];
const puedeSol = c => !VT.dec(c, 'cancel') && (S.modo !== 'cliente' || !VT.dec(c, 'envio'));
function docMini(c, t) { const d = VT.DOC[t], x = c.docs[t] || {}, cur = (x.versiones || []).slice(-1)[0];
  const rr = VT.revisionDocumental(c), a = VT.esRecaudoInicial(d) && ['pendiente','correccion','aprobada'].includes(rr.estado) ? VT.archivosRevision(c,t) : [];
  const e = a.length ? (a.some(x=>x.estado==='rechazado')?'OBSERVADO':a.every(x=>x.estado==='aprobado')?'VALIDADO':'CARGADO') : VT.docEstado(c,t);
  if(S.modo==='aliado')return filaDocAliado(c,d,{x,cur,e,archivos:a,ver:true,subir:puedeSubir(d)&&(puedeSol(c)||e==='OBSERVADO')});
  return `<li><div class="vtrm"><b>${esc(d.nombre)}</b><small>${d.vence ? 'Vigente y legible · ' : ''}${d.periodo ? 'Últimos 3 meses, puedes subir varios archivos · ' : ''}PDF o imagen, máximo ${VT.MAX_MB} MB</small>${x.obs && e === 'OBSERVADO' ? `<small class="vtwhy">Corregir: ${esc(x.obs)}</small>` : ''}
    ${archivosRevisionHtml(c,t,cur)}</div>${chip(e)}<span class="vtacts">${puedeSubir(d) && puedeSol(c) || (puedeSubir(d) && e === 'OBSERVADO') ? `<button class="vtb o sm" data-vtup="${esc(t)}">${ico.up}${cur ? 'Sustituir' : 'Cargar'}</button>` : ''}</span></li>`; }
/* Aliados: una fila por recaudo, con el estado individual de cada archivo.
   Los permisos y los controles proceden de los mismos predicados del flujo. */
function filaDocAliado(c,d,{x,cur,e,archivos,ver,vs=[],detalle=false,subir=false}){
  const formato=[d.vence?'Vigente y legible':'',d.periodo?'Últimos 3 meses · varios archivos':'',`PDF o imagen · máx. ${VT.MAX_MB} MB`].filter(Boolean).join(' · ');
  const meta=detalle?`Lo solicita: ${esc(d.solicita)}${d.rev?' · valida '+esc(R[d.rev]||d.rev):''}${d.vence?' · debe estar vigente':''}${d.periodo?' · últimos 3 meses':''}`:(!cur||subir)?esc(formato):'';
  const accion=subir?`<button class="vtb o sm" data-vtup="${esc(d.tipo)}">${ico.up}${cur?'Sustituir':'Cargar archivo'}</button>`:'';
  return `<li class="vtux-doc"><div class="vtux-doc-head"><div><b>${esc(d.nombre)}</b>${meta?`<small>${meta}</small>`:''}</div><div class="vtux-actions">${(!ver||!cur||!archivos.length)?chip(e):''}${accion}</div></div>
    ${x.obs&&e==='OBSERVADO'?`<div class="vtux-reason"><b>Corregir</b><span>${esc(x.obs)}</span></div>`:''}
    ${cur&&ver?archivosRevisionHtml(c,d.tipo,cur):''}
    ${detalle&&cur&&ver?`<small class="vtux-version">Versión ${esc(cur.v)} · ${esc(fh(cur.en))}${vs.length>1?` · <button class="vtlink" data-vtvers="${esc(d.tipo)}">Ver ${vs.length} versiones</button>`:''}</small>`:''}</li>`;
}
const dlS = arr => { const xs = arr.filter(x => x[1] != null && x[1] !== ''); return xs.length ? `<dl class="vtdl">${xs.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` : ''; };
function solDatos(c, id) { const p = c.exp.comprador || {}, r = p.ref || {}, f = c.exp.fiador || {}, cap = VT.capacidad(p);
  if (id === 'basicos') return dlS([['Nombre y apellido', [p.nombres, p.apellidos].filter(Boolean).join(' ')], ['Documento', p.cedula ? (p.tipoDoc || 'V') + '-' + String(p.cedula).replace(/^[VEP]-?/i, '') : ''], ['Fecha de nacimiento', dmy(p.nacimiento) + (VT.edad(p.nacimiento) != null ? ' · ' + VT.edad(p.nacimiento) + ' años' : '')], ['Correo', p.email], ['Teléfono', p.telefono], ['Ciudad', p.ciudad], ['Empresa donde trabaja', p.empresa], ['Ingreso mensual', p.ingreso ? money(p.ingreso) : ''], ['Egresos mensuales', p.egreso ? money(p.egreso) : ''], ['Capacidad de pago estimada', cap != null ? money(cap) + ' al mes' : '']])
    + (cap != null && cap < 300 ? nota('La capacidad de pago estimada está por debajo de $300 al mes, el mínimo para pasar a evaluación.', 'warn') : '');
  if (id === 'financiamiento') return finDatos(c);
  if (id === 'ingreso') return dlS([['Tipo de ingreso', lab(VT.TIPOS_INGRESO, p.tipoIngreso)], ['Descripción de la actividad', p.descIngreso]]);
  if (id === 'rif') return dlS([['RIF', p.rif], ['¿Vive en la dirección del RIF?', SIN(p.mismaDir)], ['Dirección actual', p.mismaDir === false ? p.dirActual : '']]);
  if (id === 'civil') return dlS([['Estado civil', lab(ECIV2, p.estadoCivil)], ['¿Coincide con el de la cédula?', SIN(p.civilCoincide)], ['Soporte legal', p.civilCoincide === false ? lab(VT.SOPORTE_CIVIL, p.soporteLegal) : ''], ['Cónyuge', p.estadoCivil === 'casado' ? [(p.conyuge || {}).nombre, (p.conyuge || {}).cedula].filter(Boolean).join(' · ') : '']]);
  if (id === 'dependientes') return dlS([['¿Tiene dependientes?', SIN(p.dependientes)], ['Cantidad', p.dependientes ? p.nDep : ''], ['Detalle', p.dependientes ? p.comDep : '']]);
  if (id === 'referencia') return dlS([['Nombre', r.nombre], ['Teléfono', r.telefono], ['Relación', r.relacion], ['Tiempo de conocerlo', r.tiempo]]);
  if (id === 'fiador') return nota('Por la edad del solicitante (18 a 21 años), la evaluación requiere un fiador.') + dlS([['Nombre', f.nombre], ['Cédula', f.cedula], ['Teléfono', f.telefono], ['Correo', f.email], ['Empresa', f.empresa], ['Ingreso mensual', f.ingreso ? money(f.ingreso) : '']]);
  if (id === 'planillas') return (VT.config.planillas && (VT.config.planillas.jurada || VT.config.planillas.dolares) ? `<p class="vtfiles">${VT.config.planillas.jurada ? `<a class="vtlink" href="${esc(VT.config.planillas.jurada)}" target="_blank" rel="noopener">${ico.dl}Planilla de declaración jurada</a>` : ''}${VT.config.planillas.dolares ? `<a class="vtlink" href="${esc(VT.config.planillas.dolares)}" target="_blank" rel="noopener">${ico.dl}Planilla de pago en dólares</a>` : ''}</p>` : nota('Descarga, firma y carga las planillas que entrega Llévatelo.'));
  return ''; }
/* financiamiento que pide el cliente: se arma con la calculadora del portal */
function finDatos(c) { const f = c.exp.financiamiento || {};
  if (!(+f.cuota > 0)) return '<p class="vtmut">' + (S.modo === 'aliado' ? 'Arma en la calculadora cómo le queda el financiamiento al cliente: precio, lo que tiene de inicial, plazo y tipo de vehículo. No hace falta que el vehículo esté cargado en la plataforma.' : 'El concesionario todavía no ha armado el financiamiento en la calculadora.') + '</p>';
  const cap = c.exp.tipo === 'juridica' ? null : VT.capacidad(c.exp.comprador || {});
  return (cap != null && +f.cuota > cap + 0.004 ? nota(`La cuota (${money(f.cuota)}) supera la capacidad de pago del cliente (${money(cap)} al mes). Ajústala en la calculadora.`, 'bad') : '')
    + dlS([['Vehículo', [f.vehiculo || 'Por definir', f.condTxt].filter(Boolean).join(' · ') + (f.km ? ' · ' + f.km + ' km' : '')], ['Precio del vehículo', money(f.precio)], ['Lo que tiene el cliente (pago inicial)', money(f.pagoInicial)],
    ['Inicial al vehículo', money(f.inicialVeh)], ['Monto a financiar', money(f.financiado)], ['Plazo', VT.plazoTxt(f.plazo)], ['Cuota mensual estimada', money(f.cuota)], ['Capacidad de pago del cliente', cap != null ? money(cap) + ' al mes' : ''], ['Primera cuota', f.corte ? 'un mes después del ' + dmy(f.corte) : '']])
    + (+f.financiado > 14000.004 || +f.inicialVeh < 0.15 * f.precio - 0.004 ? nota('Este financiamiento no cumple las reglas de Llévatelo (máximo $14.000 a financiar e inicial al vehículo de al menos 15% del precio). Crédito lo verá así.', 'warn') : ''); }
const finBtn = c => S.modo === 'aliado' && puedeSol(c) && !VT.dec(c, 'envio') && window.LLV_CALC ? `<button class="vtb o sm" data-vtcalc>${VT.finOk(c) ? 'Editar en la calculadora' : 'Abrir calculadora'}</button>` : '';
const SEC_EDIT = ['basicos', 'ingreso', 'rif', 'civil', 'dependientes', 'referencia', 'fiador'];
function expSolicitud(c, Rr) { const e = c.exp;
  if (e.tipo === 'juridica') return `<section class="vtscard${VT.finOk(c) ? ' ok' : ''}"><header><span class="vtsn">${VT.finOk(c) ? ico.ok : '1'}</span><h3>Financiamiento solicitado</h3>${chip(VT.finOk(c) ? 'COMPLETADA' : 'PENDIENTE', VT.finOk(c) ? 'Completa' : 'Pendiente')}${finBtn(c)}</header>${finDatos(c)}</section>` + nota('Para persona jurídica la solicitud se arma con los datos del comprador y los recaudos de la pestaña Documentos.') + cardBio(c) + expDocs(c);
  if (S.modo === 'aliado') return expSolicitudAliado(c,Rr);
  const secs = VT.secciones(c), ok = secs.filter(x => x.ok).length, env = VT.enviado(c) && VT.dec(c, 'envio'), kyc = VT.dec(c, 'kyc') || {};
  let h = '';
  if (S.modo === 'cliente') h += nota(`<b>${esc((e.org || {}).nombre || 'Tu concesionario')}</b> adelantó tu solicitud de crédito. Aquí ves todo lo que se cargó${env ? '. Ya está en evaluación: si Llévatelo te pide corregir algo, lo verás marcado aquí.' : ' y puedes completar lo que falte.'}`);
  h += `<div class="vtprog"><div><b>${ok}/${secs.length} secciones</b><span>${env ? 'Enviada a evaluación el ' + esc(fh(env.en)) : ok === secs.length ? 'Solicitud completa' : 'Solicitud en progreso'}</span></div><i style="--p:${Math.round(ok / secs.length * 100)}%"></i></div>`;
  if (S.modo !== 'cliente') h += cardAcceso(c); else h += cardBio(c);
  h += secs.map((x, i) => `<section class="vtscard${x.ok ? ' ok' : ''}"><header><span class="vtsn">${x.ok ? ico.ok : i + 1}</span><h3>${esc(x.t)}</h3>${chip(x.ok ? 'COMPLETADA' : 'PENDIENTE', x.ok ? 'Completa' : 'Pendiente')}${x.id === 'financiamiento' ? (x.dep ? '' : finBtn(c)) : SEC_EDIT.includes(x.id) && puedeSol(c) ? `<button class="vtb o sm" data-vtsol="${x.id}">${x.ok ? 'Editar' : 'Completar'}</button>` : ''}</header>
    ${x.dep ? `<p class="vtmut">${esc(x.depTxt || 'Primero indica el tipo de ingreso.')}</p>` : solDatos(c, x.id)}${x.docs.length ? `<ul class="vttl vtdocs">${x.docs.map(t => docMini(c, t)).join('')}</ul>` : ''}</section>`).join('');
  /* recaudos que no forman parte del formulario pero sí del expediente (seguros y otros) */
  const usados = new Set(secs.flatMap(x => x.docs)); const otros = VT.reqs(c, d => (d.grupo === 'comprador') && !usados.has(d.tipo) && !['CED_COMP'].includes(d.tipo));
  if (otros.length) h += `<section class="vtscard"><header><span class="vtsn">+</span><h3>Otros recaudos del expediente</h3>${puedeSol(c) ? '<button class="vtb o sm" data-vtsol="islr">ISLR</button>' : ''}</header><p class="vtmut">Los piden Seguros y Legal más adelante; puedes cargarlos desde ya.</p><ul class="vttl vtdocs">${otros.map(d => docMini(c, d.tipo)).join('')}</ul></section>`;
  if (S.modo!=='cliente') h += cardBio(c);
  const b7 = Rr.B07;
  if (env) h += avisoRevision(c)+nota('Solicitud enviada a evaluación el ' + esc(fh(env.en)) + '.', 'ok');
  else if (b7 && !b7.faltan.length) h += nota('La solicitud se enviará automáticamente a Crédito cuando se confirmen todos los controles.');
  else if (b7 && b7.faltan && b7.faltan.length && S.modo !== 'cliente') h += `<section class="vtsec"><h3>Para enviar a revisión falta</h3><ul class="vtchk">${b7.faltan.map(f => `<li><i></i><span>${esc(f.t)}</span><small>${esc(R[f.r] || f.r)}</small></li>`).join('')}</ul></section>`;
  else if (S.modo === 'cliente') h += nota('Cuando todo esté completo y la identidad esté verificada, tu solicitud pasa automáticamente a evaluación.');
  return h; }
/* Expediente de Aliados: resumen operativo y grupos de información.
   Secciones y acciones usan las mismas validaciones, requisitos y controladores. */
function expSolicitudAliado(c,Rr){
  const secs=VT.secciones(c), ok=secs.filter(x=>x.ok).length, env=VT.enviado(c)&&VT.dec(c,'envio'), rev=VT.revisionDocumental(c), b7=Rr.B07;
  const progress=(n,total,label)=>`<div class="vtux-progress"><div><span>${label}</span><b>${n} de ${total}</b></div><progress value="${n}" max="${Math.max(total,1)}" aria-label="${label}"></progress></div>`;
  const p=pruebaAliado({...c.exp,id:c.id}), realAprob=VT.APROBADOS.includes(VT.dec(c,'credito')?.estado),status=p?'Crédito aprobado · PRUEBA':realAprob?VT.ESTADOS[VT.estadoGeneral(c,Rr)]:env?(VT.etiquetaRevision(rev)||'Solicitud enviada a evaluación'):ok===secs.length?'Datos y recaudos cargados':'Solicitud en preparación';
  const next=p?(p.vehiculo?'Vehículo de prueba vinculado; sigue la cotización de seguros.':'El concesionario debe vincular el vehículo de prueba.'):realAprob?(Rr.C04&&accionable(Rr.C04)?'Vincula el vehículo para continuar.':'Consulta el proceso del cliente para ver el siguiente paso.'):env?(rev.rechazados?'Sustituye los archivos rechazados.':rev.estado==='aprobada'?'La documentación fue aprobada. Crédito continuará con el análisis de la solicitud.':rev.estado==='pendiente'?'Crédito está revisando la documentación.':'Consulta el proceso del cliente para ver el siguiente paso.'):b7?.faltan?.length?'Completa los controles pendientes para enviar a revisión.':'La solicitud se enviará automáticamente a Crédito cuando se confirmen todos los controles.';
  const overview=`<section class="vtux-overview"><div class="vtux-overview-main"><span class="vtux-eyebrow">Estado de la solicitud</span><h3>${esc(status)}</h3><p>${esc(next)}</p>${env?`<small>Enviada el ${esc(fh(env.en))}</small>`:''}</div><div class="vtux-metrics">${progress(ok,secs.length,'Secciones completas')}${env&&rev.total?progress(rev.aprobados,rev.total,'Archivos aprobados por Crédito'):''}</div></section>`;
  const control=x=>x.id==='financiamiento'?(x.dep?'':finBtn(c)):SEC_EDIT.includes(x.id)&&puedeSol(c)?`<button class="vtb o sm" data-vtsol="${x.id}">${x.ok?'Editar':'Completar'}</button>`:'';
  const section=(x,solo=false)=>`<section class="vtux-section" data-sec="${esc(x.id)}"><header><${solo?'h3':'h4'}>${esc(x.t)}</${solo?'h3':'h4'}><div class="vtux-actions">${!x.ok?chip('PENDIENTE','Pendiente'):''}${control(x)}</div></header>
    ${x.dep?`<p class="vtmut">${esc(x.depTxt||'Primero indica el tipo de ingreso.')}</p>`:solDatos(c,x.id)}${x.docs.length?`<ul class="vttl vtdocs">${x.docs.map(t=>docMini(c,t)).join('')}</ul>`:''}</section>`;
  const groups=[['Financiamiento',['financiamiento']],['Información del cliente',['basicos','identidad','rif','civil','dependientes','referencia']],['Ingresos y capacidad de pago',['ingreso','validacion']],['Recaudos y declaraciones',['conducir','planillas','fiador']]];
  const grouped=new Set(groups.flatMap(g=>g[1]));
  const panel=(title,xs)=>xs.length?`<div class="vtux-panel">${xs.length===1?section(xs[0],true):`<h3>${esc(title)}</h3>${xs.map(x=>section(x)).join('')}`}</div>`:'';
  const soporte=`<div class="vtux-support">${cardBio(c)}${cardAcceso(c)}</div>`;
  const mostrarSoporte=!VT.bioOk(c)||!c.exp.acceso?.estado;
  let h=overview+(p?avancePrueba({...c.exp,id:c.id}):realAprob&&Rr.C04&&accionable(Rr.C04)?'<section class="vtux-panel"><h3>Siguiente paso del concesionario</h3><button class="vtb" data-vtacc="C04">Vincular vehículo</button></section>':'');
  if(!env&&b7?.faltan?.length)h+=`<section class="vtux-panel vtux-pending"><h3>Para enviar a revisión falta</h3><ul class="vtchk">${b7.faltan.map(f=>`<li><i></i><span>${esc(f.t)}</span><small>${esc(R[f.r]||f.r)}</small></li>`).join('')}</ul></section>`;
  if(mostrarSoporte)h+=soporte;
  h+=groups.map(([title,ids])=>panel(title,ids.map(id=>secs.find(x=>x.id===id)).filter(Boolean))).join('');
  h+=panel('Información adicional',secs.filter(x=>!grouped.has(x.id)));
  const usados=new Set(secs.flatMap(x=>x.docs)), otros=VT.reqs(c,d=>d.grupo==='comprador'&&!usados.has(d.tipo)&&d.tipo!=='CED_COMP');
  if(otros.length)h+=`<section class="vtux-panel"><section class="vtux-section"><header><h3>Otros recaudos del expediente</h3>${puedeSol(c)?'<button class="vtb o sm" data-vtsol="islr">ISLR</button>':''}</header><p class="vtmut">Los piden Seguros y Legal más adelante; puedes cargarlos desde ya.</p><ul class="vttl vtdocs">${otros.map(d=>docMini(c,d.tipo)).join('')}</ul></section></section>`;
  return `<div class="vtux-sol">${h}${mostrarSoporte?'':soporte}</div>`;
}
function cardAcceso(c) { const a = c.exp.acceso || {}, em = (c.exp.comprador || {}).email || '';
  const url = (VT.config.urlBase || location.origin) + '/cliente/';
  const txt = {CREADO: `El cliente entra en <b>${esc(url)}</b> con su correo y su cédula (solo números) como clave. En su primer ingreso debe crear una clave nueva.${a.cambiada ? ' <b>Ya entró y cambió su clave.</b>' : ''}`,
    EXISTENTE: 'El cliente ya tenía cuenta con ese correo: entra con su clave de siempre en <b>' + esc(url) + '</b>.',
    SIN_CLAVE: esc(a.motivo || 'El cliente entra con el enlace que le llega al correo.')}[a.estado];
  return `<section class="vtscard vtacc"><header><span class="vtsn">${ico.lock}</span><h3>Acceso del cliente</h3>${a.estado ? chip('COMPLETADA', a.estado === 'CREADO' ? 'Cuenta creada' : 'Con cuenta') : chip('PENDIENTE', 'Sin acceso')}
    ${a.estado ? `<button class="vtb o sm" data-vtcopiar>Copiar mensaje para el cliente</button>` : `<button class="vtb sm" data-vtacceso>Crear acceso</button>`}</header>
    <p class="vtmut">${txt || `Crea la cuenta del cliente (${esc(em)}) para que siga su solicitud: entrará con su correo y su cédula como clave.`}</p></section>`; }
function formSol(c, id) { const p = c.exp.comprador || {}, r = p.ref || {}, f = c.exp.fiador || {}, cl = S.modo === 'cliente';
  const sino = (n, l, v, o) => fld(n, l, Object.assign({t: 'sel', req: true, v: v === true ? 'si' : v === false ? 'no' : '', op: [['', 'Elegir…'], ['si', 'Sí'], ['no', 'No']]}, o || {}));
  if (id === 'basicos') return (c.exp.didit ? nota('La identidad está vinculada a Didit. Para corregir los datos de identificación, contacta a Llévatelo.') : '') + grid(fld('nombres', 'Nombres', {req: true, v: p.nombres}), fld('apellidos', 'Apellidos', {req: true, v: p.apellidos}),
      fld('tipoDoc', 'Tipo de documento', {t: 'sel', v: p.tipoDoc || 'V', op: [['V', 'V · Venezolano'], ['E', 'E · Extranjero'], ['P', 'P · Pasaporte']]}), fld('cedula', 'Número de documento', {req: true, v: String(p.cedula || '').replace(/^[VEP]-?/i, ''), ph: '12345678', h: cl ? '' : 'Será la clave inicial del cliente'}),
      fld('nacimiento', 'Fecha de nacimiento', {t: 'date', req: true, v: p.nacimiento}), cl ? '' : fld('email', 'Correo electrónico', {t: 'email', req: true, v: p.email}), fld('telefono', 'Teléfono', {t: 'tel', req: true, v: p.telefono, ph: '+58 412 000 0000'}),
      fld('ciudad', 'Ciudad', {req: true, v: p.ciudad}), fld('empresa', 'Empresa donde trabaja', {v: p.empresa}), fld('ingreso', 'Ingreso mensual (USD)', {t: 'number', step: '0.01', min: 0, req: true, v: p.ingreso}), fld('egreso', 'Egresos mensuales (USD)', {t: 'number', step: '0.01', min: 0, req: true, v: p.egreso}))
    + nota('Capacidad de pago estimada: la menor entre el 30% del ingreso y el 70% de lo que queda después de los egresos.');
  if (id === 'ingreso') return grid(fld('tipoIngreso', 'Tipo de ingreso', {t: 'sel', req: true, v: p.tipoIngreso, op: [['', 'Elegir…']].concat(VT.TIPOS_INGRESO)})) + fld('descIngreso', 'Describe la actividad que genera los ingresos', {t: 'area', v: p.descIngreso, h: 'Obligatorio si no es empleado. Ej.: desarrollo de software para clientes en Venezuela y el exterior'});
  if (id === 'rif') return grid(fld('rif', 'Número de RIF', {req: true, v: p.rif, ph: 'V-12345678-9'}), sino('mismaDir', '¿Vive en la misma dirección que aparece en el RIF?', p.mismaDir)) + fld('dirActual', 'Dirección actual (si es distinta a la del RIF)', {t: 'area', v: p.dirActual, h: 'Calle, edificio, sector, ciudad, estado'});
  if (id === 'civil') { const y = p.conyuge || {}; return grid(fld('estadoCivil', 'Estado civil', {t: 'sel', req: true, v: p.estadoCivil, op: [['', 'Elegir…']].concat(ECIV2)}), sino('civilCoincide', '¿Coincide con el estado civil de la cédula?', p.civilCoincide),
      fld('soporteLegal', 'Soporte legal (si no coincide)', {t: 'sel', v: p.soporteLegal, op: [['', '—']].concat(VT.SOPORTE_CIVIL)}), fld('conyNombre', 'Nombre del cónyuge (si es casado)', {v: y.nombre}), fld('conyCedula', 'Cédula del cónyuge', {v: y.cedula})); }
  if (id === 'dependientes') return grid(sino('dependientes', '¿Tiene dependientes?', p.dependientes), fld('nDep', 'Cantidad', {t: 'number', min: 0, v: p.nDep})) + fld('comDep', 'Detalle', {t: 'area', rows: 2, v: p.comDep, h: 'Ej.: 2 hijos menores'});
  if (id === 'referencia') return grid(fld('nombre', 'Nombre', {req: true, v: r.nombre}), fld('telefono', 'Teléfono', {t: 'tel', req: true, v: r.telefono}), fld('relacion', 'Relación', {req: true, v: r.relacion, ph: 'Amigo, primo, vecino…'}), fld('tiempo', 'Tiempo de conocerlo', {req: true, v: r.tiempo, ph: 'Ej. 5 años'}));
  if (id === 'fiador') return grid(fld('nombre', 'Nombre y apellido', {req: true, v: f.nombre}), fld('cedula', 'Cédula', {req: true, v: f.cedula}), fld('telefono', 'Teléfono', {t: 'tel', req: true, v: f.telefono}), fld('email', 'Correo', {t: 'email', req: true, v: f.email}), fld('empresa', 'Empresa donde trabaja', {v: f.empresa}), fld('ingreso', 'Ingreso mensual (USD)', {t: 'number', step: '0.01', v: f.ingreso}));
  if (id === 'islr') return grid(sino('declaraIslr', '¿Declara ISLR?', p.declaraIslr));
  return ''; }
const limpio = o => JSON.parse(JSON.stringify(o));
async function guardarSol(c, id, o) { const p = Object.assign({}, c.exp.comprador || {}); const SIb = v => v === 'si' ? true : v === 'no' ? false : null; let extra = {};
  if (id === 'basicos') { const ced = String(o.cedula || '').replace(/[^\dA-Za-z]/g, ''); if (ced.length < 5 || ced.length > 9) throw new Error('Revisa el número de documento (entre 5 y 9 caracteres).');
    const ed = VT.edad(o.nacimiento); if (ed == null || ed < 18) throw new Error('El solicitante debe ser mayor de 18 años.'); if (ed > 100) throw new Error('Revisa la fecha de nacimiento.');
    if (/\d/.test(o.nombres + o.apellidos)) throw new Error('El nombre no puede contener números.');
    if (!(num(o.ingreso) > 0) || !(num(o.egreso) > 0)) throw new Error('Indica ingreso y egresos mensuales mayores a cero.'); if (num(o.egreso) > num(o.ingreso)) throw new Error('Los egresos no pueden superar el ingreso.');
    Object.assign(p, {nombres: o.nombres, apellidos: o.apellidos, tipoDoc: o.tipoDoc || 'V', cedula: ced, nacimiento: o.nacimiento, telefono: o.telefono, ciudad: o.ciudad, empresa: o.empresa || '', ingreso: num(o.ingreso), egreso: num(o.egreso)});
    if (S.modo !== 'cliente') { if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(o.email)) throw new Error('Revisa el correo.'); p.email = o.email.toLowerCase(); extra.clienteEmail = p.email; } }
  else if (id === 'ingreso') { if (o.tipoIngreso !== 'empleado' && !o.descIngreso) throw new Error('Describe la actividad que genera los ingresos.'); Object.assign(p, {tipoIngreso: o.tipoIngreso, descIngreso: o.descIngreso || '', laboral: o.tipoIngreso === 'empleado' ? 'dependiente' : 'independiente'}); }
  else if (id === 'rif') { const m = SIb(o.mismaDir); if (m === false && !o.dirActual) throw new Error('Indica la dirección actual.'); Object.assign(p, {rif: o.rif.toUpperCase(), mismaDir: m, dirActual: m === false ? o.dirActual : ''}); }
  else if (id === 'civil') { const co = SIb(o.civilCoincide); if (co === false && !o.soporteLegal) throw new Error('Elige el soporte legal.'); Object.assign(p, {estadoCivil: o.estadoCivil, civilCoincide: co, soporteLegal: co === false ? o.soporteLegal : '', conyuge: o.estadoCivil === 'casado' ? {nombre: o.conyNombre || '', cedula: o.conyCedula || ''} : {}}); }
  else if (id === 'dependientes') { const d = SIb(o.dependientes); if (d && !(num(o.nDep) > 0)) throw new Error('Indica cuántos dependientes.'); Object.assign(p, {dependientes: d, nDep: d ? num(o.nDep) : 0, comDep: d ? o.comDep || '' : ''}); }
  else if (id === 'referencia') p.ref = {nombre: o.nombre, telefono: o.telefono, relacion: o.relacion, tiempo: o.tiempo};
  else if (id === 'islr') p.declaraIslr = SIb(o.declaraIslr);
  else if (id === 'fiador') { if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(o.email)) throw new Error('Revisa el correo del fiador.'); return VT.actualizarExp(c.id, {fiador: limpio({nombre: o.nombre, cedula: o.cedula, telefono: o.telefono, email: o.email.toLowerCase(), empresa: o.empresa || '', ingreso: num(o.ingreso)})}, 'Solicitud: fiador'); }
  return VT.actualizarExp(c.id, Object.assign({comprador: limpio(p)}, extra), 'Solicitud: ' + id); }
async function crearAcceso(c) { const p = c.exp.comprador || {}; if (!p.email || !p.cedula) throw new Error('Faltan el correo y la cédula del cliente.');
  const a = await VT.accesoCliente(p.email, p.cedula); const d = {acceso: a}; if (a.uid) d.clienteUid = a.uid;
  await VT.actualizarExp(c.id, d, 'Acceso del cliente: ' + a.estado); }
/* verificación biométrica (Didit): paso del registro. El cliente la hace en su portal; si el concesionario monta la solicitud, le manda el link */
const linkBio = c => (VT.config.urlBase || location.origin) + '/cliente/?exp=' + encodeURIComponent(c.id);
const estadosBio = {PREPARANDO:'Preparando sesión',SIN_INICIAR:'Sin iniciar',EN_CURSO:'En curso',EN_REVISION:'En revisión',
  REVISION_MANUAL:'En revisión',RECHAZADA:'No verificada',INCOMPLETA:'Pendiente de revisión',REVISAR_DOCUMENTO:'Revisar documento',
  REINTENTAR:'Reintentar',VENCIDA:'Vencida',VERIFICADA:'Verificada'};
function cardBio(c) {
  const b = c.exp.didit || {}, ok = VT.bioOk(c), cliente = S.modo === 'cliente';
  const habilitada = !VT.dec(c,'cancel') && (!b.estado || ['PREPARANDO','SIN_INICIAR','EN_CURSO','REINTENTAR','VENCIDA'].includes(b.estado));
  const label = ok ? 'Verificada' : estadosBio[b.estado] || 'Pendiente';
  const txt = ok ? 'Identidad verificada por Didit.' : habilitada ? (cliente ?
    'Ten a mano tu documento y tu teléfono. Didit te pedirá una selfie y verificará tu número. Al terminar, regresa aquí.' :
    'Comparte el enlace al portal. Solo el titular de la solicitud puede abrir su verificación.')
    : b.estado === 'RECHAZADA' || b.estado === 'REVISAR_DOCUMENTO' ? 'Contacta al equipo de Llévatelo para revisar el documento y los siguientes pasos.'
    : 'La verificación está en revisión. El resultado se actualizará aquí.';
  let btn = '';
  if (habilitada && cliente) btn = '<button class="vtb sm" data-vtacc="B01B">'+ (b.estado === 'EN_CURSO' ? 'Continuar en Didit' : b.estado === 'VENCIDA' ? 'Iniciar otra verificación' : 'Verificar mi identidad')+'</button>';
  if (habilitada && S.modo === 'aliado') btn = '<button class="vtb o sm" data-vtbiolink>Copiar enlace del cliente</button>';
  if (cliente && b.estado && !ok) btn += '<button class="vtb o sm" data-vtactualizarbio>Actualizar estado</button>';
  return '<section class="vtscard'+(ok?' ok':'')+'"><header><span class="vtsn">'+(ok ? ico.ok : '·')+'</span><h3>Identidad · Didit</h3>'+
    chip(ok?'COMPLETADA':habilitada?'PENDIENTE':'EN_REVISION',label)+btn+'</header><p class="vtmut" role="status">'+esc(txt)+(b.en?' · '+esc(fh(b.en)):'')+'</p>'+
    (S.modo==='interno' && b.estado && S.actor.modulo!=='comercial' ? bioResumen(c) : '')+
    (S.modo==='interno' && b.revision && window.CentroDidit && (S.actor.modulo==='credito'||(S.actor.super&&S.actor.modulo!=='comercial')) ? window.CentroDidit.informe(c.id) : '')+'</section>';
}
function bioResumen(c) {
  const b=c.infoDidit;
  if (!b || b.revision!==c.exp.didit?.revision) return '';
  const aml = b.coincidencias==null ? 'Sin resultado' : b.coincidencias===0 ? 'Sin coincidencias' : b.coincidencias+' posible(s) coincidencia(s). Revisa el caso en Didit y documenta el resultado.';
  return '<dl class="vtdl"><div><dt>Sesión Didit</dt><dd>'+esc(b.numero || '—')+' · '+esc(b.resultado)+'</dd></div><div><dt>Documento y datos</dt><dd>'+
    (b.documento==null?'Pendiente':b.documento?'Coinciden':'Revisar')+'</dd></div><div><dt>Revisión AML</dt><dd>'+esc(aml)+'</dd></div></dl>';
}
function formBio(c) {
  return nota('Vas a continuar en Didit. Se comprobarán tu documento, rostro, teléfono y listas de riesgo. Llévatelo recibe el resultado de la verificación. Usa tu propio teléfono y permite el acceso a la cámara cuando te lo pidan.');
}
async function solicitarDidit(id,accion) {
  const u=fb.auth().currentUser;
  if (!u || S.modo!=='cliente') throw new Error('Ingresa al portal del cliente.');
  const r=await fetch('https://us-central1-llevatelo-aliados.cloudfunctions.net/diditSesion',{
    method:'POST',cache:'no-store',redirect:'error',headers:{Authorization:'Bearer '+await u.getIdToken(),'Content-Type':'application/json'},
    body:JSON.stringify({exp:id,accion})});
  const j=await r.json().catch(()=>({}));
  if (!r.ok) throw new Error(j.error || 'No pudimos consultar Didit. Intenta de nuevo en un minuto.');
  if (accion==='iniciar' && j.url && new URL(j.url).origin==='https://verify.didit.me') location.assign(j.url);
  else await recargarExp();
}
async function cargarConDidit(id) {
  const c=await VT.cargar(id);
  if (c.exp.didit && S.modo==='interno' && S.actor.modulo!=='comercial' && (esMio('CREDITO') || esMio('ADMIN'))) {
    try { c.infoDidit=(await VT.db.collection('vta_didit').doc(id).get()).data(); } catch {}
  }
  return c;
}
function textoBio(c) { const p = c.exp.comprador || {};
  return `Hola ${p.nombres || ''}, para seguir con tu solicitud de financiamiento con Llévatelo necesitamos verificar tu identidad: una selfie y la foto de tu cédula, desde tu teléfono. Entra aquí con tu correo y pulsa «Verificar mi identidad»: ${linkBio(c)}`; }
function textoAcceso(c) { const a = c.exp.acceso || {}, p = c.exp.comprador || {}, url = (VT.config.urlBase || location.origin) + '/cliente/';
  return `Hola ${p.nombres || ''}, ${(c.exp.org || {}).nombre || 'tu concesionario'} adelantó tu solicitud de crédito con Llévatelo. Entra en ${url} con tu correo ${p.email || ''}` + (a.estado === 'CREADO' ? ' y, como clave, tu número de cédula (solo los números). Al entrar te pedirá crear una clave nueva.' : ' y tu clave de Llévatelo.') + ' Allí ves todo lo cargado y sigues tu proceso.'; }

function expDatos(c) {
  const e = c.exp, p = e.comprador || {}, v = e.veh || {}, u = e.ubicacion || {}, vd = e.vendedor || {}, i = e.inicial || {}, t = e.tercero || {};
  const dl = arr => `<dl class="vtdl">${arr.filter(x => x[1] != null && x[1] !== '').map(([k, val]) => `<div><dt>${esc(k)}</dt><dd>${esc(val)}</dd></div>`).join('') || '<p class="vtmut">Sin datos.</p>'}</dl>`;
  const edit = S.modo !== 'cliente' && !VT.dec(c, 'cancel');
  const ECIV = {soltero: 'Soltero(a)', casado: 'Casado(a)', divorciado: 'Divorciado(a)', viudo: 'Viudo(a)'};
  return `${S.modo !== 'cliente' && e.asesor ? `<section class="vtsec"><h3>Asesor</h3>${dl([['Asesor', e.asesor.nombre], ['Correo', e.asesor.email]])}</section>` : ''}<section class="vtsec"><h3>Comprador ${edit ? '<button class="vtlink" data-vtedit="cli">Editar</button>' : ''}</h3>${dl(e.tipo === 'juridica' ? [['Razón social', p.razonSocial], ['RIF', p.rif], ['Correo', p.email], ['Teléfono', p.telefono], ['Representante', (p.rep || {}).nombre], ['Cédula del representante', (p.rep || {}).cedula], ['Firma con poder', p.conPoder ? 'Sí' : 'No']]
      : [['Nombres', p.nombres], ['Apellidos', p.apellidos], ['Cédula', p.cedula ? (p.tipoDoc || 'V') + '-' + String(p.cedula).replace(/^[VEP]-?/i, '') : ''], ['RIF', p.rif], ['Fecha de nacimiento', dmy(p.nacimiento)], ['Correo', p.email], ['Teléfono', p.telefono], ['Ciudad', p.ciudad], ['Empresa', p.empresa], ['Ingreso mensual', p.ingreso ? money(p.ingreso) : ''], ['Egresos mensuales', p.egreso ? money(p.egreso) : ''], ['Estado civil', ECIV[p.estadoCivil] || p.estadoCivil], ['Tipo de ingreso', lab(VT.TIPOS_INGRESO, p.tipoIngreso)], ['Declara ISLR', p.declaraIslr === false ? 'No' : p.declaraIslr ? 'Sí' : ''], ['Monto solicitado', e.montoSolicitado ? money(e.montoSolicitado) : '']])}</section>
    <section class="vtsec"><h3>Vehículo ${edit ? `<button class="vtlink" data-vtedit="veh">${e.vehId ? 'Cambiar' : 'Vincular del inventario'}</button>` : ''}</h3>${e.vehId ? dl([['Marca', v.marca], ['Modelo', v.modelo], ['Versión', v.version], ['Año', v.anio], ['Condición', v.condicion === 'NUEVO' ? '0 km' : 'Usado'], ['Color', v.color], ['Serial (VIN)', v.vin], ['Placa', v.placa], ['Precio', money(v.precio, v.moneda)]]) : (e.financiamiento || {}).precio ? dl([['Vehículo (de la calculadora)', (e.financiamiento.vehiculo || 'Por definir') + (e.financiamiento.condTxt ? ' · ' + e.financiamiento.condTxt : '')], ['Precio', money(e.financiamiento.precio)]]) : '<p class="vtmut">El vehículo se define en el financiamiento que se arma con la calculadora.</p>'}</section>
    ${VT.conVeh(c) ? `<section class="vtsec"><h3>Ubicación, contacto para el GPS y firma ${edit ? '<button class="vtlink" data-vtedit="ubi">Editar</button>' : ''}</h3>${dl([['Dirección (del concesionario)', (e.orgUbic || {}).direccion], ['Google Maps (del concesionario)', (e.orgUbic || {}).maps], ['Recibe al instalador del GPS', u.contacto], ['Teléfono de contacto', u.telefono], ['Notas', u.notas], ['Ciudad de firma', e.ciudadFirma]])}</section>
    <section class="vtsec"><h3>Quien sale en el título (propietario) ${edit ? '<button class="vtlink" data-vtedit="vend">Editar</button>' : ''}</h3>${dl([['Tipo', vd.tipo === 'juridica' ? 'Persona jurídica' : vd.tipo === 'natural' ? 'Persona natural' : ''], ['Nombre o razón social', vd.nombre], ['Cédula o RIF', vd.doc], ['Correo', vd.email], ['Teléfono', vd.telefono], ['Estado civil', ECIV[vd.estadoCivil]], ['Firma con poder', vd.conPoder ? 'Sí' : '']])}</section>` : ''}
    ${esAse() || S.modo === 'cliente' ? '' : `<section class="vtsec"><h3>Cuenta donde Llévatelo paga el saldo del vehículo ${edit ? '<button class="vtlink" data-vtedit="ini">' + (e.metodoPago ? 'Cambiar' : 'Elegir') + '</button>' : ''}</h3>${e.metodoPago ? dl([['Tipo', e.metodoPago.tipo], ['Banco o red', e.metodoPago.banco], ['Titular', e.metodoPago.titular], ['Cédula o RIF', e.metodoPago.doc], ['Cuenta, correo o wallet', e.metodoPago.cuenta]]) : '<p class="vtmut">Todavía no se ha elegido.</p>'}<p class="vtmut">La inicial la recibe el concesionario directamente del cliente.</p></section>`}
    ${S.modo !== 'cliente' && VT.dec(c, 'credito') ? `<section class="vtsec"><h3>Decisión de crédito</h3>${(() => { const k = VT.dec(c, 'credito'); return dl([['Resultado', CRED_TXT[k.estado]], ['Monto aprobado', money(k.monto)], ['Plazo', VT.plazoTxt(k.plazo)], ['Condiciones', k.condiciones], ['Motivo', k.motivo], ['Registró', S.modo === 'interno' ? k.por : ''], ['Fecha', fh(k.en)]]); })()}</section>` : ''}`;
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
  B02: {btn: 'Registrar veredicto', t: 'Análisis de cumplimiento (compliance)', form: c => nota('Revisa al cliente en Agile Check y en las listas que correspondan, su identidad (verificación biométrica) y el origen de fondos. Si no es apto, la solicitud no pasa al análisis de crédito.') + bioResumen(c) + grid(fld('estado', 'Veredicto', {t: 'sel', req: true, op: [['', 'Elegir…'], ['COMPLETADO', 'Apto'], ['FALLIDO', 'No apto']]}), fld('ref', 'Referencia de la consulta (Agile Check u otra)')) + fld('nota', 'Observación', {t: 'area'}),
    run: (c, o) => { if (c.exp.didit?.estado==='REVISION_MANUAL' && !(o.ref && o.nota)) throw new Error('Documenta la revisión en Didit con una referencia y una observación.');
      if (o.estado === 'FALLIDO' && !o.nota) throw new Error('Indica por qué no es apto.'); return VT.decidir(c.id, 'kyc', {revision:c.exp.didit?.revision || '', estado: o.estado, ref: o.ref, nota: o.nota, por: S.actor.email}, 'COMPLIANCE_' + (o.estado === 'COMPLETADO' ? 'APTO' : 'NO_APTO'), o.nota); }},
  B01B: {btn: 'Verificar mi identidad', t: 'Verificar mi identidad', form: c => formBio(c), run: c => solicitarDidit(c.id,'iniciar'), ok: 'Continuar en Didit'},
  B04: {btn: 'Firmar', t: 'Declaraciones juradas', form: c => formDecl(c), run: (c, o) => firmarDecl(c, o), ok: 'Firmar'},
  B05: {btn: 'Elegir cuenta', t: 'Cuenta donde Llévatelo te pagará el saldo del vehículo', form: c => formCuenta(c), run: (c, o) => guardarCuenta(c, o)},
  R01: {btn: 'Registrar', t: 'Revisión mecánica del vehículo', form: c => formRev(c, 'REV_MEC', 'revmec', 'Informe de la revisión mecánica'), run: (c, o, f) => guardarRev(c, o, f, 'REV_MEC', 'revmec', 'REVISION_MECANICA'), ok: 'Guardar'},
  R02: {btn: 'Registrar', t: 'Revisión del INTT', form: c => formRev(c, 'INTT', 'revintt', 'Constancia de la revisión del INTT'), run: (c, o, f) => guardarRev(c, o, f, 'INTT', 'revintt', 'REVISION_INTT'), ok: 'Guardar'},
  C04: {btn: 'Vincular vehículo', t: 'Vincular el vehículo', form: c => formVinc(c), run: (c, o) => vincularVeh(c, o), ok: 'Vincular'},
  B06U: {btn: 'Completar', form: c => formUbic(c), run: (c, o) => guardarUbic(c, o)},
  B06V: {btn: 'Completar', form: c => formVend(c), run: (c, o) => guardarVend(c, o)},
  B07: {btn: 'Enviar', t: 'Enviar la solicitud a Crédito y Cobranza', ok: 'Enviar a evaluación', form: c => nota('Crédito y Cobranza recibirá el aviso para evaluar la solicitud con los recaudos cargados.') + fld('nota', 'Comentario para Crédito (opcional)', {t: 'area'}),
    run: (c, o) => VT.decidir(c.id, 'envio', {revision:c.exp.didit?.revision || '', estado: 'ENVIADA', nota: o.nota}, 'SOLICITUD_ENVIADA_A_CREDITO', o.nota)},
  B08: {btn: 'Decidir', t: 'Análisis de crédito', form: c => formCredito(c), run: (c, o) => guardarCredito(c, o)},
  B03: {btn: 'Cargar', form: (c, t) => formSubir(t.doc), run: (c, o, f, t) => VT.subirDoc(c.id, t.doc, f.arch, {nota: o.nota})},
  R: {btn: 'Revisar', roles: t => [VT.DOC[t.doc].rev], form: (c, t) => formRevisar(c, t.doc), run: (c, o, f, t) => VT.revisarDoc(c.id, t.doc, o.res === 'ok', o.obs)},
  C05: {btn: 'Cargar cotizaciones', t: 'Cotizaciones de seguros', form: c => formTabla(c), run: (c, o, f) => publicarTabla(c, o, f), ok: 'Publicar tabla oficial'},
  C06: {btn: 'Aprobación final', t: 'Aprobación final', form: c => formAceptar(c), run: (c, o) => aceptarTabla(c, o), ok: 'Enviar aprobación'},
  C06C: {btn: 'Aprobación final', t: 'Aprobación final de tu crédito', form: c => formAprobCli(c), run: (c, o) => aprobarCli(c, o), ok: 'Enviar'},
  D01: {btn: 'Registrar', t: 'Pago de la inicial', form: c => formInicialPago(c), run: (c, o, f) => pagoInicial(c, o, f), ok: 'Confirmar'},
  D01V: {btn: 'Confirmar', t: 'Confirmar la inicial', form: c => formConfInicial(c), run: (c, o, f) => confInicial(c, o, f)},
  D02: {btn: 'Completar', t: 'Documentación de la venta', form: c => formVenta(c), run: (c, o) => guardarVenta(c, o)},
  E02: {btn: 'Registrar', t: 'Pago de los seguros y pólizas', form: c => nota('Paga los seguros para que la aseguradora emita las pólizas y haga el videoperitaje. Las pólizas quedan disponibles para que el concesionario las descargue, las imprima y se las entregue al cliente.') + (VT.tablaVigente(c) ? tablaHtml(VT.tablaVigente(c)) : '')
      + pagoForm('SEGURO') + fld('comp', 'Comprobante del pago (opcional)', {t: 'file'}) + grid(fld('nveh', 'N.º póliza del vehículo', {req: true}), fld('nvida', 'N.º póliza de vida', {req: true}), fld('desde', 'Vigente desde', {t: 'date', req: true, v: hoyVE()}), fld('hasta', 'Vigente hasta', {t: 'date', req: true})) + fileReq('pveh', 'Póliza del vehículo') + fileReq('pvida', 'Póliza de vida'),
    run: async (c, o, f) => { if (!VT.pagosDe(c, 'SEGURO').some(p => p.estado === 'VALIDADO')) await registrarPago(c.id, 'SEGURO', o, f, 'COMP_SEG', 'VALIDADO');
      await VT.subirDoc(c.id, 'POL_VEH', f.pveh, {numero: o.nveh}); await VT.subirDoc(c.id, 'POL_VIDA', f.pvida, {numero: o.nvida});
      return VT.decidir(c.id, 'polizas', {estado: 'LISTO', nveh: o.nveh, nvida: o.nvida, desde: o.desde, hasta: o.hasta}, 'POLIZAS_CARGADAS', 'Vehículo ' + o.nveh + ' · Vida ' + o.nvida); }},
  E06: {btn: 'Confirmar', roles: () => ['OPERACIONES', 'COMERCIAL'], t: 'Instalación del GPS', form: c => { const u = c.exp.ubicacion || {}, g = c.exp.orgUbic || {}; return `<dl class="vtdl"><div><dt>Concesionario</dt><dd>${esc((c.exp.org || {}).nombre || '')}</dd></div><div><dt>Dirección</dt><dd>${esc(g.direccion || '')}</dd></div><div><dt>Google Maps</dt><dd>${/^https?:\/\//i.test(g.maps || '') ? `<a class="vtlink" href="${esc(g.maps)}" target="_blank" rel="noopener">Abrir mapa</a>` : esc(g.maps || '—')}</dd></div><div><dt>Recibe al instalador</dt><dd>${esc([u.contacto, u.telefono].filter(Boolean).join(' · '))}</dd></div></dl>` + grid(fld('res', 'Resultado', {t: 'sel', op: [['ok', 'Quedó instalado'], ['inc', 'Hubo un problema']]}), fld('fecha', 'Fecha de instalación', {t: 'date', v: hoyVE()})) + fld('nota', 'Observación (obligatoria si hubo un problema)', {t: 'area'}); },
    run: (c, o) => { if (o.res === 'inc' && !o.nota) throw new Error('Describe el problema.'); return VT.decidir(c.id, 'gps', o.res === 'ok' ? {instalado: true, fecha: o.fecha, nota: o.nota, incidencia: ''} : {instalado: false, incidencia: o.nota}, o.res === 'ok' ? 'GPS_INSTALADO' : 'GPS_INCIDENCIA', o.nota); }},
  E07G: {btn: 'Registrar', t: 'Tu Gruero', form: () => nota('Contrata Tu Gruero y carga la tarjeta para que el concesionario vea el código.') + grid(fld('numero', 'Código o N.º de afiliación', {req: true}), fld('desde', 'Activo desde', {t: 'date', req: true, v: hoyVE()})) + fileReq('arch', 'Tarjeta de Tu Gruero'),
    run: async (c, o, f) => { await VT.subirDoc(c.id, 'TARJETA_GRUERO', f.arch, {numero: o.numero}); return VT.decidir(c.id, 'servicios', {tugruero: {estado: 'ACTIVO', numero: o.numero, desde: o.desde}}, 'TU_GRUERO_ACTIVO', o.numero); }},
  F03: {btn: 'Registrar pago', t: 'Pago del vehículo al concesionario', form: c => { const m = c.exp.metodoPago || {}, v = c.exp.veh || {};
      return `<dl class="vtdl"><div><dt>Concesionario</dt><dd>${esc((c.exp.org || {}).nombre || '')}</dd></div><div><dt>Recibe por el vehículo</dt><dd>${money(v.recibe != null ? v.recibe : v.precio)}</dd></div><div><dt>Cuenta</dt><dd>${esc([m.tipo, m.banco].filter(Boolean).join(' · '))}</dd></div><div><dt>Titular</dt><dd>${esc([m.titular, m.doc].filter(Boolean).join(' · '))}</dd></div><div><dt>Cuenta, correo o wallet</dt><dd>${esc(m.cuenta || '')}</dd></div></dl>`
        + pagoForm('LIQUIDACION', {monto: v.recibe != null ? v.recibe : v.precio, medio: [m.tipo, m.cuenta].filter(Boolean).join(' · ')}) + fileReq('comp', 'Comprobante del pago'); },
    run: (c, o, f) => registrarPago(c.id, 'LIQUIDACION', o, f, 'COMP_LIQ', 'VALIDADO')},
  F04: {btn: 'Confirmar', t: 'Recepción del pago del vehículo', form: c => { const p = VT.pagosDe(c, 'LIQUIDACION').find(x => x.estado === 'VALIDADO') || {}; return `<dl class="vtdl"><div><dt>Monto</dt><dd>${money(p.monto)}</dd></div><div><dt>Fecha</dt><dd>${esc(dmy(p.fecha))}</dd></div><div><dt>Referencia</dt><dd>${esc(p.ref || '')}</dd></div></dl>` + grid(fld('res', '¿Lo recibiste?', {t: 'sel', op: [['RECIBIDO', 'Sí, lo recibí completo'], ['DISCREPANCIA', 'Hay una diferencia']]})) + fld('nota', 'Detalle de la diferencia', {t: 'area'}); },
    run: (c, o) => { if (o.res === 'DISCREPANCIA' && !o.nota) throw new Error('Describe la diferencia.'); return VT.decidir(c.id, 'liqacuse', {estado: o.res, nota: o.nota}, 'LIQUIDACION_' + o.res, o.nota); }},
  G02: {btn: 'Cargar contrato', t: 'Contrato', form: () => nota('Toda la documentación del cliente y del vehículo está en la pestaña Documentos.') + fileReq('arch', 'Contrato y anexos', {multi: true}) + fld('nota', 'Observación', {t: 'area'}),
    run: async (c, o, f) => { await VT.subirDoc(c.id, 'CONTRATO', f.arch); return VT.decidir(c.id, 'legal', {contrato: {estado: 'LISTO', en: nowIso(), nota: o.nota || ''}}, 'CONTRATO_CARGADO', o.nota); }},
  G06: {btn: 'Programar', t: 'Notaría, fecha, hora y firmante', form: c => { const ci = (VT.dec(c, 'legal') || {}).cita || {}, fs = VT.config.firmantes || [];
      return nota('Al guardar, el concesionario recibe la fecha y la hora para avisar al comprador y al vendedor, y al firmante de Llévatelo le llega un correo.')
        + grid(fld('fecha', 'Fecha', {t: 'date', req: true, v: ci.fecha}), fld('hora', 'Hora', {t: 'time', req: true, v: ci.hora}), fld('ciudad', 'Ciudad', {req: true, v: ci.ciudad || c.exp.ciudadFirma}), fld('lugar', 'Notaría', {req: true, v: ci.lugar}),
          fs.length ? fld('firmante', 'Firmante por Grupo Llévatelo', {t: 'sel', req: true, v: ci.firmante ? String(fs.findIndex(x => x.email === ci.firmante.email)) : '', op: [['', 'Elegir…']].concat(fs.map((x, i) => [String(i), x.nombre + (x.cedula ? ' · ' + x.cedula : '')]))}) : '')
        + (fs.length ? '' : nota('Legal todavía no registró la lista de firmantes (menú «Firmantes»).', 'warn')) + fld('instrucciones', 'Instrucciones para las partes', {t: 'area', v: ci.instrucciones}); },
    run: (c, o) => { const fs = VT.config.firmantes || [], fi = fs[+o.firmante]; if (o.firmante === '' || o.firmante == null || !fi) throw new Error('Elige el firmante de Llévatelo.'); const prev = (VT.dec(c, 'legal') || {}).cita || {};
      return VT.decidir(c.id, 'legal', {cita: {fecha: o.fecha, hora: o.hora, ciudad: o.ciudad, lugar: o.lugar, instrucciones: o.instrucciones, firmante: {nombre: fi.nombre, cedula: fi.cedula || '', email: fi.email || ''}, v: (prev.v || 0) + 1}}, 'FIRMA_PROGRAMADA', dmy(o.fecha) + ' ' + o.hora + ' · ' + o.lugar + ' · firma ' + fi.nombre); }},
  H01: {btn: 'Confirmar', roles: () => ['OPERACIONES', 'COMERCIAL'], t: 'Kit de entrega', form: () => grid(fld('res', 'Estado', {t: 'sel', op: [['ENTREGADO', 'Kit entregado'], ['FALTANTE', 'Falta material']]})) + fld('nota', 'Detalle', {t: 'area'}),
    run: (c, o) => VT.decidir(c.id, 'kit', {estado: o.res, nota: o.nota}, 'KIT_' + o.res, o.nota)},
  G07: {btn: 'Registrar', t: 'Firma y entrega', form: () => nota('Carga el documento notariado y firmado: el concesionario lo descarga para enviárselo al dueño. Con tu confirmación y la de Operaciones, el crédito pasa a la cartera activa.') + grid(fld('res', 'Resultado', {t: 'sel', op: [['CONFIRMADA', 'Se firmó: venta concretada'], ['FALLIDA', 'No se firmó']]})) + fld('arch', 'Documento notariado y firmado (escaneado)', {t: 'file', multi: true, h: 'Obligatorio si se firmó'}) + fld('nota', 'Observación', {t: 'area'}),
    run: async (c, o, f) => { if (o.res === 'CONFIRMADA') { if (!f.arch || !f.arch.length) throw new Error('Carga el documento notariado.'); await VT.subirDoc(c.id, 'CONTRATO_FIRMADO', f.arch); } else if (!o.nota) throw new Error('Indica qué pasó.');
      return VT.decidir(c.id, 'legal', {firma: {estado: o.res, nota: o.nota, en: nowIso()}}, o.res === 'CONFIRMADA' ? 'VENTA_CONCRETADA' : 'FIRMA_FALLIDA', o.nota); }},
  H03: {btn: 'Reconfirmar entrega', roles: () => ['OPERACIONES', 'COMERCIAL'], t: 'Entrega del vehículo', form: c => grid(fld('fecha', 'Fecha de entrega', {t: 'date', req: true, v: hoyVE()}), fld('recibe', 'Recibió', {req: true, v: nombreCli(c.exp)})) + fld('nota', 'Observación', {t: 'area'}) + nota('Cobranza cobra a partir del mes siguiente a la fecha de entrega.'),
    run: async (c, o) => { const r = await VT.decidir(c.id, 'entrega', {fecha: o.fecha, recibe: o.recibe, nota: o.nota}, 'ENTREGA_RECONFIRMADA', dmy(o.fecha) + ' · ' + o.recibe);
      if (c.exp.vehId) await VT.db.collection('vta_veh').doc(c.exp.vehId).set({estado: 'VENDIDO', actualizado: nowIso()}, {merge: true}).catch(() => {}); return r; }},
  H04: {btn: 'Subir', t: 'Fotos y videos de la entrega', form: () => nota('Opcional: fotos y videos del momento de la entrega, por ejemplo una foto con el cliente. Quedan en el expediente y Mercadeo puede usarlos en sus redes.') + fld('arch', 'Fotos o videos', {t: 'file', req: true, multi: true, video: true, h: 'Fotos o videos (MP4 o MOV), máximo ' + VT.MAX_MB_VIDEO + ' MB cada uno'}), run: (c, o, f) => VT.subirDoc(c.id, 'FOTO_ENTREGA', f.arch)}
};
U.ACC = ACC;

/* formularios de datos del expediente */
function formCliente(c) { const e = c ? c.exp : {}, p = e.comprador || {}, tipo = e.tipo || 'natural';
  return `<div class="vtseg vttipo" role="radiogroup" aria-label="Tipo de comprador"><label><input type="radio" name="tipo" value="natural"${tipo === 'natural' ? ' checked' : ''}> Persona natural</label><label><input type="radio" name="tipo" value="juridica"${tipo === 'juridica' ? ' checked' : ''}> Persona jurídica</label></div>
  <div data-tipo="natural"${tipo === 'natural' ? '' : ' hidden'}>${grid(fld('nombres', 'Nombres', {v: p.nombres}), fld('apellidos', 'Apellidos', {v: p.apellidos}), fld('cedula', 'Cédula (solo números)', {v: String(p.cedula || '').replace(/^[VEP]-?/i, ''), ph: '12345678', h: c ? '' : 'Será la clave inicial del cliente'}), fld('nacimiento', 'Fecha de nacimiento', {t: 'date', v: p.nacimiento}),
    fld('ciudad', 'Ciudad', {v: p.ciudad}), fld('empresa', 'Empresa donde trabaja', {v: p.empresa}), fld('ingreso', 'Ingreso mensual (USD)', {t: 'number', step: '0.01', min: 0, v: p.ingreso}), fld('egreso', 'Egresos mensuales (USD)', {t: 'number', step: '0.01', min: 0, v: p.egreso}))}</div>
  <div data-tipo="juridica"${tipo === 'juridica' ? '' : ' hidden'}>${grid(fld('razonSocial', 'Razón social', {v: p.razonSocial}), fld('rifj', 'RIF de la empresa', {v: p.rif}), fld('repNombre', 'Representante que firmará', {v: (p.rep || {}).nombre}), fld('repCedula', 'Cédula del representante', {v: (p.rep || {}).cedula}), fld('conPoder', 'Firma con poder de representación', {t: 'sel', v: p.conPoder ? 'si' : 'no', op: [['no', 'No'], ['si', 'Sí']]}))}</div>
  ${grid(fld('email', 'Correo del cliente', {t: 'email', req: true, v: p.email, h: 'Con este correo el cliente entra a firmar y aceptar su tabla'}), fld('telefono', 'Teléfono', {t: 'tel', req: true, v: p.telefono}), fld('montoSolicitado', 'Monto a financiar estimado (USD)', {t: 'number', step: '0.01', v: e.montoSolicitado}))}`; }
const SI = v => v === 'si' ? true : v === 'no' ? false : null;
async function guardarCliente(c, o) { const tipo = o.tipo || 'natural';
  const comp = tipo === 'juridica' ? {razonSocial: o.razonSocial, rif: o.rifj, email: o.email.toLowerCase(), telefono: o.telefono, rep: {nombre: o.repNombre, cedula: o.repCedula}, conPoder: o.conPoder === 'si'}
    : {nombres: o.nombres, apellidos: o.apellidos, tipoDoc: (c && (c.exp.comprador || {}).tipoDoc) || 'V', cedula: String(o.cedula || '').replace(/^[VEP]-?/i, '').replace(/[^\dA-Za-z]/g, ''), nacimiento: o.nacimiento, email: o.email.toLowerCase(), telefono: o.telefono, ciudad: o.ciudad || '', empresa: o.empresa || '', ingreso: num(o.ingreso), egreso: num(o.egreso)};
  if (tipo === 'natural' && !(o.nombres && o.apellidos && o.cedula)) throw new Error('Nombres, apellidos y cédula son obligatorios.');
  if (tipo === 'natural' && !c) { const ed = VT.edad(o.nacimiento); if (ed == null || ed < 18) throw new Error('Indica la fecha de nacimiento: el solicitante debe ser mayor de 18 años.');
    if (!(num(o.ingreso) > 0) || !(num(o.egreso) > 0)) throw new Error('Indica ingreso y egresos mensuales.'); if (num(o.egreso) > num(o.ingreso)) throw new Error('Los egresos no pueden superar el ingreso.'); }
  if (tipo === 'juridica' && !(o.razonSocial && o.rifj)) throw new Error('Razón social y RIF son obligatorios.');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(o.email)) throw new Error('Revisa el correo del cliente.');
  for (const k of Object.keys(comp)) if (comp[k] === undefined || comp[k] === null) delete comp[k];
  const datos = {tipo, comprador: comp, clienteEmail: comp.email, montoSolicitado: num(o.montoSolicitado)};
  if (!c) return datos;
  await VT.actualizarExp(c.id, datos, 'Datos del comprador'); }
/* cuenta aprobada donde Llévatelo le paga al concesionario el saldo del vehículo */
function formCuenta(c) { const ms = S.metodos || [], cur = c.exp.metodoPago || {};
  return nota('Llévatelo te paga en esta cuenta el saldo del vehículo, es decir, lo que no cubre la inicial. La inicial la recibes tú directamente del cliente.')
    + (ms.length ? fld('metodo', 'Cuenta aprobada', {t: 'sel', req: true, v: cur.id || '', op: [['', 'Elegir…']].concat(ms.map(m => [m.id, [m.tipo, m.banco, m.cuenta].filter(Boolean).join(' · ')]))})
      : nota('Tu concesionario todavía no tiene cuentas aprobadas. Regístralas en «Mi concesionario» y Cumplimiento las aprueba.', 'warn')) + '<p class="vtmut">Solo aparecen las cuentas que registró la cuenta titular y aprobó Cumplimiento.</p>'; }
async function guardarCuenta(c, o) { const m = (S.metodos || []).find(x => x.id === o.metodo); if (!m) throw new Error('Elige la cuenta.');
  await VT.actualizarExp(c.id, {receptorInicial: 'ALIADO', metodoPago: {id: m.id, tipo: m.tipo || '', banco: m.banco || '', titular: m.titular || '', doc: m.doc || '', cuenta: m.cuenta || ''}}, 'Cuenta donde Llévatelo paga el saldo del vehículo'); }
function formVehiculo(c) { const disp = S.veh.filter(v => (!v.expId || (c && v.expId === c.id)) && ['PUBLICADO', 'APROBADO', 'EN_REVISION', 'RESERVADO'].includes(v.estado) && (S.modo !== 'interno' || !c || v.orgId === c.exp.orgId));
  if (!disp.length) return nota('No hay vehículos disponibles en tu flota. Carga uno en «Mi flota» y vuelve aquí.', 'warn');
  return fld('veh', 'Vehículo del inventario', {t: 'sel', req: true, v: c && c.exp.vehId, op: [['', 'Elegir…']].concat(disp.map(v => [v.id, [v.marca, v.modelo, v.anio, v.condicion === 'NUEVO' ? '0 km' : 'usado', v.placa || v.vin || ''].filter(Boolean).join(' · ') + ' · ' + money(v.precio, v.moneda)]))}); }
/* revisión mecánica e INTT (solo usados): resultado e informe; sin las dos aprobadas no se pasa al trámite para firma */
function formRev(c, tipo, n, lbl) { const v = c.exp.veh || {}, d = VT.dec(c, n) || {};
  return nota(`Vehículo: <b>${esc([v.marca, v.modelo, v.anio].filter(Boolean).join(' ') || 'por vincular')}</b>${v.placa ? ' · placa ' + esc(v.placa) : ''}${v.vin ? ' · serial ' + esc(v.vin) : ''}. Solo aplica a vehículos usados; sin esta revisión aprobada la venta no pasa al trámite para firma.`)
    + (d.estado === 'OBSERVADA' ? nota('Última revisión con observaciones: ' + esc(d.obs || ''), 'warn') : '')
    + grid(fld('res', 'Resultado', {t: 'sel', req: true, op: [['', 'Elegir…'], ['APROBADA', 'Aprobada'], ['OBSERVADA', 'Con observaciones (no aprobada)']]}), fld('fecha', 'Fecha de la revisión', {t: 'date', req: true, v: hoyVE()}))
    + fld('obs', 'Observaciones', {t: 'area'}) + fileReq('arch', lbl); }
async function guardarRev(c, o, f, tipo, n, ev) { if (o.res === 'OBSERVADA' && !o.obs) throw new Error('Indica las observaciones.');
  await VT.subirDoc(c.id, tipo, f.arch, {nota: o.obs || ''});
  await VT.decidir(c.id, n, {estado: o.res, fecha: o.fecha, obs: o.obs || '', por: S.actor.email}, ev + '_' + o.res, (o.obs ? o.obs + ' · ' : '') + 'Fecha ' + dmy(o.fecha));
  return VT.sincronizar(c.id); }
/* con el crédito aprobado: elegir el vehículo del inventario o cargarlo (al guardarlo vuelve a la solicitud) */

/* En UAT el inventario solo se consulta. La selección no reserva ni publica vehículos. */
const flotaPrueba = c => S.veh.filter(v=>v.orgId===c.exp.orgId&&!v.expId&&['PUBLICADO','APROBADO','EN_REVISION'].includes(v.estado));
const nombreFlota = v => [v.marca,v.modelo,v.version,v.anio].filter(Boolean).join(' ');
function fichaVinc(v) { if(!v)return ''; return '<dl class="vtdl">'+[['Vehículo',nombreFlota(v)],['Condición',v.condicion==='NUEVO'?'0 km':'Usado'],['Kilometraje',v.condicion==='NUEVO'?'0 km':v.km!=null?String(v.km)+' km':''],['Precio',money(v.precio,v.moneda)],['Transmisión',v.transmision],['Combustible',v.combustible],['Motor',v.motor],['Carrocería',v.carroceria],['Color',v.color],['Blindado',v.blindado],['Interior',v.interior||v.colorInt],['Ubicación',v.ubicacion?.ciudad||v.ciudad]].filter(x=>x[1]!=null&&x[1]!=='').map(([k,x])=>'<div><dt>'+esc(k)+'</dt><dd>'+esc(x)+'</dd></div>').join('')+'</dl>'; }
function vincPruebaModal(c,modo='elegir') {
  const disp=flotaPrueba(c), avis=nota('Modo prueba. No reserva, publica ni modifica el inventario real.');
  const volver='<p><button type="button" class="vtlink" data-vtuatmodo="elegir">‹ Volver a opciones</button></p>';
  const recaudos=nota('Después de cotizar los seguros y aprobar la tabla oficial, el concesionario deberá completar los recaudos de venta: proforma y título (usado) o nota de entrega y certificado de origen (0 km), datos del titular cuando apliquen, ubicación para el GPS, contacto y una cuenta aprobada del concesionario.');
  const guardar=async (o)=>{const p=await apiPrueba({...c.exp,id:c.id},'vincularPruebaCredito',o);if(!p?.vehiculo)throw Error('No se pudo vincular el vehículo de prueba.');S.uat[c.id]=p;pintar();};
  if(modo==='elegir'){modal('Vincular vehículo de prueba',avis+sec('¿De dónde viene el vehículo?', '<div class="vtg"><button type="button" class="vtb o" data-vtuatmodo="inventario">Elegir del inventario ('+disp.length+')</button><button type="button" class="vtb" data-vtuatmodo="nuevo">Cargar un vehículo nuevo</button></div><p class="vtmut">Si ya está registrado, reutilizamos su ficha. Si no, puedes registrar sus datos en la simulación.</p>')+recaudos);return;}
  if(modo==='inventario'){if(!disp.length){modal('Elegir del inventario',avis+volver+nota('No hay vehículos disponibles en el inventario de este concesionario. Puedes cargar uno desde cero en la prueba.','warn')+'<button type="button" class="vtb" data-vtuatmodo="nuevo">Cargar vehículo</button>');return;}
    modal('Elegir del inventario',avis+volver+fld('vehId','Vehículo',{t:'sel',req:true,op:[['','Selecciona un vehículo'],...disp.map(v=>[v.id,nombreFlota(v)+' · '+money(v.precio,v.moneda)])]})+'<div id="vtuatficha"></div>'+recaudos, o=>guardar({origen:'inventario',vehId:o.vehId}),{ok:'Vincular en la prueba'});return;}
  if(modo!=='nuevo')return;
  modal('Cargar un vehículo de prueba',avis+volver+sec('Identificación y precio',grid(fld('marca','Marca',{req:true,max:60}),fld('modelo','Modelo',{req:true,max:80}),fld('version','Versión',{req:true}),fld('anio','Año',{t:'number',req:true,min:1980,max:new Date().getFullYear()+1}),fld('condicion','Condición',{t:'sel',req:true,op:[['','Selecciona'],['NUEVO','Nuevo (0 km)'],['USADO','Usado']]}),fld('precio','Precio de venta (USD)',{t:'number',step:'0.01',req:true,min:1}),fld('km','Kilometraje',{t:'number',min:0,h:'Obligatorio si es usado'}),fld('placa','Placa',{h:'Obligatoria si es usado'}),fld('vin','Serial de carrocería (VIN)'),fld('color','Color',{req:true})))+sec('Especificaciones y ubicación',grid(fld('combustible','Combustible',{t:'sel',req:true,op:[['','Selecciona'],'Gasolina','Diésel','Híbrido','Eléctrico','Gas (GNV)']}),fld('transmision','Transmisión',{t:'sel',req:true,op:[['','Selecciona'],'Automática','Manual','CVT']}),fld('motor','Motor',{req:true}),fld('carroceria','Carrocería'),fld('blindado','Blindado',{t:'sel',op:[['','No especificado'],'No','Sí']}),fld('interior','Interior'),fld('ciudad','Ciudad')))+recaudos,o=>{if(o.condicion==='USADO'&&(!o.placa||o.km===''))throw Error('Completa placa y kilometraje para un usado.');return guardar({...o,origen:'nuevo'});},{ok:'Vincular en la prueba'});
}
function formVinc(c) { const f = c.exp.financiamiento || {}, k = VT.dec(c, 'credito') || {};
  return nota('Selecciona el vehículo del inventario para reutilizar sus datos. Administración recibirá la tarea de cotizar los seguros. Los recaudos específicos de la venta se completarán después de la tabla oficial y la inicial.' + (f.precio ? ` En la solicitud se pidió: <b>${esc(f.vehiculo || 'vehículo por definir')}</b> por <b>${money(f.precio)}</b>.` : '') + (k.monto ? ` Crédito aprobó <b>${money(k.monto)}</b>.` : ''))
    + formVehiculo(c) + `<p class="vtmut" style="margin-top:12px">¿No está en tu inventario? <button type="button" class="vtlink" data-vtcargaveh>Cargar el vehículo</button> y al guardarlo vuelves aquí para vincularlo.</p>`; }
async function vincularVeh(c, o) { const v = S.veh.find(x => x.id === o.veh); if (!v) throw new Error('Elige un vehículo.');
  const prev = c.exp.vehId; const snap = {marca: v.marca, modelo: v.modelo, version: v.version || '', anio: v.anio, condicion: v.condicion, color: v.color || '', vin: v.vin || '', placa: v.placa || '', precio: v.precio, recibe: v.recibe != null ? v.recibe : null, moneda: v.moneda || 'USD', km: v.km ?? null, combustible: v.combustible || '', transmision: v.transmision || '', motor: v.motor || '', carroceria: v.carroceria || '', blindado: v.blindado ?? '', interior: v.interior || v.colorInt || ''};
  const datos = {vehId: v.id, veh: snap}; if (!c.exp.vendedor || !c.exp.vendedor.nombre) datos.vendedor = v.vendedor || {}; if (!c.exp.ubicacion || !c.exp.ubicacion.direccion) datos.ubicacion = v.ubicacion || {};
  if (prev && prev !== v.id) { await VT.db.collection('vta_veh').doc(prev).set({expId: null, estado: 'APROBADO', actualizado: nowIso()}, {merge: true}).catch(() => {});
    /* un cambio de vehículo anula lo que dependía del anterior */
    for (const n of ['valaseg', 'segsol', 'gpsorden', 'finval']) if (VT.dec(c, n)) await VT.decidir(c.id, n, {estado: 'ANULADO'}, 'ANULADO_POR_CAMBIO_DE_VEHICULO', n);
    for (const k of Object.keys(c.cotiz || {})) await VT.expRef(c.id).collection('cotiz').doc(k).set({estado: 'ANULADA'}, {merge: true}); }
  await VT.db.collection('vta_veh').doc(v.id).set({expId: c.id, estado: 'RESERVADO', actualizado: nowIso()}, {merge: true});
  await VT.actualizarExp(c.id, datos, 'Vehículo vinculado: ' + [snap.marca, snap.modelo, snap.anio].join(' ')); }
function formUbic(c) { const u = (c && c.exp.ubicacion) || {}; return nota('La ubicación del vehículo (dirección y Google Maps) es la del concesionario, registrada en «Mi concesionario».') + grid(fld('contacto', 'Persona que recibe al instalador del GPS', {req: true, v: u.contacto}), fld('telefono', 'Teléfono de esa persona', {t: 'tel', req: true, v: u.telefono}), fld('ciudadFirma', 'Ciudad de firma', {req: true, v: c && c.exp.ciudadFirma})) + fld('notas', 'Notas para el instalador', {t: 'area', v: u.notas}); }
async function guardarUbic(c, o) { const u = Object.assign({}, c.exp.ubicacion || {}, {contacto: o.contacto, telefono: o.telefono, notas: o.notas}); await VT.actualizarExp(c.id, {ubicacion: u, ciudadFirma: o.ciudadFirma}, 'Contacto para el GPS y ciudad de firma'); }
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
  return `<p class="vtmut">Revisa cada recaudo en la pestaña Documentos antes de decidir. Si apruebas, indica el monto y el plazo: el concesionario los verá explícitos.</p>` + grid(fld('estado', 'Decisión', {t: 'sel', req: true, v: k.estado, op: [['', 'Elegir…'], ['APROBADO', 'Aprobar'], ['APROBADO_COND', 'Aprobar con condiciones'], ['OBSERVADO', 'Solicitar más documentación'], ['RECHAZADO', 'Rechazar']]}),
    fld('monto', 'Monto aprobado (USD)', {t: 'number', step: '0.01', v: k.monto}), fld('plazo', 'Plazo aprobado (meses)', {t: 'number', v: k.plazo, h: '12 = 1 año · 24 = 2 años · 36 = 3 años · 48 = 4 años'}), fld('tasa', 'Tasa anual (%)', {t: 'number', step: '0.01', v: k.tasa}))
    + fld('condiciones', 'Condiciones (obligatorio si apruebas con condiciones)', {t: 'area', v: k.condiciones}) + fld('motivo', 'Motivo o documentación que falta (obligatorio si pides documentos o rechazas)', {t: 'area', v: k.motivo})
    + (docs.length ? sec('Documentos a corregir (si pides más documentación)', docs.map(d => fld('obsdoc_' + d.tipo, d.nombre, {t: 'chk'})).join('')) : ''); }
async function guardarCredito(c, o) { const ap = VT.APROBADOS.includes(o.estado);
  if (ap && !(num(o.monto) > 0 && num(o.plazo) > 0)) throw new Error('Indica monto y plazo aprobados.');
  if (o.estado === 'APROBADO_COND' && !o.condiciones) throw new Error('Indica las condiciones de la aprobación.');
  if (!ap && !o.motivo) throw new Error('Indica el motivo.');
  const obs = []; if (o.estado === 'OBSERVADO') for (const k of Object.keys(o)) if (k.startsWith('obsdoc_') && o[k]) { const t = k.slice(7); obs.push({doc: t}); await VT.revisarDoc(c.id, t, false, o.motivo); }
  if (o.estado === 'OBSERVADO' && !obs.length) obs.push({texto: o.motivo, resuelta: false});
  return VT.decidir(c.id, 'credito', {revision:c.exp.didit?.revision || '', estado: o.estado, monto: num(o.monto), moneda: 'USD', plazo: num(o.plazo), tasa: num(o.tasa), condiciones: ap ? o.condiciones || '' : '', motivo: ap ? '' : o.motivo, obs}, 'CREDITO_' + o.estado, ap ? money(o.monto) + ' · ' + VT.plazoTxt(o.plazo) + (o.condiciones ? ' · ' + o.condiciones : '') : o.motivo); }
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
/* La primera tarea de Administración solo solicita las dos cotizaciones PDF. */
function formCotSeguros(c){
  const campo=(key,label)=>{const v=(c.docs[key]?.versiones||[]).slice(-1)[0],ok=VT.docCargado(c,key)&&v?.archivos?.some(a=>a.tipo==='application/pdf');
    return `<fieldset class="vts"><legend>${esc(label)}</legend>${ok?`<p class="vtmut">PDF cargado: ${esc(v.archivos.find(a=>a.tipo==='application/pdf').nombre)}</p>`:''}${fld(key,label,{t:'file',pdf:true,req:!ok,h:ok?'Puedes sustituirlo por un PDF nuevo.':'PDF, máximo '+VT.MAX_MB+' MB'})}</fieldset>`;};
  return nota('Solicita las cotizaciones a la aseguradora y carga los dos archivos. No corresponde pagar los seguros todavía.')+campo('COT_VIDA','Cotización del seguro de vida')+campo('COT_VEH','Cotización del seguro del vehículo');
}
async function guardarCotSeguros(c,files){
  const actual=await VT.cargar(c.id),t=VT.evaluar(actual).C05;
  if(actual.parcial||!VT.ABIERTA(t.estado)||t.rol!=='ADMIN'||!VT.aprobado(actual)||!VT.conVeh(actual))throw Error('El expediente todavía no está listo para cotizar seguros.');
  const tipos=['COT_VIDA','COT_VEH'];
  for(const k of tipos){
    const f=files[k]?.[0],v=(actual.docs[k]?.versiones||[]).slice(-1)[0];
    if(!f&&!(VT.docCargado(actual,k)&&v?.archivos?.some(a=>a.tipo==='application/pdf')))throw Error('Carga ambos PDF de cotización.');
    if(f&&(files[k].length!==1||f.type!=='application/pdf'||f.size>=VT.MAX_MB*1048576||new TextDecoder().decode(await f.slice(0,5).arrayBuffer())!=='%PDF-'))throw Error('Selecciona un PDF válido, menor de '+VT.MAX_MB+' MB.');
  }
  for(const k of tipos)if(files[k]?.length)await VT.subirDoc(c.id,k,files[k]);
  await VT.sincronizar(c.id);
}
function abrirAccionAdmin(c,code){
  const t=VT.evaluar(c)[code];if(!t||!accionable(t)){toast('Esta tarea aún no está habilitada.');return;}
  if(code==='C05'&&!VT.cotizacionesCargadas(c)){modal('Cargar cotizaciones de seguros',formCotSeguros(c),async(o,f)=>{await guardarCotSeguros(c,f);await trasAccion(c.id);},{ok:'Guardar cotizaciones'});return;}
  if(code==='C05'){modal('Revisar tabla definitiva',nota('Las cotizaciones ya están guardadas. La lectura automática aún no está habilitada; utiliza esta revisión de contingencia solo si necesitas preparar la tabla manualmente.','warn')+formTabla(c),async(o,f)=>{await publicarTabla(c,o,f);await trasAccion(c.id);},{ok:'Publicar tabla oficial'});return;}
  const a=ACC[accKey(code)];if(!a)return;modal(a.t||t.nombre,a.form(c,t),async(o,f)=>{const actual=await VT.cargar(c.id),t2=VT.evaluar(actual)[code];if(actual.parcial||!t2||!accionable(t2))throw Error('El estado cambió. Actualiza el expediente.');await a.run(actual,o,f,t2);await trasAccion(c.id);},{ok:a.ok});
}
/* Revisión de contingencia de la tabla hasta completar la extracción automática. */
function formTabla(c) { const k = VT.dec(c, 'credito') || {}, t = VT.tablaVigente(c) || {}, v = c.exp.veh || {}, b = VT.config.segurosBase || VT.CONFIG_DEF.segurosBase;
  return `<dl class="vtdl"><div><dt>Crédito aprobado</dt><dd>${money(k.monto)} · ${esc(VT.plazoTxt(k.plazo))}</dd></div><div><dt>Precio del vehículo</dt><dd>${money(v.precio, v.moneda)}</dd></div><div><dt>Vehículo</dt><dd>${esc(nombreVeh(c.exp))} · ${v.condicion === 'NUEVO' ? '0 km' : 'usado'}</dd></div></dl>`
    + nota('Vienen los montos base estándar. Cámbialos por la cotización de la aseguradora y publica la tabla: al concesionario se le actualiza el estado para que la revise con el cliente.')
    + grid(fld('vida', 'Seguro de vida al año (USD)', {t: 'number', step: '0.01', min: 0, req: true, v: t.vida != null ? t.vida : b.vida}), fld('vehiculo', 'Seguro del vehículo al año (USD)', {t: 'number', step: '0.01', min: 0, req: true, v: t.vehiculo != null ? t.vehiculo : b.vehiculo}),
      fld('monto', 'Monto financiado (USD)', {t: 'number', step: '0.01', req: true, v: t.monto || k.monto}), fld('inicial', 'Inicial (USD)', {t: 'number', step: '0.01', req: true, v: t.inicial}), fld('plazo', 'Plazo (meses)', {t: 'number', req: true, v: t.plazo || k.plazo}), fld('tasa', 'Tasa anual (%)', {t: 'number', step: '0.01', v: t.tasa || k.tasa}),
      fld('cuota', 'Cuota mensual (USD)', {t: 'number', step: '0.01', req: true, v: t.cuota}), fld('gpsAnos', 'Años de servicio GPS', {t: 'number', v: t.gpsAnos}))
    + fld('arch', 'Tabla de amortización (PDF, opcional)', {t: 'file', h: 'Puedes descargarla de la calculadora con los seguros definitivos'}) + fld('nota', 'Nota para el concesionario y el cliente', {t: 'area', v: t.nota}); }
async function publicarTabla(c, o, f) { if(vistaAdmin()){const actual=await VT.cargar(c.id);if(actual.parcial||!accionable(VT.evaluar(actual).C05)||!VT.aprobado(actual)||!VT.conVeh(actual)||!VT.cotizacionesCargadas(actual))throw Error('Se necesitan las dos cotizaciones PDF y una tarea habilitada.');c=actual;} const prev = (c.tablas || []).filter(t => t.estado === 'PUBLICADA'); const v = Math.max(0, ...(c.tablas || []).map(t => t.version || 0)) + 1;
  const k = VT.dec(c, 'credito') || {}; if (k.monto && num(o.monto) > k.monto + 0.005) throw new Error('El monto financiado supera el aprobado por Crédito (' + money(k.monto) + ').');
  if (k.plazo && num(o.plazo) > k.plazo) throw new Error('El plazo supera el aprobado por Crédito (' + VT.plazoTxt(k.plazo) + ').');
  if (f.arch && f.arch.length) await VT.subirDoc(c.id, 'TABLA_DEF', f.arch, {version: v});
  for (const p of prev) await VT.expRef(c.id).collection('tablas').doc(p.id).set({estado: 'SUSTITUIDA'}, {merge: true});
  const vida = num(o.vida) || 0, vehiculo = num(o.vehiculo) || 0;
  await VT.expRef(c.id).collection('tablas').doc('v' + v).set({version: v, estado: 'PUBLICADA', monto: num(o.monto), inicial: num(o.inicial), plazo: num(o.plazo), tasa: num(o.tasa), cuota: num(o.cuota), vida, vehiculo, seguro: VT.r2(vida + vehiculo), gpsAnos: num(o.gpsAnos), nota: o.nota, por: S.actor.email, en: nowIso()});
  await VT.evento(c.id, 'TABLA_OFICIAL_PUBLICADA', 'Versión ' + v + ' · vida ' + money(vida) + ' · vehículo ' + money(vehiculo) + ' · ' + money(o.monto) + ' · ' + o.plazo + ' meses · cuota ' + money(o.cuota)); return VT.sincronizar(c.id); }
/* el concesionario confirma la tabla oficial con el cliente (evita discrepancias de plazo) */
function formAceptar(c) { const t = VT.tablaVigente(c); if (!t) return nota('Todavía no hay tabla oficial.');
  const cur = ((c.docs.TABLA_DEF || {}).versiones || []).slice(-1)[0];
  return nota('Revisa con el cliente las condiciones definitivas: monto, inicial, plazo y cuota. Con tu aprobación final la solicitud pasa al trámite para la firma.') + tablaHtml(t) + (cur ? `<p class="vtfiles">${cur.archivos.map((a, i) => `<button type="button" class="vtlink" data-vtdl="TABLA_DEF" data-vti="${i}">${ico.dl}${esc(a.nombre)}</button>`).join('')}</p>` : '')
    + grid(fld('res', 'Respuesta', {t: 'sel', op: [['ACEPTADA', 'Apruebo: el cliente vio las condiciones y está de acuerdo'], ['RECHAZADA', 'No apruebo: el cliente no está de acuerdo']]})) + fld('motivo', 'Si no está de acuerdo, explica por qué', {t: 'area'}); }
/* aprobación final del cliente, en su portal */
function formAprobCli(c) { const t = VT.tablaVigente(c); if (!t) return nota('Todavía no hay tabla definitiva.');
  const cur = ((c.docs.TABLA_DEF || {}).versiones || []).slice(-1)[0];
  return nota('Tu crédito fue aprobado. Revisa las condiciones definitivas: monto, inicial, plazo y cuota. Si estás de acuerdo, da tu aprobación final para seguir con el trámite para la firma.') + tablaHtml(t)
    + (cur ? `<p class="vtfiles">${cur.archivos.map((a, i) => `<button type="button" class="vtlink" data-vtdl="TABLA_DEF" data-vti="${i}">${ico.dl}${esc(a.nombre)}</button>`).join('')}</p>` : '')
    + grid(fld('res', 'Tu respuesta', {t: 'sel', op: [['ACEPTADA', 'Apruebo las condiciones'], ['RECHAZADA', 'No estoy de acuerdo']]})) + fld('motivo', 'Si no estás de acuerdo, cuéntanos por qué', {t: 'area'}); }
async function aprobarCli(c, o) { const t = VT.tablaVigente(c);
  if (o.res === 'RECHAZADA' && !o.motivo) throw new Error('Cuéntanos por qué no estás de acuerdo.');
  await VT.decidir(c.id, 'aprobcli', {version: t.version, estado: o.res, motivo: o.motivo || '', por: S.actor.email, ua: navigator.userAgent.slice(0, 200)}, 'APROBACION_FINAL_' + o.res + '_POR_CLIENTE', 'Versión ' + t.version + (o.motivo ? ' · ' + o.motivo : '')); return VT.sincronizar(c.id); }
async function aceptarTabla(c, o) { const t = VT.tablaVigente(c);
  if (o.res === 'RECHAZADA' && !o.motivo) throw new Error('Explica el motivo.');
  await VT.decidir(c.id, 'aceptacion', {version: t.version, estado: o.res, motivo: o.motivo || '', confirmadoPor: S.actor.email, ua: navigator.userAgent.slice(0, 200)}, 'TABLA_' + o.res + '_POR_CONCESIONARIO', 'Versión ' + t.version + (o.motivo ? ' · ' + o.motivo : '')); return VT.sincronizar(c.id); }
/* pago de la inicial: lo recibe el concesionario (y lo confirma él) o se paga a las cuentas de Llévatelo (lo confirma Administración) */
function formInicialPago(c) { const t = VT.tablaVigente(c) || {};
  if (VT.receptor(c) === 'LLEVATELO') return cuentasBox(c) + `<dl class="vtdl"><div><dt>Inicial según la tabla oficial</dt><dd>${money(t.inicial)}</dd></div></dl>` + nota('Reporta el pago hecho a Llévatelo. Administración confirmará que lo recibió.') + pagoForm('INICIAL', {monto: t.inicial}) + fileReq('comp', 'Comprobante del pago');
  return `<dl class="vtdl"><div><dt>Inicial según la tabla oficial</dt><dd>${money(t.inicial)}</dd></div></dl>` + nota('Confirma que recibiste la inicial del cliente. Con tu confirmación sigue la venta.') + pagoForm('INICIAL', {monto: t.inicial}) + fld('comp', 'Comprobante (opcional)', {t: 'file'}); }
async function pagoInicial(c, o, f) { if (VT.receptor(c) === 'LLEVATELO') return registrarPago(c.id, 'INICIAL', o, f, 'COMP_INICIAL', 'REPORTADO');
  await registrarPago(c.id, 'INICIAL', o, f, 'COMP_INICIAL', 'REPORTADO');
  return VT.decidir(c.id, 'inicial', {estado: 'CONFIRMADA', monto: num(o.monto), fecha: o.fecha, ref: o.ref, cuenta: o.medio || '', receptor: 'ALIADO'}, 'INICIAL_RECIBIDA_POR_CONCESIONARIO', money(o.monto) + ' · ref. ' + o.ref); }
/* documentación de la venta y método de pago (de los registrados en la cuenta maestra del concesionario) */
async function metodosOrg(orgId) { try { const s = await VT.db.collection('vta_org').doc(orgId).get(); const d = s.exists ? s.data() : {}; S.orgUbic = {direccion: d.direccion || '', maps: d.maps || '', ciudad: d.ciudad || ''}; } catch (e) { S.orgUbic = null; }
  try { const q = await VT.db.collection('vta_cuentas').where('orgId', '==', orgId).get(); return q.docs.map(x => Object.assign({id: x.id}, x.data())).filter(x => x.estado === 'APROBADA'); } catch (e) { return []; } }
function formVenta(c) { const g = S.orgUbic || {}, fal = VT.faltanVenta(c).filter(x => !/Método de pago|Google Maps/.test(x.t)).concat(g.maps ? [] : [{t: 'Ubicación de Google Maps en «Mi concesionario» (la carga la cuenta titular)'}]), ms = S.metodos || [], cur = c.exp.metodoPago || {};
  return (fal.length ? sec('Te falta cargar', `<ul class="vtchk">${fal.map(x => `<li><i></i><span>${esc(x.t)}</span></li>`).join('')}</ul><p class="vtmut">Los documentos se cargan en la pestaña Documentos; el contacto para el GPS y los datos de quien sale en el título, en la pestaña Datos.</p>`) : nota('La documentación de la venta está completa.', 'ok'))
    + sec('Cuenta donde Llévatelo te paga el saldo del vehículo', ms.length ? fld('metodo', 'Cuenta aprobada', {t: 'sel', req: true, v: cur.id || '', op: [['', 'Elegir…']].concat(ms.map(m => [m.id, [m.tipo, m.banco, m.cuenta].filter(Boolean).join(' · ')]))})
      : nota('Tu concesionario todavía no tiene cuentas aprobadas. La cuenta titular las registra en «Mi concesionario» y Cumplimiento las aprueba.', 'warn')) + '<p class="vtmut">Solo aparecen las cuentas que registró la cuenta maestra y aprobó Cumplimiento.</p>'; }
async function guardarVenta(c, o) { const m = (S.metodos || []).find(x => x.id === o.metodo); if (!m) throw new Error('Elige la cuenta.');
  await VT.actualizarExp(c.id, {metodoPago: {id: m.id, tipo: m.tipo || '', banco: m.banco || '', titular: m.titular || '', doc: m.doc || '', cuenta: m.cuenta || ''}, orgUbic: S.orgUbic || {}}, 'Método de pago y ubicación del concesionario'); }
const TXT_DECL = {ORIGEN: 'Declaro bajo fe de juramento que los fondos con los que pagaré la inicial y las cuotas de este financiamiento provienen de actividades lícitas, y que no guardan relación con legitimación de capitales, financiamiento al terrorismo ni otros delitos.',
  DATOS: 'Autorizo a Llévatelo a tratar mis datos personales y los documentos que entrego para evaluar, formalizar y administrar este financiamiento, y a compartirlos con las aseguradoras, el proveedor de GPS y la notaría solo para ese fin.',
  DIVISAS: 'Declaro que conozco y acepto que las obligaciones de este financiamiento se pagan en dólares de los Estados Unidos de América.'};
function formDecl(c) { return nota('Texto provisional: el texto definitivo y el mecanismo de firma están pendientes de validación por Legal.', 'warn') + VT.DECL.map(d => { const f = (c.firmas || {})[d.id];
  return sec(d.nombre, `<p class="vtdecl">${esc(TXT_DECL[d.id])}</p>`, f ? nota('Firmada el ' + esc(fh(f.en)) + '.', 'ok') : fld('d_' + d.id, 'Leí y acepto esta declaración', {t: 'chk', req: true})); }).join('')
  + grid(fld('nombre', 'Tu nombre completo', {req: true}), fld('cedula', 'Tu cédula', {req: true})); }
async function firmarDecl(c, o) { const p = c.exp.comprador || {};
  if (p.cedula && VT.claveCedula(o.cedula) !== VT.claveCedula(p.cedula)) throw new Error('La cédula no coincide con la registrada en tu solicitud.');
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
  return (S.modo === 'interno' && !S.orgs.length ? nota('Todavía no hay concesionarios con perfil de ventas. Cada concesionario completa su perfil desde su portal.', 'warn') : '') + orgSel + sec('Cliente', formCliente(null)) + nota('Con el correo y la cédula se crea la cuenta del cliente: entrará a Llévatelo con su correo y su cédula como clave, y en su primer ingreso la cambia. Después completas la solicitud por secciones, igual que en la plataforma de Llévatelo.') + (S.veh.length ? sec('Vehículo (opcional)', fld('veh', 'Vehículo del inventario', {t: 'sel', op: [['', 'Todavía no']].concat(S.veh.filter(v => !v.expId && ['PUBLICADO', 'APROBADO', 'EN_REVISION'].includes(v.estado)).map(v => [v.id, [v.marca, v.modelo, v.anio, v.placa || ''].filter(Boolean).join(' · ')]))})) : ''); }
async function crearNueva(o) { const datos = Object.assign({receptorInicial: 'ALIADO'}, await guardarCliente(null, o));
  let org; if (S.modo === 'aliado') org = {id: S.actor.uid, nombre: (S.actor.org || {}).nombre || S.actor.nombre || '', email: (S.actor.org || {}).email || S.actor.email};
  else { const x = S.orgs.find(z => z.id === o.org); if (!x) throw new Error('Elige el concesionario.'); org = {id: x.id, nombre: x.nombre || '', email: x.email || ''}; }
  Object.assign(datos, {orgId: org.id, org: {nombre: org.nombre, email: org.email}, canal: S.modo});
  if (S.modo === 'aliado' && S.actor.yo) Object.assign(datos, {asesorUid: S.actor.yo, asesor: {nombre: S.actor.miNombre || '', email: S.actor.email || ''}});
  if (datos.tipo === 'natural') { const p = datos.comprador; p.tipoDoc = 'V'; p.cedula = String(p.cedula || '').replace(/^[VEP]-?/i, '').replace(/\D/g, '');
    try { const a = await VT.accesoCliente(p.email, p.cedula); datos.acceso = a; if (a.uid) datos.clienteUid = a.uid; } catch (x) { datos.acceso = {estado: '', error: x.message || String(x)}; } }
  const id = await VT.crearExpediente(datos);
  if (o.veh) { const c = await VT.cargar(id); await vincularVeh(c, {veh: o.veh}); }
  S.tabE = 'sol'; abrirExp(id); }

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
    + sec('Fotos', fld('fotos', 'Fotos del vehículo', {t: 'file', multi: true, h: 'JPG, PNG o WEBP'}) + ((v.fotos || []).length ? `<p class="vtmut">${v.fotos.length} fotos cargadas.</p>` : ''))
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
  const ases = id => S.dealers.filter(x => x.rol === 'asesor' && x.orgId === id);
  const orden = {pendiente: 0, aprobado: 1, suspendido: 2, rechazado: 3}, xs = S.dealers.filter(x => x.rol !== 'asesor').sort((a, b) => (orden[a.estado] - orden[b.estado]) || String(a.nombre).localeCompare(String(b.nombre)));
  const org = id => (S.orgs.find(o => o.id === id) || {});
  if (!xs.length) return '<div class="vtempty"><b>Sin concesionarios</b>Los concesionarios se registran en aliadosllevatelo.com.</div>';
  return `<ul class="vtlist">${xs.map(d => { const o = org(d.id), nv = S.veh.filter(v => v.orgId === d.id && v.estado && v.estado !== 'BORRADOR').length, ne = S.lista.filter(e => e.orgId === d.id).length;
    return `<li><button class="vtrow" data-vtali="${esc(d.id)}"><span class="vtrm"><b>${esc(d.nombre || '')}</b><small>${esc([d.razonSocial, o.rif, d.email].filter(Boolean).join(' · '))}</small><small>${d.estado === 'aprobado' ? `${o.tipo === 'A' ? 'Tipo A · nuevos y usados' : 'Tipo B · usados'} · comisión 3% · ${nv} vehículo(s) · ${ne} solicitud(es) · ${ases(d.id).length} asesor(es)` : esc([d.contacto, d.telefono, d.direccion].filter(Boolean).join(' · '))}</small></span>${chip(DEST[d.estado] ? DEST[d.estado][1].toUpperCase() : 'PENDIENTE', (DEST[d.estado] || [d.estado])[0])}</button></li>`; }).join('')}</ul>`; }
async function verAli(id) { const d = (S.dealers || []).find(x => x.id === id); if (!d) return; let o = S.orgs.find(x => x.id === id) || {};
  try { const s = await VT.db.collection('vta_org').doc(id).get(); if (s.exists) o = Object.assign({id}, s.data()); } catch (e) {}
  let recs = []; try { const s = await VT.db.collection('vta_org').doc(id).collection('recaudos').get(); recs = s.docs.map(x => Object.assign({id: x.id}, x.data())); } catch (e) {}
  const RN = {RIF: 'RIF de la empresa', ACTA: 'Documento constitutivo', CED_REP: 'Cédula del representante legal', BANCO: 'Datos bancarios'};
  const info = `<dl class="vtdl">${[['Razón social', d.razonSocial], ['Nombre comercial', d.nombre], ['RIF', o.rif], ['Correo', d.email], ['Contacto', d.contacto], ['Teléfono', o.telefono || d.telefono], ['Ciudad', o.ciudad], ['Dirección', o.direccion || d.direccion], ['Red social o web', o.red || d.red], ['Representante legal', [o.repNombre, o.repCedula].filter(Boolean).join(' · ')], ['Registrado', d.creado && d.creado.toDate ? fh(d.creado.toDate().toISOString()) : '']].filter(x => x[1]).map(([k, x]) => `<div><dt>${esc(k)}</dt><dd>${esc(x)}</dd></div>`).join('')}</dl>
    ${sec('Recaudos corporativos', recs.length ? recs.map(r => `<p class="vtfiles"><b>${esc(RN[r.id] || r.id)}</b> <button type="button" class="vtlink" data-vtvdoc="${esc(r.path)}" data-vtvn="${esc(r.nombre || r.id)}">${esc(r.nombre || 'Ver')}</button> ${chip(r.estado || 'CARGADO')}</p>`).join('') + fld('recval', 'Marcar todos los recaudos cargados como validados', {t: 'chk'}) : '<p class="vtmut">Todavía no ha cargado recaudos.</p>')}`;
  modal(d.nombre || 'Concesionario', info + grid(fld('estado', 'Estado', {t: 'sel', v: d.estado, op: [['pendiente', 'Por aprobar'], ['aprobado', 'Aprobado'], ['rechazado', 'Rechazado'], ['suspendido', 'Suspendido']]}), fld('tipo', 'Tipo de aliado', {t: 'sel', v: o.tipo || 'B', op: [['A', 'Tipo A · nuevos y usados'], ['B', 'Tipo B · usados multimarca']]}),
      fld('modalidad', 'Modalidad sugerida', {t: 'sel', v: o.modalidad || 'INCLUIDO', op: [['INCLUIDO', 'Incluida en el precio'], ['SUMAR', 'Se suma al precio']]})) + nota('Comisión de Llévatelo: 3% para todos los concesionarios (Tipo A y Tipo B).') + fld('nota', 'Nota para el concesionario', {t: 'area', v: d.nota}),
    async x => { const pct = 3; /* política: todos los aliados, A o B, pagan 3% */
      if (x.estado !== d.estado || (x.nota || '') !== (d.nota || '')) await VT.db.collection('dealers').doc(id).update({estado: x.estado, nota: x.nota || '', revisadoPor: S.actor.email, revisadoEn: firebase.firestore.FieldValue.serverTimestamp()});
      await VT.db.collection('vta_org').doc(id).set({tipo: x.tipo, margenPct: pct, modalidad: x.modalidad, condPor: S.actor.email, condEn: nowIso()}, {merge: true});
      if (x.recval) for (const r of recs) await VT.db.collection('vta_org').doc(id).collection('recaudos').doc(r.id).set({estado: 'VALIDADO', validadoPor: S.actor.email, validadoEn: nowIso()}, {merge: true});
      try { const s = await VT.db.collection('vta_org').get(); S.orgs = s.docs.map(q => Object.assign({id: q.id}, q.data())); } catch (e) {} }); }
async function cargarFotos(v) { const box = document.querySelector('[data-vtfotos="' + v.id + '"]'); if (!box) return;
  for (const p of (v.fotos || []).slice(0, 8)) { try { const u = await VT.verFoto(p); const im = document.createElement('img'); im.src = u; im.alt = 'Foto del vehículo'; box.appendChild(im); } catch (e) {} } }

/* ---------- configuración y pendientes ---------- */
function vistaCfg() { const c = VT.config, dep = c.deptEmails || {}, b = c.segurosBase || VT.CONFIG_DEF.segurosBase;
  return `<form class="vtcfg" id="vtcfg">${sec('Correos', fld('sandbox', 'Modo prueba: todos los avisos van solo al correo de prueba', {t: 'chk', v: c.sandbox}) + fld('sandboxEmail', 'Correo de prueba', {t: 'email', v: c.sandboxEmail}) + grid(...['CREDITO', 'COMERCIAL', 'FINANZAS', 'ADMIN', 'LEGAL', 'MERCADEO', 'OPERACIONES', 'COBRANZA', 'CUMPLIMIENTO'].map(r => fld('dep_' + r, R[r], {v: (dep[r] || []).join(', '), ph: 'correo@llevatelo.com.ve', h: 'Separa varios con coma'}))))}
    ${sec('Montos base de los seguros (al año)', grid(fld('baseVida', 'Seguro de vida (USD)', {t: 'number', step: '0.01', v: b.vida}), fld('baseVeh', 'Seguro del vehículo (USD)', {t: 'number', step: '0.01', v: b.vehiculo})) + '<p class="vtmut">Son los montos estándar con los que trabajan los concesionarios. Administración los cambia en cada venta por la cotización definitiva.</p>')}
    ${sec('Reglas del flujo', fld('reqKyc', 'Exigir KYC completo antes de enviar a Crédito', {t: 'chk', v: (c.envioCredito || {}).requiereKyc}) + fld('reqDecl', 'Exigir declaraciones firmadas antes de enviar a Crédito', {t: 'chk', v: (c.envioCredito || {}).requiereDeclaraciones}))}
    <div class="vtfoot"><button class="vtb" type="submit">Guardar configuración</button></div></form>`; }
async function guardarCfg(f) { const {o} = datosForm(f); const lista = s => String(s || '').split(/[,;\s]+/).map(x => x.trim().toLowerCase()).filter(x => /^[^@]+@[^@]+\.[^@]+$/.test(x));
  const cfg = {sandbox: !!o.sandbox, sandboxEmail: o.sandboxEmail, deptEmails: {}, proveedores: VT.config.proveedores || VT.CONFIG_DEF.proveedores,
    envioCredito: {requiereKyc: !!o.reqKyc, requiereDeclaraciones: !!o.reqDecl}, segurosBase: {vida: num(o.baseVida) || 0, vehiculo: num(o.baseVeh) || 0},
    urlBase: VT.CONFIG_DEF.urlBase, actualizadoPor: S.actor.email, actualizado: nowIso()};
  ['CREDITO', 'COMERCIAL', 'FINANZAS', 'ADMIN', 'LEGAL', 'MERCADEO', 'OPERACIONES', 'COBRANZA', 'CUMPLIMIENTO'].forEach(r => cfg.deptEmails[r] = lista(o['dep_' + r]));
  await VT.db.collection('vta_config').doc('general').set(cfg, {merge: true}); await VT.cargarConfig(); toast('Configuración guardada.'); pintar(); }
/* lista oficial de firmantes de Grupo Llévatelo (la mantiene Legal) */
function vistaFirm() { const fs = VT.config.firmantes || [];
  return `<form class="vtcfg" id="vtfirm"><p class="vtmut">Firmantes por parte de Grupo Llévatelo. Cuando Legal programa una firma, elige el firmante y le llega un correo con la fecha, la hora y la notaría.</p>
    ${fs.concat([{}]).map((x, i) => sec(x.nombre ? x.nombre : 'Nuevo firmante', grid(fld('n_' + i, 'Nombre completo', {v: x.nombre}), fld('c_' + i, 'Cédula', {v: x.cedula}), fld('e_' + i, 'Correo', {t: 'email', v: x.email})) + (x.nombre ? fld('x_' + i, 'Quitar de la lista', {t: 'chk'}) : ''))).join('')}
    <div class="vtfoot"><button class="vtb" type="submit">Guardar firmantes</button></div></form>`; }
async function guardarFirm(f) { const {o} = datosForm(f), out = [];
  for (let i = 0; o['n_' + i] !== undefined; i++) { if (o['x_' + i] || !o['n_' + i]) continue; const em = String(o['e_' + i] || '').toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) throw new Error('Revisa el correo de ' + o['n_' + i] + '.'); out.push({nombre: o['n_' + i], cedula: o['c_' + i] || '', email: em}); }
  await VT.db.collection('vta_config').doc('firmantes').set({lista: out, actualizadoPor: S.actor.email, actualizado: nowIso()}); await VT.cargarConfig(); toast('Firmantes guardados.'); pintar(); }
function vistaPend() { const st = (S.pend || {}).items || {};
  return `<p class="vtmut">Decisiones abiertas del proceso de ventas. Mientras no se definan, la plataforma usa un registro manual y lo marca como «Por definir».</p><ul class="vttl">${VT.PENDIENTES_DEF.map(([r, t, dd], i) => { const x = Object.assign(dd ? {estado: 'DEFINIDO', nota: dd, por: 'Reunión con Luis Neves', en: '2026-12-29T21:23:00Z'} : {}, st[i] || {}); return `<li><div class="vtrm"><b>${esc(t)}</b><small>Responsable: ${esc(R[r] || r)}${x.nota ? ' · ' + esc(x.nota) : ''}${x.por ? ' · ' + esc(x.por) + ', ' + esc(fh(x.en)) : ''}</small></div>${chip(x.estado === 'DEFINIDO' ? 'COMPLETADA' : 'PENDIENTE', x.estado === 'DEFINIDO' ? 'Definido' : 'Por definir')}${S.actor.super || misRoles().includes(r) || misRoles().includes('ADMIN') ? `<button class="vtb o sm" data-vtpend="${i}">Actualizar</button>` : ''}</li>`; }).join('')}</ul>`; }

/* ---------- eventos ---------- */
document.addEventListener('click', async e => {
  if (e.target.closest('[data-vtclose]')) { cerrar(); return; }
  const m = document.getElementById('vtmodal'); if (m && m.classList.contains('on') && e.target === m) { cerrar(); return; }
  const b = e.target.closest('button'); if (!b || !S || !(root && root.contains(b) || (m && m.contains(b)))) return;
  const d = b.dataset;
  if (d.vtv) { U.ir(d.vtv); return; }
  if (d.vtkan) { S.kan = d.vtkan === '1'; pintar(); return; }
  if (d.vtexp) { S.tabE = S.modo === 'interno' ? 'resumen' : 'sol'; await abrirExp(d.vtexp); if(vistaAdmin()&&d.vttask&&S.c?.id===d.vtexp)abrirAccionAdmin(S.c,d.vttask); return; }
  if (d.vttab) { S.tabE = d.vttab; recordarExp(); pintar(); return; }
  if (d.vtnew !== undefined) { modal(S.modo === 'aliado' ? 'Nueva solicitud' : 'Nueva venta', formNueva(), o => crearNueva(o), {ok: S.modo === 'aliado' ? 'Crear solicitud' : 'Crear expediente'}); return; }
  if (d.vtveh !== undefined) { verVeh(d.vtveh); return; }
  if (d.vtinv) { S.tabInv = d.vtinv; pintar(); return; }
  if (d.vtali) { verAli(d.vtali); return; }
  if (d.vtvdoc) { try { const u = await VT.verFoto(d.vtvdoc); const a = document.createElement('a'); a.href = u; a.download = d.vtvn || 'documento'; a.target = '_blank'; document.body.appendChild(a); a.click(); a.remove(); } catch (x) { toast('No se pudo abrir el documento.'); } return; }
  if (d.vtpend !== undefined) { const i = +d.vtpend, x = ((S.pend || {}).items || {})[i] || {};
    modal('Decisión pendiente', nota(esc(VT.PENDIENTES_DEF[i][1])) + grid(fld('estado', 'Estado', {t: 'sel', v: x.estado || 'ABIERTO', op: [['ABIERTO', 'Por definir'], ['DEFINIDO', 'Definido']]})) + fld('nota', 'Qué se decidió o qué falta', {t: 'area', v: x.nota}),
      async o => { await VT.db.collection('vta_config').doc('pendientes').set({items: {[i]: {estado: o.estado, nota: o.nota, por: S.actor.email, en: nowIso()}}}, {merge: true}); }); return; }
  if (!S.c && !d.vtdl) return;
  const c = S.c;
  if((d.vtuat!==undefined||d.vtuatmodo!==undefined)&&c&&pruebaAliado({...c.exp,id:c.id})&&!pruebaAliado({...c.exp,id:c.id}).vehiculo){vincPruebaModal(c,d.vtuatmodo||'elegir');return;}
  if (d.vtacc && vistaAdmin()){abrirAccionAdmin(c,d.vtacc);return;}
  if (d.vtacc) { const t = S.R[d.vtacc]; const a = ACC[accKey(d.vtacc)]; if (!t || !a) return;
    if (['B01B','B02','B07','B08'].includes(d.vtacc) && !accionable(t)) { toast('Revisa el estado actual del expediente.'); return; }
    if (d.vtacc === 'B02' && c.infoDidit?.revision!==c.exp.didit?.revision) { toast('Actualiza el expediente para ver el resultado de Didit.'); return; }
    if (d.vtacc === 'D02' || d.vtacc === 'B05') S.metodos = await metodosOrg(c.exp.orgId);
    modal(a.t || t.nombre, a.form(c, t), async (o, f) => { await a.run(c, o, f, t); await trasAccion(c.id); }, {ok: a.ok}); return; }
  if(d.vtreplace){
    const tipo=d.vtreplace,i=Number(d.vti),r=VT.archivosRevision(c,tipo)[i];
    if(S.modo!=='aliado'||r?.estado!=='rechazado'){toast('Actualiza el expediente.');return;}
    modal('Sustituir archivo',nota('<b>'+esc(r.nombre)+'</b><br>Corrección solicitada: '+esc(r.nota),'warn')+fileReq('arch','Archivo corregido')+fld('nota','Comentario (opcional)',{t:'area'}),async(o,f)=>{await VT.subirDoc(c.id,tipo,f.arch,{nota:o.nota},r);await trasAccion(c.id);},{ok:'Cargar corrección'});return;
  }
  if (d.vtup) { const tipo = d.vtup; modal(VT.DOC[tipo].nombre, formSubir(tipo), async (o, f) => { await VT.subirDoc(c.id, tipo, f.arch, {nota: o.nota}); await trasAccion(c.id); }, {ok: 'Cargar'}); return; }
  if (d.vtrev) { const tipo = d.vtrev; modal('Revisar documento', formRevisar(c, tipo), async o => { await VT.revisarDoc(c.id, tipo, o.res === 'ok', o.obs); await trasAccion(c.id); }); return; }
  if (d.vtdl) { const x = (S.c.docs[d.vtdl] || {}), cur = (x.versiones || []).slice(-1)[0]; if (!cur) return; try { await VT.descargar(c.id, d.vtdl, cur.archivos[+d.vti], cur.v); } catch (x2) { toast(x2.message); } return; }
  if (d.vtdlr) { const r = S.resp.find(x => x.id === d.vtdlr); if (!r) return; try { await VT.descargar(c.id, r.tipo, r.archivos[+d.vti], 'proveedor'); } catch (x2) { toast(x2.message); } return; }
  if (d.vtvers) { const x = c.docs[d.vtvers] || {}; modal('Versiones · ' + VT.DOC[d.vtvers].nombre, `<ol class="vthist">${(x.versiones || []).slice().reverse().map(v => `<li><time>${esc(fh(v.en))}</time><b>Versión ${v.v}</b><span>${v.archivos.map(a => esc(a.nombre)).join(', ')}</span><small>${esc(v.por)}</small></li>`).join('')}</ol>`, null); return; }
  if (d.vtcargaveh !== undefined) { cerrar(); if (window.PT && PT.nuevoVeh) PT.nuevoVeh(c.id); return; }
  if (d.vtcalc !== undefined) { const e = c.exp, p = e.comprador || {}, v = e.veh || {};
    window.LLV_CALC.abrir({id: c.id, cliente: e.tipo === 'juridica' ? p.razonSocial || '' : [p.nombres, p.apellidos].filter(Boolean).join(' '), fin: e.financiamiento || null,
      vehiculo: e.vehId ? [v.marca, v.modelo, v.anio].filter(Boolean).join(' ') : '', precio: e.vehId ? v.precio : null, km: v.km || '', cap: e.tipo === 'juridica' ? null : VT.capacidad(p)}); return; }
  if (d.vtsol) { const id = d.vtsol, t = {basicos: 'Datos básicos', ingreso: 'Tipo de ingreso', rif: 'RIF y dirección', civil: 'Estado civil', dependientes: 'Dependientes', referencia: 'Referencia personal', fiador: 'Fiador', islr: 'Declaración de ISLR'}[id];
    modal(t, formSol(c, id), async o => { await guardarSol(c, id, o); await trasAccion(c.id); }); return; }
  if (d.vtacceso !== undefined) { b.disabled = true; b.textContent = 'Creando…'; try { await crearAcceso(c); await trasAccion(c.id); toast('Acceso del cliente listo.'); } catch (x) { toast(x.message); b.disabled = false; b.textContent = 'Crear acceso'; } return; }
  if (d.vtactualizarbio !== undefined) { b.disabled=true; try { await solicitarDidit(c.id,'consultar'); toast('Estado consultado.'); } catch (x) { toast(x.message); } finally { b.disabled=false; } return; }
  if (d.vtbiolink !== undefined) { const t = textoBio(c); try { await navigator.clipboard.writeText(t); toast('Link copiado. Pégalo en WhatsApp o en un correo para el cliente.'); } catch (x) { modal('Link para el cliente', `<p class="vtn">${esc(t)}</p>`, null); } return; }
  if (d.vtcopiar !== undefined) { const t = textoAcceso(c); try { await navigator.clipboard.writeText(t); toast('Mensaje copiado. Pégalo en WhatsApp o en un correo.'); } catch (x) { modal('Mensaje para el cliente', `<p class="vtn">${esc(t)}</p>`, null); } return; }
  if (d.vtedit) { const k = d.vtedit; if (k === 'ini') S.metodos = await metodosOrg(c.exp.orgId);
    const F = {cli: ['Datos del comprador', () => formCliente(c), o => guardarCliente(c, o)], ini: ['Cuenta donde Llévatelo paga el saldo del vehículo', () => formCuenta(c), o => guardarCuenta(c, o)], veh: ['Vehículo', () => formVehiculo(c), o => vincularVeh(c, o)], ubi: ['Ubicación y firma', () => formUbic(c), o => guardarUbic(c, o)], vend: ['Vendedor', () => formVend(c), o => guardarVend(c, o)]}[k];
    modal(F[0], F[1](), async o => { await F[2](o); await trasAccion(c.id); }); return; }
  if (d.vtcancel !== undefined) { modal('Cancelar la venta', nota('La cancelación detiene todas las tareas abiertas y libera el vehículo. Queda registrada en el historial.', 'warn') + fld('motivo', 'Motivo', {t: 'area', req: true}),
    async o => { await VT.decidir(c.id, 'cancel', {motivo: o.motivo}, 'VENTA_CANCELADA', o.motivo); if (c.exp.vehId) await VT.db.collection('vta_veh').doc(c.exp.vehId).set({expId: null, estado: 'APROBADO'}, {merge: true}).catch(() => {}); await trasAccion(c.id); }, {ok: 'Cancelar venta'}); return; }
});
document.addEventListener('change', e => { const t = e.target; if (!S) return;
  if (t.name === 'tipo' && t.closest('.vtm')) { const f = t.closest('form'); f.querySelectorAll('[data-tipo]').forEach(x => x.hidden = x.dataset.tipo !== t.value); }
  if(t.name==='vehId'&&t.closest('.vtm')&&S.c){const panel=document.getElementById('vtuatficha');if(panel)panel.innerHTML=fichaVinc(flotaPrueba(S.c).find(v=>v.id===t.value));}
  if (t.id === 'vtforg') { S.fOrg = t.value; pintar(); } });
document.addEventListener('input', e => { if (e.target.id === 'vtq' && S) { S.q = e.target.value; pintar(); } });
document.addEventListener('submit', async e => { if (e.target.id !== 'vtcfg' && e.target.id !== 'vtfirm') return; e.preventDefault(); try { if (e.target.id === 'vtfirm') await guardarFirm(e.target); else await guardarCfg(e.target); } catch (x) { toast(x.message); } });
U.abrir = id => abrirExp(id);
U.estado = () => S;
})();
