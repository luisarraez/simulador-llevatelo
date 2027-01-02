import {atenderAml,listarCasos} from './revision-aml.mjs';
import {normalizarClave} from './logica.mjs';
import {combinar,resumenAML,tieneAML} from './aml.mjs';
import {WORKFLOW,vinculo,controlAprobado} from './aliados.mjs';

const fail=(http,msg)=>{throw Object.assign(new Error(msg),{http})};
const deny=()=>fail(403,'Tu perfil no puede realizar esta consulta.');
const mismatch=()=>fail(409,'No se pudo confirmar la sesión de este expediente. Solicita revisión.');
const clean=x=>typeof x==='string' ? x.replace(/https?:\/\/\S+/gi,'[enlace omitido]') : '';
const read=async(db,c,id)=>(await db.collection(c).doc(id).get()).data();
const uuid=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const base='https://verification.didit.me/v3/session/';
export function permisos(u,p) {
  const email=u?.email?.toLowerCase();
  if(!u?.uid || !u.email_verified || !email || !p || p.activo!==true || p.email?.toLowerCase()!==email) deny();
  // Los perfiles los administra el superadministrador. Las reglas limitan las
  // excepciones externas a un único módulo y prohíben elevarlas a superusuario.
  const corp=/^[^@]+@llevatelo\.com\.ve$/.test(email), mods=Array.isArray(p.modulos)?p.modulos:[];
  const superadmin=corp&&p.superadmin===true;
  const cumplimiento=superadmin || (mods.includes('cumplimiento') && (corp || (mods.length===1 && p.superadmin===false)));
  const credito=superadmin || (corp && mods.includes('credito'));
  return {informes:credito || cumplimiento,credito,
    cumplimiento, comercial:superadmin || (corp && mods.includes('comercial'))};
}

// Recorrer también los intentos repetidos, subcontroles y coincidencias.
// Sólo se devuelven valores técnicos y descripciones, nunca la decisión cruda.
export function extraer(d) {
  const puntos=[],avisos=[],controles=[];
  function recorrer(v,ruta) {
    if(!v || typeof v!=='object') return;
    if(Array.isArray(v)) return v.forEach((x,i)=>recorrer(x,[...ruta,i+1]));
    const path=ruta.join('.');
    if(ruta.length && typeof v.status==='string' && ruta.length<=2)
      controles.push({ruta:path,estado:clean(v.status)});
    for(const [k,x] of Object.entries(v)) {
      if(['metadata','vendor_data','additional_data','user_data','expected_details'].includes(k)) continue;
      if(/^(?:top_)?warnings?$|^alerts?$|^risk_flags$/.test(k)&&x) {
        for(const w of [].concat(x).filter(Boolean)) avisos.push({ruta:path||'session',
          codigo:clean(w.risk||w.code||w.type),nivel:clean(w.severity||w.log_type||w.level),
          titulo:clean(w.short_description||w.description||w.message||w),detalle:clean(w.long_description)});
      }
      if(/(^|_)(scores?|confidence|similarity|quality|probability|percentage|distance|threshold|total_hits|risk_level)(_|$)/i.test(k)
         || ruta.some(y=>typeof y==='string'&&/(^|_)(scores?|quality|confidence)$/.test(y))) {
        if(typeof x==='number'||(typeof x==='string'&&/^-?\d+(\.\d+)?%?$/.test(x)))
          puntos.push({ruta:[...ruta,k].join('.'),valor:x});
      }
      recorrer(x,[...ruta,k]);
    }
  }
  recorrer(d,[]);
  return {numero:d.session_number??null,estado:clean(d.status),puntos,avisos,controles};
}

