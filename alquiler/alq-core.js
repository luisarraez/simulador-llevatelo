/* Llévatelo · Alquiler — lógica pura, sin acceso a datos ni a la pantalla.
   La usan el Centro de Gestión (navegador) y la revisión contable del servidor (Node).
   Dinero en centavos de US$; comisión en puntos básicos (1500 = 15 %); fechas en ISO, horario de Caracas (UTC-4). */
(function (raiz) {
'use strict';
const A = raiz.ALQC = {};
const DIA = 864e5, VE = 4 * 36e5;
const norm = s => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim().toUpperCase();
const limpio = s => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
A.norm = norm;

/* ---------- Flota: vehículos del inventario en el balance general (pestaña PRINCIPAL, tal como se ve) ---------- */
A.SEC = {listo: 'Listo para la venta', reac: 'En reacondicionamiento', trans: 'En tránsito'};
const ABRE = [[/^INVENTARIO EN REACONDICIONAM/, 'reac'], [/^INVENTARIO LISTO/, 'listo'], [/^INVENTARIO EN TRANSITO/, 'trans']];
const CIERRA = /^(TOTAL|INVENTARIO DE RETAIL|EN REVISION|ACTIVOS|CUENTAS|CAPITAL|DISPONIBLE|VENTAS|CARTERA|ANTICIPOS|OTRAS|DEBEMOS)/;
const fechaIso = s => { s = limpio(s); let m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/); if (m) return m[3] + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0');
  if (/^\d{5}$/.test(s)) return new Date(Date.UTC(1899, 11, 30) + (+s) * DIA).toISOString().slice(0, 10); return ''; };
A.placa = s => { const p = norm(s).replace(/[^A-Z0-9]/g, ''); return /^(?=.*\d)[A-Z0-9]{5,8}$/.test(p) ? p : ''; };
A.flotaDe = V => { const out = [], vistos = {}; let sec = null;
  for (const fila of V || []) { const g = c => limpio(fila && fila[c]); const cab = norm(g(1) || g(2));
    const ab = ABRE.find(([re]) => re.test(cab)); if (ab) { sec = ab[1]; continue; }
    if (cab && CIERRA.test(cab)) { sec = null; continue; }
    if (!sec) continue;
    const marca = g(3), modelo = g(4); if (!modelo || norm(modelo) === 'MODELO') continue;
    const an = g(5).replace(/\D/g, ''), anio = /^(19|20)\d\d$/.test(an) ? +an : null, fecha = fechaIso(g(2)), placa = A.placa(g(6));
    let id = placa || 'SP-' + norm([fecha, marca, modelo].join('-')).replace(/[^A-Z0-9]+/g, '-').slice(0, 60);
    while (vistos[id]) id += '-2'; vistos[id] = 1;
    out.push({id, placa, marca, modelo, anio, sec, fecha}); }
  return out; };
/* Una lectura incompleta de la hoja no debe vaciar la flota */
A.flotaValida = (nueva, previa) => nueva.length > 0 && !(previa && previa.length >= 4 && nueva.length < previa.length / 2);

/* ---------- fechas y liquidación ---------- */
A.localDe = iso => new Date(Date.parse(iso) - VE).toISOString().slice(0, 16);
A.isoDe = local => { if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local || '')) throw new Error('Selecciona fecha y hora de inicio y fin.');
  const t = Date.parse(local + ':00-04:00'); if (!isFinite(t) || A.localDe(new Date(t).toISOString()) !== local) throw new Error('Revisa la fecha y la hora.'); return new Date(t).toISOString(); };
A.hoy = ahora => A.localDe(ahora || new Date().toISOString()).slice(0, 10);
A.masDias = (f, n) => new Date(Date.parse(f + 'T12:00:00Z') + n * DIA).toISOString().slice(0, 10);
A.dias = (ini, fin) => { const d = Date.parse(fin) - Date.parse(ini); if (!isFinite(d) || d < 0) throw new Error('El fin debe ser posterior al inicio.'); return Math.max(1, Math.ceil(d / DIA)); };
A.liq = (ini, fin, tarifa, com) => { if (!Number.isSafeInteger(tarifa) || tarifa <= 0) throw new Error('Indica la tarifa diaria.');
  if (!Number.isInteger(com) || com < 0 || com > 10000) throw new Error('La comisión debe estar entre 0 y 100 %.');
  const dias = A.dias(ini, fin), bruto = dias * tarifa, comision = Math.round(bruto * com / 10000); return {dias, bruto, comision, neto: bruto - comision}; };
