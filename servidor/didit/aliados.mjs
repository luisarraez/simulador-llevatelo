import {resumenAML} from './aml.mjs';
import {controlAprobado,incidenciasDidit} from './incidencias.mjs';
export {controlAprobado} from './incidencias.mjs';
import {randomUUID} from 'node:crypto';
import {normalizarClave} from './logica.mjs';

export const WORKFLOW = '96466bd9-691d-4760-b6df-78249f4855a0';
const base = 'https://verification.didit.me/v3/session/';
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const expId = /^LV-\d{4}-\d{6}$/;
const doc = x => String(x || '').toUpperCase().replace(/[.\s-]/g, '');
const ced = x => doc(x).replace(/^[VE](?=\d+$)/, '');
const error = (http, msg) => { throw Object.assign(new Error(msg), {http}); };
const ref = (db,id) => db.collection('vta_exp').doc(id);
const privada = (db,id) => db.collection('didit_privado').doc(id);
const detalle = (db,id) => db.collection('vta_didit').doc(id);
const reanuda = ['SIN_INICIAR','EN_CURSO','REINTENTAR'];
const estado = {'Not Started':'SIN_INICIAR','In Progress':'EN_CURSO','Resubmitted':'REINTENTAR',
  'In Review':'EN_REVISION', Declined:'RECHAZADA', Abandoned:'VENCIDA', Expired:'VENCIDA',
  'Kyc Expired':'VENCIDA', 'KYC Expired':'VENCIDA'};
export function autorizar(e, u) {
  const email = u?.email?.toLowerCase();
  if (!e || !email || !u.uid || email !== e.clienteEmail || email !== e.comprador?.email?.toLowerCase()
      || (e.clienteUid ? e.clienteUid !== u.uid : !u.email_verified))
    error(403,'Entra con la cuenta del titular de la solicitud.');
  const p = e.comprador;
  if (e.tipo === 'juridica' ? !(p.rep?.nombre && p.rep.cedula && p.rif) :
    !(p.nombres && p.apellidos && p.cedula && p.nacimiento))
    error(409,'Completa los datos de identidad del titular o representante antes de verificar.');
}
function contieneAvisos(x) {
  return !!x&&typeof x==='object'&&Object.entries(x).some(([k,v])=>
    (/^(?:top_)?warnings?$|^alerts?$|^risk_flags$/.test(k)&&!!v&&[].concat(v).some(Boolean))||contieneAvisos(v));
}
export function resultado(e, d) {
  const p = e.comprador, jur = e.tipo === 'juridica', pass = !jur && p.tipoDoc === 'P';
  const id = d.id_verifications?.[0], a = d.aml_screenings?.[0];
  const hits = Number.isSafeInteger(a?.total_hits) && a.total_hits >= 0 ? Math.max(a.total_hits, a.hits?.length || 0) : null;
  const coincide = !!id && (pass ? doc(id.document_number) === doc(p.cedula) && /passport/i.test(id.document_type)
    : id.issuing_state === 'VEN' && /identity card|id card/i.test(id.document_type) &&
      ced(id.document_number || id.personal_number) === ced(jur ? p.rep.cedula : p.cedula)) &&
      (jur || id.date_of_birth === p.nacimiento);
  const completa = ['id_verifications','liveness_checks','face_matches','phone_verifications','ip_analyses','aml_screenings'].every(k =>
    controlAprobado(d,k));
  let r = estado[d.status] || 'EN_REVISION';
  if (d.status === 'Approved') {
    if (!coincide) r = 'REVISAR_DOCUMENTO';
    else if (!completa || hits == null) r = 'INCOMPLETA';
    else r = hits > 0 ? 'REVISION_AML' : 'VERIFICADA';
  }
  return {estado:r, proveedor:'Didit', numero:d.session_number ?? null, resultado:d.status || 'Sin estado',
    coincidencias:hits, documento:id ? coincide : null, controles:completa,incidencias:incidenciasDidit(d,{documento:id?coincide:null})};
}
async function api(key, path, body, fetchImpl) {
  const r = await fetchImpl(base + path, {method:body?'POST':'GET', redirect:'error', signal:AbortSignal.timeout(12000),
    headers:{'x-api-key':normalizarClave(key),'content-type':'application/json',accept:'application/json'},
    ...(body ? {body:JSON.stringify(body)} : {})});
  if (!r.ok) throw new Error('Didit HTTP ' + r.status);
  return r.json();
}
export function verificarUrl(value) {
  const u = new URL(value);
  if (u.origin !== 'https://verify.didit.me' || u.username || u.password || u.pathname === '/') throw new Error('URL inesperada');
  return u.href;
}
export async function crear(key, id, vendor, fetchImpl=fetch) {
  const d = await api(key,'',{workflow_id:WORKFLOW,vendor_data:vendor,
    callback:'https://aliadosllevatelo.com/cliente/?exp='+encodeURIComponent(id)+'&didit=1',callback_method:'both'},fetchImpl);
  if (!uuid.test(d.session_id) || (d.vendor_data && d.vendor_data !== vendor) || (d.workflow_id && d.workflow_id !== WORKFLOW)
      || (d.environment && d.environment !== 'live')) throw new Error('Sesión inesperada');
  const vence = (typeof d.expires_at === 'number' ? d.expires_at * 1000 : Date.parse(d.expires_at)) || Date.now()+7*864e5;
  return {sid:d.session_id,url:verificarUrl(d.url),vence};
}
// La URL de un solo titular se guarda únicamente en la colección privada. La reserva
// conserva vendor_data si la creación remota tuvo éxito pero se perdió la respuesta.
export async function iniciar(db,key,id,u,consultar=false,fetchImpl=fetch) {
  if (!expId.test(id)) error(400,'Expediente inválido.');
  const priv=privada(db,id), exp=ref(db,id), lock=randomUUID();
  const x=await db.runTransaction(async t=>{
    const e=(await t.get(exp)).data();
    autorizar(e,u);
    if ((await t.get(exp.collection('d').doc('cancel'))).exists) error(409,'Solicitud cancelada.');
    const p=(await t.get(priv)).data() || {};
    if (p.lockHasta>Date.now()) error(409,'Ya se está preparando la sesión. Intenta de nuevo en unos segundos.');
    if (consultar || (p.sid && e.didit?.estado!=='VENCIDA' && !(reanuda.includes(e.didit?.estado) && p.vence<=Date.now()))) {
      if (consultar && p.consulta>Date.now()-10000) return {};
      if (p.sid) t.update(priv,{consulta:Date.now()});
      return {actual:p};
    }
    if ((p.intento || 0)>=3 && p.sid) error(409,'Contacta a Llévatelo para revisar los intentos.');
    const intento=p.sid ? p.intento+1 : p.intento || 1;
    const vendor=(!p.sid && p.vendor) || 'aliados:'+id+':'+randomUUID();
    t.set(priv,{intento,vendor,lock,lockHasta:Date.now()+30000});
    t.update(exp,{didit:{estado:'PREPARANDO',en:new Date().toISOString()},actualizado:new Date().toISOString()});
    return {vendor,intento};
  });
  if (!x.vendor) {
    if (!x.actual?.sid) return {};
    await actualizar(db,key,id,x.actual.sid,fetchImpl);
    const e=(await exp.get()).data();
    autorizar(e,u);
    if (!consultar && reanuda.includes(e.didit?.estado) && x.actual.vence>Date.now() && x.actual.url)
      return {url:verificarUrl(x.actual.url)};
    return {estado:e.didit?.estado || 'PENDIENTE'};
  }
  const sesion=await crear(key,id,x.vendor,fetchImpl);
  await db.runTransaction(async t=>{
    if ((await t.get(priv)).data()?.lock!==lock) error(409,'Vuelve a abrir la solicitud.');
    const e=(await t.get(exp)).data();
    autorizar(e,u);
    await publicar(t,db,id,e,{estado:'SIN_INICIAR',proveedor:'Didit',numero:null,coincidencias:null,documento:null,controles:false,resultado:'Not Started'});
    t.set(priv,{...sesion,vendor:x.vendor,intento:x.intento});
    t.create(db.collection('didit_indice').doc(sesion.sid),{exp:id});
  });
  return {url:sesion.url};
}

