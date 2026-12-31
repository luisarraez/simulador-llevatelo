// Revisión de la hoja contable → Centro de Gestión.
// Lógica pura (sin red): recibe las pestañas de la hoja contable, los datos de la plataforma y la configuración
// (cyc_tec/config: líneas base de Vegas y nombres de cuentas) y devuelve el plan de cambios.
// Reglas que no se rompen:
//  1. Un pago registrado en la hoja contable ya está conciliado (historico:true, con el monto contable).
//  2. Nunca se inventa un pago: solo cuenta una fila de pago de la hoja. Ante la duda no se cambia nada y se reporta.
// Este repositorio es público: aquí no van datos de clientes, montos, cuentas ni identificadores de la hoja.

const r2 = n => Math.round((+n || 0) * 100) / 100;
export function num(v) {
  if (v == null) return 0;
  let s = String(v).trim();
  if (!s || /^[$€\s-]*$/.test(s)) return 0;
  const neg = /^\(.*\)$/.test(s.replace(/[$€\s]/g, '')) || /^-/.test(s.replace(/[$€\s]/g, ''));
  s = s.replace(/[^0-9.,]/g, '');
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/\.\d{3}$/.test(s)) s = s.replace(/\./g, '');
  const n = parseFloat(s);
  return isNaN(n) ? 0 : (neg ? -n : n);
}
export function fecha(v) {
  const m = String(v || '').trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return '';
  return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
}
const dias = (a, b) => Math.round((Date.parse(a) - Date.parse(b)) / 864e5);
const dmy = iso => iso ? iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4) : '';
export const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\(c\.?e\)/g, ' ').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
const toks = s => norm(s).split(' ').filter(t => t.length > 2 && !/^\d+$/.test(t));
const placaN = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
// Mismo cliente: dos palabras del nombre en común, o todas las del nombre más corto (para nombres de una palabra)
// Una letra de diferencia en palabras largas cuenta como la misma (Manel / Manuel, Gozalez / Gonzalez)
function lev1(a, b) {
  if (a === b) return true;
  if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, d = 0;
  while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; continue; } if (++d > 1) return false; if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; } }
  return d + (a.length - i) + (b.length - j) <= 1;
}
export function mismoNombre(a, b) {
  const A = toks(a), B = toks(b);
  if (!A.length || !B.length) return false;
  const c = A.filter(t => B.some(u => lev1(t, u))).length;
  return c >= 2 || (c >= 1 && Math.min(A.length, B.length) === 1);
}
// Comparten al menos un apellido o nombre largo: no se crea un crédito nuevo, se avisa
const pareceMismo = (a, b) => toks(a).some(t => t.length >= 5 && toks(b).some(u => lev1(t, u)));
const titulo = s => norm(s).split(' ').filter(Boolean).map(w => w[0].toUpperCase() + w.slice(1)).join(' ');
const cell = (g, r, c) => String(((g || [])[r] || [])[c] ?? '').trim();