/* hist = alquiler que ya se realizó antes de cargarse: se cobra por los días ya facturados (o.dias), no por sus fechas. ajustes = descuentos acordados sobre el neto. */
A.liqD = (dias, tarifa, com) => { if (!Number.isInteger(dias) || dias < 1 || dias > 366) throw new Error('Indica los días cobrados.'); return A.liq('2000-01-01T12:00:00Z', new Date(Date.parse('2000-01-01T12:00:00Z') + dias * DIA).toISOString(), tarifa, com); };
A.liqO = o => { const l = o.hist ? A.liqD(o.dias, o.tarifa, o.com) : A.liq(o.ini, o.fin, o.tarifa, o.com); l.ajuste = (o.ajustes || []).reduce((s, x) => s + x.monto, 0); l.neto -= l.ajuste; return l; };
A.centavos = s => { s = String(s == null ? '' : s).trim().replace(',', '.'); if (!/^\d+(\.\d{0,2})?$/.test(s)) return 0; const n = Math.round(+s * 100); return Number.isSafeInteger(n) ? n : 0; };
A.cruza = (a, b, c, d) => Date.parse(a) < Date.parse(d) && Date.parse(b) > Date.parse(c);
/* Órdenes que ocupan el vehículo en ese horario. Un alquiler en curso ocupa hasta que se confirme la devolución. */
A.choques = (agenda, ini, fin, menos, ahora) => { const t = ahora || new Date().toISOString();
  return Object.entries(agenda || {}).filter(([id, x]) => { if (id === menos) return false;
    const hasta = x.e === 'activa' && Date.parse(x.fin) < Date.parse(t) ? t : x.fin; return A.cruza(x.ini, hasta, ini, fin); }).map(([id, x]) => Object.assign({id}, x)).sort((a, b) => a.ini.localeCompare(b.ini)); };

/* ---------- vehículo: contabilidad + ficha operativa ---------- */
A.EST = {disponible: 'Disponible', alquilado: 'Alquilado', revision: 'En revisión / Detalles', mantenimiento: 'En mantenimiento', transito: 'En tránsito', fuera: 'Fuera de alquiler', baja: 'Fuera del balance'};
A.vehiculos = (flota, fichas) => { const F = Object.fromEntries((fichas || []).map(x => [x.id, x])), out = [];
  const une = (f, op, conta) => { const v = Object.assign({agenda: {}, detalles: [], accesorios: {}, nov: []}, op || {}, f); v.conta = conta; v.estado = A.estado(v, op && op.estadoOp); v.nombre = [v.marca, v.modelo].filter(Boolean).join(' '); v.pend = v.detalles.filter(d => d.estado === 'pendiente').length; return v; };
  (flota || []).forEach(f => { out.push(une(f, F[f.id], true)); delete F[f.id]; });
  Object.values(F).forEach(op => { if (op.base) out.push(une(Object.assign({}, op.base, {id: op.id}), op, false)); });
  return out; };
A.estado = (v, op) => { if (Object.values(v.agenda || {}).some(x => x.e === 'activa')) return 'alquilado'; if (!v.conta) return 'baja'; if (v.sec === 'trans') return 'transito';
  if (['disponible', 'revision', 'mantenimiento', 'fuera'].includes(op)) return op; return v.sec === 'reac' ? 'mantenimiento' : 'disponible'; };
A.disp = (v, ini, fin, menos, ahora) => { const ch = A.choques(v.agenda, ini, fin, menos, ahora);
  if (ch.length) return {libre: false, txt: 'Reservado en este horario', ch}; if (v.estado === 'disponible') return {libre: true, txt: 'Disponible en este horario', ch};
  if (v.estado === 'alquilado') return {libre: true, txt: 'Disponible después del alquiler en curso', ch}; return {libre: false, txt: A.EST[v.estado], ch}; };

