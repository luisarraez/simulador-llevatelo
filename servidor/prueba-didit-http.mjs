// Ejecutar únicamente con emuladores locales Auth y Firestore. El proveedor es un doble HTTP.
// cp ventas/vt-core.js servidor/didit/ && firebase emulators:exec --only auth,firestore --project demo-aliados "node servidor/prueba-didit-http.mjs"
import {createServer} from 'node:http';
import {createHmac,randomUUID} from 'node:crypto';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {once} from 'node:events';
const require=createRequire(new URL('./didit/package.json',import.meta.url));
const {getFirestore}=require('firebase-admin/firestore');
const auth=process.env.FIREBASE_AUTH_EMULATOR_HOST;
for (const host of [auth,process.env.FIRESTORE_EMULATOR_HOST]) assert.match(host||'',/^(127\.0\.0\.1|localhost):\d+$/);
process.env.GCLOUD_PROJECT='demo-aliados';
process.env.FIREBASE_CONFIG='{"projectId":"demo-aliados"}';
process.env.DIDIT_API_KEY='demo';
process.env.DIDIT_WEBHOOK_SECRET=randomUUID();
const {diditSesion,diditWebhook,diditGestion}=await import('./didit/index.mjs');
const db=getFirestore(), email='synthetic@example.org',id='LV-2026-456789';
const alta=await fetch('http://'+auth+'/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo',{
  method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email,password:randomUUID(),returnSecureToken:true})});
const {localId,idToken}=await alta.json();
assert.ok(localId && idToken);
const exp=db.doc('vta_exp/'+id);
await exp.set({id,clienteUid:localId,clienteEmail:email,tipo:'natural',orgId:'demo',
  comprador:{nombres:'Persona',apellidos:'Ficticia',email,cedula:'12345678',nacimiento:'1990-01-05',telefono:'5550000'}});
const original=globalThis.fetch;
let decision;
globalThis.fetch=async (url,opts)=>{
  if (!String(url).startsWith('https://verification.didit.me/')) return original(url,opts);
  if (opts.method==='POST') decision={...JSON.parse(opts.body),session_id:randomUUID(),status:'Not Started',environment:'live',session_number:1,url:'https://verify.didit.me/session/demo'};
  if(url.endsWith('/generate-pdf/?language=es')) return new Response('%PDF-1.7\nDemo\n%%EOF',{headers:{'Content-Type':'application/pdf'}});
  if(opts.method!=='POST') assert.match(url,/\/[a-f0-9-]{36}\/decision\/$/);
  return Response.json(decision);
};
const app=require('express')();
app.use(require('express').json({verify:(req,res,buf)=>{req.rawBody=buf;}}));
app.post('/gestion',diditGestion);app.post('/sesion',diditSesion);app.post('/webhook',diditWebhook);
const server=createServer(app).listen(0,'127.0.0.1');
await once(server,'listening');
const post=async (path,data,headers={})=>original('http://127.0.0.1:'+server.address().port+path,{
  method:'POST',headers:{'content-type':'application/json',...headers},body:JSON.stringify(data)});
