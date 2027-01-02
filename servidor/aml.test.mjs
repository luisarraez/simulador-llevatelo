import {test} from 'node:test';
import assert from 'node:assert/strict';
import {combinar,identidad,huella,referencia} from './didit/aml.mjs';
import {rutaConAml,extraer,guardarWeb} from './didit/informes.mjs';
import {WORKFLOW} from './didit/aliados.mjs';
const ok={status:'Approved'};
const sid='00000000-0000-4000-8000-000000000001';
const d={...ok,workflow_id:WORKFLOW,session_id:sid,environment:'live',vendor_data:'client_1',
  session_number:1,callback:'https://cliente.llevatelo.com.ve/register',
  id_verifications:[{...ok,full_name:'Demo Local',document_number:'DEMO',nationality:'VEN'}],
  phone_verifications:[ok],ip_analyses:[ok],face_matches:[ok],liveness_checks:[ok],aml_screenings:[]};
const extra={origen:referencia(sid),sid,huella:huella(d),requestId:'prueba',aml:{...ok,total_hits:0,score:0}};
test('La ausencia de AML no equivale a cero. Un control complementario conserva su procedencia',()=>{
  assert.equal(rutaConAml(d).segmento,'adicional');
  const r=rutaConAml(d,extra);
  assert.equal(r.segmento,'aprobado');
  assert.equal(r.aml.total,0);
  assert.equal(r.aml.complementario,true);
  assert.equal(identidad(d).nationality,'VE');
  assert.equal(identidad(d).date_of_birth,undefined);
  assert.equal(extraer(combinar(d,extra)).puntos.length,2);
  assert.deepEqual(d.aml_screenings,[]);
});
test('Se conserva la revisión por alertas, coincidencias y datos incompletos',()=>{
  for(const c of [{sinNacimiento:true},{aml:{...ok,total_hits:1}},{aml:{...ok,total_hits:0,warnings:[{risk:'DEMO'}]}},{aml:{status:'In Review',total_hits:0}}])
    assert.equal(rutaConAml(d,{...extra,...c}).segmento,'adicional');
  for(const status of ['Kyc Expired','In Review'])assert.equal(rutaConAml({...d,status},extra).segmento,'adicional');
  assert.equal(rutaConAml({...d,status:'Declined'},extra).segmento,'rechazado');
  assert.equal(rutaConAml({...d,status:'In Progress'},extra).segmento,'pendiente');
});
test('Una consulta no se transfiere entre sesiones, identidades o referencias',()=>{
  for(const cambio of [{session_id:'otro'},{vendor_data:'client_2'},{id_verifications:[{...ok,full_name:'Otro'}]}])
    assert.equal(rutaConAml({...d,...cambio},extra).aml,null);
  const original=rutaConAml({...d,aml_screenings:[{...ok,total_hits:1}]},extra);
  assert.equal(original.aml.complementario,false);
  assert.equal(original.segmento,'adicional');
});
test('El webhook y la sincronización mantienen el resultado y no ejecutan consultas de pago',async()=>{
  let row;
  const enlace={collection:()=>({doc:id=>{assert.equal(id,sid);return 'anexo'}}),get:async()=>({data:()=>row})};
  const db={collection:()=>({doc:()=>enlace}),runTransaction:fn=>fn({get:async r=>({data:()=>r==='anexo'?extra:row}),set:(_,datos)=>{row=datos}})};
  const fetchImpl=async(url,op)=>{assert.ok(url.endsWith('/decision/'));assert.equal(op.method,undefined);return {ok:true,json:async()=>d}};
  for(const evento of [true,false,true]){
    await guardarWeb(db,'demo',d,fetchImpl,evento);
    assert.equal(row.aml.complementario,true);
    assert.equal(row.segmento,'aprobado');
    assert.equal(row.aml.total,0);
  }
});
