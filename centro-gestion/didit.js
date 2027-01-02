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
  if(!['ventas','seguimiento','coincidencias','cotejarAml'].includes(accion))return consultar(accion,id,paso);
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
  const origen=a.complementario?'AML complementario':'AML del registro';
  const total=a.total==null?'Sin total confirmado':a.total===0?'Sin coincidencias':a.total===1?'1 posible coincidencia':a.total+' posibles coincidencias';
  const datos=[origen,traducir(a.estado),total,a.riesgo!=null?'Riesgo '+a.riesgo+'/100':'',fecha(a.en),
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
    ${d.aml?.complementario?'<p class="kmeta">La consulta AML se realizó después del registro. El PDF de la sesión original conserva el resultado de esa fecha.</p>':''}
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
    <p class="kmeta">Control AML · ${esc(traducir(d.estado))}${d.riesgo!=null?' · Riesgo '+esc(d.riesgo)+'/100':''}</p>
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
function montarAml(root){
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
  let filas=[],filtro='pendiente',guardando=false,disponible=false;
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
        ${a.estado?estadoAml(a):'<p class="kmeta">Registros encontrados · '+esc(a.total)+'</p>'}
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
window.CentroDidit={montarAml,montar,informe,ids:async()=>new Set((await api('ventas')).lista.map(x=>x.id))};
})();