try {
  const h={authorization:'Bearer '+idToken,origin:'https://aliadosllevatelo.com'};
  const req={exp:id,accion:'iniciar'};
  assert.equal((await post('/sesion',req)).status,401);
  const start=await post('/sesion',req,h);
  assert.equal(start.status,200);
  assert.equal((await start.json()).url,decision.url);
  console.log('OK HTTP autenticado y sesión asociada al usuario de prueba');
  const evento={session_id:decision.session_id,vendor_data:decision.vendor_data,status:'Approved',timestamp:Math.floor(Date.now()/1000)};
  const signature=createHmac('sha256',process.env.DIDIT_WEBHOOK_SECRET).update(JSON.stringify(evento)).digest('hex');
  const headers={'x-signature':signature,'x-timestamp':String(evento.timestamp)};
  assert.equal((await post('/webhook',evento)).status,401);
  const check={status:'Approved'};
  Object.assign(decision,{status:'Approved',id_verifications:[{...check,document_number:'12345678',document_type:'Identity Card',issuing_state:'VEN',date_of_birth:'1990-01-05'}],
    face_matches:[check],phone_verifications:[check],ip_analyses:[check],liveness_checks:[check],aml_screenings:[{...check,total_hits:0}]});
  assert.equal((await post('/webhook',evento,headers)).status,200);
  const actual=(await exp.get()).data();
  assert.equal(actual.didit.estado,'VERIFICADA');
  assert.equal(actual.resumen.tareas.B01B.e,'COMPLETADA');
  assert.equal((await db.doc('cyc_analisis/_didit').get()).data().sesiones[0].exp,id);
  console.log('OK webhook firmado, expediente, tareas y panel de Gestión');
  const{getAuth}=require('firebase-admin/auth');
  const staff='test@llevatelo.com.ve',password=randomUUID();
  await getAuth().createUser({email:staff,password,emailVerified:true});
  const login=await original('http://'+auth+'/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo',{
    method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:staff,password,returnSecureToken:true})});
  const hh={...h,authorization:'Bearer '+(await login.json()).idToken};
  const call=(accion,o={})=>post('/gestion',{accion,equipo:'demo',id,...o},hh);
  const perfil=(rol,activo=true)=>db.doc('cyc_perfiles/'+staff).set({email:staff,modulos:[rol],activo,superadmin:rol==='super'});
  assert.equal((await post('/gestion',{accion:'pdf',id})).status,401);
  await perfil('comercial');
  assert.equal((await call('seguimiento')).status,403);
  await db.doc('cyc_dispositivos/'+staff+'__demo').set({email:staff,estado:'aprobado'});
  assert.equal((await call('pdf')).status,403);
  assert.equal((await call('detalle')).status,403);
  assert.equal((await call('ventas')).status,403);
  assert.equal((await call('gestionar',{paso:'Contactado'})).status,200);
  const fila=(await (await call('seguimiento')).json()).lista.find(x=>x.id===id);
  assert.equal(fila.paso,'Contactado');
  assert.ok(!fila.cedula&&!fila.didit&&!fila.ingreso);
  await perfil('credito');
  assert.equal((await call('pdf')).status,403);
  assert.equal((await (await call('ventas')).json()).lista.length,0);
  await exp.update({'comprador.ciudad':'Demo','comprador.ingreso':5000,'comprador.egreso':100,
    'comprador.tipoIngreso':'empleado','comprador.rif':'test','comprador.mismaDir':true,
    'comprador.estadoCivil':'soltero','comprador.civilCoincide':true,'comprador.dependientes':false,
    'comprador.ref':{nombre:'Demo',telefono:'123',relacion:'demo',tiempo:'1'},financiamiento:{precio:500,cuota:10,plazo:12}});
  for(const k of ['CED_COMP','RIF_COMP','LIC_COND','CERT_MED','CERT_ING','EDO_CTA','DECL_JURADA','DECL_DOLARES'])
    await exp.collection('docs').doc(k).set({versiones:[1]});
  assert.equal((await (await call('ventas')).json()).lista[0].segmento,'aprobado');
  decision.face_matches=[{...check,score:93,warnings:[{risk:'DUPLICATE'}]}];
  assert.equal((await post('/webhook',evento,headers)).status,200);
  assert.equal((await (await call('ventas')).json()).lista[0].segmento,'adicional');
  for(const rol of ['credito','cumplimiento','super']){
    await perfil(rol);
    const a=await (await call('detalle')).json();
    assert.equal(a.puntos[0].valor,93);assert.equal(a.avisos.length,1);
    const pdf=await call('pdf');assert.equal(pdf.status,200);
    assert.match(pdf.headers.get('cache-control'),/no-store/);
    assert.match(await pdf.text(),/^%PDF-/);
  }
  assert.equal((await db.collection('didit_accesos').get()).size,6);
  assert.equal((await call('pdf',{id:'otra-sesion'})).status,400);
  const vendor=decision.vendor_data;decision.vendor_data='incorrecto';
  assert.equal((await call('pdf')).status,409);decision.vendor_data=vendor;
  await perfil('admin');assert.equal((await call('pdf')).status,403);
  await perfil('credito',false);assert.equal((await call('pdf')).status,403);
  await perfil('comercial');assert.equal((await (await call('seguimiento')).json()).lista.some(x=>x.id===id||x.id==='WEB-1'),false);
  const {sincronizarWeb}=await import('./didit/informes.mjs');
  const previa=decision;
  decision={...previa,session_number:3,session_id:randomUUID(),vendor_data:'client_1_1111111111111',callback:'https://cliente.llevatelo.com.ve/register'};
  const intento={...decision,status:'Abandoned',session_number:2,session_id:randomUUID(),vendor_data:'client_1_1111111111110'};
  await sincronizarWeb(db,'demo',[intento,decision,previa]);
  assert.equal((await (await call('seguimiento')).json()).lista.some(x=>x.id===id||x.id==='WEB-1'),false);
  assert.equal((await call('pdf',{id:'WEB-1'})).status,403);
  await perfil('credito');
  const web=(await (await call('ventas')).json()).lista.filter(x=>x.id==='WEB-1');
  assert.equal(web.length,1);assert.equal(web[0].segmento,'adicional');
  assert.equal((await call('pdf',{id:'WEB-1'})).status,200);
  await sincronizarWeb(db,'demo',[intento]);
  assert.equal((await call('detalle',{id:'WEB-1'})).status,200);
  decision.vendor_data='client_2_1111111111111';
  assert.equal((await call('pdf',{id:'WEB-1'})).status,409);
  decision={...intento,vendor_data:'client_3_1111111111111',email_address:{email}};
  await sincronizarWeb(db,'demo',[decision]);
  decision={...decision,session_id:randomUUID(),vendor_data:'client_4_1111111111111',callback:'https://example.org/register'};
  await sincronizarWeb(db,'demo',[decision]);
  assert.equal((await db.doc('didit_centro/WEB-4').get()).exists,false);
  await perfil('comercial');
  assert.equal((await (await call('seguimiento')).json()).lista.some(x=>x.id==='WEB-3'),true);
  decision=previa;
  console.log('OK canal directo aislado, reintentos y sesiones cruzadas');
  console.log('OK seguimiento, transición, avisos, PDF, vínculo, auditoría y permisos');
  decision.status='In Review';
  const vuelta=await post('/sesion',{exp:id,accion:'consultar',status:'Approved'},h);
  assert.equal(vuelta.status,200);
  assert.equal((await exp.get()).data().didit.estado,'EN_REVISION');
  assert.equal((await post('/webhook',evento,headers)).status,200);
  assert.equal((await exp.get()).data().didit.estado,'EN_REVISION');
  console.log('OK retorno al portal, aviso atrasado y decisión vigente');
} finally {
  server.close();
  globalThis.fetch=original;
  await db.terminate();
}