// ---------- Hoja contable ----------
// Bloques de 7 columnas cada 8, empezando en la columna B. fila0 = fila del nombre (0-based).
function bloques(g, filaNombre, filaVeh, filaPlaca, filaMov, vc) {
  const out = [];
  const ancho = Math.max(0, ...(g || []).map(r => (r || []).length));
  for (let s = 1; s < ancho; s += 8) {
    const nombre = cell(g, filaNombre, s);
    if (!nombre) continue;
    const movs = [];
    for (let r = filaMov; r < g.length; r++) {
      const f = fecha(cell(g, r, s)); const d = cell(g, r, s + 1);
      if (!f && !d) continue;
      movs.push({ fila: r + 1, fecha: f, desc: d, cargo: num(cell(g, r, s + 4)), abono: num(cell(g, r, s + 5)), saldo: num(cell(g, r, s + 6)) });
    }
    out.push({ col: s, nombre, vehiculo: vc.map(k => cell(g, filaVeh, s + k)).filter(Boolean).join(' '), anio: String(num(cell(g, filaVeh, s + vc[vc.length - 1])) || ''), saldo: num(cell(g, filaVeh, s + 6)), placa: placaN(cell(g, filaPlaca, s + 2)), movs });
  }
  return out;
}
function caja(g, cuentas) {
  // cuentas: { 'Nombre en la plataforma': 'patrón del nombre en CAJA Y BANCO' } (o lista de [patrón, nombre])
  const CUENTAS = (Array.isArray(cuentas) ? cuentas : Object.entries(cuentas || {}).map(([n, re]) => [re, n])).map(([re, n]) => [new RegExp(re, 'i'), n]);
  const out = []; const h = (g || [])[5] || [];
  h.forEach((v, c) => {
    if (String(v).trim().toUpperCase() !== 'DESCRIPCION') return;
    const raw = cell(g, 1, c).toUpperCase();
    const m = CUENTAS.find(([re]) => re.test(raw));
    const cuenta = m ? m[1] : (raw ? titulo(raw) : 'Cuenta sin nombre');
    for (let r = 7; r < g.length; r++) {
      const f = fecha(cell(g, r, c - 1)); const ing = num(cell(g, r, c + 1));
      if (f && ing > 0) out.push({ cuenta, fecha: f, desc: cell(g, r, c), monto: ing, fila: r + 1 });
    }
  });
  return out;
}
function tablaVegas(g) {
  const filas = [], extras = [];
  for (let r = 29; r < Math.min(g.length, 90); r++) {
    const n = cell(g, r, 0); if (!/^\d+$/.test(n)) {
      // Pago anotado debajo de la tabla, en una fila sin número de cuota: cuenta si trae fecha y monto (un total no trae fecha)
      const f = fecha(cell(g, r, 9)), real = num(cell(g, r, 10));
      if (!n && filas.length && f && real > 0) extras.push({ fecha: f, real });
      continue;
    }
    filas.push({ n: +n, base: num(cell(g, r, 6)), act: num(cell(g, r, 7)), saldoFin: num(cell(g, r, 8)), vence: fecha(cell(g, r, 9)), real: cell(g, r, 10) ? num(cell(g, r, 10)) : null });
  }
  return {
    vehiculo: cell(g, 2, 2), precio: num(cell(g, 2, 6)), financiado: num(cell(g, 4, 6)), plazo: num(cell(g, 6, 2)), tasa: num(cell(g, 7, 2)), cuota: num(cell(g, 8, 6)), dia: num(cell(g, 2, 9)),
    filas, extras, SK: r2(filas.concat(extras).reduce((s, f) => s + (f.real || 0), 0))
  };
}
export function leerDrive(hojas, cfg = {}) {
  const ll = bloques(hojas['CUENTAS POR COBRAR'], 0, 1, 2, 4, [1, 2, 3]);
  const vg = bloques(hojas['POR COBRAR CARTERA'], 1, 2, 3, 5, [1, 2]);
  const tablas = {};
  for (const t of Object.keys(hojas)) { const m = t.match(/^(V\d+)\s+(.+)$/); if (m) tablas[m[1]] = Object.assign({ titulo: t, nombre: m[2], ce: /\(C\.?E\)/i.test(m[2]) }, tablaVegas(hojas[t])); }
  // Ajustes de PRINCIPAL: líneas "(GASTOS ... SIN REGISTRAR)" se restan de la deuda de ese cliente
  const ajustes = [];
  const pr = hojas['PRINCIPAL'] || [];
  pr.forEach(row => { const t = (row || []).map(x => String(x).trim()); const n = t.find(x => /SIN REGISTRAR/i.test(x)); if (n) ajustes.push({ nombre: n.replace(/\(.*$/, '').trim(), monto: num(t[9]) }); });
  return { ll, vg, tablas, caja: caja(hojas['CAJA Y BANCO'], cfg.cuentas), ajustes };
}

// ---------- Plataforma ----------
const esInicial = d => /INICIAL|DEUDA ASUMIDA|VENTA/i.test(d);
const esPago = d => !esInicial(d) && /PAGO|ABONO|CUOTA|CAPITAL/i.test(d);
const enDrive = (p, val) => p.historico === true || (val[p.id] && val[p.id].estado === 'validado');
const rechazado = (p, val) => val[p.id] && val[p.id].estado === 'rechazado';
const cajaDe = (cj, cli, placa, f, rango) => cj.filter(m => Math.abs(dias(m.fecha, f)) <= rango && (mismoNombre(cli, m.desc) || (placa && placaN(m.desc).includes(placa))));

export function planificar({ drive, creditos, pagos, validaciones, hoy, configDrive, cfg = {} }) {
  const BASE_VEGAS = cfg.baseVegas || {};
  const val = Object.fromEntries((validaciones || []).map(v => [v.id, v]));
  const plan = { creditosNuevos: [], saldosNuevos: [], pagosNuevos: [], marcar: [], cuentas: [], pendientes: [], incongruencias: [], saldos: [], avisos: [], revisados: [] };
  const credOf = id => creditos.find(c => c.id === id);
  const pagosDe = c => pagos.filter(p => p.creditoId === c.id && (p.fecha || '') >= (c.corte || '') && !rechazado(p, val));
  const ajusteDe = nombre => drive.ajustes.filter(a => mismoNombre(a.nombre, nombre)).reduce((s, a) => s + a.monto, 0);

  // 4. Créditos nuevos de Llévatelo
  const usadosL = creditos.filter(c => /^L\d+$/.test(c.id)).map(c => +c.id.slice(1));
  let sigL = Math.max(0, ...usadosL) + 1;
  const bloqueDe = {};
  for (const b of drive.ll) {
    const c = creditos.find(c => (c.origen || '') !== 'Vegas' && ((b.placa && placaN(c.placa) === b.placa) || mismoNombre(c.cliente, b.nombre)));
    if (c) {
      bloqueDe[c.id] = b;
      // Crédito cargado solo y todavía sin plan de cuotas ni pagos: sigue el saldo contable mientras se completan los cargos de la venta
      if (/^Cargado automáticamente desde contabilidad/.test(c.obs || '') && !(+c.cuota) && b.saldo > 1 && Math.abs(b.saldo - (+c.saldo || 0)) > 0.009
        && !pagos.some(p => p.creditoId === c.id) && !b.movs.some(m => m.abono > 0 && esPago(m.desc))) plan.saldosNuevos.push({ id: c.id, cliente: c.cliente, antes: +c.saldo || 0, saldo: r2(b.saldo) });
      continue;
    }
    if (b.saldo <= 1) continue;
    const parecido = creditos.find(c => (c.origen || '') !== 'Vegas' && pareceMismo(c.cliente, b.nombre));
    if (parecido) { plan.avisos.push(`${titulo(b.nombre)} está en contabilidad y se parece a ${parecido.cliente} (${parecido.id}) en la plataforma: no se cargó como crédito nuevo, revisar`); continue; }
    const venta = b.movs.find(m => /VENTA/i.test(m.desc) && m.cargo > 0);
    const ini = b.movs.filter(m => /INICIAL/i.test(m.desc)).reduce((s, m) => s + m.abono, 0);
    const id = 'L' + String(sigL++).padStart(2, '0');
    const fv = venta ? venta.fecha : hoy;
    const faltas = ['cuota, plazo y tasa'].concat(b.vehiculo ? [] : ['vehículo']).concat(b.placa ? [] : ['placa']).concat(venta ? [] : ['fecha y precio de la venta']);
    plan.creditosNuevos.push({
      id, origen: 'Llévatelo', cliente: titulo(b.nombre), saldo: r2(b.saldo), detalle: `Bloque de CUENTAS POR COBRAR (columna ${b.col + 1})`,
      doc: { cliente: titulo(b.nombre), vehiculo: titulo(b.vehiculo.replace(/\s*\d{4}$/, '')), anio: +b.anio || '', placa: b.placa, origen: 'Llévatelo', ce: false, dia: 0, cuota: 0, cuotasRest: 0, vencido: 0, ajuste: 0, saldo: r2(b.saldo), corte: fv, fechaVenta: fv, precio: venta ? r2(venta.cargo) : 0, financiado: r2(b.saldo), proximo: fv, telefono: '', obs: `Cargado automáticamente desde contabilidad el ${dmy(hoy)}.${venta ? ` Venta del ${dmy(fv)}` : ''}${ini ? `, inicial de $${r2(ini)}` : ''}. Falta definir ${faltas.join(', ')}` }
    });
  }
  // 4. Créditos nuevos de Vegas (pestañas Vnn sin crédito)
  for (const [id, t] of Object.entries(drive.tablas)) {
    if (credOf(id)) continue;
    const cli = t.nombre.replace(/\(C\.?E\)/i, '').trim();
    if (creditos.some(c => c.origen === 'Vegas' && mismoNombre(c.cliente, cli))) { plan.avisos.push(`La pestaña ${t.titulo} no tiene crédito ${id} en la plataforma, pero hay un crédito de Vegas con ese nombre: revisar`); continue; }
    if (!t.filas.length) { plan.avisos.push(`La pestaña ${t.titulo} no tiene tabla estándar: no se cargó`); continue; }
    { const bq0 = drive.vg.find(b => mismoNombre(b.nombre, cli)); if (bq0 && bq0.saldo <= 1) continue; }
    const sin = t.filas.filter(f => f.real == null);
    const bq = drive.vg.find(b => mismoNombre(b.nombre, cli));
    const saldo = r2(bq ? bq.saldo : sin.reduce((s, f) => s + f.act, 0));
    const venc = sin.filter(f => f.vence && f.vence < hoy);
    const vencido = r2(venc.reduce((s, f) => s + f.act, 0));
    const doc = { cliente: titulo(cli), ce: t.ce, origen: 'Vegas', vehiculo: t.vehiculo.split('·')[0].trim(), anio: +(t.vehiculo.match(/\b(19|20)\d{2}\b/) || [''])[0] || '', placa: placaN((t.vehiculo.split('·')[1] || '')), dia: t.dia, precio: t.precio, financiado: t.financiado, plazo: t.plazo, tasa: t.tasa, cuota: t.cuota, saldo, proximo: sin[0] ? sin[0].vence : '', cuotasRest: sin.length, vencido, ajuste: 0, corte: hoy, driveBase: t.SK, telefono: '', obs: `Cargado automáticamente desde contabilidad el ${dmy(hoy)}` };
    if (vencido > 0) doc.vencidoDesde = venc[0].vence;
    doc.ajuste = r2(saldo - vencido - t.cuota * sin.length);
    plan.creditosNuevos.push({ id, origen: 'Vegas', cliente: doc.cliente, saldo, detalle: t.titulo, doc });
  }
  const nuevosIds = new Set(plan.creditosNuevos.map(c => c.id));

  // 5. Pagos registrados en contabilidad en créditos que ya existían
  const usados = new Set();
  const driveP = []; // {c, fecha, monto, detalle, hoja, cajaMov}
  for (const c of creditos) {
    if (nuevosIds.has(c.id)) continue;
    if ((c.origen || '') === 'Vegas' || /^V\d+$/.test(c.id)) {
      const t = drive.tablas[c.id];
      if (!t) { if (!c.cerrado) plan.avisos.push(`${c.cliente} (${c.id}): no hay pestaña de tabla en contabilidad, no se revisaron sus pagos`); continue; }
      if (!t.filas.length) { plan.avisos.push(`${c.cliente} (${c.id}): la tabla contable está vacía`); continue; }
      const base = c.driveBase != null ? +c.driveBase : BASE_VEGAS[c.id];
      if (base == null) { plan.avisos.push(`${c.cliente} (${c.id}): sin línea base contable (cyc_tec/config.baseVegas)`); continue; }
      const yaDrive = r2(pagosDe(c).filter(p => enDrive(p, val)).reduce((s, p) => s + (+p.monto || 0), 0));
      const dif = r2(t.SK - base - yaDrive);
      plan.revisados.push({ id: c.id, cliente: c.cliente, tipo: 'Vegas', SK: t.SK, base, enPlataforma: yaDrive, dif });
      if (dif < -1) { plan.incongruencias.push({ id: c.id, cliente: c.cliente, campo: 'Pagos', plataforma: yaDrive, drive: r2(t.SK - base), nota: 'Contabilidad suma menos pagos que la plataforma: se quitó o cambió un pago. No se tocó nada' }); continue; }
      if (dif <= 1) continue;
      if (dif > 20000) { plan.avisos.push(`${c.cliente} (${c.id}): pago de $${dif} mayor a $20.000, no se registró`); continue; }
      // fecha: el abono más reciente del bloque que no tenga cerca un pago ya registrado en la plataforma
      const bq = drive.vg.find(b => (b.placa && placaN(c.placa) === b.placa) || mismoNombre(b.nombre, c.cliente));
      const regs = pagosDe(c).filter(p => enDrive(p, val));
      const cand = (bq ? bq.movs : []).filter(m => m.abono > 0 && m.fecha >= (c.corte || '') && !/DEUDA ASUMIDA|INICIAL/i.test(m.desc) && !regs.some(p => Math.abs(dias(p.fecha, m.fecha)) <= 7));
      const fechas = [...new Set(cand.map(m => m.fecha))].sort();
      let f = fechas[fechas.length - 1], notaF = '';
      if (!f) { const cm = cajaDe(drive.caja, c.cliente, placaN(c.placa), hoy, 31).sort((a, b) => b.fecha.localeCompare(a.fecha))[0]; f = cm ? cm.fecha : hoy; notaF = cm ? ' Fecha tomada de CAJA Y BANCO.' : ' El bloque no trae fecha: se usó la de hoy.'; }
      driveP.push({ c, fecha: f, monto: dif, hoja: `${t.titulo} · Pago real`, detalle: `Pago real nuevo en la tabla (suma ${t.SK}, antes ${r2(base + yaDrive)})`, notaF, respaldo: true });
    } else {
      const b = bloqueDe[c.id];
      if (!b) { if (!c.cerrado && (+c.saldo || 0) > 1) plan.avisos.push(`${c.cliente} (${c.id}): no se encontró su bloque en CUENTAS POR COBRAR`); continue; }
      const filas = b.movs.filter(m => m.fecha && m.fecha >= (c.corte || '') && m.abono > 0 && esPago(m.desc));
      const porDia = {};
      filas.forEach(m => { (porDia[m.fecha] = porDia[m.fecha] || []).push(m); });
      for (const [f, ms] of Object.entries(porDia)) {
        const suma = r2(ms.reduce((s, m) => s + m.abono, 0));
        // Movimientos del día del corte que ya están dentro del saldo al corte (p. ej. la inicial): no son pagos nuevos
        if (f === c.corte && Math.abs(ms[ms.length - 1].saldo - (+c.saldo || 0)) <= 5) continue;
        const cm = cajaDe(drive.caja, c.cliente, placaN(c.placa) || b.placa, f, 3);
        let monto = suma, cajaMov = null;
        const mismoDia = cm.filter(m => m.fecha === cm[0]?.fecha);
        if (cm.length === 1) { monto = r2(cm[0].monto); cajaMov = cm[0]; }
        else if (cm.length > 1 && mismoDia.length === cm.length) { monto = r2(cm.reduce((s, m) => s + m.monto, 0)); cajaMov = cm[0]; }
        if (monto > 20000) { plan.avisos.push(`${c.cliente} (${c.id}): pago de $${monto} mayor a $20.000, no se registró`); continue; }
        driveP.push({ c, fecha: f, monto, hoja: `CUENTAS POR COBRAR · ${b.nombre}`, detalle: ms.map(m => m.desc + ' $' + m.abono).join(' + ') + (cajaMov ? ` · CAJA Y BANCO ${cajaMov.cuenta} $${cajaMov.monto}` : ''), cajaMov, respaldo: true, sumaBloque: suma });
      }
      plan.revisados.push({ id: c.id, cliente: c.cliente, tipo: 'Llévatelo', pagosDrive: Object.keys(porDia).length });
    }
  }

  // Emparejar con la plataforma
  for (const d of driveP) {
    const cands = pagosDe(d.c).filter(p => !usados.has(p.id) && Math.abs(dias(p.fecha, d.fecha)) <= 7);
    let par = cands.filter(p => Math.abs((+p.monto || 0) - d.monto) <= 5).sort((a, b) => Math.abs(dias(a.fecha, d.fecha)) - Math.abs(dias(b.fecha, d.fecha)))[0];
    // El bloque de Llévatelo solo trae la parte de capital: si no hubo movimiento en CAJA Y BANCO, un pago ya registrado
    // en la plataforma por igual o más monto a menos de 3 días es el mismo pago
    if (!par && d.sumaBloque != null && !d.cajaMov) par = cands.filter(p => enDrive(p, val) && (+p.monto || 0) >= d.monto - 5 && Math.abs(dias(p.fecha, d.fecha)) <= 3)[0];
    if (par) {
      usados.add(par.id);
      if (enDrive(par, val)) continue;
      plan.marcar.push({ pagoId: par.id, id: d.c.id, cliente: d.c.cliente, monto: d.monto, montoReportado: +par.monto, fecha: par.fecha, drive: `${d.hoja} · ${dmy(d.fecha)} · $${d.monto}`, nota: (par.nota ? par.nota + ' ' : '') + `Registrado contablemente: $${d.monto} el ${dmy(d.fecha).slice(0, 5)}.` });
      continue;
    }
    const otro = cands.find(p => !enDrive(p, val));
    if (otro) { plan.avisos.push(`${d.c.cliente} (${d.c.id}): contabilidad tiene $${d.monto} el ${dmy(d.fecha)} y cobranza reportó $${otro.monto} el ${dmy(otro.fecha)}: montos distintos, no se registró nada`); usados.add(otro.id); continue; }
    const yaReg = cands.find(p => enDrive(p, val));
    if (yaReg && !d.c.origen?.startsWith('Vegas')) { /* fecha cercana ya registrada con otro monto */ plan.avisos.push(`${d.c.cliente} (${d.c.id}): contabilidad tiene $${d.monto} el ${dmy(d.fecha)} y la plataforma ya tiene $${yaReg.monto} el ${dmy(yaReg.fecha)}: revisar`); usados.add(yaReg.id); continue; }
    const f = d.fecha < (d.c.corte || '') ? d.c.corte : d.fecha;
    const id = 'drive_' + d.c.id + '_' + f.replace(/-/g, '') + '_' + Math.round(d.monto * 100);
    if (pagos.some(p => p.id === id)) continue;
    const nota = 'Pago registrado contablemente.' + (f !== d.fecha ? ` Fecha real ${dmy(d.fecha)} (anterior al corte).` : '') + (d.notaF || '') + (d.cajaMov && d.sumaBloque != null && Math.abs(d.sumaBloque - d.monto) > 0.009 ? ` En el bloque figura $${d.sumaBloque} (parte a capital); entró $${d.monto} según CAJA Y BANCO.` : '');
    const doc = { creditoId: d.c.id, monto: r2(d.monto), fecha: f, metodo: 'Registro contable', referencia: d.detalle.slice(0, 200), historico: true, fuente: 'drive', drive: { hoja: d.hoja, detalle: d.detalle.slice(0, 300) }, nota, por: 'revision-drive@servidor' };
    if (d.cajaMov) { doc.cuenta = d.cajaMov.cuenta; doc.caja = { cuenta: d.cajaMov.cuenta, fecha: dmy(d.cajaMov.fecha), detalle: `${d.cajaMov.desc} · $${d.cajaMov.monto}`, fila: d.cajaMov.fila, hoja: 'CAJA Y BANCO' }; }
    plan.pagosNuevos.push({ pagoId: id, id: d.c.id, cliente: d.c.cliente, monto: doc.monto, fecha: f, detalle: d.detalle, doc });
  }

  // 6. Incongruencias de deuda (después de aplicar el plan)
  for (const c of creditos) {
    if (nuevosIds.has(c.id) || c.cerrado) continue;
    const P = pagosDe(c).reduce((s, p) => { const m = plan.marcar.find(x => x.pagoId === p.id); return s + (m ? m.monto : (+p.monto || 0)); }, 0) + plan.pagosNuevos.filter(x => x.id === c.id).reduce((s, x) => s + x.monto, 0);
    const deudaP = r2((+c.saldo || 0) - P);
    let deudaD = null;
    if ((c.origen || '') === 'Vegas' || /^V\d+$/.test(c.id)) { const b = drive.vg.find(b => (b.placa && placaN(c.placa) === b.placa) || mismoNombre(b.nombre, c.cliente)); if (b) deudaD = r2(b.saldo); }
    else { const b = bloqueDe[c.id]; if (b) deudaD = r2(b.saldo + ajusteDe(c.cliente)); }
    if (deudaD == null) continue;
    // Informativo: el bloque contable lleva el capital y la plataforma descuenta los pagos completos, así que suelen diferir
    if (Math.abs(deudaP - deudaD) > 5) plan.saldos.push({ id: c.id, cliente: c.cliente, plataforma: deudaP, drive: deudaD, dif: r2(deudaD - deudaP) });
    const b = (c.origen || '') === 'Vegas' ? drive.vg.find(b => mismoNombre(b.nombre, c.cliente)) : bloqueDe[c.id];
    if (b && b.placa && c.placa && placaN(c.placa) !== b.placa) plan.incongruencias.push({ id: c.id, cliente: c.cliente, campo: 'Placa', plataforma: c.placa, drive: b.placa, nota: 'No se corrigió: revisar' });
  }

  // 7b. Cuenta donde cayó (mes actual y anterior)
  const mesAnt = (() => { const d = new Date(hoy + 'T12:00:00Z'); d.setUTCMonth(d.getUTCMonth() - 1); return d.toISOString().slice(0, 7); })();
  const cajaUsada = new Set(plan.pagosNuevos.filter(x => x.doc.caja).map(x => x.doc.caja.cuenta + x.doc.caja.fila));
  for (const p of pagos) {
    const mk = plan.marcar.find(x => x.pagoId === p.id);
    if (!(enDrive(p, val) || mk) || p.cuenta || rechazado(p, val)) continue;
    const mes = (p.fecha || '').slice(0, 7); if (mes !== hoy.slice(0, 7) && mes !== mesAnt) continue;
    const c = credOf(p.creditoId); if (!c) continue;
    const monto = mk ? mk.monto : +p.monto;
    const cm = cajaDe(drive.caja, c.cliente, placaN(c.placa), p.fecha, 7).filter(m => !cajaUsada.has(m.cuenta + m.fila));
    let hit = cm.filter(m => Math.abs(m.monto - monto) <= 1);
    if (hit.length !== 1) { const porDia = {}; cm.forEach(m => (porDia[m.fecha + '|' + m.cuenta] = porDia[m.fecha + '|' + m.cuenta] || []).push(m)); const g = Object.values(porDia).filter(l => l.length > 1 && Math.abs(l.reduce((s, m) => s + m.monto, 0) - monto) <= 1); hit = g.length === 1 ? g[0] : (hit.length === 1 ? hit : []); }
    if (!hit.length) { plan.cuentas.push({ pagoId: p.id, id: c.id, cliente: c.cliente, monto, fecha: p.fecha, cuenta: null }); continue; }
    hit.forEach(m => cajaUsada.add(m.cuenta + m.fila));
    const m0 = hit[0];
    plan.cuentas.push({ pagoId: p.id, id: c.id, cliente: c.cliente, monto, fecha: p.fecha, cuenta: m0.cuenta, set: { cuenta: m0.cuenta, caja: { cuenta: m0.cuenta, fecha: dmy(m0.fecha), detalle: hit.map(m => `${m.desc} · $${m.monto}`).join(' + ').slice(0, 300), fila: m0.fila, hoja: 'CAJA Y BANCO' } } });
  }

  // Pendientes: reportados por cobranza que siguen sin registro contable después de 2 días
  for (const p of pagos) {
    if (enDrive(p, val) || rechazado(p, val) || plan.marcar.some(x => x.pagoId === p.id)) continue;
    const c = credOf(p.creditoId); if (!c || (p.fecha || '') < (c.corte || '')) continue;
    if (dias(hoy, p.fecha) > 2) plan.pendientes.push({ pagoId: p.id, id: c.id, cliente: c.cliente, monto: +p.monto, fecha: p.fecha });
  }

  // Comparación con la última revisión de Claude (cyc_config/drive)
  plan.resumen = {
    creditosNuevos: plan.creditosNuevos.length, pagosNuevos: plan.pagosNuevos.length, marcar: plan.marcar.length,
    cuentas: plan.cuentas.filter(x => x.cuenta).length, sinCuenta: plan.cuentas.filter(x => !x.cuenta).length,
    pendientes: plan.pendientes.length, incongruencias: plan.incongruencias.length, saldos: plan.saldos.length, avisos: plan.avisos.length,
    ultimaRevisionClaude: configDrive ? { en: configDrive.en || '', estado: configDrive.estado || '', pendientes: (configDrive.pendientes || []).length } : null
  };
  return plan;
}
