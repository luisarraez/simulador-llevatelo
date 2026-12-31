// Hoja de datos de clientes que llena el equipo: agrega los créditos de la plataforma que todavía no están.
// Lógica pura: recibe las filas de las dos pestañas y devuelve las celdas a escribir. Nunca toca una fila con datos.
// El id de la hoja no va en el código (repositorio público): cyc_tec/config.hojaEquipo.
export const T1 = 'Datos por cliente', T2 = 'Valores en la plataforma';
const INI = 6; // primera fila de clientes
const t = v => String(v ?? '').trim();
const vacia = f => !(f || []).some(x => t(x));
const dmy = s => /^\d{4}-\d\d-\d\d/.test(s || '') ? s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4) : '';

// f1, f2: filas de cada pestaña desde la 6, columnas A a T, con números sin formato
export function filasEquipo({ creditos, f1, f2, saldos = [], hoy }) {
  const datos = [], nuevos = [], ids = new Set(f1.map(f => t((f || [])[0])).filter(Boolean));
  // debajo de la última fila con datos en cualquiera de las dos pestañas
  let ult = 0; [f1, f2].forEach(F => F.forEach((f, i) => { if (!vacia(f)) ult = Math.max(ult, i + 1); }));
  const orden = id => [id[0], +id.slice(1) || 0];
  const faltan = creditos.filter(c => c.id && !c.cerrado && !ids.has(c.id)).sort((a, b) => { const x = orden(a.id), y = orden(b.id); return x[0].localeCompare(y[0]) || x[1] - y[1]; });
  for (const c of faltan) {
    const r = INI + ult++, n = v => +v || '';
    const falta = [[c.vehiculo, 'vehículo'], [c.placa, 'placa'], [c.cedula, 'cédula'], [c.telefono, 'teléfono'], [+c.tasa || c.tasa === 0, 'tasa'], [+c.plazo, 'plazo'], [+c.cuota, 'cuota']].filter(x => !x[0]).map(x => x[1]);
    const base = [c.id, c.cliente || '', c.placa || '', c.origen || ''], cond = [c.tasa ?? '', n(c.plazo), n(c.financiado), n(c.cuota)];
    for (const h of [T1, T2]) datos.push({ range: `'${h}'!A${r}:D${r}`, values: [base] }, { range: `'${h}'!O${r}:R${r}`, values: [cond] });
    datos.push({ range: `'${T1}'!S${r}`, values: [[`Cliente nuevo cargado de contabilidad el ${dmy(hoy)}.${c.fechaVenta ? ` Venta del ${dmy(c.fechaVenta)}.` : ''}${falta.length ? ` Falta ${falta.join(', ')}.` : ''}`]] });
    nuevos.push(c.id);
  }
  // Saldo contable que cambió en un crédito sin plan: se actualiza el monto financiado solo si nadie lo cambió a mano
  for (const s of saldos) for (const [h, F] of [[T1, f1], [T2, f2]]) {
    const i = F.findIndex(f => t((f || [])[0]) === s.id);
    if (i >= 0 && Math.abs((+(F[i][16] || 0)) - s.antes) < 0.01) datos.push({ range: `'${h}'!Q${INI + i}`, values: [[s.saldo]] });
  }
  return { datos, nuevos };
}