/* ---------- coberturas ---------- */
A.COB = {seguro: 'Seguro', gruero: 'Tu Gruero', gps: 'GPS'};
A.vigente = (c, cuando) => { if (!c || !c.activo) return false; const h = A.hoy(cuando); return !!String(c.codigo || c.proveedor || '').trim() && !!c.desde && !!c.hasta && c.desde <= h && c.hasta >= h; };
A.cobEstado = (c, cuando) => { const h = A.hoy(cuando); if (!c || (!c.activo && !c.codigo && !c.proveedor && !c.hasta)) return ['Sin registrar', 'n'];
  if (!c.activo) return ['Inactivo', 'n']; if (c.hasta && c.hasta < h) return ['Vencido', 'v']; if (!A.vigente(c, cuando)) return ['Por verificar', 'p'];
  return Math.round((Date.parse(c.hasta) - Date.parse(h)) / DIA) < 15 ? ['Por vencer', 'p'] : ['Vigente', 'ok']; };
A.faltaSalida = (v, cuando) => [['seguro', 'Seguro sin cobertura vigente'], ['gruero', 'Tu Gruero sin código vigente']].filter(([k]) => !A.vigente(v[k], cuando)).map(x => x[1]);

/* ---------- acta e inspección ---------- */
A.ACC = [['llave', 'Llave de encendido'], ['herramientas', 'Herramientas de cambio de caucho'], ['repuesto', 'Caucho de repuesto'], ['triangulo', 'Triángulo'], ['gato', 'Gato'], ['manual', 'Manual'], ['documentos', 'Documentos del vehículo'], ['tapas', 'Tapas de rines'], ['alfombras', 'Alfombras']];
A.VISTAS = [['frente', 'Frente'], ['izq', 'Lateral izquierdo'], ['techo', 'Vista superior'], ['der', 'Lateral derecho'], ['atras', 'Parte trasera']];
A.GAS = ['Vacío', '⅛', '¼', '⅜', '½', '⅝', '¾', '⅞', 'Lleno'];
A.MARCAS = ['Rayón', 'Golpe / Abolladura', 'Pintura', 'Rotura', 'Otro detalle'];
A.SEV = ['Leve', 'Moderado', 'Grave'];
A.actaNueva = v => ({km: v.km == null ? null : v.km, gas: null, acc: Object.assign({}, v.accesorios), marcas: [], nombre: '', cedula: '', modo: 'digital', firma: '[]', papel: false, acepta: false, firmada: ''});
A.actaFalta = (a, v) => { if (!a) return ['el acta de entrega']; const f = []; if (a.km == null || a.km === '') f.push('el kilometraje de salida'); else if (v && v.km != null && +a.km < v.km) f.push('un kilometraje igual o mayor al registrado en la ficha');
  if (a.gas == null) f.push('el nivel de gasolina'); if (!String(a.nombre || '').trim()) f.push('el nombre de quien recibe');
  if (a.modo === 'papel' ? !a.papel : !a.firma || a.firma === '[]') f.push('la firma del cliente'); if (!a.acepta) f.push('la conformidad del cliente'); return f; };
A.evidFalta = (o, fase) => { const e = (o.evid || []).filter(x => x.fase === fase), f = []; if (!e.some(x => x.tipo === 'video')) f.push('un video o foto del vehículo'); if (fase === 'salida' && !e.some(x => x.tipo === 'doc')) f.push('la foto de los documentos entregados'); return f; };

/* ---------- cuentas por cobrar y conciliación ----------
   Un alquiler que se da (entrega registrada) genera la cuenta por cobrar. Solo baja con partidas "ALQUILER" ya registradas contablemente. */
