import {createHash} from 'node:crypto';
import {WORKFLOW} from './aliados.mjs';
import {referencia} from './aml.mjs';
import {aptaRevision} from './solicitud.mjs';

// Una revisión es interna y se refiere exclusivamente a una consulta y un expediente.
const fail=(http,message)=>{throw Object.assign(new Error(message),{http})};
const cambiado=()=>fail(409,'El caso cambió. Actualiza la bandeja y vuelve a revisarlo.');
const hash=data=>createHash('sha256').update(JSON.stringify(data)).digest('hex');
const web=id=>/^WEB-\d{1,16}$/.test(id);
const lv=id=>/^LV-\d{4}-\d{6}$/.test(id);
const doc=(db,c,id)=>db.collection(c).doc(id);
const revisiones='didit_revisiones_aml';
const valor=x=>typeof x==='string'?x.trim().slice(0,200):'';
const valores=x=>[].concat(x||[]).map(valor).filter(Boolean).slice(0,30);
const num=x=>Number.isFinite(x)?x:null;
const nombre=p=>valor(p?.razonSocial)||[valor(p?.nombres),valor(p?.apellidos)].filter(Boolean).join(' ');
const resumen=(r,clave)=>r?.clave===clave?{estado:r.estado,nota:r.nota,por:r.por,en:r.en}:null;

function caso(id,d,e,p){
  if(!d)return null;
  const directo=web(id);
  if(directo){
    const v=/^client_(\d{1,16})(?:_\d{10,16})?$/.exec(d.vendor||'');
    if(!v||'WEB-'+v[1]!==id||!d.origenConfirmado||d.segmento==='pendiente'||!d.sid)return null;
  }else if(!lv(id)||!p?.sid||!p.vendor?.startsWith('aliados:'+id+':')||
    !d.revision||d.revision!==e?.didit?.revision)return null;
  const aml=directo?d.aml:{total:d.coincidencias,abiertas:d.abiertas??null,en:d.en};
  if(!Number.isSafeInteger(aml?.total)||aml.total<=0)return null;
  const {sid,vendor}=directo?d:p;
  const clave=hash([id,sid,vendor,d.revision,aml.en,aml.total,aml.riesgo,aml.estado,!!aml.complementario]);
  const fila={id,numero:d.numero??null,nombre:directo?valor(d.nombre):nombre(e.comprador),aml};
  return {sid,vendor,clave,fila};
}

export async function listarCasos(db){
  const [directos,aliados]=await Promise.all([
    db.collection('didit_centro').where('aml.total','>',0).get(),
    db.collection('vta_didit').where('coincidencias','>',0).get()
  ]);
  const casos=directos.docs.filter(x=>web(x.id)).map(x=>caso(x.id,x.data()));
  const ids=aliados.docs.filter(x=>lv(x.id));
  if(ids.length){
    const snaps=await db.getAll(...ids.flatMap(x=>[doc(db,'vta_exp',x.id),doc(db,'didit_privado',x.id)]));
    ids.forEach((x,i)=>casos.push(caso(x.id,x.data(),snaps[i*2].data(),snaps[i*2+1].data())));
  }
  const validos=(await Promise.all(casos.filter(Boolean).map(async c=>await aptaRevision(db,c.fila.id)?c:null))).filter(Boolean);
  if(!validos.length)return [];
  const prev=await db.getAll(...validos.map(x=>doc(db,revisiones,x.fila.id)));
  return validos.map(({fila,clave},i)=>({...fila,revision:resumen(prev[i].data(),clave)}))
    .sort((a,b)=>Number(a.aml.abiertas===0)-Number(b.aml.abiertas===0)||
      String(b.aml.en).localeCompare(String(a.aml.en)));
}

