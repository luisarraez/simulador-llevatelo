// Revisión documental de Crédito. No emite dictámenes ni consulta Acredita.
import {createHash} from 'node:crypto';
import {contextoAliado,faltantesSolicitud} from './solicitud.mjs';
const fail=(http,message)=>{throw Object.assign(new Error(message),{http})};
const hash=x=>createHash('sha256').update(x).digest('hex').slice(0,32);
const mail=x=>typeof x==='string'&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x);
const ref=(db,id)=>db.collection('vta_exp').doc(id);
export const estadoDocumental=c=>{
  const {estado,total,aprobados,rechazados,pendientes}=globalThis.VT.revisionDocumental(c);
  return {estado,total,aprobados,rechazados,pendientes};
};
export function tareaDocumental(row){
  const r=row.revisionDocumental;
  if(!r||!['pendiente','correccion','aprobada'].includes(r.estado))return null;
  return {clave:'DOC:'+row.id,id:row.id,nombre:row.nombre,numero:row.numero??null,tipo:'Revisión documental',
    responsable:'Crédito',estado:r.estado==='aprobada'?'resuelta':r.estado==='correccion'&&!r.pendientes?'esperando':'pendiente',
    motivos:[r.aprobados+' de '+r.total+' archivos aprobados',...(r.rechazados?[r.rechazados+' archivo(s) por corregir']:[])],
    sesion:row.sesion===true,creada:row.actualizado,actualizada:row.actualizado,documental:true};
}
export function validarArchivo(c,paso){
  const VT=globalThis.VT,r=VT.revisionDocumental(c);
  if(!['pendiente','correccion','aprobada'].includes(r.estado))fail(409,'La solicitud debe estar completa y haber ingresado a Crédito.');
  const d=r.docs.find(x=>x.tipo===paso?.tipo),a=d?.archivos.find(x=>x.i===paso?.i);
  if(!a||a.invalido||a.version!==paso.version||a.clave!==paso.clave||
    typeof a.path!=='string'||!a.path.startsWith('ventas/'+c.id+'/'+d.tipo+'/')||
    a.path.split('/').length!==4||!a.nombre)fail(409,'El archivo cambió. Actualiza el expediente.');
  if(!['aprobado','rechazado'].includes(paso.estado))fail(400,'Indica el resultado.');
  const nota=typeof paso.nota==='string'?paso.nota.trim():'';
  if(paso.estado==='rechazado'&&(!nota||nota.length>1000))fail(400,'Escribe el motivo y qué debe corregirse (máximo 1000 caracteres).');
  if(a.estado!=='pendiente')fail(409,'Este archivo ya fue revisado. Actualiza el expediente.');
  return {d,a,nota:paso.estado==='rechazado'?nota:''};
}
export async function revisarDocumento(db,u,perfil,id,paso){
  if(!/^LV-\d{4}-\d{6}$/.test(id||''))fail(400,'Expediente inválido.');
  const VT=globalThis.VT,e=ref(db,id);
  return db.runTransaction(async t=>{
    const get=async r=>(await t.get(r)).data();
    if(!(await perfil(get)).credito)fail(403,'Se requiere acceso a Crédito.');
    const ctx=await contextoAliado(db,id,{get,getRows:r=>t.get(r)});
    if(!ctx||ctx.ruta?.segmento!=='aprobado'||faltantesSolicitud(ctx.c).length)fail(409,'La solicitud aún no está lista para revisión documental.');
    const c=ctx.c,{d,a,nota}=validarArchivo(c,paso);
    const por=u.email.toLowerCase(),en=new Date().toISOString(),prev=c.d.revisionDocumental||{};
    const docs={...prev.docs,[d.tipo]:d.archivos.map(x=>x.i===a.i?{clave:a.clave,estado:paso.estado,nota,por,en}:
      (prev.docs?.[d.tipo]||[]).find(v=>v.clave===x.clave)).filter(Boolean)};
    const cantidades={...prev.cantidades,[d.tipo]:Math.max(prev.cantidades?.[d.tipo]||0,d.archivos.length)};
    const decision={docs,cantidades,por,en};
    c.d={...c.d,revisionDocumental:decision};
    // Mantiene las referencias de archivos aprobados en una sustitución parcial.
    const revision=estadoDocumental(c),clave='DOC_'+hash(JSON.stringify([id,d.tipo,a.clave]));
    const avisos=[];
    for(const n of ['pagos','tablas','cotiz']){
      const q=await t.get(e.collection(n));
      c[n]=n==='cotiz'?Object.fromEntries(q.docs.map(x=>[x.id,x.data()])):q.docs.map(x=>({id:x.id,...x.data()}));
    }
    if(paso.estado==='rechazado'){
      for(const rol of ['CLIENTE','ALIADO']){
        const idAviso=id+'_'+clave+'_'+rol,rr=db.collection('vta_outbox').doc(idAviso);
        const para=[...new Set(VT.destinatarios(c,rol).filter(mail))];
        const previo=await t.get(rr);
        const texto=VT.correoPorRol(c,rol,{
          asunto:'[Llévatelo] '+(rol==='ALIADO'?'Documento por corregir':'Corrige un documento de tu solicitud')+' - '+id,
          cuerpo:(rol==='ALIADO'?'Crédito requiere sustituir un archivo de la solicitud del cliente.':'Necesitamos que sustituyas un archivo de tu solicitud.')+'\n\nDocumento: '+d.nombre+'\nArchivo: '+String(a.nombre).slice(0,180)+'\nMotivo y corrección solicitada: '+nota+'\n\n'+
           (rol==='ALIADO'?'Ingresa en Aliados para cargar el archivo corregido: https://aliadosllevatelo.com/?exp='+id:'Comunícate con tu concesionario para cargar el archivo corregido. Tu solicitud continuará cuando se valide.')});
        if(!previo.exists)avisos.push({rr,data:{exp:id,plantilla:'DOCUMENTO_POR_CORREGIR',rol,clave,para,...texto,
          estado:para.length?'PENDIENTE':'SIN_DESTINATARIO',intentos:0,error:para.length?'':'No hay correo configurado para '+rol,creado:en,creadoPor:por}});
      }
    }
    // Aviso único al completar la revisión, no al recibir ni aprobar archivos individuales.
    if(paso.estado==='aprobado'&&revision.estado==='aprobada'){
      const claveOk='DOC_OK_'+hash(JSON.stringify(VT.revisionDocumental(c).docs.flatMap(x=>x.archivos.map(a=>[x.tipo,a.clave])).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)))));
      for(const rol of ['CLIENTE','ALIADO']){
        const rr=db.collection('vta_outbox').doc(id+'_'+claveOk+'_'+rol);
        const para=[...new Set(VT.destinatarios(c,rol).filter(mail))];
        const previo=await t.get(rr);
        const texto=VT.correoPorRol(c,rol,{
          asunto:'[Llévatelo] Documentación aprobada - '+id,
          cuerpo:(rol==='ALIADO'?'Todos los documentos de la solicitud de financiamiento del cliente fueron revisados y aprobados por Crédito.':'Todos los documentos de tu solicitud de financiamiento fueron revisados y aprobados por Crédito.')+' La solicitud continúa a la evaluación crediticia con Acredita. Este aviso no significa que el financiamiento haya sido aprobado. Te informaremos cuando haya novedades.\n\n'+
            (rol==='ALIADO'?'Consulta el expediente en Aliados: https://aliadosllevatelo.com/?exp='+id:'Tu concesionario podrá informarte sobre los próximos pasos.')});
        if(!previo.exists)avisos.push({rr,data:{exp:id,plantilla:'DOCUMENTACION_APROBADA',rol,clave:claveOk,para,...texto,
          estado:para.length?'PENDIENTE':'SIN_DESTINATARIO',intentos:0,error:para.length?'':'No hay correo configurado para '+rol,creado:en,creadoPor:por}});
      }
    }
    const nr=db.collection('vta_notif').doc(id+'_'+clave+'_ALIADO');
    const notPrev=paso.estado==='rechazado'&&c.exp.orgId?await t.get(nr):null;
    t.set(e.collection('d').doc('revisionDocumental'),decision);
    t.update(e,{actualizado:en,resumen:{...c.exp.resumen,...VT.resumen(c),revisionDocumental:revision}});
    t.set(e.collection('ev').doc(clave),{en,por,rol:'CREDITO',tipo:'interno',accion:paso.estado==='aprobado'?'ARCHIVO_APROBADO':'ARCHIVO_RECHAZADO',detalle:d.nombre+' · '+String(a.nombre).slice(0,180)+(nota?' · '+nota:''),ent:'docs/'+d.tipo});
    for(const x of avisos)t.create(x.rr,x.data);
    if(notPrev&&!notPrev.exists)t.set(nr,{orgId:c.exp.orgId,exp:id,titulo:'Documento por corregir',cuerpo:(d.nombre+': '+nota).slice(0,300),icono:'sol',tono:'blue',en,leida:false});
    return {revisionDocumental:VT.revisionDocumental(c)};
  });
}
