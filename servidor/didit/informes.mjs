import {clasificar,solicitudWeb,aptaRuta,contextoAliado,COLECCION_WEB} from './solicitud.mjs';
import {estadoDocumental,tareaDocumental,revisarDocumento} from './documentos.mjs';
import {incidenciasDidit} from './incidencias.mjs';
import {vistaEvaluacion} from './evaluacion.mjs';
import {simularEvaluacion} from './evaluacion-simulacion.mjs';
export {clasificar} from './solicitud.mjs';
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
  return {informes:credito || cumplimiento,credito,superadmin,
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

const valido=id=>typeof id==='string'&&/^LV-\d{4}-\d{6}$/.test(id);
async function contexto(db,snap,config){
  const x=await contextoAliado(db,snap.id,{exp:snap.data(),config});
  if(!x)mismatch();
  return x;
}
// La bandeja de Crédito consume exclusivamente datos ya registrados; no emite dictámenes.
const dictamenes=new Set(['APROBADO','APROBADO_COND','RECHAZADO','OBSERVADO']);
export function dictamenRegistrado(c){
  const estado=globalThis.VT.dec(c,'credito')?.estado;
  return dictamenes.has(estado)?estado:null;
}
const areas={BIO:['Crédito','Revisar biometría'],KYC:['Cumplimiento','Revisar KYC'],AML:['Cumplimiento','Revisar AML']};
export function tareasDeSolicitud(row,incidencias={},casoAml=null){
  if(!aptaRuta(row))return [];
  const m={};
  if(row.segmento==='adicional'){
    for(const k of Object.keys(areas))if(Array.isArray(incidencias[k])&&incidencias[k].length)m[k]=incidencias[k];
    if(!Object.keys(m).length&&!casoAml)m.KYC=['Confirmar el detalle de la verificación de identidad'];
  }
  // Se conserva la política de revisión de coincidencias AML, pero únicamente para solicitudes completas.
  if(casoAml)m.AML=[...new Set([...(m.AML||[]),'Posibles coincidencias en listas AML'])];
  return Object.entries(m).map(([k,motivos])=>{
    const [responsable,tipo]=areas[k],a=k==='AML'?casoAml:null;
    const estado=a?.revision?.estado==='descartada'?'resuelta':a?.revision?.estado==='escalar'?'escalada':'pendiente';
    return {clave:k+':'+row.id,id:row.id,nombre:row.nombre,numero:row.numero??a?.numero??null,tipo,responsable,estado,motivos,
      ...(a?{total:a.aml.total,abiertas:a.aml.abiertas??null,coincidencias:true}:{}),
      sesion:row.sesion===true,creada:a?.aml.en||row.actualizado||'',actualizada:a?.revision?.en||a?.aml.en||row.actualizado||''};
  });
}
export function seguimientoCumplimiento(x){
  return tareasDeSolicitud({...x,segmento:'adicional',sesion:true},{},x)[0];
}
async function detalleIncidencias(db,key,c,priv,ruta,fetchImpl){
  const d=await read(db,'vta_didit',c.id);
  if(d?.revision===c.exp.didit?.revision&&d?.incidencias){
    const m={...d.incidencias};
    if(globalThis.VT.dec(c,'kyc')?.estado==='FALLIDO')m.KYC=[...new Set([...(m.KYC||[]),'KYC requiere revisión'])];
    return m;
  }
  if(c.exp.didit?.estado==='REVISAR_DOCUMENTO')return {KYC:['Los datos del documento no coinciden con la solicitud']};
  // Recuperar clasificación técnica de expedientes históricos que ya están completos.
  if(priv?.sid&&priv.vendor&&priv.vendor.startsWith('aliados:'+c.id+':')&&await vinculo(db,priv.sid)===c.id){
    try{
      const v=await pedir(key,priv.sid,false,fetchImpl);
      if(v.workflow_id===WORKFLOW&&v.vendor_data===priv.vendor){
        const m=incidenciasDidit(v,{documento:d?.documento});
        if(globalThis.VT.dec(c,'kyc')?.estado==='FALLIDO')m.KYC=[...new Set([...(m.KYC||[]),'KYC requiere revisión'])];
        return m;
      }
    }catch{}
  }
  return {};
}
async function recopilarSolicitudes(db,key,{com=false,tareas=false}={},fetchImpl=fetch){
  const config=await read(db,'vta_config','general')||{};
  const docs=(await db.collection('vta_exp').get()).docs.filter(d=>valido(d.id));
  const lista=[],inc=new Map();
  for(let i=0;i<docs.length;i+=8)await Promise.all(docs.slice(i,i+8).map(async snap=>{
    const {c,priv,ruta}=await contexto(db,snap,config);
    if(!ruta||com!==(ruta.segmento==='pendiente'))return;
    const p=c.exp.comprador||{},row={id:c.id,nombre:p.razonSocial||[p.nombres,p.apellidos].filter(Boolean).join(' '),
      actualizado:c.exp.actualizado||c.exp.creado||'',...ruta};
    if(com){
      const ultimo=await read(db,'didit_seguimiento',c.id);
      Object.assign(row,{telefono:p.telefono||'',correo:p.email||'',paso:ultimo?.paso||'',fecha:ultimo?.en||''});
    }else{
      row.sesion=!!c.exp.didit?.revision;row.estado=c.exp.didit?.estado||'';
      row.revisionDocumental=estadoDocumental(c);
      row.evaluacion= creditView(row.revisionDocumental,c,ruta,priv);
      if(tareas){row.dictamen=dictamenRegistrado(c);if(ruta.segmento==='adicional')inc.set(c.id,await detalleIncidencias(db,key,c,priv,ruta,fetchImpl))}
    }
    lista.push(row);
  }));
  const directas=(await db.collection('didit_centro').get()).docs.filter(x=>x.data().origenConfirmado&&idWeb(x.data().vendor)===x.id);
  const constancias=directas.length?await db.getAll(...directas.map(x=>db.collection(COLECCION_WEB).doc(x.id))):[];
  const webRows=[];
  for(const [i,x] of directas.entries()){
    const a=x.data(),ruta=solicitudWeb(a,constancias[i]?.data());
    if(!ruta||com!==(ruta.segmento==='pendiente'))continue;
    const row={id:x.id,nombre:a.nombre,actualizado:a.actualizado,...ruta};
    if(com)Object.assign(row,{telefono:a.telefono,correo:a.correo});
    else{
      Object.assign(row,{sesion:true,numero:a.numero,estado:a.estado,aml:a.aml||null,...(tareas?{dictamen:null}:{})});
      if(tareas&&ruta.segmento==='adicional'){
        let m=a.incidencias;
        if(!m){
          try{
            const d=await pedir(key,a.sid,false,fetchImpl);
            if(esWeb(d,x.id)&&d.vendor_data===a.vendor){
              const extra=tieneAML(d)?null:(await db.collection('didit_centro').doc(x.id).collection('aml').doc(a.sid).get()).data();
              m=incidenciasDidit(combinar(d,extra),{sinNacimiento:a.aml?.sinNacimiento===true});
            }
          }catch{}
        }
        inc.set(x.id,m||{});
      }
    }
    webRows.push(row);
  }
  if(com&&webRows.length){
    const gestiones=await db.getAll(...webRows.map(x=>db.collection('didit_seguimiento').doc(x.id)));
    webRows.forEach((x,i)=>{const g=gestiones[i]?.data();Object.assign(x,{paso:g?.paso||'',fecha:g?.en||''})});
  }
  lista.push(...webRows);
  const todas=[];
  if(tareas){
    const casos=new Map((await listarCasos(db)).map(x=>[x.id,x]));
    for(const row of lista){
      const ts=tareasDeSolicitud(row,inc.get(row.id),casos.get(row.id));
      const documental=tareaDocumental(row);if(documental)ts.push(documental);
      row.tareas=ts.map(({tipo,responsable,estado})=>({tipo,responsable,estado}));
      todas.push(...ts);
    }
  }
  return {lista:lista.sort((a,b)=>String(b.actualizado).localeCompare(String(a.actualizado))),tareas:todas};
}
function creditView(revision,c,ruta,priv){
  return revision?.estado==='aprobada'?vistaEvaluacion(c,ruta,priv):null;
}
function expedienteCredito(c,ruta){
  const VT=globalThis.VT,e=c.exp,p=e.comprador||{},f=e.financiamiento||{},v=e.veh||{};
  const n=x=>Number.isFinite(+x)&&+x>0?+x:null;
  return {id:c.id,nombre:clean(p.razonSocial||[p.nombres,p.apellidos].filter(Boolean).join(' ')),actualizado:e.actualizado||e.creado||'',
    ...ruta,estado:e.didit?.estado||'',sesion:!!e.didit?.revision,dictamen:dictamenRegistrado(c),
    concesionario:clean(e.org?.nombre),vehiculo:clean([v.marca,v.modelo,v.anio].filter(Boolean).join(' ')||f.vehiculo),
    financiamiento:{precio:n(f.precio),inicial:n(f.inicial),financiado:n(f.financiado),cuota:n(f.cuota),plazo:n(f.plazo),moneda:clean(f.moneda)||'USD'},
    secciones:VT.secciones(c).map(x=>({nombre:x.t,completa:x.ok===true})),
    revisionDocumental:VT.revisionDocumental(c),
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
  if(accion==='revisarDocumento')return revisarDocumento(db,u,perfil,id,paso);
  const rol=await perfil(),com=accion==='seguimiento'||accion==='gestionar';
  const credit=['creditoSolicitudes','creditoExpediente','creditoTareas'].includes(accion);
  const cump=accion==='cumplimientoTareas';
  if(credit?!rol.credito:cump?!rol.cumplimiento:com?!rol.comercial:!rol.informes)deny();
  if(['creditoTareas','cumplimientoTareas','seguimiento','ventas','creditoSolicitudes'].includes(accion)){
    const {lista,tareas}=await recopilarSolicitudes(db,key,{com,tareas:credit||cump},fetchImpl);
    const actual=await perfil();
    if(credit?!actual.credito:cump?!actual.cumplimiento:com?!actual.comercial:!actual.informes)deny();
    if(accion==='creditoTareas'||cump)return {lista:tareas.filter(t=>!cump||t.responsable==='Cumplimiento')
      .map(t=>({...t,propia:cump?t.responsable==='Cumplimiento':t.responsable==='Crédito'}))
      .sort((a,b)=>Number(a.estado==='resuelta')-Number(b.estado==='resuelta')||String(b.actualizada).localeCompare(String(a.actualizada)))};
    return {lista};
  }
  const config=await read(db,'vta_config','general')||{};
  const ventas=db.collection('vta_exp');
  const web=typeof id==='string'&&/^WEB-\d{1,16}$/.test(id);
  if((!web&&!valido(id))||!['gestionar','detalle','pdf','creditoExpediente'].includes(accion)) fail(400,'Solicitud inválida.');
  const w=web?await read(db,'didit_centro',id):null;
  if(web&&(!w?.origenConfirmado||idWeb(w.vendor)!==id)) mismatch();
  const {c,priv,ruta}=web?{priv:w,ruta:solicitudWeb(w,await read(db,COLECCION_WEB,id))}:await contexto(db,await ventas.doc(id).get(),config);
  if(accion==='creditoExpediente'){
    if(!ruta||!['aprobado','rechazado','adicional'].includes(ruta.segmento))deny();
    let datos=web?{id,nombre:w.nombre,actualizado:w.actualizado,segmento:ruta.segmento,motivos:ruta.motivos,estado:w.estado,
      numero:w.numero,sesion:true,aml:w.aml||null,dictamen:null}:expedienteCredito(c,ruta);
    if(!web){
      datos.evaluacion=vistaEvaluacion(c,ruta,priv,{simulacion:rol.superadmin&&config.sandbox===true});
      if(datos.evaluacion?.simulacion)datos.simulacionEvaluacion=simularEvaluacion();
      const d=await read(db,'vta_didit',id);
      if(d?.revision===c.exp.didit?.revision&&c.exp.didit?.revision){
        datos.numero=d.numero;
        if(d.coincidencias!=null)datos.aml={total:d.coincidencias,abiertas:d.abiertas??null,en:d.en};
      }
    }
    const actual=await perfil();
    if(!actual.credito)deny();
    if(!actual.superadmin){delete datos.simulacionEvaluacion;if(datos.evaluacion)datos.evaluacion.simulacion=false;}
    return datos;
  }
  if(com) {
    if(!pasos.includes(paso)||ruta?.segmento!=='pendiente') fail(409,'Actualiza la bandeja de seguimiento.');
    const en=new Date().toISOString(),data={paso,en,uid:u.uid};
    const ref=db.collection('didit_seguimiento').doc(id),batch=db.batch();
    batch.set(ref,data);batch.create(ref.collection('historial').doc(),data);await batch.commit();
    return {paso,en};
  }
  if(!aptaRuta(ruta))deny();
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
  if(web&&!aptaRuta(solicitudWeb(await read(db,'didit_centro',id),await read(db,COLECCION_WEB,id))))deny();
  if(!web&&!aptaRuta((await contextoAliado(db,id))?.ruta))deny();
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
  return {...ruta,aml,incidencias:incidenciasDidit(combinar(d,extra),{sinNacimiento:aml?.sinNacimiento===true})};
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
    (prev.sid===sid && prev.estado===x.status && prev.comprobado && prev.incidencias &&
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
