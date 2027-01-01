// firebase emulators:exec --project demo-aliados --only firestore "node servidor/prueba-aliados.mjs"
// Dependencias de pruebas: @firebase/rules-unit-testing y firebase; servidor/didit con npm install.
import {initializeTestEnvironment,assertFails,assertSucceeds} from '@firebase/rules-unit-testing';
import {doc,getDoc,updateDoc,setDoc,setLogLevel} from 'firebase/firestore';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import '../ventas/vt-core.js';
import {iniciar,actualizar,WORKFLOW,vinculo} from './didit/aliados.mjs';
const require=createRequire(new URL('./didit/package.json',import.meta.url));
const {initializeApp}=require('firebase-admin/app');
const {getFirestore}=require('firebase-admin/firestore');
if(!/^(localhost|127\.0\.0\.1):\d+$/.test(process.env.FIRESTORE_EMULATOR_HOST || '')) throw Error('Se requiere el emulador local');
const projectId='demo-aliados', test=await initializeTestEnvironment({projectId});
const db=getFirestore(initializeApp({projectId}));
setLogLevel('error');
try {
  const id='LV-2026-123456',path='vta_exp/'+id,user={uid:'cli',email:'qa@example.org'};
  const actor=(uid,email)=>test.authenticatedContext(uid,{email,email_verified:true}).firestore();
  const cli=actor(user.uid,user.email),ali=actor('ali','ali@example.org'),email='prueba@llevatelo.com.ve',cr=actor('analista',email);
  const exp={id,orgId:'ali',creadoPor:'ali@example.org',tipo:'natural',clienteUid:user.uid,clienteEmail:user.email,
    comprador:{nombres:'Prueba',apellidos:'Local',cedula:'12345678',email:user.email,nacimiento:'1990-01-05',telefono:'5550000',tipoDoc:'V'}};
  await db.doc('dealers/ali').set({estado:'aprobado'});
  await db.doc('cyc_perfiles/'+email).set({activo:true,modulos:['credito'],superadmin:false});
  for(const col of ['didit_accesos','didit_seguimiento','didit_centro']){
    await assertFails(getDoc(doc(cr,col+'/'+id)));
    await assertFails(setDoc(doc(cr,col+'/'+id),{paso:'Contactado'}));
  }
  const envio=doc(ali,path+'/d/envio'),kyc=doc(cr,path+'/d/kyc'),credito=doc(cr,path+'/d/credito');
  await assertFails(setDoc(doc(ali,path),{...exp,didit:{estado:'VERIFICADA'}}));
  await assertSucceeds(setDoc(doc(ali,path),exp));
  await assertFails(updateDoc(doc(cli,path),{'comprador.biometria':{estado:'VERIFICADA'}}));
  await assertFails(updateDoc(doc(ali,path),{didit:{estado:'VERIFICADA'}}));
  await assertFails(setDoc(envio,{estado:'ENVIADA'}));
  console.log('OK alta, campo protegido y bloqueo previo');
  let decision,posts=0;
  const fake=async(url,opts)=>{
    if(opts.method==='POST'){
      posts++;
      decision={...JSON.parse(opts.body),session_id:crypto.randomUUID(),environment:'live',status:'Not Started',url:'https://verify.didit.me/session/test',session_number:1};
    }
    return Response.json(decision);
  };
  const start=()=>iniciar(db,'test',id,user,false,fake);
  await start();await start();assert.equal(posts,1);
  const sid=decision.session_id;
  assert.equal(await vinculo(db,sid),id);
  const sync=()=>actualizar(db,'test',id,sid,fake);
  const venta=async()=>(await getDoc(doc(cli,path))).data();
  const estado=async()=> (await venta()).didit;
  await assertFails(getDoc(doc(ali,'didit_privado/'+id)));
  await assertFails(getDoc(doc(cli,'vta_didit/'+id)));
  await assertSucceeds(getDoc(doc(cr,'vta_didit/'+id)));
  await assertFails(updateDoc(doc(ali,path),{'comprador.cedula':'9999999'}));
  await assertSucceeds(updateDoc(doc(cli,path),{'comprador.ciudad':'Caracas'}));
  await assertFails(updateDoc(doc(cli,path),{'comprador.nacimiento':'2000-01-01'}));
  console.log('OK reanudación, acceso por rol y datos de identidad');
  decision.workflow_id=crypto.randomUUID();await assert.rejects(sync);decision.workflow_id=WORKFLOW;
  const check={status:'Approved'};
  Object.assign(decision,{status:'Approved',id_verifications:[{...check,document_number:'12345678',document_type:'Identity Card',issuing_state:'VEN',date_of_birth:'1990-01-05'}],
    liveness_checks:[check],face_matches:[check],phone_verifications:[check],ip_analyses:[check],aml_screenings:[{...check,total_hits:1}]});
  await sync();const {revision}=await estado();await sync();assert.equal((await estado()).revision,revision);
  assert.equal((await estado()).estado,'REVISION_MANUAL');
  assert.equal(JSON.stringify(await venta()).includes('verify.didit.me'),false);
  const k={estado:'COMPLETADO',por:email,revision},env={estado:'ENVIADA',revision};
  await assertFails(setDoc(envio,env));await assertFails(setDoc(kyc,k));
  await assertSucceeds(setDoc(kyc,{...k,ref:'QA',nota:'Prueba local'}));
  await assertSucceeds(setDoc(envio,env));await assertSucceeds(setDoc(credito,{estado:'EN_REVISION',revision}));
  console.log('OK aviso duplicado, control de coincidencias, veredicto y envío');
  decision.status='Declined';await sync();assert.equal((await estado()).estado,'RECHAZADA');
  await assertFails(setDoc(credito,{estado:'APROBADO',revision}));
  decision.status='Expired';await sync();await start();assert.equal(posts,2);
  assert.equal(await sync(),false);
  assert.equal((await estado()).estado,'SIN_INICIAR');
  console.log('OK revocación, vencimiento, sesión nueva y aviso antiguo');
} finally {await test.cleanup();await db.terminate()}
