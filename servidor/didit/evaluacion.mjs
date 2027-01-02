// Preparación de evaluación crediticia en el servidor. Sin activación, no se
// ejecuta ninguna consulta. No escribe decisiones de crédito ni envía avisos.
import {createHash} from 'node:crypto';
import {isIP} from 'node:net';
import {faltantesSolicitud} from './solicitud.mjs';

const tipos={V:'1',E:'3',P:'5'};
const mail=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const fail=estado=>({estado});
export function personaEvaluacion(p){
  if(!p||typeof p.cedula!=='string'||typeof p.email!=='string'||
     typeof p.apellidos!=='string')return null;
  const tipo=String(p.tipoDoc||'V').toUpperCase();
  if(!Object.hasOwn(tipos,tipo))return null;
  let id=p.cedula.trim().toUpperCase();
  if(tipo!=='P')id=id.replace(new RegExp('^'+tipo+'[- ]?'),'');
  else id=id.replace(/^P[- ]/,'');
  if(!(tipo==='P'?/^[A-Z0-9]{3,24}$/:/^\d{4,12}$/).test(id)||!/[1-9A-Z]/.test(id))return null;
  const email=p.email.trim().toLowerCase(),apellido=p.apellidos.trim().replace(/\s+/g,' ');
  if(!mail.test(email)||email.length>254||!apellido||apellido.length>150||/[\x00-\x1f\x7f]/.test(apellido))return null;
  return {tipo,id,email,apellido};
}

// Compuerta sobre evidencia real del servidor, no sobre el resumen del cliente.
export function elegibilidadEvaluacion(c,ruta,priv){
  const VT=globalThis.VT;
  if(!c||!VT||ruta?.segmento!=='aprobado'||!/^LV-\d{4}-\d{6}$/.test(c.id||'')||
     c.exp.didit?.estado!=='VERIFICADA'||!priv?.sid||priv.avisos!==false||
     !priv.vendor?.startsWith('aliados:'+c.id+':')||
     !VT.enviado(c)||VT.dec(c,'envio')?.revision!==c.exp.didit.revision||
     faltantesSolicitud(c).length||VT.dec(c,'credito'))return null;
  const r=VT.revisionDocumental(c);
  if(r.estado!=='aprobada'||!r.total||r.aprobados!==r.total)return null;
  if(c.exp.tipo!=='natural')return {estado:'revision_datos'};
  const persona=personaEvaluacion(c.exp.comprador);
  if(!persona)return {estado:'revision_datos'};
  // Una revisión o una versión nueva invalida futuras respuestas pendientes.
  const huella=createHash('sha256').update(JSON.stringify([c.id,c.exp.didit.revision,priv.sid,persona,
    r.docs.flatMap(d=>d.archivos.map(a=>JSON.stringify([d.tipo,a.version,a.clave]))).sort()])).digest('hex');
  return {estado:'pendiente_conexion',persona,huella};
}
export function vistaEvaluacion(c,ruta,priv,{simulacion=false}={}){
  const v=elegibilidadEvaluacion(c,ruta,priv);
  if(!v)return null;
  // No devolver documento, correo, huella, credenciales ni datos de otra persona.
  return {estado:v.estado,simulacion:v.estado==='pendiente_conexion'&&simulacion===true};
}

// Parámetros del contrato SOAP; no adivinar URL, namespace, certificados ni
// estructura XML de respuesta. Se conectarán contra el WSDL confirmado.
export function prepararHistorial(persona,config){
  if(config?.habilitada!==true||typeof config.idsus!=='string'||!config.idsus.trim()||
    typeof config.clasus!=='string'||!config.clasus.trim()||!persona||!Object.hasOwn(tipos,persona.tipo))return null;
  return {idsus:config.idsus,clasus:config.clasus,tipoid:tipos[persona.tipo],id:persona.id,papellido:persona.apellido};
}
export function clasificarHistorial(codigo){
  const k=String(codigo??'').trim().padStart(2,'0');
  if(k==='13')return 'historial_disponible';
  if(k==='14')return 'sin_historial';
  if(k==='24')return 'psicometrico_existente';
  if(k==='29')return 'servicio_no_contratado';
  if(k==='19')return 'consulta_no_autorizada';
  if(['01','02','03','11','12','17','18'].includes(k))return 'error_configuracion';
  if(['04','05','06','07','08','09','10'].includes(k))return 'revision_datos';
  if(k==='20')return 'historial_limitado';
  if(k==='23')return 'error_temporal';
  return 'respuesta_no_confirmada';
}
const dimensiones=['bill_management','emergency_savings','debt_inevitability','digital_activity','digital_identity',
  'affordability','business_activity','identity_verification','fraud_risk','consumption_&_lifestyle'];
