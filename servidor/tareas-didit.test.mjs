import test from 'node:test';
import assert from 'node:assert/strict';
import {incidenciasDidit} from './didit/incidencias.mjs';
import {solicitudWeb} from './didit/solicitud.mjs';
import {tareasDeSolicitud} from './didit/informes.mjs';
const aprobado={status:'Approved'},d={status:'Approved',id_verifications:[aprobado],face_matches:[aprobado],liveness_checks:[aprobado],phone_verifications:[aprobado],ip_analyses:[aprobado,aprobado],aml_screenings:[{...aprobado,total_hits:0}]};
test('Los seis controles aprobados no generan incidencia, incluso con dos IP',()=>{
  assert.deepEqual(incidenciasDidit(d),{});
});
test('Documento, teléfono e IP son KYC; cara y prueba de vida biometría; coincidencias AML',()=>{
  const x=incidenciasDidit({...d,id_verifications:[{...aprobado,warnings:[{risk:'PORTRAIT_IMAGE_NOT_DETECTED'}]}],
    face_matches:[],liveness_checks:[{status:'Declined'}],phone_verifications:[{...aprobado,warnings:[{risk:'PHONE_INVALID'}]}],ip_analyses:[],
    aml_screenings:[{...aprobado,total_hits:1}]});
  assert.deepEqual(Object.keys(x),['KYC','BIO','AML']);
  assert.ok(x.KYC.some(v=>v.includes('Documento'))&&x.KYC.some(v=>v.includes('IP')));
  assert.ok(x.BIO.some(v=>v.includes('Coincidencia facial'))&&x.BIO.some(v=>v.includes('Prueba de vida')));
  assert.ok(x.AML.some(v=>v.includes('coincidencias')));
});
test('Una sesión en curso no produce incidencias para tareas',()=>assert.deepEqual(incidenciasDidit({...d,status:'In Progress',face_matches:[]}),{}));
test('El registro directo exige una constancia independiente del resultado Didit',()=>{
  const w={id:'WEB-1',vendor:'client_1',sid:'demo',origenConfirmado:true,segmento:'adicional',estado:'Approved',motivos:['Advertencia']};
  const c={id:w.id,origen:'https://cliente.llevatelo.com.ve',completa:true,revision:'1',confirmadoEn:'2027-01-01T01:00:00Z'};
  for(const v of [null,{...c,completa:false},{...c,id:'WEB-2'},{...c,origen:'Didit'},{...c,revision:''}])assert.equal(solicitudWeb(w,v).segmento,'pendiente');
  assert.equal(solicitudWeb(w,c).segmento,'adicional');
  assert.equal(solicitudWeb({...w,segmento:'pendiente'},c).segmento,'pendiente');
});
test('No se generan tareas ni por alertas ni por AML si el expediente sigue pendiente',()=>{
  const row={id:'WEB-1',segmento:'pendiente'},a={aml:{total:2},revision:null};
  assert.deepEqual(tareasDeSolicitud(row,{BIO:['alerta'],KYC:['alerta'],AML:['alerta']},a),[]);
  assert.equal(tareasDeSolicitud({...row,segmento:'adicional'},{}).length,1);
});