A.debe = o => ['activa', 'cerrada'].includes(o.estado);
A.cobrado = o => Object.values(o.cobros || {}).reduce((s, x) => s + x.monto, 0);
A.ajustado = o => Object.values(o.cobros || {}).reduce((s, x) => s + (x.dif || 0), 0);
A.saldo = o => A.debe(o) ? A.liqO(o).neto - A.cobrado(o) - A.ajustado(o) : 0;
A.resumenCobros = ords => ords.filter(A.debe).reduce((r, o) => { r.neto += A.liqO(o).neto; r.cobrado += A.cobrado(o); r.dif += A.ajustado(o); r.saldo += A.saldo(o); return r; }, {neto: 0, cobrado: 0, dif: 0, saldo: 0});
A.cent = v => { let t = limpio(v); if (!/\d/.test(t)) return null; const neg = /\(.*\)/.test(t) || /-\s*\$?\s*\d/.test(t); t = t.replace(/[^\d.,]/g, ''); if (t.includes(',')) t = t.lastIndexOf(',') > t.lastIndexOf('.') ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, ''); else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, ''); const n = Math.round(parseFloat(t) * 100); return isFinite(n) ? (neg ? -n : n) : null; };
/* Partidas "ALQUILER" del libro de resultados. K = caja y bancos, para mostrar en qué cuenta entró el dinero. */
A.partidasDe = (R, K) => { const out = [], cont = {}, ing = []; let hr = -1;
  for (let r = 0; r < Math.min(12, (K || []).length) && hr < 0; r++) if ((K[r] || []).filter(x => norm(x) === 'DESCRIPCION').length > 2) hr = r;
  if (hr >= 0) K[hr].forEach((x, c) => { if (norm(x) !== 'DESCRIPCION') return; const cta = limpio((K[1] || [])[c]).replace(/\s*-?\s*\d{3,}$/, ''); let f = ''; for (let r = hr + 1; r < K.length; r++) { const l = K[r] || []; f = fechaIso(l[c - 1]) || f; const m = A.cent(l[c + 1]); if (m > 0 && /ALQUILER/.test(norm(l[c]))) ing.push({cuenta: cta, fecha: f, detalle: limpio(l[c]).slice(0, 300), monto: m}); } });
  for (const l of R || []) { if (norm((l || [])[2]) !== 'ALQUILER') continue; const g = c => limpio(l[c]), monto = A.cent(g(10)); if (!(monto > 0)) continue; const fecha = fechaIso(g(1)), placa = A.placa(g(3)), bruto = A.cent(g(6)), neto = A.cent(g(8)), d = norm(g(4)).match(/(\d+)\s*DIA/);
    let k = [fecha, placa || norm(g(5) || g(3)).replace(/[^A-Z0-9]+/g, '-').slice(0, 30), d ? d[1] : '0', monto].join('_'); cont[k] = (cont[k] || 0) + 1; if (cont[k] > 1) k += '_' + cont[k];
    const c = ing.filter(x => placa && norm(x.detalle).replace(/[^A-Z0-9]/g, '').includes(placa) && Math.abs(Date.parse(x.fecha) - Date.parse(fecha)) <= 5 * DIA)[0] || ing.filter(x => x.fecha === fecha)[0] || null;
    out.push({k, fecha, placa, desc: g(4), veh: g(5), dias: d ? +d[1] : null, bruto, com: bruto && neto != null ? bruto - neto : null, desc2: neto != null && neto !== monto ? neto - monto : 0, monto, caja: c}); }
  return out; };
/* Qué tan bien corresponde una partida con una orden: misma placa, monto, días y fecha */
A.parecido = (o, x) => { if (!x.placa || x.placa !== o.snap.placa) return 0; const l = A.liqO(o), f = Date.parse(x.fecha + 'T12:00:00Z'); let n = 1; if (x.monto === A.saldo(o)) n += 3; if (x.dias === l.dias) n += 1; if (f >= Date.parse(o.ini) - 3 * DIA && f <= Date.parse(o.devol || o.fin) + 15 * DIA) n += 2; return n; };
/* Compara dos listas sin depender del orden de los campos */
A.partIgual = (a, b) => (a || []).length === b.length && b.every((x, i) => ['k', 'desc', 'veh', 'bruto', 'com'].every(k => (a[i][k] ?? null) === (x[k] ?? null)) && !!a[i].caja === !!x.caja && (!x.caja || (a[i].caja.detalle === x.caja.detalle && a[i].caja.monto === x.caja.monto)));
A.libres = (partidas, conc) => { const u = new Set(conc.filter(c => c.estado === 'activa').map(c => c.id)); return partidas.filter(x => !u.has(x.k)); };

