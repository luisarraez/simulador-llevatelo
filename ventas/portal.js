/* Llévatelo · Portal de concesionarios aliados (aliadosllevatelo.com)
   Menú lateral: Panel, Solicitudes, Mi flota, Balance y ventas, Calculadora, Mis propuestas, Mi concesionario, Notificaciones.
   Todo se guarda en Firestore (vta_*) y lo ve el equipo de Llévatelo en el Centro de Gestión. */
(function(){
'use strict';
const PT = window.PT = {};
const VT = window.VT;
const esc = VT.esc, money = VT.money, dmy = VT.dmy, fh = VT.fh, num = VT.num, nowIso = VT.nowIso, norm = VT.norm;
let S = null, fb = null, db = null, st = null, unsubs = [], fotoCache = {}, limpiarSolicitudes = null;

/* ---------- catálogos ---------- */
PT.MARCAS = ['Toyota', 'Chevrolet', 'Ford', 'Hyundai', 'Kia', 'Mitsubishi', 'Nissan', 'Renault', 'Suzuki', 'Chery', 'JAC', 'GAC', 'Jetour', 'BYD', 'Great Wall', 'Haval', 'Changan', 'Geely', 'DFSK', 'MG', 'Dongfeng', 'BAIC', 'JMC', 'Foton', 'Volkswagen', 'Fiat', 'Peugeot', 'Jeep', 'Dodge', 'RAM', 'Mazda', 'Honda', 'Subaru', 'Mercedes-Benz', 'BMW', 'Audi', 'Lexus', 'Land Rover', 'Otra'];
PT.MODELOS = {Toyota: ['Corolla', 'Yaris', 'Hilux', 'Fortuner', '4Runner', 'Land Cruiser', 'RAV4', 'Agya', 'Raize', 'Corolla Cross', 'Etios'], Chevrolet: ['Aveo', 'Spark', 'Onix', 'Cruze', 'Captiva', 'Tracker', 'Silverado', 'Tahoe', 'Optra', 'Sail', 'Groove'],
  Ford: ['Fiesta', 'Focus', 'EcoSport', 'Explorer', 'Ranger', 'F-150', 'Fusion', 'Escape', 'Territory'], Hyundai: ['Accent', 'Elantra', 'Tucson', 'Santa Fe', 'Creta', 'Grand i10', 'Getz'], Kia: ['Rio', 'Picanto', 'Sportage', 'Sorento', 'Soluto', 'Seltos', 'Cerato'],
  Mitsubishi: ['Lancer', 'Montero', 'L200', 'Outlander', 'ASX', 'Mirage'], Nissan: ['Sentra', 'Versa', 'Frontier', 'X-Trail', 'Kicks', 'Patrol'], Renault: ['Logan', 'Sandero', 'Duster', 'Kwid', 'Koleos', 'Stepway'], Suzuki: ['Swift', 'Vitara', 'Grand Vitara', 'Jimny', 'Dzire', 'Ertiga', 'S-Presso', 'Baleno'],
  Chery: ['Tiggo 2', 'Tiggo 4', 'Tiggo 7', 'Tiggo 8', 'Arrizo 5', 'QQ'], JAC: ['JS2', 'JS3', 'JS4', 'T6', 'T8', 'J7'], GAC: ['GS3', 'GS4', 'GS8', 'GA4', 'Emkoo'], Jetour: ['X70', 'X70 Plus', 'Dashing', 'T2'], BYD: ['Qin Plus DM-i', 'Song Plus', 'Dolphin', 'Seal', 'Yuan Plus'],
  Changan: ['CS15', 'CS35 Plus', 'CS55 Plus', 'Alsvin', 'Hunter'], Volkswagen: ['Gol', 'Jetta', 'Polo', 'Amarok', 'Tiguan', 'T-Cross'], Jeep: ['Grand Cherokee', 'Cherokee', 'Wrangler', 'Compass', 'Renegade'], Honda: ['Civic', 'Accord', 'CR-V', 'HR-V', 'Fit']};
PT.COLORES = ['Blanco', 'Negro', 'Plata', 'Gris', 'Gris Oscuro', 'Azul', 'Azul Marino', 'Rojo', 'Vinotinto', 'Verde', 'Beige', 'Dorado', 'Marrón', 'Naranja'];
PT.HEX = {Blanco: '#fff', Negro: '#111', Plata: '#c7ccd4', Gris: '#9aa0a8', 'Gris Oscuro': '#555b63', Azul: '#1f5fff', 'Azul Marino': '#19195B', Rojo: '#d11f2a', Vinotinto: '#6d1426', Verde: '#2f8f4e', Beige: '#e5d6b8', Dorado: '#c9a23a', 'Marrón': '#6b4428', Naranja: '#f07b1a'};
PT.CIUDADES = ['Caracas', 'Barquisimeto', 'Valencia', 'Maracaibo', 'Maracay', 'Puerto La Cruz', 'Barcelona', 'Lechería', 'Maturín', 'Puerto Ordaz', 'Ciudad Bolívar', 'San Cristóbal', 'Mérida', 'Barinas', 'Acarigua', 'Araure', 'Cabudare', 'Guanare', 'San Felipe', 'Puerto Cabello', 'Los Teques', 'Guarenas', 'Guatire', 'Cumaná', 'Porlamar', 'Coro', 'Punto Fijo', 'Valera', 'Carora', 'El Tigre', 'San Juan de los Morros', 'Calabozo', 'San Fernando de Apure', 'Tucupita', 'Trujillo', 'Ciudad Ojeda', 'Cabimas', 'Otra'];
PT.SLOTS = ['Frontal', 'Lateral izquierdo', 'Lateral derecho', 'Trasera', 'Interior delantero', 'Interior trasero', 'Tablero / KM', 'Motor / Maleta'];
PT.MIN_FOTOS = 8; PT.MAX_FOTOS = 16;
PT.EST = {BORRADOR: ['Borrador', 'neutral'], EN_REVISION: ['Por aprobar', 'amber'], APROBADO: ['Aprobado', 'green'], PUBLICADO: ['Publicado', 'green'], RESERVADO: ['Reservado', 'blue'], VENDIDO: ['Vendido', 'emerald'], OBSERVADO: ['Rechazado', 'red'], RETIRADO: ['Retirado', 'muted'], NO_DISPONIBLE: ['Retirado', 'muted']};
PT.TABS = [['ALL', 'Todos'], ['EN_REVISION', 'Por aprobar'], ['PUBLICADO', 'Publicados'], ['RESERVADO', 'Reservados'], ['VENDIDO', 'Vendidos'], ['OBSERVADO', 'Rechazados'], ['RETIRADO', 'Retirados'], ['BORRADOR', 'Borradores']];
const grupoEst = e => e === 'APROBADO' ? 'PUBLICADO' : e === 'NO_DISPONIBLE' ? 'RETIRADO' : (e || 'BORRADOR');
PT.RECAUDOS = [['RIF', 'RIF de la empresa vigente'], ['ACTA', 'Documento constitutivo y última modificación'], ['CED_REP', 'Cédula del representante legal'], ['CONTRATO', 'Contrato de alianza con Llévatelo firmado'], ['BANCO', 'Datos bancarios para liquidaciones']];

/* ---------- precio: comisión de Llévatelo ----------
   INCLUIDO: el precio ya incluye el %; el concesionario recibe precio - %.
   SUMAR: Llévatelo publica precio / (1 - %), redondeado a la decena superior; el concesionario recibe su precio. */
PT.precio = (precio, modalidad, pct) => { precio = +precio || 0; pct = pct == null ? 3 : +pct; const f = pct / 100;
  if (modalidad === 'SUMAR') { const web = Math.ceil(precio / (1 - f) / 10) * 10; return {web, ganancia: VT.r2(web - precio), recibe: precio}; }
  const g = VT.r2(precio * f); return {web: precio, ganancia: g, recibe: VT.r2(precio - g)}; };

/* ---------- íconos ---------- */
const I = n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${{
  panel: '<rect x="3" y="3" width="7" height="9" rx="2"/><rect x="14" y="3" width="7" height="5" rx="2"/><rect x="14" y="12" width="7" height="9" rx="2"/><rect x="3" y="16" width="7" height="5" rx="2"/>',
  sol: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M9 13h6M9 17h4"/>',
  car: '<path d="M5 17h-1a1 1 0 0 1-1-1v-4l2-5h11l3 5h1a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1h-1"/><circle cx="7.5" cy="17.5" r="2"/><circle cx="16.5" cy="17.5" r="2"/><path d="M9.5 17.5h5"/>',
  bal: '<rect x="2" y="6" width="20" height="13" rx="2"/><path d="M2 10h20M6 15h4"/>',
  calc: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M8 6h8M8 11h.01M12 11h.01M16 11h.01M8 15h.01M12 15h.01M16 15h.01M8 19h8"/>',
  prop: '<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
  org: '<path d="M3 21h18M5 21V7l7-4 7 4v14"/><path d="M9 21v-6h6v6M9 10h.01M15 10h.01"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  out: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', team: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>', menu: '<path d="M4 6h16M4 12h16M4 18h16"/>', x: '<path d="M18 6 6 18M6 6l12 12"/>',
  cam: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z"/><circle cx="12" cy="13" r="3"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>', alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4M12 17h.01"/>',
  check: '<path d="M20 6 9 17l-5-5"/>', edit: '<path d="M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5z"/>', arch: '<rect x="2" y="3" width="20" height="5" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8M10 12h4"/>',
  back: '<path d="m15 18-6-6 6-6"/>', dl: '<path d="M12 3v12m0 0 4-4m-4 4-4-4M4 19h16"/>', up: '<path d="M12 19V7m0 0 4 4m-4-4-4 4M4 5h16"/>', search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>', refresh: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>', send: '<path d="m22 2-7 20-4-9-9-4z"/><path d="M22 2 11 13"/>'
}[n] || ''}</svg>`;

/* ---------- montaje ---------- */
PT.montar = o => {
  /* o.org: id del concesionario (cuenta titular); o.user: quien entra (titular o asesor) */
  const orgId = o.org || o.user.uid, yo = o.yo || o.user.uid;
  if (S && S.uid === orgId && S.yo === yo) { pintar(); return; }
  PT.desmontar(); fb = o.firebase; db = fb.firestore(); try { st = fb.storage(); } catch (e) { st = null; }
  S = {uid: orgId, yo, asesor: o.rol === 'asesor', miNombre: o.miNombre || '', adm: o.admin || '', email: (o.admin || o.user.email || '').toLowerCase(), orgEmail: (o.dealer && o.dealer.email || o.user.email || '').toLowerCase(), salir: o.salir || null, bo: o.backoffice || null, dealer: o.dealer || {}, go: o.go, sec: secInicial(), org: {}, veh: [], exps: [], notif: [], equipo: [], inv: [], tab: 'ALL', q: '', form: null, cargando: true};
  if (S.asesor && !['panel', 'solicitudes', 'flota', 'calculadora', 'propuestas', 'perfil', 'notif'].includes(S.sec)) S.sec = 'panel';
  VT.conectar(fb, {tipo: 'aliado', uid: S.uid, yo: S.yo, asesor: S.asesor, miNombre: S.miNombre, email: S.email, nombre: S.miNombre || S.dealer.contacto || S.dealer.nombre || '', roles: ['ALIADO'], org: {nombre: S.dealer.nombre, email: S.orgEmail}});
  document.body.classList.add('pt-on');
  let el = document.getElementById('pt'); if (!el) { el = document.createElement('div'); el.id = 'pt'; document.body.appendChild(el); }
  el.innerHTML = `<aside class="pt-side" id="ptside" aria-label="Menú"></aside><div class="pt-back" id="ptbk"></div><div class="pt-main">${S.adm ? `<div class="pt-imp">${I('lock')}<span>Estás viendo el portal como <b>${S.asesor ? esc(S.miNombre || '') + '</b>, asesor de <b>' : ''}${esc(S.dealer.nombre || '')}</b>. Lo que hagas queda registrado a nombre de ${S.asesor ? 'este asesor' : 'este concesionario'}, hecho por ${esc(S.adm)}.</span><button class="pt-btn sm white" id="ptadm">Cambiar de cuenta</button></div>` : ''}<header class="pt-top"><button class="pt-burger" id="ptburger" aria-label="Abrir menú">${I('menu')}</button><img class="pt-toplogo" src="/centro-gestion/logo.png" alt="Llévatelo"></header><main id="ptmain" tabindex="-1"></main></div>`;
  /* datos */
  const orgRef = db.collection('vta_org').doc(S.uid);
  if (!S.adm && !S.asesor) orgRef.set({nombre: S.dealer.nombre || '', razonSocial: S.dealer.razonSocial || '', email: S.orgEmail, contacto: S.dealer.contacto || '', actualizado: nowIso()}, {merge: true}).catch(() => {});
  unsubs.push(orgRef.onSnapshot(s => { S.org = s.exists ? s.data() : {}; pintar(); }, () => {}));
  /* cuentas del concesionario para recibir pagos: las carga la cuenta maestra y las aprueba Cumplimiento */
  S.cuentas = []; unsubs.push(db.collection('vta_cuentas').where('orgId', '==', S.uid).onSnapshot(s => { S.cuentas = s.docs.map(d => Object.assign({id: d.id}, d.data())); if (S.sec === 'perfil') pintar(); }, () => {}));
  unsubs.push(db.collection('vta_veh').where('orgId', '==', S.uid).onSnapshot(s => { S.veh = s.docs.map(d => Object.assign({id: d.id}, d.data())); S.cargando = false; pintar(); }, e => { S.cargando = false; S.err = e.message; pintar(); }));
  let qe = db.collection('vta_exp').where('orgId', '==', S.uid); if (S.asesor) qe = qe.where('asesorUid', '==', S.yo);
  if (!S.asesor) { unsubs.push(db.collection('dealers').where('orgId', '==', S.uid).onSnapshot(s => { S.equipo = s.docs.map(d => Object.assign({id: d.id}, d.data())).filter(x => x.id !== S.uid); if (S.sec === 'equipo') pintar(); }, () => {}));
    unsubs.push(db.collection('vta_inv').where('orgId', '==', S.uid).onSnapshot(s => { S.inv = s.docs.map(d => Object.assign({id: d.id}, d.data())); if (S.sec === 'equipo') pintar(); }, () => {})); }
  unsubs.push(qe.onSnapshot(s => { S.exps = s.docs.map(d => Object.assign({id: d.id}, d.data())); pintar(); }, () => {}));
  unsubs.push(db.collection('vta_notif').where('orgId', '==', S.uid).onSnapshot(s => { S.notif = s.docs.map(d => Object.assign({id: d.id}, d.data())).sort((a, b) => String(b.en).localeCompare(String(a.en))); pintarSide(); if (S.sec === 'notif') pintar(); }, () => {}));
  VT.cargarConfig();
  window.addEventListener('popstate', onPop);
  pintar();
};
PT.desmontar = () => { unsubs.forEach(u => { try { u(); } catch (e) {} }); unsubs = [];
  if (limpiarSolicitudes) limpiarSolicitudes();
  devolverVistas(); if (window.VTUI) VTUI.desmontar(); S = null; document.body.classList.remove('pt-on', 'pt-menu'); const el = document.getElementById('pt'); if (el) el.remove(); window.removeEventListener('popstate', onPop); };
const SECS = ['panel', 'solicitudes', 'flota', 'balance', 'calculadora', 'propuestas', 'perfil', 'equipo', 'notif'];
function secInicial() { const h = location.hash.replace('#', ''); if (new URLSearchParams(location.search).get('exp')) return 'solicitudes'; return SECS.includes(h.split('/')[0]) ? h.split('/')[0] : 'panel'; }
function onPop() { if (S) ir(secInicial(), false); }
/* Nueva solicitud: abre el formulario del módulo de ventas (el mismo que «Nueva solicitud» dentro de Solicitudes) */
function nuevaSolicitud(intento = 0, sesion = S) {
  if (!S || S !== sesion || (intento && S.sec !== 'solicitudes')) return;
  if (S.sec !== 'solicitudes') ir('solicitudes');
  const b = document.querySelector('#ptvt [data-vtnew]'); if (b) { b.click(); return; }
  if (intento < 20) setTimeout(() => nuevaSolicitud(intento + 1, sesion), 250); }
function ir(sec, push = true) { if (S.asesor && (sec === 'balance' || sec === 'equipo')) sec = 'panel'; if (S.sec === 'calculadora' && sec !== 'calculadora' && window.LLV_CALC) LLV_CALC.salir(); S.sec = sec; S.form = null; document.body.classList.remove('pt-menu'); if (push) history.pushState(null, '', '#' + sec); pintar(); const m = document.getElementById('ptmain'); m && m.focus({preventScroll: true}); window.scrollTo(0, 0); }
PT.ir = ir;
/* «Cargar vehículo» desde una solicitud: al guardar, vuelve a la solicitud */
PT.nuevoVeh = expId => { S.volverExp = expId || null; S.sec = 'flota'; S.form = nuevoForm(); history.pushState(null, '', '#flota/nuevo'); pintar(); window.scrollTo(0, 0); };

/* ---------- datos derivados ---------- */
const liq = e => (e.resumen || {}).liq || null;
function balance() { const porPagar = [], pagado = [];
  S.exps.forEach(e => { const l = liq(e); if (!l) return; (l.estado === 'PAGADO' ? pagado : porPagar).push({e, l}); });
  const suma = a => a.reduce((s, x) => s + (+x.l.monto || 0), 0);
  return {porPagar, pagado, totPorPagar: suma(porPagar), totPagado: suma(pagado)}; }
const cuenta = () => { const c = {}; S.veh.forEach(v => { const g = grupoEst(v.estado); c[g] = (c[g] || 0) + 1; }); c.ALL = S.veh.length; return c; };
const tareasAliado = () => S.exps.reduce((n, e) => n + Object.values((e.resumen || {}).tareas || {}).filter(t => t.r === 'ALIADO' && VT.ABIERTA(t.e)).length, 0);

/* ---------- pintado ---------- */
function pintarSide() {
  const side = document.getElementById('ptside'); if (!side || !S) return;
  const c = cuenta(), nn = S.notif.filter(n => !n.leida).length, tt = tareasAliado();
  let it = [['panel', 'Panel', 'panel', 0], ['solicitudes', 'Solicitudes', 'sol', tt], ['flota', 'Mi flota', 'car', c.OBSERVADO || 0], ['balance', 'Balance y ventas', 'bal', 0], ['calculadora', 'Calculadora', 'calc', 0], ['propuestas', 'Mis propuestas', 'prop', 0], ['perfil', 'Mi concesionario', 'org', 0], ['equipo', 'Mi equipo', 'team', S.inv.filter(x => x.estado === 'PENDIENTE' && !S.equipo.some(m => (m.email || '').toLowerCase() === x.id)).length], ['notif', 'Notificaciones', 'bell', nn]];
  if (S.asesor) it = it.filter(x => x[0] !== 'balance' && x[0] !== 'equipo');
  if (S.bo && !S.adm) it.push(['backoffice', 'Cambiar de cuenta', 'lock', 0]);
  const org = S.org || {};
  side.innerHTML = `<div class="pt-brand"><div class="pt-id"><img class="pt-logo" src="/centro-gestion/logo.png" alt="Llévatelo"><span class="pt-tag">Plataforma de Aliados</span></div><button class="pt-close" id="ptclose" aria-label="Cerrar menú">${I('x')}</button></div>
    <nav class="pt-nav">${it.map(([k, t, ic, n]) => `<button class="pt-item${S.sec === k ? ' on' : ''}" data-ptsec="${k}" aria-current="${S.sec === k ? 'page' : 'false'}">${I(ic)}<span>${t}</span>${n ? `<b class="pt-badge${k === 'flota' ? ' red' : ''}">${n}</b>` : ''}</button>`).join('')}</nav>
    <div class="pt-org"><div class="pt-av">${org.logoUrl ? `<img src="${esc(org.logoUrl)}" alt="">` : esc((S.dealer.nombre || '?').slice(0, 2).toUpperCase())}</div><div class="pt-orgt"><b>${esc(S.dealer.nombre || '')}</b><small>${S.asesor ? 'Asesor: ' + esc(S.miNombre || S.email) : esc(org.tipo === 'A' ? 'Aliado Tipo A · Nuevos y usados' : 'Aliado Tipo B · Usados multimarca')}</small></div><button class="pt-out" id="ptsalir" title="${S.adm ? 'Cambiar de cuenta' : 'Cerrar sesión'}" aria-label="${S.adm ? 'Cambiar de cuenta' : 'Cerrar sesión'}">${I('out')}</button></div>`;
}
/* Conservar los formularios y sus eventos antes de reemplazar el contenido de ptmain. */
function devolverVistas(actual = null) {
  const home = document.querySelector('main.wrap');
  if (!home) return;
  for (const id of ['v-sim', 'v-mis']) {
    const v = document.getElementById(id);
    if (v && v !== actual && !home.contains(v)) { v.hidden = true; home.appendChild(v); }
  }
}
// Una suscripción rechazada termina en Firebase. Un remonte vuelve a consultar
// con la MISMA sesión y alcance; no cambia permisos ni muestra datos de caché.
function montarSolicitudes(el, opciones) {
  if (limpiarSolicitudes) limpiarSolicitudes();
  const sesion = S;
  let viva = true, intento = 0, espera = null, observador;
  const vigente = () => viva && S === sesion && S.sec === 'solicitudes' && el.isConnected;
  function mostrarError() {
    if (!vigente() || espera !== null || el.querySelector('[data-pt-reintentar]')) return;
    VTUI.desmontar();
    if (intento === 0) {
      intento++;
      el.innerHTML = '<div class="vtload" role="status">Reconectando las solicitudes…</div>';
      espera = setTimeout(() => { espera = null; arrancar(); }, 1200);
      return;
    }
    el.innerHTML = '<div class="vtempty" role="alert"><b>No se pudieron cargar las solicitudes</b><p>No fue posible consultar la bandeja. Reintenta; si el problema continúa, solicita que revisen el acceso de tu cuenta.</p><button type="button" class="pt-btn sec" data-pt-reintentar>Reintentar</button></div>';
    el.querySelector('[data-pt-reintentar]').addEventListener('click', () => { if (vigente()) { intento = 0; arrancar(); } }, {once:true});
  }
  function arrancar() {
    if (!vigente()) return;
    Promise.resolve(VTUI.montar(el, opciones)).catch(mostrarError);
  }
  observador = new MutationObserver(() => {
    if (vigente() && el.querySelector('.vtempty > b')?.textContent === 'Ventas no está disponible') mostrarError();
  });
  observador.observe(el, {childList:true,subtree:true});
  limpiarSolicitudes = () => { viva = false; if (espera !== null) clearTimeout(espera); observador.disconnect(); limpiarSolicitudes = null; };
  arrancar();
}
function pintar() {
  if (!S) return; pintarSide();
  const m = document.getElementById('ptmain'); if (!m) return;
  /* la calculadora y las propuestas son vistas existentes de la página: se mueven aquí */
  const v = S.sec === 'calculadora' ? document.getElementById('v-sim') : S.sec === 'propuestas' ? document.getElementById('v-mis') : null;
  devolverVistas(v);
  if (S.sec !== 'solicitudes' && window.VTUI && m.querySelector('#ptvt')) { if (limpiarSolicitudes) limpiarSolicitudes(); VTUI.desmontar(); }
  if (v) {
    if (!m.contains(v)) { m.innerHTML = head(S.sec === 'calculadora' ? 'Calculadora' : 'Mis propuestas', S.sec === 'calculadora' ? 'Simula el financiamiento: precio del vehículo, lo que tiene el cliente y el plazo.' : 'Las propuestas que guardaste y en qué estado va cada una.'); m.appendChild(v); }
    S.go && S.go(S.sec === 'calculadora' ? 'v-sim' : 'v-mis'); return;
  }
  if (S.sec === 'solicitudes') { if (!m.querySelector('#ptvt')) { m.innerHTML = head('Solicitudes de financiamiento', 'Registra a tus clientes, carga sus recaudos y sigue cada solicitud hasta la entrega. El equipo de Llévatelo las recibe al instante.', `<button class="pt-btn" data-ptnuevasol>${I('plus')}Nueva solicitud</button>`) + '<div class="pt-card"><div id="ptvt"></div></div>';
      montarSolicitudes(document.getElementById('ptvt'), {modo: 'aliado', firebase: fb, vista: 'exps', vistas: ['tareas', 'exps'], actor: {tipo: 'aliado', uid: S.uid, yo: S.yo, asesor: S.asesor, miNombre: S.miNombre || S.dealer.contacto || '', email: S.email, nombre: S.miNombre || S.dealer.contacto || S.dealer.nombre || '', roles: ['ALIADO'], org: {nombre: S.dealer.nombre, email: S.orgEmail}}}); }
    return; }
  const a = document.activeElement, aid = a && a.id, pos = a && a.selectionStart;
  m.innerHTML = S.sec === 'flota' ? (S.form ? vFormVeh() : vFlota()) : S.sec === 'balance' ? vBalance() : S.sec === 'perfil' ? vPerfil() : S.sec === 'equipo' ? vEquipo() : S.sec === 'notif' ? vNotif() : vPanel();
  if (aid) { const n = document.getElementById(aid); if (n && n.tagName === 'INPUT' && n.type !== 'file') { n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) {} } }
  if (S.sec === 'flota' && !S.form) cargarMiniaturas();
  if (S.sec === 'flota' && S.form) pintarFotos();
  if (S.sec === 'perfil') cargarRecaudos();
}
const head = (t, sub, extra) => `<div class="pt-head"><div><h1>${esc(t)}</h1>${sub ? `<p>${esc(sub)}</p>` : ''}</div>${extra || ''}</div>`;
const badge = e => { const [t, c] = PT.EST[e || 'BORRADOR'] || [e, 'neutral']; return `<span class="pt-st pt-${c}"><i></i>${esc(t)}</span>`; };

/* ---------- Panel ---------- */
function vPanel() {
  const c = cuenta(), b = balance(), org = S.org || {}, act = (c.PUBLICADO || 0);
  const est = [['PUBLICADO', 'Publicados', 'green'], ['RESERVADO', 'Reservados', 'blue'], ['VENDIDO', 'Vendidos', 'emerald'], ['EN_REVISION', 'Por aprobar', 'amber'], ['OBSERVADO', 'Rechazados', 'red'], ['RETIRADO', 'Retirados', 'muted'], ['BORRADOR', 'Borradores', 'neutral']];
  const tot = S.veh.length || 1, abiertas = tareasAliado();
  const enCurso = S.exps.filter(e => !['CANCELADA', 'RECHAZADA', 'CERRADA_TRASPASO_A_COBRANZA', 'ENTREGADA'].includes((e.resumen || {}).estado)).length;
  return `<section class="pt-hero"><svg class="pt-rib" viewBox="0 0 1200 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path d="M620 340C680 220 820 250 870 170S840 40 920 10s200 40 280 0" fill="none" stroke="#0645CE" stroke-width="54" stroke-linecap="round"/><path d="M830 360c70-90 200-60 250-140s-40-120 30-170" fill="none" stroke="#91D6FA" stroke-opacity=".35" stroke-width="30" stroke-linecap="round"/><path d="M980 380c60-80 170-50 210-120" fill="none" stroke="#5BC77C" stroke-opacity=".6" stroke-width="26" stroke-linecap="round"/></svg>
    <div class="pt-herot"><span class="pt-eyebrow">Panel del concesionario · ${esc(org.tipo === 'A' ? 'Aliado Tipo A · Nuevos y usados' : 'Aliado Tipo B · Usados multimarca')}</span><h1>Hola, ${esc(S.dealer.nombre || '')}</h1><p>Monitorea tu flota, tus solicitudes de financiamiento y tu balance desde un solo lugar.</p>
    <div class="pt-heroa"><button class="pt-btn white" data-ptnew>${I('plus')}Cargar vehículo</button><button class="pt-btn glass" data-ptnuevasol>${I('sol')}Nueva solicitud</button><button class="pt-btn glass" data-ptsec="calculadora">${I('calc')}Calculadora</button></div></div></section>
    <section class="pt-metrics">
      <div class="pt-metric"><span class="pt-mi amber">${I('clock')}</span><small>Por pagar por Llévatelo</small><b>${money(b.totPorPagar)}</b><span>${b.porPagar.length} vehículo(s) vendidos pendientes de pago</span></div>
      <div class="pt-metric"><span class="pt-mi green">${I('check')}</span><small>Total pagado por Llévatelo</small><b>${money(b.totPagado)}</b><span>${b.pagado.length} vehículo(s) liquidados y pagados</span></div>
      <div class="pt-metric"><span class="pt-mi blue">${I('car')}</span><small>Flota registrada</small><b>${S.veh.length}</b><span>${act} publicada(s) activamente</span></div>
      <button class="pt-metric" data-ptsec="solicitudes"><span class="pt-mi blue">${I('sol')}</span><small>Solicitudes en curso</small><b>${enCurso}</b><span>${abiertas ? abiertas + ' tarea(s) esperan por ti' : 'Nada pendiente de tu lado'}</span></button>
    </section>
    <section class="pt-card"><div class="pt-ch"><div><h2>Estatus de tu flota en tiempo real</h2><p>Desde la carga hasta la venta o el retiro</p></div><button class="pt-link" data-ptsec="flota">Ver inventario completo</button></div>
      <div class="pt-bar">${est.map(([k, t, col]) => c[k] ? `<i class="pt-${col}" style="flex:${c[k]}" title="${t}: ${c[k]}"></i>` : '').join('') || '<i class="pt-neutral" style="flex:1"></i>'}</div>
      <div class="pt-fleet">${est.map(([k, t, col]) => `<button class="pt-fc" data-pttab="${k}"><span class="pt-dot pt-${col}"></span><b>${c[k] || 0}</b><small>${t}</small></button>`).join('')}</div></section>
    ${(c.RESERVADO ? `<div class="pt-alert info">${I('clock')}<div><b>Tienes ${c.RESERVADO} vehículo(s) reservado(s)</b><p>Están vinculados a una solicitud en curso con Llévatelo.</p></div><button class="pt-btn sm sec" data-pttab="RESERVADO">Ver reservados</button></div>` : '')
    + (c.OBSERVADO ? `<div class="pt-alert danger">${I('alert')}<div><b>${c.OBSERVADO} vehículo(s) rechazado(s)</b><p>Revisa el motivo indicado por Llévatelo, corrige los datos o fotos y vuelve a enviarlo a aprobación.</p></div><button class="pt-btn sm sec" data-pttab="OBSERVADO">Revisar rechazados</button></div>` : '')
    + (c.EN_REVISION ? `<div class="pt-alert warn">${I('clock')}<div><b>${c.EN_REVISION} vehículo(s) en cola de aprobación</b><p>El equipo de Llévatelo valida fotos, documentos y precio en un máximo de 24 horas.</p></div></div>` : '')
    + `<div class="pt-alert">${I('check')}<div><b>Cómo funciona</b><p>Los vehículos que cargas pasan por la aprobación de Llévatelo (máximo 24 h). Las solicitudes de financiamiento llegan al equipo de Llévatelo apenas las envías y te avisamos por correo cada paso.</p></div></div>`}`;
}

/* ---------- Mi flota ---------- */
function vFlota() {
  const c = cuenta(); let xs = S.veh.slice(); if (S.tab !== 'ALL') xs = xs.filter(v => grupoEst(v.estado) === S.tab);
  const q = norm(S.q); if (q) xs = xs.filter(v => norm([v.marca, v.modelo, v.version, v.anio, v.placa].join(' ')).includes(q));
  xs.sort((a, b) => String(b.actualizado || b.creado || '').localeCompare(String(a.actualizado || a.creado || '')));
  return head('Mi flota de vehículos', 'Gestiona tus anuncios. Todos los vehículos pasan por la aprobación de Llévatelo (máximo 24 h) antes de publicarse.', `<button class="pt-btn" data-ptnew>${I('plus')}Cargar vehículo</button>`)
    + `<div class="pt-tabs" role="tablist">${PT.TABS.map(([k, t]) => `<button role="tab" aria-selected="${S.tab === k}" data-pttab="${k}">${t}<span>${c[k] || 0}</span></button>`).join('')}</div>
    <div class="pt-bar2"><label class="pt-search">${I('search')}<input id="ptq" type="search" placeholder="Buscar por marca, modelo, versión, placa o año" value="${esc(S.q)}" autocomplete="off"></label></div>`
    + (S.cargando ? '<div class="pt-empty">Cargando tu inventario…</div>' : !xs.length ? `<div class="pt-empty"><span class="pt-ei">${I('car')}</span><b>No hay vehículos en esta vista</b><p>Carga tu primera unidad o cambia el filtro.</p><button class="pt-btn" data-ptnew>${I('plus')}Cargar vehículo</button></div>`
    : `<div class="pt-vlist">${xs.map(tarjetaVeh).join('')}</div>`);
}
function tarjetaVeh(v) {
  const p = PT.precio(v.precio, v.modalidad, v.margenPct), e = v.estado || 'BORRADOR', fotos = (v.fotos || []).filter(Boolean);
  let strip = '';
  if (e === 'EN_REVISION') { const h = v.enviadoEn ? (Date.now() - Date.parse(v.enviadoEn)) / 36e5 : 0; strip = h > 24 ? `<div class="pt-strip red">${I('clock')}En lista de aprobación · SLA de 24 h excedido (${Math.floor(h)} h)</div>` : `<div class="pt-strip amber">${I('clock')}En lista de aprobación de Llévatelo · ${Math.max(0, Math.ceil(24 - h))} h restantes</div>`; }
  if (e === 'OBSERVADO') strip = `<div class="pt-strip red">${I('alert')}<span><b>Motivo del rechazo:</b> ${esc(v.obs || 'Revisa las fotos y los datos.')}</span></div>`;
  if (e === 'RESERVADO') strip = `<div class="pt-strip blue">${I('lock')}Reservado para la solicitud ${esc(v.expId || '')}. No se puede editar mientras la operación esté activa.</div>`;
  const bloqueado = !!v.expId && !['VENDIDO'].includes(e);
  const acts = [];
  if (!bloqueado && ['BORRADOR', 'OBSERVADO', 'PUBLICADO', 'APROBADO', 'EN_REVISION', 'RETIRADO'].includes(e)) acts.push(`<button class="pt-btn sm sec" data-ptedit="${esc(v.id)}">${I('edit')}${e === 'OBSERVADO' ? 'Corregir y reenviar' : e === 'RETIRADO' ? 'Reactivar' : 'Editar'}</button>`);
  if (!bloqueado && ['PUBLICADO', 'APROBADO', 'EN_REVISION'].includes(e)) acts.push(`<button class="pt-btn sm ghost" data-ptret="${esc(v.id)}">${I('arch')}Retirar</button>`);
  if (e === 'BORRADOR') acts.push(`<button class="pt-btn sm ghost" data-ptret="${esc(v.id)}">${I('x')}Descartar borrador</button>`);
  return `<article class="pt-veh"><div class="pt-thumb" data-ptthumb="${esc(fotos[0] || '')}">${fotos.length ? '' : I('cam')}<span class="pt-pc">${fotos.length} foto${fotos.length === 1 ? '' : 's'}</span></div>
    <div class="pt-vb"><div class="pt-vt"><div><h3>${esc([v.marca, v.modelo].filter(Boolean).join(' ') || 'Vehículo sin nombre')}</h3><p>${esc(v.version || '')}</p></div>${badge(e)}</div>
      <div class="pt-chips">${[v.condicion === 'NUEVO' ? '0 km' : 'Usado', v.anio, v.km != null && v.condicion !== 'NUEVO' ? (+v.km).toLocaleString('es-VE') + ' km' : '', v.color, v.placa ? 'Placa ' + v.placa : '', v.condicion === 'NUEVO' && v.stock ? v.stock + ' en stock' : '', (v.ubicacion || {}).ciudad].filter(Boolean).map(x => `<span>${esc(x)}</span>`).join('')}</div>
      <div class="pt-price"><div><small>Precio publicado web</small><b>${money(p.web)}</b></div><div><small>Recibes</small><b class="g">${money(p.recibe)}</b></div></div>
      ${strip}${acts.length ? `<div class="pt-acts">${acts.join('')}</div>` : ''}</div></article>`;
}
async function cargarMiniaturas() { for (const el of document.querySelectorAll('[data-ptthumb]')) { const p = el.dataset.ptthumb; if (!p) continue;
  try { const u = fotoCache[p] || (fotoCache[p] = await VT.verFoto(p)); el.style.backgroundImage = `url("${u}")`; el.classList.add('img'); } catch (e) {} } }

/* ---------- Cargar / editar vehículo ---------- */
function nuevoForm(v) { v = v ? JSON.parse(JSON.stringify(v)) : {condicion: '', modalidad: (S.org || {}).modalidad || 'INCLUIDO', fotos: [], variantes: [{color: '', colorInt: '', stock: 1}], ubicacion: {ciudad: (S.org || {}).ciudad || '', direccion: (S.org || {}).direccion || S.dealer.direccion || ''}, docs: {}};
  v.fotos = (v.fotos || []).slice(); while (v.fotos.length < PT.MIN_FOTOS) v.fotos.push(''); v.variantes = v.variantes && v.variantes.length ? v.variantes : [{color: v.color || '', colorInt: '', stock: v.stock || 1}];
  return {v, nuevas: {}, docsNuevos: {}, err: ''}; }
function vFormVeh() {
  const F = S.form, v = F.v, org = S.org || {}, pct = 3, tipoA = org.tipo === 'A';
  const p = PT.precio(v.precio, v.modalidad || 'INCLUIDO', pct), anio = new Date().getFullYear() + 1;
  const sel = (n, op, val, ph) => `<select id="pf_${n}" data-pf="${n}"><option value="">${esc(ph || 'Selecciona')}</option>${op.map(o => `<option${String(o) === String(val) ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
  const inp = (n, val, o = {}) => `<input id="pf_${n}" data-pf="${n}" value="${esc(val == null ? '' : val)}"${o.t ? ` type="${o.t}"` : ''}${o.ph ? ` placeholder="${esc(o.ph)}"` : ''}${o.list ? ` list="${o.list}"` : ''}${o.step ? ` step="${o.step}"` : ''} autocomplete="off">`;
  const L = (t, html, o = {}) => `<label class="pt-f${o.w ? ' w' : ''}"><span>${t}${o.req ? ' <i>*</i>' : ''}</span>${html}${o.h ? `<small>${o.h}</small>` : ''}</label>`;
  const docsReq = v.condicion === 'NUEVO' ? [['ORIGEN', 'Certificado de origen'], ['FACTURA', 'Factura']] : [['TITULO', 'Título de propiedad'], ['REGISTRO', 'Certificado de registro']];
  const varTabla = v.condicion === 'NUEVO' ? `<div class="pt-sec"><h3>Variantes de color y stock</h3><p class="pt-mut">Un mismo modelo 0 km en varios colores: indica cuántas unidades tienes de cada uno.</p>
    <div class="pt-vars">${v.variantes.map((x, i) => `<div class="pt-var">${L('Color', sel('var_color_' + i, PT.COLORES, x.color), {req: true})}${L('Color interior', inp('var_int_' + i, x.colorInt, {ph: 'Opcional'}))}${L('Cantidad en stock', inp('var_stock_' + i, x.stock, {t: 'number'}), {req: true})}${v.variantes.length > 1 ? `<button type="button" class="pt-btn sm ghost" data-ptvardel="${i}" aria-label="Quitar variante">${I('x')}</button>` : ''}</div>`).join('')}</div>
    <button type="button" class="pt-btn sm sec" data-ptvaradd>${I('plus')}Agregar color</button></div>` : '';
  return `<div class="pt-head"><div><button class="pt-link back" data-ptsec="flota">${I('back')}Volver a Mi flota</button><h1>${v.id ? 'Editar vehículo' : 'Cargar nuevo vehículo'}</h1><p>Completa los datos, las fotografías y los documentos legales. El anuncio pasa a la lista de aprobación de Llévatelo (máximo 24 h).</p></div></div>
    ${v.estado === 'OBSERVADO' && v.obs ? `<div class="pt-alert danger">${I('alert')}<div><b>Motivo del rechazo anterior</b><p>${esc(v.obs)}</p></div></div>` : ''}
    <form id="ptvf" class="pt-form" novalidate>
    <section class="pt-card"><h2>1. Identificación y precio</h2>
      <div class="pt-cond"><span>Condición <i>*</i></span><label class="pt-radio${v.condicion === 'USADO' ? ' on' : ''}"><input type="radio" name="cond" value="USADO"${v.condicion === 'USADO' ? ' checked' : ''}><b>Usado</b><small>Cualquier aliado</small></label>
        <label class="pt-radio${v.condicion === 'NUEVO' ? ' on' : ''}${tipoA ? '' : ' off'}"><input type="radio" name="cond" value="NUEVO"${v.condicion === 'NUEVO' ? ' checked' : ''}${tipoA ? '' : ' disabled'}><b>Nuevo (0 km)</b><small>Solo aliados Tipo A</small></label></div>
      <div class="pt-g">${L('Marca', sel('marca', PT.MARCAS, v.marca, 'Selecciona una marca'), {req: true})}${L('Modelo', inp('modelo', v.modelo, {list: 'ptmods', ph: v.marca ? 'Escribe o elige' : 'Primero elige la marca'}) + `<datalist id="ptmods">${(PT.MODELOS[v.marca] || []).map(m => `<option value="${esc(m)}">`).join('')}</datalist>`, {req: true})}
        ${L('Versión / nombre comercial', inp('version', v.version, {ph: 'Ej. 2.0 XEi Automático'}), {req: true})}${L('Año', sel('anio', Array.from({length: anio - 1989}, (_, i) => anio - i), v.anio), {req: true})}
        ${v.condicion === 'NUEVO' ? '' : L('Kilometraje', inp('km', v.km, {t: 'number', ph: 'Ej. 45000'}), {req: true}) + L('Color', sel('color', PT.COLORES, v.color), {req: true}) + L('Placa', inp('placa', v.placa, {ph: 'Ej. AB123CD'}), {req: true})}
        ${L('Combustible', sel('combustible', ['Gasolina', 'Diésel', 'Híbrido', 'Eléctrico', 'Gas (GNV)'], v.combustible), {req: true})}${L('Transmisión', sel('transmision', ['Automática', 'Manual', 'CVT'], v.transmision), {req: true})}
        ${L('Motor', inp('motor', v.motor, {ph: 'Ej. 2.0L 4 cilindros'}), {req: true})}${L('Serial de carrocería (VIN)', inp('vin', v.vin, {ph: 'Opcional'}))}${L('Precio de venta (USD)', inp('precio', v.precio, {t: 'number', step: '0.01', ph: 'Ej. 18000'}), {req: true})}</div>
      <div class="pt-margin"><div class="pt-mh"><b>Comisión de Llévatelo</b><span class="pt-pill">${pct}%</span></div>
        <div class="pt-modes"><label class="pt-mode${(v.modalidad || 'INCLUIDO') === 'INCLUIDO' ? ' on' : ''}"><input type="radio" name="modalidad" value="INCLUIDO"${(v.modalidad || 'INCLUIDO') === 'INCLUIDO' ? ' checked' : ''}><b>Incluida en mi precio</b><small>El precio que colocaste ya incluye el ${pct}% de Llévatelo.</small></label>
          <label class="pt-mode${v.modalidad === 'SUMAR' ? ' on' : ''}"><input type="radio" name="modalidad" value="SUMAR"${v.modalidad === 'SUMAR' ? ' checked' : ''}><b>Sumar ${pct}% a mi precio</b><small>Llévatelo suma su comisión para publicarlo en la web.</small></label></div>
        <div class="pt-prev"><div><small>Precio publicado en web</small><b>${money(p.web)}</b></div><div><small>Comisión Llévatelo (${pct}%)</small><b>${money(p.ganancia)}</b></div><div><small>Recibes al venderse</small><b class="g">${money(p.recibe)}</b></div></div></div>
      <label class="pt-f w"><span>Descripción para el catálogo</span><textarea id="pf_desc" data-pf="desc" rows="3" maxlength="1200" placeholder="Equipamiento, estado, mantenimiento al día, único dueño…">${esc(v.desc || '')}</textarea></label>
      ${varTabla}</section>
    <section class="pt-card"><h2>2. Ubicación física del vehículo</h2><p class="pt-mut">Ciudad y dirección exacta del local donde está el carro. Seguros y el GPS se coordinan con este dato.</p>
      <div class="pt-g">${L('Ciudad', sel('ciudad', PT.CIUDADES, (v.ubicacion || {}).ciudad), {req: true})}${L('Dirección del local', inp('direccion', (v.ubicacion || {}).direccion, {ph: 'Av. principal, edificio, local'}), {req: true, w: true})}
        ${L('Persona de contacto', inp('contacto', (v.ubicacion || {}).contacto || S.dealer.contacto))}${L('Teléfono de contacto', inp('telefono', (v.ubicacion || {}).telefono || S.dealer.telefono, {t: 'tel'}))}</div></section>
    <section class="pt-card"><div class="pt-ch"><div><h2>3. Fotografías del vehículo <i class="req">*</i></h2><p class="pt-mut">Mínimo ${PT.MIN_FOTOS} fotos claras y hasta ${PT.MAX_FOTOS}. Toca un espacio para colocar la foto exactamente en esa posición. JPG, PNG o WEBP de hasta ${VT.MAX_MB} MB.</p></div><span class="pt-counter" id="ptfc"></span></div>
      <label class="pt-drop">${I('cam')}<b>Haz clic o arrastra tus fotos aquí</b><small>La carga múltiple llena los espacios vacíos en orden</small><input type="file" id="ptmulti" accept="image/jpeg,image/png,image/webp" multiple></label>
      <div class="pt-fotos" id="ptfotos"></div></section>
    ${v.condicion !== 'NUEVO' ? `<section class="pt-card"><h2>4. Propietario del vehículo</h2><p class="pt-mut">Quien aparece en el título. Lo necesita Legal para el traspaso cuando el carro se vende con financiamiento.</p>
      <div class="pt-g">${L('Tipo', sel('vtipo', ['Persona natural', 'Persona jurídica'], ((v.vendedor || {}).tipo === 'juridica' ? 'Persona jurídica' : (v.vendedor || {}).tipo === 'natural' ? 'Persona natural' : '')))}${L('Nombre o razón social', inp('vnombre', (v.vendedor || {}).nombre))}${L('Cédula o RIF', inp('vdoc', (v.vendedor || {}).doc))}${L('Correo', inp('vemail', (v.vendedor || {}).email, {t: 'email'}))}${L('Teléfono', inp('vtel', (v.vendedor || {}).telefono, {t: 'tel'}))}</div></section>` : ''}
    <section class="pt-card"><h2>${v.condicion !== 'NUEVO' ? '5' : '4'}. Documentación legal <i class="req">*</i></h2><p class="pt-mut">PDF, JPG o PNG de hasta ${VT.MAX_MB} MB cada uno.</p>
      <div class="pt-docs">${docsReq.map(([k, t]) => { const ya = (v.docs || {})[k], nuevo = F.docsNuevos[k]; return `<label class="pt-doc${ya || nuevo ? ' ok' : ''}">${I(ya || nuevo ? 'check' : 'up')}<span><b>${t}</b><small>${nuevo ? esc(nuevo.name) : ya ? 'Cargado · ' + esc(ya.nombre || '') : 'Subir archivo'}</small></span><input type="file" data-ptdoc="${k}" accept="application/pdf,image/jpeg,image/png"></label>`; }).join('')}</div></section>
    <p class="pt-err" id="pterr" role="alert"${F.err ? '' : ' hidden'}>${esc(F.err)}</p>
    <div class="pt-formfoot"><button type="button" class="pt-btn ghost" data-ptsec="flota">Cancelar</button><button type="button" class="pt-btn sec" data-ptsave="borrador">Guardar borrador</button><button type="submit" class="pt-btn">${I('send')}Enviar a aprobación (24 h)</button></div></form>`;
}
function leerForm() { const v = S.form.v, f = document.getElementById('ptvf'); if (!f) return;
  f.querySelectorAll('[data-pf]').forEach(el => { const k = el.dataset.pf, val = el.value.trim();
    if (k === 'ciudad' || k === 'direccion' || k === 'contacto' || k === 'telefono') { v.ubicacion = v.ubicacion || {}; v.ubicacion[k] = val; }
    else if (/^var_/.test(k)) { const [, c, i] = k.match(/^var_(\w+?)_(\d+)$/) || []; if (c != null) { const x = v.variantes[+i]; if (x) x[c === 'int' ? 'colorInt' : c] = c === 'stock' ? (num(val) || 0) : val; } }
    else if (/^v(tipo|nombre|doc|email|tel)$/.test(k)) { v.vendedor = v.vendedor || {}; const m = {vtipo: 'tipo', vnombre: 'nombre', vdoc: 'doc', vemail: 'email', vtel: 'telefono'}[k]; v.vendedor[m] = k === 'vtipo' ? (val === 'Persona jurídica' ? 'juridica' : val ? 'natural' : '') : k === 'vemail' ? val.toLowerCase() : val; }
    else v[k] = ['precio', 'km', 'anio'].includes(k) ? num(val) : val; });
  const c = f.querySelector('input[name=cond]:checked'); if (c) v.condicion = c.value; const m = f.querySelector('input[name=modalidad]:checked'); if (m) v.modalidad = m.value;
  if (v.condicion === 'NUEVO') { v.color = (v.variantes[0] || {}).color || ''; v.stock = v.variantes.reduce((s, x) => s + (+x.stock || 0), 0); v.km = 0; }
}
function pintarFotos() { const box = document.getElementById('ptfotos'); if (!box) return; const F = S.form, v = F.v;
  const n = v.fotos.length; box.innerHTML = v.fotos.map((p, i) => { const nueva = F.nuevas[i], url = nueva ? nueva.url : p ? fotoCache[p] : '';
    return `<div class="pt-slot${url || p ? ' has' : ''}" data-ptslot="${i}" style="${url ? `background-image:url('${url}')` : ''}"><span class="pt-sl">${i + 1}. ${esc(PT.SLOTS[i] || 'Adicional')}</span>${url || p ? `<button type="button" class="pt-sx" data-ptslotx="${i}" aria-label="Quitar foto">${I('x')}</button>` : `<span class="pt-se">${I('plus')}</span>`}<input type="file" accept="image/jpeg,image/png,image/webp" data-ptslotf="${i}" aria-label="Foto ${i + 1}"></div>`; }).join('')
    + (n < PT.MAX_FOTOS ? `<button type="button" class="pt-slot add" data-ptslotadd>${I('plus')}<span>Agregar espacio</span></button>` : '');
  const cnt = v.fotos.filter((p, i) => p || F.nuevas[i]).length, c = document.getElementById('ptfc'); if (c) { c.textContent = cnt + ' / ' + PT.MIN_FOTOS + ' mínimas'; c.className = 'pt-counter' + (cnt >= PT.MIN_FOTOS ? ' ok' : ''); }
  v.fotos.forEach((p, i) => { if (p && !fotoCache[p] && !F.nuevas[i]) VT.verFoto(p).then(u => { fotoCache[p] = u; const el = box.querySelector(`[data-ptslot="${i}"]`); if (el) el.style.backgroundImage = `url('${u}')`; }).catch(() => {}); }); }
function ponerFoto(i, file) { if (!file) return; if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return aviso('Usa fotos JPG, PNG o WEBP.'); if (file.size > VT.MAX_MB * 1048576) return aviso('La foto pesa más de ' + VT.MAX_MB + ' MB.');
  const F = S.form; if (F.nuevas[i]) URL.revokeObjectURL(F.nuevas[i].url); F.nuevas[i] = {file, url: URL.createObjectURL(file)}; }
async function guardarVeh(enviar) {
  leerForm(); const F = S.form, v = F.v, org = S.org || {}, err = t => { F.err = t; const e = document.getElementById('pterr'); if (e) { e.textContent = t; e.hidden = false; e.scrollIntoView({block: 'center', behavior: 'smooth'}); } };
  if (!v.marca || !v.modelo) return err('Indica marca y modelo.');
  if (enviar) {
    const falta = []; if (!v.condicion) falta.push('condición'); if (!v.version) falta.push('versión'); if (!v.anio) falta.push('año'); if (!(v.precio > 0)) falta.push('precio');
    if (!v.combustible) falta.push('combustible'); if (!v.transmision) falta.push('transmisión'); if (!v.motor) falta.push('motor');
    if (v.condicion === 'USADO') { if (v.km == null) falta.push('kilometraje'); if (!v.color) falta.push('color'); if (!v.placa) falta.push('placa'); }
    if (v.condicion === 'NUEVO' && v.variantes.some(x => !x.color || !(x.stock > 0))) falta.push('color y stock de cada variante');
    if (!(v.ubicacion || {}).ciudad || !(v.ubicacion || {}).direccion) falta.push('ubicación');
    const nf = v.fotos.filter((p, i) => p || F.nuevas[i]).length; if (nf < PT.MIN_FOTOS) falta.push(`fotos (tienes ${nf} de ${PT.MIN_FOTOS})`);
    const dr = v.condicion === 'NUEVO' ? ['ORIGEN', 'FACTURA'] : ['TITULO', 'REGISTRO']; if (dr.some(k => !(v.docs || {})[k] && !F.docsNuevos[k])) falta.push('documentos legales');
    if (falta.length) return err('Para enviar a aprobación falta: ' + falta.join(', ') + '.');
  }
  const btns = document.querySelectorAll('#ptvf button'); btns.forEach(b => b.disabled = true); aviso('Guardando…', true);
  try {
    if (!st && (Object.keys(F.nuevas).length || Object.keys(F.docsNuevos).length)) throw new Error('El almacenamiento de archivos no está disponible.');
    const ref = v.id ? db.collection('vta_veh').doc(v.id) : db.collection('vta_veh').doc(); const id = ref.id;
    const pct = 3, pr = PT.precio(v.precio, v.modalidad || 'INCLUIDO', pct);
    const base = {orgId: S.uid, org: {nombre: S.dealer.nombre || '', email: S.orgEmail}, condicion: v.condicion || '', marca: v.marca, modelo: v.modelo, version: v.version || '', anio: v.anio || null, km: v.condicion === 'NUEVO' ? 0 : (v.km == null ? null : v.km),
      color: v.color || '', placa: (v.placa || '').toUpperCase(), vin: v.vin || '', combustible: v.combustible || '', transmision: v.transmision || '', motor: v.motor || '', precio: v.precio || 0, moneda: 'USD', modalidad: v.modalidad || 'INCLUIDO', margenPct: pct, precioWeb: pr.web, recibe: pr.recibe,
      desc: v.desc || '', variantes: v.condicion === 'NUEVO' ? v.variantes : [], stock: v.condicion === 'NUEVO' ? v.stock : 1, ubicacion: v.ubicacion || {}, vendedor: v.vendedor || {}, actualizado: nowIso()};
    if (!v.id) { base.creado = nowIso(); base.estado = 'BORRADOR'; base.fotos = []; base.docs = {}; await ref.set(base); }
    const fotos = v.fotos.slice();
    for (const [i, x] of Object.entries(F.nuevas)) { const path = 'veh/' + id + '/orig/' + String(+i + 1).padStart(2, '0') + '-' + Date.now() + '-' + x.file.name.replace(/[^\w.\-]+/g, '_').slice(-50);
      await st.ref(path).put(x.file, {contentType: x.file.type}); fotos[+i] = path; }
    const docs = Object.assign({}, v.docs || {});
    for (const [k, file] of Object.entries(F.docsNuevos)) { const path = 'veh/' + id + '/docs/' + k + '-' + Date.now() + '-' + file.name.replace(/[^\w.\-]+/g, '_').slice(-50);
      await st.ref(path).put(file, {contentType: file.type}); docs[k] = {path, nombre: file.name, en: nowIso()}; }
    const fin = Object.assign(base, {fotos: fotos.filter(Boolean), docs});
    if (enviar) Object.assign(fin, {estado: 'EN_REVISION', enviadoEn: nowIso(), obs: ''}); else if (v.id && !['BORRADOR', 'OBSERVADO'].includes(v.estado)) Object.assign(fin, {estado: 'EN_REVISION', enviadoEn: nowIso()});
    await ref.set(fin, {merge: true});
    if (enviar || (v.id && v.estado !== 'BORRADOR')) await db.collection('vta_outbox').add({exp: '', orgId: S.uid, vehId: id, plantilla: 'VEHICULO_REVISION', rol: 'MERCADEO', clave: 'VEH_' + id, para: [], asunto: '[Llévatelo] Vehículo por aprobar: ' + [v.marca, v.modelo, v.anio].join(' ') + ' · ' + (S.dealer.nombre || ''), cuerpo: (S.dealer.nombre || 'Un concesionario') + ' envió a aprobación ' + [v.marca, v.modelo, v.version, v.anio].filter(Boolean).join(' ') + ' por ' + money(pr.web) + ' (precio web).\n\nRevisa fotos, documentos y precio en el Centro de Gestión. El compromiso es responder en máximo 24 horas.\n\nhttps://aliadosllevatelo.com/centro-gestion/', estado: 'PENDIENTE', intentos: 0, error: '', creado: nowIso(), creadoPor: S.email}).catch(() => {});
    Object.values(F.nuevas).forEach(x => URL.revokeObjectURL(x.url));
    S.form = null; aviso(enviar ? 'Vehículo enviado a la lista de aprobación (máximo 24 h).' : 'Borrador guardado.'); S.tab = enviar ? 'EN_REVISION' : 'BORRADOR';
    /* si se cargó desde una solicitud, se vuelve a ella para vincularlo */
    if (S.volverExp) { S.volverExp = null; ir('solicitudes'); return; }
    history.replaceState(null, '', '#flota'); pintar();
  } catch (e) { console.error(e); btns.forEach(b => b.disabled = false); err(e.code === 'permission-denied' ? 'No tienes permiso para guardar este vehículo.' : (e.message || 'No se pudo guardar.')); }
}
async function retirar(id) { const v = S.veh.find(x => x.id === id); if (!v) return;
  const borr = v.estado === 'BORRADOR'; if (!confirm(borr ? '¿Descartar este borrador?' : '¿Retirar este vehículo? Deja de estar disponible para la venta. Puedes reactivarlo después.')) return;
  try { await db.collection('vta_veh').doc(id).set({estado: 'RETIRADO', retiradoEn: nowIso(), actualizado: nowIso()}, {merge: true});
    if (v.publicado) await db.collection('vta_pub').doc(id).delete().catch(() => {});
    aviso(borr ? 'Borrador descartado.' : 'Vehículo retirado.'); } catch (e) { aviso('No se pudo retirar: ' + e.message); } }

/* ---------- Balance y ventas ---------- */
function vBalance() { const b = balance(), q = norm(S.q);
  const filas = b.porPagar.concat(b.pagado).filter(x => !q || norm([x.e.id, (x.e.veh || {}).marca, (x.e.veh || {}).modelo, ((x.e.comprador || {}).nombres || ''), ((x.e.comprador || {}).apellidos || '')].join(' ')).includes(q));
  const cli = e => { const p = e.comprador || {}; return e.tipo === 'juridica' ? p.razonSocial : [p.nombres, p.apellidos].filter(Boolean).join(' '); };
  const totalVendido = S.exps.filter(e => (e.resumen || {}).estado && ['ENTREGADA', 'ENTREGADA_CON_EVIDENCIA_PENDIENTE', 'CERRADA_TRASPASO_A_COBRANZA', 'PENDIENTE_LIBERACION_DE_ENTREGA'].includes(e.resumen.estado));
  return head('Balance y ventas', 'Lo que Llévatelo te debe y lo que ya te pagó por los vehículos vendidos con financiamiento.')
    + `<section class="pt-metrics three"><div class="pt-metric amber"><span class="pt-mi amber">${I('clock')}</span><small>Por pagar por Llévatelo</small><b>${money(b.totPorPagar)}</b><span>${b.porPagar.length} vehículo(s) pendientes de transferencia</span></div>
      <div class="pt-metric green"><span class="pt-mi green">${I('check')}</span><small>Total pagado</small><b>${money(b.totPagado)}</b><span>${b.pagado.length} vehículo(s) ya pagados</span></div>
      <div class="pt-metric"><span class="pt-mi blue">${I('car')}</span><small>Vendidos con Llévatelo</small><b>${totalVendido.length}</b><span>vehículo(s) firmados o entregados</span></div></section>
    <div class="pt-bar2"><label class="pt-search">${I('search')}<input id="ptq" type="search" placeholder="Buscar por vehículo, expediente o cliente" value="${esc(S.q)}" autocomplete="off"></label></div>`
    + (!filas.length ? `<div class="pt-empty"><span class="pt-ei">${I('bal')}</span><b>Sin movimientos todavía</b><p>Cuando alguno de tus vehículos se venda con financiamiento de Llévatelo, aparecerá aquí con su monto por pagar.</p></div>`
    : `<div class="pt-card pad0"><table class="pt-tbl"><thead><tr><th>Expediente</th><th>Vehículo</th><th>Cliente</th><th class="r">Monto a recibir</th><th>Estado</th><th></th></tr></thead><tbody>${filas.map(({e, l}) => `<tr><td data-l="Expediente"><b>${esc(e.id)}</b></td><td data-l="Vehículo">${esc([(e.veh || {}).marca, (e.veh || {}).modelo, (e.veh || {}).anio].filter(Boolean).join(' '))}</td><td data-l="Cliente">${esc(cli(e))}</td><td class="r" data-l="Monto"><b>${money(l.monto)}</b></td>
      <td data-l="Estado">${l.estado === 'PAGADO' ? `<span class="pt-st pt-green"><i></i>Pagado el ${esc(dmy(l.fecha))}</span>${l.ref ? `<small class="pt-mut"> Ref. ${esc(l.ref)}</small>` : ''}` : `<span class="pt-st pt-amber"><i></i>Por pagar</span>`}</td>
      <td>${l.estado === 'PAGADO' ? `<button class="pt-btn sm sec" data-ptcomp="${esc(e.id)}">${I('dl')}Comprobante</button>` : ''}</td></tr>`).join('')}</tbody></table></div>`);
}
async function descargarComp(id) { try { const s = await VT.expRef(id).collection('docs').doc('COMP_LIQ').get(); const x = s.data() || {}; const cur = (x.versiones || []).slice(-1)[0]; if (!cur) throw new Error('No se encontró el comprobante.');
  await VT.descargar(id, 'COMP_LIQ', cur.archivos[0], cur.v); } catch (e) { aviso(e.message); } }

/* ---------- Mi concesionario ---------- */
function vPerfil() { const o = S.org || {}, d = S.dealer || {};
  if (S.asesor) return head('Mi concesionario', 'Eres asesor de este concesionario. Los datos, recaudos y condiciones los administra la cuenta titular.')
    + `<div class="pt-cols"><section class="pt-card"><h2>${esc(d.nombre || '')}</h2><dl class="pt-dl"><div><dt>Razón social</dt><dd>${esc(d.razonSocial || '')}</dd></div><div><dt>RIF</dt><dd>${esc(o.rif || '—')}</dd></div><div><dt>Ciudad</dt><dd>${esc(o.ciudad || '—')}</dd></div><div><dt>Dirección</dt><dd>${esc(o.direccion || d.direccion || '—')}</dd></div><div><dt>Cuenta titular</dt><dd>${esc(d.email || '')}</dd></div></dl></section>
      ${S.adm ? '' : `<form class="pt-card" id="ptpass" novalidate><h2>Mi cuenta</h2><dl class="pt-dl"><div><dt>Asesor</dt><dd>${esc(S.miNombre || '')}</dd></div><div><dt>Correo</dt><dd>${esc(S.email)}</dd></div></dl><div class="pt-g"><label class="pt-f"><span>Contraseña actual</span><input name="actual" type="password" autocomplete="current-password"></label><label class="pt-f"><span>Nueva contraseña</span><input name="nueva" type="password" autocomplete="new-password" minlength="8"></label><label class="pt-f"><span>Confirmar nueva</span><input name="nueva2" type="password" autocomplete="new-password"></label></div><div class="pt-formfoot"><button class="pt-btn sec" type="submit">Cambiar contraseña</button></div></form>`}</div>`;
  return head('Mi concesionario y recaudos', 'Datos de tu concesionario, identidad visual, recaudos corporativos y contraseña de acceso.')
    + `<div class="pt-cols"><div><form class="pt-card" id="ptorg" novalidate><h2>Información e identidad corporativa</h2>
      <div class="pt-g"><label class="pt-f"><span>Razón social</span><input value="${esc(d.razonSocial || '')}" disabled></label><label class="pt-f"><span>Nombre comercial</span><input value="${esc(d.nombre || '')}" disabled></label>
        <label class="pt-f"><span>RIF</span><input name="rif" value="${esc(o.rif || '')}" placeholder="J-12345678-9"${o.rifValidado ? ' disabled' : ''}></label><label class="pt-f"><span>Teléfono de contacto</span><input name="telefono" type="tel" value="${esc(o.telefono || d.telefono || '')}"></label>
        <label class="pt-f"><span>Ciudad principal</span><select name="ciudad"><option value="">Selecciona</option>${PT.CIUDADES.map(c => `<option${c === o.ciudad ? ' selected' : ''}>${esc(c)}</option>`).join('')}</select></label>
        <label class="pt-f"><span>Red social o página web</span><input name="red" value="${esc(o.red || d.red || '')}"></label>
        <label class="pt-f w"><span>Dirección del local</span><input name="direccion" value="${esc(o.direccion || d.direccion || '')}"></label>
        <label class="pt-f w"><span>Ubicación en Google Maps</span><input name="maps" value="${esc(o.maps || '')}" placeholder="https://maps.app.goo.gl/…"><small class="pt-mut">Es la ubicación que usan los instaladores del GPS en cada venta.</small></label>
        <label class="pt-f"><span>Representante legal</span><input name="repNombre" value="${esc(o.repNombre || '')}"></label><label class="pt-f"><span>Cédula del representante</span><input name="repCedula" value="${esc(o.repCedula || '')}"></label>
        <label class="pt-f w"><span>Descripción comercial</span><textarea name="descripcion" rows="3" maxlength="800">${esc(o.descripcion || '')}</textarea></label></div>
      <div class="pt-ids"><label class="pt-idbox"><span class="pt-logoprev">${o.logoUrl ? `<img src="${esc(o.logoUrl)}" alt="Logo">` : 'Sin logo'}</span><span><b>Logo</b><small>JPG, PNG o WEBP · máx. 5 MB</small></span><input type="file" name="logo" accept="image/jpeg,image/png,image/webp"></label>
        <label class="pt-idbox wide"><span class="pt-bannerprev"${o.bannerUrl ? ` style="background-image:url('${esc(o.bannerUrl)}')"` : ''}>${o.bannerUrl ? '' : 'Sin banner'}</span><span><b>Banner</b><small>JPG, PNG o WEBP · máx. 10 MB</small></span><input type="file" name="banner" accept="image/jpeg,image/png,image/webp"></label></div>
      <div class="pt-formfoot"><button class="pt-btn" type="submit">Guardar cambios</button></div></form>
      ${S.adm ? '' : `<form class="pt-card" id="ptpass" novalidate><h2>Seguridad de la cuenta</h2><div class="pt-g"><label class="pt-f"><span>Contraseña actual</span><input name="actual" type="password" autocomplete="current-password"></label><label class="pt-f"><span>Nueva contraseña</span><input name="nueva" type="password" autocomplete="new-password" minlength="8"></label><label class="pt-f"><span>Confirmar nueva</span><input name="nueva2" type="password" autocomplete="new-password"></label></div>
      <div class="pt-formfoot"><button class="pt-btn sec" type="submit">Cambiar contraseña</button></div></form>`}</div>
    <div><section class="pt-card"><h2>Recaudos corporativos</h2><p class="pt-mut">Expediente legal de tu concesionario en Llévatelo. Carga los pendientes o vuelve a subir los que te observen.</p><div id="ptrec" class="pt-recs"><p class="pt-mut">Cargando…</p></div></section>
      <section class="pt-card"><h2>Condiciones con Llévatelo</h2><dl class="pt-dl"><div><dt>Tipo de aliado</dt><dd>${o.tipo === 'A' ? 'Tipo A · Nuevos y usados' : 'Tipo B · Usados multimarca'}</dd></div><div><dt>Comisión de Llévatelo</dt><dd>3% (igual para todos los aliados)</dd></div><div><dt>Correo de acceso</dt><dd>${esc(S.orgEmail)}</dd></div></dl><p class="pt-mut">Estas condiciones las define Llévatelo. Si necesitas cambiarlas, escríbele a tu contacto comercial.</p></section>
      ${vMetodos()}</div></div>`;
}
/* cuentas con las que trabaja el concesionario (Venezuela, EE. UU., Panamá, Zelle, USDT…). Cada cuenta nueva la aprueba Cumplimiento */
/* doble toque para quitar (sin ventanas de confirmación del navegador) */
function confirmarQuitar(b) { if (b.dataset.seguro) return true; b.dataset.seguro = '1'; b.textContent = '¿Seguro?'; setTimeout(() => { if (document.contains(b)) { delete b.dataset.seguro; b.textContent = 'Quitar'; } }, 4000); return false; }
const CTA_TIPOS = ['Cuenta en bolívares (Venezuela)', 'Cuenta en dólares (Venezuela)', 'Cuenta en EE. UU.', 'Cuenta en Panamá', 'Zelle', 'USDT', 'Otra'];
const CTA_EST = {PENDIENTE: ['Por aprobar por Cumplimiento', 'amber'], APROBADA: ['Aprobada', 'green'], RECHAZADA: ['Rechazada', 'red']};
function vMetodos() { const cs = (S.cuentas || []).slice().sort((a, b) => String(a.creado).localeCompare(String(b.creado))), tit = !S.asesor && !S.adm;
  return `<section class="pt-card"><h2>Cuentas para recibir pagos</h2><p class="pt-mut">Las cuentas con las que trabaja tu concesionario: en bolívares o dólares en Venezuela, en EE. UU. o Panamá, Zelle o USDT. Cada cuenta nueva la revisa y aprueba Cumplimiento; cuando está aprobada se puede usar en las ventas.</p>
    <div class="pt-recs">${cs.length ? cs.map(x => { const e = CTA_EST[x.estado] || CTA_EST.PENDIENTE; return `<div class="pt-rec"><div><b>${esc(x.tipo)}${x.banco ? ' · ' + esc(x.banco) : ''}</b><small>${esc([x.titular, x.doc, x.cuenta].filter(Boolean).join(' · '))}</small>${x.estado === 'RECHAZADA' && x.obs ? `<small class="red">${esc(x.obs)}</small>` : ''}</div><span class="pt-st pt-${e[1]}"><i></i>${e[0]}</span>${tit ? `<button class="pt-btn sm sec" type="button" data-ptctadel="${esc(x.id)}">Quitar</button>` : ''}</div>`; }).join('') : '<p class="pt-mut">Todavía no hay cuentas registradas.</p>'}</div>
    ${tit ? `<form id="ptcta" novalidate style="margin-top:14px"><div class="pt-g">
      <label class="pt-f"><span>Tipo de cuenta</span><select name="tipo" required><option value="">Elegir…</option>${CTA_TIPOS.map(t => `<option>${esc(t)}</option>`).join('')}</select></label>
      <label class="pt-f"><span>Banco o red</span><input name="banco" maxlength="80" placeholder="Banesco, Bank of America, Banistmo, TRC20…"></label>
      <label class="pt-f"><span>Titular</span><input name="titular" maxlength="120" required></label>
      <label class="pt-f"><span>Cédula, RIF o ID del titular</span><input name="doc" maxlength="40"></label>
      <label class="pt-f w"><span>Número de cuenta, ABA/SWIFT, correo, teléfono o wallet</span><input name="cuenta" maxlength="200" required></label></div>
      <div class="pt-formfoot"><button class="pt-btn" type="submit">Agregar cuenta</button></div></form>` : '<p class="pt-mut">Las cuentas las registra la cuenta titular del concesionario.</p>'}</section>`; }
async function agregarCuenta(f) { const fd = new FormData(f), g = k => String(fd.get(k) || '').trim();
  if (!g('tipo') || !g('titular') || !g('cuenta')) return aviso('Completa el tipo, el titular y la cuenta.');
  const x = {orgId: S.uid, org: {nombre: (S.dealer || {}).nombre || '', email: S.orgEmail}, tipo: g('tipo'), banco: g('banco'), titular: g('titular'), doc: g('doc'), cuenta: g('cuenta'), estado: 'PENDIENTE', creado: nowIso(), creadoPor: S.email};
  try { await db.collection('vta_cuentas').add(x); f.reset(); aviso('Cuenta registrada. Cumplimiento la revisará y te avisaremos cuando esté aprobada.');
    /* aviso a Cumplimiento */
    try { const cf = VT.config || await VT.cargarConfig(); const para = ((cf.deptEmails || {}).CUMPLIMIENTO || []).filter(Boolean);
      await db.collection('vta_outbox').add({exp: '', orgId: S.uid, plantilla: 'CUENTA_NUEVA', rol: 'CUMPLIMIENTO', clave: 'CTA_' + Date.now(), para, asunto: '[Llévatelo] Cuenta nueva por aprobar - ' + x.org.nombre, cuerpo: x.org.nombre + ' registró una cuenta nueva para recibir pagos: ' + [x.tipo, x.banco, x.titular, x.cuenta].filter(Boolean).join(' · ') + '.\n\nApruébala o recházala en el Centro de Gestión, módulo Cumplimiento:\nhttps://aliadosllevatelo.com/centro-gestion/', estado: para.length ? 'PENDIENTE' : 'SIN_DESTINATARIO', intentos: 0, error: para.length ? '' : 'No hay correo configurado para Cumplimiento', creado: nowIso(), creadoPor: S.email}); } catch (e) {} }
  catch (e) { aviso(e.code === 'permission-denied' ? 'Solo la cuenta titular puede registrar cuentas.' : e.message); } }
async function cargarRecaudos() { const box = document.getElementById('ptrec'); if (!box) return; let docs = {};
  try { const s = await db.collection('vta_org').doc(S.uid).collection('recaudos').get(); s.forEach(d => { docs[d.id] = d.data(); }); } catch (e) {}
  const EST = {CARGADO: ['En revisión', 'amber'], VALIDADO: ['Validado', 'green'], OBSERVADO: ['Observado', 'red']};
  if (!document.getElementById('ptrec')) return;
  box.innerHTML = PT.RECAUDOS.map(([k, t]) => { const x = docs[k], e = x ? EST[x.estado] || EST.CARGADO : null;
    return `<div class="pt-rec"><div><b>${esc(t)}</b>${x ? `<small>${esc(x.nombre || '')} · ${esc(fh(x.en))}</small>` : '<small>Pendiente</small>'}${x && x.estado === 'OBSERVADO' && x.obs ? `<small class="red">${esc(x.obs)}</small>` : ''}</div>${e ? `<span class="pt-st pt-${e[1]}"><i></i>${e[0]}</span>` : ''}<label class="pt-btn sm sec">${I('up')}${x ? 'Re-subir' : 'Subir'}<input type="file" hidden data-ptrec="${k}" accept="application/pdf,image/jpeg,image/png"></label></div>`; }).join(''); }

/* ---------- Mi equipo: subcuentas de asesores ---------- */
function vEquipo() { const act = S.equipo.filter(x => x.estado === 'aprobado'), otros = S.equipo.filter(x => x.estado !== 'aprobado'), pend = S.inv.filter(x => x.estado === 'PENDIENTE' && !S.equipo.some(m => (m.email || '').toLowerCase() === x.id));
  const fila = (m, acc) => `<div class="pt-rec"><div><b>${esc(m.contacto || m.nombre || m.email)}</b><small>${esc(m.email || m.id)}${m.creado && m.creado.toDate ? ' · desde ' + esc(m.creado.toDate().toLocaleDateString('es-VE')) : ''}</small></div>${acc}</div>`;
  return head('Mi equipo', 'Abre una subcuenta para cada asesor con su nombre y su correo. Cada asesor entra con su propia clave, registra sus solicitudes y ve la flota del concesionario; no ve el balance ni los datos de la empresa.', '<button class="pt-btn" data-ptaseadd>' + I('plus') + 'Agregar asesor</button>')
    + `<div class="pt-cols"><div>${S.equipoForm ? `<form class="pt-card" id="ptase" novalidate><h2>Nuevo asesor</h2><div class="pt-g"><label class="pt-f"><span>Nombre y apellido</span><input name="nombre" required maxlength="100" autocomplete="off"></label><label class="pt-f"><span>Correo</span><input name="email" type="email" required maxlength="150" autocomplete="off"></label></div>
        <p class="pt-mut">Le llegará un correo para crear su clave. Si ya tiene cuenta en la plataforma, al entrar verá la invitación para unirse a tu concesionario.</p><div class="pt-formfoot"><button class="pt-btn sec" type="button" data-ptasecancel>Cancelar</button><button class="pt-btn" type="submit">Crear subcuenta</button></div></form>` : ''}
      <section class="pt-card"><h2>Asesores activos (${act.length})</h2><div class="pt-recs">${act.length ? act.map(m => fila(m, `<span class="pt-st pt-green"><i></i>Activo</span><button class="pt-btn sm sec" data-ptasereset="${esc(m.email)}">Reenviar acceso</button><button class="pt-btn sm sec" data-ptaseoff="${esc(m.id)}">Desactivar</button>`)).join('') : '<p class="pt-mut">Todavía no tienes asesores. Agrega a tu equipo para que registre solicitudes con su propia cuenta.</p>'}</div></section>
      ${otros.length ? `<section class="pt-card"><h2>Desactivados</h2><div class="pt-recs">${otros.map(m => fila(m, `<span class="pt-st pt-muted"><i></i>Inactivo</span><button class="pt-btn sm sec" data-ptaseon="${esc(m.id)}">Reactivar</button>`)).join('')}</div></section>` : ''}
      ${pend.length ? `<section class="pt-card"><h2>Invitaciones pendientes</h2><div class="pt-recs">${pend.map(x => fila({nombre: x.nombre, email: x.id}, `<span class="pt-st pt-amber"><i></i>Por aceptar</span><button class="pt-btn sm sec" data-ptinvdel="${esc(x.id)}">Anular</button>`)).join('')}</div></section>` : ''}</div>
      <section class="pt-card"><h2>Cómo funciona</h2><p class="pt-mut">La cuenta titular es la del concesionario: carga el RIF, el contrato y los demás recaudos, define el equipo y ve todas las solicitudes y el balance. Cada asesor ve solo las solicitudes que registra él.</p></section></div>`; }
async function crearAsesor(nombre, email) { email = email.trim().toLowerCase(); nombre = nombre.trim();
  if (!nombre || /\d/.test(nombre)) throw new Error('Escribe el nombre del asesor.'); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('Revisa el correo.');
  if (email === (S.dealer.email || '').toLowerCase()) throw new Error('Ese es el correo de la cuenta titular.');
  await db.collection('vta_inv').doc(email).set({orgId: S.uid, orgNombre: S.dealer.nombre || '', nombre, estado: 'PENDIENTE', por: S.email, en: nowIso()});
  const clave = [...crypto.getRandomValues(new Uint8Array(18))].map(x => x.toString(36)).join('') + 'A1!';
  const r = await VT.crearCuenta(email, clave);
  if (r.existe) return 'Ese correo ya tiene cuenta: cuando entre a la plataforma verá la invitación para unirse a tu concesionario.';
  await db.collection('dealers').doc(r.uid).set({rol: 'asesor', orgId: S.uid, estado: 'aprobado', nombre: S.dealer.nombre || '', razonSocial: S.dealer.razonSocial || '', contacto: nombre, email, telefono: '', creado: firebase.firestore.FieldValue.serverTimestamp(), agregadoPor: S.email});
  await db.collection('vta_inv').doc(email).set({estado: 'ACEPTADA', uid: r.uid, aceptada: nowIso()}, {merge: true});
  try { fb.auth().languageCode = 'es'; await fb.auth().sendPasswordResetEmail(email); } catch (e) {}
  return 'Subcuenta creada. A ' + nombre + ' le llegó un correo para crear su clave.'; }

/* ---------- Notificaciones ---------- */
function vNotif() { const xs = S.notif;
  return head('Notificaciones', 'Aprobación o rechazo de vehículos, reservas, avances de tus solicitudes y pagos de Llévatelo.', xs.some(n => !n.leida) ? '<button class="pt-btn sec" data-ptleer>Marcar todas como leídas</button>' : '')
    + (!xs.length ? `<div class="pt-empty"><span class="pt-ei">${I('bell')}</span><b>Sin notificaciones aún</b><p>Te avisaremos aquí cuando tus vehículos sean aprobados o cuando Llévatelo registre un pago.</p></div>`
    : `<div class="pt-nlist">${xs.map(n => `<button class="pt-notif${n.leida ? '' : ' new'}" data-ptnotif="${esc(n.id)}"><span class="pt-ni ${esc(n.tono || 'blue')}">${I(n.icono || 'bell')}</span><span class="pt-nt"><b>${esc(n.titulo)}</b><small>${esc(n.cuerpo || '')}</small><time>${esc(fh(n.en))}</time></span></button>`).join('')}</div>`); }

/* ---------- utilidades ---------- */
function aviso(t, fijo) { let el = document.getElementById('pttoast'); if (!el) { el = document.createElement('div'); el.id = 'pttoast'; el.className = 'pt-toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
  el.textContent = t; el.classList.add('on'); clearTimeout(aviso.t); if (!fijo) aviso.t = setTimeout(() => el.classList.remove('on'), 3500); }
PT.aviso = aviso;

/* ---------- eventos ---------- */
document.addEventListener('click', async e => { if (!S) return;
  const b = e.target.closest('button, [data-ptslot]'); if (!b || !document.getElementById('pt') || !document.getElementById('pt').contains(b)) return;
  const d = b.dataset;
  if (b.id === 'ptburger') { document.body.classList.add('pt-menu'); return; }
  if (d.ptctadel) { if (!confirmarQuitar(b)) return; try { await db.collection('vta_cuentas').doc(d.ptctadel).delete(); aviso('Cuenta quitada.'); } catch (x) { aviso('No se pudo quitar la cuenta.'); } return; }
  if (b.id === 'ptclose') { document.body.classList.remove('pt-menu'); return; }
  if (b.id === 'ptsalir') { if (S.adm && S.salir) { S.salir(); return; } fb.auth().signOut(); return; }
  if (b.id === 'ptadm') { S.salir && S.salir(); return; }
  if (d.ptsec === 'backoffice') { e.preventDefault(); if (S.bo) S.bo(); return; }
  if (d.ptsec) { e.preventDefault(); ir(d.ptsec); return; }
  if (d.ptnuevasol !== undefined) { e.preventDefault(); nuevaSolicitud(); return; }
  if (d.pttab) { S.tab = d.pttab === 'APROBADO' ? 'PUBLICADO' : d.pttab; if (S.sec !== 'flota') ir('flota'); else pintar(); return; }
  if (d.ptnew !== undefined) { S.sec = 'flota'; S.form = nuevoForm(); history.pushState(null, '', '#flota/nuevo'); pintar(); window.scrollTo(0, 0); return; }
  if (d.ptedit) { const v = S.veh.find(x => x.id === d.ptedit); if (!v) return; S.form = nuevoForm(v); history.pushState(null, '', '#flota/' + v.id); pintar(); window.scrollTo(0, 0); return; }
  if (d.ptret) { retirar(d.ptret); return; }
  if (d.ptsave === 'borrador') { guardarVeh(false); return; }
  if (d.ptvaradd !== undefined) { leerForm(); S.form.v.variantes.push({color: '', colorInt: '', stock: 1}); pintar(); return; }
  if (d.ptvardel !== undefined) { leerForm(); S.form.v.variantes.splice(+d.ptvardel, 1); pintar(); return; }
  if (d.ptslotx !== undefined) { e.preventDefault(); e.stopPropagation(); const i = +d.ptslotx, F = S.form; if (F.nuevas[i]) { URL.revokeObjectURL(F.nuevas[i].url); delete F.nuevas[i]; } F.v.fotos[i] = ''; pintarFotos(); return; }
  if (d.ptslotadd !== undefined) { if (S.form.v.fotos.length < PT.MAX_FOTOS) S.form.v.fotos.push(''); pintarFotos(); return; }
  if (d.ptcomp) { descargarComp(d.ptcomp); return; }
  if (d.ptaseadd !== undefined) { S.equipoForm = true; pintar(); const n = document.querySelector('#ptase [name=nombre]'); n && n.focus(); return; }
  if (d.ptasecancel !== undefined) { S.equipoForm = false; pintar(); return; }
  if (d.ptasereset) { try { fb.auth().languageCode = 'es'; await fb.auth().sendPasswordResetEmail(d.ptasereset); aviso('Le enviamos un correo para crear o cambiar su clave.'); } catch (x) { aviso('No se pudo enviar el correo.'); } return; }
  if (d.ptaseoff || d.ptaseon) { const id = d.ptaseoff || d.ptaseon; try { await db.collection('dealers').doc(id).update({estado: d.ptaseoff ? 'suspendido' : 'aprobado', revisadoPor: fb.auth().currentUser.email, revisadoEn: firebase.firestore.FieldValue.serverTimestamp()}); aviso(d.ptaseoff ? 'Asesor desactivado: ya no puede entrar.' : 'Asesor reactivado.'); } catch (x) { aviso('No se pudo actualizar: ' + x.message); } return; }
  if (d.ptinvdel) { try { await db.collection('vta_inv').doc(d.ptinvdel).delete(); aviso('Invitación anulada.'); } catch (x) { aviso(x.message); } return; }
  if (d.ptleer !== undefined) { for (const n of S.notif.filter(x => !x.leida)) await db.collection('vta_notif').doc(n.id).set({leida: true}, {merge: true}).catch(() => {}); return; }
  if (d.ptnotif) { const n = S.notif.find(x => x.id === d.ptnotif); if (!n) return; if (!n.leida) db.collection('vta_notif').doc(n.id).set({leida: true}, {merge: true}).catch(() => {});
    if (n.exp) { ir('solicitudes'); setTimeout(() => window.VTUI && VTUI.abrir(n.exp), 400); } else if (n.vehId) { S.tab = 'ALL'; ir('flota'); } return; }
});
document.addEventListener('click', e => { if (e.target.id === 'ptbk') document.body.classList.remove('pt-menu'); });
document.addEventListener('input', e => { if (!S) return; if (e.target.id === 'ptq') { S.q = e.target.value; pintar(); }
  if (S.form && e.target.closest && e.target.closest('#ptvf') && ['precio'].includes(e.target.dataset.pf)) { leerForm(); const org = S.org || {}, pct = 3, p = PT.precio(S.form.v.precio, S.form.v.modalidad, pct);
    const pv = document.querySelector('.pt-prev'); if (pv) pv.innerHTML = `<div><small>Precio publicado en web</small><b>${money(p.web)}</b></div><div><small>Comisión Llévatelo (${pct}%)</small><b>${money(p.ganancia)}</b></div><div><small>Recibes al venderse</small><b class="g">${money(p.recibe)}</b></div>`; } });
document.addEventListener('change', async e => { if (!S) return; const t = e.target;
  if (S.form && t.closest && t.closest('#ptvf')) {
    if (t.dataset.ptslotf !== undefined) { ponerFoto(+t.dataset.ptslotf, t.files[0]); pintarFotos(); return; }
    if (t.id === 'ptmulti') { const F = S.form; let i = 0; for (const f of t.files) { while (i < F.v.fotos.length && (F.v.fotos[i] || F.nuevas[i])) i++; if (i >= F.v.fotos.length) { if (F.v.fotos.length >= PT.MAX_FOTOS) break; F.v.fotos.push(''); } ponerFoto(i, f); i++; } t.value = ''; pintarFotos(); return; }
    if (t.dataset.ptdoc) { const f = t.files[0]; if (f) { if (f.size > VT.MAX_MB * 1048576) { aviso('El documento pesa más de ' + VT.MAX_MB + ' MB.'); return; } if (!/^(application\/pdf|image\/(jpeg|png))$/.test(f.type)) { aviso('Usa PDF, JPG o PNG.'); return; } S.form.docsNuevos[t.dataset.ptdoc] = f; } leerForm(); pintar(); return; }
    if (t.name === 'cond' || t.name === 'modalidad' || t.dataset.pf === 'marca') { leerForm(); if (t.dataset.pf === 'marca') S.form.v.modelo = ''; pintar(); return; }
  }
  if (t.dataset.ptrec) { const f = t.files[0]; if (!f || !st) return; if (f.size > VT.MAX_MB * 1048576) return aviso('El archivo pesa más de ' + VT.MAX_MB + ' MB.');
    try { aviso('Subiendo…', true); const path = 'org/' + S.uid + '/recaudos/' + t.dataset.ptrec + '-' + Date.now() + '-' + f.name.replace(/[^\w.\-]+/g, '_').slice(-50); await st.ref(path).put(f, {contentType: f.type});
      await db.collection('vta_org').doc(S.uid).collection('recaudos').doc(t.dataset.ptrec).set({path, nombre: f.name, tipo: f.type, estado: 'CARGADO', obs: '', en: nowIso(), por: S.email});
      aviso('Documento cargado y enviado a revisión.'); cargarRecaudos(); } catch (x) { aviso('No se pudo subir: ' + x.message); } }
});
document.addEventListener('dragover', e => { if (e.target.closest && e.target.closest('.pt-drop')) e.preventDefault(); });
document.addEventListener('drop', e => { const z = e.target.closest && e.target.closest('.pt-drop'); if (!z || !S || !S.form) return; e.preventDefault(); const inp = document.getElementById('ptmulti'); const dt = new DataTransfer(); [...e.dataTransfer.files].forEach(f => dt.items.add(f)); inp.files = dt.files; inp.dispatchEvent(new Event('change', {bubbles: true})); });
document.addEventListener('submit', async e => { if (!S) return; const f = e.target;
  if (f.id === 'ptvf') { e.preventDefault(); guardarVeh(true); return; }
  if (f.id === 'ptase') { e.preventDefault(); const btn = f.querySelector('[type=submit]'); btn.disabled = true; btn.textContent = 'Creando…';
    try { const m = await crearAsesor(f.nombre.value, f.email.value); S.equipoForm = false; pintar(); aviso(m); } catch (x) { btn.disabled = false; btn.textContent = 'Crear subcuenta'; aviso(x.code === 'permission-denied' ? 'No tienes permiso para crear subcuentas.' : x.message); } return; }
  if (f.id === 'ptorg') { e.preventDefault(); const fd = new FormData(f), o = {}; ['rif', 'telefono', 'ciudad', 'red', 'direccion', 'maps', 'repNombre', 'repCedula', 'descripcion'].forEach(k => { if (fd.has(k)) o[k] = String(fd.get(k) || '').trim().slice(0, 800); });
    try { aviso('Guardando…', true);
      for (const k of ['logo', 'banner']) { const file = f.elements[k].files[0]; if (!file) continue; const max = k === 'logo' ? 5 : 10; if (file.size > max * 1048576) throw new Error('El ' + k + ' pesa más de ' + max + ' MB.');
        const path = 'pub/org-' + S.uid + '/' + k + '-' + Date.now() + '.' + (file.type.split('/')[1] || 'jpg'); await st.ref(path).put(file, {contentType: file.type}); o[k + 'Path'] = path; o[k + 'Url'] = VT.urlPublica(path); }
      o.actualizado = nowIso(); await db.collection('vta_org').doc(S.uid).set(o, {merge: true}); aviso('Perfil del concesionario actualizado.'); } catch (x) { aviso(x.message); } return; }
  if (f.id === 'ptcta') { e.preventDefault(); agregarCuenta(f); return; }
  if (f.id === 'ptpass') { e.preventDefault(); const a = f.actual.value, n1 = f.nueva.value, n2 = f.nueva2.value;
    if (n1.length < 8) return aviso('La nueva contraseña debe tener al menos 8 caracteres.'); if (n1 !== n2) return aviso('Las nuevas contraseñas no coinciden.');
    try { const u = fb.auth().currentUser; await u.reauthenticateWithCredential(firebase.auth.EmailAuthProvider.credential(u.email, a)); await u.updatePassword(n1); f.reset(); aviso('Contraseña actualizada.'); }
    catch (x) { aviso(/wrong-password|invalid-credential/.test(x.code || '') ? 'La contraseña actual no es correcta.' : 'No se pudo cambiar la contraseña.'); } return; }
});
})();
