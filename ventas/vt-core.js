/* Llévatelo · Ventas — núcleo compartido (catálogo, motor de tareas, datos, documentos, avisos).
   Lo usan el Centro de Gestión (personal interno), el portal de aliados, la página del cliente y la de proveedores.
   Regla general: el estado de cada tarea se DERIVA de los datos del expediente (documentos, decisiones, pagos),
   nunca se marca a mano; así no hay dobles ni saltos. Las escrituras son idempotentes (IDs fijos). */
(function(){
'use strict';
const VT = window.VT = window.VT || {};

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
Object.assign(VT, {esc, pad, hoyVE, nowIso, dmy, fh, money, r2, num, norm});

/* ---------- roles ---------- */
VT.ROLES = {
  ALIADO: 'Concesionario', CLIENTE: 'Cliente', CREDITO: 'Crédito y Cobranza', COMERCIAL: 'Comercial', FINANZAS: 'Finanzas',
  ADMIN: 'Administración', SEGUROS: 'Seguros', TRACKER: 'Tracker GPS', LEGAL: 'Legal', MERCADEO: 'Mercadeo',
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
const comp = c => c.exp.comprador || {}, vend = c => c.exp.vendedor || {}, cond = c => (c.exp.veh || {}).condicion;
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
  D('TER_CED', 'Cédula vigente del tercero pagador', {parte: 'TERCERO', grupo: 'tercero', solicita: 'Crédito', rev: 'CREDITO', vence: true, aplica: c => (c.exp.inicial || {}).origen === 'tercero', pendiente: 'Lista exacta de documentos del tercero pagador', vis: ['ALIADO']}),
  D('TER_RIF', 'RIF vigente del tercero pagador', {parte: 'TERCERO', grupo: 'tercero', solicita: 'Crédito', rev: 'CREDITO', vence: true, aplica: c => (c.exp.inicial || {}).origen === 'tercero', vis: ['ALIADO']}),
  /* vehículo y vendedor */
  D('CERT_ORIGEN', 'Certificado de origen (0 km)', {parte: 'VEHICULO', grupo: 'vehiculo', solicita: 'Legal y Tracker', rev: 'LEGAL', aplica: c => cond(c) === 'NUEVO', legal: true}),
  D('FACTURA', 'Factura del vehículo (0 km)', {parte: 'VEHICULO', grupo: 'vehiculo', solicita: 'Finanzas y Legal', rev: 'FINANZAS', aplica: c => cond(c) === 'NUEVO', finanzas: true, legal: true}),
  D('TITULO', 'Título de propiedad (usado)', {parte: 'VEHICULO', grupo: 'vehiculo', solicita: 'Legal', rev: 'LEGAL', aplica: c => cond(c) === 'USADO', legal: true}),
  D('PROFORMA', 'Proforma (usado)', {parte: 'VEHICULO', grupo: 'vehiculo', solicita: 'Finanzas', rev: 'FINANZAS', aplica: c => cond(c) === 'USADO', finanzas: true}),
  D('CERTICAR', 'Informe de condición / revisión Certicar', {parte: 'VEHICULO', grupo: 'vehiculo', solicita: 'Operaciones', rev: 'OPERACIONES', aplica: c => cond(c) === 'USADO'}),
  D('VEND_CED', 'Cédula vigente del vendedor', {parte: 'VENDEDOR', grupo: 'vendedor', solicita: 'Legal', rev: 'LEGAL', vence: true, aplica: c => !!cond(c) && vend(c).tipo === 'natural', legal: true}),
  D('VEND_RIF', 'RIF vigente del vendedor', {parte: 'VENDEDOR', grupo: 'vendedor', solicita: 'Legal', rev: 'LEGAL', vence: true, aplica: c => !!cond(c) && vend(c).tipo === 'natural', legal: true}),
  D('VEND_CED_CONY', 'Cédula vigente del cónyuge del vendedor', {parte: 'VENDEDOR_CONYUGE', grupo: 'vendedor', solicita: 'Legal', rev: 'LEGAL', vence: true, aplica: c => !!cond(c) && vend(c).tipo === 'natural' && vend(c).estadoCivil === 'casado', legal: true}),
  D('VEND_RIF_CONY', 'RIF vigente del cónyuge del vendedor', {parte: 'VENDEDOR_CONYUGE', grupo: 'vendedor', solicita: 'Legal', rev: 'LEGAL', vence: true, aplica: c => !!cond(c) && vend(c).tipo === 'natural' && vend(c).estadoCivil === 'casado', legal: true}),
  D('VEND_ACTA', 'Documento constitutivo de la empresa vendedora', {parte: 'VENDEDOR', grupo: 'vendedor', solicita: 'Legal', rev: 'LEGAL', aplica: c => !!cond(c) && vend(c).tipo === 'juridica', legal: true}),
  D('VEND_RIF_EMP', 'RIF vigente de la empresa vendedora', {parte: 'VENDEDOR', grupo: 'vendedor', solicita: 'Legal', rev: 'LEGAL', vence: true, aplica: c => !!cond(c) && vend(c).tipo === 'juridica', legal: true}),
  D('VEND_CED_REP', 'Cédula vigente del representante del vendedor', {parte: 'VENDEDOR', grupo: 'vendedor', solicita: 'Legal', rev: 'LEGAL', vence: true, aplica: c => !!cond(c) && vend(c).tipo === 'juridica', legal: true}),
  D('VEND_PODER', 'Poder del representante del vendedor', {parte: 'VENDEDOR', grupo: 'vendedor', solicita: 'Legal', rev: 'LEGAL', aplica: c => !!cond(c) && vend(c).tipo === 'juridica' && vend(c).conPoder === true, legal: true}),
  /* documentos del proceso (los cargan las áreas) */
  D('COT_VEH', 'Cotización formal del seguro del vehículo', {parte: 'SEGURO', grupo: 'proceso', solicita: 'Comercial', aplica: () => false, vis: []}),
  D('COT_VIDA', 'Cotización formal del seguro de vida', {parte: 'SEGURO', grupo: 'proceso', solicita: 'Comercial', aplica: () => false, vis: []}),
  D('TABLA_DEF', 'Tabla de amortización definitiva', {parte: 'OPERACION', grupo: 'proceso', aplica: () => false, vis: ['ALIADO', 'CLIENTE']}),
  D('COMP_INICIAL', 'Comprobante de pago de la inicial', {parte: 'PAGO', grupo: 'proceso', aplica: () => false, vis: ['ALIADO', 'CLIENTE']}),
  D('CONST_CONTRAT', 'Constancia de contratación de seguros', {parte: 'SEGURO', grupo: 'proceso', aplica: () => false, vis: []}),
  D('COMP_SEG', 'Comprobante de pago de pólizas', {parte: 'PAGO', grupo: 'proceso', aplica: () => false, vis: []}),
  D('POL_VEH', 'Póliza del vehículo emitida', {parte: 'SEGURO', grupo: 'proceso', aplica: () => false, vis: ['ALIADO']}),
  D('POL_VIDA', 'Póliza de vida emitida', {parte: 'SEGURO', grupo: 'proceso', aplica: () => false, vis: []}),
  D('COMP_GPS', 'Comprobante de pago del GPS', {parte: 'PAGO', grupo: 'proceso', aplica: () => false, vis: []}),
  D('INTT', 'Revisión de tránsito (INTT)', {parte: 'VEHICULO', grupo: 'proceso', rev: 'LEGAL', aplica: () => false, vis: ['ALIADO']}),
  D('COMP_LIQ', 'Comprobante de liquidación al concesionario', {parte: 'PAGO', grupo: 'proceso', aplica: () => false, vis: ['ALIADO']}),
  D('CONTRATO', 'Contrato y anexos', {parte: 'LEGAL', grupo: 'proceso', aplica: () => false, vis: []}),
  D('CONTRATO_FIRMADO', 'Contrato firmado y documentación final', {parte: 'LEGAL', grupo: 'proceso', aplica: () => false, vis: []}),
  D('PUB', 'Planilla Única Bancaria (PUB)', {parte: 'LEGAL', grupo: 'proceso', aplica: () => false, vis: []}),
  D('COMP_PUB', 'Comprobante de pago de la PUB', {parte: 'PAGO', grupo: 'proceso', aplica: () => false, vis: []}),
  D('FOTO_ENTREGA', 'Foto de entrega (cliente, vehículo, carpeta y material POP)', {parte: 'ENTREGA', grupo: 'proceso', aplica: () => false, vis: ['ALIADO']}),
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
  deptEmails: {CREDITO: [], COMERCIAL: [], FINANZAS: [], ADMIN: [], LEGAL: [], MERCADEO: [], OPERACIONES: [], COBRANZA: []},
  proveedores: {SEGUROS: {nombre: '', contacto: '', email: ''}, TRACKER: {nombre: '', contacto: '', email: ''}},
  apoderados: [],
  envioCredito: {requiereKyc: true, requiereDeclaraciones: false},
  aceptacion: 'expresa',          /* 'expresa' o 'por_pago' */
  receptorInicial: 'por_definir', /* se define en cada expediente */
  autorizaLiquidacion: 'FINANZAS',
  liquidacionTrasFirma: true,     /* PENDIENTE de definición: momento del desembolso */
  entrega: {inicial: true, gps: true, seguro: true, firma: true, liquidacion: false, material: true, usados: true},
  urlBase: 'https://aliadosllevatelo.com'
};
VT.PENDIENTES_DEF = [
  ['FINANZAS', 'Fórmula, base y momento del cálculo del valor asegurable (mientras tanto, valor manual autorizado)'],
  ['FINANZAS', 'Regla de la fecha de primera cuota (evento que la define, periodicidad y excepciones)'],
  ['FINANZAS', 'Propósito y obligatoriedad de la «tabla de amortización del GPS»'],
  ['OPERACIONES', 'Tu Gruero: quién contrata y paga, cuándo se activa y cómo se confirma (0 km no aplica)'],
  ['ADMIN', 'Pago del GPS: responsable, importe, autorización y momento'],
  ['OPERACIONES', 'Revisión INTT: responsable, documentos, momento y validación (usados con traspaso)'],
  ['LEGAL', 'Copia del cheque que respalda la operación de usados: emisor, momento y casos'],
  ['COMERCIAL', 'Seguros: formularios adicionales, documentos por tipo de seguro y orden de contratación/pago'],
  ['LEGAL', 'Mecanismo y textos de firma digital de las declaraciones; carta de no declaración de ISLR'],
  ['LEGAL', 'Aceptación de la confirmación del GPS por el concesionario como evidencia'],
  ['LEGAL', 'Existencia y definición del acta formal de entrega'],
  ['CREDITO', 'Recaudos del comprador jurídico, representantes y KYC; validación del tercero pagador'],
  ['FINANZAS', 'Cálculo de la liquidación por convenio, impuestos, ajustes de notaría y momento del desembolso'],
  ['MERCADEO', 'Requisitos mínimos de fotos y publicación; estándar de material y foto de entrega; consentimiento'],
  ['LEGAL', 'Checklist exacto y autoridad de la liberación de entrega'],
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
const aprobado = c => credito(c).estado === 'APROBADO';
const conVeh = c => !!(c.exp.vehId && (c.exp.veh || {}).condicion);
const inicialOk = c => (dec(c, 'inicial') || {}).estado === 'CONFIRMADA';
const usado = c => cond(c) === 'USADO';
const ubicOk = c => { const u = c.exp.ubicacion || {}; return !!(u.direccion && u.contacto && u.telefono && c.exp.ciudadFirma); };
/* ---------- solicitud de crédito: secciones (las mismas que completa el cliente en la plataforma de Llévatelo) ---------- */
const ld = (c, t) => VT.docCargado(c, t);
const lleno = v => v != null && String(v).trim() !== '';
VT.TIPOS_INGRESO = [['empleado', 'Empleado'], ['independiente', 'Independiente o profesional libre'], ['comerciante', 'Comerciante o empresario'], ['otro', 'Otro']];
VT.SOPORTE_CIVIL = [['acta_matrimonio', 'Acta de matrimonio'], ['acta_divorcio', 'Acta de divorcio'], ['acta_defuncion', 'Acta de defunción del cónyuge'], ['otro', 'Otro soporte legal aplicable']];
VT.secciones = c => { if (!nat(c)) return []; const p = comp(c), r = p.ref || {}, f = c.exp.fiador || {}, out = [];
  const S = (id, t, ok, docs, extra) => out.push(Object.assign({id, t, ok: !!ok, docs: (docs || []).filter(x => VT.DOC[x] && VT.DOC[x].aplica(c))}, extra || {}));
  S('basicos', 'Datos básicos', ['nombres', 'apellidos', 'cedula', 'nacimiento', 'email', 'telefono', 'ciudad'].every(k => lleno(p[k])) && +p.ingreso > 0 && +p.egreso > 0 && +p.egreso <= +p.ingreso);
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
const compMin = c => { const p = comp(c); return nat(c) ? !!(p.nombres && p.apellidos && p.cedula && p.email && p.telefono) : !!(p.razonSocial && p.rif && p.email && p.telefono && (p.rep || {}).nombre); };
const aceptada = c => { const t = tablaVigente(c), a = dec(c, 'aceptacion'); return !!(t && a && a.version === t.version && a.estado === 'ACEPTADA'); };
const config = c => Object.assign({}, VT.CONFIG_DEF, c.config || {});
const segListo = c => (dec(c, 'polizas') || {}).estado === 'LISTO';
const gpsOk = c => (dec(c, 'gps') || {}).instalado === true;
const firmaOk = c => ((dec(c, 'legal') || {}).firma || {}).estado === 'CONFIRMADA';
const liqReg = c => pagoValidado(c, 'LIQUIDACION');
const matOk = c => (dec(c, 'material') || {}).estado === 'CONFIRMADO';
const tugrueroOk = c => ((dec(c, 'servicios') || {}).tugruero || {}).estado === 'ACTIVO';
const inttOk = c => VT.docOk(c, 'INTT');
Object.assign(VT, {aprobado, conVeh, inicialOk, ubicOk, compMin, aceptada, segListo, gpsOk, firmaOk, liqReg, matOk});

/* ---------- catálogo de tareas del expediente ----------
   Cada tarea: rol, fase, nombre, aplica(c), deps(c) → lista de faltantes [{t, r}], est(c) → 'COMPLETADA'|'OBSERVADA'|'EN_REVISION'|null */
const F = (t, r) => ({t, r});
const T = {};
const def = (code, o) => { T[code] = Object.assign({code, aplica: () => true, deps: () => [], est: () => null}, o); };

def('B01', {fase: 'B', rol: 'ALIADO', nombre: 'Cargar información del cliente', est: c => compMin(c) ? 'COMPLETADA' : null,
  deps: () => []});
def('B02', {fase: 'B', rol: 'CREDITO', nombre: 'Activación de cuenta y KYC del cliente', integracion: 'Plataforma de clientes (KYC): pendiente de conectar. Se registra el resultado informado.',
  deps: c => compMin(c) ? [] : [F('Datos mínimos del cliente', 'ALIADO')],
  est: c => { const k = dec(c, 'kyc') || {}; return k.estado === 'COMPLETADO' ? 'COMPLETADA' : k.estado === 'FALLIDO' ? 'OBSERVADA' : null; }});
def('B04', {fase: 'B', rol: 'CLIENTE', nombre: 'Firmar declaraciones juradas',
  deps: c => compMin(c) ? [] : [F('Datos mínimos del cliente', 'ALIADO')],
  est: c => VT.DECL.every(x => firmaDecl(c, x.id)) ? 'COMPLETADA' : null});
def('B05', {fase: 'B', rol: 'ALIADO', nombre: 'Definir desde qué cuenta se pagará la inicial',
  aplica: c => (c.exp.inicial || {}).origen !== 'titular',
  est: c => { const o = (c.exp.inicial || {}).origen; if (o === 'titular') return 'COMPLETADA'; if (o === 'tercero') { const t = dec(c, 'tercero') || {}; return t.estado === 'VALIDADO' ? 'COMPLETADA' : t.estado === 'RECHAZADO' ? 'OBSERVADA' : null; } return null; }});
def('B05V', {fase: 'B', rol: 'CREDITO', nombre: 'Validar al tercero pagador', aplica: c => (c.exp.inicial || {}).origen === 'tercero',
  deps: c => VT.reqs(c, d => d.grupo === 'tercero').filter(d => !VT.docCargado(c, d.tipo)).map(d => F(d.nombre, 'ALIADO')).concat((c.exp.tercero || {}).nombre ? [] : [F('Datos del tercero pagador', 'ALIADO')]),
  est: c => { const t = dec(c, 'tercero') || {}; return t.estado === 'VALIDADO' ? 'COMPLETADA' : t.estado === 'RECHAZADO' ? 'OBSERVADA' : null; }});
def('B06', {fase: 'B', rol: 'ALIADO', nombre: 'Vincular vehículo del inventario', opcional: true,
  est: c => conVeh(c) ? 'COMPLETADA' : null});
def('B06U', {fase: 'B', rol: 'ALIADO', nombre: 'Ciudad de firma, ubicación y contacto del vehículo', aplica: c => conVeh(c),
  est: c => ubicOk(c) ? 'COMPLETADA' : null});
def('B06V', {fase: 'B', rol: 'ALIADO', nombre: 'Datos del vendedor (propietario real)', aplica: c => conVeh(c),
  est: c => { const v = vend(c); return v.tipo && v.nombre && v.email && v.telefono ? 'COMPLETADA' : null; }});
def('B07', {fase: 'B', rol: 'ALIADO', nombre: 'Enviar la solicitud a Crédito y Cobranza',
  deps: c => { const cf = config(c), f = [];
    if (!compMin(c)) f.push(F('Datos mínimos del cliente', 'ALIADO'));
    VT.secciones(c).forEach(x => { if (!x.ok && !x.docs.length) f.push(F('Solicitud: ' + x.t, 'ALIADO')); });
    VT.reqs(c, d => d.credito).forEach(d => { if (!VT.docCargado(c, d.tipo)) f.push(F(d.nombre, 'ALIADO')); });
    if (cf.envioCredito.requiereKyc && (dec(c, 'kyc') || {}).estado !== 'COMPLETADO') f.push(F('Activación y KYC del cliente', 'CREDITO'));
    if (cf.envioCredito.requiereDeclaraciones && !VT.DECL.every(x => firmaDecl(c, x.id))) f.push(F('Declaraciones juradas firmadas', 'CLIENTE'));
    return f; },
  est: c => dec(c, 'envio') ? 'COMPLETADA' : null});
def('B08', {fase: 'B', rol: 'CREDITO', nombre: 'Revisión y decisión crediticia',
  deps: c => dec(c, 'envio') ? [] : [F('Solicitud enviada a evaluación', 'ALIADO')],
  est: c => { const k = credito(c); if (k.estado === 'APROBADO' || k.estado === 'RECHAZADO') return 'COMPLETADA';
    if (k.estado === 'OBSERVADO') return (k.obs || []).some(o => o.doc ? VT.docEstado(c, o.doc) === 'OBSERVADO' : !o.resuelta) ? 'OBSERVADA' : null; return null; }});
def('C01', {fase: 'C', rol: 'FINANZAS', nombre: 'Determinar el valor asegurable', pendiente: 'Fórmula automática pendiente de Finanzas: valor manual autorizado',
  deps: c => [!aprobado(c) && F('Crédito aprobado', 'CREDITO'), !conVeh(c) && F('Vehículo vinculado', 'ALIADO')].filter(Boolean),
  est: c => dec(c, 'valaseg') ? 'COMPLETADA' : null});
def('C02', {fase: 'C', rol: 'SISTEMA', nombre: 'Solicitar cotizaciones a Seguros', auto: true,
  deps: c => { const f = [];
    if (!aprobado(c)) f.push(F('Crédito aprobado', 'CREDITO')); if (!conVeh(c)) f.push(F('Vehículo vinculado', 'ALIADO'));
    if (!dec(c, 'valaseg')) f.push(F('Valor asegurable validado', 'FINANZAS')); if (!ubicOk(c)) f.push(F('Ubicación y contacto del vehículo', 'ALIADO'));
    VT.reqs(c, d => d.seguro).forEach(d => { if (!VT.docCargado(c, d.tipo)) f.push(F(d.nombre, 'ALIADO')); });
    return f; },
  est: c => dec(c, 'segsol') ? 'COMPLETADA' : null});
const cotEst = k => c => { const x = cot(c, k) || {}; return x.estado === 'VALIDADA' ? 'COMPLETADA' : x.estado === 'RECIBIDA' ? 'EN_REVISION' : x.estado === 'OBSERVADA' ? 'OBSERVADA' : null; };
def('C03', {fase: 'C', rol: 'SEGUROS', revisor: 'COMERCIAL', nombre: 'Videoperitaje y cotización del seguro del vehículo', externo: true,
  deps: c => dec(c, 'segsol') ? [] : [F('Solicitud de cotización enviada', 'SISTEMA')], est: cotEst('VEH')});
def('C04', {fase: 'C', rol: 'SEGUROS', revisor: 'COMERCIAL', nombre: 'Cotización del seguro de vida (beneficiario: Llévatelo)', externo: true,
  deps: c => dec(c, 'segsol') ? [] : [F('Solicitud de cotización enviada', 'SISTEMA')], est: cotEst('VIDA')});
def('C05', {fase: 'C', rol: 'COMERCIAL', nombre: 'Elaborar y publicar la tabla de amortización definitiva',
  deps: c => [!aprobado(c) && F('Crédito aprobado', 'CREDITO'), !conVeh(c) && F('Vehículo vinculado', 'ALIADO'),
    (cot(c, 'VEH') || {}).estado !== 'VALIDADA' && F('Cotización del seguro del vehículo', 'SEGUROS'),
    (cot(c, 'VIDA') || {}).estado !== 'VALIDADA' && F('Cotización del seguro de vida', 'SEGUROS')].filter(Boolean),
  est: c => { const t = tablaVigente(c), a = dec(c, 'aceptacion'); if (!t) return null; if (a && a.estado === 'RECHAZADA' && a.version === t.version) return 'OBSERVADA'; return 'COMPLETADA'; }});
def('C06', {fase: 'C', rol: 'CLIENTE', nombre: 'Aceptar la tabla definitiva', aplica: c => config(c).aceptacion === 'expresa',
  deps: c => tablaVigente(c) ? [] : [F('Tabla definitiva publicada', 'COMERCIAL')],
  est: c => aceptada(c) ? 'COMPLETADA' : null});
def('D01', {fase: 'D', rol: 'ALIADO', nombre: 'Registrar el pago de la inicial',
  aplica: c => (c.exp.receptorInicial || 'ALIADO') === 'ALIADO',
  deps: c => { const f = []; if (!tablaVigente(c)) f.push(F('Tabla definitiva publicada', 'COMERCIAL'));
    if (config(c).aceptacion === 'expresa' && !aceptada(c)) f.push(F('Aceptación de la tabla', 'CLIENTE'));
    const o = (c.exp.inicial || {}).origen; if (o === 'por_definir' || !o) f.push(F('Origen del pago de la inicial', 'ALIADO')); else if (o === 'tercero' && (dec(c, 'tercero') || {}).estado !== 'VALIDADO') f.push(F('Validación del tercero pagador', 'CREDITO'));
    return f; },
  est: c => inicialOk(c) ? 'COMPLETADA' : pagosDe(c, 'INICIAL').some(p => p.estado === 'REPORTADO') ? 'COMPLETADA' : pagosDe(c, 'INICIAL').some(p => p.estado === 'OBSERVADO') ? 'OBSERVADA' : null});
def('D01V', {fase: 'D', rol: 'ADMIN', nombre: 'Confirmar recepción de la inicial',
  deps: c => { const f = []; if (!tablaVigente(c)) f.push(F('Tabla definitiva publicada', 'COMERCIAL'));
    if (config(c).aceptacion === 'expresa' && !aceptada(c)) f.push(F('Aceptación de la tabla', 'CLIENTE'));
    const o = (c.exp.inicial || {}).origen; if (o === 'por_definir' || !o) f.push(F('Origen del pago de la inicial', 'ALIADO')); else if (o === 'tercero' && (dec(c, 'tercero') || {}).estado !== 'VALIDADO') f.push(F('Validación del tercero pagador', 'CREDITO'));
    if ((c.exp.receptorInicial || 'ALIADO') === 'ALIADO' && !pagosDe(c, 'INICIAL').some(p => p.estado === 'REPORTADO' || p.estado === 'VALIDADO')) f.push(F('Pago reportado por el concesionario', 'ALIADO'));
    return f; },
  est: c => inicialOk(c) ? 'COMPLETADA' : null});
const trasInicial = c => inicialOk(c) ? [] : [F('Inicial confirmada', 'ADMIN')];
def('E01', {fase: 'E', rol: 'SEGUROS', revisor: 'OPERACIONES', nombre: 'Contratación de seguros (constancia)', externo: true, deps: trasInicial,
  est: c => { const x = dec(c, 'segcontrat') || {}; return x.estado === 'VALIDADA' ? 'COMPLETADA' : x.estado === 'RECIBIDA' ? 'EN_REVISION' : null; }});
def('E02', {fase: 'E', rol: 'ADMIN', nombre: 'Pagar las pólizas', deps: trasInicial, est: c => pagoValidado(c, 'SEGURO') ? 'COMPLETADA' : null});
def('E03', {fase: 'E', rol: 'SEGUROS', revisor: 'OPERACIONES', nombre: 'Emisión y activación de pólizas', externo: true,
  deps: c => [!inicialOk(c) && F('Inicial confirmada', 'ADMIN'), (dec(c, 'segcontrat') || {}).estado !== 'VALIDADA' && F('Constancia de contratación', 'SEGUROS')].filter(Boolean),
  est: c => { const x = dec(c, 'polizas') || {}; return x.estado === 'LISTO' ? 'COMPLETADA' : x.estado === 'RECIBIDA' ? 'EN_REVISION' : null; }});
def('E04', {fase: 'E', rol: 'SISTEMA', nombre: 'Orden de instalación del GPS a Tracker', auto: true,
  deps: c => { const t = tablaVigente(c) || {}, f = trasInicial(c).slice(); if (!t.gpsAnos) f.push(F('Años de servicio GPS en la tabla definitiva', 'COMERCIAL')); if (!ubicOk(c)) f.push(F('Ubicación y contacto del vehículo', 'ALIADO')); return f; },
  est: c => dec(c, 'gpsorden') ? 'COMPLETADA' : null});
def('E05', {fase: 'E', rol: 'ADMIN', nombre: 'Pagar el GPS', pendiente: 'Responsable y momento del pago del GPS por confirmar', deps: trasInicial, est: c => pagoValidado(c, 'GPS') ? 'COMPLETADA' : null});
def('E06', {fase: 'E', rol: 'ALIADO', nombre: 'Confirmar que el GPS quedó instalado',
  deps: c => dec(c, 'gpsorden') ? [] : [F('Orden de instalación enviada', 'SISTEMA')],
  est: c => gpsOk(c) ? 'COMPLETADA' : (dec(c, 'gps') || {}).incidencia ? 'OBSERVADA' : null});
def('E07I', {fase: 'E', rol: 'OPERACIONES', revisor: 'LEGAL', nombre: 'Revisión de tránsito (INTT)', pendiente: 'Responsable, documentos y momento por definir', aplica: usado, deps: trasInicial,
  est: c => { const e = VT.docEstado(c, 'INTT'); return e === 'VALIDADO' ? 'COMPLETADA' : e === 'CARGADO' ? 'EN_REVISION' : e === 'OBSERVADO' ? 'OBSERVADA' : null; }});
def('E07G', {fase: 'E', rol: 'OPERACIONES', nombre: 'Activar asistencia vial (Tu Gruero)', pendiente: 'Quién contrata y paga Tu Gruero por definir', aplica: usado, deps: trasInicial, est: c => tugrueroOk(c) ? 'COMPLETADA' : null});
def('F01', {fase: 'F', rol: 'FINANZAS', nombre: 'Validar importes para contrato y liquidación',
  deps: c => { const f = []; const doc = usado(c) ? 'PROFORMA' : 'FACTURA';
    if (!conVeh(c)) f.push(F('Vehículo vinculado', 'ALIADO')); else if (!VT.docCargado(c, doc)) f.push(F(VT.DOC[doc].nombre, 'ALIADO'));
    if (!aprobado(c)) f.push(F('Crédito aprobado', 'CREDITO')); if (!tablaVigente(c)) f.push(F('Tabla definitiva', 'COMERCIAL'));
    if (config(c).aceptacion === 'expresa' && !aceptada(c)) f.push(F('Aceptación de la tabla', 'CLIENTE'));
    if (!inicialOk(c)) f.push(F('Inicial confirmada', 'ADMIN')); return f; },
  est: c => { const x = dec(c, 'finval') || {}; return x.estado === 'VALIDADA' && x.tablaV === (tablaVigente(c) || {}).version ? 'COMPLETADA' : null; }});
def('F02', {fase: 'F', rol: c => config(c).autorizaLiquidacion || 'FINANZAS', nombre: 'Autorizar la liquidación al concesionario', pendiente: 'Momento exacto del desembolso por definir',
  deps: c => { const f = []; const x = dec(c, 'finval') || {};
    if (!(x.estado === 'VALIDADA' && x.tablaV === (tablaVigente(c) || {}).version)) f.push(F('Importes validados por Finanzas', 'FINANZAS'));
    if (config(c).liquidacionTrasFirma && !firmaOk(c)) f.push(F('Firma confirmada por Legal', 'LEGAL')); return f; },
  est: c => (dec(c, 'liqauth') || {}).estado === 'AUTORIZADA' ? 'COMPLETADA' : null});
def('F03', {fase: 'F', rol: 'ADMIN', nombre: 'Ejecutar y registrar el pago al concesionario',
  deps: c => (dec(c, 'liqauth') || {}).estado === 'AUTORIZADA' ? [] : [F('Liquidación autorizada', config(c).autorizaLiquidacion || 'FINANZAS')],
  est: c => liqReg(c) ? 'COMPLETADA' : null});
def('F04', {fase: 'F', rol: 'ALIADO', nombre: 'Confirmar que recibiste el pago del vehículo', opcional: true,
  deps: c => liqReg(c) ? [] : [F('Pago al concesionario registrado', 'ADMIN')],
  est: c => { const x = dec(c, 'liqacuse') || {}; return x.estado === 'RECIBIDO' ? 'COMPLETADA' : x.estado === 'DISCREPANCIA' ? 'OBSERVADA' : null; }});
/* G01: expediente listo para Legal (checklist automático) */
VT.checkLegal = c => { const it = [];
  VT.reqs(c, d => d.legal).forEach(d => it.push({t: d.nombre, ok: VT.docCargado(c, d.tipo), r: 'ALIADO', sub: VT.DOC_EST[VT.docEstado(c, d.tipo)]}));
  it.push({t: 'Declaraciones juradas firmadas', ok: VT.DECL.every(x => firmaDecl(c, x.id)), r: 'CLIENTE'});
  it.push({t: 'Contacto del comprador y del vendedor, ciudad de firma', ok: !!(comp(c).email && comp(c).telefono && vend(c).email && vend(c).telefono && c.exp.ciudadFirma), r: 'ALIADO'});
  it.push({t: 'Tabla definitiva vigente y aceptada', ok: !!tablaVigente(c) && (config(c).aceptacion !== 'expresa' || aceptada(c)), r: 'CLIENTE'});
  it.push({t: 'Importes contractuales validados por Finanzas', ok: (dec(c, 'finval') || {}).estado === 'VALIDADA', r: 'FINANZAS'});
  it.push({t: 'Inicial confirmada', ok: inicialOk(c), r: 'ADMIN'});
  it.push({t: 'Constancia de contratación de seguros', ok: (dec(c, 'segcontrat') || {}).estado === 'VALIDADA', r: 'SEGUROS'});
  it.push({t: 'GPS instalado (confirmación del concesionario)', ok: gpsOk(c), r: 'ALIADO', nota: 'Evidencia definitiva pendiente de Legal'});
  if (usado(c)) it.push({t: 'Revisión INTT', ok: inttOk(c), r: 'OPERACIONES', nota: 'Regla por definir'});
  return it; };
def('G01', {fase: 'G', rol: 'SISTEMA', nombre: 'Expediente listo para Legal', auto: true,
  deps: c => VT.checkLegal(c).filter(x => !x.ok).map(x => F(x.t, x.r)), est: c => VT.checkLegal(c).every(x => x.ok) ? 'COMPLETADA' : null});
const legal = c => dec(c, 'legal') || {};
def('G02', {fase: 'G', rol: 'LEGAL', nombre: 'Revisar y elaborar contrato y anexos (revisión notarial)',
  deps: c => VT.checkLegal(c).every(x => x.ok) ? [] : [F('Expediente listo para Legal', 'SISTEMA')],
  est: c => (legal(c).contrato || {}).estado === 'REVISADO_NOTARIA' && VT.docCargado(c, 'CONTRATO') ? 'COMPLETADA' : null});
def('G03', {fase: 'G', rol: 'LEGAL', nombre: 'Designar apoderado', deps: c => [!c.exp.ciudadFirma && F('Ciudad de firma', 'ALIADO'), !inicialOk(c) && F('Inicial confirmada (preparación legal)', 'ADMIN')].filter(Boolean),
  est: c => legal(c).apoderado ? 'COMPLETADA' : null});
def('G04', {fase: 'G', rol: 'LEGAL', nombre: 'Cargar la PUB y solicitar su pago',
  deps: c => (legal(c).contrato || {}).estado === 'REVISADO_NOTARIA' ? [] : [F('Contrato con revisión notarial', 'LEGAL')],
  est: c => (legal(c).pub || {}).solicitada && VT.docCargado(c, 'PUB') ? 'COMPLETADA' : null});
def('G05', {fase: 'G', rol: 'ADMIN', nombre: 'Pagar la PUB', deps: c => (legal(c).pub || {}).solicitada ? [] : [F('PUB cargada y solicitada', 'LEGAL')],
  est: c => pagoValidado(c, 'PUB') ? 'COMPLETADA' : null});
def('G06', {fase: 'G', rol: 'LEGAL', nombre: 'Programar la firma en notaría', deps: c => legal(c).apoderado ? [] : [F('Apoderado designado', 'LEGAL')],
  est: c => legal(c).cita && legal(c).cita.fecha ? 'COMPLETADA' : null});
def('G07', {fase: 'G', rol: 'LEGAL', nombre: 'Confirmar firma y cargar documentación final',
  deps: c => [!(legal(c).cita && legal(c).cita.fecha) && F('Cita de firma programada', 'LEGAL'), !pagoValidado(c, 'PUB') && F('PUB pagada', 'ADMIN')].filter(Boolean),
  est: c => firmaOk(c) && VT.docCargado(c, 'CONTRATO_FIRMADO') ? 'COMPLETADA' : (legal(c).firma || {}).estado === 'FALLIDA' ? 'OBSERVADA' : null});
def('H01', {fase: 'H', rol: 'MERCADEO', nombre: 'Confirmar carpeta Llévatelo y material POP', deps: trasInicial,
  est: c => matOk(c) ? 'COMPLETADA' : (dec(c, 'material') || {}).estado === 'FALTANTE' ? 'OBSERVADA' : null});
/* H02: liberación de entrega (checklist; también lo exige la regla de seguridad del servidor) */
VT.checkEntrega = c => { const e = config(c).entrega || {}, it = [];
  if (e.inicial !== false) it.push({k: 'inicial', t: 'Inicial recibida', ok: inicialOk(c), r: 'ADMIN'});
  if (e.gps !== false) it.push({k: 'gps', t: 'GPS instalado', ok: gpsOk(c), r: 'ALIADO'});
  if (e.seguro !== false) it.push({k: 'seguro', t: 'Seguro listo (pólizas)', ok: segListo(c), r: 'SEGUROS'});
  if (usado(c) && e.usados !== false) { it.push({k: 'certicar', t: 'Informe de condición / Certicar', ok: VT.docOk(c, 'CERTICAR'), r: 'ALIADO'}); it.push({k: 'intt', t: 'Revisión INTT', ok: inttOk(c), r: 'OPERACIONES'}); it.push({k: 'tugruero', t: 'Asistencia vial (Tu Gruero)', ok: tugrueroOk(c), r: 'OPERACIONES'}); }
  if (e.firma !== false) it.push({k: 'firma', t: 'Firma y documentación de Legal', ok: firmaOk(c), r: 'LEGAL'});
  if (e.liquidacion) it.push({k: 'liquidacion', t: 'Liquidación al concesionario', ok: liqReg(c), r: 'ADMIN'});
  if (e.material !== false) it.push({k: 'material', t: 'Carpeta y material POP', ok: matOk(c), r: 'MERCADEO'});
  return it; };
def('H02', {fase: 'H', rol: 'SISTEMA', nombre: 'Liberación de entrega', auto: true,
  deps: c => VT.checkEntrega(c).filter(x => !x.ok).map(x => F(x.t, x.r)), est: c => VT.checkEntrega(c).every(x => x.ok) ? 'COMPLETADA' : null});
def('H03', {fase: 'H', rol: 'ALIADO', nombre: 'Confirmar la entrega del vehículo al cliente',
  deps: c => VT.checkEntrega(c).every(x => x.ok) ? [] : [F('Liberación de entrega', 'SISTEMA')], est: c => dec(c, 'entrega') ? 'COMPLETADA' : null});
def('H04', {fase: 'H', rol: 'ALIADO', nombre: 'Subir la foto de entrega', deps: c => dec(c, 'entrega') ? [] : [F('Entrega confirmada', 'ALIADO')],
  est: c => VT.docCargado(c, 'FOTO_ENTREGA') ? 'COMPLETADA' : null});
def('H05', {fase: 'H', rol: 'COBRANZA', nombre: 'Incorporar al cliente a la cartera de Cobranza', deps: c => dec(c, 'entrega') ? [] : [F('Entrega confirmada', 'ALIADO')],
  est: c => dec(c, 'cobranza') ? 'COMPLETADA' : null});
VT.TAREAS = T;
VT.FASES = {B: 'Registro y crédito', C: 'Seguros y tabla', D: 'Inicial', E: 'Seguros, GPS y servicios', F: 'Finanzas y liquidación', G: 'Legal y firma', H: 'Entrega y cobranza'};

/* tareas dinámicas por documento: carga (aliado/cliente) y revisión (área que valida) */
const tareasDoc = c => { const out = [];
  VT.reqs(c, d => d.grupo !== 'proceso').forEach(d => {
    const e = VT.docEstado(c, d.tipo);
    const fase = d.grupo === 'vehiculo' || d.grupo === 'vendedor' ? 'B' : 'B';
    out.push({code: 'B03.' + d.tipo, fase, rol: 'ALIADO', nombre: 'Cargar: ' + d.nombre, doc: d.tipo, solicita: d.solicita,
      estado: e === 'FALTANTE' ? 'PENDIENTE' : e === 'OBSERVADO' ? 'OBSERVADA' : 'COMPLETADA', motivo: e === 'OBSERVADO' ? ((c.docs[d.tipo] || {}).obs || '') : ''});
    /* las revisiones de Crédito ocurren dentro de B08; las demás áreas tienen su tarea de revisión */
    if (d.rev && d.rev !== 'CREDITO' && e !== 'FALTANTE')
      out.push({code: 'R.' + d.tipo, fase: d.legal ? 'G' : d.finanzas ? 'F' : 'E', rol: d.rev, nombre: 'Revisar: ' + d.nombre, doc: d.tipo,
        estado: e === 'VALIDADO' ? 'COMPLETADA' : e === 'OBSERVADO' ? 'COMPLETADA' : 'EN_REVISION'});
  });
  return out; };

/* ---------- motor: evalúa todas las tareas a partir de los datos ---------- */
VT.evaluar = c => {
  c.config = c.config || {};
  const res = {}; const cancel = !!dec(c, 'cancel'), rech = credito(c).estado === 'RECHAZADO';
  for (const t of Object.values(T)) {
    const rol = typeof t.rol === 'function' ? t.rol(c) : t.rol;
    let estado, motivo = '', faltan = [];
    if (!t.aplica(c)) estado = 'NO_APLICA';
    else {
      const e = t.est(c);
      if (e === 'COMPLETADA') estado = 'COMPLETADA';
      else { faltan = t.deps(c) || []; estado = e === 'OBSERVADA' ? 'OBSERVADA' : e === 'EN_REVISION' ? 'EN_REVISION' : faltan.length ? 'BLOQUEADA' : 'PENDIENTE'; }
      if (estado === 'OBSERVADA') motivo = t.code === 'B08' ? 'Crédito pidió correcciones' : t.code === 'B02' ? 'El KYC no se completó' : 'Requiere corrección';
    }
    if ((cancel || (rech && t.fase !== 'B')) && estado !== 'COMPLETADA' && estado !== 'NO_APLICA') estado = 'CANCELADA';
    res[t.code] = {code: t.code, fase: t.fase, rol: estado === 'EN_REVISION' && t.revisor ? t.revisor : rol, rolBase: rol, nombre: t.nombre, estado, motivo, faltan, auto: !!t.auto, externo: !!t.externo, opcional: !!t.opcional, pendiente: t.pendiente || '', integracion: t.integracion || ''};
  }
  for (const t of tareasDoc(c)) { let estado = t.estado; if (cancel && estado !== 'COMPLETADA') estado = 'CANCELADA';
    if (t.code.startsWith('B03.') && dec(c, 'envio') && VT.DOC[t.doc].credito && estado === 'PENDIENTE') { /* sigue pendiente */ }
    res[t.code] = Object.assign({faltan: [], auto: false, externo: false, opcional: false, pendiente: VT.DOC[t.doc].pendiente || '', integracion: '', motivo: ''}, t, {estado, rolBase: t.rol}); }
  return res;
};

/* estado general derivado (no reemplaza las tareas paralelas) */
VT.estadoGeneral = (c, R) => {
  R = R || VT.evaluar(c); const k = credito(c);
  if (dec(c, 'cancel')) return 'CANCELADA';
  if (dec(c, 'cobranza')) return 'CERRADA_TRASPASO_A_COBRANZA';
  if (dec(c, 'entrega')) return VT.docCargado(c, 'FOTO_ENTREGA') ? 'ENTREGADA' : 'ENTREGADA_CON_EVIDENCIA_PENDIENTE';
  if (k.estado === 'RECHAZADO') return 'RECHAZADA';
  if (firmaOk(c)) return 'PENDIENTE_LIBERACION_DE_ENTREGA';
  if ((legal(c).cita || {}).fecha) return 'FIRMA_PROGRAMADA';
  if (R.G01.estado === 'COMPLETADA') return 'EN_LEGAL';
  if (inicialOk(c)) return 'INICIAL_CONFIRMADA_PREPARACION';
  if (tablaVigente(c)) return config(c).aceptacion === 'expresa' && !aceptada(c) ? 'PENDIENTE_ACEPTACION' : 'PENDIENTE_INICIAL';
  if (aprobado(c)) { if (!conVeh(c)) return 'APROBADA_SIN_VEHICULO'; if ((cot(c, 'VEH') || {}).estado === 'VALIDADA' && (cot(c, 'VIDA') || {}).estado === 'VALIDADA') return 'TABLA_EN_ELABORACION'; return 'EN_COTIZACION'; }
  if (k.estado === 'OBSERVADO') return 'OBSERVADA';
  if (dec(c, 'envio')) return 'EN_CREDITO';
  if (compMin(c)) return 'PENDIENTE_DE_ACTIVACION_O_RECAUDOS';
  return 'BORRADOR_REGISTRO';
};
VT.ESTADOS = {BORRADOR_REGISTRO: 'Borrador', PENDIENTE_DE_ACTIVACION_O_RECAUDOS: 'Recaudos y activación', EN_CREDITO: 'En Crédito', OBSERVADA: 'Observada por Crédito', RECHAZADA: 'Rechazada',
  APROBADA_SIN_VEHICULO: 'Aprobada sin vehículo', EN_COTIZACION: 'En cotización de seguros', TABLA_EN_ELABORACION: 'Tabla en elaboración', PENDIENTE_ACEPTACION: 'Pendiente de aceptación',
  PENDIENTE_INICIAL: 'Pendiente de inicial', INICIAL_CONFIRMADA_PREPARACION: 'Preparación para formalización', EN_LEGAL: 'En Legal', FIRMA_PROGRAMADA: 'Firma programada',
  PENDIENTE_LIBERACION_DE_ENTREGA: 'Firmada · pendiente de entrega', ENTREGADA: 'Entregada', ENTREGADA_CON_EVIDENCIA_PENDIENTE: 'Entregada · foto pendiente', CERRADA_TRASPASO_A_COBRANZA: 'Cerrada · en Cobranza', CANCELADA: 'Cancelada'};
VT.KANBAN = [['Registro', ['BORRADOR_REGISTRO', 'PENDIENTE_DE_ACTIVACION_O_RECAUDOS']], ['Crédito', ['EN_CREDITO', 'OBSERVADA', 'APROBADA_SIN_VEHICULO']], ['Seguros y tabla', ['EN_COTIZACION', 'TABLA_EN_ELABORACION', 'PENDIENTE_ACEPTACION', 'PENDIENTE_INICIAL']],
  ['Formalización', ['INICIAL_CONFIRMADA_PREPARACION', 'EN_LEGAL', 'FIRMA_PROGRAMADA', 'PENDIENTE_LIBERACION_DE_ENTREGA']], ['Entrega', ['ENTREGADA_CON_EVIDENCIA_PENDIENTE', 'ENTREGADA']], ['Cerradas', ['CERRADA_TRASPASO_A_COBRANZA', 'RECHAZADA', 'CANCELADA']]];

/* resumen compacto que se guarda en el expediente (para listados, "Mis tareas" y el portal del aliado) */
VT.resumen = c => { const R = VT.evaluar(c), est = VT.estadoGeneral(c, R), t = {}, ab = {};
  for (const x of Object.values(R)) { if (x.estado === 'NO_APLICA') continue; t[x.code] = {e: x.estado, r: x.rol, n: x.nombre, f: x.fase, m: x.motivo || (x.faltan || []).slice(0, 3).map(f => f.t).join(' · ')};
    if (VT.ABIERTA(x.estado) && x.rol !== 'SISTEMA') ab[x.rol] = (ab[x.rol] || 0) + 1; }
  const pl = pagosDe(c, 'LIQUIDACION').find(p => p.estado === 'VALIDADO'), la = dec(c, 'liqauth'), fv = dec(c, 'finval');
  const liq = pl ? {estado: 'PAGADO', monto: pl.monto, fecha: pl.fecha, ref: pl.ref} : la && la.estado === 'AUTORIZADA' ? {estado: 'POR_PAGAR', monto: la.monto} : fv && fv.estado === 'VALIDADA' && fv.liquidacion ? {estado: 'POR_PAGAR', monto: fv.liquidacion} : null;
  return {estado: est, tareas: t, abiertas: ab, roles: Object.keys(ab), liq, en: nowIso()}; };

/* ---------- acceso a datos (Firestore + Storage) ---------- */
let fb = null, db = null, st = null, actor = null;
VT.conectar = (firebaseNs, a) => { fb = firebaseNs; db = fb.firestore(); try { st = fb.storage ? fb.storage() : null; } catch (e) { st = null; } actor = a; VT.actor = a; VT.db = db; };
VT.setActor = a => { actor = a; VT.actor = a; };
const col = n => db.collection(n);
VT.col = col;
VT.expRef = id => col('vta_exp').doc(id);

VT.cargarConfig = async () => { try { const s = await col('vta_config').doc('general').get(); VT.config = Object.assign({}, VT.CONFIG_DEF, s.exists ? s.data() : {}); } catch (e) { VT.config = Object.assign({}, VT.CONFIG_DEF); } return VT.config; };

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
const sha256 = async f => { try { const b = await f.arrayBuffer(); const h = await crypto.subtle.digest('SHA-256', b); return [...new Uint8Array(h)].map(x => x.toString(16).padStart(2, '0')).join(''); } catch (e) { return ''; } };
VT.subirDoc = async (id, tipo, files, extra) => {
  if (!st) throw new Error('El almacenamiento de documentos todavía no está activado.');
  files = [...files]; if (!files.length) throw new Error('Selecciona un archivo.');
  for (const f of files) { if (f.size > VT.MAX_MB * 1048576) throw new Error(f.name + ' pesa más de ' + VT.MAX_MB + ' MB.'); if (!VT.TIPOS_OK.test(f.type)) throw new Error(f.name + ': usa PDF o imagen (JPG, PNG, WEBP o HEIC).'); }
  const ref = VT.expRef(id).collection('docs').doc(tipo); let prev = null; try { const s = await ref.get(); prev = s.exists ? s.data() : null; } catch (e) {}
  const v = ((prev && prev.versiones) || []).length + 1, arch = [];
  for (let i = 0; i < files.length; i++) { const f = files[i]; const safe = f.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w.\-]+/g, '_').slice(-80);
    const path = 'ventas/' + id + '/' + tipo + '/v' + v + '-' + (i + 1) + '-' + safe;
    await st.ref(path).put(f, {contentType: f.type, customMetadata: {exp: id, tipo, version: String(v), por: actor.email || actor.uid || ''}});
    arch.push({path, nombre: f.name, tipo: f.type, bytes: f.size, sha256: await sha256(f)}); }
  const ver = Object.assign({v, archivos: arch, por: actor.email || actor.uid || '', rol: actor.rolActivo || actor.tipo, en: nowIso()}, extra || {});
  const meta = VT.DOC[tipo] || {};
  await ref.set({tipo, parte: meta.parte || '', versiones: ((prev && prev.versiones) || []).concat([ver]), vigente: v, estado: meta.rev ? 'CARGADO' : 'VALIDADO', obs: '', validadoPor: meta.rev ? '' : 'automático (basta el soporte)', validadoEn: meta.rev ? '' : nowIso(), vis: meta.vis || []}, {merge: true});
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
  CREDITO_NUEVA_SOLICITUD: (c, t, url) => ({asunto: '[Llévatelo] Nueva solicitud para evaluar - ' + c.id, cuerpo: 'Se encuentra lista la solicitud de ' + ((c.exp.org || {}).nombre || 'un aliado') + '. Ingresa para consultar los recaudos y registrar aprobación, observación o rechazo.\n\n' + url}),
  ALIADO_RESULTADO_CREDITO: (c, t, url) => { const k = credito(c); return {asunto: '[Llévatelo] Resultado de solicitud - ' + c.id, cuerpo: 'Estado: ' + ({APROBADO: 'Aprobada', RECHAZADO: 'Rechazada', OBSERVADO: 'Con observaciones'}[k.estado] || k.estado) + '. ' + (k.estado === 'APROBADO' ? 'Monto máximo aprobado ' + money(k.monto, k.moneda) + ', plazo ' + k.plazo + ' meses. ' : k.motivo || '') + '\n\nRevisa el detalle en la plataforma.\n\n' + url}; },
  TABLA_DISPONIBLE: (c, t, url) => ({asunto: '[Llévatelo] Tabla definitiva disponible - ' + c.id, cuerpo: 'La tabla de amortización definitiva está disponible para revisión y aceptación.\n\n' + url}),
  PAGO_CONCESIONARIO: (c, t, url) => ({asunto: '[Llévatelo] Liquidación registrada - ' + c.id, cuerpo: 'Administración registró el pago correspondiente a tu vehículo. Consulta el detalle y descarga el comprobante en la plataforma. Si hay alguna diferencia, regístrala allí.\n\n' + url}),
  FIRMA_AGENDADA: (c, t, url) => { const ci = legal(c).cita || {}; return {asunto: '[Llévatelo] Firma coordinada - ' + c.id, cuerpo: 'Lugar: ' + (ci.lugar || '') + '\nFecha: ' + dmy(ci.fecha) + '\nHora: ' + (ci.hora || '') + '\nCiudad: ' + (ci.ciudad || '') + '\n' + (ci.instrucciones || '') + '\n\nDetalle: ' + url}; },
  COBRANZA_TRASPASO: (c, t, url) => ({asunto: '[Llévatelo] Vehículo entregado - incorporación a Cobranza - ' + c.id, cuerpo: 'La entrega ha sido confirmada. Consulta el expediente y la tabla aceptada, y confirma la incorporación a la cartera.\n\n' + url}),
  SEGUROS_COTIZACION: (c, t, url) => ({asunto: '[Llévatelo] Cotización de vehículo y vida - ' + c.id, cuerpo: 'Solicitamos cotización formal del seguro del vehículo y del seguro de vida (beneficiario: Llévatelo). El paquete autorizado (datos, valor asegurable, ubicación y contacto) está disponible en el enlace seguro:\n\n' + url + '\n\nPor ese mismo enlace puedes cargar las cotizaciones.'}),
  SEGUROS_CONTRATAR: (c, t, url) => ({asunto: '[Llévatelo] Inicial confirmada: proceder con la contratación - ' + c.id, cuerpo: 'La inicial está confirmada. Procede con la contratación y emisión conforme a las cotizaciones. Carga la constancia de contratación y luego las pólizas en:\n\n' + url}),
  TRACKER_ORDEN_GPS: (c, t, url) => ({asunto: '[Llévatelo] Solicitud de instalación GPS - ' + c.id, cuerpo: 'Solicitud de instalación de GPS. Vehículo, años de servicio, ubicación y contacto en el enlace seguro (incluye el certificado de origen si es 0 km):\n\n' + url + '\n\nPor ese enlace puedes proponer la fecha de instalación.'}),
  CLIENTE_INVITACION: (c, t, url) => { const a = c.exp.acceso || {}, org = (c.exp.org || {}).nombre || 'Tu concesionario';
    const como = a.estado === 'CREADO' ? 'Entra con tu correo y, como clave, tu número de cédula (solo los números). Al entrar te pediremos crear una clave nueva y personal.'
      : 'Entra con tu correo y tu clave de Llévatelo. Si no la recuerdas, usa «¿Olvidaste tu clave?» en la misma página.';
    return {asunto: '[Llévatelo] Tu solicitud de financiamiento ya está en marcha - ' + c.id, cuerpo: 'Hola. ' + org + ' adelantó tu solicitud de financiamiento con Llévatelo: ya cargó tus datos y documentos.\n\n' + como + '\n\n' + url + '\n\nAllí ves todo lo que se ha cargado, completas lo que falte y sigues cada paso de tu proceso.'}; }
};
VT.PLANTILLAS = plant;
const destinatarios = (c, rol) => { const cf = config(c);
  if (rol === 'ALIADO') return [(c.exp.org || {}).email].filter(Boolean);
  if (rol === 'CLIENTE') return [comp(c).email].filter(Boolean);
  if (rol === 'SEGUROS' || rol === 'TRACKER') return [((cf.proveedores || {})[rol] || {}).email].filter(Boolean);
  return ((cf.deptEmails || {})[rol] || []).filter(Boolean); };
VT.destinatarios = destinatarios;
const urlPara = (c, rol, extra) => { const b = config(c).urlBase || location.origin;
  if (rol === 'ALIADO') return b + '/?exp=' + c.id; if (rol === 'CLIENTE') return b + '/cliente/?exp=' + c.id;
  if (extra) return extra; return b + '/centro-gestion/?exp=' + c.id; };
/* encola un aviso; idempotente por clave (expediente + evento + tarea + versión + destinatario) */
VT.avisar = async (c, plantilla, rol, clave, extraUrl) => {
  const to = destinatarios(c, rol); const id = (c.id + '_' + clave + '_' + rol).replace(/[^\w.-]/g, '_').slice(0, 300);
  const t = VT.TAREAS[clave.split('_')[0]] || {nombre: clave, rol};
  const p = (plant[plantilla] || plant.TAREA)(c, Object.assign({}, t, {rol}), urlPara(c, rol, extraUrl));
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
    if (R.C02.estado === 'PENDIENTE' && actor.tipo === 'interno') auto.push(async () => {
      const docs = VT.reqs(c, d => d.seguro).concat(['FACTURA', 'TITULO', 'CERT_ORIGEN'].filter(t => VT.docCargado(c, t)).map(t => VT.DOC[t])).filter(d => VT.docCargado(c, d.tipo)).map(d => ({tipo: d.tipo, v: c.docs[d.tipo].vigente}));
      const ref = VT.expRef(id).collection('d').doc('segsol');
      const ok = await db.runTransaction(async tx => { const s = await tx.get(ref); if (s.exists) return false; tx.set(ref, {estado: 'ENVIADA', en: nowIso(), por: 'sistema (' + actor.email + ')', docs}); return true; });
      if (ok) { const url = await VT.crearToken(c, 'SEGUROS', ['C03', 'C04'], docs, VT.paqueteSeguros(c)); await VT.expRef(id).collection('d').doc('segsol').set({enlace: url}, {merge: true});
        await VT.evento(id, 'SOLICITUD_SEGUROS_ENVIADA', 'Solicitud de cotización de vehículo y vida enviada a Seguros'); await VT.avisar(c, 'SEGUROS_COTIZACION', 'SEGUROS', 'C02_1', url); }
    });
    if (R.E04.estado === 'PENDIENTE' && actor.tipo === 'interno') auto.push(async () => {
      const docs = VT.docCargado(c, 'CERT_ORIGEN') ? [{tipo: 'CERT_ORIGEN', v: c.docs.CERT_ORIGEN.vigente}] : [];
      const ref = VT.expRef(id).collection('d').doc('gpsorden');
      const ok = await db.runTransaction(async tx => { const s = await tx.get(ref); if (s.exists) return false; tx.set(ref, {estado: 'ENVIADA', en: nowIso(), por: 'sistema (' + actor.email + ')', docs}); return true; });
      if (ok) { const url = await VT.crearToken(c, 'TRACKER', ['E04'], docs, VT.paqueteTracker(c)); await VT.expRef(id).collection('d').doc('gpsorden').set({enlace: url}, {merge: true});
        await VT.evento(id, 'ORDEN_GPS_ENVIADA', 'Orden de instalación enviada a Tracker GPS'); await VT.avisar(c, 'TRACKER_ORDEN_GPS', 'TRACKER', 'E04_1', url); }
    });
    for (const f of auto) { try { await f(); } catch (e) { console.warn('auto', e); } }
    const c2 = auto.length ? await VT.cargar(id) : c; const res = VT.resumen(c2);
    /* tareas que acaban de habilitarse → avisos (una vez por ciclo) */
    const ciclos = Object.assign({}, (c2.exp.resumen || {}).ciclos || {});
    const nuevas = Object.values(VT.evaluar(c2)).filter(x => VT.ABIERTA(x.estado) && !(prev[x.code] && VT.ABIERTA(prev[x.code].e) && prev[x.code].r === x.rol) && x.rol !== 'SISTEMA');
    for (const x of nuevas) { ciclos[x.code] = (ciclos[x.code] || 0) + 1;
      const pl = x.code === 'B08' ? 'CREDITO_NUEVA_SOLICITUD' : x.code === 'C06' ? 'TABLA_DISPONIBLE' : x.code === 'H05' ? 'COBRANZA_TRASPASO' : x.code === 'B04' ? 'CLIENTE_INVITACION' : 'TAREA';
      if (x.externo && x.rol !== x.revisor) continue; /* a los proveedores les llega la orden con su enlace */
      if (x.code.startsWith('B03.') && prev[x.code]) { /* reapertura por observación: avisar */ }
      else if (x.code.startsWith('B03.')) continue; /* los recaudos iniciales no generan un correo por documento */
      if (x.code.startsWith('R.')) continue; /* las revisiones de documentos se ven en «Mis tareas», sin un correo por documento */
      if (x.rol === 'ALIADO' && x.fase === 'B' && x.code !== 'B07') continue; /* el concesionario está registrando: no se le escribe por cada dato */
      await VT.avisar(c2, pl, x.rol, x.code + '_' + ciclos[x.code]); }
    /* resultados que interesan al aliado */
    const k = credito(c2), kp = (c.exp.resumen || {}).credito;
    if (k.estado && k.estado !== 'EN_REVISION' && k.estado !== kp) await VT.avisar(c2, 'ALIADO_RESULTADO_CREDITO', 'ALIADO', 'B08R_' + k.estado + '_' + ((k.hist || []).length + 1));
    if (R.C06 && R.C06.estado !== 'NO_APLICA' && tablaVigente(c2)) await VT.avisar(c2, 'TABLA_DISPONIBLE', 'ALIADO', 'C05T_' + tablaVigente(c2).version);
    if (liqReg(c2)) await VT.avisar(c2, 'PAGO_CONCESIONARIO', 'ALIADO', 'F03L_1');
    const cita = legal(c2).cita; if (cita && cita.fecha) for (const r of ['ALIADO', 'COMERCIAL', 'MERCADEO']) await VT.avisar(c2, 'FIRMA_AGENDADA', r, 'G06C_' + (cita.v || 1));
    if (cita && cita.fecha && legal(c2).apoderado && legal(c2).apoderado.email) { /* el apoderado recibe el aviso por su correo propio */ }
    if (dec(c2, 'entrega')) await VT.avisar(c2, 'TAREA', 'COMERCIAL', 'H03E_1');
    /* con la inicial confirmada, Seguros recibe la orden de contratar por el mismo enlace seguro de la cotización */
    const R2 = VT.evaluar(c2), ss = dec(c2, 'segsol');
    if (R2.E01 && VT.ABIERTA(R2.E01.estado) && ss && ss.enlace) await VT.avisar(c2, 'SEGUROS_CONTRATAR', 'SEGUROS', 'E01_1', ss.enlace);
    if (!c2.parcial) await VT.expRef(id).set({resumen: Object.assign(res, {ciclos, credito: k.estado || ''}), actualizado: nowIso()}, {merge: true});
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