async function pedir(key,sid,pdf,fetchImpl) {
  if(!uuid.test(sid)) mismatch();
  const r=await fetchImpl(base+sid+'/'+(pdf?'generate-pdf/?language=es':'decision/'),{
    redirect:'error',signal:AbortSignal.timeout(pdf?32000:12000),
    headers:{'x-api-key':normalizarClave(key),accept:pdf?'application/pdf':'application/json'}});
  if(!r.ok) fail(502,'Didit no pudo entregar el '+(pdf?'PDF':'resultado')+'. Intenta de nuevo.');
  if(pdf) {
    if(!/^application\/pdf\b/i.test(r.headers.get('content-type')||'')) mismatch();
    const b=Buffer.from(await r.arrayBuffer());
    if(b.toString('ascii',0,5)!=='%PDF-'||!b.subarray(-2048).includes('%%EOF')) mismatch();
    return b;
  }
  const d=await r.json();
  if(d.session_id!==sid || d.environment!=='live') mismatch();
  return d;
}

// La bandeja no modifica el dictamen de financiamiento ni la decisión de Didit.
// Se reconstruyen los requisitos desde los datos originales, nunca desde el
// resumen que los navegadores también pueden actualizar.
export function clasificar(c,priv) {
  const VT=globalThis.VT,b=c.exp.didit||{},k=VT.dec(c,'credito')||{};
  if(VT.dec(c,'cancel')||VT.dec(c,'cobranza')) return null;
  const resultado=(segmento,...motivos)=>({segmento,motivos});
  if(b.estado==='RECHAZADA') return resultado('rechazado','Identidad rechazada por Didit');
  if(k.estado==='RECHAZADO') return resultado('rechazado','Solicitud rechazada por Crédito');
  const faltan=VT.faltaRegistro(c).filter(f=>f.r!=='CLIENTE').map(f=>f.t);
  for(const x of VT.secciones(c)) if(!x.ok) faltan.push('Solicitud: '+x.t);
  if(c.config?.envioCredito?.requiereDeclaraciones && VT.DECL.some(x=>!c.firmas?.[x.id]))
    faltan.push('Firmar declaraciones');
  if(k.estado==='OBSERVADO' && (k.obs||[]).some(o=>o.doc?VT.docEstado(c,o.doc)==='OBSERVADO':!o.resuelta))
    faltan.push('Completar la documentación solicitada');
  if(!b.estado||['PREPARANDO','SIN_INICIAR','EN_CURSO','VENCIDA','REINTENTAR'].includes(b.estado))
    faltan.push('Completar la verificación de identidad');
  if(faltan.length && !VT.aprobado(c)) return resultado('pendiente',...new Set(faltan));
  if(!priv?.sid||!b.revision||b.proveedor!=='Didit') return resultado('adicional','Revisar vínculo de identidad');
  if(b.estado==='VERIFICADA'&&priv.avisos===false&&VT.dec(c,'kyc')?.estado!=='FALLIDO')
    return resultado('aprobado','Identidad verificada sin advertencias');
  return resultado('adicional',priv.avisos?'Revisar advertencias de Didit':({
    REVISAR_DOCUMENTO:'Revisar datos del documento',INCOMPLETA:'Faltan resultados de controles',
    REVISION_MANUAL:'Revisión manual',EN_REVISION:'Didit está revisando el caso'
  })[b.estado]||'Revisar la verificación');
}
const valido=id=>typeof id==='string'&&/^LV-\d{4}-\d{6}$/.test(id);
async function contexto(db,snap,config) {
  const id=snap.id,exp=snap.data(),c={id,exp,config};
  if(!exp||!valido(id)||exp.id!==id) mismatch();
  const priv=exp.didit?await read(db,'didit_privado',id):null;
  await Promise.all(['docs','d','firmas'].map(async k=>{
    const rows=await snap.ref.collection(k).get();
    c[k]=Object.fromEntries(rows.docs.map(r=>[r.id,r.data()]));
  }));
  return {c,priv,ruta:clasificar(c,priv)};
}
// La bandeja de Crédito consume exclusivamente datos ya registrados; no emite dictámenes.
const dictamenes=new Set(['APROBADO','APROBADO_COND','RECHAZADO','OBSERVADO']);
export function dictamenRegistrado(c){
  const estado=globalThis.VT.dec(c,'credito')?.estado;
  return dictamenes.has(estado)?estado:null;
}
export function seguimientoCumplimiento(x){
  const estado=x.revision?.estado==='descartada'?'resuelta':x.revision?.estado==='escalar'?'escalada':'pendiente';
  return {clave:'AML:'+x.id,id:x.id,nombre:x.nombre,numero:x.numero??null,tipo:'Revisar coincidencias AML',
    responsable:'Cumplimiento',propia:false,estado,total:x.aml.total,abiertas:x.aml.abiertas??null,
    creada:x.aml.en||'',actualizada:x.revision?.en||x.aml.en||''};
}
function expedienteCredito(c,ruta){
  const VT=globalThis.VT,e=c.exp,p=e.comprador||{},f=e.financiamiento||{},v=e.veh||{};
  const n=x=>Number.isFinite(+x)&&+x>0?+x:null;
  return {id:c.id,nombre:clean(p.razonSocial||[p.nombres,p.apellidos].filter(Boolean).join(' ')),actualizado:e.actualizado||e.creado||'',
    ...ruta,estado:e.didit?.estado||'',sesion:!!e.didit?.revision,dictamen:dictamenRegistrado(c),
    concesionario:clean(e.org?.nombre),vehiculo:clean([v.marca,v.modelo,v.anio].filter(Boolean).join(' ')||f.vehiculo),
    financiamiento:{precio:n(f.precio),inicial:n(f.inicial),financiado:n(f.financiado),cuota:n(f.cuota),plazo:n(f.plazo),moneda:clean(f.moneda)||'USD'},
    secciones:VT.secciones(c).map(x=>({nombre:x.t,completa:x.ok===true})),
    documentos:VT.reqs(c,d=>d.credito).map(d=>({nombre:d.nombre,estado:VT.docEstado(c,d.tipo)}))};
}
const pasos=['Contactado','Sin respuesta','Volver a llamar'];
export async function gestion(db,key,u,{accion,id,equipo,paso},fetchImpl=fetch) {
  if(!u?.email||u.email.includes('/')||typeof equipo!=='string'||!/^[\w-]{1,100}$/.test(equipo)) deny();
  const email=u.email.toLowerCase();
  const perfil=async(get=async ref=>(await ref.get()).data())=>{
    const device=await get(db.collection('cyc_dispositivos').doc(email+'__'+equipo));
    if(device?.estado!=='aprobado'||device.email!==email) deny();
    return permisos(u,await get(db.collection('cyc_perfiles').doc(email)));
  };
  if(['coincidencias','cotejarAml','revisarAml'].includes(accion)){
    return atenderAml(db,u,perfil,sid=>pedir(key,sid,false,fetchImpl),{accion,id,paso});
  }
  const rol=await perfil(),com=accion==='seguimiento'||accion==='gestionar';
  const credit=['creditoSolicitudes','creditoExpediente','creditoTareas'].includes(accion);
  if(credit?!rol.credito:com?!rol.comercial:!rol.informes) deny();
  if(accion==='creditoTareas'){
    const lista=(await listarCasos(db)).map(seguimientoCumplimiento);
    if(!(await perfil()).credito)deny();
    return {lista};
  }
  const config=await read(db,'vta_config','general')||{};
  const ventas=db.collection('vta_exp');
  if(['seguimiento','ventas','creditoSolicitudes'].includes(accion)) {
    const docs=(await ventas.get()).docs.filter(d=>valido(d.id));
    const lista=[];
    for(let i=0;i<docs.length;i+=8) await Promise.all(docs.slice(i,i+8).map(async snap=>{
      const {c,ruta}=await contexto(db,snap,config);
      if(!ruta||com!==(ruta.segmento==='pendiente')) return;
      const p=c.exp.comprador||{},row={id:c.id,nombre:p.razonSocial||[p.nombres,p.apellidos].filter(Boolean).join(' '),
        actualizado:c.exp.actualizado||c.exp.creado||'',...ruta};
      if(com) {
        const ultimo=await read(db,'didit_seguimiento',c.id);
        Object.assign(row,{telefono:p.telefono||'',correo:p.email||'',paso:ultimo?.paso||'',fecha:ultimo?.en||''});
      } else {row.sesion=!!c.exp.didit?.revision;row.estado=c.exp.didit?.estado||'';if(credit)row.dictamen=dictamenRegistrado(c);}
      lista.push(row);
    }));
    const directas=await db.collection('didit_centro').where('segmento',com?'==':'in',com?'pendiente':['aprobado','rechazado','adicional']).get();
    const gestiones=com&&directas.size?await db.getAll(...directas.docs.map(x=>db.collection('didit_seguimiento').doc(x.id))):[];
    for(const [i,x] of directas.docs.entries()) {
      const a=x.data(),g=gestiones[i]?.data();
      if(!a.origenConfirmado)continue;
      lista.push({id:x.id,nombre:a.nombre,actualizado:a.actualizado,segmento:a.segmento,motivos:a.motivos,
        ...(com?{telefono:a.telefono,correo:a.correo,paso:g?.paso||'',fecha:g?.en||''}:{sesion:true,numero:a.numero,estado:a.estado,aml:a.aml||null,...(credit?{dictamen:null}:{})})});
    }
    if(credit){
      const tareas=new Map((await listarCasos(db)).map(x=>{const t=seguimientoCumplimiento(x);return [t.id,t]}));
      for(const row of lista){const t=tareas.get(row.id);if(t)row.tarea={estado:t.estado,responsable:t.responsable};}
      if(!(await perfil()).credito)deny();
    }
    return {lista:lista.sort((a,b)=>String(b.actualizado).localeCompare(String(a.actualizado)))};
  }
  const web=typeof id==='string'&&/^WEB-\d{1,16}$/.test(id);
  if((!web&&!valido(id))||!['gestionar','detalle','pdf','creditoExpediente'].includes(accion)) fail(400,'Solicitud inválida.');
  const w=web?await read(db,'didit_centro',id):null;
  if(web&&(!w?.origenConfirmado||idWeb(w.vendor)!==id)) mismatch();
  const {c,priv,ruta}=web?{priv:w,ruta:w}:await contexto(db,await ventas.doc(id).get(),config);
  if(accion==='creditoExpediente'){
    if(!ruta||!['aprobado','rechazado','adicional'].includes(ruta.segmento))deny();
    let datos=web?{id,nombre:w.nombre,actualizado:w.actualizado,segmento:w.segmento,motivos:w.motivos,estado:w.estado,
      numero:w.numero,sesion:true,aml:w.aml||null,dictamen:null}:expedienteCredito(c,ruta);
    if(!web){
      const d=await read(db,'vta_didit',id);
      if(d?.revision===c.exp.didit?.revision&&c.exp.didit?.revision){
        datos.numero=d.numero;
        if(d.coincidencias!=null)datos.aml={total:d.coincidencias,abiertas:d.abiertas??null,en:d.en};
      }
    }
    if(!(await perfil()).credito)deny();
    return datos;
  }
  if(com) {
    if(!pasos.includes(paso)||ruta?.segmento!=='pendiente') fail(409,'Actualiza la bandeja de seguimiento.');
    const en=new Date().toISOString(),data={paso,en,uid:u.uid};
    const ref=db.collection('didit_seguimiento').doc(id),batch=db.batch();
    batch.set(ref,data);batch.create(ref.collection('historial').doc(),data);await batch.commit();
    return {paso,en};
  }
  if((web||!rol.cumplimiento)&&(!ruta||ruta.segmento==='pendiente')) deny();
  if(!priv?.sid||!priv.vendor||(!web&&(!c.exp.didit?.revision||await vinculo(db,priv.sid)!==id))) mismatch();
  const d=await pedir(key,priv.sid,false,fetchImpl);
  if(d.workflow_id!==WORKFLOW||d.vendor_data!==priv.vendor||(web?!esWeb(d,id):!priv.vendor.startsWith('aliados:'+id+':'))) mismatch();
  const disponible=['Approved','Declined','In Review','Kyc Expired','KYC Expired'].includes(d.status);
  if(accion==='pdf'&&!disponible) fail(409,'La sesión todavía no tiene informe disponible.');
  const extra=web&&accion==='detalle'&&!tieneAML(d)
    ?(await db.collection('didit_centro').doc(id).collection('aml').doc(priv.sid).get()).data():null;
  const result=accion==='pdf'?await pedir(key,priv.sid,true,fetchImpl):
    {...extraer(combinar(d,extra)),disponible,aml:resumenAML(d,extra)};
  const current=await perfil();
  if(!current.informes || (rol.cumplimiento&&!current.cumplimiento)) deny();
  if(web) {
    if((await read(db,'didit_centro',id))?.sid!==priv.sid || pendientes.includes(d.status)) mismatch();
  } else if((await read(db,'didit_privado',id))?.sid!==priv.sid||
    (await read(db,'vta_exp',id))?.didit?.revision!==c.exp.didit.revision) mismatch();
  await db.collection('didit_accesos').add({uid:u.uid,accion,id,revision:web?w.numero:c.exp.didit.revision,en:new Date().toISOString()});
  return result;
}

