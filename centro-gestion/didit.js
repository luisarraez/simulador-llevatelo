(function(){
'use strict';
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const segmentos={aprobado:'Aprobados',rechazado:'Rechazados',adicional:'Verificación adicional',pendiente:'Por completar'};
const nombres={id_verifications:'Documento',liveness_checks:'Prueba de vida',face_matches:'Coincidencia facial',
  phone_verifications:'Teléfono',aml_screenings:'Listas AML',ip_analyses:'Análisis de IP',session:'Sesión',
  front_image_quality_score:'Calidad del anverso',back_image_quality_score:'Calidad del reverso',face_quality:'Calidad facial',
  review_threshold:'Umbral de revisión',decline_threshold:'Umbral de rechazo',focus_score:'Enfoque',
  yolo_prob:'Probabilidad YOLO',convnext_prob:'Probabilidad ConvNeXt',ensemble_prob:'Probabilidad combinada',time_ms:'Tiempo (ms)',
  VERIFICADA:'Verificada',RECHAZADA:'Rechazada',EN_REVISION:'En revisión',REVISION_MANUAL:'Revisión manual',
  REVISAR_DOCUMENTO:'Revisar documento',INCOMPLETA:'Controles incompletos',VENCIDA:'Vencida',
  brightness_score:'Iluminación',resolution_score:'Resolución',model_quality:'Calidad del modelo',overall_score:'Calidad general',
  face_coverage:'Cobertura',eyes:'Ojos',mouth:'Boca',face:'Rostro',visibility_score:'Visibilidad',score:'Puntuación',
  document_liveness:'Autenticidad',printed_copy:'Copia impresa',screen_replay:'Reproducción en pantalla',
  portrait_replace:'Sustitución de foto',matches:'Coincidencias',confidence:'Confianza',total_hits:'Coincidencias AML',
  Approved:'Aprobada',Declined:'Rechazada','In Review':'En revisión','Kyc Expired':'Documento vencido',
  DUPLICATED_IP_ADDRESS:'Dirección IP repetida',DUPLICATED_DEVICE_FINGERPRINT:'Dispositivo repetido',DUPLICATED_USER:'Posible usuario duplicado'};
const traducir=k=>Object.hasOwn(nombres,k)?nombres[k]:String(k||'').replaceAll('_',' ');
const etiqueta=r=>r.split('.').map(k=>/^\d+$/.test(k)?'#'+k:traducir(k)).join(' · ');
const formato=new Intl.DateTimeFormat('es-VE',{timeZone:'America/Caracas',dateStyle:'medium',timeStyle:'short'});
const fecha=x=>x&&!isNaN(Date.parse(x))?formato.format(new Date(x)):'';
const esWeb=id=>id.startsWith('WEB-');
async function api(accion,id,paso) {
  if(accion!=='ventas'&&accion!=='seguimiento')return consultar(accion,id,paso);
  const control=new AbortController();
  const timer=setTimeout(()=>control.abort(),20000);
  try{return await consultar(accion,id,paso,control.signal)}
  catch(e){
    if(control.signal.aborted)throw Error('La consulta tardó demasiado. Pulsa Actualizar para reintentar.');
    if(e instanceof TypeError)throw Error('No se pudo conectar con el servicio de solicitudes. Revisa tu conexión y pulsa Actualizar.');
    throw e;
  }finally{clearTimeout(timer)}
}
async function consultar(accion,id,paso,signal) {
  const u=firebase.auth().currentUser;
  if(!u) throw Error('Vuelve a iniciar sesión.');
  const r=await fetch('https://us-central1-llevatelo-aliados.cloudfunctions.net/diditGestion',{
    signal,method:'POST',redirect:'error',cache:'no-store',headers:{Authorization:'Bearer '+await u.getIdToken(),'Content-Type':'application/json'},
    body:JSON.stringify({accion,id,paso,equipo:localStorage.getItem('cyc_dev')})});
  if(firebase.auth().currentUser?.uid!==u.uid)throw Error('La sesión ha cambiado.');
  if(!r.ok)throw Error((await r.json().catch(()=>({}))).error||'No se pudo realizar la consulta.');
  if(accion!=='pdf'){
    const datos=await r.json();
    if(firebase.auth().currentUser?.uid!==u.uid)throw Error('La sesión ha cambiado.');
    return datos;
  }
  if(!r.headers.get('content-type')?.startsWith('application/pdf'))throw Error('Didit no entregó un PDF válido.');
  const pdf=await r.blob();
  if(firebase.auth().currentUser?.uid!==u.uid)throw Error('La sesión ha cambiado.');
  const url=URL.createObjectURL(pdf),a=document.createElement('a');
  a.href=url;a.download='Didit-'+id+'.pdf';document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
}
function detalle(d) {
  const avisos=d.avisos.map(a=>`<div class="kaviso"><b>${esc(nombres[a.codigo]||a.titulo||traducir(a.codigo)||'Advertencia')}</b>
    <div>${esc([etiqueta(a.ruta),a.nivel,a.codigo].filter(Boolean).join(' · '))}</div>
    ${a.detalle?`<p>${esc(a.detalle)}</p>`:''}</div>`).join('');
  const puntos=d.puntos.map(x=>`<div><dt title="${esc(x.ruta)}">${esc(etiqueta(x.ruta))}</dt><dd>${esc(x.valor)}${/^(face_matches|liveness_checks)\.\d+\.score$/.test(x.ruta)&&!String(x.valor).includes('%')?' %':''}</dd></div>`).join('');
  return `<div class="kdetalle"><h3>Didit · Sesión ${esc(d.numero||'—')} · ${esc(traducir(d.estado))}</h3>
    <div class="ktools">${d.controles.map(x=>`<span class="ktag">${esc(etiqueta(x.ruta))} · ${esc(traducir(x.estado))}</span>`).join('')}</div>
    <h4>Advertencias (${d.avisos.length})</h4>${avisos||'<p class="kmeta">Didit no reportó advertencias.</p>'}
    <h4 style="margin-top:14px">Puntuaciones y métricas (${d.puntos.length})</h4>
    <p class="kmeta">Valores originales de cada control. Una coincidencia AML requiere revisión individual.</p>
    ${puntos?`<dl class="kgrid">${puntos}</dl>`:'<p>Didit aún no entregó puntuaciones.</p>'}
    ${d.disponible?'':'<p>El informe PDF aún no está disponible.</p>'}</div>`;
}
function informe(id) {
  return `<div class="ky" data-kid="${esc(id)}"><div class="kmini">
    <button type="button" data-kdo="detalle" aria-expanded="false">Puntuaciones y advertencias</button>
    <button type="button" data-kdo="pdf" class="kp">Descargar PDF de Didit</button>
    </div><div class="kerr" role="alert"></div><div class="kpanel" aria-live="polite"></div></div>`;
}
function comercial(x) {
  let tel=String(x.telefono||'').replace(/\D/g,'');
  if(/^0\d{10}$/.test(tel))tel='58'+tel.slice(1);
  else if(/^4\d{9}$/.test(tel))tel='58'+tel;
  return `<div data-kid="${esc(x.id)}">
    <div class="kmeta">${esc([x.telefono,x.correo].filter(Boolean).join(' · ')||'Sin contacto disponible')}</div>
    <div class="ktools">${tel.length>=8?`<a class="ka" target="_blank" rel="noreferrer" href="https://wa.me/${tel}">WhatsApp</a>`:''}
    <select aria-label="Resultado del seguimiento"><option>Contactado</option><option>Sin respuesta</option><option>Volver a llamar</option></select>
    <button type="button" class="kp" data-kdo="gestionar">Registrar seguimiento</button></div>
    <div class="kmeta" role="status">${esc(x.paso?x.paso+' · '+fecha(x.fecha):'Sin seguimiento registrado')}</div>
    <div class="kerr" role="alert"></div></div>`;
}
document.addEventListener('click',async ev=>{
  const b=ev.target.closest('button[data-kdo]');
  if(!b)return;
  const box=b.closest('[data-kid]'),id=box.dataset.kid,act=b.dataset.kdo,err=box.querySelector('.kerr'),body=box.querySelector('.kpanel');
  if(act==='detalle'&&b.getAttribute('aria-expanded')==='true'){
    b.setAttribute('aria-expanded','false');b.textContent='Puntuaciones y advertencias';body.replaceChildren();return;
  }
  const orig=b.textContent;
  b.disabled=true;b.textContent='Consultando…';err.textContent='';
  try{
    const result=await api(act,id,box.querySelector('select')?.value);
    if(act==='detalle'){
      body.innerHTML=detalle(result);b.setAttribute('aria-expanded','true');
      box.querySelector('[data-kdo="pdf"]').hidden=!result.disponible;
    }
    if(act==='gestionar')box.querySelector('[role="status"]').textContent=result.paso+' · '+fecha(result.en);
  }catch(e){err.textContent=e.message||'Intenta de nuevo.'}
  finally{b.disabled=false;b.textContent=b.getAttribute('aria-expanded')==='true'?'Ocultar detalle':orig}
});
function montar(root,role,abrir) {
  if(root.firstElementChild?.dataset.kyrole===role)return;
  const com=role==='comercial', el=document.createElement('section');
  el.className='ky';el.dataset.kyrole=role;
  root.replaceChildren(el);
  el.innerHTML=`<header><div><h2>${com?'Solicitudes por completar':'Solicitudes · Identidad'}</h2>
    <p class="kmeta">${com?'Contacta al cliente para completar los pasos pendientes.':'La clasificación de identidad es independiente del financiamiento.'}</p></div>
    <button type="button" data-kr>Actualizar</button></header>
    <div class="ktools" data-kf></div>
    <div class="ktools"><input type="search" placeholder="Buscar por nombre o expediente" aria-label="Buscar expediente">
    <select aria-label="Canal"><option value="">Todos los canales</option><option value="web">Registro directo</option><option value="lv">Aliados</option></select></div>
    <p class="kmeta" role="status" data-ks></p><div data-kl></div>`;
  const input=el.querySelector('input'),canal=el.querySelector('select'),list=el.querySelector('[data-kl]'),filtros=el.querySelector('[data-kf]'),status=el.querySelector('[data-ks]');
  let rows=[],f='',leido='';
  function pintar(){
    const q=input.value.trim().toLowerCase();
    const grupo=rows.filter(x=>(!canal.value||(esWeb(x.id)?'web':'lv')===canal.value)&&[x.nombre,x.id,x.numero].join(' ').toLowerCase().includes(q));
    filtros.innerHTML=(com?['pendiente']:['','aprobado','rechazado','adicional']).map(k=>`<button type="button" data-kg="${k}" aria-pressed="${com||f===k}">${segmentos[k]||'Todos'} · ${grupo.filter(x=>!k||x.segmento===k).length}</button>`).join('');
    const xs=grupo.filter(x=>!f||f===x.segmento);
    status.textContent=leido?xs.length+' expedientes · Consulta del '+leido:'';
    list.innerHTML=xs.map(x=>`<article class="krow"><div class="kline"><div>
      <h3>${esc(x.nombre||x.id)}</h3><div class="kmeta">${esWeb(x.id)?'Registro directo':'Aliados'} · ${esc(x.id)}${x.numero?' · S-'+esc(String(x.numero).padStart(4,'0')):''} · ${esc(fecha(x.actualizado))}</div></div>
      <span class="ktag ${esc(x.segmento)}">${esc(segmentos[x.segmento])}</span></div>
      <p>${(x.estado?"<b>Didit · "+esc(traducir(x.estado))+"</b> · ":"")+esc(x.motivos.join(' · '))}</p>
      ${com?comercial(x):`<div class="ktools">${role==='credito'&&!esWeb(x.id)?`<button type="button" data-klv="${esc(x.id)}">Abrir expediente</button>`:''}
      ${x.sesion?informe(x.id):'<span class="kmeta">Sin sesión asociada</span>'}</div>`}</article>`).join('')||'<div class="krow">No hay solicitudes en este grupo.</div>';
  }
  async function cargar(){
    const btn=el.querySelector('[data-kr]');btn.disabled=true;status.textContent='Consultando expedientes…';
    try{rows=(await api(com?'seguimiento':'ventas')).lista;leido=fecha(new Date().toISOString());pintar()}
    catch(e){rows=[];leido='';list.replaceChildren();filtros.replaceChildren();status.textContent=e.message}
    finally{btn.disabled=false}
  }
  input.oninput=canal.onchange=()=>{if(leido)pintar()};
  el.onclick=e=>{
    const b=e.target.closest('button');if(!b)return;
    if(b.hasAttribute('data-kg')){f=b.dataset.kg;pintar()}
    if(b.hasAttribute('data-kr'))cargar();
    if(b.dataset.klv)abrir(b.dataset.klv);
  };
  cargar();
}
window.CentroDidit={montar,informe,ids:async()=>new Set((await api('ventas')).lista.map(x=>x.id))};
})();