async function publicar(t,db,id,e,info) {
  const en=new Date().toISOString(), revision=randomUUID();
  const didit={estado:info.estado==='REVISION_AML'?'REVISION_MANUAL':info.estado,revision,en,proveedor:'Didit'};
  const c={id,exp:{...e,didit},config:(await t.get(db.collection('vta_config').doc('general'))).data() || {}};
  for (const k of ['d','docs','firmas','pagos','tablas','cotiz']) {
    const rows=(await t.get(ref(db,id).collection(k))).docs;
    c[k]=['pagos','tablas'].includes(k) ? rows.map(r=>({id:r.id,...r.data()})) :
      Object.fromEntries(rows.map(r=>[r.id,r.data()]));
  }
  const resumen={...e.resumen,...globalThis.VT.resumen(c)};
  t.set(detalle(db,id),{...info,en,revision});
  t.update(ref(db,id),{didit,resumen,actualizado:en});
  t.set(ref(db,id).collection('ev').doc(),{en,por:'Didit',rol:'SISTEMA',tipo:'sistema',accion:'DIDIT',detalle:info.estado,ent:revision});
}
// Una decisión obtenida directamente de Didit evita retrocesos por eventos duplicados o fuera de orden.
export async function actualizar(db,key,id,sid,fetchImpl=fetch) {
  if (!expId.test(id) || !uuid.test(sid)) return false;
  const priv=privada(db,id), p=(await priv.get()).data();
  if (p?.sid!==sid) return false;
  const d=await api(key,sid+'/decision/',null,fetchImpl);
  if (d.session_id!==sid || d.workflow_id!==WORKFLOW || d.vendor_data!==p.vendor || d.environment!=='live')
    throw new Error('La decisión no corresponde a la sesión');
  return db.runTransaction(async t=>{
    const act=(await t.get(priv)).data();
    if (act?.sid!==sid || act.vendor!==p.vendor) return false;
    if ((act.version || 0)!==(p.version || 0)) throw new Error('Actualización concurrente');
    const e=(await t.get(ref(db,id))).data(), info=resultado(e,d);
    const {incidencias,...dictamen}=info;
    const huella=JSON.stringify(dictamen),avisos=contieneAvisos(d);
    const anterior=(await t.get(detalle(db,id))).data();
    if (huella!==act.huella || (typeof act.avisos==='boolean' && act.avisos!==avisos)) {
      const aml=resumenAML(d);
      await publicar(t,db,id,e,{...info,coincidencias:aml?.total??info.coincidencias,abiertas:aml?.abiertas??null});
      t.update(priv,{huella,avisos,version:(act.version||0)+1,
        ...(['VERIFICADA','REVISION_AML','VENCIDA'].includes(info.estado)?{url:null}:{})});
    } else {
      if(anterior?.revision===e.didit?.revision&&JSON.stringify(anterior?.incidencias)!==JSON.stringify(incidencias))
        t.update(detalle(db,id),{incidencias});
      if(act.avisos!==avisos)t.update(priv,{avisos});
    }
    return true;
  });
}
export async function vinculo(db,sid) {
  if (!uuid.test(sid)) return null;
  return (await db.collection('didit_indice').doc(sid).get()).data()?.exp || null;
}
