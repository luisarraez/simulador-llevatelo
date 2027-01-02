import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import '../ventas/vt-core.js';
import {autorizar,crear,resultado,verificarUrl,WORKFLOW} from './didit/aliados.mjs';
import {firmaValida,buscarSolicitud,leerSesiones} from './didit/logica.mjs';
const e={tipo:'natural',clienteUid:'cliente',clienteEmail:'qa@example.org',comprador:{nombres:'Test',apellidos:'Prueba',cedula:'12345678',nacimiento:'1990-01-05',email:'qa@example.org',telefono:'1234567890'}};
const id={status:'Approved',document_type:'Identity Card',document_number:'V-12.345.678',issuing_state:'VEN',date_of_birth:'1990-01-05'};
const ok={status:'Approved',id_verifications:[id],liveness_checks:[{status:'Approved'}],face_matches:[{status:'Approved'}],phone_verifications:[{status:'Approved'}],ip_analyses:[{status:'Approved'}],aml_screenings:[{status:'Approved',total_hits:0}]};
for (const [nombre,cambio,esperado] of [
  ['Aprobada',{},'VERIFICADA'],['Declinada',{status:'Declined'},'RECHAZADA'],['Revisión',{status:'In Review'},'EN_REVISION'],
  ['Expira',{status:'Expired'},'VENCIDA'],['Reenvío',{status:'Resubmitted'},'REINTENTAR'],
  ['Abandono',{status:'Abandoned'},'VENCIDA'],['Estado desconocido',{status:'other'},'EN_REVISION'],
  ['Cédula distinta',{id_verifications:[{...id,document_number:'12345679'}]},'REVISAR_DOCUMENTO'],
  ['Fecha distinta',{id_verifications:[{...id,date_of_birth:'2000-01-01'}]},'REVISAR_DOCUMENTO'],
  ['Falta rostro',{face_matches:[]},'INCOMPLETA'],['Sin prueba de vida',{liveness_checks:[]},'INCOMPLETA'],
  ['Falta teléfono',{phone_verifications:[]},'INCOMPLETA'],['Falta IP',{ip_analyses:[]},'INCOMPLETA'],
  ['Dos IP aprobadas',{ip_analyses:[{status:'Approved'},{status:'Approved'}]},'VERIFICADA'],
  ['Una IP no aprobada',{ip_analyses:[{status:'Approved'},{status:'Declined'}]},'INCOMPLETA'],
  ['Sin AML',{aml_screenings:[]},'INCOMPLETA'],['Sin conteo',{aml_screenings:[{status:'Approved'}]},'INCOMPLETA'],
  ['Alerta AML',{aml_screenings:[{status:'Approved',total_hits:1}]},'REVISION_AML']
]) test(nombre,()=>assert.equal(resultado(e,{...ok,...cambio}).estado,esperado));
test('Representante',()=>assert.equal(resultado({tipo:'juridica',comprador:{rep:{cedula:'12345678'}}},ok).estado,'VERIFICADA'));
test('Autorización',()=>{
  autorizar(e,{uid:'cliente',email:e.clienteEmail});
  assert.throws(()=>autorizar(e,{uid:'otro',email:e.clienteEmail}));
  assert.throws(()=>autorizar(e,{uid:'cliente',email:'otro@example.org'}));
});
test('Firma y vigencia',()=>{
  const raw=Buffer.from('{"status":"Approved"}'), secret='prueba-local', h={'x-timestamp':Date.now()/1000,'x-signature':createHmac('sha256',secret).update(raw).digest('hex')};
  assert.ok(firmaValida(raw,h,secret));assert.ok(!firmaValida(raw,h,secret,Date.now()+301000));assert.ok(!firmaValida(raw,h,'otra'));
});
test('Crear con referencia exacta, retorno y sin datos personales',async()=>{
  const sid='11111111-2222-4333-8444-555555555555';
  const r=await crear('prueba','LV-2026-000123','ref',async(url,o)=>{
    assert.equal(url,'https://verification.didit.me/v3/session/');
    assert.deepEqual(JSON.parse(o.body),{workflow_id:WORKFLOW,vendor_data:'ref',callback_method:'both',callback:'https://aliadosllevatelo.com/cliente/?exp=LV-2026-000123&didit=1'});
    return Response.json({session_id:sid,url:'https://verify.didit.me/session/test'});
  });
  assert.equal(r.sid,sid);
  assert.throws(()=>verificarUrl('https://example.org/'));
});
test('No asignar al homónimo de otro portal',()=>{
  assert.equal(buscarSolicitud({_vendor:'aliados:LV-2026-000123:x',_doc:'12345678',nombre:'Test Prueba'},[{nombre:'Test Prueba',cedula:'12345678'}]),null);
});
test('No aceptar simulación, ni reutilizar revisión anterior',()=>{
  const c={exp:{...e,comprador:{...e.comprador,biometria:{estado:'VERIFICADA',simulado:true}}},docs:{},d:{},firmas:{},pagos:[],tablas:[],cotiz:{}};
  assert.equal(VT.bioOk(c),false);assert.equal(VT.resumen(c).tareas.B07.e,'BLOQUEADA');
  c.exp.didit={estado:'REVISION_MANUAL',proveedor:'Didit',revision:'r'};
  assert.equal(VT.bioOk(c),false);
  c.d.kyc={estado:'COMPLETADO',revision:'r'};c.d.envio={estado:'ENVIADA',revision:'r'};
  assert.equal(VT.bioOk(c),true);assert.equal(VT.enviado(c),true);
  c.exp.didit.revision='r2';assert.equal(VT.enviado(c),false);assert.equal(VT.resumen(c).tareas.B08.e,'BLOQUEADA');
});

