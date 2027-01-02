// La integridad de la solicitud y la decisión de identidad son independientes.
// Ni un resultado Didit ni un resumen editable por el navegador prueban los recaudos.
const sinFinal=['PREPARANDO','SIN_INICIAR','EN_CURSO','VENCIDA','REINTENTAR'];
const sinFinalWeb=['Not Started','In Progress','Expired','Abandoned','Resubmitted'];
const resultado=(segmento,...motivos)=>({segmento,motivos});
export function faltantesSolicitud(c){
  const VT=globalThis.VT,k=VT.dec(c,'credito')||{};
  const faltan=VT.faltaRegistro(c).filter(x=>x.r!=='CLIENTE').map(x=>x.t);
  for(const x of VT.secciones(c))if(!x.ok)faltan.push('Solicitud: '+x.t);
  if(c.config?.envioCredito?.requiereDeclaraciones&&VT.DECL.some(x=>!c.firmas?.[x.id]))faltan.push('Firmar declaraciones');
  if(k.estado==='OBSERVADO'&&(k.obs||[]).some(o=>o.doc?VT.docEstado(c,o.doc)==='OBSERVADO':!o.resuelta))
    faltan.push('Completar la documentación solicitada');
  return [...new Set(faltan)];
}
export function clasificar(c,priv){
  const VT=globalThis.VT,b=c.exp.didit||{},k=VT.dec(c,'credito')||{};
  if(VT.dec(c,'cancel')||VT.dec(c,'cobranza'))return null;
  const faltan=faltantesSolicitud(c);
  if(!b.estado||sinFinal.includes(b.estado))faltan.push('Completar la verificación de identidad');
  // La compuerta precede incluso a un rechazo o a un dictamen histórico.
  if(faltan.length)return resultado('pendiente',...new Set(faltan));
  if(b.estado==='RECHAZADA')return resultado('rechazado','Identidad rechazada por Didit');
  if(k.estado==='RECHAZADO')return resultado('rechazado','Solicitud rechazada por Crédito');
  if(!priv?.sid||!b.revision||b.proveedor!=='Didit')return resultado('adicional','Revisar vínculo de identidad');
  if(b.estado==='VERIFICADA'&&priv.avisos===false&&VT.dec(c,'kyc')?.estado!=='FALLIDO')return resultado('aprobado','Identidad verificada sin advertencias');
  return resultado('adicional',priv.avisos?'Revisar advertencias de Didit':({
    REVISAR_DOCUMENTO:'Revisar datos del documento',INCOMPLETA:'Faltan resultados de controles',
    REVISION_MANUAL:'Revisión manual',EN_REVISION:'Didit está revisando el caso'
  })[b.estado]||'Revisar la verificación');
}
// Exclusivamente una constancia del servidor de la plataforma cliente, vinculada
// al ID externo estable. No se consulta Dashmin ni se infiere por nombre/score.
export const COLECCION_WEB='didit_solicitudes_web';
export function solicitudWeb(w,constancia){
  const m=/^client_(\d{1,16})(?:_\d{10,16})?$/.exec(w?.vendor||'');
  if(!w?.origenConfirmado||!w.sid||!m||w.id&&w.id!=='WEB-'+m[1])return null;
  const id='WEB-'+m[1];
  if(constancia?.id!==id||constancia.origen!=='https://cliente.llevatelo.com.ve'||
     constancia.completa!==true||typeof constancia.revision!=='string'||!constancia.revision||
     !Number.isFinite(Date.parse(constancia.confirmadoEn||'')))
    return resultado('pendiente','La plataforma de clientes aún no ha confirmado la solicitud completa');
  if(w.segmento==='pendiente'||sinFinalWeb.includes(w.estado))return resultado('pendiente',...(w.motivos||['Completar la verificación de identidad']));
  if(!['aprobado','adicional','rechazado'].includes(w.segmento))return resultado('adicional','Revisar resultado de identidad');
  return {segmento:w.segmento,motivos:w.motivos||[]};
}
export const aptaRuta=r=>!!r&&r.segmento!=='pendiente';
// Se puede ejecutar dentro de la misma transacción que registra una revisión.
export async function contextoAliado(db,id,{get=async r=>(await r.get()).data(),getRows=async r=>r.get(),exp,config}={}){
  const ref=db.collection('vta_exp').doc(id);
  exp=exp??await get(ref);
  if(!exp||exp.id!==id)return null;
  const c={id,exp,config:config??await get(db.collection('vta_config').doc('general'))??{}};
  const priv=exp.didit?await get(db.collection('didit_privado').doc(id)):null;
  await Promise.all(['docs','d','firmas'].map(async k=>{
    const rows=await getRows(ref.collection(k));
    c[k]=Object.fromEntries(rows.docs.map(r=>[r.id,r.data()]));
  }));
  return {c,priv,ruta:clasificar(c,priv)};
}
export async function aptaRevision(db,id,{get=async r=>(await r.get()).data(),getRows=async r=>r.get()}={}){
  if(/^WEB-\d{1,16}$/.test(id)){
    const [w,confirmacion]=await Promise.all([get(db.collection('didit_centro').doc(id)),get(db.collection(COLECCION_WEB).doc(id))]);
    return aptaRuta(solicitudWeb(w,confirmacion));
  }
  return aptaRuta((await contextoAliado(db,id,{get,getRows}))?.ruta);
}
