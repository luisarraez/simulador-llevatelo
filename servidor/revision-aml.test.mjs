import {test} from 'node:test';
import assert from 'node:assert/strict';
import '../ventas/vt-core.js';
import {gestion} from './didit/informes.mjs';
import {WORKFLOW} from './didit/aliados.mjs';
const id='WEB-1', lv='LV-2026-123456', equipo='equipo',email='demo@llevatelo.com.ve';
const sid='00000000-0000-4000-8000-000000000001',request=sid.replace(/1$/,'2');
const u={uid:'demo',email_verified:true,email};
const user='cyc_perfiles/'+email;
const constancia=id=>({id,origen:'https://cliente.llevatelo.com.ve',completa:true,revision:'v1',confirmadoEn:'2027-01-01T01:00:00Z'});
function ejemplo(){
  const data={
    [user]:{email,activo:true,modulos:['cumplimiento']},
    ['cyc_dispositivos/'+email+'__'+equipo]:{email,estado:'aprobado'},
    ['didit_solicitudes_web/'+id]:constancia(id),
    ['didit_centro/'+id]:{sid,vendor:'client_1',origenConfirmado:true,segmento:'adicional',incidencias:{AML:['Posibles coincidencias']},aml:{total:1,en:'fecha',riesgo:0,complementario:true}},
    ['didit_centro/'+id+'/aml/'+sid]:{sid,origen:'aml-centro:'+sid,requestId:request,fecha:'fecha',aml:{total_hits:1}},
    ['vta_didit/'+lv]:{revision:'v1',coincidencias:2,incidencias:{AML:['Posibles coincidencias']}},
    ['vta_exp/'+lv]:{id:lv,tipo:'juridica',didit:{revision:'v1',proveedor:'Didit',estado:'REVISION_MANUAL'},comprador:{razonSocial:'Demo',rif:'demo',email:'test@example.org',telefono:'123',rep:{nombre:'Test'}},financiamiento:{cuota:1,precio:1,plazo:1}},
    ['vta_exp/'+lv+'/docs/ACTA_CONST']:{versiones:[1]},
    ['vta_exp/'+lv+'/docs/RIF_EMP']:{versiones:[1]},
    ['vta_exp/'+lv+'/docs/CED_REP']:{versiones:[1]},
    ['didit_privado/'+lv]:{sid,vendor:'aliados:'+lv+':demo',avisos:false},
    ['didit_indice/'+sid]:{exp:lv},
    'didit_centro/WEB-2':{sid,vendor:'client_2',origenConfirmado:true,aml:{total:0}},
    'didit_centro/WEB-3':{sid,vendor:'client_3',origenConfirmado:false,aml:{total:1}},
    'didit_centro/WEB-4':{sid,vendor:'client_4',origenConfirmado:true,aml:null}
  };
  let seq=0;
  const ref=path=>({path,id:path.split('/').at(-1),get:async()=>snap(path),collection:k=>col(path+'/'+k)});
  const snap=path=>({id:path.split('/').at(-1),data:()=>data[path],ref:ref(path)});
  const query=(k,f=()=>true)=>{const docs=Object.keys(data).filter(p=>p.startsWith(k+'/')&&p.split('/').length===k.split('/').length+1&&f(data[p])).map(snap);return {docs,size:docs.length}};
  const col=k=>({doc:(id='r'+(++seq))=>ref(k+'/'+id),get:async()=>query(k),where:(field,op,n)=>({get:async()=>query(k,p=>{
    const v=field.split('.').reduce((x,f)=>x?.[f],p);return op==='>'?v>n:op==='=='?v===n:op==='in'?n.includes(v):false;
  })})});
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

test('Crédito sigue las tareas AML reales en ambos canales sin poder revisar ni cambiar un caso',async()=>{
  const {call,data}=ejemplo();
  const {version}=await call('cotejarAml');
  await call('revisarAml',{paso:{version,estado:'escalar',nota:'Nota privada de cumplimiento'}});
  data[user].modulos=['credito'];
  const res=await call('creditoTareas');
  assert.deepEqual(res.lista.map(x=>x.id).sort(),[lv,id]);
  const caso=res.lista.find(x=>x.id===id);
  assert.equal(caso.estado,'escalada');
  assert.equal(caso.responsable,'Cumplimiento');
  assert.equal(caso.propia,false);
  assert.equal(res.lista.find(x=>x.id===lv).estado,'pendiente');
  assert.doesNotMatch(JSON.stringify(res),/Nota privada|00000000-|evidencia|vendor|complementario/);
  await assert.rejects(call('revisarAml'),{http:403});
  await assert.rejects(call('cotejarAml'),{http:403});
  await assert.rejects(call('creditoTareas',{equipo:'otro'}),{http:403});
  data[user].modulos=['cumplimiento'];
  const v=(await call('cotejarAml')).version;
  await call('revisarAml',{paso:{version:v,estado:'descartada',nota:'Cotejo terminado'}});
  data[user].modulos=['credito'];
  assert.equal((await call('creditoTareas')).lista.find(x=>x.id===id).estado,'resuelta');
  for(const m of ['comercial','cumplimiento','admin','legal']){
    data[user].modulos=[m];
    await assert.rejects(call('creditoTareas'),{http:403});
  }
});
test('Solicitudes de Crédito no confunde identidad con dictamen, ni muestra pendientes de Comercial',async()=>{
  const {call,data}=ejemplo();
  data[user].modulos=['credito'];
  // expediente de Aliados real en cuanto a vínculo, incompleto en cuanto a recaudos
  data['vta_exp/'+lv].id=lv;
  data['vta_exp/'+lv].tipo='natural';
  data['vta_exp/'+lv].didit={revision:'v1',proveedor:'Didit',estado:'VERIFICADA'};
  data['didit_privado/'+lv].avisos=false;
  data['didit_centro/'+id].nombre='Demo';
  data['didit_centro/'+id].motivos=['Revisar coincidencias AML'];
  data['didit_centro/WEB-2']={sid,vendor:'client_2',origenConfirmado:true,segmento:'aprobado',estado:'Approved',aml:{total:0}};
  data['didit_solicitudes_web/WEB-2']=constancia('WEB-2');
  data['didit_centro/WEB-4']={sid,vendor:'client_4',origenConfirmado:true,segmento:'pendiente'};
  const {lista}=await call('creditoSolicitudes');
  assert.deepEqual(lista.map(x=>x.id).sort(),['WEB-1','WEB-2']);
  assert.equal(lista.find(x=>x.id===id).tareas[0].estado,'pendiente');
  assert.equal(lista.find(x=>x.id==='WEB-2').dictamen,null);
  const d=await call('creditoExpediente');
  assert.equal(d.segmento,'adicional');
  assert.equal(d.dictamen,null);
  assert.equal(d.sesion,true);
  await assert.rejects(call('creditoExpediente',{id:lv}),{http:403});
  await assert.rejects(call('creditoExpediente',{id:'WEB-4'}),{http:403});
  data[user].modulos=['comercial'];
  await assert.rejects(call('creditoSolicitudes'),{http:403});
  await assert.rejects(call('creditoExpediente'),{http:403});
});

test('No se asigna ni se revisa AML si falta la solicitud aunque Didit ya aprobó o encontró coincidencias',async()=>{
  const {call,data}=ejemplo();
  delete data['didit_solicitudes_web/'+id];
  delete data['vta_exp/'+lv+'/docs/RIF_EMP'];
  assert.equal((await call('coincidencias')).lista.length,0);
  await assert.rejects(call('cotejarAml'),{http:403});
  await assert.rejects(call('cotejarAml',{id:lv}),{http:403});
  assert.equal((await call('cumplimientoTareas')).lista.length,0);
  data[user].modulos=['credito'];
  assert.equal((await call('creditoTareas')).lista.length,0);
  assert.equal((await call('creditoSolicitudes')).lista.length,0);
  await assert.rejects(call('creditoExpediente'),{http:403});
  await assert.rejects(call('detalle'),{http:403});
  data[user].modulos=['comercial'];
  const seg=await call('seguimiento');
  assert.ok(seg.lista.some(x=>x.id===id&&x.segmento==='pendiente'));
  assert.ok(seg.lista.some(x=>x.id===lv&&x.segmento==='pendiente'));
});
test('Las incidencias mixtas generan tareas diferentes y solo el dueño las recibe como propias',async()=>{
  const {call,data}=ejemplo();
  data['vta_didit/'+lv].incidencias={BIO:['Prueba de vida: advertencia'],KYC:['Documento: advertencia'],AML:['Posibles coincidencias']};
  data[user].modulos=['credito'];
  const lista=(await call('creditoTareas')).lista.filter(x=>x.id===lv);
  assert.equal(lista.length,3);
  assert.equal(lista.filter(x=>x.propia).length,1);
  assert.equal(lista.find(x=>x.propia).tipo,'Revisar biometría');
  assert.ok(lista.filter(x=>!x.propia).every(x=>x.responsable==='Cumplimiento'));
  data[user].modulos=['cumplimiento'];
  const cump=(await call('cumplimientoTareas')).lista.filter(x=>x.id===lv);
  assert.equal(cump.length,2);assert.ok(cump.every(x=>x.propia&&x.responsable==='Cumplimiento'));
  await assert.rejects(call('creditoTareas'),{http:403});
});