import vm from 'node:vm';
import {readFileSync} from 'node:fs';
test('Portal, Aliados y Gestión muestran el estado del servidor por rol',async()=>{
  const js=readFileSync(new URL('../ventas/vt-ui.js',import.meta.url),'utf8');
  const ctx={window:{VT},document:{addEventListener(){}},location:{origin:'https://aliadosllevatelo.com'},URL};
  let destino,body;
  ctx.location.assign=url=>{destino=url;};
  ctx.fetch=async(url,opts)=>{
    assert.equal(opts.headers.Authorization,'Bearer demo');
    body=JSON.parse(opts.body);
    return Response.json({url:'https://verify.didit.me/session/test'});
  };
  vm.runInNewContext(js.replace('U.estado = () => S;',`U.estado = () => S;
    U.qa=(modo,c)=>{ S={modo,actor:{roles:[]},c}; fb={auth:()=>({currentUser:{getIdToken:async()=>'demo'}})};
      return {card:cardBio(c),accion:ACC.B01B}; };`),ctx);
  VT.config=VT.CONFIG_DEF;
  const qa=ctx.window.VTUI.qa, c={id:'LV-2026-000123',exp:e,d:{}};
  const cli=qa('cliente',c);
  assert.match(cli.card,/Verificar mi identidad/);
  assert.doesNotMatch(cli.accion.form(c),/checkbox|simulad/i);
  await cli.accion.run(c);
  assert.equal(destino,'https://verify.didit.me/session/test');assert.deepEqual(body,{exp:c.id,accion:'iniciar'});
  assert.match(qa('aliado',c).card,/Copiar enlace/);
  c.exp={...e,didit:{proveedor:'Didit',estado:'REVISION_MANUAL',revision:'x'}};
  c.infoDidit={revision:'x',coincidencias:1,resultado:'Approved'};
  assert.match(qa('interno',c).card,/1 posible/);
  for(const rol of ['cliente','aliado']) assert.doesNotMatch(qa(rol,c).card,/AML|posible|Verificar mi identidad/);
  c.exp.didit.estado='VENCIDA';assert.match(qa('cliente',c).card,/otra verificación/);
  c.exp.didit.estado='VERIFICADA';assert.match(qa('cliente',c).card,/Identidad verificada/);
});

test('Paginación de Didit siempre por HTTPS, conservando fecha y filtros',async()=>{
  let n=0;
  const sesiones=await leerSesiones('test',{fetchImpl:async url=>{
    const u=new URL(url);
    assert.equal(u.origin,'https://verification.didit.me');
    assert.ok(u.searchParams.has('date_from'));
    assert.equal(u.searchParams.get('session_kind'),'user');
    if(n++) {assert.equal(u.searchParams.get('offset'),'100');return Response.json({results:[2]});}
    return Response.json({results:[1],next:'http://verification.didit.me/v3/sessions/?offset=100&limit=100'});
  }});
  assert.deepEqual(sesiones,[1,2]);
  for(const next of ['https://example.org/v3/sessions/?offset=100','/v3/sessions/?offset=0'])
    await assert.rejects(leerSesiones('test',{fetchImpl:async()=>Response.json({results:[],next})}),/Paginación inválida/);
});
