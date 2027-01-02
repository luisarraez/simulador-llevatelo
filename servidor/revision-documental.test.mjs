import test from 'node:test';
import assert from 'node:assert/strict';
import '../ventas/vt-core.js';
import {validarArchivo,revisarDocumento,tareaDocumental} from './didit/documentos.mjs';
const VT=globalThis.VT,id='LV-2027-999998',exp='vta_exp/'+id;
const archivo=(tipo,n)=>({path:'ventas/'+id+'/'+tipo+'/v1-'+n+'-prueba.pdf',nombre:'Prueba '+n+'.pdf',sha256:'fixture-'+n,bytes:100,tipo:'application/pdf'});
function muestra(){
  const e={id,tipo:'natural',orgId:'org-prueba',org:{email:'aliado@example.test'},comprador:{nombres:'Persona',apellidos:'Ficticia',cedula:'00000000',email:'cliente@example.test',telefono:'0000000',nacimiento:'1990-01-01',ciudad:'Prueba',ingreso:2000,egreso:500,tipoIngreso:'empleado',rif:'PRUEBA',mismaDir:true,estadoCivil:'soltero',civilCoincide:true,dependientes:false,ref:{nombre:'Prueba',telefono:'0000000',relacion:'Ficticia',tiempo:'1 año'}},financiamiento:{cuota:200,precio:10000,plazo:48},didit:{proveedor:'Didit',estado:'VERIFICADA',revision:'r1'}};
  const d={kyc:{estado:'COMPLETADO',revision:'r1'},envio:{estado:'ENVIADA',revision:'r1',auto:true}},docs={};
  for(const x of VT.reqs({exp:e},d=>d.credito))docs[x.tipo]={versiones:[{v:1,archivos:[archivo(x.tipo,1)]}],estado:'CARGADO'};
  docs.EDO_CTA.versiones[0].archivos.push(archivo('EDO_CTA',2));
  docs.ISLR={estado:'CARGADO',versiones:[{v:1,archivos:[archivo('ISLR',1)]}]};
  return {id,exp:e,d,docs,firmas:{},config:VT.CONFIG_DEF,pagos:[],tablas:[],cotiz:{}};
}
test('Comparación de versiones tolera claves reordenadas, pero no cambios concurrentes',()=>{
  const a=[{v:1,archivos:[{path:'a',nombre:'b',bytes:100}],por:'u'}];
  const b=[{por:'u',archivos:[{bytes:100,nombre:'b',path:'a'}],v:1}];
  assert.equal(VT.mismasVersionesDocumentales(a,b),true);
  assert.equal(VT.mismasVersionesDocumentales(a,[{...b[0],v:2}]),false);
  assert.equal(VT.mismasVersionesDocumentales(a,[{...b[0],archivos:[{...b[0].archivos[0],bytes:101}]}]),false);
  assert.equal(VT.mismasVersionesDocumentales(a,[...b,...b]),false);
});
const paso=(c,t,i,estado='aprobado',nota='')=>({...VT.archivosRevision(c,t)[i],tipo:t,estado,nota});
test('Inicia solo después de completar y enviar; Acredita queda bloqueado y se revisan todos los documentos cargados',()=>{
  const c=muestra();assert.equal(VT.revisionDocumental(c).estado,'pendiente');
  assert.ok(VT.revisionDocumental(c).docs.find(d=>d.tipo==='ISLR'));
  assert.equal(VT.evaluar(c).B07A.estado,'BLOQUEADA');
  delete c.d.envio;assert.equal(VT.revisionDocumental(c).estado,'no_iniciada');
  assert.equal(VT.evaluar(c).B07D.estado,'NO_APLICA');
});
test('No acepta rechazo sin motivo o revisión de versión ajena',()=>{
  const c=muestra();
  assert.throws(()=>validarArchivo(c,paso(c,'EDO_CTA',1,'rechazado')),/motivo/);
  assert.throws(()=>validarArchivo(c,{...paso(c,'EDO_CTA',1),version:99}),/cambió/);
  assert.throws(()=>validarArchivo(c,{...paso(c,'EDO_CTA',1),clave:'otra'}),/cambió/);
});
test('Las aprobaciones pertenecen a un archivo específico; no se puede quitar un rechazo ni duplicar un aprobado para avanzar',()=>{
  const c=muestra();
  const docs={},cantidades={};
  for(const d of VT.revisionDocumental(c).docs){
    docs[d.tipo]=d.archivos.map(a=>({clave:a.clave,estado:'aprobado'}));cantidades[d.tipo]=d.archivos.length;
  }
  c.d.revisionDocumental={docs,cantidades};
  assert.equal(VT.revisionDocumental(c).estado,'aprobada');
  assert.equal(VT.evaluar(c).B07A.estado,'PENDIENTE');assert.equal(VT.evaluar(c).B08.estado,'BLOQUEADA');
  docs.EDO_CTA[1].estado='rechazado';docs.EDO_CTA[1].nota='Falta el mes completo';
  assert.equal(VT.revisionDocumental(c).estado,'correccion');
  const orig=c.docs.EDO_CTA.versiones[0].archivos[0];
  c.docs.EDO_CTA.versiones.push({v:2,archivos:[orig]});
  assert.notEqual(VT.revisionDocumental(c).estado,'aprobada');
  c.docs.EDO_CTA.versiones.push({v:3,archivos:[orig,orig]});
  assert.notEqual(VT.revisionDocumental(c).estado,'aprobada');
  c.docs.EDO_CTA.versiones.push({v:4,archivos:[orig,archivo('EDO_CTA',3)]});
  const r=VT.revisionDocumental(c);
  assert.equal(r.estado,'pendiente');
  assert.deepEqual(VT.archivosRevision(c,'EDO_CTA').map(a=>a.estado),['aprobado','pendiente']);
});
test('Revisión con permisos verificados, nota, doble aviso y auditoría; repetición no duplica avisos',async()=>{
  const c=muestra(),data={[exp]:c.exp,'vta_config/general':c.config,['didit_privado/'+id]:{sid:'test',avisos:false}};
  for(const [k,v] of Object.entries(c.docs))data[exp+'/docs/'+k]=v;
  for(const [k,v] of Object.entries(c.d))data[exp+'/d/'+k]=v;
  const snap=k=>({id:k.split('/').at(-1),data:()=>data[k],exists:k in data});
  const ref=k=>({path:k,collection:n=>col(k+'/'+n),get:async()=>snap(k)});
  const col=k=>({doc:n=>ref(k+'/'+n),get:async()=>({docs:Object.keys(data).filter(x=>x.startsWith(k+'/')&&x.split('/').length===k.split('/').length+1).map(snap)})});
  const db={collection:col,runTransaction:async fn=>{let w=false;const writes={};const t={get:r=>{assert.equal(w,false);return r.get()},set:(r,d)=>{w=true;writes[r.path]=d;},create:(r,d)=>{w=true;assert.ok(!data[r.path]);writes[r.path]=d},update:(r,d)=>{w=true;writes[r.path]={...data[r.path],...d}}};const res=await fn(t);Object.assign(data,writes);return res}};
  const u={email:'credito@example.test'},p=paso(c,'EDO_CTA',1,'rechazado','Adjunta el mes completo');
  await assert.rejects(revisarDocumento(db,u,async()=>({credito:false}),id,p),/acceso a Crédito/);
  const f=()=>revisarDocumento(db,u,async()=>({credito:true}),id,p);
  const r=await f();
  assert.equal(r.revisionDocumental.estado,'correccion');
  const avisos=Object.entries(data).filter(([k])=>k.startsWith('vta_outbox/')).map(([,v])=>v);
  assert.equal(avisos.length,2);assert.deepEqual(avisos.map(a=>a.para[0]).sort(),['aliado@example.test','cliente@example.test']);
  assert.ok(avisos.every(a=>a.cuerpo.includes(p.nota)));
  assert.match(avisos.find(a=>a.rol==='ALIADO').asunto,/Persona Ficticia/);
  assert.match(avisos.find(a=>a.rol==='ALIADO').cuerpo,/^Cliente: Persona Ficticia/);
  assert.doesNotMatch(avisos.find(a=>a.rol==='CLIENTE').cuerpo,/^Cliente:/);
  assert.ok(Object.keys(data).some(k=>k.startsWith(exp+'/ev/DOC_')));
  await assert.rejects(f(),/ya fue revisado/);
  assert.equal(Object.keys(data).filter(k=>k.startsWith('vta_outbox/')).length,2);
  assert.equal(tareaDocumental({id,revisionDocumental:r.revisionDocumental}).responsable,'Crédito');
  // Sustituir un rechazado por una nueva versión reactiva solamente Crédito.
  const reemplazado=archivo('EDO_CTA',3);
  data[exp+'/docs/EDO_CTA'].versiones.push({v:2,archivos:[c.docs.EDO_CTA.versiones[0].archivos[0],reemplazado]});
  const recargar=()=>({...c,d:{...c.d,revisionDocumental:data[exp+'/d/revisionDocumental']}});
  assert.equal(VT.revisionDocumental(recargar()).estado,'pendiente');
  assert.equal(Object.keys(data).filter(k=>k.startsWith('vta_outbox/')).length,2);
  const pendientes=VT.revisionDocumental(recargar()).docs.flatMap(d=>d.archivos.filter(a=>a.estado==='pendiente').map(a=>[d.tipo,a.i]));
  for(const [i,[tipo,idx]] of pendientes.entries()){
    const resultado=await revisarDocumento(db,u,async()=>({credito:true}),id,paso(recargar(),tipo,idx));
    const todos=i===pendientes.length-1;
    assert.equal(resultado.revisionDocumental.estado,todos?'aprobada':'pendiente');
    assert.equal(Object.keys(data).filter(k=>k.startsWith('vta_outbox/')).length,todos?4:2);
  }
  const aprobados=Object.entries(data).filter(([k,v])=>k.startsWith('vta_outbox/')&&v.plantilla==='DOCUMENTACION_APROBADA').map(([,v])=>v);
  assert.equal(aprobados.length,2);
  assert.deepEqual(aprobados.map(a=>a.para[0]).sort(),['aliado@example.test','cliente@example.test']);
  assert.ok(aprobados.every(a=>a.cuerpo.includes('no significa que el financiamiento haya sido aprobado')));
  for(const a of aprobados){
    assert.match(a.cuerpo,/evaluación crediticia/);
    assert.doesNotMatch(a.asunto+' '+a.cuerpo,/acredita/i);
  }
  assert.match(aprobados.find(a=>a.rol==='ALIADO').asunto,/Persona Ficticia/);
  assert.match(aprobados.find(a=>a.rol==='ALIADO').cuerpo,/^Cliente: Persona Ficticia/);
  assert.doesNotMatch(aprobados.find(a=>a.rol==='CLIENTE').asunto,/Persona Ficticia/);

});
