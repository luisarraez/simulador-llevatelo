import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const fuente = readFileSync(new URL('../ventas/vt-core.js', import.meta.url), 'utf8');
function preparar({resumen = {}, didit = null, acceso = 'CREADO'} = {}) {
  const sandbox = {};
  runInNewContext(fuente, sandbox);
  const VT = sandbox.VT;
  const c = {id:'LV-TEST-1', exp:{tipo:'natural',org:{nombre:'Concesionario de prueba'},
    comprador:{nombres:'Cliente',apellidos:'Ejemplo',cedula:'000000000',email:'cliente@example.test',telefono:'00000000000'},
    acceso:{estado:acceso},resumen, ...(didit ? {didit} : {})},d:{},docs:{},pagos:[],tablas:[],cotiz:{},firmas:{},ev:[],com:[],
    config:VT.CONFIG_DEF};
  const cola = new Map();
  const db = {
    collection(n){ return {doc(id){ return {n,id}; }}; },
    async runTransaction(cb){ await cb({get:async r=>({exists:cola.has(r.id)}),set:(r,d)=>{cola.set(r.id,d);}}); }
  };
  VT.conectar({firestore:()=>db},{email:'asesor@example.test',tipo:'aliado'});
  VT.cargar=async()=>c;
  VT.expRef=()=>({set:async(datos)=>{c.exp.resumen=datos.resumen;}});
  return {VT,c,cola,cliente:()=>[...cola.values()].filter(m=>m.rol==='CLIENTE')};
}

test('B01B y B04 abiertas al registrar generan un único correo que prioriza la verificación',async()=>{
  const {VT,c,cliente,cola}=preparar();
  const t=VT.evaluar(c);
  assert.equal(t.B01B.estado,'PENDIENTE');
  assert.equal(t.B04.estado,'PENDIENTE');
  await VT.sincronizar(c.id);
  assert.equal(cliente().length,1);
  const m=cliente()[0];
  assert.equal(m.plantilla,'CLIENTE_INVITACION');
  assert.match(m.asunto,/Tu solicitud está en marcha: verifica tu identidad para continuar/);
  assert.match(m.cuerpo,/registró tu solicitud de financiamiento/);
  assert.match(m.cuerpo,/Verificar mi identidad/);
  assert.match(m.cuerpo,/https:\/\/aliadosllevatelo\.com\/cliente\/\?exp=LV-TEST-1/);
  assert.doesNotMatch(m.cuerpo,/ya cargó tus datos y documentos/);
  assert.equal(c.exp.resumen.ciclos.B01B,1);
  assert.equal(c.exp.resumen.ciclos.B04,1);
  assert.ok(cola.has('LV-TEST-1_CLIENTE_INICIO_1_CLIENTE'));
  await VT.sincronizar(c.id);
  assert.equal(cliente().length,1);
});

test('Repetir la primera sincronización conserva la clave única del correo',async()=>{
  const {VT,c,cliente}=preparar();
  await VT.sincronizar(c.id);
  c.exp.resumen={};
  await VT.sincronizar(c.id);
  assert.equal(cliente().length,1);
});

test('Si la identidad ya se verificó, la invitación pide completar lo pendiente',async()=>{
  const {VT,c,cliente}=preparar({didit:{estado:'VERIFICADA',proveedor:'Didit',revision:'r1'},acceso:'EXISTENTE'});
  await VT.sincronizar(c.id);
  assert.equal(cliente().length,1);
  assert.match(cliente()[0].asunto,/completa tu registro/);
  assert.doesNotMatch(cliente()[0].cuerpo,/Verificar mi identidad/);
});

test('Las reaperturas posteriores no vuelven a enviar la bienvenida',async()=>{
  const {VT,c,cliente}=preparar({resumen:{ciclos:{B01B:1,B04:1},tareas:{B01B:{e:'COMPLETADA',r:'CLIENTE'},B04:{e:'PENDIENTE',r:'CLIENTE'}}}});
  await VT.sincronizar(c.id);
  assert.equal(cliente().length,1);
  assert.equal(cliente()[0].plantilla,'CLIENTE_BIOMETRIA');
  assert.equal(c.exp.resumen.ciclos.B01B,2);
});

test('Cada correo de expediente dirigido al concesionario identifica al comprador, no los avisos al cliente',async()=>{
  const {VT,c,cola}=preparar();
  c.exp.org.email='aliado@example.test';
  await VT.avisar(c,'TABLA_DISPONIBLE','ALIADO','PRUEBA_1');
  await VT.avisar(c,'TAREA','ALIADO','PRUEBA_2');
  await VT.avisar(c,'CLIENTE_BIOMETRIA','CLIENTE','PRUEBA_3');
  for(const m of [...cola.values()].filter(x=>x.rol==='ALIADO')){
    assert.match(m.asunto,/Cliente Ejemplo - LV-TEST-1$/);
    assert.match(m.cuerpo,/^Cliente: Cliente Ejemplo\n\n/);
  }
  const cliente=[...cola.values()].find(x=>x.rol==='CLIENTE');
  assert.doesNotMatch(cliente.asunto,/Cliente Ejemplo/);
  assert.doesNotMatch(cliente.cuerpo,/^Cliente:/);
  c.exp.tipo='juridica';c.exp.comprador={razonSocial:'Empresa Ejemplo'};
  assert.match(VT.correoPorRol(c,'ALIADO',{asunto:'Aviso - '+c.id,cuerpo:'Prueba'}).asunto,/Empresa Ejemplo - LV-TEST-1/);
});
