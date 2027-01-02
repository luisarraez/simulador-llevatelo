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
  Approved:'Aprobada',Declined:'Rechazada','In Review':'En revisión','Kyc Expired':'Documento vencido'};
// Traducciones locales por código. Los originales quedan disponibles para auditoría.
const avisosEs={
  DOCUMENT_SIDES_MISMATCH:["Las caras del documento no coinciden","El frente y el reverso no corresponden al formato esperado o presentan datos inconsistentes. Verifica que ambas fotos sean del mismo documento."],
  PORTRAIT_IMAGE_NOT_DETECTED:["No se detectó la foto del titular","Didit no pudo identificar o procesar el rostro en el documento. La foto puede estar borrosa o el documento mal colocado."],
  COULD_NOT_DETECT_DOCUMENT_TYPE:["No se pudo identificar el tipo de documento","La imagen puede tener poca calidad o corresponder a un tipo de documento que el sistema no admite."],
  IMAGE_TOO_BLURRY:["La imagen del documento está demasiado borrosa","No se pueden leer los datos con suficiente precisión. Solicita una nueva foto bien enfocada."],
  NO_REFERENCE_IMAGE:["Falta una imagen para comparar los rostros","Didit no pudo realizar la comparación facial. Verifica que estén disponibles la foto del documento y la del solicitante."],
  COULD_NOT_PERFORM_AML_SCREENING:["No se pudo realizar la consulta en listas de prevención de lavado de dinero (AML)","Didit no pudo obtener o procesar los datos de identidad necesarios. Revisa el nombre completo, la fecha de nacimiento, el país emisor y el número del documento para continuar la consulta."],
  POSSIBLE_MATCH_FOUND:["Posible coincidencia en listas AML","Verifica los datos del titular y de la coincidencia antes de sacar conclusiones. El resultado por sí solo no confirma que sea la misma persona."],
  DOCUMENT_NOT_SUPPORTED_FOR_APPLICATION:["Documento no admitido","Este tipo de documento o su país emisor no está habilitado para esta verificación."],
  SCREEN_CAPTURE_DETECTED:["Posible foto de una pantalla","La imagen presenta señales de reproducción en una pantalla. Revisa la captura del documento original."],
  PRINTED_COPY_DETECTED:["Posible copia impresa","La imagen presenta indicios de que se fotografió una reproducción en papel."],
  LOW_FRONT_CAMERA_FACE_MATCH_SIMILARITY:["Baja similitud con la cámara frontal","La imagen tomada durante la captura tiene poca similitud con la foto del documento."],
  FRONT_SIDE_UPLOADED_WHEN_BACK_EXPECTED:["Se recibió el frente en lugar del reverso","Es necesario fotografiar la parte posterior del documento."],
  DOCUMENT_EXPIRED:["Documento vencido","La fecha de vencimiento ya pasó. Revisa la vigencia del documento presentado."],
  ID_DOCUMENT_IN_BLOCKLIST:["Documento en la lista de bloqueo"],
  FRONT_CAMERA_FACE_IN_BLOCKLIST:["Rostro de la cámara frontal en la lista de bloqueo"],
  AGE_BELOW_MINIMUM:["Edad inferior al mínimo configurado"],
  AGE_NOT_DETECTED:["No se pudo determinar la edad"],
  MINIMUM_AGE_NOT_MET:["No se cumple la edad mínima configurada"],
  MAXIMUM_AGE_EXCEEDED:["Se supera la edad máxima configurada"],
  PORTRAIT_MANIPULATION_DETECTED:["Posible alteración de la fotografía del documento","La verificación detectó indicios de edición o sustitución del retrato."],
  PUBLIC_DOCUMENT_IMAGE_DETECTED:["Posible imagen de documento de acceso público"],
  SPECIMEN_DOCUMENT_DETECTED:["Posible documento de muestra"],
  DOCUMENT_LIVENESS_NOT_COMPUTED:["No se pudo comprobar la autenticidad del documento","La captura no produjo un resultado válido para esta comprobación."],
  MRZ_VALIDATION_FAILED:["No se pudo validar la zona de lectura mecánica del documento"],
  MRZ_NOT_DETECTED:["No se detectó la zona de lectura mecánica del documento"],
  DATA_INCONSISTENT:["Datos inconsistentes en el documento","Comprueba que los datos coincidan en todas las secciones del documento."],
  MRZ_AND_DATA_EXTRACTED_FROM_OCR_NOT_SAME:["Los datos impresos difieren de la zona de lectura mecánica"],
  DOCUMENT_NAME_DIFFERENT_FROM_OTHER_APPROVED_DOCUMENTS:["El nombre difiere del de otros documentos aprobados"],
  EXPIRATION_DATE_NOT_DETECTED:["No se pudo leer la fecha de vencimiento"],
  CRITICAL_FIELD_OCCLUSION_DETECTED:["Hay datos esenciales del documento cubiertos"],
  DOCUMENT_NUMBER_FORMAT_MISMATCH:["El número del documento no tiene el formato esperado"],
  PERSONAL_NUMBER_FORMAT_MISMATCH:["El número de identificación personal no tiene el formato esperado"],
  POSSIBLE_DUPLICATED_USER:["Posible registro duplicado","Se detectaron similitudes con otro registro. Revisa si corresponden a la misma persona."],
  DUPLICATED_USER:["Usuario repetido","El sistema encontró otro registro asociado a este usuario."],
  QR_NOT_DETECTED:["No se detectó el código QR"],
  BARCODE_NOT_DETECTED:["No se detectó el código de barras"],
  QR_VALIDATION_FAILED:["No se pudo validar el código QR"],
  BARCODE_VALIDATION_FAILED:["No se pudo validar el código de barras"],
  ID_VERIFICATION_DATA_MISMATCH_BETWEEN_DOCUMENTS:["Los datos difieren entre los documentos presentados"],
  INVALID_DATE:["Se encontró una fecha inválida"],
  COULD_NOT_RECOGNIZE_DOCUMENT:["No se pudo reconocer el documento"],
  DOCUMENT_NUMBER_NOT_DETECTED:["No se pudo leer el número del documento"],
  NAME_NOT_DETECTED:["No se pudo leer el nombre del titular"],
  DATE_OF_BIRTH_NOT_DETECTED:["No se pudo leer la fecha de nacimiento"],
  FULL_NAME_MISMATCH_WITH_PROVIDED:["El nombre completo difiere del registrado"],
  GENDER_MISMATCH_WITH_PROVIDED:["El género difiere del registrado"],
  DOB_MISMATCH_WITH_PROVIDED:["La fecha de nacimiento difiere de la registrada"],
  COUNTRY_MISMATCH_WITH_PROVIDED:["El país difiere del registrado"],
  NATIONALITY_MISMATCH_WITH_PROVIDED:["La nacionalidad difiere de la registrada"],
  IDENTIFICATION_NUMBER_MISMATCH_WITH_PROVIDED:["El número de identificación difiere del registrado"],
  UNPARSED_ADDRESS:["No se pudo interpretar la dirección"],
  IMAGE_TOO_DARK:["La imagen está demasiado oscura","Solicita una foto con luz suficiente y uniforme."],
  IMAGE_TOO_BRIGHT:["La imagen tiene demasiada luz","Evita el reflejo del flash y la luz directa sobre el documento."],
  DOCUMENT_NOT_FULLY_VISIBLE:["El documento no se ve completo","Deben verse las cuatro esquinas y todos los datos del documento."],
  DOCUMENT_HAS_NO_PORTRAIT:["El documento no incluye fotografía del titular"],
  FRONT_CAMERA_DUPLICATED_FACE:["El rostro de la cámara frontal aparece en otro registro"],
  POSSIBLE_FRONT_CAMERA_DUPLICATED_FACE:["Posible rostro repetido en la captura frontal"],
  FRONT_CAMERA_DUPLICATED_FACE_NAME_MISMATCH:["Rostro repetido con un nombre diferente en la captura frontal"],
  FRONT_CAMERA_DUPLICATED_FACE_DOCUMENT_MISMATCH:["Rostro repetido con un documento diferente en la captura frontal"],
  SELFIE_MATCH_NOT_COMPUTED:["No se pudo comparar la foto del solicitante"],
  POSSIBLE_FRONT_CAMERA_FACE_IN_BLOCKLIST:["Posible coincidencia de la captura frontal con la lista de bloqueo"],
  BARCODE_SIGNATURE_INVALID:["La firma del código de barras no es válida"],
  DOCUMENT_BACK_SIDE_NOT_AVAILABLE:["Falta el reverso del documento"],
  FRONT_CAMERA_CAPTURED_DOCUMENT:["Documento fotografiado con la cámara frontal"],
  DOCUMENT_SELFIE_FACE_SEARCH_UNAVAILABLE:["No se pudo realizar la búsqueda facial durante la captura del documento"],
  IMAGE_RESOLUTION_TOO_LOW:["La resolución de la imagen es insuficiente"],
  IMAGE_QUALITY_TOO_LOW:["La calidad de la imagen es insuficiente"],
  DOCUMENT_OCCLUSION_DETECTED:["Una parte del documento está cubierta"],
  ID_DOCUMENT_IN_ALLOWLIST:["Documento en la lista de permitidos"],
  INJECTION_ATTACK_DETECTED:["Se detectó una sustitución de la señal de la cámara"],
  FRAME_INJECTION_SUSPECTED:["Posible inserción de imágenes en la señal de la cámara"],
  SCREEN_CAPTURE_DURING_CAPTURE:["Se detectó una captura de pantalla durante la verificación"],
  DEVICE_ROOTED_OR_JAILBROKEN:["El dispositivo presenta indicios de modificación del sistema"],
  DEVICE_APP_TAMPERED:["Posible alteración de la aplicación"],
  LOW_LIVENESS_SCORE:["Puntuación baja en la prueba de vida","La captura no alcanzó el nivel requerido para confirmar la presencia de una persona real."],
  LOW_FACE_QUALITY:["Calidad facial insuficiente","La imagen del rostro tiene poca calidad para la verificación biométrica."],
  NO_FACE_DETECTED:["No se detectó un rostro","La captura no permitió localizar una cara para realizar la prueba de vida."],
  LIVENESS_FACE_ATTACK:["Indicios de suplantación en la prueba de vida"],
  FACE_IN_BLOCKLIST:["Rostro en la lista de bloqueo"],
  DUPLICATED_FACE:["Rostro repetido","Didit encontró un rostro coincidente en otra verificación."],
  POSSIBLE_DUPLICATED_FACE:["Posible rostro repetido","Se detectó una similitud con el rostro de otra verificación."],
  DUPLICATED_FACE_NAME_MISMATCH:["El mismo rostro aparece con nombres distintos"],
  FACE_MATCHES_LIVENESS_ATTACK:["Similitud con un rostro asociado a una posible suplantación previa"],
  POSSIBLE_FACE_IN_BLOCKLIST:["Posible coincidencia facial con la lista de bloqueo"],
  MULTIPLE_FACES_DETECTED:["Se detectaron varios rostros en la imagen"],
  LOW_FACE_LUMINANCE:["Iluminación insuficiente del rostro"],
  HIGH_FACE_LUMINANCE:["Iluminación excesiva del rostro"],
  MAX_ATTEMPTS_REACHED:["Se agotaron los intentos permitidos"],
  VIRTUAL_CAMERA_DETECTED:["Se detectó una cámara virtual"],
  EXTERNAL_CAPTURE_DEVICE_DETECTED:["Se detectó un dispositivo externo de captura"],
  DEVICE_EMULATOR_DETECTED:["Se detectó un emulador de dispositivo"],
  LIVENESS_VIDEO_ANOMALY:["Anomalía en el video de la prueba de vida"],
  FACE_IN_ALLOWLIST:["Rostro en la lista de permitidos"],
  POSSIBLE_FACE_IN_ALLOWLIST:["Posible coincidencia facial con la lista de permitidos"],
  DUPLICATED_FACE_DOCUMENT_MISMATCH:["El mismo rostro aparece con documentos diferentes"],
  FACE_MATCH_NOT_COMPUTED:["No se pudo calcular la coincidencia facial","No se obtuvo una puntuación válida para comparar los rostros."],
  LOW_FACE_MATCH_SIMILARITY:["Baja coincidencia facial","La similitud entre el rostro del solicitante y la imagen de referencia quedó por debajo del nivel requerido para aprobar el control."],
  NO_FACE_IN_SELFIE:["No se detectó un rostro en la foto del solicitante"],
  FACE_MATCH_MAX_ATTEMPTS_EXCEEDED:["Se agotaron los intentos de comparación facial"],
  DUPLICATED_DEVICE_FINGERPRINT:["Dispositivo repetido","El mismo dispositivo aparece en otras verificaciones. Puede tratarse de un equipo compartido."],
  DEVICE_RECOVERED_HIGH_CONFIDENCE:["Dispositivo reconocido con alta confianza"],
  PRIVATE_NETWORK_DETECTED:["Se detectó una red privada","La conexión puede utilizar una red privada virtual (VPN) u otro servicio que oculte su origen."],
  COUNTRY_FROM_DOCUMENT_DOES_NOT_MATCH_COUNTRY_FROM_IP:["El país del documento difiere del país de conexión"],
  EXPECTED_IP_ADDRESS_MISMATCH:["La dirección IP difiere de la esperada"],
  IP_ADDRESS_IN_BLOCKLIST:["Dirección IP en la lista de bloqueo"],
  DEVICE_FINGERPRINT_IN_BLOCKLIST:["Dispositivo en la lista de bloqueo"],
  IP_ADDRESS_IN_ALLOWLIST:["Dirección IP en la lista de permitidos"],
  DEVICE_FINGERPRINT_IN_ALLOWLIST:["Dispositivo en la lista de permitidos"],
  DUPLICATED_IP_ADDRESS:["Dirección IP repetida","La misma dirección de conexión se utilizó en otras verificaciones. Puede tratarse de una red compartida."],
  DEVICE_LINKED_TO_LIVENESS_ATTACK:["Dispositivo asociado a un intento previo de suplantación"],
  DEVICE_MODEL_INCONSISTENT:["Datos inconsistentes sobre el modelo del dispositivo"],
  IP_LOCATION_NOT_ALLOWED:["Ubicación de la conexión fuera de la zona permitida"],
  DEVICE_RUNTIME_HOOKING_DETECTED:["Posible intervención del software durante la verificación"],
  DEVICE_DEBUGGER_ATTACHED:["Se detectó una herramienta de depuración en el dispositivo"],
  AUTOMATION_FRAMEWORK_DETECTED:["Se detectó una herramienta de automatización"],
  DEVICE_INTEGRITY_SIGNALS_MISSING:["Faltan datos de integridad del dispositivo"],
  HIGH_RISK_PHONE_NUMBER:["Número de teléfono de alto riesgo"],
  VOIP_NUMBER_DETECTED:["Número de telefonía por internet"],
  DISPOSABLE_NUMBER_DETECTED:["Número de teléfono temporal"],
  VERIFICATION_CODE_ATTEMPTS_EXCEEDED:["Se agotaron los intentos para validar el código"],
  PHONE_NUMBER_IN_BLOCKLIST:["Número de teléfono en la lista de bloqueo"],
  DUPLICATED_PHONE_NUMBER:["Teléfono repetido","El número de teléfono figura en otra verificación."],
  PHONE_NUMBER_IN_ALLOWLIST:["Número de teléfono en la lista de permitidos"]
};
Object.assign(nombres,{
  front_image_camera_front_face_match_score:'Similitud facial al capturar el frente',back_image_camera_front_face_match_score:'Similitud facial al capturar el reverso',
  similarity_percentage:'Porcentaje de similitud',score_breakdown:'Desglose de la puntuación',distance_from_id_document:'Distancia respecto al documento',
  distance_from_poa_document:'Distancia respecto al comprobante de domicilio',distance_from_ip:'Distancia respecto a la IP',recovery_similarity:'Similitud con el dispositivo anterior',
  accuracy_confidence:'Confianza en la precisión',ip_distance_km:'Distancia respecto a la IP (km)',ip_distance_uncertainty_km:'Margen de error de la distancia por IP (km)',
  document_distance_km:'Distancia respecto al documento (km)',name_match_score_expected_details:'Similitud con el nombre registrado',
  name_match_score_id_verification:'Similitud con el nombre del documento',name:'Nombre',date_of_birth:'Fecha de nacimiento',country:'País',
  'KYC Expired':'Documento vencido','Not Started':'Sin iniciar','In Progress':'En curso',
  Expired:'Vencida',Abandoned:'Abandonada',Resubmitted:'Reenviada',Pending:'Pendiente',Failed:'Fallida',
  'Not Applicable':'No aplica','Not Performed':'Sin realizar','Not Computed':'Sin calcular',
  SIN_INICIAR:'Sin iniciar',EN_CURSO:'En curso',PREPARANDO:'En preparación',REINTENTAR:'Reintento solicitado',
  decision_trace:'Registro de la decisión',warning_counts:'Recuento de avisos',status_warnings:'Avisos de la decisión',
  warnings:'Advertencias',top_warnings:'Avisos principales',risk_flags:'Señales de riesgo',alerts:'Alertas',
  warning:'Advertencia',error:'Error',information:'Información',info:'Información',critical:'Crítica',
  high:'Alta',medium:'Media',low:'Baja',success:'Correcto',notice:'Aviso',risk:'Riesgo',
  hits:'Coincidencias',risk_score:'Puntuación de riesgo',risk_level:'Nivel de riesgo',match_score:'Puntuación de coincidencia',
  match_threshold:'Umbral de coincidencia',approve_threshold:'Umbral de aprobación',threshold:'Umbral',
  match_score_threshold:'Umbral de coincidencia',name_score:'Similitud del nombre',dob_score:'Similitud de la fecha de nacimiento',
  country_score:'Coincidencia del país',total_score:'Puntuación total',face_match_score:'Similitud facial',
  liveness_score:'Puntuación de la prueba de vida',face_liveness_score:'Puntuación de la prueba de vida',
  face_quality_score:'Calidad del rostro',face_luminance:'Iluminación facial',image_quality_score:'Calidad de la imagen',
  quality:'Calidad',quality_score:'Puntuación de calidad',scores:'Puntuaciones',similarity:'Similitud',similarity_score:'Similitud',
  probability:'Probabilidad',percentage:'Porcentaje',distance:'Distancia',luminance:'Luminosidad',name_match_score:'Coincidencia del nombre',
  overall_quality:'Calidad general',face_detection_score:'Detección del rostro',selfie:'Foto del solicitante',
  front:'Frente',back:'Reverso',front_image:'Imagen del frente',back_image:'Imagen del reverso',portrait:'Retrato',
  document_liveness_score:'Autenticidad del documento',front_image_quality:'Calidad del frente',back_image_quality:'Calidad del reverso',
  phone_intelligence_score:'Evaluación del teléfono',phone_trust_index:'Índice de confianza del teléfono',
  aml_score:'Riesgo AML',face_searches:'Búsqueda facial',device_intelligence:'Dispositivo',checks:'Controles',results:'Resultados',
  id_verification:'Documento',liveness:'Prueba de vida',face_match:'Coincidencia facial',phone:'Teléfono',aml:'Listas AML',ip_analysis:'Análisis de IP'
});
const traducir=(k,alternativa='Estado sin traducción')=>Object.hasOwn(nombres,k)?nombres[k]:alternativa;
const etiqueta=r=>String(r||'session').split('.').map((k,i)=>/^\d+$/.test(k)?'#'+k:traducir(k,i?'Indicador de Didit':'Control de Didit')).join(' · ');
const titulosEs={
  'document sides mismatch':'DOCUMENT_SIDES_MISMATCH',
  'portrait image not detected':'PORTRAIT_IMAGE_NOT_DETECTED',
  'could not detect document type':'COULD_NOT_DETECT_DOCUMENT_TYPE',
  'document image is too blurry':'IMAGE_TOO_BLURRY',
  'no source image found for performing face match':'NO_REFERENCE_IMAGE',
  'could not retrieve data from kyc for performing aml screening':'COULD_NOT_PERFORM_AML_SCREENING'
};
function avisoEs(a){
  const titulo=String(a.titulo||'').trim().toLowerCase();
  const codigo=String(a.codigo||'').trim().toUpperCase();
  const posible=titulo.toUpperCase().replace(/[^A-Z0-9]+/g,'_').replace(/_$/,'');
  const clave=[codigo,posible,titulosEs[titulo]].find(k=>Object.hasOwn(avisosEs,k));
  const [nombre,explicacion]=clave?avisosEs[clave]:['Aviso de Didit pendiente de traducción','Consulta el mensaje original para conocer el motivo exacto.'];
  const nivel=a.nivel?traducir(String(a.nivel).toLowerCase(),'Aviso'):'';
  const original=[a.codigo,a.nivel,a.titulo,a.detalle].filter(Boolean);
  return '<div class="kaviso"><b>'+esc(nombre)+'</b><div>'+esc([etiqueta(a.ruta),nivel].filter(Boolean).join(' · '))+'</div>'+
    (explicacion?'<p>'+esc(explicacion)+'</p>':'')+
    (original.length?'<details><summary>Ver mensaje original de Didit</summary>'+original.map(x=>'<p dir="auto">'+esc(x)+'</p>').join('')+'</details>':'')+'</div>';
}
const formato=new Intl.DateTimeFormat('es-VE',{timeZone:'America/Caracas',dateStyle:'medium',timeStyle:'short'});
const fecha=x=>x&&!isNaN(Date.parse(x))?formato.format(new Date(x)):'';
const esWeb=id=>id.startsWith('WEB-');
async function api(accion,id,paso) {
  if(!['ventas','seguimiento','coincidencias','cotejarAml','creditoSolicitudes','creditoTareas','creditoExpediente','cumplimientoTareas'].includes(accion))return consultar(accion,id,paso);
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
function estadoAml(a){
  if(!a)return '';
  const total=a.total==null?'Sin total confirmado':a.total===0?'Sin coincidencias':a.total===1?'1 posible coincidencia':a.total+' posibles coincidencias';
  const datos=['AML',a.estado?traducir(a.estado):'',total,a.riesgo!=null?'Riesgo '+a.riesgo+'/100':'',fecha(a.en),
    a.sinNacimiento?'Sin fecha de nacimiento · Requiere revisión':''];
  return '<p class="kmeta">'+esc(datos.filter(Boolean).join(' · '))+'</p>';
}
function detalle(d) {
  // El servidor anterior también puede devolver el contador numérico como un aviso vacío.
  const reales=d.avisos.filter(a=>a.ruta!=='decision_trace.warning_counts'||a.codigo||a.titulo||a.detalle||a.nivel);
  const avisos=reales.map(avisoEs).join('');
  const puntos=d.puntos.map(x=>`<div><dt title="${esc(x.ruta)}">${esc(etiqueta(x.ruta))}</dt><dd>${esc(x.valor)}${/^(face_matches|liveness_checks)\.\d+\.score$/.test(x.ruta)&&!String(x.valor).includes('%')?' %':''}</dd></div>`).join('');
  return `<div class="kdetalle"><h3>Didit · Sesión ${esc(d.numero||'—')} · ${esc(traducir(d.estado))}</h3>
    <div class="ktools">${d.controles.map(x=>`<span class="ktag">${esc(etiqueta(x.ruta))} · ${esc(traducir(x.estado))}</span>`).join('')}</div>
    ${estadoAml(d.aml)}
    <h4>Advertencias (${reales.length})</h4>${avisos||'<p class="kmeta">Didit no reportó advertencias.</p>'}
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
      ${com?'':estadoAml(x.aml)}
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
const estadosRevision={pendiente:'Por revisar',escalar:'Escalados',descartada:'Descartados',todos:'Todos'};
function comparacion(d,total){
  const estados={'Unreviewed':'Sin revisar','False Positive':'Falso positivo','Confirmed Match':'Coincidencia confirmada','True Positive':'Coincidencia confirmada'};
  const campos=(nombre,fechaN,pais)=>[nombre,fechaN&&'Nacimiento · '+fechaN,pais&&'País · '+pais].filter(Boolean).map(esc).join(' · ');
  const persona=d.persona;
  const orden=[...d.registros].sort((a,b)=>Number(a.estado==='False Positive')-Number(b.estado==='False Positive'));
  const completo=orden.length===total;
  return `<div class="kdetalle"><h4>Datos consultados</h4>
    ${estadoAml({estado:d.estado,riesgo:d.riesgo,total})}
    <p>${campos(persona.nombre,persona.fecha,persona.pais)||'Datos no disponibles'}</p>
    <p class="kmeta">Una similitud de nombre por sí sola no confirma la identidad. Compara también las fechas, los países y las fuentes.</p>
    ${orden.map((h,i)=>`<details ${!i?'open':''}><summary>${i+1}. ${esc(h.nombre||'Registro sin nombre')} · ${esc(estados[h.estado]||'Revisar estado')} · Similitud ${esc(h.similitud??'—')}</summary>
      <p>${campos('',h.fechas.join(', '),h.paises.join(', '))||'Sin fecha ni país en la fuente'}</p>
      ${h.cargos.length?`<p>${esc(h.cargos.join(' · '))}</p>`:''}
      <p class="kmeta">Riesgo del registro · ${esc(h.riesgo??'—')} · Fuentes · ${esc(h.fuentes.join(', ')||'Sin identificar')}</p>
      </details>`).join('')}
    ${completo?`<form class="kveredicto"><h4>Revisión interna del expediente</h4>
      <label>Conclusión<select required name="estado">
        <option value="">Selecciona una opción</option>
        <option value="descartada">Descartar las coincidencias</option>
        <option value="escalar">Escalar para análisis adicional</option>
        ${d.revision?'<option value="pendiente">Volver a dejar por revisar</option>':''}
      </select></label>
      <label>Motivo<textarea name="nota" required minlength="5" maxlength="1000" rows="3" placeholder="Indica qué datos comparaste y por qué tomas esta decisión."></textarea></label>
      <p class="kmeta">Quedarán registrados tu usuario y la fecha. Esta revisión no cambia la decisión de Didit ni el financiamiento.</p>
      <button type="submit" class="kp">Guardar revisión</button><p role="alert" class="kerr"></p></form>`:'<p class="kaviso">Faltan registros de Didit para completar la revisión. Actualiza y vuelve a intentar.</p>'}
    </div>`;
}
function montarAml(root,expediente=""){
  if(root.firstElementChild?.dataset.kyrole==='aml')return;
  const el=document.createElement('section');
  el.className='ky';el.dataset.kyrole='aml';
  root.replaceChildren(el);
  el.innerHTML=`<header><div><h2>Coincidencias AML</h2><p class="kmeta">Cumplimiento · Registro directo y Aliados</p></div>
    <button type="button" data-refrescar>Actualizar</button></header>
    <p>Con posibles coincidencias para revisión. Primero se muestran los casos que Didit aún no ha descartado.</p>
    <div class="ktools" data-filtros></div>
    <div class="ktools"><input type="search" placeholder="Buscar por nombre, expediente o sesión" aria-label="Buscar expediente">
      <select aria-label="Estado en Didit"><option value="">Todos los resultados de Didit</option><option value="abiertas">Con alertas sin descartar</option><option value="fp">Solo falsos positivos</option></select></div>
    <p class="kmeta" role="status" data-resumen></p><div data-lista></div>`;
  const q=s=>el.querySelector(s),lista=q('[data-lista]'),estado=q('[data-resumen]'),filtros=q('[data-filtros]'),buscar=q('input'),tipo=q('select'),btn=q('[data-refrescar]');
  let filas=[],filtro=expediente?'todos':'pendiente',guardando=false,disponible=false;
  buscar.value=expediente;
  const situacion=x=>x.revision?.estado||'pendiente';
  function pintar(aviso=''){
    const t=buscar.value.trim().toLowerCase();
    const grupo=filas.filter(x=>[x.nombre,x.id,x.numero,'S-'+String(x.numero||'').padStart(4,'0')].join(' ').toLowerCase().includes(t)&&
      (!tipo.value||(tipo.value==='abiertas'?x.aml.abiertas>0:x.aml.abiertas===0)));
    filtros.innerHTML=Object.entries(estadosRevision).map(([k,v])=>`<button type="button" data-filtro="${k}" aria-pressed="${filtro===k}">${v} · ${grupo.filter(x=>k==='todos'||situacion(x)===k).length}</button>`).join('');
    const visibles=grupo.filter(x=>filtro==='todos'||situacion(x)===filtro);
    estado.textContent=aviso+visibles.length+' expedientes · '+visibles.filter(x=>x.aml.abiertas>0).length+' con alertas sin descartar · '+visibles.filter(x=>x.aml.abiertas===0).length+' solo con falsos positivos';
    lista.innerHTML=visibles.map(x=>{
      const r=x.revision,a=x.aml;
      const etiqueta=r?.estado==='escalar'?'Escalado':r?.estado==='descartada'?'Descartado':'Por revisar';
      return `<article class="krow" data-exp="${esc(x.id)}"><div class="kline"><div><h3>${esc(x.nombre||x.id)}</h3>
        <div class="kmeta">${esWeb(x.id)?'Registro directo':'Aliados'} · ${esc(x.id)}${x.numero?' · S-'+esc(String(x.numero).padStart(4,'0')):''} · ${esc(fecha(a.en))}</div></div>
        <span class="ktag ${r?.estado==='descartada'?'aprobado':'adicional'}">${etiqueta}</span></div>
        <p><b>${a.abiertas===0?'Didit marcó todas las coincidencias como falsos positivos':a.abiertas>0?esc(a.abiertas)+' de '+esc(a.total)+' sin descartar en Didit':'Coincidencias por cotejar'}</b></p>
        ${estadoAml(a)}
        ${r?`<p>${esc(r.nota)}</p><p class="kmeta">${esc(r.por)} · ${esc(fecha(r.en))}</p>`:''}
        <div class="ktools"><button type="button" class="kp" data-comparar aria-expanded="false">Revisar coincidencias</button>${informe(x.id)}</div>
        <div data-cotejo aria-live="polite"></div></article>`;
    }).join('')||'<p class="krow">No hay expedientes en este grupo.</p>';
  }
  async function cargar(){
    disponible=false;btn.disabled=true;estado.textContent='Consultando coincidencias…';
    try{filas=(await api('coincidencias')).lista;disponible=true;pintar()}
    catch(e){filas=[];lista.replaceChildren();filtros.replaceChildren();estado.textContent=e.message}
    finally{btn.disabled=false}
  }
  buscar.oninput=tipo.onchange=()=>{if(disponible&&!guardando&&!btn.disabled)pintar()};
  el.onclick=async ev=>{
    const b=ev.target.closest('button');if(!b||guardando||btn.disabled)return;
    if(b===btn)return cargar();
    if(b.dataset.filtro){filtro=b.dataset.filtro;pintar();return}
    if(!b.hasAttribute('data-comparar'))return;
    const row=b.closest('[data-exp]'),box=row.querySelector('[data-cotejo]'),id=row.dataset.exp,x=filas.find(y=>y.id===id);
    if(b.getAttribute('aria-expanded')==='true'){
      box.replaceChildren();b.textContent='Revisar coincidencias';b.setAttribute('aria-expanded','false');return;
    }
    b.disabled=true;box.textContent='Consultando los registros de Didit…';
    try{
      const d=await api('cotejarAml',id);
      if(!row.isConnected)return;
      if((d.revision?.en||'')!==(x.revision?.en||'')){box.textContent='El expediente cambió. Pulsa Actualizar.';return}
      box.innerHTML=comparacion(d,x.aml.total);b.textContent='Ocultar comparación';b.setAttribute('aria-expanded','true');
      const form=box.querySelector('form');if(!form)return;
      form.onsubmit=async e=>{
        e.preventDefault();if(guardando||btn.disabled)return;
        const guardar=form.querySelector('button'),err=form.querySelector('[role="alert"]');
        const paso={version:d.version,estado:form.elements.estado.value,nota:form.elements.nota.value.trim()};
        if(paso.nota.length<5){err.textContent='Escribe el motivo de la revisión.';return}
        guardando=guardar.disabled=btn.disabled=true;err.textContent='';
        try{
          const result=await api('revisarAml',id,paso);
          x.revision=result.revision;pintar('Revisión guardada · '+id+' · ');
        }catch(error){err.textContent=error.message}
        finally{guardando=guardar.disabled=btn.disabled=false}
      };
    }catch(e){box.textContent=e.message}
    finally{b.disabled=false}
  };
  cargar();
}
// Crédito: bandeja independiente del flujo operativo de ventas. No genera dictámenes.
const gruposCredito=[['aprobado','Identidad verificada'],['adicional','Verificación adicional'],['rechazado','Rechazadas']];
const dictamenCredito={APROBADO:'Aprobado (registrado)',APROBADO_COND:'Aprobado con condiciones (registrado)',RECHAZADO:'Rechazado (registrado)',OBSERVADO:'Documentación solicitada (registrado)'};
const tareasEstado={pendiente:'Por revisar',escalada:'Escalada',esperando:'Esperando corrección',resuelta:'Resuelta'};
const etiquetaCredito=x=>gruposCredito.find(g=>g[0]===x.segmento)?.[1]||'Sin estado confirmado';
const revisionTexto=r=>({pendiente:'Revisión documental',correccion:'Documentos por corregir',aprobada:'Pendiente de Acredita'})[r?.estado]||'';
const estadosEvaluacion={pendiente_conexion:'Pendiente de conexión con Acredita',revision_datos:'Revisión de datos para evaluación',consultando_historial:'Consultando historial',enlace_pendiente:'Enlace pendiente',generando_enlace:'Generando enlace',test_pendiente:'Esperando evaluación del cliente',consulta_psicometrica:'Consulta psicométrica pendiente',consultando_psicometrico:'Consultando resultado psicométrico',resultado_historial:'Historial recibido',resultado_disponible:'Resultado psicométrico recibido',revision_operativa:'Revisión de evaluación',procesando_capacidad:'Conciliando ingresos y movimientos',revision_capacidad:'Revisión de capacidad de pago',capacidad_calculada:'Capacidad de pago calculada'};

/* Proyección de lectura del flujo comercial de Crédito. Los estados de
   identidad, documentos, evaluación, tareas y dictamen son los del servidor.
   Nunca se guarda un dictamen ni se deduce uno de una puntuación. */
const etapasCredito=[
 ['identidad','Control de identidad','Biometría, KYC y AML','warn'],
 ['documentos','Revisión documental','Validación de los recaudos','review'],
 ['correccion','Documentos por corregir','Esperando archivos válidos','wait'],
 ['evaluacion','Evaluación crediticia','Consulta y preparación automática','system'],
 ['psicometrico','Esperando psicométrico','Acción pendiente del cliente','wait'],
 ['capacidad','Capacidad de pago','Conciliación y análisis de ingresos','system'],
 ['revision','Revisión adicional','Excepciones y decisiones pendientes','warn'],
 ['aprobado','Crédito aprobado','Salida del proceso de Crédito','ok'],
 ['rechazado','No aprobadas','Identidad o crédito rechazado','bad']
];
const gruposFlujo=[
 ['equipo','Revisión interna','adicional'],['externo','Esperando cliente / aliado',''],['sistema','Sistema / proveedor',''],['aprobadas','Aprobadas','aprobado'],['rechazadas','No aprobadas','rechazado']
];
const tareasAbiertas=ts=>(Array.isArray(ts)?ts:[]).filter(t=>t.estado!=='resuelta');
function flujoCredito(x){
 const r=x.revisionDocumental||{},v=x.evaluacion||{},u=x.pruebaEvaluacion,ts=tareasAbiertas(x.tareas);
 const f=(etapa,estado,responsable,accion,grupo,tono,detalle='',prueba=false)=>({etapa,estado,responsable,accion,grupo,tono,detalle,prueba});
 const identidad=ts.filter(t=>['Revisar biometría','Revisar KYC','Revisar AML'].includes(t.tipo));
 const motivo=(x.motivos||[]).join(' · ');
 const detalleDoc=Number.isFinite(r.total)&&r.total>0?r.aprobados+' de '+r.total+' archivos aprobados'+(r.rechazados?' · '+r.rechazados+' por corregir':''):'';
 if(x.segmento==='rechazado'||x.dictamen==='RECHAZADO'){
  const credito=x.dictamen==='RECHAZADO';
  return f('rechazado',credito?'Crédito rechazado':'Identidad rechazada',credito?'Crédito':'Resultado de identidad','No continúa el flujo. Consultar el resultado registrado.','rechazadas','bad',motivo);
 }
 if(identidad.length||x.segmento==='adicional'){
  const responsables=[...new Set(identidad.map(t=>t.responsable).filter(Boolean))];
  return f('identidad',identidad.length?'Verificación adicional de identidad':'Resultado de identidad por confirmar',responsables.length?responsables.join(' / '):'Por confirmar',identidad.length?'Resolver '+identidad.map(t=>t.tipo.replace(/^Revisar /,'')).join(', ')+' antes de avanzar.':'Consultar los controles y el motivo pendiente.','equipo','warn',motivo);
 }
 if(x.dictamen==='APROBADO_COND')return f('revision','Aprobado con condiciones','Crédito','Verificar las condiciones registradas antes de avanzar.','equipo','warn');
 if(x.dictamen==='APROBADO')return f('aprobado','Crédito aprobado','Concesionario / siguiente área','Consultar la siguiente etapa operativa de la venta.','aprobadas','ok','Dictamen de financiamiento registrado.');
 if(r.estado==='correccion'){
  const pendientes=Number(r.pendientes)>0;
  return f('correccion',pendientes?'Archivos por corregir y revisar':'Esperando archivos corregidos',pendientes?'Cliente / concesionario y Crédito':'Cliente / concesionario',pendientes?'Sustituir los archivos rechazados y revisar los restantes.':'Sustituir los archivos rechazados siguiendo las observaciones.','externo','wait',detalleDoc);
 }
 if(r.estado==='pendiente')return f('documentos','Documentos por revisar','Crédito','Validar cada archivo; si es rechazado, indicar el motivo.','equipo','review',detalleDoc);
 if(x.dictamen==='OBSERVADO')return f('revision','Observación de Crédito registrada','Crédito','Consultar la observación y confirmar qué falta.','equipo','warn');
 const prueba=u?.modo==='simulacion';
 if(prueba&&u.resultado?.modo==='SOLO_PRUEBA'&&u.resultado.estado==='APROBADO'&&u.resultado.dictamenReal===null&&r.estado==='aprobada')
  return f('aprobado','Crédito aprobado · PRUEBA','Concesionario','Vincular el vehículo en la simulación.','aprobadas','ok','Aprobación simulada; no existe dictamen real.',true);
 if(prueba&&r.estado==='aprobada'&&u.etapa==='revision_capacidad'){
  if(u.titulo==='Conciliación pendiente de revisión')return f('revision','Conciliación pendiente de revisión · PRUEBA','Crédito','Revisar la evidencia de la prueba.','equipo','warn','Resultado de prueba; sin dictamen real.',true);
  return f('capacidad',String(u.titulo||'Capacidad de pago')+' · PRUEBA','Sistema','Consultar el resultado de conciliación guardado.','sistema','system','No equivale a una aprobación real.',true);
 }
 switch(v.estado){
  case 'pendiente_conexion':return f('evaluacion','Conexión con proveedor pendiente','Sistema / Tecnología','Esperar habilitación de la conexión. El cliente no debe actuar.','sistema','warn','Bloqueo técnico, no inconsistencia del cliente.');
  case 'consultando_historial':return f('evaluacion','Consultando historial crediticio','Sistema','Esperar la respuesta del proveedor.','sistema','system');
  case 'enlace_pendiente':return f('evaluacion','Preparando evaluación psicométrica','Sistema','Generar el enlace de evaluación.','sistema','system');
  case 'generando_enlace':return f('evaluacion','Generando enlace psicométrico','Sistema','Esperar la generación del enlace y los avisos.','sistema','system');
  case 'test_pendiente':return f('psicometrico','Esperando que el cliente complete el psicométrico','Cliente','Completar la evaluación. El concesionario hace seguimiento.','externo','wait','Enlace generado; el estado de entrega del correo no está confirmado en esta vista.');
  case 'consulta_psicometrica':return f('evaluacion','Consulta de psicométrico pendiente','Sistema','Consultar el resultado de la evaluación.','sistema','system');
  case 'consultando_psicometrico':return f('evaluacion','Consultando resultado psicométrico','Sistema','Esperar la respuesta del proveedor.','sistema','system');
  case 'resultado_historial':
  case 'resultado_disponible':return f('capacidad','Resultado crediticio recibido','Sistema','Esperar el análisis de capacidad de pago.','sistema','system','Sin dictamen de financiamiento.');
  case 'procesando_capacidad':return f('capacidad','Conciliando ingresos y movimientos','Sistema','Leer los documentos, verificar movimientos y calcular capacidad.','sistema','system');
  case 'capacidad_calculada':return f('capacidad','Capacidad de pago calculada','Sistema','Esperar el resultado definitivo del proceso.','sistema','system','Aún no hay un dictamen registrado.');
  case 'revision_datos':return f('revision','Datos pendientes de verificación','Crédito','Revisar los datos necesarios para evaluar la solicitud.','equipo','warn',v.motivo||'');
  case 'revision_operativa':return f('revision','Evaluación requiere revisión','Crédito','Abrir el expediente y resolver el motivo de revisión.','equipo','warn',v.motivo||'');
  case 'revision_capacidad':return f('revision','Capacidad de pago requiere revisión','Crédito','Revisar la evidencia financiera o las condiciones solicitadas.','equipo','warn',v.motivo||'');
 }
 if(ts.some(t=>t.tipo==='Revisión de evaluación crediticia'))return f('revision','Evaluación crediticia por revisar','Crédito','Consultar la tarea de evaluación.','equipo','warn');
 if(r.estado==='aprobada')return f('evaluacion','Documentos aprobados; evaluación pendiente','Sistema','Confirmar el ingreso a la evaluación automática.','sistema','system',detalleDoc);
 if(r.estado==='no_iniciada')return f('documentos','Pendiente de ingreso a Crédito','Sistema','Confirmar que la solicitud ingresó a revisión documental.','sistema','system');
 if(String(x.id||'').startsWith('WEB-'))return f('revision','Expediente directo por confirmar','Por confirmar','Consultar los datos de la solicitud; el flujo de financiamiento no está integrado en esta vista.','equipo','warn');
 return f('revision','Etapa pendiente de confirmar','Por confirmar','Consultar el expediente. No hay una etapa de crédito confirmada.','equipo','warn');
}

function panelRevision(id,r){
  if(!r||!['pendiente','correccion','aprobada'].includes(r.estado))return '';
  return `<article class="krow" data-doc-panel><div class="kline"><div><h3>Revisión documental</h3><p class="kmeta">${esc(r.aprobados)} de ${esc(r.total)} archivos aprobados · ${esc(r.rechazados)} por corregir</p></div><span class="ktag ${r.estado==='aprobada'?'aprobado':'adicional'}">${esc(r.estado==='aprobada'?'Documentación aprobada':revisionTexto(r))}</span></div>
    <p class="kmeta">${r.estado==='aprobada'?'Todos los archivos están aprobados. La etapa de evaluación crediticia se habilita cuando los controles de identidad y la solicitud están confirmados.':'Revisa cada archivo. Si lo rechazas, indica el motivo y qué debe cambiarse. El cliente y el concesionario recibirán el aviso.'}</p>
    <p role="status" data-doc-msg></p>
    ${r.docs.map(d=>`<section class="krow"><h4>${esc(d.nombre)}</h4>${d.archivos.length?d.archivos.map(a=>`<div class="kline" style="align-items:flex-start;margin:10px 0;flex-wrap:wrap">
      <div>${a.invalido?esc(a.nombre):`<button type="button" data-doc-download="${esc(d.tipo)}" data-doc-i="${a.i}">${esc(a.nombre)}</button>`}<div class="kmeta">Versión ${esc(a.version)} · ${esc(({pendiente:'Por revisar',aprobado:'Aprobado',rechazado:'Rechazado'})[a.estado])}</div>${a.nota?`<p class="kaviso">${esc(a.nota)}</p>`:''}</div>
      ${a.estado==='pendiente'&&!a.invalido?`<div class="ktools"><button type="button" class="kp" data-doc-action="aprobado" data-doc-tipo="${esc(d.tipo)}" data-doc-i="${a.i}">Aprobar</button><button type="button" data-doc-action="rechazado" data-doc-tipo="${esc(d.tipo)}" data-doc-i="${a.i}">Rechazar</button></div>`:''}</div>`).join(''):'<p class="kmeta">Archivo faltante</p>'}</section>`).join('')}</article>`;
}
function panelEvaluacion(x){
  if(!x.evaluacion)return '';
  const datos=x.evaluacion.estado==='revision_datos', sim=x.evaluacion.simulacion===true&&x.simulacionEvaluacion?.modo==='simulacion';
  const guardado=sim&&x.pruebaEvaluacion?.modo==='simulacion'?x.pruebaEvaluacion:null;
  return `<article class="krow cr-eval"><div class="kline"><div><h3>Evaluación crediticia · Acredita</h3>
  <p class="kmeta">Documentación aprobada · etapa de análisis</p></div><span class="ktag adicional">${esc(estadosEvaluacion[x.evaluacion.estado]||'Pendiente')}</span></div>
  <p>${esc(x.evaluacion.motivo||(datos?'Crédito debe confirmar los datos o el tipo de documento antes de realizar una consulta.':x.evaluacion.estado==='pendiente_conexion'?'La consulta se iniciará automáticamente cuando la conexión de producción esté habilitada.':estadosEvaluacion[x.evaluacion.estado]||'Evaluación en curso.'))}</p>
  <p class="kmeta">El cálculo y la evaluación se realizan en el servidor. Las inconsistencias generan tareas para Crédito.</p>
  ${guardado?`<div class="kaviso"><b>${esc(guardado.titulo)} · PRUEBA</b><p>Puntaje simulado: ${esc(guardado.score)}. ${guardado.resultado?.estado==='APROBADO'?'Capacidad comprobada en la simulación. Siguiente etapa: vincular el vehículo.':'Avance guardado solo para la prueba.'} No modifica el dictamen real.</p></div>`:''}
  ${sim?`<div class="cr-sim" data-credit-simulator ${guardado?`data-escenario="${esc(guardado.escenario)}"`:''}><div class="kline"><h4>Simulación del flujo</h4><span class="ktag adicional">Modo prueba</span></div>
  <p class="kmeta">El servidor ejecuta la conciliación de prueba automáticamente. Los escenarios son ilustrativos; navegar por ellos no modifica el dictamen real.</p>
  <div class="crswitch" role="group" aria-label="Escenario de prueba"><button type="button" data-eval-route="conHistorial" aria-pressed="false">Con historial</button><button type="button" data-eval-route="sinHistorial" aria-pressed="${guardado?.escenario==='sinHistorial'}">Sin historial</button></div>
  <div data-eval-preview aria-live="polite">${guardado?panelPasoEvaluacion(x.simulacionEvaluacion[guardado.escenario],guardado.paso,x.puedeGuardarPrueba,guardado.escenario,true):'<p class="kmeta">Selecciona un escenario para recorrer sus etapas.</p>'}</div></div>`:''}</article>`;
}
function panelPasoEvaluacion(escenario,paso,puedeGuardar=false,ruta='',guardado=false){
  const e=escenario?.[paso];if(!e)return '';
  const i=e.informe, p=e.psicometrico, correo=e.correo;
  const metrics=i?[
    ['Modelo',i.modelo],['Evaluación',i.evaluacion],['Puntaje del proveedor',i.score],['Resultado del proveedor',i.veredictoProveedor],
    ['Tarjetas vigentes',i.tarjetasVigentes],['Tarjetas canceladas',i.tarjetasCanceladas],['Créditos vigentes',i.creditosVigentes],
    ['Mora máxima activa',i.moraAbiertaDias+' días'],['Mora máxima cerrada',i.moraCerradaDias+' días'],['Consultas (18 meses)',i.consultas18Meses]
  ]:p?[['Puntaje psicométrico',p.score]]:[];
  return `<div class="cr-eval-progress" aria-label="Etapa ${paso+1} de ${escenario.length}">${escenario.map((_,j)=>`<span class="${j<=paso?'done':''}"></span>`).join('')}</div>
    <p class="kmeta">Paso ${paso+1} de ${escenario.length}</p><h3>${esc(e.titulo)}</h3><p>${esc(e.detalle)}</p>
    ${metrics.length?`<dl class="kgrid">${metrics.map(([k,v])=>`<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`:''}
    ${correo?`<div class="cr-sim-mail"><p class="kmeta">Vista previa del correo al cliente · no enviado</p><h4>${esc(correo.asunto)}</h4><p>${esc(correo.cuerpo)}</p><span class="ktag">${esc(correo.accion)} (sin enlace real)</span></div>`:''}
    ${(i||p)?'<p class="kaviso">Resultado simulado · no representa al titular del expediente ni es una decisión de financiamiento.</p>':''}
    <div class="ktools">${paso>0?`<button type="button" data-eval-step="${paso-1}">Anterior</button>`:''}
    ${paso<escenario.length-1?`<button class="kp" type="button" data-eval-step="${paso+1}">Siguiente paso</button>`:'<button type="button" data-eval-step="0">Reiniciar escenario</button>'}</div>`;
}
async function descargarRecaudo(a){
  const u=firebase.auth().currentUser;if(!u||!a?.path)throw Error('Vuelve a iniciar sesión.');
  const bucket=firebase.storage().ref().bucket;
  const r=await fetch('https://firebasestorage.googleapis.com/v0/b/'+bucket+'/o/'+encodeURIComponent(a.path)+'?alt=media',{headers:{Authorization:'Firebase '+await u.getIdToken()},cache:'no-store'});
  if(!r.ok||firebase.auth().currentUser?.uid!==u.uid)throw Error('No se pudo abrir el archivo. Revisa los permisos.');
  const url=URL.createObjectURL(await r.blob()),el=document.createElement('a');el.href=url;el.download=a.nombre||'recaudo';document.body.appendChild(el);el.click();el.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
}
const textoTarea=t=>t?t.tipo+' · '+t.responsable+' · '+(tareasEstado[t.estado]||'Pendiente'):'Sin tarea asociada';
const textoTareas=ts=>ts?.length?ts.map(textoTarea).join(' / '):'Sin tareas asociadas';
const normCredito=x=>String(x??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const canalCredito=x=>esWeb(x.id)?'Registro directo':'Aliados';
const sesionCredito=x=>x.numero?' · S-'+String(x.numero).padStart(4,'0'):'';
const monedaCredito=(x,m)=>Number.isFinite(x)?new Intl.NumberFormat('es-VE',{style:'currency',currency:/^[A-Z]{3}$/.test(m)?m:'USD'}).format(x):'No registrado';
function etiquetaEtapa(f){return etapasCredito.find(e=>e[0]===f.etapa)?.[1]||'Por confirmar'}
function estadoFlujo(f){return `<span class="crflow-state ${esc(f.tono)}">${esc(f.estado)}</span>`}
function tarjetaCredito(x){
  const f=flujoCredito(x),ts=tareasAbiertas(x.tareas);
  return `<article class="crcard crflow-card ${esc(f.tono)}">
    <div class="crflow-id"><span>${esc(x.id)}${esc(sesionCredito(x))}</span><span>${esc(canalCredito(x))}${f.prueba?' · PRUEBA':''}</span></div><h3>${esc(x.nombre||x.id)}</h3>
    ${estadoFlujo(f)}
    <dl class="crflow-facts"><div><dt>Responsable</dt><dd>${esc(f.responsable)}</dd></div><div><dt>Próximo paso</dt><dd>${esc(f.accion)}</dd></div></dl>
    ${f.detalle?`<p class="crflow-detail">${esc(f.detalle)}</p>`:''}
    ${ts.length?`<div class="crflow-tasks" aria-label="Tareas abiertas">${ts.map(t=>`<span class="crtask-chip">${esc(t.tipo)} · ${esc(t.responsable)}</span>`).join('')}</div>`:''}
    <div class="crcardfoot"><span class="kmeta" title="Última actualización del expediente">${esc(fecha(x.actualizado))}</span><button type="button" data-credit-open="${esc(x.id)}">Ver expediente</button></div></article>`;
}
function tablaCredito(xs){
  return `<div class="crtable crlist-table"><table><colgroup><col class="crlist-col-client"><col class="crlist-col-state"><col class="crlist-col-next"><col class="crlist-col-date"><col class="crlist-col-open"></colgroup><thead><tr><th scope="col">Cliente / expediente</th><th scope="col">Estado actual</th><th scope="col">Próximo paso</th><th scope="col">Actualizado</th><th scope="col"><span class="crlist-sr">Abrir expediente</span></th></tr></thead><tbody>${xs.map(x=>{
    const f=flujoCredito(x),ts=tareasAbiertas(x.tareas),estado=f.estado.replace(/ · PRUEBA$/i,''),etiqueta=etiquetaEtapa(f),detalle=f.prueba&&f.etapa==='aprobado'?'Sin dictamen real':f.detalle;
    const mostrarEtapa=normCredito(estado)!==normCredito(etiqueta)&&!normCredito(estado).startsWith(normCredito(etiqueta));
    return `<tr class="crlist-row">
    <td class="crlist-client"><strong>${esc(x.nombre||x.id)}</strong><span class="crlist-meta">${esc(x.id)}${esc(sesionCredito(x))}</span><span class="crlist-channel">${esc(canalCredito(x))}</span></td>
    <td class="crlist-status" data-label="Estado actual">${mostrarEtapa?`<span class="crlist-stage">${esc(etiqueta)}</span>`:''}<div class="crlist-badges"><span class="crflow-state ${esc(f.tono)}"><span class="crlist-dot" aria-hidden="true"></span>${esc(estado)}</span>${f.prueba?'<span class="crlist-test">PRUEBA</span>':''}</div>${detalle?`<p class="crlist-note" title="${esc(detalle)}">${esc(detalle)}</p>`:''}</td>
    <td class="crlist-next" data-label="Próximo paso"><strong>${esc(f.accion)}</strong><div class="crlist-owner"><span>${esc(f.responsable)}</span>${ts.length?`<span class="crlist-task" title="${esc(textoTareas(ts))}">${ts.length} ${ts.length===1?'tarea abierta':'tareas abiertas'}</span>`:'<span class="crlist-none">Sin tareas internas</span>'}</div></td>
    <td class="crlist-date" data-label="Actualizado"><time>${esc(fecha(x.actualizado))}</time></td>
    <td class="crlist-open"><button type="button" data-credit-open="${esc(x.id)}" aria-label="Ver expediente ${esc(x.id)}">Ver expediente <span aria-hidden="true">›</span></button></td></tr>`}).join('')}</tbody></table></div>`;
}
function detalleCredito(x,tareas){
  const flujo=flujoCredito({...x,tareas});
  const f=x.financiamiento, info=f?[
    ['Concesionario',x.concesionario||'No registrado'],['Vehículo',x.vehiculo||'No registrado'],
    ['Precio',monedaCredito(f.precio,f.moneda)],['Inicial',monedaCredito(f.inicial,f.moneda)],
    ['Monto a financiar',monedaCredito(f.financiado,f.moneda)],['Cuota solicitada',monedaCredito(f.cuota,f.moneda)],
    ['Plazo',f.plazo?f.plazo+' meses':'No registrado']]:[];
  return `<button type="button" data-credit-back>← Volver a solicitudes</button>
    <article class="krow crdossier"><div class="kline"><div><h2>${esc(x.nombre||x.id)}</h2><p class="kmeta">${esc(canalCredito(x))} · ${esc(x.id)}${esc(sesionCredito(x))} · ${esc(fecha(x.actualizado))}</p></div>
    <span class="ktag ${esc(x.segmento)}">${esc(etiquetaCredito(x))}</span></div>
    <div class="crstatus crflow-status"><div><h3>Etapa actual</h3><p class="kmeta">${esc(etiquetaEtapa(flujo))}</p>${estadoFlujo(flujo)}${flujo.detalle?`<p class="kmeta">${esc(flujo.detalle)}</p>`:''}</div>
    <div><h3>Responsable y siguiente acción</h3><p><b>${esc(flujo.responsable)}</b></p><p>${esc(flujo.accion)}</p></div>
    <div><h3>Tareas abiertas</h3><p>${esc(textoTareas(tareasAbiertas(tareas)))}</p></div>
    <div><h3>Control de identidad</h3><p>${esc((x.motivos||[]).join(' · '))}</p>${estadoAml(x.aml)}</div></div>
    ${x.sesion?informe(x.id):'<p class="kmeta">Sin sesión Didit asociada.</p>'}</article>
    <article class="krow"><h3>Financiamiento solicitado</h3>${f?`<dl class="kgrid">${info.map(([k,v])=>`<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`:'<p class="kmeta">Este registro directo contiene la información de Didit. Los datos de financiamiento todavía no están integrados en este expediente.</p>'}</article>
    ${x.secciones?.length?`<article class="krow"><h3>Información de la solicitud</h3><ul class="crchecks">${x.secciones.map(s=>`<li><span>${esc(s.nombre)}</span><span class="ktag ${s.completa?'aprobado':'adicional'}">${s.completa?'Completa':'Pendiente'}</span></li>`).join('')}</ul></article>`:''}
    ${panelEvaluacion(x)}${panelRevision(x.id,x.revisionDocumental)}${!revisionTexto(x.revisionDocumental)&&x.documentos?.length?`<article class="krow"><h3>Recaudos</h3><ul class="crchecks">${x.documentos.map(d=>`<li><span>${esc(d.nombre)}</span><span class="ktag ${d.estado==='VALIDADO'?'aprobado':d.estado==='OBSERVADO'||d.estado==='FALTANTE'?'adicional':''}">${esc(({VALIDADO:'Validado',CARGADO:'Cargado',OBSERVADO:'Observado',FALTANTE:'Faltante'})[d.estado]||'Sin estado')}</span></li>`).join('')}</ul></article>`:''}`;
}
function montarCredito(root,vista,abrirAml){
  if(root.firstElementChild?.dataset.credito===vista)return;
  const cumplimiento=vista==='cumplimiento',tareas=vista!=='solicitudes',el=document.createElement('section');el.className='ky credit';el.dataset.credito=vista;el.dataset.kyrole=cumplimiento?'cumplimiento':'credito';
  root.replaceChildren(el);
  el.innerHTML=`<header><div><h2>${tareas?'Tareas':'Solicitudes'}</h2><p class="kmeta">${tareas?(cumplimiento?'Revisiones de KYC y AML de solicitudes completas.':'Revisión documental, evaluación crediticia, biometría y seguimiento de Cumplimiento.'):'Sigue cada solicitud desde la validación inicial hasta la salida de Crédito. Consulta quién debe actuar y qué falta para avanzar.'}</p></div><button type="button" data-credit-refresh>Actualizar</button></header>
    <div data-credit-browse><div class="crsummary" data-credit-summary></div>
    <div class="crtoolbar"><input type="search" aria-label="Buscar expediente" placeholder="Buscar por nombre o expediente">
      ${tareas?`<select aria-label="Estado de tarea"><option value="abiertas">Pendientes y escaladas</option><option value="">Todos los estados</option><option value="pendiente">Por revisar</option><option value="escalada">Escaladas</option><option value="esperando">Esperando corrección</option><option value="resuelta">Resueltas</option></select>
      <div class="crswitch" role="group" aria-label="Responsable"><button type="button" data-credit-scope="todos" aria-pressed="true">Todas</button><button type="button" data-credit-scope="propias" aria-pressed="false">${cumplimiento?'De Cumplimiento':'De Crédito'}</button>${cumplimiento?'':'<button type="button" data-credit-scope="seguimiento" aria-pressed="false">Seguimiento</button>'}</div>`:
      `<select aria-label="Canal"><option value="">Todos los canales</option><option value="web">Registro directo</option><option value="lv">Aliados</option></select>
      <div class="crswitch" role="group" aria-label="Vista de solicitudes"><button type="button" data-credit-view="lista" aria-pressed="false">Lista</button><button type="button" data-credit-view="tablero" aria-pressed="true">Tablero</button></div>`}
    </div>${tareas?'':`<div class="crflow-navigation"><div class="crflow-nav-title"><h3>Etapas del flujo</h3><label class="crflow-toggle"><input type="checkbox" data-credit-empty> Mostrar etapas vacías</label></div><nav class="crflow-stages" aria-label="Filtrar por etapa" data-credit-stages></nav></div>`}<p class="kmeta crstatusline" role="status" data-credit-status></p><div data-credit-results></div></div><div data-credit-detail hidden></div>`;
  const area=el.querySelector('[data-credit-browse]'), panel=el.querySelector('[data-credit-detail]'),search=el.querySelector('input'),filter=el.querySelector('select'),stats=el.querySelector('[data-credit-summary]'),result=el.querySelector('[data-credit-results]'),status=el.querySelector('[data-credit-status]'), refresh=el.querySelector('[data-credit-refresh]');
  let rows=[],listo=false,view='tablero',scope='todos',segmento='',etapa='',hora='',seleccion=null,seq=0,expActual=null,docBusy=false;
  const secuencia=()=>++seq, stages=el.querySelector('[data-credit-stages]'), vacias=el.querySelector('[data-credit-empty]');
  if(!tareas)stats.classList.add('crsummary-flow');
  function pintar(){
    if(!listo||!el.isConnected)return;
    const q=normCredito(search.value.trim()),base=rows.filter(x=>normCredito([x.nombre,x.id,x.numero,x.tipo,x.responsable,...(tareas?[]:[flujoCredito(x).estado,flujoCredito(x).responsable,etiquetaEtapa(flujoCredito(x))])].join(' ')).includes(q));
    const pill=(key,l,n,cls='')=>`<button type="button" class="crstat ${cls}" data-credit-group="${esc(key)}" aria-pressed="${(tareas?scope:segmento)===key}"><small>${esc(l)}</small><b>${n}</b></button>`;
    if(tareas){
      stats.innerHTML=pill('todos','Total',rows.length)+pill('propias',cumplimiento?'De Cumplimiento':'De Crédito',rows.filter(x=>x.propia).length)+(!cumplimiento?pill('seguimiento','Seguimiento abierto',rows.filter(x=>!x.propia&&x.estado!=='resuelta').length):'')+`<div class="crstat"><small>Resueltas</small><b>${rows.filter(x=>x.estado==='resuelta').length}</b></div>`;
      const xs=base.filter(x=>(scope==='todos'||(scope==='propias'?x.propia:!x.propia))&&(!filter.value||(filter.value==='abiertas'?x.estado!=='resuelta':x.estado===filter.value)));
      status.textContent=xs.length+' tareas · Actualizado '+hora;
      result.innerHTML=xs.length?`<div class="crtable"><table><thead><tr><th scope="col">Tarea</th><th scope="col">Cliente / expediente</th><th scope="col">Responsable</th><th scope="col">Estado</th><th scope="col">Última actualización</th><th scope="col">Evidencia</th></tr></thead><tbody>${xs.map(x=>`<tr><td><b>${esc(x.tipo)}</b><div class="kmeta">${x.propia?'Tarea propia':'Solo seguimiento'}${x.total!=null?' · '+esc(x.total)+' posible(s) coincidencia(s)':''}</div></td><td><b>${esc(x.nombre||x.id)}</b><div class="kmeta">${esc(x.id)}${esc(sesionCredito(x))} · ${esc(canalCredito(x))}</div></td><td>${esc(x.responsable)}</td><td><span class="ktag ${x.estado==='resuelta'?'aprobado':'adicional'}">${esc(tareasEstado[x.estado]||'Pendiente')}</span></td><td class="kmeta">${esc(fecha(x.actualizada)||'Sin fecha')}</td><td><button type="button" data-credit-task="${esc(x.clave)}">Ver tarea</button></td></tr>`).join('')}</tbody></table></div>`:`<div class="crempty"><h3>${scope==='propias'?(cumplimiento?'No hay tareas de Cumplimiento':'No hay tareas propias de Crédito'):'No hay tareas en esta vista'}</h3><p class="kmeta">${scope==='propias'?'Solo se activan revisiones cuando la solicitud está completa.':'No hay revisiones activas para esta selección. Las solicitudes incompletas no generan tareas.'}</p></div>`;
    }else{
      const filtradas=base.filter(x=>!filter.value||(esWeb(x.id)?'web':'lv')===filter.value);
      const flujo=filtradas.map(x=>({x,f:flujoCredito(x)}));
      stats.innerHTML=pill('','Todas',flujo.length)+gruposFlujo.map(([k,l,cls])=>pill(k,l,flujo.filter(a=>a.f.grupo===k).length,cls)).join('');
      const visibles=flujo.filter(a=>!segmento||a.f.grupo===segmento);
      stages.innerHTML=etapasCredito.map(([k,l,d,tono])=>`<button type="button" class="crflow-stage ${esc(tono)}" data-credit-stage="${esc(k)}" aria-pressed="${etapa===k}" title="${esc(d)}"><span class="crflow-stage-label">${esc(l)}</span><b>${visibles.filter(a=>a.f.etapa===k).length}</b></button>`).join('');
      const seleccionadas=visibles.filter(a=>!etapa||a.f.etapa===etapa),xs=seleccionadas.map(a=>a.x);
      const n=xs.length, pruebas=seleccionadas.filter(a=>a.f.prueba).length;
      status.textContent=n+(n===1?' expediente':' expedientes')+(pruebas?' · '+pruebas+' en modo prueba':'')+(etapa?' · '+(etapasCredito.find(e=>e[0]===etapa)?.[1]||''):'')+' · Actualizado '+hora;
      vacias.closest('label').hidden=view!=='tablero';
      if(view==='tablero'){
        const lanes=etapasCredito.filter(([k])=>(!etapa||etapa===k)&&(vacias.checked||etapa===k||seleccionadas.some(a=>a.f.etapa===k)));
        result.innerHTML=lanes.length?`<div class="crboard crflow-board" role="region" aria-label="Tablero de Crédito por etapa" tabindex="0">${lanes.map(([k,l,d,tono])=>{const z=seleccionadas.filter(a=>a.f.etapa===k).map(a=>a.x);return `<section class="crlane crflow-lane ${esc(tono)}"><header class="crflow-lane-head"><div><h3>${esc(l)}</h3><p>${esc(d)}</p></div><span aria-label="${z.length} expedientes">${z.length}</span></header><div>${z.map(tarjetaCredito).join('')||'<p class="crflow-empty">Sin solicitudes en esta etapa</p>'}</div></section>`}).join('')}</div>`:'<div class="crempty"><h3>No hay solicitudes para esta selección</h3><p class="kmeta">Puedes consultar otra etapa o cambiar el filtro.</p></div>';
      }else result.innerHTML=xs.length?tablaCredito(xs):'<div class="crempty"><h3>No hay solicitudes para esta selección</h3></div>';

    }
    el.querySelectorAll('[data-credit-scope]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.creditScope===scope));
    el.querySelectorAll('[data-credit-view]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.creditView===view));
  }
  async function cargar(){
    const token=secuencia();listo=false;refresh.disabled=true;status.textContent='Consultando…';
    try{const d=await api(cumplimiento?'cumplimientoTareas':tareas?'creditoTareas':'creditoSolicitudes');if(token!==seq||!el.isConnected)return;rows=d.lista||[];listo=true;hora=fecha(new Date().toISOString());pintar()}
    catch(e){if(token!==seq||!el.isConnected)return;rows=[];stats.replaceChildren();result.replaceChildren();status.textContent=e.message||'Intenta de nuevo.'}
    finally{if(token===seq)refresh.disabled=false}
  }
  async function abrir(id){
    const fila=rows.find(x=>x.id===id);if(!fila)return;
    const token=secuencia();seleccion=id;area.hidden=true;panel.hidden=false;refresh.hidden=true;panel.innerHTML='<button type="button" data-credit-back>← Volver a solicitudes</button><p class="krow" role="status">Cargando expediente…</p>';
    try{const x=await api('creditoExpediente',id);if(token!==seq||!el.isConnected||seleccion!==id)return;expActual=x;panel.innerHTML=detalleCredito(x,tareas?rows.filter(t=>t.id===id):fila.tareas)}
    catch(e){if(token===seq&&el.isConnected)panel.innerHTML=`<button type="button" data-credit-back>← Volver a solicitudes</button><p class="krow kerr" role="alert">${esc(e.message)}</p>`}
  }
  function verTarea(clave){
    const x=rows.find(t=>t.clave===clave);if(!x)return;
    if(x.documental||x.clave?.startsWith('EVAL:')){abrir(x.id);return}
    secuencia();seleccion=clave;area.hidden=true;panel.hidden=false;refresh.hidden=true;
    panel.innerHTML=`<button type="button" data-credit-back>← Volver a tareas</button>
      <article class="krow"><div class="kline"><div><h2>${esc(x.tipo)}</h2><p class="kmeta">${esc(x.nombre||x.id)} · ${esc(x.id)}${esc(sesionCredito(x))}</p></div><span class="ktag ${x.estado==='resuelta'?'aprobado':'adicional'}">${esc(tareasEstado[x.estado]||'Por revisar')}</span></div>
      <p><b>Responsable:</b> ${esc(x.responsable)} · ${x.propia?'Tarea propia':'Solo seguimiento'}</p>
      <h3 style="margin-top:12px">Motivos de revisión</h3><ul>${(x.motivos||[]).map(m=>`<li>${esc(m)}</li>`).join('')}</ul>
      ${x.sesion?informe(x.id):'<p class="kmeta">No hay sesión Didit confirmada; requiere verificar el vínculo.</p>'}
      ${cumplimiento&&x.coincidencias?`<div class="ktools"><button class="kp" type="button" data-credit-aml="${esc(x.id)}">Revisar coincidencias AML</button></div>`:''}
      <p class="kmeta">${x.propia?'La revisión se mantiene vinculada al resultado de Didit. No modifica el dictamen de crédito.':'El responsable de Cumplimiento realiza la revisión; Crédito solo consulta el avance.'}</p></article>`;
  }
  async function guardarDocumento(tipo,file,estado,nota){
    if(docBusy||!expActual)return;
    const id=expActual.id, msg=panel.querySelector('[data-doc-msg]');docBusy=true;
    panel.querySelectorAll('[data-doc-action],[data-doc-confirm]').forEach(b=>b.disabled=true);
    if(msg)msg.textContent='Guardando revisión…';
    try{
      const r=await api('revisarDocumento',id,{tipo,i:file.i,version:file.version,clave:file.clave,estado,nota});
      if(seleccion!==id)return;
      expActual.revisionDocumental=r.revisionDocumental;
      if(r.revisionDocumental?.estado==='aprobada'){
        try{const actualizado=await api('creditoExpediente',id);if(seleccion!==id)return;expActual=actualizado;}catch{}
      } else {expActual.evaluacion=null;delete expActual.simulacionEvaluacion;}
      const fila=rows.find(x=>x.id===id);if(fila&&!tareas)Object.assign(fila,{revisionDocumental:r.revisionDocumental,evaluacion:expActual.evaluacion,pruebaEvaluacion:expActual.pruebaEvaluacion});
      const actuales=(tareas?rows.filter(t=>t.id===id):fila?.tareas||[]).map(t=>t.tipo==='Revisión documental'?{...t,estado:r.revisionDocumental.estado==='aprobada'?'resuelta':r.revisionDocumental.estado==='correccion'&&!r.revisionDocumental.pendientes?'esperando':'pendiente'}:t);
      panel.innerHTML=detalleCredito(expActual,actuales);
      panel.querySelector('[data-doc-msg]').textContent=estado==='rechazado'?'Rechazo guardado. Avisos en cola.':'Archivo aprobado.';
    }catch(err){if(msg)msg.textContent=err.message;panel.querySelectorAll('[data-doc-action],[data-doc-confirm]').forEach(b=>b.disabled=false)}
    finally{docBusy=false}
  }
  search.oninput=filter.onchange=pintar;
  if(vacias)vacias.onchange=pintar;
  el.onclick=async e=>{
    const b=e.target.closest('button');if(!b)return;
    if(b.dataset.evalRoute||b.hasAttribute('data-eval-step')){
      if(!expActual?.evaluacion?.simulacion||!panel.contains(b))return;
      const wrap=b.closest('[data-credit-simulator]');if(!wrap)return;
      if(b.dataset.evalRoute){
        if(!['conHistorial','sinHistorial'].includes(b.dataset.evalRoute))return;
        wrap.dataset.escenario=b.dataset.evalRoute;
        wrap.querySelectorAll('[data-eval-route]').forEach(t=>t.setAttribute('aria-pressed',String(t===b)));
      }
      const escenario=expActual.simulacionEvaluacion?.[wrap.dataset.escenario];
      const paso=b.dataset.evalRoute?0:Number(b.dataset.evalStep);
      if(Array.isArray(escenario)&&Number.isInteger(paso)&&paso>=0&&paso<escenario.length)
        wrap.querySelector('[data-eval-preview]').innerHTML=panelPasoEvaluacion(escenario,paso,expActual.puedeGuardarPrueba,wrap.dataset.escenario,expActual.pruebaEvaluacion?.escenario===wrap.dataset.escenario&&expActual.pruebaEvaluacion?.paso===paso);
      return;
    }
    if(b.dataset.docDownload||b.dataset.docAction){
      if(docBusy||!expActual||!panel.contains(b))return;
      const tipo=b.dataset.docDownload||b.dataset.docTipo, i=Number(b.dataset.docI);
      const file=expActual.revisionDocumental?.docs.find(d=>d.tipo===tipo)?.archivos.find(a=>a.i===i);
      if(!file)return;
      const msg=panel.querySelector('[data-doc-msg]');
      if(b.dataset.docDownload){try{await descargarRecaudo(file)}catch(err){msg.textContent=err.message}return}
      const estado=b.dataset.docAction;
      if(estado==='rechazado'){
        const wrap=document.createElement('div');wrap.className='krow';
        wrap.innerHTML='<label>Motivo del rechazo y qué debe corregir<textarea rows="3" maxlength="1000" required data-doc-nota></textarea></label><div class="ktools"><button type="button" data-doc-confirm>Confirmar rechazo y notificar</button><button type="button" data-doc-cancel>Cancelar</button></div><p role="alert"></p>';
        b.closest('.kline').append(wrap);wrap.querySelector('textarea').focus();
        b.disabled=true;
        wrap.querySelector('[data-doc-cancel]').onclick=()=>{wrap.remove();b.disabled=false};
        wrap.querySelector('[data-doc-confirm]').onclick=()=>{const nota=wrap.querySelector('textarea').value.trim();if(!nota){wrap.querySelector('[role=alert]').textContent='Escribe qué debe corregirse.';return} guardarDocumento(tipo,file,estado,nota);};
        return;
      }
      await guardarDocumento(tipo,file,estado,'');return;
    }
    if(b===refresh){cargar();return}
    if(b.hasAttribute('data-credit-back')){secuencia();seleccion=null;area.hidden=false;panel.hidden=true;panel.replaceChildren();refresh.hidden=false;refresh.disabled=false;expActual=null;cargar();return}
    if(b.dataset.creditTask){verTarea(b.dataset.creditTask);return}
    if(b.dataset.creditAml&&cumplimiento){abrirAml?.(b.dataset.creditAml);return}
    if(b.dataset.creditOpen){abrir(b.dataset.creditOpen);return}
    if(b.dataset.creditView){view=b.dataset.creditView;pintar();return}
    if(b.dataset.creditScope){scope=b.dataset.creditScope;pintar();return}
    if(b.hasAttribute('data-credit-stage')){etapa=etapa===b.dataset.creditStage?'':b.dataset.creditStage;pintar();return}
    if(b.hasAttribute('data-credit-group')){if(tareas)scope=b.dataset.creditGroup;else {segmento=b.dataset.creditGroup;etapa=''}pintar()}
  };
  cargar();
}

window.CentroDidit={montarAml,montar,montarCredito,informe,ids:async()=>new Set((await api('ventas')).lista.map(x=>x.id))};
})();