async function leerCaso(db,id,get){
  const directo=web(id);
  const d=await get(doc(db,directo?'didit_centro':'vta_didit',id));
  const c=directo?caso(id,d):caso(id,d,await get(doc(db,'vta_exp',id)),await get(doc(db,'didit_privado',id)));
  if(!c)cambiado();
  if(!directo&&(await get(doc(db,'didit_indice',c.sid)))?.exp!==id)cambiado();
  if(c.fila.aml.complementario){
    const a=await get(doc(db,'didit_centro',id).collection('aml').doc(c.sid));
    if(!a?.requestId||a.sid!==c.sid||a.origen!==referencia(c.sid)||a.fecha!==c.fila.aml.en||a.aml?.total_hits!==c.fila.aml.total)cambiado();
    c.request=a.requestId;
  }
  return c;
}

export function comparar(a){
  const p=a.screened_data||{};
  return {persona:{nombre:valor(p.full_name),fecha:valor(p.date_of_birth),pais:valor(p.nationality)},
    registros:(a.hits||[]).map(h=>{
      const r=h.properties||{};
      return {nombre:valor(h.caption)||valores(r.name).join(', '),fechas:valores(r.birthDate),
        paises:[...new Set([...valores(r.nationality),...valores(r.citizenship),...valores(r.country)])],
        cargos:valores(r.position),fuentes:valores(h.datasets),similitud:num(h.match_score),riesgo:num(h.risk_score),
        estado:valor(h.review_status)};
    })};
}

export async function atenderAml(db,u,perfil,pedir,{accion,id,paso}){
  if(!(await perfil()).cumplimiento)fail(403,'Se requiere acceso a Cumplimiento.');
  if(accion==='coincidencias'){
    const lista=await listarCasos(db);
    if(!(await perfil()).cumplimiento)fail(403,'Se requiere acceso a Cumplimiento.');
    return {lista};
  }
  if(typeof id!=='string'||(!web(id)&&!lv(id)))fail(400,'Expediente inválido.');
  const ref=doc(db,revisiones,id);
  const get=async r=>(await r.get()).data();
  if(!await aptaRevision(db,id))fail(403,'La solicitud todavía no está completa.');
  const c=await leerCaso(db,id,get);
  const d=await pedir(c.request||c.sid);
  if(c.request?d.vendor_data!==referencia(c.sid):d.vendor_data!==c.vendor||d.workflow_id!==WORKFLOW)cambiado();
  const a=d.aml_screenings?.[0]||d.aml;
  if(!a||Math.max(a.total_hits||0,a.hits?.length||0)!==c.fila.aml.total)cambiado();
  const vista=comparar(a);
  const evidencia=hash([c.clave,c.request,a.status,a.score,vista]);
  const guardando=accion==='revisarAml';
  if(guardando&&(!['descartada','escalar','pendiente'].includes(paso?.estado)||
    typeof paso.nota!=='string'||paso.nota.trim().length<5||paso.nota.length>1000))
    fail(400,'Selecciona una conclusión y escribe el motivo (5 a 1000 caracteres).');
  const acceso=db.collection('didit_accesos').doc();
  return db.runTransaction(async t=>{
    const leer=async r=>(await t.get(r)).data();
    if(!await aptaRevision(db,id,{get:leer,getRows:r=>t.get(r)}))cambiado();
    const actual=await leerCaso(db,id,leer);
    if(actual.clave!==c.clave||actual.request!==c.request)cambiado();
    const rol=await perfil(leer);
    if(!rol.cumplimiento)fail(403,'Se requiere acceso a Cumplimiento.');
    const prev=await leer(ref),en=new Date().toISOString();
    const version=hash([evidencia,prev?.evento]);
    t.create(acceso,{uid:u.uid,id,accion,en});
    if(!guardando)return {...vista,version,riesgo:num(a.score),estado:valor(a.status),revision:resumen(prev,c.clave)};
    if(version!==paso.version||!vista.registros.length)cambiado();
    const nuevo={clave:c.clave,evento:acceso.id,evidencia,estado:paso.estado,nota:paso.nota.trim(),
      en,uid:u.uid,por:u.email.toLowerCase()};
    t.create(ref.collection('historial').doc(acceso.id),nuevo);
    t.set(ref,nuevo);
    return {revision:resumen(nuevo,c.clave)};
  });
}