const num=x=>(typeof x==='number'||typeof x==='string'&&/^-?\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(x.trim()))&&Number.isFinite(Number(x))?Number(x):null;
function mismoDocumento(a,p){
  if(typeof a!=='string'||!p)return false;
  const doc=a.trim().toUpperCase(), esperado=p.tipo+p.id;
  return doc===esperado; // Ante discrepancias se exige revisión, no se atribuye un score.
}
export function interpretarPsicometrico(data,persona){
  if(!data||typeof data!=='object'||Array.isArray(data))return fail('respuesta_no_confirmada');
  if(data.message==='Not enough data'&&!data.Success)return fail('test_pendiente');
  if(data.message==='Cliente no identificado'&&!data.Success)return fail('error_configuracion');
  if(data.message||!Array.isArray(data.Success)||data.Success.length!==1)return fail('respuesta_no_confirmada');
  const d=data.Success[0];
  if(!mismoDocumento(d?.Cedula,persona))return fail('revision_datos');
  const score=num(d.score);
  if(score===null||!Number.isSafeInteger(score)||score<0||
     typeof d.version!=='string'||!/^\d+(?:\.\d+){1,3}$/.test(d.version))return fail('respuesta_no_confirmada');
  const metricas={};
  for(const k of dimensiones)if(Object.hasOwn(d,k)){
    const v=num(d[k]);if(v===null)return fail('respuesta_no_confirmada');metricas[k]=v;
  }
  const rapido=d.isTooFast==='1'||d.isTooFast===1?true:d.isTooFast==='0'||d.isTooFast===0?false:null;
  return {estado:'resultado_disponible',origen:'psicometrico',score,version:d.version,metricas,respuestasRapidas:rapido};
}
// El destino y las credenciales se cargan exclusivamente desde configuración
// privada de servidor. El cliente no puede proporcionar URL ni IP ni activación.
export async function consultarPsicometrico(persona,config,{fetchImpl=fetch}={}){
  if(config?.habilitada!==true)return fail('pendiente_conexion');
  let destino;
  try{destino=new URL(config.urlPsicometrico)}catch{return fail('error_configuracion')}
  if(destino.protocol!=='https:'||destino.hostname!=='www.acredita.com.ve'||destino.port!=='8860'||
     destino.username||destino.password||destino.search||destino.hash||
     destino.pathname!=='/psicometrico/psico_p_scoreX.php'||
     typeof config.clieId!=='string'||!config.clieId.trim()||isIP(config.ip)!==4||!persona)
    return fail('error_configuracion');
  try{
    const r=await fetchImpl(destino.href,{method:'POST',redirect:'error',signal:AbortSignal.timeout(12000),
      headers:{'content-type':'application/json','accept':'application/json'},
      body:JSON.stringify({DocID:persona.id,TypeID:persona.tipo,Email:persona.email,ClieID:config.clieId,IP:config.ip})});
    if(!r.ok)return fail([401,403].includes(r.status)?'error_configuracion':'error_temporal');
    if(!/^application\/(?:[\w.+-]+\+)?json\b/i.test(r.headers.get('content-type')||''))return fail('respuesta_no_confirmada');
    return interpretarPsicometrico(await r.json(),persona);
  }catch{return fail('error_temporal')}
}

// Transiciones de la futura automatización. Un resultado del proveedor nunca
// cambia la decisión de financiamiento. Ningún error equivale a falta de historia.
export function siguienteEvaluacion(historial){
  if(historial==='historial_disponible')return 'resultado_historial';
  if(historial==='sin_historial')return 'enlace_pendiente';
  if(historial==='psicometrico_existente')return 'consulta_psicometrica';
  return historial;
}
