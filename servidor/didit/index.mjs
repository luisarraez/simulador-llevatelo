import { onSchedule } from 'firebase-functions/v2/scheduler';
import { onRequest } from 'firebase-functions/v2/https';
import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import { defineSecret } from 'firebase-functions/params';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { leerSesiones,sincronizar, firmaValida, aplicarWebhook } from './logica.mjs';
import { iniciar, actualizar, vinculo } from './aliados.mjs';
import './vt-core.js';
import {ingresarCredito,conciliarIngresos} from './ingreso.mjs';
import {gestion,guardarWeb,idWeb,sincronizarWeb} from './informes.mjs';

const api = defineSecret('DIDIT_API_KEY');
const firma = defineSecret('DIDIT_WEBHOOK_SECRET');
initializeApp();
const db=getFirestore();
const runtime={region:'us-central1',secrets:[api],memory:'256MiB'};
const http={...runtime,timeoutSeconds:45,maxInstances:5,invoker:'public'};

const cors=['https://aliadosllevatelo.com','https://www.aliadosllevatelo.com',
  'https://llevatelo-aliados.web.app','https://llevatelo-aliados.firebaseapp.com'];
export const diditSesion = onRequest({...http,cors},async (req,res)=>{
  res.set('Cache-Control','private, no-store');
  if (req.method!=='POST') return res.sendStatus(405);
  const token=/^Bearer (.+)$/.exec(req.get('authorization') || '')?.[1];
  const user=token && await getAuth().verifyIdToken(token,true).catch(()=>null);
  if (!user) return res.status(401).json({error:'Vuelve a iniciar sesión.'});
  if (!req.is('application/json') || typeof req.body?.exp!=='string' || !['iniciar','consultar'].includes(req.body.accion))
    return res.sendStatus(400);
  try {
    res.json(await iniciar(db,api.value(),req.body.exp,user,req.body.accion==='consultar'));
  } catch(e) {
    if (e.http) return res.status(e.http).json({error:e.message});
    console.error('diditSesion', /^Didit HTTP \d+$/.test(e.message) ? e.message : 'No disponible');
    res.status(503).json({error:'No pudimos conectar con Didit. Reintenta en un minuto.'});
  }
});

export const diditGestion=onRequest({...http,cors,timeoutSeconds:60},async(req,res)=>{
  res.set('Cache-Control','private, no-store');
  res.set('X-Content-Type-Options','nosniff');
  if(req.method!=='POST') return res.sendStatus(405);
  const token=/^Bearer (.+)$/.exec(req.get('authorization')||'')?.[1];
  const user=token && await getAuth().verifyIdToken(token,true).catch(()=>null);
  if(!user) return res.status(401).json({error:'Vuelve a iniciar sesión.'});
  if(!req.is('application/json')||!req.body) return res.sendStatus(400);
  try {
    const result=await gestion(db,api.value(),user,req.body);
    if(!Buffer.isBuffer(result)) return res.json(result);
    res.set('Content-Disposition','attachment; filename="Didit.pdf"');
    res.type('application/pdf').send(result);
  } catch(e) {
    res.status(e.http||503).json({error:e.http?e.message:'No se pudo consultar Didit. Vuelve a intentarlo.'});
  }
});

export const diditEstados = onSchedule({...runtime,schedule:'every 30 minutes',timeZone:'America/Caracas',
  timeoutSeconds:300,maxInstances:1,retryCount:0},async ()=>{
  let fallos=0;
  try {await conciliarIngresos(db)} catch {fallos++}
  await sincronizar(api.value(),db,{conciliar:async s=>{
    try {
      const id=await vinculo(db,s.session_id);
      if (!id) return;
      s.exp=id;
      const prev=(await db.collection('vta_didit').doc(id).get()).data();
      if (!prev?.incidencias || prev?.resultado!==s.status || ['INCOMPLETA','EN_REVISION','REVISION_AML'].includes(prev?.estado) ||
          (s.additional_details?.aml?.total_hits!=null && s.additional_details.aml.total_hits!==prev?.coincidencias))
        await actualizar(db,api.value(),id,s.session_id);
    } catch { fallos++; }
  }});
  if (fallos) throw new Error('Pendientes de conciliación Didit: '+fallos);
});

export const diditWebhook = onRequest({...http,secrets:[api,firma]},async (req,res)=>{
  if (req.method!=='POST') return res.sendStatus(405);
  if (!firmaValida(req.rawBody,req.headers,firma.value())) return res.sendStatus(401);
  const p=req.body;
  if (!p?.session_id || !p.status || String(p.vendor_data||'').startsWith('aml-centro:')) return res.sendStatus(204);
  try {
    const id=await vinculo(db,p.session_id);
    if (id) await actualizar(db,api.value(),id,p.session_id);
    else if (String(p.vendor_data || '').startsWith('aliados:')) return res.sendStatus(503);
    await aplicarWebhook({...p,expVta:id},db);
    if (!id && idWeb(p.vendor_data)) {
      try {await guardarWeb(db,api.value(),p,fetch,true)}
      catch {console.warn('Registro directo pendiente de conciliación');}
    }
    res.json({ok:true});
  } catch { console.error('No se pudo procesar el aviso de Didit'); res.sendStatus(503); }
});

// La bandeja del Centro se actualiza sin depender de las importaciones históricas.
export const diditRegistro=onSchedule({...runtime,schedule:'every 15 minutes',timeZone:'America/Caracas',
  timeoutSeconds:480,maxInstances:1,retryCount:0},async()=>{
  const key=api.value();
  await sincronizarWeb(db,key,await leerSesiones(key));
});

// Recalcular al cambiar la solicitud, al completar Didit o al cargar recaudos.
// No hace llamadas a Didit, no consulta el registro directo ni Dashmin.
const ingresoOpts={region:'us-central1',memory:'256MiB',timeoutSeconds:60,retry:false,maxInstances:5};
export const ingresoCreditoExp=onDocumentWritten({...ingresoOpts,document:'vta_exp/{id}'},async e=>{
  if(e.data?.after.exists && e.data.after.data()?.didit?.estado==='VERIFICADA')await ingresarCredito(db,e.params.id);
});
export const ingresoCreditoRecaudos=onDocumentWritten({...ingresoOpts,document:'vta_exp/{id}/{grupo}/{doc}'},async e=>{
  if(['docs','firmas'].includes(e.params.grupo))await ingresarCredito(db,e.params.id);
});
