import test from 'node:test';
import assert from 'node:assert/strict';
import '../ventas/vt-core.js';
import {ingresarCredito} from './didit/ingreso.mjs';
const VT=globalThis.VT,id='LV-2027-999999',sid='00000000-0000-4000-8000-000000000333',exp='vta_exp/'+id;
function ejemplo(){
  const comprador={nombres:'Persona',apellidos:'Ficticia',cedula:'00000000',email:'cliente@example.test',telefono:'00000000',
    nacimiento:'1990-01-01',ciudad:'Prueba',ingreso:2000,egreso:500,tipoIngreso:'empleado',
    rif:'PRUEBA',mismaDir:true,estadoCivil:'soltero',civilCoincide:true,dependientes:false,
    ref:{nombre:'Prueba',telefono:'0000000',relacion:'Ficticia',tiempo:'1 año'}};
  const e={id,tipo:'natural',comprador,org:{nombre:'Concesionario ficticio'},financiamiento:{cuota:200,precio:10000,plazo:48},didit:{proveedor:'Didit',estado:'VERIFICADA',revision:'r1'}};
  const data={
    [exp]:e,
    ['didit_privado/'+id]:{sid,vendor:'aliados:'+id+':test',avisos:false},
    ['didit_indice/'+sid]:{exp:id},
    ['vta_didit/'+id]:{revision:'r1',estado:'VERIFICADA',resultado:'Approved',controles:true,documento:true,coincidencias:0,incidencias:{}},
    'vta_config/general':{...VT.CONFIG_DEF,deptEmails:{CREDITO:['equipo@example.test']}}
  };
  for(const d of VT.reqs({exp:e},d=>d.credito))data[exp+'/docs/'+d.tipo]={versiones:[{archivo:'Ficticio'}],estado:'CARGADO'};
  const snap=path=>({id:path.split('/').at(-1),data:()=>data[path],exists:!!data[path]});
  const ref=path=>({path,id:path.split('/').at(-1),collection:n=>col(path+'/'+n),get:async()=>snap(path)});
  const col=path=>({path,doc:n=>ref(path+'/'+n),get:async()=>({docs:Object.keys(data).filter(k=>k.startsWith(path+'/')&&k.split('/').length===path.split('/').length+1).map(snap)})});
  const db={collection:col,runTransaction:async fn=>{const writes={};let escribio=false;
    const t={get:r=>{assert.equal(escribio,false,'Leer antes de escribir');return r.get();},set:(r,d)=>{escribio=true;writes[r.path]=d;},
      update:(r,d)=>{escribio=true;writes[r.path]={...data[r.path],...d};},create:(r,d)=>{escribio=true;assert.ok(!data[r.path]);writes[r.path]=d}};
    const ret=await fn(t);Object.assign(data,writes);return ret;}};
  const avisos=()=>Object.entries(data).filter(([k])=>k.startsWith('vta_outbox/')).map(([,v])=>v);
  return {db,data,avisos,ingresar:()=>ingresarCredito(db,id)};
}
test('Solicitud completa y Didit limpio ingresan automáticamente a Crédito con dos correos, sin dictamen',async()=>{
  const {ingresar,data,avisos}=ejemplo();
  assert.equal(await ingresar(),true);
  assert.equal(data[exp+'/d/kyc'].auto,true);
  assert.equal(data[exp+'/d/envio'].auto,true);
  assert.equal(data[exp].resumen.estado,'EN_CREDITO');
  assert.equal(data[exp+'/d/credito'],undefined);
  assert.equal(avisos().length,2);
  assert.equal(avisos().find(x=>x.rol==='CLIENTE').para[0],'cliente@example.test');
  assert.match(avisos().find(x=>x.rol==='CLIENTE').cuerpo,/no significa que el financiamiento esté aprobado/);
  assert.equal(avisos().find(x=>x.rol==='CREDITO').para[0],'equipo@example.test');
  assert.equal(await ingresar(),false);
  assert.equal(avisos().length,2);
});
test('Ni solicitud incompleta ni alertas ni evidencia desactualizada permiten avance o correo',async()=>{
  for(const alterar of [
    d=>delete d[exp+'/docs/CED_COMP'],
    d=>d[exp].comprador.rif='',
    d=>d['didit_privado/'+id].avisos=true,
    d=>d['vta_didit/'+id].coincidencias=1,
    d=>d['vta_didit/'+id].incidencias={BIO:['Advertencia']},
    d=>d['vta_didit/'+id].revision='otra',
    d=>d['didit_indice/'+sid].exp='LV-2027-111111',
    d=>d[exp+'/d/kyc']={estado:'FALLIDO',revision:'r1'},
    d=>d[exp+'/d/cancel']={estado:'CANCELADA'},
    d=>d[exp+'/d/credito']={estado:'APROBADO'}
  ]){
    const {ingresar,data,avisos}=ejemplo();alterar(data);
    assert.equal(await ingresar(),false);
    assert.equal(data[exp+'/d/envio'],undefined);
    assert.equal(avisos().length,0);
  }
});
test('La confirmación del servidor no depende de un resumen ni del navegador',async()=>{
  const {ingresar,data,avisos}=ejemplo();
  data[exp].resumen={estado:'EN_CREDITO',ciclos:{B08:99}};delete data[exp+'/docs/CED_COMP'];
  assert.equal(await ingresar(),false);assert.equal(avisos().length,0);
  data[exp+'/docs/CED_COMP']={versiones:[{archivo:'Prueba'}],estado:'CARGADO'};
  assert.equal(await ingresar(),true);assert.equal(avisos().length,2);
  assert.equal(data[exp].resumen.estado,'EN_CREDITO');
});
test('Una revisión posterior invalida la constancia de envío anterior; no repite los avisos de ingreso',async()=>{
  const {ingresar,data,avisos}=ejemplo();await ingresar();
  data[exp].didit.revision='r2';data['didit_privado/'+id].avisos=true;
  assert.equal(VT.enviado({exp:data[exp],d:{envio:data[exp+'/d/envio'],kyc:data[exp+'/d/kyc']}}),false);
  assert.equal(await ingresar(),false);
  data['didit_privado/'+id].avisos=false;data['vta_didit/'+id].revision='r2';
  assert.equal(await ingresar(),true);assert.equal(avisos().length,2);
  assert.equal(data[exp+'/d/envio'].revision,'r2');
});