/* ---------- alertas ---------- */
A.alertas = (vehs, ords, ahora, extra) => { const t = Date.parse(ahora || new Date().toISOString()), out = [], sin = [], V = Object.fromEntries(vehs.map(v => [v.id, v]));
  ords.filter(o => o.estado === 'activa').forEach(o => { const d = Math.ceil((Date.parse(o.fin) - t) / DIA); if (d <= 2) out.push({k: 'o' + o.id, t: Date.parse(o.fin) < t ? 'Devolución vencida' : A.hoy(o.fin) === A.hoy(ahora) ? 'Devolución para hoy' : 'Devolución próxima', d: 'Orden #' + o.n + ' · ' + (o.snap.placa || o.snap.nombre), f: o.fin, ord: o.id, c: Date.parse(o.fin) < t ? 'v' : 'p'}); });
  ords.filter(o => o.estado === 'reservada').forEach(o => { if (Date.parse(o.ini) < t) out.push({k: 'r' + o.id, t: 'Entrega sin registrar', d: 'Orden #' + o.n + ' · ' + (o.snap.placa || o.snap.nombre), f: o.ini, ord: o.id, c: 'p'});
    const v = V[o.veh]; if (v && !v.conta) out.push({k: 'b' + o.id, t: 'Vehículo reservado que ya no está en el balance', d: 'Orden #' + o.n + ' · ' + (o.snap.placa || o.snap.nombre), ord: o.id, c: 'v'}); });
  ords.filter(o => o.fechasPend).forEach(o => out.push({k: 'h' + o.id, t: 'Faltan las fechas del alquiler', d: 'Orden #' + o.n + ' · ' + (o.snap.placa || o.snap.nombre), ord: o.id, c: 'p'}));
  (extra || []).forEach(x => out.push(x));
  vehs.forEach(v => { (v.nov || []).filter(n => !n.leida).forEach(n => out.push({k: n.id, t: 'Nuevos detalles en el vehículo', d: n.msg, veh: v.id, ord: n.ord, c: 'p'}));
    if (!v.conta || v.estado === 'transito' || v.estado === 'fuera') return; const usa = Object.keys(v.agenda || {}).length > 0; const malas = [];
    Object.keys(A.COB).forEach(k => { const [l, c] = A.cobEstado(v[k], ahora); if (c === 'ok') return; if (c === 'n' && (k === 'gps' || !usa)) return; malas.push({l: A.COB[k] + ' ' + l.toLowerCase(), c}); });
    if (malas.length) out.push({k: 'c' + v.id, t: malas.map(m => m.l).join(' · '), d: (v.placa || 'Sin placa') + ' · ' + v.nombre, veh: v.id, c: malas.some(m => m.c === 'v') || usa ? 'v' : 'p'});
    else if (!usa && A.faltaSalida(v, ahora).length) sin.push(v); });
  const peso = {v: 0, p: 1}; out.sort((a, b) => peso[a.c] - peso[b.c]); return {lista: out, sin}; };

/* ---------- informe de cierre (queda congelado en la orden) ---------- */
A.informe = (o, v, en) => { const l = A.liqO(o), reales = A.dias(o.entrega, o.devol); return {n: o.n, en, veh: o.snap, aliado: o.aliadoN, cliente: o.cliente || '', ini: o.ini, fin: o.fin, entrega: o.entrega, devol: o.devol, kmSal: o.kmSal, kmLleg: o.kmLleg, recorrido: o.kmLleg - o.kmSal,
  dias: l.dias, reales, dif: reales - l.dias, tarifa: o.tarifa, com: o.com, bruto: l.bruto, comision: l.comision, neto: l.neto, previos: o.previos || [], hallazgos: o.hallazgos || [], excepcion: o.excepcion || '', kmMotivo: o.kmMotivo || '', notas: o.notasCierre || '', revision: !!o.revision}; };
if (typeof module !== 'undefined' && module.exports) module.exports = A;
})(typeof globalThis !== 'undefined' ? globalThis : this);
