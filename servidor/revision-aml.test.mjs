import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gestion} from './didit/informes.mjs';
import {WORKFLOW} from './didit/aliados.mjs';
const id='WEB-1', lv='LV-2026-123456', equipo='equipo',email='demo@llevatelo.com.ve';
const sid='00000000-0000-4000-8000-000000000001',request=sid.replace(/1$/,'2');
const u={uid:'demo',email_verified:true,email};
const user='cyc_perfiles/'+email;
function ejemplo(){
  const data={
    [user]:{email,activo:true,modulos:['cumplimiento']},
    ['cyc_dispositivos/'+email+'__'+equipo]:{email,estado:'aprobado'},
    ['didit_centro/'+id]:{sid,vendor:'client_1',origenConfirmado:true,segmento:'adicional',aml:{total:1,en:'fecha',riesgo:0,complementario:true}},
    ['didit_centro/'+id+'/aml/'+sid]:{sid,origen:'aml-centro:'+sid,requestId:request,fecha:'fecha',aml:{total_hits:1}},
    ['vta_didit/'+lv]:{revision:'v1',coincidencias:2},
    ['vta_exp/'+lv]:{didit:{revision:'v1'},comprador:{nombres:'Demo'}},
    ['didit_privado/'+lv]:{sid,vendor:'aliados:'+lv+':demo'},
    ['didit_indice/'+sid]:{exp:lv},
    'didit_centro/WEB-2':{sid,vendor:'client_2',origenConfirmado:true,aml:{total:0}},
    'didit_centro/WEB-3':{sid,vendor:'client_3',origenConfirmado:false,aml:{total:1}},
    'didit_centro/WEB-4':{sid,vendor:'client_4',origenConfirmado:true,aml:null}
  };
  let seq=0;
  const ref=path=>({path,id:path.split('/').at(-1),get:async()=>({data:()=>data[path],id:path.split('/').at(-1)}),
    collection:k=>col(path+'/'+k)});
  const col=k=>({doc:(id='r'+(++seq))=>ref(k+'/'+id),where:(field,op,n)=>({get:async()=>({docs:Object.keys(data)
    .filter(p=>p.split('/').length===2&&p.startsWith(k+'/')&&field.split('.').reduce((x,f)=>x?.[f],data[p])>n)
    .map(p=>({id:p.split('/')[1],data:()=>data[p]}))})})});
  const db={collection:col,getAll:(...rs)=>Promise.all(rs.map(r=>r.get())),
    runTransaction:async fn=>{const writes={};const ret=await fn({get:r=>r.get(),create:(r,v)=>{assert.ok(!data[r.path]);writes[r.path]=v},set:(r,v)=>writes[r.path]=v});Object.assign(data,writes);return ret}};
  const consulta={session_id:request,vendor_data:'aml-centro:'+sid,environment:'live',
    aml_screenings:[{status:'Approved',score:0,total_hits:1,screened_data:{full_name:'Demo',document_number:'privado'},
      hits:[{caption:'Otra persona',match_score:42,properties:{birthDate:['1990']},review_status:'False Positive'}]}]};
  const fetch=async(url,opt)=>{assert.ok(url.endsWith('/'+consulta.session_id+'/decision/'));assert.ok(!opt.method||opt.method==='GET');return {ok:true,json:async()=>consulta}};
  const call=(accion,params={})=>gestion(db,'demo',u,{equipo,id,accion,...params},fetch);
  return {call,data,consulta};
}
test('Cumplimiento ve los dos canales, incluso con riesgo cero, sin los casos ajenos, nulos o limpios',async()=>{
  const {call,data,consulta}=ejemplo();
  const {lista}=await call('coincidencias');
  assert.deepEqual(lista.map(x=>x.id).sort(),[lv,id]);
  assert.ok(!JSON.stringify(lista).includes(sid));
  const vista=await call('cotejarAml');
  assert.equal(vista.registros[0].similitud,42);
  assert.ok(!JSON.stringify(vista).includes('privado'));
  Object.assign(consulta,{vendor_data:data['didit_privado/'+lv].vendor,workflow_id:WORKFLOW,session_id:sid});
  consulta.aml_screenings[0].total_hits=2;
  assert.equal((await call('cotejarAml',{id:lv})).persona.nombre,'Demo');
});
test('La revisión se registra en el Centro con historial sin cambiar identidad ni crédito',async()=>{
  const {call,data}=ejemplo(),orig=JSON.stringify(data['didit_centro/'+id]);
  const {version}=await call('cotejarAml');
  const paso={version,estado:'descartada',nota:'Datos diferentes'};
  await call('revisarAml',{paso});
  const row=(await call('coincidencias')).lista.find(x=>x.id===id);
  assert.equal(row.revision.por,email);
  assert.equal(row.revision.estado,'descartada');
  await assert.rejects(call('revisarAml',{paso}),{http:409});
  paso.version=(await call('cotejarAml')).version;
  await call('revisarAml',{paso:{...paso,estado:'pendiente'}});
  assert.equal(Object.keys(data).filter(x=>x.includes('/historial/')).length,2);
  assert.equal(JSON.stringify(data['didit_centro/'+id]),orig);
  data['didit_centro/'+id].sid=request;
  assert.equal((await call('coincidencias')).lista.find(x=>x.id===id).revision,null);
});
test('Rechaza dispositivos pendientes, perfiles de otras áreas y accesos revocados',async()=>{
  const {call,data}=ejemplo();
  await assert.rejects(call('coincidencias',{equipo:'otro'}),{http:403});
  for(const mod of ['credito','comercial','admin']){
    data[user].modulos=[mod];
    for(const accion of ['coincidencias','cotejarAml','revisarAml'])await assert.rejects(call(accion),{http:403});
  }
  data[user].modulos=['cumplimiento'];data[user].activo=false;
  await assert.rejects(call('coincidencias'),{http:403});
});
test('Rechaza evidencia modificada, notas vacías y sesiones ajenas',async()=>{
  const {call,consulta}=ejemplo();
  const {version}=await call('cotejarAml');
  const paso={version,estado:'escalar',nota:''};
  await assert.rejects(call('revisarAml',{paso}),{http:400});
  paso.nota='Requiere revisión';
  consulta.aml_screenings[0].score=19;
  await assert.rejects(call('revisarAml',{paso}),{http:409});
  consulta.vendor_data='aml-centro:'+request;
  await assert.rejects(call('cotejarAml'),{http:409});
});

import {conteoAml} from './didit/aml.mjs';
test('Cuenta alertas sin descartar sin confundir ausencia de información con falso positivo',()=>{
  const fp={review_status:'False Positive'}, pendiente={review_status:'Unreviewed'};
  assert.equal(conteoAml({total_hits:2,hits:[fp,pendiente]}),1);
  assert.equal(conteoAml({hits:[fp]}),0);
  assert.equal(conteoAml({total_hits:1,hits:[{}]}),null);
  assert.equal(conteoAml({total_hits:2,hits:[fp]}),null);
  assert.equal(conteoAml({total_hits:2,abiertas:1,hits:[{},{}]}),1);
});