// Canal directo. La última sesión de cada referencia client_<id>_<instante>
// sustituye al intento anterior. Nunca se cruza por nombre, correo o teléfono.
export const idWeb=v=>{
  const m=/^client_(\d{1,16})(?:_\d{10,16})?$/.exec(v||'');
  return m?'WEB-'+m[1]:null;
};
const pendientes=['Not Started','In Progress','Expired','Abandoned','Resubmitted'];
export function rutaWeb(d) {
  if(pendientes.includes(d.status)) return {segmento:'pendiente',motivos:[({
    'Not Started':'Iniciar la verificación','In Progress':'Terminar la verificación',
    'Resubmitted':'Reenviar la información solicitada'
  })[d.status]||'Retomar la verificación vencida o abandonada']};
  if(d.status==='Declined') return {segmento:'rechazado',motivos:['Identidad rechazada por Didit']};
  const motivos=[];
  if(d.status!=='Approved') motivos.push(/kyc expired/i.test(d.status)?'Documento vencido':'Verificación en revisión');
  if(extraer(d).avisos.length) motivos.push('Advertencias de Didit');
  if(!['id_verifications','face_matches','liveness_checks','phone_verifications','ip_analyses','aml_screenings']
    .every(k=>(k==='aml_screenings'&&!d[k]?.length)||controlAprobado(d,k))) motivos.push('Controles pendientes de revisión');
  const a=d.aml_screenings?.[0];
  if(a?.total_hits==null) motivos.push('Sin resultado AML');
  else if(a.total_hits!==0 || a.hits?.length) motivos.push('Revisar coincidencias AML');
  if(!d.status) motivos.push('Sin resultado confirmado');
  return motivos.length?{segmento:'adicional',motivos}:{segmento:'aprobado',motivos:['Identidad verificada sin advertencias']};
}
// El AML posterior no sustituye verificaciones del flujo original ni modifica el financiamiento.
export function rutaConAml(d,extra){
  const ruta=rutaWeb(combinar(d,extra)),aml=resumenAML(d,extra);
  if(aml?.sinNacimiento&&['aprobado','adicional'].includes(ruta.segmento)){
    if(ruta.segmento==='aprobado')ruta.motivos=[];
    ruta.segmento='adicional';
    ruta.motivos.push('Revisar AML sin fecha de nacimiento');
  }
  return {...ruta,aml};
}
function esWeb(d,id) {
  if(d.workflow_id!==WORKFLOW||idWeb(d.vendor_data)!==id) return false;
  try{return new URL(d.callback).origin==='https://cliente.llevatelo.com.ve'}catch{return false}
}
export async function guardarWeb(db,key,x,fetchImpl=fetch,evento=false) {
  const id=idWeb(x.vendor_data);
  if(!id || !uuid.test(x.session_id)) return;
  const ref=db.collection('didit_centro').doc(id),prev=(await ref.get()).data();
  const sid=x.session_id;
  if(prev?.origenConfirmado && !evento && ((prev.sid!==sid && prev.numero>x.session_number)||
    (prev.sid===sid && prev.estado===x.status && prev.comprobado &&
      !(prev.motivos?.includes('Sin resultado AML')&&x.additional_details?.aml?.total_hits!=null) && prev.avisoLista===(x.warnings_count||0)
      && prev.actualizadoMs>Date.now()-24*3600000))) return;
  // El listado comparte referencias entre ambientes. Verificar el dominio
  // incluso en abandonos, vencimientos e intentos sin iniciar.
  const d=await pedir(key,sid,false,fetchImpl);
  if(!esWeb(d,id)||d.vendor_data!==x.vendor_data) {
    if(prev?.sid===sid&&!prev.origenConfirmado) await db.runTransaction(async t=>{
      const a=(await t.get(ref)).data();
      if(a?.sid===sid&&!a.origenConfirmado)t.set(ref,{segmento:'excluido',origenConfirmado:false});
    });
    return false;
  }
  const numero=Number(d.session_number||x.session_number);
  if(!Number.isSafeInteger(numero)||numero<=0) return;
  const doc=d.id_verifications?.[0]||{};
  const row={origenConfirmado:true,id,sid,numero,estado:d.status,vendor:x.vendor_data,
    actualizado:d.created_at||x.created_at||new Date().toISOString(),actualizadoMs:Date.now(),
    comprobado:!evento, avisoLista:x.warnings_count||0,
    nombre:clean(x.full_name||doc.full_name||[doc.first_name,doc.last_name].filter(Boolean).join(' ')),
    correo:clean(x.email_address?.email||d.email_address?.email),
    telefono:String(x.phone_number?.number||d.phone_number?.number||d.phone_verifications?.[0]?.phone_number||'')};
  await db.runTransaction(async t=>{
    const act=(await t.get(ref)).data();
    if(act?.origenConfirmado && (act.numero>numero || (act.numero===numero && act.sid!==sid)||
      (act.sid===sid && act.actualizadoMs!==prev?.actualizadoMs))) return;
    if(act?.sid===sid) for(const k of ['nombre','correo','telefono']) row[k] ||= act[k];
    const extra=tieneAML(d)||pendientes.includes(d.status)?null:(await t.get(ref.collection('aml').doc(sid))).data();
    t.set(ref,{...row,...rutaConAml(d,extra)});
  });
}
export async function sincronizarWeb(db,key,xs,fetchImpl=fetch) {
  const ultimas=new Map();
  for(const x of xs) {
    const id=idWeb(x.vendor_data);
    if(!id)continue;
    if(!ultimas.has(id))ultimas.set(id,[]);
    ultimas.get(id).push(x);
  }
  const todas=[...ultimas.values()];
  let errores=0;
  for(let i=0;i<todas.length;i+=3) {
    await Promise.all(todas.slice(i,i+3).map(async grupo=>{
      try {
        for(const x of grupo.sort((a,b)=>b.session_number-a.session_number))
          if(await guardarWeb(db,key,x,fetchImpl)!==false)break;
      } catch {errores++}
    }));
  }
  console.log('Centro web: '+todas.length+' referencias, '+errores+' por reintentar');
  if(errores) throw Error('Hay referencias web pendientes de verificación');
}