// ---------- Lo que el equipo escribe en la hoja → ficha del crédito en el Centro de Gestión ----------
export const numero = v => {
  if (typeof v === 'number') return v;
  let s = t(v).replace(/[^\d.,-]/g, ''); if (!/\d/.test(s)) return NaN;
  const p = Math.max(s.lastIndexOf('.'), s.lastIndexOf(','));
  // el último separador es decimal si le siguen 1 o 2 cifras; si le siguen 3, es de miles
  return p >= 0 && /^\d{1,2}$/.test(s.slice(p + 1)) ? +(s.slice(0, p).replace(/[.,]/g, '') + '.' + s.slice(p + 1)) : +s.replace(/[.,]/g, '');
};
const entre = (a, b, ent) => v => { const n = numero(v); return isFinite(n) && n >= a && n <= b && (!ent || Number.isInteger(n)) ? n : null; };
const texto = v => t(v).replace(/\s+/g, ' ').slice(0, 300) || null;
const tel = v => t(v).replace(/\D/g, '').length >= 7 ? texto(v) : null;
const nacio = v => {
  const m = t(v).match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})$/); if (!m) return null;
  const iso = `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`, d = new Date(iso + 'T12:00:00Z');
  return !isNaN(d) && d.toISOString().slice(0, 10) === iso && +m[3] > 1900 && d < new Date() ? iso : null;
};
// columna (0 = A), campo del crédito, nombre visible, lectura (null = no válido), numérica
const CAMPOS = [
  [2, 'placa', 'Placa', v => { const p = t(v).toUpperCase().replace(/[\s-]/g, ''); return /^[A-Z0-9]{5,8}$/.test(p) ? p : null; }],
  [4, 'cedula', 'Cédula', v => { const d = t(v).replace(/\D/g, ''); return d.length >= 5 && d.length <= 10 ? d : null; }],
  [5, 'nacimiento', 'Fecha de nacimiento', nacio],
  [6, 'telefono', 'Teléfono del cliente', tel],
  [7, 'correo', 'Correo', v => { const c = t(v).toLowerCase(); return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c) ? c : null; }],
  [8, 'telefono2', 'Teléfono alternativo', tel],
  [9, 'direccion', 'Dirección', texto], [10, 'cuentaPago', 'Cuenta habilitada para el pago', texto], [11, 'asesor', 'Asesor comercial', texto],
  [12, 'aprobo', 'Aprobación de Riesgo', texto], [13, 'analista', 'Analista de cobranza', texto],
  [14, 'tasa', 'Tasa anual', entre(0, 100), true], [15, 'plazo', 'Plazo', entre(1, 120, true), true], [16, 'financiado', 'Monto financiado', entre(1, 1e6), true]
];
const letra = c => String.fromCharCode(65 + c);

// f1, f2: filas como se ven en la hoja. La pestaña "Valores en la plataforma" dice qué estaba cargado: solo cuenta lo que cambió.
// Una celda vacía nunca borra nada. La cuota no se cambia desde la hoja.
export function cambiosEquipo({ creditos, f1, f2, momento }) {
  const cambios = [], avisos = [], ids = new Set(creditos.map(c => c.id));
  f1.forEach((f, i) => {
    const id = t((f || [])[0]), j = f2.findIndex(x => t((x || [])[0]) === id);
    if (!id || !ids.has(id) || j < 0 || f1.findIndex(x => t((x || [])[0]) === id) !== i) return;
    const datos = {}, celdas = [], registro = [], cargados = [], malos = [], doc = `cyc_creditos/${id}`;
    for (const [c, campo, nombre, lee, esNum] of CAMPOS) {
      const v = t(f[c]), antes = t(f2[j][c]); if (!v || v === antes) continue;
      const n = lee(v); if (n === null) { malos.push(nombre); continue; }
      if (antes && lee(antes) === n) continue;
      datos[campo] = n; cargados.push(nombre.toLowerCase());
      celdas.push({ range: `'${T2}'!${letra(c)}${INI + j}`, values: [[esNum ? n : v]] });
      registro.push([momento, id, t(f[1]), nombre, antes, esNum ? n : v, doc]);
    }
    const q = t(f[17]), q0 = t(f2[j][17]); const cuota = q && q !== q0 && numero(q) !== numero(q0);
    const nota = [cargados.length && `Cargado ${momento.slice(0, 5)} ${momento.slice(-5)}: ${cargados.join(', ')}`, malos.length && `Revisar, no se cargó: ${malos.join(', ')}`, cuota && 'La cuota no se cambia desde la hoja'].filter(Boolean).join('. ');
    if (cargados.length) cambios.push({ id, datos, celdas: celdas.concat({ range: `'${T1}'!T${INI + i}`, values: [[nota]] }), registro });
    // el aviso se escribe una sola vez, no cada hora
    else if (nota && !t(f[19]).includes(nota)) avisos.push({ range: `'${T1}'!T${INI + i}`, values: [[nota]] });
  });
  return { cambios, avisos };
}
