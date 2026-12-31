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
