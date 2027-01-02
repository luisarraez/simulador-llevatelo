// Tarea administrativa puntual. Nunca se ejecuta en un webhook ni desde el navegador.
// Por defecto solo valida. El operador suministra una lista cerrada de sesiones y un límite.
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {normalizarClave} from './didit/logica.mjs';
import {WORKFLOW} from './didit/aliados.mjs';
import {huella,identidad,referencia,tieneAML,conteoAml} from './didit/aml.mjs';
import {idWeb,rutaWeb,extraer,rutaConAml} from './didit/informes.mjs';
const require=createRequire(new URL('./didit/package.json',import.meta.url));
const {initializeApp}=require('firebase-admin/app'),{getFirestore}=require('firebase-admin/firestore');
const projectId='llevatelo-aliados';
const db=getFirestore(initializeApp({projectId}));
const [archivo,limite='0']=process.argv.slice(2);
const max=Number(limite);
const lote=JSON.parse(readFileSync(archivo,'utf8'));
const uuid=/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;
if(!Array.isArray(lote)||lote.length>97||new Set(lote).size!==lote.length||!lote.every(x=>uuid.test(x))||
 !Number.isSafeInteger(max)||max<0||max>lote.length)throw Error('Lote inválido');
const key=normalizarClave(execFileSync('gcloud',['secrets','versions','access','latest','--secret=DIDIT_API_KEY','--project='+projectId],{encoding:'utf8'}));
const rows=await db.collection('didit_centro').select('sid','origenConfirmado','estado','vendor','motivos','segmento').get();
const map=new Map(rows.docs.filter(x=>x.get('origenConfirmado')).map(x=>[x.get('sid'),x]));
let escritos=0,previos=0,pendientes=0,omitidos=0;
const totales={};
async function procesar(sid){
  const snap=map.get(sid);
  if(!snap){omitidos++;return}
  const ref=snap.ref,anexo=ref.collection('aml').doc(sid);
  if((await anexo.get()).exists){previos++;return}
  if(!snap.get('motivos')?.includes('Sin resultado AML')||snap.get('segmento')!=='adicional'){omitidos++;return}
  const headers={'x-api-key':key,accept:'application/json'};
  const r=await fetch('https://verification.didit.me/v3/session/'+sid+'/decision/',{headers,redirect:'error',signal:AbortSignal.timeout(25000)});
  if(!r.ok)throw Error('Lectura HTTP '+r.status);
  const d=await r.json();
  if(d.session_id!==sid||d.environment!=='live'||d.workflow_id!==WORKFLOW||d.vendor_data!==snap.get('vendor')||
     idWeb(d.vendor_data)!==ref.id||new URL(d.callback).origin!=='https://cliente.llevatelo.com.ve'||
     !rutaWeb(d).motivos.includes('Sin resultado AML')||tieneAML(d)){omitidos++;return}
  const persona=identidad(d);
  if(persona.full_name.length<2||!persona.document_number||d.id_verifications?.length!==1||
    (persona.date_of_birth&&!/^\d{4}-\d{2}-\d{2}$/.test(persona.date_of_birth))){omitidos++;return}
  const vendor_data=referencia(sid);
  const body={...persona,entity_type:'person',vendor_data,save_api_request:true,include_ongoing_monitoring:false,
    aml_score_approve_threshold:80,aml_score_review_threshold:100,aml_match_score_threshold:93,
    aml_name_weight:60,aml_dob_weight:25,aml_country_weight:15};
  if(!max){pendientes++;return}
  const actual=(await ref.get()).data();
  if(actual?.sid!==sid||actual.vendor!==d.vendor_data||!actual.origenConfirmado||actual.segmento!=='adicional'||
     !actual.motivos.includes('Sin resultado AML')){omitidos++;return}
  const resp=await fetch('https://verification.didit.me/v3/aml/',{method:'POST',redirect:'error',
    headers:{...headers,'Content-Type':'application/json','Idempotency-Key':'centro-aml-v1-'+sid},
    body:JSON.stringify(body),signal:AbortSignal.timeout(90000)});
  if(!resp.ok)throw Error('AML HTTP '+resp.status);
  const j=await resp.json(),a=j.aml;
  if(!uuid.test(j.request_id)||j.vendor_data!==vendor_data||!a||!Number.isInteger(a.total_hits)||a.total_hits<0||
     !['Approved','Declined','In Review'].includes(a.status))throw Error('Respuesta sin confirmar');
  const avisos=extraer({aml_screenings:[a]}).avisos;
  const aml={abiertas:conteoAml(a),status:a.status,total_hits:Math.max(a.total_hits,a.hits?.length||0),score:a.score??null,
    warnings:avisos.map(x=>({risk:x.codigo,log_type:x.nivel})),hits:(a.hits||[]).map(h=>({match_score:h.match_score??null,risk_score:h.risk_score??null}))};
  const info={sid,origen:vendor_data,requestId:j.request_id,fecha:j.created_at||new Date().toISOString(),
    huella:huella(d),sinNacimiento:!persona.date_of_birth,aml};
  await db.runTransaction(async t=>{
    const w=(await t.get(ref)).data();
    if((await t.get(anexo)).exists)return;
    t.create(anexo,info);
    if(w?.sid===sid&&w.vendor===d.vendor_data&&w.origenConfirmado&&w.estado===d.status&&w.motivos.includes('Sin resultado AML'))
      t.update(ref,{...rutaConAml(d,info),actualizadoMs:Date.now(),comprobado:false});
  });
  escritos++;
  totales[a.status]=(totales[a.status]||0)+1;
}
for(const sid of lote){
  try{await procesar(sid)}catch(e){
    console.error(/^(Lectura|AML) HTTP \d+$|^Respuesta sin confirmar$/.test(e.message)?e.message:'Error controlado '+(e.code||e.name));
    process.exitCode=1;break
  }
  if(max&&escritos>=max)break;
  if(escritos&&escritos%10===0)console.log('Guardados',escritos);
}
console.log({escritos,previos,pendientes,omitidos,totales});
