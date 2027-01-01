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
const {diditSesion,diditWebhook}=await import('./didit/index.mjs');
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
  return Response.json(decision);
};
const app=require('express')();
app.use(require('express').json({verify:(req,res,buf)=>{req.rawBody=buf;}}));
app.post('/sesion',diditSesion);app.post('/webhook',diditWebhook);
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
