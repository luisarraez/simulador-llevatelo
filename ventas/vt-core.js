/* Llévatelo · Ventas — núcleo compartido (catálogo, motor de tareas, datos, documentos, avisos).
   Lo usan el Centro de Gestión (personal interno), el portal de aliados, la página del cliente y la de proveedores.
   Regla general: el estado de cada tarea se DERIVA de los datos del expediente (documentos, decisiones, pagos),
   nunca se marca a mano; así no hay dobles ni saltos. Las escrituras son idempotentes (IDs fijos). */
(function(){
'use strict';
const VT = globalThis.VT = globalThis.VT || {};

/* ---------- utilidades ---------- */
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad = n => String(n).padStart(2, '0');
const hoyVE = () => { const d = new Date(Date.now() - 4 * 3600e3); return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()); };
const nowIso = () => new Date().toISOString();
const dmy = s => { if (!s) return ''; const m = String(s).match(/^(\d{4})-(\d\d)-(\d\d)/); return m ? m[3] + '/' + m[2] + '/' + m[1] : String(s); };
const fh = s => { if (!s) return ''; const d = new Date(s); if (isNaN(d)) return String(s); return d.toLocaleString('es-VE', {timeZone: 'America/Caracas', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'}); };
const money = (v, mon) => v == null || v === '' || isNaN(+v) ? '—' : (mon && mon !== 'USD' ? mon + ' ' : '$') + (+v).toLocaleString('es-VE', {minimumFractionDigits: 2, maximumFractionDigits: 2});
const r2 = v => Math.round((+v + Number.EPSILON) * 100) / 100;
const num = v => { if (v == null || v === '') return null; let s = String(v).trim().replace(/[$\s]/g, ''); if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(/,/g, ''); const n = +s; return isFinite(n) ? n : null; };
const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const plazoTxt = m => { m = +m; if (!(m > 0)) return ''; const a = Math.floor(m / 12), r = m % 12; return m + ' meses' + (a ? ' (' + (a === 1 ? '1 año' : a + ' años') + (r ? ' y ' + r + (r === 1 ? ' mes' : ' meses') : '') + ')' : ''); };
/* misma fecha del mes siguiente (si no existe, el último día de ese mes) */
const mesSiguiente = f => { const m = String(f || '').match(/^(\d{4})-(\d\d)-(\d\d)/); if (!m) return ''; let y = +m[1], mo = +m[2] + 1; if (mo > 12) { mo = 1; y++; } const ult = new Date(Date.UTC(y, mo, 0)).getUTCDate(); return y + '-' + pad(mo) + '-' + pad(Math.min(+m[3], ult)); };
Object.assign(VT, {esc, pad, hoyVE, nowIso, dmy, fh, money, r2, num, norm, plazoTxt, mesSiguiente});

/* ---------- roles ---------- */
VT.ROLES = {
  ALIADO: 'Concesionario', CLIENTE: 'Cliente', CREDITO: 'Crédito y Cobranza', COMERCIAL: 'Comercial', FINANZAS: 'Finanzas',
  ADMIN: 'Administración', CUMPLIMIENTO: 'Cumplimiento', SEGUROS: 'Seguros', TRACKER: 'Tracker GPS', LEGAL: 'Legal', MERCADEO: 'Mercadeo',
  OPERACIONES: 'Operaciones', COBRANZA: 'Cobranza', SISTEMA: 'Sistema'
};
/* módulo del Centro de Gestión → roles de Ventas que atiende */
VT.MOD_ROLES = {credito: ['CREDITO'], cobranza: ['COBRANZA'], admin: ['ADMIN'], finanzas: ['FINANZAS'], comercial: ['COMERCIAL'],
  legal: ['LEGAL'], mercadeo: ['MERCADEO'], operaciones: ['OPERACIONES', 'SEGUROS', 'TRACKER']};
VT.rolesDeMods = mods => [...new Set((mods || []).flatMap(m => VT.MOD_ROLES[m] || []))];

/* ---------- catálogo de documentos ----------
   rev: rol que valida (null = basta la presencia del soporte). aplica(c): si el requisito aplica al expediente. */
const D = (tipo, nombre, o) => Object.assign({tipo, nombre, parte: 'COMPRADOR', solicita: 'Llévatelo', rev: null, vence: false, multi: false, grupo: 'comprador', aplica: () => true, vis: ['ALIADO']}, o);
const nat = c => (c.exp.tipo || 'natural') === 'natural', jur = c => c.exp.tipo === 'juridica';
/* Reglas de etapas únicamente para expedientes originados en Aliados. */
const esCanalAliado = c => c.exp?.canal === 'aliado';
const recaudoPosteriorAliado = d => ['ISLR', 'CARTA_ISLR', 'REF_BANC'].includes(d.tipo);
const comp = c => c.exp.comprador || {}, vend = c => c.exp.vendedor || {}, cond = c => (c.exp.veh || {}).condicion || {usado: 'USADO', nuevo: 'NUEVO', nuevo_cb: 'NUEVO'}[(c.exp.financiamiento || {}).cond];
/* edad cumplida a hoy (hora de Venezuela) */
VT.edad = f => { const m = String(f || '').match(/^(\d{4})-(\d\d)-(\d\d)/); if (!m) return null; const h = VT.hoyVE().split('-').map(Number); let e = h[0] - +m[1]; if (h[1] < +m[2] || (h[1] === +m[2] && h[2] < +m[3])) e--; return e; };
/* de 18 a 21 años la solicitud lleva fiador (misma regla de la plataforma de clientes) */
VT.requiereFiador = c => { if (!nat(c)) return false; const e = VT.edad(comp(c).nacimiento); return (e != null && e >= 18 && e <= 21) || !!(c.exp.fiador || {}).requerido; };
const fia = c => VT.requiereFiador(c);
/* capacidad de pago mensual: la menor entre el 30% del ingreso y el 70% de (ingreso - egresos) */
VT.capacidad = p => { const i = +p.ingreso || 0, g = +p.egreso || 0; if (!(i > 0)) return null; return Math.max(0, Math.round(Math.min(i * 0.3, (i - g) * 0.7) * 100) / 100); };
VT.DOCS = [
  D('CED_COMP', 'Cédula de identidad vigente y legible', {solicita: 'Crédito y Legal', rev: 'CREDITO', vence: true, aplica: nat, credito: true, legal: true, seguro: true, vis: ['ALIADO', 'CLIENTE']}),
  D('RIF_COMP', 'RIF vigente (formato nuevo SENIAT)', {solicita: 'Llévatelo y Legal', rev: 'CREDITO', vence: true, aplica: nat, credito: true, legal: true, vis: ['ALIADO', 'CLIENTE']}),
  D('CERT_ING', 'Certificación de ingresos', {rev: 'CREDITO', aplica: nat, credito: true, vis: ['ALIADO', 'CLIENTE']}),
  D('CONST_TRAB', 'Constancia de trabajo', {rev: 'CREDITO', aplica: c => nat(c) && comp(c).laboral === 'dependiente', credito: true, vis: ['ALIADO', 'CLIENTE']}),
  D('EDO_CTA', 'Estados de cuenta bancarios de los últimos 3 meses', {rev: 'CREDITO', multi: true, periodo: true, aplica: nat, credito: true, vis: ['ALIADO', 'CLIENTE']}),
  D('ISLR', 'Declaración de ISLR', {solicita: 'Seguro de vida y Legal', rev: 'LEGAL', aplica: c => nat(c) && comp(c).declaraIslr !== false, legal: true, seguro: true, vis: ['ALIADO', 'CLIENTE']}),
  D('CARTA_ISLR', 'Carta de no declaración de ISLR', {solicita: 'Seguro de vida y Legal', rev: 'LEGAL', aplica: c => nat(c) && comp(c).declaraIslr === false, legal: true, seguro: true, pendiente: 'Aceptación definitiva de la carta por Legal', vis: ['ALIADO', 'CLIENTE']}),
  D('REF_BANC', 'Referencia bancaria', {solicita: 'Seguro de vida', aplica: nat, seguro: true, vis: ['ALIADO', 'CLIENTE']}),
  D('SOP_ING', 'Soportes adicionales de ingresos', {rev: 'CREDITO', multi: true, aplica: c => nat(c) && comp(c).tipoIngreso === 'otro', credito: true, vis: ['ALIADO', 'CLIENTE']}),
  D('LIC_COND', 'Licencia de conducir vigente y legible', {solicita: 'Crédito y Seguro', vence: true, aplica: nat, credito: true, seguro: true, vis: ['ALIADO', 'CLIENTE']}),
  D('CERT_MED', 'Certificado médico vigente y legible', {solicita: 'Crédito y Seguro', vence: true, aplica: nat, credito: true, seguro: true, vis: ['ALIADO', 'CLIENTE']}),
  D('SOP_CIVIL', 'Soporte legal del estado civil (acta de matrimonio, divorcio, defunción u otro)', {solicita: 'Crédito y Legal', rev: 'LEGAL', aplica: c => nat(c) && comp(c).civilCoincide === false, credito: true, legal: true, vis: ['ALIADO', 'CLIENTE']}),
  D('DECL_JURADA', 'Declaración jurada (planilla de Llévatelo)', {rev: 'CREDITO', aplica: nat, credito: true, vis: ['ALIADO', 'CLIENTE']}),
  D('DECL_DOLARES', 'Declaración de conocimiento de pago en dólares', {rev: 'CREDITO', aplica: nat, credito: true, vis: ['ALIADO', 'CLIENTE']}),
  D('FIA_CED', 'Cédula de identidad o pasaporte del fiador', {parte: 'FIADOR', grupo: 'fiador', solicita: 'Crédito', rev: 'CREDITO', vence: true, aplica: fia, credito: true, vis: ['ALIADO', 'CLIENTE']}),
  D('FIA_RIF', 'RIF vigente del fiador', {parte: 'FIADOR', grupo: 'fiador', solicita: 'Crédito', rev: 'CREDITO', vence: true, aplica: fia, credito: true, vis: ['ALIADO', 'CLIENTE']}),
  D('FIA_ING', 'Constancia o certificación de ingresos del fiador', {parte: 'FIADOR', grupo: 'fiador', solicita: 'Crédito', rev: 'CREDITO', aplica: fia, credito: true, vis: ['ALIADO', 'CLIENTE']}),
  D('FIA_EDO_CTA', 'Estados de cuenta del fiador (últimos 3 meses)', {parte: 'FIADOR', grupo: 'fiador', solicita: 'Crédito', rev: 'CREDITO', multi: true, periodo: true, aplica: fia, credito: true, vis: ['ALIADO', 'CLIENTE']}),
  D('FIA_RECIBO', 'Recibo de servicio del fiador', {parte: 'FIADOR', grupo: 'fiador', solicita: 'Crédito', rev: 'CREDITO', aplica: fia, credito: true, vis: ['ALIADO', 'CLIENTE']}),
  D('FIA_CARTA', 'Carta de residencia del fiador', {parte: 'FIADOR', grupo: 'fiador', solicita: 'Crédito', rev: 'CREDITO', aplica: fia, credito: true, vis: ['ALIADO', 'CLIENTE']}),
  D('CED_CONY', 'Cédula vigente del cónyuge', {parte: 'CONYUGE', solicita: 'Legal', rev: 'LEGAL', vence: true, aplica: c => nat(c) && comp(c).estadoCivil === 'casado', legal: true, vis: ['ALIADO', 'CLIENTE']}),
  D('RIF_CONY', 'RIF vigente del cónyuge (formato nuevo)', {parte: 'CONYUGE', solicita: 'Legal', rev: 'LEGAL', vence: true, aplica: c => nat(c) && comp(c).estadoCivil === 'casado', legal: true, vis: ['ALIADO', 'CLIENTE']}),
  D('SENT_DIV', 'Sentencia de divorcio legible', {solicita: 'Legal', rev: 'LEGAL', aplica: c => nat(c) && comp(c).estadoCivil === 'divorciado', legal: true, vis: ['ALIADO', 'CLIENTE']}),
  D('ACTA_CONST', 'Documento o acta constitutiva de la empresa', {solicita: 'Crédito y Legal', rev: 'LEGAL', aplica: jur, credito: true, legal: true, vis: ['ALIADO', 'CLIENTE']}),
  D('RIF_EMP', 'RIF vigente de la empresa (formato nuevo)', {solicita: 'Crédito y Legal', rev: 'CREDITO', vence: true, aplica: jur, credito: true, legal: true, vis: ['ALIADO', 'CLIENTE']}),
  D('CED_REP', 'Cédula vigente del representante que firmará', {parte: 'REPRESENTANTE', solicita: 'Crédito y Legal', rev: 'CREDITO', vence: true, aplica: jur, credito: true, legal: true, vis: ['ALIADO', 'CLIENTE']}),
  D('PODER_REP', 'Poder de representación', {parte: 'REPRESENTANTE', solicita: 'Legal', rev: 'LEGAL', aplica: c => jur(c) && comp(c).conPoder === true, legal: true, vis: ['ALIADO', 'CLIENTE']}),
  /* vehículo y vendedor */
  D('CERT_ORIGEN', 'Certificado de origen (0 km)', {parte: 'VEHICULO', grupo: 'vehiculo', solicita: 'Legal y Tracker', rev: 'LEGAL', aplica: c => cond(c) === 'NUEVO', legal: true}),
  D('FACTURA', 'Nota de entrega con el monto final (0 km)', {parte: 'VEHICULO', grupo: 'vehiculo', solicita: 'Administración y Legal', aplica: c => cond(c) === 'NUEVO', legal: true}),
  D('TITULO', 'Título de propiedad (usado)', {parte: 'VEHICULO', grupo: 'vehiculo', solicita: 'Legal', rev: 'LEGAL', aplica: c => cond(c) === 'USADO', legal: true}),
  D('PROFORMA', 'Proforma (usado)', {parte: 'VEHICULO', grupo: 'vehiculo', solicita: 'Administración y Legal', aplica: c => cond(c) === 'USADO', legal: true}),
  D('CERTICAR', 'Informe de condición / revisión Certicar', {parte: 'VEHICULO', grupo: 'vehiculo', solicita: 'Operaciones', aplica: () => false}),
  D('VEND_CED', 'Cédula vigente de quien consigna (dueño del vehículo)', {parte: 'VENDEDOR', grupo: 'vendedor', solicita: 'Legal', rev: 'LEGAL', vence: true, aplica: c => cond(c) === 'USADO' && vend(c).tipo === 'natural', legal: true}),
  D('VEND_RIF', 'RIF vigente de quien consigna (dueño del vehículo)', {parte: 'VENDEDOR', grupo: 'vendedor', solicita: 'Legal', rev: 'LEGAL', vence: true, aplica: c => cond(c) === 'USADO' && vend(c).tipo === 'natural', legal: true}),
  D('VEND_CED_CONY', 'Cédula vigente del cónyuge del vendedor', {parte: 'VENDEDOR_CONYUGE', grupo: 'vendedor', solicita: 'Legal', rev: 'LEGAL', vence: true, aplica: c => cond(c) === 'USADO' && vend(c).tipo === 'natural' && vend(c).estadoCivil === 'casado', legal: true}),
  D('VEND_RIF_CONY', 'RIF vigente del cónyuge del vendedor', {parte: 'VENDEDOR_CONYUGE', grupo: 'vendedor', solicita: 'Legal', rev: 'LEGAL', vence: true, aplica: c => cond(c) === 'USADO' && vend(c).tipo === 'natural' && vend(c).estadoCivil === 'casado', legal: true}),
  D('VEND_ACTA', 'Documento constitutivo de la empresa vendedora', {parte: 'VENDEDOR', grupo: 'vendedor', solicita: 'Legal', rev: 'LEGAL', aplica: c => cond(c) === 'USADO' && vend(c).tipo === 'juridica', legal: true}),
  D('VEND_RIF_EMP', 'RIF vigente de la empresa vendedora', {parte: 'VENDEDOR', grupo: 'vendedor', solicita: 'Legal', rev: 'LEGAL', vence: true, aplica: c => cond(c) === 'USADO' && vend(c).tipo === 'juridica', legal: true}),
  D('VEND_CED_REP', 'Cédula vigente del representante del vendedor', {parte: 'VENDEDOR', grupo: 'vendedor', solicita: 'Legal', rev: 'LEGAL', vence: true, aplica: c => cond(c) === 'USADO' && vend(c).tipo === 'juridica', legal: true}),
  D('VEND_PODER', 'Poder del representante del vendedor', {parte: 'VENDEDOR', grupo: 'vendedor', solicita: 'Legal', rev: 'LEGAL', aplica: c => cond(c) === 'USADO' && vend(c).tipo === 'juridica' && vend(c).conPoder === true, legal: true}),
  /* documentos del proceso (los cargan las áreas) */
  D('COT_VEH', 'Cotización formal del seguro del vehículo', {parte: 'SEGURO', grupo: 'proceso', solicita: 'Administración', aplica: () => false, vis: []}),
  D('COT_VIDA', 'Cotización formal del seguro de vida', {parte: 'SEGURO', grupo: 'proceso', solicita: 'Administración', aplica: () => false, vis: []}),
  D('TABLA_DEF', 'Tabla de amortización definitiva', {parte: 'OPERACION', grupo: 'proceso', aplica: () => false, vis: ['ALIADO', 'CLIENTE']}),
  D('COMP_INICIAL', 'Comprobante de pago de la inicial', {parte: 'PAGO', grupo: 'proceso', aplica: () => false, vis: ['ALIADO', 'CLIENTE']}),
  D('CONST_CONTRAT', 'Constancia de contratación de seguros', {parte: 'SEGURO', grupo: 'proceso', aplica: () => false, vis: []}),
  D('COMP_SEG', 'Comprobante de pago de pólizas', {parte: 'PAGO', grupo: 'proceso', aplica: () => false, vis: []}),
  D('POL_VEH', 'Póliza del vehículo emitida', {parte: 'SEGURO', grupo: 'proceso', aplica: () => false, vis: ['ALIADO']}),
  D('POL_VIDA', 'Póliza de vida emitida', {parte: 'SEGURO', grupo: 'proceso', aplica: () => false, vis: ['ALIADO']}),
  D('TARJETA_GRUERO', 'Tarjeta de Tu Gruero', {parte: 'SEGURO', grupo: 'proceso', aplica: () => false, vis: ['ALIADO']}),
  D('COMP_GPS', 'Comprobante de pago del GPS', {parte: 'PAGO', grupo: 'proceso', aplica: () => false, vis: []}),
  D('INTT', 'Revisión de tránsito (INTT)', {parte: 'VEHICULO', grupo: 'proceso', aplica: () => false, vis: ['ALIADO']}),
  D('REV_MEC', 'Informe de revisión mecánica', {parte: 'VEHICULO', grupo: 'proceso', aplica: () => false, vis: ['ALIADO']}),
  D('COMP_LIQ', 'Comprobante de liquidación al concesionario', {parte: 'PAGO', grupo: 'proceso', aplica: () => false, vis: ['ALIADO']}),
  D('CONTRATO', 'Contrato y anexos', {parte: 'LEGAL', grupo: 'proceso', aplica: () => false, vis: []}),
  D('CONTRATO_FIRMADO', 'Documento de compraventa notariado y firmado', {parte: 'LEGAL', grupo: 'proceso', aplica: () => false, vis: ['ALIADO']}),
  D('PUB', 'Planilla Única Bancaria (PUB)', {parte: 'LEGAL', grupo: 'proceso', aplica: () => false, vis: []}),
  D('COMP_PUB', 'Comprobante de pago de la PUB', {parte: 'PAGO', grupo: 'proceso', aplica: () => false, vis: []}),
  D('FOTO_ENTREGA', 'Fotos y videos de la entrega', {parte: 'ENTREGA', grupo: 'proceso', aplica: () => false, vis: ['ALIADO'], video: true}),
  D('EVID_FIN', 'Soporte de la validación financiera', {parte: 'FINANZAS', grupo: 'proceso', aplica: () => false, vis: []})
];
VT.DOC = Object.fromEntries(VT.DOCS.map(d => [d.tipo, d]));
VT.PARTES = {COMPRADOR: 'Comprador', CONYUGE: 'Cónyuge del comprador', FIADOR: 'Fiador', REPRESENTANTE: 'Representante', TERCERO: 'Tercero pagador', VEHICULO: 'Vehículo', VENDEDOR: 'Vendedor', VENDEDOR_CONYUGE: 'Cónyuge del vendedor', SEGURO: 'Seguros', OPERACION: 'Operación', PAGO: 'Pagos', LEGAL: 'Legal', ENTREGA: 'Entrega', FINANZAS: 'Finanzas'};
VT.DOC_EST = {FALTANTE: 'Faltante', CARGADO: 'Cargado, por revisar', VALIDADO: 'Validado', OBSERVADO: 'Observado', VENCIDO: 'Vencido', NO_APLICA: 'No aplica'};

/* declaraciones juradas (B04). Los textos los valida Legal: hasta entonces se muestran como texto provisional */
VT.DECL = [
  {id: 'ORIGEN', nombre: 'Declaración jurada de origen de fondos y legitimación de capitales'},
  {id: 'DATOS', nombre: 'Declaración jurada de tratamiento de datos personales'},
  {id: 'DIVISAS', nombre: 'Declaración jurada de pago en moneda extranjera'}
];

/* ---------- configuración por defecto (se guarda en vta_config/general y la ajustan los responsables) ---------- */
VT.CONFIG_DEF = {
  sandbox: true, sandboxEmail: 'luis@llevatelo.com.ve',
  deptEmails: {CREDITO: [], COMERCIAL: [], FINANZAS: [], ADMIN: [], LEGAL: [], MERCADEO: [], OPERACIONES: [], COBRANZA: [], CUMPLIMIENTO: []},
  proveedores: {SEGUROS: {nombre: '', contacto: '', email: ''}, TRACKER: {nombre: '', contacto: '', email: ''}},
  apoderados: [],
  envioCredito: {requiereKyc: true, requiereDeclaraciones: false},
  aceptacion: 'expresa',          /* 'expresa' o 'por_pago' */
  receptorInicial: 'por_definir', /* se define en cada expediente */
  autorizaLiquidacion: 'FINANZAS',
  liquidacionTrasFirma: true,     /* PENDIENTE de definición: momento del desembolso */
  entrega: {inicial: true, gps: true, seguro: true, firma: true, liquidacion: false, material: true, usados: true},
  segurosBase: {vida: 60, vehiculo: 500}, /* montos base estándar (promedio de lo pagado): los cotiza Administración */
  urlBase: 'https://aliadosllevatelo.com'
};
VT.PENDIENTES_DEF = [
  ['FINANZAS', 'Fórmula, base y momento del cálculo del valor asegurable (mientras tanto, valor manual autorizado)', 'Se conservan los montos base estándar de la calculadora (promedio de lo pagado). Con el crédito aprobado, Administración cotiza los seguros y carga los montos definitivos en la tabla.'],
  ['FINANZAS', 'Regla de la fecha de primera cuota (evento que la define, periodicidad y excepciones)', 'Cobranza cobra a partir del mes siguiente a la fecha de entrega del vehículo.'],
  ['FINANZAS', 'Propósito y obligatoriedad de la «tabla de amortización del GPS»'],
  ['OPERACIONES', 'Tu Gruero: quién contrata y paga, cuándo se activa y cómo se confirma (0 km no aplica)', 'Administración contrata Tu Gruero y carga la tarjeta en la plataforma para que el concesionario vea el código (solo usados).'],
  ['ADMIN', 'Pago del GPS: responsable, importe, autorización y momento', 'Operaciones manda a instalar el GPS y entrega el kit, en paralelo con Administración y Legal.'],
  ['OPERACIONES', 'Revisión INTT: responsable, documentos, momento y validación (usados con traspaso)', 'Solo usados: Operaciones registra la revisión mecánica y la del INTT, con su informe, después de vincular el vehículo. Sin las dos aprobadas no se pasa al trámite para firma.'],
  ['LEGAL', 'Copia del cheque que respalda la operación de usados: emisor, momento y casos'],
  ['COMERCIAL', 'Seguros: formularios adicionales, documentos por tipo de seguro y orden de contratación/pago', 'Al confirmarse la inicial, Administración paga los seguros (para la emisión y el videoperitaje) y carga las pólizas en la plataforma.'],
  ['LEGAL', 'Mecanismo y textos de firma digital de las declaraciones; carta de no declaración de ISLR'],
  ['LEGAL', 'Aceptación de la confirmación del GPS por el concesionario como evidencia', 'La instalación del GPS la confirma Operaciones.'],
  ['LEGAL', 'Existencia y definición del acta formal de entrega', 'Legal carga el documento notariado y Operaciones y Ventas reconfirma la entrega: con las dos confirmaciones la venta queda concretada.'],
  ['CREDITO', 'Recaudos del comprador jurídico, representantes y KYC'],
  ['FINANZAS', 'Cálculo de la liquidación por convenio, impuestos, ajustes de notaría y momento del desembolso', 'Administración paga el vehículo al concesionario, al método de pago que tiene registrado en su cuenta maestra.'],
  ['MERCADEO', 'Requisitos mínimos de fotos y publicación; estándar de material y foto de entrega; consentimiento', 'Fotos y videos de la entrega: opcionales, los sube el concesionario y Mercadeo puede descargarlos.'],
  ['LEGAL', 'Checklist exacto y autoridad de la liberación de entrega', 'La firma y entrega es bajo supervisión de Legal, después de que Administración, Legal y Operaciones cierran sus tareas.'],
  ['SISTEMA', 'APIs reales de la plataforma de clientes (KYC), web principal, catálogo y correo'],
  ['SISTEMA', 'Políticas de plazos (SLA), escalamiento y retención']
];

/* ---------- estados ---------- */
VT.TEST = {BLOQUEADA: 'Bloqueada', PENDIENTE: 'Pendiente', EN_REVISION: 'En revisión', OBSERVADA: 'Observada', COMPLETADA: 'Completada', NO_APLICA: 'No aplica', CANCELADA: 'Cancelada'};
VT.ABIERTA = e => e === 'PENDIENTE' || e === 'EN_REVISION' || e === 'OBSERVADA';

/* ---------- contexto: helpers sobre los datos cargados ---------- */
VT.docEstado = (c, tipo) => {
  const d = (c.docs || {})[tipo];
  if (!d || !d.versiones || !d.versiones.length) return 'FALTANTE';
  if (d.estado === 'OBSERVADO' || d.estado === 'VALIDADO') return d.estado;
  const meta = VT.DOC[tipo];
  if (meta && !meta.rev) return 'VALIDADO';
  return 'CARGADO';
};
/* Revisión de Crédito independiente de las validaciones de Legal y del estado
   de carga. Solo la función del servidor escribe d/revisionDocumental.
   Las decisiones se vinculan a cada objeto inmutable de Storage, no a un nombre. */
VT.esRecaudoInicial = d => !!d && ['comprador','fiador','tercero'].includes(d.grupo);
VT.archivoClave = a => JSON.stringify([a.path||'', a.sha256||'', a.nombre||'', a.bytes||0, a.tipo||'']);
// Firestore no garantiza el orden de las claves de los mapas entre lecturas.
const ordenarMapaDocumento = x => Array.isArray(x) ? x.map(ordenarMapaDocumento) :
  x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map(k=>[k,ordenarMapaDocumento(x[k])])) : x;
VT.mismasVersionesDocumentales = (a,b) => JSON.stringify(ordenarMapaDocumento(a||[])) === JSON.stringify(ordenarMapaDocumento(b||[]));
VT.archivosRevision = (c,t) => {
  const vs=c.docs?.[t]?.versiones,v=Array.isArray(vs)?vs.at(-1):null, r=c.d?.revisionDocumental?.docs?.[t]||[];
  if(!Array.isArray(v?.archivos))return [];
  const duplicados=new Set();
  return v.archivos.map((a,i)=>{
    if(!a||typeof a.path!=='string'||!a.path.startsWith('ventas/'+c.id+'/'+t+'/')||a.path.split('/').length!==4||typeof a.nombre!=='string'||!a.nombre||duplicados.has(a.path)){
      return {i,version:v.v,clave:'',path:'',nombre:'Archivo inválido',estado:'pendiente',nota:'Debe cargarse un archivo válido.',invalido:true};
    }
    duplicados.add(a.path);
    const k=VT.archivoClave(a), prev=r.find(x=>x.clave===k);
    return {i,version:v.v,clave:k,path:a.path,nombre:a.nombre,estado:prev?.estado||'pendiente',nota:prev?.nota||'',en:prev?.en||''};
  });
};
VT.revisionDocumental = c => {
  const k=dec(c,'credito')||{};
  if(dec(c,'cancel')||dec(c,'cobranza')||['APROBADO','APROBADO_COND','RECHAZADO'].includes(k.estado))return {estado:'no_aplica',docs:[],total:0,aprobados:0,rechazados:0,pendientes:0};
  const docs=VT.DOCS.filter(d=>VT.esRecaudoInicial(d)&&((c.docs?.[d.tipo]?.versiones||[]).length||c.d?.revisionDocumental?.cantidades?.[d.tipo]||d.aplica(c)&&d.credito))
    .map(d=>({tipo:d.tipo,nombre:d.nombre,archivos:VT.archivosRevision(c,d.tipo)}));
  const ar=docs.flatMap(d=>d.archivos), aprobados=ar.filter(a=>a.estado==='aprobado').length, rechazados=ar.filter(a=>a.estado==='rechazado').length, pendientes=ar.length-aprobados-rechazados;
  const completa=VT.enviado(c)&&!VT.faltaRegistro(c).length&&VT.secciones(c).every(x=>x.ok)&&
    (!c.config?.envioCredito?.requiereDeclaraciones||VT.DECL.every(x=>c.firmas?.[x.id]));
  const faltantes=docs.filter(d=>!d.archivos.length||d.archivos.some(a=>a.invalido)||d.archivos.length<(c.d?.revisionDocumental?.cantidades?.[d.tipo]||0)).length;
  const estado=!completa?'no_iniciada':rechazados?'correccion':(!faltantes&&ar.length&&aprobados===ar.length)?'aprobada':'pendiente';
  return {estado,docs,total:ar.length,aprobados,rechazados,pendientes,faltantes};
};
VT.etiquetaRevision = r=>({pendiente:'Revisión documental',correccion:'Documentos por corregir',aprobada:'Pendiente de evaluación crediticia',no_iniciada:'',no_aplica:''})[r?.estado]||'';
VT.docOk = (c, t) => VT.docEstado(c, t) === 'VALIDADO';
VT.docCargado = (c, t) => ['CARGADO', 'VALIDADO'].includes(VT.docEstado(c, t));
VT.reqs = (c, filtro) => VT.DOCS.filter(d => d.aplica(c) && (!filtro || filtro(d)));
const dec = (c, k) => { const x = (c.d || {})[k]; return x && x.estado !== 'ANULADO' ? x : null; };
VT.dec = dec;
const tablaVigente = c => { const ts = (c.tablas || []).filter(t => t.estado === 'PUBLICADA'); ts.sort((a, b) => b.version - a.version); return ts[0] || null; };
VT.tablaVigente = tablaVigente;
const pagosDe = (c, concepto) => (c.pagos || []).filter(p => p.concepto === concepto && p.estado !== 'ANULADO');
VT.pagosDe = pagosDe;
const pagoValidado = (c, concepto) => pagosDe(c, concepto).some(p => p.estado === 'VALIDADO');
const firmaDecl = (c, id) => (c.firmas || {})[id] || null;
const cot = (c, k) => { const x = (c.cotiz || {})[k]; return x && x.estado !== 'ANULADA' ? x : null; };
const credito = c => dec(c, 'credito') || {};
/* Crédito puede aprobar, aprobar con condiciones, pedir más documentación (observar) o rechazar */
VT.APROBADOS = ['APROBADO', 'APROBADO_COND'];
const aprobado = c => VT.APROBADOS.includes(credito(c).estado);
/* vehículo vinculado del inventario (se vincula o se carga con el crédito aprobado) */
const conVeh = c => !!(c.exp.vehId && (c.exp.veh || {}).condicion);
/* usado o nuevo: el vehículo vinculado manda; si no hay, el tipo elegido en la calculadora (usado, nuevo con traspaso, nuevo con certificado en blanco) */
const esUsado = c => { const v = c.exp.veh || {}; if (c.exp.vehId && v.condicion) return v.condicion === 'USADO'; return (c.exp.financiamiento || {}).cond === 'usado'; };
/* solo usados: revisión mecánica e INTT aprobadas antes del trámite para firma */
const revAprob = (c, n) => (dec(c, n) || {}).estado === 'APROBADA';
const revOk = c => !esUsado(c) || (revAprob(c, 'revmec') && revAprob(c, 'revintt'));
const inicialOk = c => (dec(c, 'inicial') || {}).estado === 'CONFIRMADA';
const usado = c => cond(c) === 'USADO';
/* la ubicación (dirección y Google Maps) es la del concesionario, registrada en su cuenta maestra; en la venta solo va quién recibe al instalador del GPS */
const ubicOk = c => { const u = c.exp.ubicacion || {}; return !!(u.contacto && u.telefono && c.exp.ciudadFirma); };
/* la inicial la recibe el concesionario en sus cuentas (Llévatelo no recibe dinero en este proceso) */
const receptor = c => 'ALIADO';
VT.receptor = receptor;
/* ---------- solicitud de crédito: secciones (las mismas que completa el cliente en la plataforma de Llévatelo) ---------- */
const ld = (c, t) => VT.docCargado(c, t);
const lleno = v => v != null && String(v).trim() !== '';
VT.TIPOS_INGRESO = [['empleado', 'Empleado'], ['independiente', 'Independiente o profesional libre'], ['comerciante', 'Comerciante o empresario'], ['otro', 'Otro']];
VT.SOPORTE_CIVIL = [['acta_matrimonio', 'Acta de matrimonio'], ['acta_divorcio', 'Acta de divorcio'], ['acta_defuncion', 'Acta de defunción del cónyuge'], ['otro', 'Otro soporte legal aplicable']];
VT.secciones = c => { if (!nat(c)) return []; const p = comp(c), r = p.ref || {}, f = c.exp.fiador || {}, out = [];
  const S = (id, t, ok, docs, extra) => out.push(Object.assign({id, t, ok: !!ok, docs: (docs || []).filter(x => VT.DOC[x] && VT.DOC[x].aplica(c))}, extra || {}));
  S('basicos', 'Datos básicos', ['nombres', 'apellidos', 'cedula', 'nacimiento', 'email', 'telefono', 'ciudad'].every(k => lleno(p[k])) && +p.ingreso > 0 && +p.egreso > 0 && +p.egreso <= +p.ingreso);
  S('financiamiento', 'Financiamiento solicitado', finOk(c), [], {dep: VT.capacidad(p) == null || !(+p.egreso > 0), depTxt: 'Primero completa los datos básicos con los ingresos y egresos del cliente: de ahí sale cuánto puede pagar al mes.'});
  S('identidad', 'Documentos de identidad', ld(c, 'CED_COMP'), ['CED_COMP']);
  S('ingreso', 'Tipo de ingreso', lleno(p.tipoIngreso));
  S('validacion', 'Validación de ingresos', ld(c, 'CERT_ING') && ld(c, 'EDO_CTA') && (p.tipoIngreso === 'otro' ? ld(c, 'SOP_ING') : p.tipoIngreso === 'empleado' ? (!VT.DOC.CONST_TRAB.aplica(c) || ld(c, 'CONST_TRAB')) : lleno(p.descIngreso)), ['CERT_ING', 'EDO_CTA', 'SOP_ING', 'CONST_TRAB'], {dep: !lleno(p.tipoIngreso)});
  S('conducir', 'Documentos para conducir', ld(c, 'LIC_COND') && ld(c, 'CERT_MED'), ['LIC_COND', 'CERT_MED']);
  S('rif', 'RIF y dirección', lleno(p.rif) && ld(c, 'RIF_COMP') && (p.mismaDir === true || (p.mismaDir === false && lleno(p.dirActual))), ['RIF_COMP']);
  S('civil', 'Estado civil', lleno(p.estadoCivil) && (p.civilCoincide === true || (p.civilCoincide === false && lleno(p.soporteLegal) && ld(c, 'SOP_CIVIL')))
    && (p.estadoCivil !== 'casado' || (ld(c, 'CED_CONY') && ld(c, 'RIF_CONY'))) && (p.estadoCivil !== 'divorciado' || ld(c, 'SENT_DIV')), ['SOP_CIVIL', 'CED_CONY', 'RIF_CONY', 'SENT_DIV']);
  S('dependientes', 'Dependientes', p.dependientes === false || (p.dependientes === true && +p.nDep > 0));
  S('referencia', 'Referencia personal', ['nombre', 'telefono', 'relacion', 'tiempo'].every(k => lleno(r[k])));
  S('planillas', 'Planillas requeridas', ld(c, 'DECL_JURADA') && ld(c, 'DECL_DOLARES'), ['DECL_JURADA', 'DECL_DOLARES']);
  if (VT.requiereFiador(c)) S('fiador', 'Fiador', ['nombre', 'cedula', 'telefono', 'email'].every(k => lleno(f[k])) && VT.reqs(c, d => d.grupo === 'fiador').every(d => ld(c, d.tipo)), VT.reqs(c, d => d.grupo === 'fiador').map(d => d.tipo));
  return out; };
/* el financiamiento que pide el cliente, armado con la calculadora (con o sin vehículo en la plataforma) */
const finOk = c => { const f = c.exp.financiamiento || {}; if (!(+f.precio > 0 && +f.plazo > 0 && +f.cuota > 0)) return false;
  if (!nat(c)) return true; const cap = VT.capacidad(comp(c)); return cap != null && +f.cuota <= cap + 0.004; };
VT.finOk = finOk;
/* La revisión la asigna el servidor y cambia si Didit modifica la decisión. */
const bio = c => c.exp.didit || {};
const identidad = c => bio(c).proveedor === 'Didit' && !!bio(c).revision && ['VERIFICADA','REVISION_MANUAL'].includes(bio(c).estado);
const vigente = (c,n) => !!bio(c).revision && dec(c,n)?.revision === bio(c).revision;
const apto = c => vigente(c,'kyc') && dec(c,'kyc').estado === 'COMPLETADO';
const bioOk = c => identidad(c) && (bio(c).estado === 'VERIFICADA' || apto(c));
VT.bioOk = bioOk;
VT.enviado = c => enviado(c);
const enviado = c => bioOk(c) && vigente(c,'envio') && (apto(c) || (!dec(c,'kyc') && config(c).envioCredito.requiereKyc === false));
const compMin = c => { const p = comp(c); return nat(c) ? !!(p.nombres && p.apellidos && p.cedula && p.email && p.telefono) : !!(p.razonSocial && p.rif && p.email && p.telefono && (p.rep || {}).nombre); };
/* la tabla oficial la confirma el concesionario con el cliente */
/* aprobación final: la da el concesionario (portal de aliados) o el cliente (su portal), sobre la versión vigente de la tabla; cualquiera de las dos basta y tiene el mismo efecto */
const aprobDe = (c, n) => { const t = tablaVigente(c), a = dec(c, n); return !!(t && a && a.version === t.version && a.estado === 'ACEPTADA'); };
const aprobCli = c => aprobDe(c, 'aprobcli');
const aceptada = c => aprobDe(c, 'aceptacion') || aprobCli(c);
const config = c => Object.assign({}, VT.CONFIG_DEF, c.config || {});
const segListo = c => (dec(c, 'polizas') || {}).estado === 'LISTO';
const gpsOk = c => (dec(c, 'gps') || {}).instalado === true;
const kitOk = c => (dec(c, 'kit') || {}).estado === 'ENTREGADO';
const legal = c => dec(c, 'legal') || {};
const firmaOk = c => (legal(c).firma || {}).estado === 'CONFIRMADA';
const liqReg = c => pagoValidado(c, 'LIQUIDACION');
const tugrueroOk = c => ((dec(c, 'servicios') || {}).tugruero || {}).estado === 'ACTIVO';
const entregaOk = c => !!dec(c, 'entrega');
/* documentación de la venta que carga el concesionario después de recibir la inicial */
VT.faltanVenta = c => { const f = [];
  if (!conVeh(c)) return [F('Vehículo vinculado', 'ALIADO')];
  VT.reqs(c, d => d.grupo === 'vehiculo' || d.grupo === 'vendedor').forEach(d => { if (!VT.docCargado(c, d.tipo)) f.push(F(d.nombre, 'ALIADO')); });
  const v = vend(c); if (!(v.nombre && v.email && v.telefono)) f.push(F('Correo y teléfono de quien sale en el título', 'ALIADO'));
  const u = c.exp.ubicacion || {}; if (!(c.exp.orgUbic || {}).maps) f.push(F('Ubicación de Google Maps en «Mi concesionario» (cuenta maestra)', 'ALIADO'));
  if (!(u.contacto && u.telefono)) f.push(F('Persona que recibe al instalador del GPS', 'ALIADO'));
  if (!c.exp.ciudadFirma) f.push(F('Ciudad de firma', 'ALIADO'));
  if (!(c.exp.metodoPago && c.exp.metodoPago.cuenta)) f.push(F('Cuenta donde Llévatelo te pagará el saldo del vehículo', 'ALIADO'));
  return f; };
const ventaLista = c => inicialOk(c) && !VT.faltanVenta(c).length;
Object.assign(VT, {esUsado, revOk, aprobado, conVeh, inicialOk, ubicOk, compMin, aceptada, aprobCli, segListo, gpsOk, firmaOk, liqReg, kitOk, ventaLista, entregaOk});

/* ---------- catálogo de tareas del expediente (proceso acordado con Luis Neves, 29/12/2026) ----------
   Cada tarea: rol, fase, nombre, aplica(c), deps(c) → lista de faltantes [{t, r}], est(c) → 'COMPLETADA'|'OBSERVADA'|'EN_REVISION'|null */
const F = (t, r) => ({t, r});
const T = {};
const def = (code, o) => { T[code] = Object.assign({code, aplica: () => true, deps: () => [], est: () => null}, o); };

/* Lo que le falta al concesionario para terminar el registro: datos, secciones de la solicitud y recaudos de crédito.
   Mientras falte algo, a las áreas de Llévatelo (Crédito) no se les pide nada ni se les escribe. */
const faltaRegistro = c => { const f = [];
  if (!compMin(c)) f.push(F('Datos mínimos del cliente', 'ALIADO'));
  if (compMin(c) && !identidad(c)) f.push(F('Verificación biométrica del cliente', 'CLIENTE'));
  if (!nat(c) && !finOk(c)) f.push(F('Financiamiento solicitado (calculadora)', 'ALIADO'));
  VT.secciones(c).forEach(x => { if (!x.ok && !x.docs.length) f.push(F('Solicitud: ' + x.t, 'ALIADO')); });
  VT.reqs(c, d => d.credito).forEach(d => { if (!VT.docCargado(c, d.tipo)) f.push(F(d.nombre, 'ALIADO')); });
  return f; };
VT.faltaRegistro = faltaRegistro;

/* B · Registro de la solicitud y análisis de crédito */
def('B01', {fase: 'B', rol: 'ALIADO', nombre: 'Cargar información del cliente', est: c => compMin(c) ? 'COMPLETADA' : null,
  deps: () => []});
def('B01B', {fase: 'B', rol: 'CLIENTE', nombre: 'Verificación de identidad (biometría)',
  deps: c => compMin(c) ? [] : [F('Datos mínimos del cliente', 'ALIADO')],
  est: c => identidad(c) ? 'COMPLETADA' : ['RECHAZADA','EN_REVISION','INCOMPLETA','REVISAR_DOCUMENTO'].includes(bio(c).estado) ? 'EN_REVISION' : null});
def('B02', {fase: 'B', rol: 'SISTEMA', auto: true, nombre: 'Verificar identidad y cumplimiento con Didit',
  deps: c => faltaRegistro(c),
  est: c => { const k = identidad(c) && vigente(c,'kyc') ? dec(c,'kyc') : {}; return k.estado === 'COMPLETADO' ? 'COMPLETADA' : k.estado === 'FALLIDO' ? 'OBSERVADA' : null; }});
def('B04', {fase: 'B', rol: 'CLIENTE', nombre: 'Firmar declaraciones juradas',
  // La firma digital separada solo genera tarea cuando el requisito está activo.
  aplica: c => !esCanalAliado(c) || config(c).envioCredito?.requiereDeclaraciones === true || VT.DECL.every(x => firmaDecl(c, x.id)),
  deps: c => compMin(c) ? [] : [F('Datos mínimos del cliente', 'ALIADO')],
  est: c => VT.DECL.every(x => firmaDecl(c, x.id)) ? 'COMPLETADA' : null});
/* cuenta aprobada del concesionario donde Llévatelo le paga el saldo del vehículo (lo que no cubre la inicial, que recibe el concesionario) */
def('B05', {fase: c => esCanalAliado(c) ? 'D' : 'B', rol: 'ALIADO', nombre: 'Elegir la cuenta donde Llévatelo te pagará el saldo del vehículo',
  deps: c => esCanalAliado(c) ? [!aprobado(c) && F('Crédito aprobado', 'CREDITO'), aprobado(c) && !aceptada(c) && F('Aprobación final', 'ALIADO'), aprobado(c) && !revOk(c) && F('Revisión mecánica e INTT aprobadas', 'OPERACIONES')].filter(Boolean) : [],
  est: c => c.exp.metodoPago && c.exp.metodoPago.cuenta ? 'COMPLETADA' : null});
/* datos y documentos del vehículo: se piden en el trámite para firma, después de la aprobación final */
const trasAprobFinal = c => [!aceptada(c) && F('Aprobación final del concesionario o del cliente', 'ALIADO'), !revOk(c) && F('Revisión mecánica e INTT aprobadas', 'OPERACIONES')].filter(Boolean);
def('B06U', {fase: 'D', rol: 'ALIADO', nombre: 'Persona que recibe al instalador del GPS y ciudad de firma', aplica: c => conVeh(c), deps: trasAprobFinal,
  est: c => ubicOk(c) ? 'COMPLETADA' : null});
def('B06V', {fase: 'D', rol: 'ALIADO', nombre: 'Datos de quien sale en el título (correo y teléfono)', aplica: c => conVeh(c), deps: trasAprobFinal,
  est: c => { const v = vend(c); return v.tipo && v.nombre && v.email && v.telefono ? 'COMPLETADA' : null; }});
def('B07', {fase: 'B', rol: 'SISTEMA', auto: true, nombre: 'Enviar automáticamente la solicitud a Crédito',
  deps: c => { const cf = config(c), f = faltaRegistro(c);
    for (const x of VT.secciones(c)) if (!x.ok && !f.some(a => a.t === 'Solicitud: ' + x.t)) f.push(F('Solicitud: ' + x.t, 'ALIADO'));
    if (!f.length && !apto(c)) f.push(F(bio(c).estado === 'VERIFICADA' ? 'Confirmación automática de Didit' : 'Verificación adicional en el Centro de Gestión', 'SISTEMA'));
    if (cf.envioCredito.requiereDeclaraciones && !VT.DECL.every(x => firmaDecl(c, x.id))) f.push(F('Declaraciones juradas firmadas', 'CLIENTE'));
    return f; },
  est: c => enviado(c) ? 'COMPLETADA' : null});
def('B08', {fase: 'B', rol: 'CREDITO', nombre: 'Análisis de crédito (underwriting) y decisión',
  deps: c => !enviado(c) ? [F('Solicitud enviada a análisis', 'ALIADO')] :
    VT.revisionDocumental(c).estado !== 'aprobada' ? [F('Revisión documental aprobada', 'CREDITO')] : [F('Resultado de la evaluación crediticia', 'SISTEMA')],
  est: c => { const k = credito(c); if (aprobado(c) || k.estado === 'RECHAZADO') return 'COMPLETADA';
    if (k.estado === 'OBSERVADO') return (k.obs || []).some(o => o.doc ? VT.docEstado(c, o.doc) === 'OBSERVADO' : !o.resuelta) ? 'OBSERVADA' : null; return null; }});

def('B07D', {fase:'B',rol:'CREDITO',nombre:'Revisión documental',
  aplica:c=>!['no_aplica','no_iniciada'].includes(VT.revisionDocumental(c).estado),
  deps:c=>VT.revisionDocumental(c).estado==='correccion'&&!VT.revisionDocumental(c).pendientes?[F('Nuevos archivos del concesionario', 'ALIADO')]:[],
  est:c=>VT.revisionDocumental(c).estado==='aprobada'?'COMPLETADA':null});
def('B07A',{fase:'B',rol:'SISTEMA',nombre:'Evaluación crediticia',
  aplica:c=>!['no_aplica','no_iniciada'].includes(VT.revisionDocumental(c).estado),
  deps:c=>VT.revisionDocumental(c).estado==='aprobada'?[]:[F('Todos los archivos aprobados','CREDITO')]});

/* C · Crédito aprobado: el concesionario vincula el vehículo (del inventario o lo carga); Administración cotiza los seguros y carga los montos definitivos */
def('C04', {fase: 'C', rol: 'ALIADO', nombre: 'Vincular el vehículo: elegirlo del inventario o cargarlo',
  deps: c => aprobado(c) ? [] : [F('Crédito aprobado', 'CREDITO')],
  est: c => conVeh(c) ? 'COMPLETADA' : null});
VT.cotizacionesCargadas = c => ['COT_VIDA','COT_VEH'].every(t => VT.docCargado(c,t) && (c.docs[t]?.versiones||[]).slice(-1)[0]?.archivos?.some(a=>a.tipo==='application/pdf'));
def('C05', {fase: 'C', rol: 'ADMIN', nombre: c => VT.cotizacionesCargadas(c) ? 'Preparar tabla definitiva' : 'Cargar cotizaciones de seguros',
  deps: c => [!aprobado(c) && F('Crédito aprobado', 'CREDITO'), !conVeh(c) && F('Vehículo vinculado', 'ALIADO')].filter(Boolean),
  est: c => { const t = tablaVigente(c); if (!t) return null; if (!aceptada(c) && ['aceptacion', 'aprobcli'].some(n => { const a = dec(c, n); return a && a.estado === 'RECHAZADA' && a.version === t.version; })) return 'OBSERVADA'; return 'COMPLETADA'; }});
def('C06', {fase: 'C', rol: 'ALIADO', nombre: 'Aprobación final',
  deps: c => tablaVigente(c) ? [] : [F('Tabla oficial con los seguros definitivos', 'ADMIN')],
  est: c => aceptada(c) ? 'COMPLETADA' : null});
def('C06C', {fase: 'C', rol: 'CLIENTE', nombre: 'Aprobación final',
  deps: c => tablaVigente(c) ? [] : [F('Tabla oficial con los seguros definitivos', 'ADMIN')],
  est: c => { const t = tablaVigente(c), a = dec(c, 'aprobcli'); if (aceptada(c)) return 'COMPLETADA'; return t && a && a.version === t.version && a.estado === 'RECHAZADA' ? 'OBSERVADA' : null; }});

/* R · Revisión del vehículo (solo usados): revisión mecánica y del INTT; sin ellas no se pasa al trámite para firma */
const revEst = n => c => { const d = dec(c, n) || {}; return d.estado === 'APROBADA' ? 'COMPLETADA' : d.estado === 'OBSERVADA' ? 'OBSERVADA' : null; };
const revDeps = c => conVeh(c) ? [] : [F('Vehículo vinculado', 'ALIADO')];
def('R01', {fase: 'R', rol: 'OPERACIONES', nombre: 'Revisión mecánica del vehículo (usado)', aplica: c => esUsado(c), deps: revDeps, est: revEst('revmec')});
def('R02', {fase: 'R', rol: 'OPERACIONES', nombre: 'Revisión del INTT (usado)', aplica: c => esUsado(c), deps: revDeps, est: revEst('revintt')});

/* D · Inicial y documentación de la venta */
def('D01', {fase: 'D', rol: 'ALIADO', nombre: c => receptor(c) === 'LLEVATELO' ? 'Pagar la inicial a Llévatelo y reportar el pago' : 'Confirmar que recibiste el pago de la inicial',
  deps: c => [!tablaVigente(c) && F('Tabla oficial', 'ADMIN'), tablaVigente(c) && !aceptada(c) && F('Aprobación final del concesionario o del cliente', 'ALIADO'), !revOk(c) && F('Revisión mecánica e INTT aprobadas', 'OPERACIONES')].filter(Boolean),
  est: c => inicialOk(c) ? 'COMPLETADA' : receptor(c) === 'LLEVATELO' && pagosDe(c, 'INICIAL').some(p => p.estado === 'REPORTADO') ? 'COMPLETADA' : pagosDe(c, 'INICIAL').some(p => p.estado === 'OBSERVADO') ? 'OBSERVADA' : null});
def('D01V', {fase: 'D', rol: 'ADMIN', nombre: 'Confirmar la inicial recibida en la cuenta de Llévatelo', aplica: c => receptor(c) === 'LLEVATELO',
  deps: c => pagosDe(c, 'INICIAL').some(p => p.estado === 'REPORTADO' || p.estado === 'VALIDADO') ? [] : [F('Pago de la inicial reportado', 'ALIADO')],
  est: c => inicialOk(c) ? 'COMPLETADA' : null});
def('D02', {fase: 'D', rol: 'ALIADO', nombre: 'Cargar la documentación de la venta',
  deps: c => inicialOk(c) ? [] : [F('Inicial confirmada', receptor(c) === 'LLEVATELO' ? 'ADMIN' : 'ALIADO')],
  est: c => ventaLista(c) ? 'COMPLETADA' : null});

/* E · Tareas en paralelo: Administración, Legal y Operaciones */
const trasInicial = c => inicialOk(c) ? [] : [F('Inicial confirmada', receptor(c) === 'LLEVATELO' ? 'ADMIN' : 'ALIADO')];
const trasVenta = c => ventaLista(c) ? [] : inicialOk(c) ? [F('Documentación de la venta completa', 'ALIADO')] : trasInicial(c);
def('E02', {fase: 'E', rol: 'ADMIN', nombre: 'Pagar los seguros y cargar las pólizas', deps: c => [...(esCanalAliado(c) && !aceptada(c) ? [F('Tabla definitiva aceptada', 'ALIADO')] : []), ...trasInicial(c)],
  est: c => segListo(c) ? 'COMPLETADA' : null});
def('E07G', {fase: 'E', rol: 'ADMIN', nombre: 'Contratar Tu Gruero y cargar la tarjeta', aplica: usado, deps: trasVenta,
  est: c => tugrueroOk(c) && VT.docCargado(c, 'TARJETA_GRUERO') ? 'COMPLETADA' : null});
def('F03', {fase: 'E', rol: 'ADMIN', nombre: 'Pagar el vehículo al concesionario', deps: trasVenta,
  est: c => liqReg(c) ? 'COMPLETADA' : null});
def('F04', {fase: 'E', rol: 'ALIADO', nombre: 'Confirmar que recibiste el pago del vehículo', opcional: true,
  deps: c => liqReg(c) ? [] : [F('Pago del vehículo registrado', 'ADMIN')],
  est: c => { const x = dec(c, 'liqacuse') || {}; return x.estado === 'RECIBIDO' ? 'COMPLETADA' : x.estado === 'DISCREPANCIA' ? 'OBSERVADA' : null; }});
def('G02', {fase: 'E', rol: 'LEGAL', nombre: 'Elaborar el contrato y cargarlo', deps: trasVenta,
  est: c => (legal(c).contrato || {}).estado === 'LISTO' && VT.docCargado(c, 'CONTRATO') ? 'COMPLETADA' : null});
def('G06', {fase: 'E', rol: 'LEGAL', nombre: 'Coordinar la notaría y cargar fecha, hora y firmante', deps: trasVenta,
  est: c => { const ci = legal(c).cita || {}; return ci.fecha && ci.hora && (ci.firmante || {}).nombre ? 'COMPLETADA' : null; }});
def('E06', {fase: 'E', rol: 'OPERACIONES', nombre: 'Instalar el GPS', deps: trasVenta,
  est: c => gpsOk(c) ? 'COMPLETADA' : (dec(c, 'gps') || {}).incidencia ? 'OBSERVADA' : null});
def('H01', {fase: 'E', rol: 'OPERACIONES', nombre: 'Entregar el kit de entrega', deps: trasVenta,
  est: c => kitOk(c) ? 'COMPLETADA' : (dec(c, 'kit') || {}).estado === 'FALTANTE' ? 'OBSERVADA' : null});

/* H · Firma, entrega y cartera activa: cuando se cierran las tareas de Administración, Legal y Operaciones */
VT.checkCierre = c => { const it = [];
  it.push({t: 'Seguros pagados y pólizas cargadas', ok: segListo(c), r: 'ADMIN'});
  if (usado(c)) it.push({t: 'Tu Gruero contratado y tarjeta cargada', ok: tugrueroOk(c) && VT.docCargado(c, 'TARJETA_GRUERO'), r: 'ADMIN'});
  it.push({t: 'Vehículo pagado al concesionario', ok: liqReg(c), r: 'ADMIN'});
  it.push({t: 'Contrato elaborado y cargado', ok: (legal(c).contrato || {}).estado === 'LISTO' && VT.docCargado(c, 'CONTRATO'), r: 'LEGAL'});
  it.push({t: 'Notaría coordinada: fecha, hora y firmante', ok: T.G06.est(c) === 'COMPLETADA', r: 'LEGAL'});
  it.push({t: 'GPS instalado', ok: gpsOk(c), r: 'OPERACIONES'});
  it.push({t: 'Kit de entrega entregado', ok: kitOk(c), r: 'OPERACIONES'});
  return it; };
const trasPelotas = c => VT.checkCierre(c).filter(x => !x.ok).map(x => F(x.t, x.r));
def('G07', {fase: 'H', rol: 'LEGAL', nombre: 'Firma y entrega: cargar el documento notariado y confirmar la venta', deps: trasPelotas,
  est: c => firmaOk(c) && VT.docCargado(c, 'CONTRATO_FIRMADO') ? 'COMPLETADA' : (legal(c).firma || {}).estado === 'FALLIDA' ? 'OBSERVADA' : null});
def('H03', {fase: 'H', rol: 'OPERACIONES', nombre: 'Reconfirmar que el vehículo fue entregado', deps: trasPelotas,
  est: c => entregaOk(c) ? 'COMPLETADA' : null});
def('H04', {fase: 'H', rol: 'ALIADO', nombre: 'Subir fotos y videos de la entrega', opcional: true,
  deps: c => (legal(c).cita || {}).fecha ? [] : [F('Firma programada', 'LEGAL')],
  est: c => VT.docCargado(c, 'FOTO_ENTREGA') ? 'COMPLETADA' : null});
def('H05', {fase: 'H', rol: 'SISTEMA', nombre: 'El crédito pasa a la cartera activa de Cobranza', auto: true,
  deps: c => [!firmaOk(c) && F('Documento notariado y venta confirmada', 'LEGAL'), !entregaOk(c) && F('Entrega reconfirmada', 'OPERACIONES')].filter(Boolean),
  est: c => dec(c, 'cobranza') ? 'COMPLETADA' : null});
VT.TAREAS = T;
VT.FASES = {B: 'Registro y crédito', C: 'Seguros y tabla oficial', R: 'Revisión del vehículo (usados)', D: 'Inicial y documentos de la venta', E: 'Administración, Legal y Operaciones', H: 'Firma, entrega y cartera'};

/* tareas dinámicas por documento: carga (aliado/cliente) y revisión (área que valida) */
const tareasDoc = c => { const out = [];
  VT.reqs(c, d => d.grupo !== 'proceso').forEach(d => {
    const e = VT.docEstado(c, d.tipo);
    const posterior = esCanalAliado(c) && recaudoPosteriorAliado(d);
    const fase = posterior ? 'C' : d.grupo === 'vehiculo' || d.grupo === 'vendedor' ? 'D' : 'B';
    const esperaCredito = posterior && !aprobado(c);
    const espera = fase === 'D' && e === 'FALTANTE' && (!aceptada(c) || !revOk(c));
    const bloqueada = espera || (esperaCredito && (e === 'FALTANTE' || e === 'OBSERVADO'));
    out.push({code: 'B03.' + d.tipo, fase, rol: 'ALIADO', nombre: 'Cargar: ' + d.nombre, doc: d.tipo, solicita: d.solicita,
      faltan: esperaCredito && bloqueada ? [F('Crédito aprobado', 'CREDITO')] : espera ? trasAprobFinal(c) : [],
      estado: bloqueada ? 'BLOQUEADA' : e === 'FALTANTE' ? 'PENDIENTE' : e === 'OBSERVADO' ? 'OBSERVADA' : 'COMPLETADA', motivo: e === 'OBSERVADO' ? ((c.docs[d.tipo] || {}).obs || '') : ''});
    /* las revisiones de Crédito ocurren dentro de B08; las demás áreas tienen su tarea de revisión */
    if (d.rev && d.rev !== 'CREDITO' && e !== 'FALTANTE' && (!VT.esRecaudoInicial(d)||aprobado(c)))
      out.push({code: 'R.' + d.tipo, fase, rol: d.rev, nombre: 'Revisar: ' + d.nombre, doc: d.tipo,
        faltan: esperaCredito && e !== 'VALIDADO' && e !== 'OBSERVADO' ? [F('Crédito aprobado', 'CREDITO')] : [],
        estado: e === 'VALIDADO' || e === 'OBSERVADO' ? 'COMPLETADA' : esperaCredito ? 'BLOQUEADA' : 'EN_REVISION'});
  });
  return out; };

/* ---------- motor: evalúa todas las tareas a partir de los datos ---------- */
VT.evaluar = c => {
  c.config = c.config || {};
  const res = {}; const cancel = !!dec(c, 'cancel'), rech = credito(c).estado === 'RECHAZADO';
  for (const t of Object.values(T)) {
    const rol = typeof t.rol === 'function' ? t.rol(c) : t.rol;
    const fase = typeof t.fase === 'function' ? t.fase(c) : t.fase;
    let estado, motivo = '', faltan = [];
    if (!t.aplica(c)) estado = 'NO_APLICA';
    else {
      const e = t.est(c);
      if (e === 'COMPLETADA') estado = 'COMPLETADA';
      else { faltan = t.deps(c) || []; estado = e === 'OBSERVADA' ? 'OBSERVADA' : e === 'EN_REVISION' ? 'EN_REVISION' : faltan.length ? 'BLOQUEADA' : 'PENDIENTE'; }
      if (estado === 'OBSERVADA') motivo = t.code === 'B08' ? 'Crédito pidió más documentación' : t.code === 'B02' ? 'El KYC no se completó' : 'Requiere corrección';
    }
    if ((cancel || (rech && fase !== 'B')) && estado !== 'COMPLETADA' && estado !== 'NO_APLICA') estado = 'CANCELADA';
    res[t.code] = {code: t.code, fase, rol: estado === 'EN_REVISION' && t.revisor ? t.revisor : rol, rolBase: rol, nombre: typeof t.nombre === 'function' ? t.nombre(c) : t.nombre, estado, motivo, faltan, auto: !!t.auto, externo: !!t.externo, opcional: !!t.opcional, pendiente: t.pendiente || '', integracion: t.integracion || ''};
  }
  for (const t of tareasDoc(c)) { let estado = t.estado; if ((cancel || (esCanalAliado(c) && rech && t.fase !== 'B')) && estado !== 'COMPLETADA') estado = 'CANCELADA';
    if (t.code.startsWith('B03.') && dec(c, 'envio') && VT.DOC[t.doc].credito && estado === 'PENDIENTE') { /* sigue pendiente */ }
    res[t.code] = Object.assign({faltan: [], auto: false, externo: false, opcional: false, pendiente: VT.DOC[t.doc].pendiente || '', integracion: '', motivo: ''}, t, {estado, rolBase: t.rol}); }
  return res;
};

/* estado general derivado (no reemplaza las tareas paralelas) */
VT.estadoGeneral = (c, R) => {
  const k = credito(c);
  if (dec(c, 'cancel')) return 'CANCELADA';
  if (dec(c, 'cobranza')) return 'CERRADA_TRASPASO_A_COBRANZA';
  if (firmaOk(c) || entregaOk(c)) return 'PENDIENTE_LIBERACION_DE_ENTREGA';
  if ((legal(c).cita || {}).fecha && VT.checkCierre(c).every(x => x.ok)) return 'FIRMA_PROGRAMADA';
  if (ventaLista(c)) return 'EN_LEGAL';
  if (inicialOk(c)) return 'INICIAL_CONFIRMADA_PREPARACION';
  if (k.estado === 'RECHAZADO') return 'RECHAZADA';
  if (tablaVigente(c)) return aceptada(c) ? (revOk(c) ? 'PENDIENTE_INICIAL' : 'EN_REVISION_VEHICULO') : 'PENDIENTE_ACEPTACION';
  if (aprobado(c)) return conVeh(c) ? 'EN_COTIZACION' : 'APROBADA_SIN_VEHICULO';
  if (k.estado === 'OBSERVADO') return 'OBSERVADA';
  if (enviado(c)) return 'EN_CREDITO';
  if (compMin(c)) return faltaRegistro(c).length ? 'PENDIENTE_DE_ACTIVACION_O_RECAUDOS' : 'EN_ACTIVACION';
  return 'BORRADOR_REGISTRO';
};
VT.ESTADOS = {BORRADOR_REGISTRO: 'Borrador', PENDIENTE_DE_ACTIVACION_O_RECAUDOS: 'Registro en curso', EN_ACTIVACION: 'Verificación de identidad en revisión', EN_CREDITO: 'En análisis de crédito', OBSERVADA: 'Crédito pidió más documentación', RECHAZADA: 'Rechazada',
  APROBADA_SIN_VEHICULO: 'Aprobada · falta vincular el vehículo', EN_COTIZACION: 'Aprobada · Administración cotiza los seguros', PENDIENTE_ACEPTACION: 'Aprobación final pendiente', EN_REVISION_VEHICULO: 'Revisión mecánica e INTT',
  PENDIENTE_INICIAL: 'Pendiente de la inicial', INICIAL_CONFIRMADA_PREPARACION: 'Inicial recibida · documentos de la venta', EN_LEGAL: 'Trámite para firma', FIRMA_PROGRAMADA: 'Lista para la firma y entrega',
  PENDIENTE_LIBERACION_DE_ENTREGA: 'Firma y entrega en confirmación', ENTREGADA: 'Entregada', ENTREGADA_CON_EVIDENCIA_PENDIENTE: 'Entregada', CERRADA_TRASPASO_A_COBRANZA: 'En cartera activa (Cobranza)', CANCELADA: 'Cancelada'};
/* tablero (lo que ve el concesionario y el equipo): registro → análisis → crédito aprobado (aprobación final) → trámite para firma → cerradas / rechazadas */
VT.KANBAN = [['Registro', ['BORRADOR_REGISTRO', 'PENDIENTE_DE_ACTIVACION_O_RECAUDOS']], ['Análisis de crédito', ['EN_ACTIVACION', 'EN_CREDITO', 'OBSERVADA']],
  ['Crédito aprobado', ['APROBADA_SIN_VEHICULO', 'EN_COTIZACION', 'PENDIENTE_ACEPTACION']],
  ['Revisión del vehículo', ['EN_REVISION_VEHICULO']],
  ['Trámite para firma', ['PENDIENTE_INICIAL', 'INICIAL_CONFIRMADA_PREPARACION', 'EN_LEGAL', 'FIRMA_PROGRAMADA', 'PENDIENTE_LIBERACION_DE_ENTREGA', 'ENTREGADA_CON_EVIDENCIA_PENDIENTE', 'ENTREGADA']],
  ['Cerradas', ['CERRADA_TRASPASO_A_COBRANZA']], ['Rechazadas', ['RECHAZADA', 'CANCELADA']]];
/* las mismas etapas en el expediente: qué tareas pertenecen a cada una */
const ANALISIS = ['B02', 'B04', 'B07', 'B07D', 'B07A', 'B08'];
VT.ETAPAS = [['Registro', t => t.fase === 'B' && !ANALISIS.includes(t.code)], ['Análisis de crédito', t => ANALISIS.includes(t.code)],
  ['Crédito aprobado', t => t.fase === 'C'], ['Revisión del vehículo', t => t.fase === 'R', c => esUsado(c)], ['Trámite para firma', t => ['D', 'E'].includes(t.fase) || (t.fase === 'H' && t.code !== 'H05')], ['Cerrada', t => t.code === 'H05']];

/* Registro requiere todos los requisitos vigentes y envío efectivo. No da un dictamen. */
VT.estadoRegistro = c => {
  if (!esCanalAliado(c)) return null;
  const ss = VT.secciones(c), total = ss.length, completas = ss.filter(x => x.ok).length;
  const faltantes = VT.faltaRegistro(c).length;
  const declara = !config(c).envioCredito?.requiereDeclaraciones || VT.DECL.every(x => firmaDecl(c,x.id));
  const enviada = enviado(c);
  return {total, completas, faltantes, identidad: bioOk(c), enviada, declaraciones: declara,
    completada: total === completas && faltantes === 0 && declara && enviada};
};
VT.etapasProceso = (c, R = VT.evaluar(c)) => {
  const registro = VT.estadoRegistro(c);
  return VT.ETAPAS.map(([nom, en, ap], i) => {
    if (ap && !ap(c)) return {f:i,nom,n:0,ok:0,na:true,completa:false,abierta:false};
    const ts = Object.values(R).filter(t => en(t) && t.estado !== 'NO_APLICA' && !t.code.startsWith('R.') && !t.opcional);
    const ok=ts.filter(t=>t.estado==='COMPLETADA').length, n=ts.length;
    const r=i===0?registro:null;
    return {f:i,nom,n:r?.total?r.total:n,ok:r?.total?r.completas:ok,
      registro:!!r?.total,enviada:r?.enviada??false,
      completa:r?r.completada:n>0&&ok===n,abierta:ts.some(t=>VT.ABIERTA(t.estado))};
  });
};

/* resumen compacto que se guarda en el expediente (para listados, "Mis tareas" y el portal del aliado) */
VT.resumen = c => { const R = VT.evaluar(c), est = VT.estadoGeneral(c, R), t = {}, ab = {};
  for (const x of Object.values(R)) { if (x.estado === 'NO_APLICA') continue; t[x.code] = {e: x.estado, r: x.rol, n: x.nombre, f: x.fase, m: x.motivo || (x.faltan || []).slice(0, 3).map(f => f.t).join(' · ')};
    if (VT.ABIERTA(x.estado) && x.rol !== 'SISTEMA') ab[x.rol] = (ab[x.rol] || 0) + 1; }
  const pl = pagosDe(c, 'LIQUIDACION').find(p => p.estado === 'VALIDADO'), v = c.exp.veh || {};
  const liq = pl ? {estado: 'PAGADO', monto: pl.monto, fecha: pl.fecha, ref: pl.ref} : ventaLista(c) ? {estado: 'POR_PAGAR', monto: v.recibe != null ? v.recibe : v.precio} : null;
  const revision=VT.revisionDocumental(c); const {estado,total,aprobados,rechazados,pendientes}=revision;
  return {estado: est, tareas: t, abiertas: ab, roles: Object.keys(ab), liq, segurosCotizados: VT.cotizacionesCargadas(c), revisionDocumental:{estado,total,aprobados,rechazados,pendientes}, ...(esCanalAliado(c)?{registro:VT.estadoRegistro(c)}:{}), en: nowIso()}; };

/* Administración: una tarjeta por proceso activo; las esperas no generan tareas ni notificaciones. */
VT.ADMIN_PROCESOS = [['C05','Cotizar seguros'],['TABLA','Tabla definitiva por preparar'],['ESPERA','En espera'],['D01V','Confirmar inicial'],['E02','Pagar seguros'],['E07G','Contratar Tu Gruero'],['F03','Pagar al concesionario']];
VT.procesosAdmin = e => {
  const r=e.resumen||{}, ts=r.tareas||{};
  if(['CANCELADA','RECHAZADA','CERRADA_TRASPASO_A_COBRANZA'].includes(r.estado))return [];
  const out=Object.entries(ts).filter(([,t])=>t.r==='ADMIN'&&VT.ABIERTA(t.e)).map(([code,t])=>{
    const tabla=code==='C05'&&(r.segurosCotizados===true);
    return {key:tabla?'TABLA':code,code,t,n:tabla?'Revisar tabla definitiva':code==='C05'?'Cargar cotizaciones de seguros':t.n,active:true};
  });
  if(!out.some(x=>x.code==='C05') && ts.C05?.e==='COMPLETADA' && ['PENDIENTE_ACEPTACION','PENDIENTE_INICIAL','EN_REVISION_VEHICULO'].includes(r.estado) && !out.some(x=>x.code==='D01V')){
    out.push({key:'ESPERA',code:'',active:false,n:r.estado==='PENDIENTE_ACEPTACION'?'Esperando aceptación de la tabla':r.estado==='EN_REVISION_VEHICULO'?'Esperando revisión del vehículo e inicial':'Esperando confirmación de la inicial'});
  }
  return out;
};
VT.cuentaAdmin = rows => rows.reduce((n,e)=>n+VT.procesosAdmin(e).filter(x=>x.active).length,0);

/* ---------- acceso a datos (Firestore + Storage) ---------- */
let fb = null, db = null, st = null, actor = null;
VT.conectar = (firebaseNs, a) => { fb = firebaseNs; db = fb.firestore(); try { st = fb.storage ? fb.storage() : null; } catch (e) { st = null; } actor = a; VT.actor = a; VT.db = db; };
VT.setActor = a => { actor = a; VT.actor = a; };
const col = n => db.collection(n);
VT.col = col;
VT.expRef = id => col('vta_exp').doc(id);

VT.cargarConfig = async () => { try { const s = await col('vta_config').doc('general').get(); VT.config = Object.assign({}, VT.CONFIG_DEF, s.exists ? s.data() : {}); } catch (e) { VT.config = Object.assign({}, VT.CONFIG_DEF); }
  try { const f = await col('vta_config').doc('firmantes').get(); VT.config.firmantes = f.exists ? (f.data().lista || []) : []; } catch (e) { VT.config.firmantes = VT.config.firmantes || []; }
  return VT.config; };

/* carga todo lo que necesita el motor para un expediente. Cada lectura tolera falta de permiso (el aliado y el cliente ven menos) */
VT.cargar = async id => {
  const ref = VT.expRef(id), c = {id, d: {}, docs: {}, pagos: [], tablas: [], cotiz: {}, firmas: {}, ev: [], com: []};
  const s = await ref.get(); if (!s.exists) throw new Error('El expediente no existe o no tienes acceso.');
  c.exp = Object.assign({id}, s.data());
  const sub = async (n, fn) => { try { const q = await ref.collection(n).get(); q.forEach(fn); } catch (e) { c.parcial = true; } };
  await Promise.all([
    sub('d', x => { c.d[x.id] = x.data(); }), sub('docs', x => { c.docs[x.id] = Object.assign({id: x.id}, x.data()); }),
    sub('pagos', x => { c.pagos.push(Object.assign({id: x.id}, x.data())); }), sub('tablas', x => { c.tablas.push(Object.assign({id: x.id}, x.data())); }),
    sub('cotiz', x => { c.cotiz[x.id] = Object.assign({id: x.id}, x.data()); }), sub('firmas', x => { c.firmas[x.id] = Object.assign({id: x.id}, x.data()); })
  ]);
  c.config = VT.config || (await VT.cargarConfig());
  return c;
};
VT.cargarHistorial = async id => { const out = []; try { const q = await VT.expRef(id).collection('ev').orderBy('en', 'desc').limit(300).get(); q.forEach(x => out.push(Object.assign({id: x.id}, x.data()))); } catch (e) {} return out; };
VT.cargarCom = async id => { const out = []; try { const q = await col('vta_outbox').where('exp', '==', id).get(); q.forEach(x => out.push(Object.assign({id: x.id}, x.data()))); } catch (e) {} out.sort((a, b) => String(b.creado).localeCompare(String(a.creado))); return out; };

/* historial (auditoría): solo se agrega, nadie lo edita */
VT.evento = (id, accion, detalle, ent) => VT.expRef(id).collection('ev').add({en: nowIso(), por: actor.email || '', rol: actor.rolActivo || actor.tipo || '', tipo: actor.tipo || '', accion, detalle: String(detalle || '').slice(0, 900), ent: ent || ''}).catch(() => {});

/* número de expediente correlativo LV-AAAA-000123 */
VT.crearExpediente = async datos => {
  const y = hoyVE().slice(0, 4), cref = col('vta_config').doc('contador');
  const id = await db.runTransaction(async tx => { const s = await tx.get(cref); const n = (s.exists ? s.data().n || 0 : 0) + 1;
    const nid = 'LV-' + y + '-' + String(n).padStart(6, '0'); const eref = VT.expRef(nid);
    tx.set(cref, {n}, {merge: true}); tx.set(eref, Object.assign({}, datos, {id: nid, creado: nowIso(), creadoPor: actor.email, actualizado: nowIso()})); return nid; });
  await VT.evento(id, 'EXPEDIENTE_CREADO', 'Expediente creado por ' + (actor.nombre || actor.email));
  await VT.sincronizar(id);
  return id;
};

/* actualizar datos del expediente con historial de cambios */
VT.actualizarExp = async (id, cambios, motivo) => { await VT.expRef(id).set(Object.assign({}, cambios, {actualizado: nowIso(), actualizadoPor: actor.email}), {merge: true});
  await VT.evento(id, 'DATOS_ACTUALIZADOS', (motivo ? motivo + ' · ' : '') + Object.keys(cambios).join(', ')); return VT.sincronizar(id); };

/* decisiones y registros de cada área (subcolección d/{nombre}). El historial guarda la versión anterior */
VT.decidir = async (id, nombre, datos, accion, detalle) => { const ref = VT.expRef(id).collection('d').doc(nombre);
  let prev = null; try { const s = await ref.get(); prev = s.exists ? s.data() : null; } catch (e) {}
  const hist = ((prev && prev.hist) || []).slice(-20); if (prev) { const p = Object.assign({}, prev); delete p.hist; hist.push(p); }
  const base = Object.assign({}, prev || {}); delete base.hist;
  await ref.set(Object.assign(base, datos, {por: actor.email || actor.uid || '', en: nowIso(), hist}));
  await VT.evento(id, accion || nombre.toUpperCase(), detalle || ''); return VT.sincronizar(id); };

/* ---------- documentos versionados ---------- */
VT.MAX_MB = 15;
VT.TIPOS_OK = /^(application\/pdf|image\/(jpeg|png|webp|heic|heif))$/;
VT.MAX_MB_VIDEO = 200;
VT.TIPOS_VIDEO = /^(image\/(jpeg|png|webp|heic|heif)|video\/(mp4|quicktime|webm|3gpp))$/;
const sha256 = async f => { try { const b = await f.arrayBuffer(); const h = await crypto.subtle.digest('SHA-256', b); return [...new Uint8Array(h)].map(x => x.toString(16).padStart(2, '0')).join(''); } catch (e) { return ''; } };
VT.subirDoc = async (id, tipo, files, extra, reemplazo) => {
  if (!st) throw new Error('El almacenamiento de documentos todavía no está activado.');
  files = [...files]; if (!files.length) throw new Error('Selecciona un archivo.');
  const vid = !!(VT.DOC[tipo] || {}).video;
  for (const f of files) { const max = vid ? VT.MAX_MB_VIDEO : VT.MAX_MB; if (f.size > max * 1048576) throw new Error(f.name + ' pesa más de ' + max + ' MB.');
    if (vid ? !VT.TIPOS_VIDEO.test(f.type) : !VT.TIPOS_OK.test(f.type)) throw new Error(f.name + (vid ? ': usa foto (JPG, PNG, WEBP o HEIC) o video (MP4 o MOV).' : ': usa PDF o imagen (JPG, PNG, WEBP o HEIC).')); }
  const ref = VT.expRef(id).collection('docs').doc(tipo); let prev = null; try { const s = await ref.get(); prev = s.exists ? s.data() : null; } catch (e) {}
  const anterior=(prev?.versiones||[]).slice(-1)[0];
  if(reemplazo && (!VT.esRecaudoInicial(VT.DOC[tipo])||files.length!==1||anterior?.v!==reemplazo.version||
    VT.archivoClave(anterior?.archivos?.[reemplazo.i]||{})!==reemplazo.clave))throw new Error('El archivo cambió. Actualiza el expediente.');
  const v = ((prev && prev.versiones) || []).length + 1, arch = [];
  const nonce=Array.from(crypto.getRandomValues(new Uint8Array(8)),x=>x.toString(16).padStart(2,'0')).join('');
  for (let i = 0; i < files.length; i++) { const f = files[i]; const safe = f.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w.\-]+/g, '_').slice(-80);
    const path = 'ventas/' + id + '/' + tipo + '/v' + v + '-' + (i + 1) + '-' + nonce + '-' + safe;
    await st.ref(path).put(f, {contentType: f.type, customMetadata: {exp: id, tipo, version: String(v), por: actor.email || actor.uid || ''}});
    arch.push({path, nombre: f.name, tipo: f.type, bytes: f.size, sha256: await sha256(f)}); }
  const vigentes=reemplazo?anterior.archivos.map((a,i)=>i===reemplazo.i?arch[0]:a):arch;
  const ver = Object.assign({v, archivos: vigentes, por: actor.email || actor.uid || '', rol: actor.rolActivo || actor.tipo, en: nowIso()}, extra || {});
  const meta = VT.DOC[tipo] || {};
  await db.runTransaction(async tx=>{
    const actual=(await tx.get(ref)).data();
    if(!VT.mismasVersionesDocumentales(actual?.versiones,prev?.versiones))throw new Error('El expediente cambió mientras se cargaba. Actualiza e inténtalo de nuevo.');
    tx.set(ref,{tipo, parte: meta.parte || '', versiones: ((prev && prev.versiones) || []).concat([ver]), vigente: v, estado: meta.rev ? 'CARGADO' : 'VALIDADO', obs: '', validadoPor: meta.rev ? '' : 'automático (basta el soporte)', validadoEn: meta.rev ? '' : nowIso(), vis: meta.vis || []}, {merge: true});
  });
  await VT.evento(id, prev ? 'DOCUMENTO_SUSTITUIDO' : 'DOCUMENTO_CARGADO', (meta.nombre || tipo) + ' · versión ' + v + ' · ' + arch.map(a => a.nombre).join(', '), 'docs/' + tipo);
  await VT.sincronizar(id); return v;
};
VT.revisarDoc = async (id, tipo, ok, obs) => { if (!ok && !String(obs || '').trim()) throw new Error('Escribe qué hay que corregir.');
  await VT.expRef(id).collection('docs').doc(tipo).set({estado: ok ? 'VALIDADO' : 'OBSERVADO', obs: ok ? '' : String(obs).trim(), validadoPor: actor.email, validadoEn: nowIso()}, {merge: true});
  await VT.evento(id, ok ? 'DOCUMENTO_VALIDADO' : 'DOCUMENTO_OBSERVADO', (VT.DOC[tipo] || {}).nombre + (ok ? '' : ' · ' + obs), 'docs/' + tipo);
  return VT.sincronizar(id); };
/* descarga con permiso verificado en el servidor (sin URL pública permanente) y registro de quién descargó */
VT.descargar = async (id, tipo, a, v) => { if (!st) throw new Error('El almacenamiento de documentos todavía no está activado.');
  const u = fb.auth().currentUser; if (!u) throw new Error('Sesión vencida.');
  const tok = await u.getIdToken(); const bucket = st.ref().bucket;
  const r = await fetch('https://firebasestorage.googleapis.com/v0/b/' + bucket + '/o/' + encodeURIComponent(a.path) + '?alt=media', {headers: {Authorization: 'Firebase ' + tok}});
  if (!r.ok) throw new Error(r.status === 403 ? 'No tienes permiso para descargar este documento.' : 'No se pudo descargar (' + r.status + ').');
  const blob = await r.blob(); const url = URL.createObjectURL(blob); const el = document.createElement('a'); el.href = url; el.download = a.nombre || 'documento'; document.body.appendChild(el); el.click();
  setTimeout(() => { URL.revokeObjectURL(url); el.remove(); }, 2000);
  if (id) VT.evento(id, 'DOCUMENTO_DESCARGADO', ((VT.DOC[tipo] || {}).nombre || tipo) + ' · versión ' + (v || '') + ' · ' + (a.nombre || ''), 'docs/' + tipo);
};

/* ---------- avisos por correo (cola) ----------
   Se guardan en vta_outbox; un proceso de Apps Script los envía. En modo prueba no salen a destinatarios reales. */
const plant = {
  TAREA: (c, t, url) => ({asunto: '[Llévatelo] Tienes una tarea: ' + t.nombre + ' - ' + c.id, cuerpo: 'Hay una tarea pendiente para ' + (VT.ROLES[t.rol] || t.rol) + ' en el expediente ' + c.id + ' (' + VT.ESTADOS[VT.estadoGeneral(c)] + ').\n\nTarea: ' + t.nombre + '\n\nIngresa para completarla: ' + url}),
  CLIENTE_SOLICITUD_EN_CREDITO: (c, t, url) => ({asunto: '[Llévatelo] Recibimos tu solicitud completa - ' + c.id, cuerpo: '¡Hola! Recibimos tu solicitud y los recaudos. Tu identidad ya fue verificada y el equipo de Crédito revisará la validez de tus documentos antes de la evaluación crediticia.\n\nEsto no significa que el financiamiento esté aprobado. Te avisaremos cuando tengamos novedades o necesitemos información adicional.\n\nConsulta el estado de tu solicitud:\n' + url}),
  CREDITO_NUEVA_SOLICITUD: (c, t, url) => ({asunto: '[Llévatelo] Nueva solicitud para evaluar - ' + c.id, cuerpo: 'Se encuentra lista la solicitud de ' + ((c.exp.org || {}).nombre || 'un aliado') + '. Ingresa al expediente para revisar cada archivo. La evaluación crediticia solo podrá comenzar cuando todos los recaudos estén aprobados.\n\n' + url}),
  CLIENTE_CREDITO_APROBADO: (c,t,url) => {
    const k=credito(c),cond=k.estado==='APROBADO_COND';
    return {asunto:'[Llévatelo] '+(cond?'Tu solicitud ha sido aprobada con condiciones':'Tu solicitud ha sido aprobada')+' - '+c.id,
      cuerpo:(cond?'Tu solicitud ha sido aprobada con condiciones. Tu asesor te indicará cómo completarlas. ':'¡Felicitaciones! Tu solicitud de crédito con Llévatelo ha sido aprobada. ')+
      (conVeh(c)?'En breve recibirás la tabla definitiva de tu financiamiento para que puedas revisarla y aprobarla.':'Selecciona el vehículo que deseas con tu concesionario. Una vez seleccionado, recibirás la tabla definitiva de tu financiamiento para que puedas revisarla y aprobarla.')+
      '\n\nUna vez que apruebes las condiciones definitivas, te indicaremos los siguientes pasos para completar tu financiamiento.'};
  },
  ALIADO_RESULTADO_CREDITO: (c, t, url) => { const k = credito(c);
    if(c.exp.canal==='aliado'&&VT.APROBADOS.includes(k.estado)){
      const cond=k.estado==='APROBADO_COND';
      return {asunto:'[Llévatelo] '+(cond?'Solicitud de crédito aprobada con condiciones':'Solicitud de crédito aprobada')+' - '+c.id,
        cuerpo:(cond?'La solicitud de crédito del cliente ha sido aprobada con condiciones. Revisa las condiciones registradas antes de continuar. ':'La solicitud de crédito del cliente ha sido aprobada. ')+
        (conVeh(c)?'El vehículo ya está vinculado. Espera la tabla definitiva con los seguros cotizados y preséntala al cliente para su aprobación.':'Vincula el vehículo al expediente para que Administración pueda cotizar los seguros y preparar la tabla definitiva.')+
        '\n\nSolicita el pago de la inicial únicamente después de que el cliente acepte la tabla definitiva.\n\n'+url};
    }
    return {asunto: '[Llévatelo] Resultado de solicitud - ' + c.id, cuerpo: 'Estado: ' + ({APROBADO: 'Aprobada', APROBADO_COND: 'Aprobada con condiciones', RECHAZADO: 'Rechazada', OBSERVADO: 'Se solicita más documentación'}[k.estado] || k.estado) + '. ' + (VT.APROBADOS.includes(k.estado) ? 'Monto aprobado ' + money(k.monto, k.moneda) + ', plazo ' + VT.plazoTxt(k.plazo) + '. ' + (k.condiciones ? 'Condiciones: ' + k.condiciones + '. ' : '') + 'Administración cotiza ahora los seguros para emitir la tabla oficial. ' : k.motivo || '') + '\n\nRevisa el detalle en la plataforma.\n\n' + url}; },
  TABLA_DISPONIBLE: (c, t, url) => ({asunto: '[Llévatelo] Tabla oficial disponible - ' + c.id, cuerpo: 'Administración cargó los seguros definitivos y la tabla de amortización oficial ya está disponible. Revísala con el cliente y confírmala en la plataforma; después recibe la inicial y confirma que la recibiste.\n\n' + url}),
  ADMIN_COTIZAR_SEGUROS: (c,t,url) => ({asunto: '[Llévatelo] Tarea pendiente: cotizar seguros de vida y vehículo - ' + c.id, cuerpo: 'La solicitud fue aprobada y el vehículo ya está seleccionado.\n\nCliente: '+(jur(c)?comp(c).razonSocial||'':[comp(c).nombres,comp(c).apellidos].filter(Boolean).join(' '))+'\nVehículo: '+[c.exp.veh?.marca,c.exp.veh?.modelo,c.exp.veh?.anio].filter(Boolean).join(' ')+'\n\nSolicita ambas cotizaciones a la aseguradora y carga los dos PDF en Administración → Ventas → Mis tareas. No pagues aún los seguros. La tabla definitiva se presenta al cliente para su aprobación.\n\n'+url}),
  ADMIN_SEGUROS: (c, t, url) => ({asunto: '[Llévatelo] Inicial confirmada: pagar los seguros - ' + c.id, cuerpo: 'La tabla definitiva fue aceptada y la inicial está confirmada. Paga los seguros para que la aseguradora emita las pólizas y haga el videoperitaje. Registra el pago y carga las pólizas en Administración → Ventas.\n\n' + url}),
  FIRMANTE_FIRMA: (c, t, url) => { const ci = legal(c).cita || {}; return {asunto: '[Llévatelo] Tienes una firma en notaría - ' + c.id, cuerpo: 'Fuiste designado como firmante de Llévatelo.\n\nFecha: ' + dmy(ci.fecha) + '\nHora: ' + (ci.hora || '') + '\nLugar: ' + (ci.lugar || '') + '\nCiudad: ' + (ci.ciudad || '') + '\n' + (ci.instrucciones || '') + '\n\nExpediente: ' + url}; },
  PAGO_CONCESIONARIO: (c, t, url) => ({asunto: '[Llévatelo] Liquidación registrada - ' + c.id, cuerpo: 'Administración registró el pago correspondiente a tu vehículo. Consulta el detalle y descarga el comprobante en la plataforma. Si hay alguna diferencia, regístrala allí.\n\n' + url}),
  FIRMA_AGENDADA: (c, t, url) => { const ci = legal(c).cita || {}; return {asunto: '[Llévatelo] Firma coordinada - ' + c.id, cuerpo: 'Avísales al comprador y al vendedor cuándo y dónde deben ir a la firma.\n\nLugar: ' + (ci.lugar || '') + '\nFecha: ' + dmy(ci.fecha) + '\nHora: ' + (ci.hora || '') + '\nCiudad: ' + (ci.ciudad || '') + '\n' + (ci.instrucciones || '') + '\n\nDetalle: ' + url}; },
  COBRANZA_TRASPASO: (c, t, url) => { const x = dec(c, 'cobranza') || {}; return {asunto: '[Llévatelo] Nuevo crédito en la cartera activa - ' + c.id, cuerpo: 'Legal confirmó la venta con el documento notariado y Operaciones reconfirmó la entrega. El crédito pasa a la cartera activa.\n\nFecha de entrega: ' + dmy(x.fechaEntrega) + '\nPrimer cobro: ' + dmy(x.primerCobro) + '\n\n' + url}; },
  SEGUROS_COTIZACION: (c, t, url) => ({asunto: '[Llévatelo] Cotización de vehículo y vida - ' + c.id, cuerpo: 'Solicitamos cotización formal del seguro del vehículo y del seguro de vida (beneficiario: Llévatelo). El paquete autorizado (datos, valor asegurable, ubicación y contacto) está disponible en el enlace seguro:\n\n' + url + '\n\nPor ese mismo enlace puedes cargar las cotizaciones.'}),
  SEGUROS_CONTRATAR: (c, t, url) => ({asunto: '[Llévatelo] Inicial confirmada: proceder con la contratación - ' + c.id, cuerpo: 'La inicial está confirmada. Procede con la contratación y emisión conforme a las cotizaciones. Carga la constancia de contratación y luego las pólizas en:\n\n' + url}),
  TRACKER_ORDEN_GPS: (c, t, url) => ({asunto: '[Llévatelo] Solicitud de instalación GPS - ' + c.id, cuerpo: 'Solicitud de instalación de GPS. Vehículo, años de servicio, ubicación y contacto en el enlace seguro (incluye el certificado de origen si es 0 km):\n\n' + url + '\n\nPor ese enlace puedes proponer la fecha de instalación.'}),
  CLIENTE_BIOMETRIA: (c, t, url) => ({asunto: '[Llévatelo] Verifica tu identidad para seguir con tu solicitud - ' + c.id, cuerpo: 'Para seguir con tu solicitud de financiamiento necesitamos verificar tu identidad: ten a mano tu documento y tu teléfono para la selfie y la confirmación por SMS.\n\nEntra aquí y pulsa «Verificar mi identidad»:\n' + url}),
  CLIENTE_APROBACION_FINAL: (c, t, url) => ({asunto: '[Llévatelo] Tu crédito fue aprobado: revisa y da tu aprobación final - ' + c.id, cuerpo: 'Tu crédito con Llévatelo fue aprobado y ya está la tabla definitiva con la cuota, el plazo y la inicial.\n\nRevísala y da tu aprobación final para seguir con el trámite para la firma:\n' + url + '\n\nSi algo no te cuadra, puedes indicarlo en el mismo lugar y tu concesionario te contactará.'}),
  CLIENTE_DECLARACIONES: (c, t, url) => ({asunto: '[Llévatelo] Completa tus declaraciones para seguir con tu solicitud - ' + c.id, cuerpo: 'Para seguir con tu solicitud de financiamiento, ingresa a tu expediente y completa las declaraciones pendientes.\n\n' + url}),
  CLIENTE_INVITACION: (c, t, url) => { const a = c.exp.acceso || {}, org = (c.exp.org || {}).nombre || 'Tu concesionario';
    const como = a.estado === 'CREADO' ? 'Ingresa con tu correo y, como clave inicial, tu número de cédula (solo los números). Al entrar te pediremos crear una clave nueva y personal.'
      : 'Ingresa con tu correo y tu clave de Llévatelo. Si no la recuerdas, usa «¿Olvidaste tu clave?» en la misma página.';
    const pendiente = !identidad(c);
    const accion = pendiente ? 'Para continuar con el proceso, necesitamos que verifiques tu identidad. Ten a mano tu documento de identidad y tu teléfono.' : 'Para continuar, completa la información y las declaraciones pendientes.';
    return {asunto: '[Llévatelo] Tu solicitud está en marcha' + (pendiente ? ': verifica tu identidad para continuar' : ': completa tu registro') + ' - ' + c.id,
      cuerpo: '¡Hola! ' + org + ' registró tu solicitud de financiamiento con Llévatelo. Ya está en marcha.\n\n' + accion + '\n\n' + como + '\n\n' + (pendiente ? 'Entra a tu solicitud y pulsa «Verificar mi identidad»:' : 'Entra a tu solicitud:') + '\n' + url + '\n\nLuego podrás completar lo que falte, firmar tus declaraciones y consultar el estado de tu solicitud.'}; }
};
VT.PLANTILLAS = plant;
/* Identifica al comprador en todo aviso de un expediente dirigido al concesionario.
   El identificador se mantiene al final del asunto para el formato de correo existente. */
VT.correoPorRol = (c,rol,texto) => {
  if(rol!=='ALIADO')return texto;
  const p=comp(c), nombre=String(jur(c)?p.razonSocial||'':[p.nombres,p.apellidos].filter(Boolean).join(' ')).replace(/[\x00-\x1f\x7f]+/g,' ').replace(/\s+/g,' ').trim().slice(0,180);
  if(!nombre)return texto;
  const fin=' - '+c.id, asunto=texto.asunto.endsWith(fin)?texto.asunto.slice(0,-fin.length)+' · '+nombre+fin:texto.asunto+' · '+nombre;
  return {...texto,asunto,cuerpo:'Cliente: '+nombre+'\n\n'+texto.cuerpo};
};

const destinatarios = (c, rol) => { const cf = config(c);
  if (rol === 'ALIADO') return [(c.exp.org || {}).email].filter(Boolean);
  if (rol === 'CLIENTE') return [comp(c).email].filter(Boolean);
  if (rol === 'SEGUROS' || rol === 'TRACKER') return [((cf.proveedores || {})[rol] || {}).email].filter(Boolean);
  if (rol === 'FIRMANTE') return [((legal(c).cita || {}).firmante || {}).email].filter(Boolean);
  return ((cf.deptEmails || {})[rol] || []).filter(Boolean); };
VT.destinatarios = destinatarios;
const urlPara = (c, rol, extra) => { const b = config(c).urlBase || location.origin;
  if (rol === 'ALIADO') return b + '/?exp=' + c.id; if (rol === 'CLIENTE') return b + '/cliente/?exp=' + c.id;
  if (extra) return extra; return b + '/centro-gestion/?exp=' + c.id; };
/* encola un aviso; idempotente por clave (expediente + evento + tarea + versión + destinatario) */
VT.avisar = async (c, plantilla, rol, clave, extraUrl) => {
  const to = destinatarios(c, rol); const id = (c.id + '_' + clave + '_' + rol).replace(/[^\w.-]/g, '_').slice(0, 300);
  const t = VT.TAREAS[clave.split('_')[0]] || {nombre: clave, rol};
  const p = VT.correoPorRol(c, rol, (plant[plantilla] || plant.TAREA)(c, Object.assign({}, t, {rol}), urlPara(c, rol, extraUrl)));
  const ref = col('vta_outbox').doc(id);
  try { await db.runTransaction(async tx => { const s = await tx.get(ref); if (s.exists) return;
    tx.set(ref, {exp: c.id, plantilla, rol, clave, para: to, asunto: p.asunto, cuerpo: p.cuerpo, estado: to.length ? 'PENDIENTE' : 'SIN_DESTINATARIO', intentos: 0, error: to.length ? '' : 'No hay correo configurado para ' + (VT.ROLES[rol] || rol), creado: nowIso(), creadoPor: actor.email || actor.uid || ''}); }); }
  catch (e) { /* sin permiso para crear avisos: lo registra el siguiente participante interno */ }
  if (rol === 'ALIADO' && c.exp.orgId) { const nref = col('vta_notif').doc(id);
    try { const s = await nref.get(); if (!s.exists) await nref.set({orgId: c.exp.orgId, exp: c.id, titulo: p.asunto.replace(/^\[Llévatelo\]\s*/, '').replace(/\s*-\s*LV-\d{4}-\d{6}$/, ''), cuerpo: String(p.cuerpo).split('\n\n')[0].slice(0, 300), icono: 'sol', tono: plantilla === 'PAGO_CONCESIONARIO' ? 'green' : 'blue', en: nowIso(), leida: false}); } catch (e) {} }
};

/* ---------- alta de cuentas sin cerrar la sesión de quien la crea (cliente y asesores) ----------
   Usa una segunda instancia de Firebase solo para crear el usuario y la cierra enseguida. */
VT.APPCHECK_KEY = '6LdawzIuAAAAAGfCZKudFdvDKSEngW-L7DWaUQIL';
VT.crearCuenta = async (email, clave) => { const app2 = fb.initializeApp(fb.app().options, 'alta-' + Date.now());
  try { try { if (app2.appCheck) app2.appCheck().activate(new fb.appCheck.ReCaptchaEnterpriseProvider(VT.APPCHECK_KEY), true); } catch (e) {}
    const a2 = app2.auth(); try { await a2.setPersistence(fb.auth.Auth.Persistence.NONE); } catch (e) {}
    try { const r = await a2.createUserWithEmailAndPassword(email, clave); const uid = r.user.uid; await a2.signOut().catch(() => {}); return {uid}; }
    catch (e) { if (e.code === 'auth/email-already-in-use') return {existe: true}; throw e; } }
  finally { app2.delete().catch(() => {}); } };
/* clave inicial del cliente: su cédula, solo números */
VT.claveCedula = ced => String(ced || '').replace(/\D/g, '');
/* crea (o reconoce) la cuenta del cliente. Devuelve los datos de acceso que se guardan en el expediente */
VT.accesoCliente = async (email, cedula) => { email = String(email || '').trim().toLowerCase(); const ref = col('vta_cli').doc(email);
  try { const s = await ref.get(); if (s.exists && s.data().uid) return {estado: 'EXISTENTE', uid: s.data().uid, en: nowIso()}; } catch (e) {}
  const clave = VT.claveCedula(cedula); if (clave.length < 6) return {estado: 'SIN_CLAVE', en: nowIso(), motivo: 'La cédula tiene menos de 6 números: el cliente entra con el enlace a su correo.'};
  const r = await VT.crearCuenta(email, clave);
  if (r.existe) return {estado: 'EXISTENTE', en: nowIso()};
  await ref.set({uid: r.uid, debeCambiarClave: true, creado: nowIso()});
  return {estado: 'CREADO', uid: r.uid, en: nowIso(), por: actor.email || ''}; };

/* acceso seguro para proveedores sin cuenta: enlace con token, limitado a ese expediente, tareas y documentos */
VT.crearToken = async (c, rol, tareas, docs, paquete) => { const tok = [...crypto.getRandomValues(new Uint8Array(24))].map(x => x.toString(16).padStart(2, '0')).join('');
  const vence = new Date(Date.now() + 30 * 864e5).toISOString();
  await col('vta_tokens').doc(tok).set({exp: c.id, rol, tareas, docs, tipos: docs.map(d => d.tipo), paquete, vence, venceMs: Date.parse(vence), revocado: false, creado: nowIso(), creadoPor: actor.email || ''});
  await VT.evento(c.id, 'ENLACE_PROVEEDOR_CREADO', (VT.ROLES[rol] || rol) + ' · vence ' + dmy(vence.slice(0, 10)) + ' · documentos: ' + docs.map(d => (VT.DOC[d.tipo] || {}).nombre || d.tipo).join(', '));
  return config(c).urlBase + '/proveedor/?t=' + tok; };

/* paquetes mínimos autorizados para proveedores */
VT.paqueteSeguros = c => { const p = comp(c), v = c.exp.veh || {}, u = c.exp.ubicacion || {}, va = dec(c, 'valaseg') || {};
  return {comprador: {nombre: nat(c) ? [p.nombres, p.apellidos].join(' ') : p.razonSocial, cedula: p.cedula || p.rif || '', nacimiento: p.nacimiento || '', email: p.email || '', telefono: p.telefono || ''},
    vehiculo: {marca: v.marca, modelo: v.modelo, version: v.version || '', anio: v.anio, condicion: v.condicion, serial: v.vin || '', placa: v.placa || '', color: v.color || ''},
    titular: {nombre: vend(c).nombre || '', email: vend(c).email || '', telefono: vend(c).telefono || ''},
    valorAsegurable: {monto: va.monto, moneda: va.moneda || 'USD'}, ubicacion: {direccion: u.direccion || '', maps: u.maps || '', contacto: u.contacto || '', telefono: u.telefono || ''},
    beneficiarioVida: 'Llévatelo'}; };
VT.paqueteTracker = c => { const v = c.exp.veh || {}, u = c.exp.ubicacion || {}, t = tablaVigente(c) || {};
  return {vehiculo: {marca: v.marca, modelo: v.modelo, anio: v.anio, condicion: v.condicion, serial: v.vin || '', placa: v.placa || ''}, ubicacion: {direccion: u.direccion || '', maps: u.maps || '', contacto: u.contacto || '', telefono: u.telefono || '', notas: u.notas || ''}, anosServicio: t.gpsAnos || null}; };

/* ---------- sincronización: materializa tareas, resumen, acciones automáticas y avisos ---------- */
VT._sync = {};
VT.sincronizar = async id => {
  if (VT._sync[id]) return VT._sync[id];
  const run = (async () => {
    const c = await VT.cargar(id); const R = VT.evaluar(c); const prev = (c.exp.resumen || {}).tareas || {};
    const auto = [];
    /* acciones automáticas del sistema (una sola vez gracias a documentos con ID fijo) */
    /* con el documento notariado de Legal y la entrega reconfirmada por Operaciones, el crédito pasa solo a la cartera activa */
    if (R.H05.estado === 'PENDIENTE' && actor.tipo === 'interno') auto.push(async () => {
      const ref = VT.expRef(id).collection('d').doc('cobranza'), fe = (dec(c, 'entrega') || {}).fecha || hoyVE();
      const ok = await db.runTransaction(async tx => { const s = await tx.get(ref); if (s.exists) return false; tx.set(ref, {estado: 'INCORPORADO', auto: true, fechaEntrega: fe, primerCobro: VT.mesSiguiente(fe), por: 'sistema (' + (actor.email || '') + ')', en: nowIso()}); return true; });
      if (ok) await VT.evento(id, 'CREDITO_EN_CARTERA_ACTIVA', 'Entrega ' + dmy(fe) + ' · primer cobro ' + dmy(VT.mesSiguiente(fe)));
    });
    for (const f of auto) { try { await f(); } catch (e) { console.warn('auto', e); } }
    const c2 = auto.length ? await VT.cargar(id) : c; const res = VT.resumen(c2);
    /* tareas que acaban de habilitarse → avisos (una vez por ciclo) */
    const ciclos = Object.assign({}, (c2.exp.resumen || {}).ciclos || {});
    const nuevas = Object.values(VT.evaluar(c2)).filter(x => VT.ABIERTA(x.estado) && !(prev[x.code] && VT.ABIERTA(prev[x.code].e) && prev[x.code].r === x.rol) && x.rol !== 'SISTEMA');
    // B01B y B04 nacen juntas cuando se completa el registro mínimo. Un solo correo inicial,
    // con ID fijo aunque dos sesiones sincronicen a la vez; los avisos de reapertura siguen separados.
    const inicioCliente = ['B01B', 'B04'];
    const primerAviso = nuevas.some(x => inicioCliente.includes(x.code)) &&
      inicioCliente.every(code => !ciclos[code] && !(prev[code] && VT.ABIERTA(prev[code].e)));
    if (primerAviso) await VT.avisar(c2, 'CLIENTE_INVITACION', 'CLIENTE', 'CLIENTE_INICIO_1');
    for (const x of nuevas) { ciclos[x.code] = (ciclos[x.code] || 0) + 1;
      if (primerAviso && inicioCliente.includes(x.code)) continue;
      // El ingreso automático y sus dos correos se registran en la misma transacción del servidor.
      if (['B08','B07D'].includes(x.code) && dec(c2,'envio')?.auto === true) continue;
      if(x.code==='C04'&&c2.exp.canal==='aliado'&&aprobado(c2))continue; /* el aviso de aprobación al aliado ya incluye el siguiente paso */
      if (x.code === 'B07D' && prev[x.code]) continue; /* una corrección recibida solo reactiva la tarea: sin correo */
      const pl = x.code === 'B08' ? 'CREDITO_NUEVA_SOLICITUD' : x.code === 'C06' ? 'TABLA_DISPONIBLE' : x.code === 'C05' && c2.exp.canal==='aliado' ? 'ADMIN_COTIZAR_SEGUROS' : x.code === 'E02' ? 'ADMIN_SEGUROS' : x.code === 'B04' ? 'CLIENTE_DECLARACIONES' : x.code === 'C06C' ? 'CLIENTE_APROBACION_FINAL' : x.code === 'B01B' ? 'CLIENTE_BIOMETRIA' : 'TAREA';
      if (x.externo && x.rol !== x.revisor) continue; /* a los proveedores les llega la orden con su enlace */
      if (x.code.startsWith('B03.') && prev[x.code]) { /* reapertura por observación: avisar */ }
      else if (x.code.startsWith('B03.')) continue; /* los recaudos iniciales no generan un correo por documento */
      if (x.code.startsWith('R.')) continue; /* las revisiones de documentos se ven en «Mis tareas», sin un correo por documento */
      if (x.rol === 'ALIADO' && x.fase === 'B' && x.code !== 'B07') continue; /* el concesionario está registrando: no se le escribe por cada dato */
      await VT.avisar(c2, pl, x.rol, x.code + '_' + ciclos[x.code]); }
    /* resultados que interesan al aliado */
    const k = credito(c2), kp = (c.exp.resumen || {}).credito;
    if (k.estado && k.estado !== 'EN_REVISION' && k.estado !== kp) {
      const clave='B08R_' + k.estado + '_' + ((k.hist || []).length + 1);
      await VT.avisar(c2,'ALIADO_RESULTADO_CREDITO','ALIADO',clave);
      if(c2.exp.canal==='aliado'&&VT.APROBADOS.includes(k.estado))await VT.avisar(c2,'CLIENTE_CREDITO_APROBADO','CLIENTE',clave);
    }
    if (R.C06 && R.C06.estado !== 'NO_APLICA' && tablaVigente(c2)) await VT.avisar(c2, 'TABLA_DISPONIBLE', 'ALIADO', 'C05T_' + tablaVigente(c2).version);
    if (liqReg(c2)) await VT.avisar(c2, 'PAGO_CONCESIONARIO', 'ALIADO', 'F03L_1');
    /* fecha y hora de la firma: al concesionario (avisa al comprador y al vendedor), a Operaciones y al firmante de Llévatelo */
    const cita = legal(c2).cita; if (cita && cita.fecha) { for (const r of ['ALIADO', 'OPERACIONES']) await VT.avisar(c2, 'FIRMA_AGENDADA', r, 'G06C_' + (cita.v || 1)); if ((cita.firmante || {}).email) await VT.avisar(c2, 'FIRMANTE_FIRMA', 'FIRMANTE', 'G06F_' + (cita.v || 1)); }
    if (dec(c2, 'cobranza')) await VT.avisar(c2, 'COBRANZA_TRASPASO', 'COBRANZA', 'H05C_1');
    /* el resumen se reemplaza completo (mergeFields), para que no queden tareas que ya no aplican */
    if (!c2.parcial) await VT.expRef(id).set({resumen: Object.assign(res, {ciclos, credito: k.estado || ''}), actualizado: nowIso()}, {mergeFields: ['resumen', 'actualizado']});
    return c2;
  })();
  VT._sync[id] = run; try { return await run; } finally { delete VT._sync[id]; }
};

/* ---------- inventario ---------- */
VT.VEH_EST = {BORRADOR: 'Borrador', EN_REVISION: 'Por aprobar', OBSERVADO: 'Rechazado', APROBADO: 'Aprobado', PUBLICADO: 'Publicado', RESERVADO: 'Reservado', VENDIDO: 'Vendido', RETIRADO: 'Retirado', NO_DISPONIBLE: 'Retirado'};
VT.subirFoto = async (vehId, file, carpeta) => { if (!st) throw new Error('El almacenamiento de archivos todavía no está activado.');
  if (file.size > VT.MAX_MB * 1048576) throw new Error('La foto pesa más de ' + VT.MAX_MB + ' MB.'); if (!/^image\//.test(file.type)) throw new Error('Usa una imagen JPG, PNG o WEBP.');
  const path = (carpeta === 'pub' ? 'pub/' : 'veh/') + vehId + '/' + (carpeta === 'pub' ? '' : 'orig/') + Date.now() + '-' + file.name.replace(/[^\w.\-]+/g, '_').slice(-60);
  await st.ref(path).put(file, {contentType: file.type}); return path; };
VT.urlPublica = path => { const b = (st && st.ref().bucket) || 'llevatelo-aliados.firebasestorage.app'; return 'https://firebasestorage.googleapis.com/v0/b/' + b + '/o/' + encodeURIComponent(path) + '?alt=media'; };
VT.verFoto = async path => { const u = fb.auth().currentUser; const tok = u ? await u.getIdToken() : ''; const b = st.ref().bucket;
  const r = await fetch('https://firebasestorage.googleapis.com/v0/b/' + b + '/o/' + encodeURIComponent(path) + '?alt=media', {headers: tok ? {Authorization: 'Firebase ' + tok} : {}}); if (!r.ok) throw new Error('Sin acceso a la foto'); return URL.createObjectURL(await r.blob()); };

})();
