import test from 'node:test';
import assert from 'node:assert/strict';
import '../ventas/vt-core.js';
import {clasificar,permisos,extraer} from './didit/informes.mjs';

const priv={sid:'demo',avisos:false};
function caso(estado='VERIFICADA') {
  const exp={tipo:'juridica',comprador:{razonSocial:'Demo',rif:'demo',email:'test@example.org',telefono:'123',rep:{nombre:'Test'}},
    financiamiento:{cuota:1,precio:1,plazo:1},didit:{estado,revision:'r',proveedor:'Didit'}};
  const docs=Object.fromEntries(['ACTA_CONST','RIF_EMP','CED_REP'].map(k=>[k,{versiones:[1]}]));
  return {exp,docs,d:{}};
}
for(const [seg,estados] of Object.entries({
  pendiente:['SIN_INICIAR','EN_CURSO','REINTENTAR','VENCIDA','PREPARANDO',''],
  aprobado:['VERIFICADA'],rechazado:['RECHAZADA'],
  adicional:['INCOMPLETA','EN_REVISION','REVISAR_DOCUMENTO','REVISION_MANUAL','OTRO']
})) for(const estado of estados) test('Bandeja '+(estado||'sin sesión'),()=>assert.equal(clasificar(caso(estado),priv).segmento,seg));
test('No mezclar expedientes cancelados ni devolver los cerrados a Comercial',()=>{
  const c=caso();c.d.cancel={estado:'CANCELADA'};assert.equal(clasificar(c,priv),null);
  delete c.d.cancel;c.d.cobranza={};assert.equal(clasificar(c,priv),null);
});
test('Alertas, requisitos y solicitud de corrección',()=>{
  const c=caso();
  assert.equal(clasificar(c,{...priv,avisos:true}).segmento,'adicional');
  assert.equal(clasificar(c,null).segmento,'adicional');
  c.d.credito={estado:'OBSERVADO',obs:[{resuelta:false}]};
  assert.equal(clasificar(c,priv).segmento,'pendiente');
  c.d.credito.obs[0].resuelta=true;
  assert.equal(clasificar(c,priv).segmento,'aprobado');
  delete c.docs.RIF_EMP;
  assert.equal(clasificar(c,priv).segmento,'pendiente');
  c.d.credito.estado='RECHAZADO';assert.equal(clasificar(c,priv).segmento,'rechazado');
});
test('Métricas, advertencias anidadas sin límite, ceros y confidencialidad',()=>{
  const a=extraer({liveness_checks:[{score:100,face_quality:0.99}],face_matches:[{score:98.12,face_coverage:{eyes:{visibility_score:75}}}],
    id_verifications:[{front_image_quality_score:{model_quality:86},document_liveness:{printed_copy:{score:0}}}],
    aml_screenings:[{score:0,total_hits:0}],ip_analyses:[{matches:[{confidence:99}],warnings:Array(6).fill({risk:'DEMO',long_description:'aviso',additional_data:{score:102}})}],
    phone_verifications:[{warnings:['aviso']}],email:'confidencial',url:'https://example.org'});
  assert.deepEqual(a.puntos.map(x=>x.valor),[100,0.99,98.12,75,86,0,0,0,99]);
  assert.equal(a.avisos.length,7);
  assert.doesNotMatch(JSON.stringify(a),/confidencial|example.org|102/);
});
test('Perfil activo y correo confirmado',()=>{
  const email='demo@llevatelo.com.ve',u={email,uid:'demo',email_verified:true};
  const p={email,activo:true,modulos:['comercial']};
  assert.equal(permisos(u,p).informes,false);
  assert.equal(permisos(u,{...p,superadmin:true}).informes,true);
  assert.equal(permisos(u,{...p,modulos:['admin']}).informes,false);
  assert.throws(()=>permisos(u,{...p,activo:false,superadmin:true}));
  assert.throws(()=>permisos({...u,email_verified:false},p));
});
import {idWeb,rutaWeb} from './didit/informes.mjs';
test('Origen directo delimitado y separado de Aliados',()=>{
  for(const bad of ['client_name','aliados:demo:123','abc','client_1_resto'])assert.equal(idWeb(bad),null);
  assert.equal(idWeb('client_2_1111111111111'),'WEB-2');
  const ok={status:'Approved'},d={...ok,face_matches:[ok],liveness_checks:[ok],phone_verifications:[ok],ip_analyses:[ok],aml_screenings:[{...ok,total_hits:0}],id_verifications:[ok]};
  assert.equal(rutaWeb(d).segmento,'aprobado');
  assert.equal(rutaWeb({...d,ip_analyses:[ok,ok]}).segmento,'aprobado');
  assert.equal(rutaWeb({...d,ip_analyses:[ok,{status:'Declined'}]}).segmento,'adicional');
  assert.equal(rutaWeb({...d,ip_analyses:[]}).segmento,'adicional');
  assert.equal(rutaWeb({...d,ip_analyses:[{...ok,warnings:['Revisar']}]}).segmento,'adicional');
  assert.equal(rutaWeb({...d,aml_screenings:[]}).segmento,'adicional');
  assert.equal(rutaWeb({status:'Kyc Expired'}).segmento,'adicional');
  assert.equal(rutaWeb({status:'Expired'}).segmento,'pendiente');
  assert.equal(rutaWeb({status:'Declined'}).segmento,'rechazado');
});

test('La identidad aprobada no se convierte en un dictamen de financiamiento',async()=>{
  const {dictamenRegistrado}=await import('./didit/informes.mjs');
  const c=caso();
  assert.equal(clasificar(c,priv).segmento,'aprobado');
  assert.equal(dictamenRegistrado(c),null);
  c.d.credito={estado:'APROBADO'};assert.equal(dictamenRegistrado(c),'APROBADO');
  c.d.credito.estado='ANULADO';assert.equal(dictamenRegistrado(c),null);
});
