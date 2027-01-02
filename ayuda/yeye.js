/* Yeyé — ayuda de navegación de Llévatelo. No consulta datos, guarda mensajes ni llama a servicios externos. */
(function () {
  'use strict';
  const B = {
    panel:['Panel','resumen inicio indicadores pendientes', 'Consulta el resumen del concesionario y los pendientes. Los accesos del panel llevan a la sección donde puedes continuar cada gestión.'],
    solicitudes:['Solicitudes','solicitud cliente expediente registro crear registrar nueva cargar recaudo documento archivo rif rechazo corregir verificar identidad seguimiento estatus', 'En Solicitudes, pulsa Nueva solicitud y registra al cliente. Abre el expediente para revisar qué secciones faltan, cargar los recaudos y consultar el avance. Si Crédito solicita corregir un documento, lee la nota de rechazo y sustituye únicamente el archivo indicado.'],
    flota:['Mi flota','vehiculo carro auto inventario publicar cargar editar fotos', 'Abre Mi flota para consultar el inventario. Usa Cargar vehículo para registrar uno nuevo; entra en una ficha para actualizar su información o revisar observaciones.'],
    balance:['Balance y ventas','saldo venta pago balance liquidacion', 'Consulta las ventas y los montos que figuran en el balance de tu concesionario. Abre una operación para revisar su estado.'],
    calculadora:['Calculadora','simular simulacion cuota inicial monto plazo financiamiento calcular presupuesto', 'Indica el precio del vehículo, la inicial y el plazo. Revisa los importes estimados y guarda una propuesta si quieres conservarla. Una simulación no es una aprobación de financiamiento.'],
    propuestas:['Mis propuestas','propuesta cotizacion guardada recuperar simulacion', 'Aquí puedes consultar las propuestas que guardaste desde la Calculadora y ver su estado. Abre una propuesta para continuar desde sus datos.'],
    perfil:['Mi concesionario','concesionario empresa perfil datos contacto informacion cuenta', 'Consulta los datos registrados de tu concesionario. Si ves información incorrecta, usa las opciones de edición disponibles para tu cuenta.'],
    equipo:['Mi equipo','equipo asesor usuarios invitar acceso equipo permiso', 'Abre Mi equipo para gestionar los asesores del concesionario. Solo las cuentas con esa opción habilitada pueden gestionar su equipo.'],
    notif:['Notificaciones','notificacion aviso alerta mensaje pendiente', 'En Notificaciones puedes revisar los avisos de la plataforma y los pendientes de seguimiento. Abre el aviso para consultar su contexto.'],
    backoffice:['Cambiar de cuenta','cambiar cuenta concesionario perfil', 'Usa Cambiar de cuenta para volver al selector de cuentas disponibles. Solo tendrás acceso a los perfiles autorizados.'],
  };
  const C = {
    solicitudes:['Solicitudes','solicitud expediente cliente buscar estatus tablero lista identidad documentacion recaudo verificacion', 'Busca por nombre o expediente y abre Ver expediente para consultar el avance. Revisa la clasificación y los pendientes que correspondan a tu módulo.'],
    'tareas-credito':['Tareas','tarea pendiente seguimiento documento revision biometria cumplimiento kyc aml rechazar aprobar', 'Abre Tareas para ver las gestiones de tu área. Entra en el expediente y revisa el motivo de cada tarea. Si pertenece a otro departamento, úsala para seguimiento sin cambiar su decisión.'],
    aml:['Coincidencias AML','aml coincidencia alerta lista cumplimiento revision verificacion adicional', 'Abre Coincidencias AML y revisa las alertas pendientes de tu área. Consulta el expediente y registra la gestión mediante las opciones habilitadas, conservando la evidencia y las observaciones.'],
    cumplimiento:['Cumplimiento','cumplimiento kyc aml cuenta verificacion coincidencia identidad', 'Consulta los casos de Cumplimiento que están disponibles para tu perfil y sus alertas. Abre el detalle para revisar la evidencia antes de registrar cualquier gestión.'],
    ventas:['Ventas','venta expediente operacion etapa seguimiento', 'Abre Ventas para consultar las operaciones y su etapa. Busca el expediente; las acciones disponibles dentro de él dependen del módulo activo.'],
    aliados:['Aliados','aliado concesionario asesor propuesta cuenta aprobacion', 'Abre Aliados para revisar los concesionarios y sus operaciones disponibles. Entra en la ficha correspondiente para consultar las opciones habilitadas.'],
    cartera:['Cartera','cartera credito cuota vencimiento cobro mora atrasado historial', 'Busca un crédito en Cartera y abre el detalle para consultar cuotas, vencimientos y gestiones. Usa los filtros para centrarte en los casos que necesitas revisar.'],
    pagos:['Pagos','pago recibo soporte registrar validar conciliacion pendiente', 'Abre Pagos para consultar los registros. Usa las acciones de registro o revisión que estén habilitadas para tu módulo y verifica los datos antes de confirmar.'],
    dash:['Dashboard','dashboard resumen panel indicador', 'Consulta Dashboard para ver los indicadores operativos disponibles. Usa las secciones correspondientes para consultar el detalle.'],
    intel:['Inteligencia','inteligencia reportes indicadores analisis metricas', 'En Inteligencia puedes explorar los indicadores y filtros disponibles de la operación. Consulta el detalle de la información antes de interpretarla.'],
    credito:['Crédito','credito analisis score cartera expediente evaluacion', 'Abre Crédito para consultar las evaluaciones disponibles para tu perfil. Entra al expediente para ver los soportes y el estado.'],
    reporte:['Reporte','reporte informe excel exportar descargar', 'Selecciona el reporte y su período. Utiliza las acciones de descarga o envío que estén habilitadas para tu perfil.'],
    alquiler:['Alquiler','alquiler reserva devolucion entrega conciliacion contrato', 'En Alquiler consulta las operaciones disponibles; abre el detalle de la reserva o contrato para ver los pendientes y acciones de tu módulo.'],
    tec:['Tecnología','tecnologia automatizacion servidor error proceso', 'Consulta los procesos y estados disponibles en Tecnología. Si encuentras un error, identifica el proceso y su mensaje para informar a soporte.'],
    finanzas:['Finanzas','finanzas flujo indicador financiero informe', 'Abre Finanzas para consultar los indicadores y flujos disponibles. Selecciona el período y revisa los detalles; la guía no modifica cifras ni registros.'],
    'equipo-admin':['Equipo','equipo perfil usuario acceso modulo permiso administrador', 'En Equipo puedes consultar perfiles y gestionar sus accesos. Comprueba el usuario y los módulos asignados antes de guardar cambios.'],
  };
  const specifics = {
    'a:solicitudes': [
      ['documento archivo rif corregir reemplazar sustituir rechazo rechazado recaudo', 'Abre Solicitudes → selecciona el expediente → ubica el documento observado. Lee el motivo de rechazo, carga el archivo corregido y verifica que quede pendiente de revisión. No es necesario volver a crear la solicitud.'],
      ['nueva crear registrar montar iniciar solicitud cliente', 'En Solicitudes, pulsa Nueva solicitud, completa los datos solicitados y guarda. El expediente te mostrará los pasos para completar el registro y la verificación de identidad.'],
      ['estatus estado avance seguimiento terminar pendiente completar', 'En Solicitudes abre el expediente. El encabezado muestra el estado; revisa las secciones pendientes y las observaciones de Crédito. Completa lo solicitado antes de enviarlo a revisión.'],
      ['identidad verificar biometria enlace correo verificacion', 'Abre el expediente y revisa la sección de identidad. Sigue el enlace de verificación que se facilita al cliente y espera la actualización del estado. No compartas documentos de identidad por este chat.']
    ],
    'c:solicitudes':[
      ['documento archivo recaudo rechazar aprobar revision documental rif', 'Busca el expediente en Solicitudes y abre el detalle. Revisa cada documento y sus observaciones. Si tu perfil tiene la función de revisión documental, registra el resultado por archivo y explica el motivo de cualquier rechazo.'],
      ['estatus seguimiento tablero lista estado avance', 'Busca el expediente por nombre o referencia, usa los filtros y cambia entre las vistas disponibles. El estado de la solicitud y las tareas muestran qué falta por completar.']
    ],
    'c:tareas-credito':[
      ['biometria facial identidad prueba vida', 'En Tareas revisa las verificaciones biométricas asignadas a Crédito. Abre el expediente y consulta la evidencia antes de registrar la revisión.'],
      ['cumplimiento kyc aml coincidencia seguimiento', 'En Tareas puedes localizar verificaciones asignadas a Cumplimiento que correspondan a tu seguimiento. Abre el expediente y consulta estado y observaciones. El responsable registra su propia resolución.']
    ]
  };
  const norm = s => String(s || '').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim();
  const stop = new Set(['como','que','para','donde','quiero','necesito','puedo','hacer','ver','usar','tengo','esta','este','una','uno','por','con','los','las','del','mis','soy','ayuda','favor','sobre','cuando','cual']);
  const terms = q => [...new Set(norm(q).split(' ').filter(t=>t.length>2&&!stop.has(t)))];
  const score = (q,s) => {const ks=new Set(norm(s).split(' '));return q.reduce((n,t)=>n+(ks.has(t)?2:[...ks].some(k=>k.length>=5&&t.length>=5&&(k.startsWith(t)||t.startsWith(k)))?1:0),0)};
  function answer(q,ctx) {
    const dict=ctx.portal==='a'?B:C, allowed=ctx.modules.filter(m=>dict[m.id]);
    const t=terms(q);
    if (/^(hola|buenas|buenos dias|buenas tardes|saludos|hey)( yeye)?$/.test(norm(q))) return {text:'¡Hola! Soy Yeyé. Dime qué necesitas hacer o selecciona una de las secciones disponibles.'};
    if (/^(gracias|muchas gracias|mil gracias)$/.test(norm(q)))return {text:'¡Con gusto! Estoy aquí si necesitas ayuda con otra sección.'};
    if (/\b(contrasena|password|cedula|pasaporte|token|tarjeta|clave)\b/.test(norm(q)) && /\d{5,}|@/.test(q))return {text:'Por seguridad, no introduzcas contraseñas, cédulas, datos bancarios ni datos personales aquí. Puedo explicarte cómo usar las funciones de la plataforma.'};
    if (!allowed.length) return {text:'No veo módulos habilitados en esta sesión. Si necesitas acceso a una sección, consulta al responsable de tu cuenta.'};
    const ranked=allowed.map(m=>({m,points:score(t,dict[m.id][0]+' '+dict[m.id][1])})).sort((a,b)=>b.points-a.points);
    let match=ranked[0]?.points>0?ranked[0].m:null;
    if (ranked[0]?.points>0 && ranked[0]?.points===ranked[1]?.points && ctx.current) match=ranked.find(x=>x.points===ranked[0].points&&x.m.id===ctx.current)?.m||match;
    if (!match && /\b(como funciona|que hago|pasos|esta seccion|este modulo|por donde empiezo|ayuda)\b/.test(norm(q)))match=allowed.find(m=>m.id===ctx.current);
    if (!match) return {text:'No tengo una guía específica para esa consulta entre tus opciones habilitadas. Elige una sección o dime qué quieres realizar, por ejemplo, consultar una solicitud o completar una gestión.'};
    const row=dict[match.id], variants=specifics[ctx.portal+':'+match.id]||[];
    const detail=variants.map(v=>({v,n:score(t,v[0])})).sort((a,b)=>b.n-a.n)[0];
    return {text:detail?.n>=2?detail.v[1]:row[2],target:match.id,label:match.label||row[0]};
  }
  // Exporte solo para pruebas unitarias; el navegador no expone APIs de operación.
  if (typeof module!=='undefined'&&module.exports) { module.exports={answer,terms}; return; }
  if (typeof document==='undefined'||document.getElementById('yeye-helper'))return;
  const host=document.createElement('div');host.id='yeye-helper';host.hidden=true;
  const root=host.attachShadow({mode:'open'});
  const style=document.createElement('style');
  style.textContent=`
    :host{font-family:Inter,system-ui,-apple-system,sans-serif;position:fixed;bottom:max(24px,env(safe-area-inset-bottom));right:max(24px,env(safe-area-inset-right));z-index:58;line-height:1.5;color:#19195b}
    :host([hidden]){display:none}
    *{box-sizing:border-box}button,input{font:inherit}button{cursor:pointer}button:focus-visible,input:focus-visible{outline:3px solid #91d6fa;outline-offset:3px}
    .launch{display:flex;align-items:center;gap:11px;box-shadow:0 8px 24px #15155b36;border:0;border-radius:28px;padding:12px 20px 12px 12px;background:#0047ff;color:white;font-weight:750;min-height:52px}
    .mark{display:grid;place-items:center;width:32px;height:32px;background:#c8fd92;color:#19195b;border-radius:50%;font-size:19px;font-weight:800}
    .launch:hover{background:#063cce}.panel{width:min(372px,calc(100vw - 32px));height:min(560px,calc(100dvh - 100px));background:white;border:1px solid #dce1ec;border-radius:22px;box-shadow:0 20px 70px #19195b36;display:flex;flex-direction:column;overflow:hidden;margin-bottom:12px}
    [hidden]{display:none!important}.head{display:flex;align-items:center;gap:10px;background:#19195b;color:#fff;padding:16px 16px 14px}.head .mark{width:38px;height:38px;font-size:22px}.title{flex:1;font-size:17px;font-weight:800}.title small{display:block;color:#c8d4fa;font-weight:500;font-size:12px}.close{border:0;background:#ffffff19;border-radius:12px;color:#fff;width:38px;height:38px;font-size:22px}
    .chat{flex:1;overflow:auto;padding:17px;background:#f6f8fc;overscroll-behavior:contain}.bubble{font-size:14px;white-space:pre-line;overflow-wrap:anywhere;max-width:96%;background:#fff;padding:12px 14px;border:1px solid #e3e7ef;border-radius:4px 16px 16px 16px;margin-bottom:10px}.bubble.user{background:#e4edff;border-color:#d3e0ff;margin-left:auto;border-radius:16px 4px 16px 16px}
    .go,.chip{font-size:12.5px;color:#0047ff;background:#fff;border:1px solid #cbd9fd;border-radius:12px;font-weight:670;padding:9px 12px;max-width:100%;text-align:left}
    .go{margin-top:10px;display:block}.go:hover,.chip:hover{background:#edf3ff}.options{display:flex;gap:6px;flex-wrap:wrap;margin:4px 0 14px}.caption{font-size:12px;color:#62667d;margin:8px 0 6px;font-weight:650}
    .foot{padding:10px 13px 11px;border-top:1px solid #e5e8f1;background:#fff}.line{display:flex;gap:7px;align-items:center}input{width:100%;min-width:0;padding:11px 12px;border:1px solid #dce1ec;border-radius:12px;font-size:14px;color:#19195b;background:#fff}.send{border:0;border-radius:12px;background:#0047ff;color:white;padding:11px 13px;font-weight:700}.privacy{font-size:11px;color:#63687d;margin:8px 2px 0}.reset{font:inherit;background:none;border:0;color:#dbe4ff;font-size:11px;padding:6px;white-space:nowrap}
    @media(max-width:520px){:host{right:14px;bottom:max(14px,env(safe-area-inset-bottom))}.panel{height:min(540px,calc(100dvh - 86px));width:calc(100vw - 28px)}.launch{margin-left:auto}}
    @media(prefers-reduced-motion:reduce){*{scroll-behavior:auto}}
  `;
  root.append(style);
  const node=(tag,attrs={},txt)=>{const e=document.createElement(tag);for(const [k,v] of Object.entries(attrs)) k==='class'?e.className=v:e.setAttribute(k,v);if(txt)e.textContent=txt;return e};
  const launch=node('button',{class:'launch',type:'button','aria-expanded':'false','aria-label':'Abrir ayuda de Yeyé'});launch.append(node('span',{class:'mark','aria-hidden':'true'},'Y'),node('span',{},'Ayuda · Yeyé'));
  const panel=node('section',{class:'panel',role:'dialog','aria-label':'Yeyé, asistente de Llévatelo'});panel.hidden=true;
  const header=node('div',{class:'head'});const title=node('div',{class:'title'},'Yeyé');title.append(node('small',{},'Tu guía de Llévatelo'));const reset=node('button',{class:'reset',type:'button'},'Reiniciar');const close=node('button',{class:'close',type:'button','aria-label':'Cerrar chat'},'×');header.append(node('span',{class:'mark','aria-hidden':'true'},'Y'),title,reset,close);
  const chat=node('div',{class:'chat',role:'log','aria-live':'polite','aria-relevant':'additions'});const form=node('form',{class:'foot'});const line=node('div',{class:'line'});const input=node('input',{type:'text',placeholder:'¿Qué quieres hacer?',maxlength:'250','aria-label':'Pregunta a Yeyé',autocomplete:'off'});const send=node('button',{class:'send',type:'submit'},'Enviar');line.append(input,send);form.append(line,node('p',{class:'privacy'},'Solo ayuda de navegación. No incluyas datos de clientes.'));panel.append(header,chat,form);root.append(panel,launch);document.body.append(host);
  const visible=e=>{if(!e||e.disabled)return false;for(let x=e;x&&x!==document.body;x=x.parentElement)if(x.hidden||x.getAttribute('aria-hidden')==='true'||getComputedStyle(x).display==='none')return false;return true;};
  function getContext(){
    const portal=location.pathname.startsWith('/centro-gestion/')?'c':'a';
    let els=[],role='';
    if(portal==='a'){
      if(!document.body.classList.contains('pt-on')||!document.getElementById('pt'))return null;
      els=[...document.querySelectorAll('#ptside .pt-nav button[data-ptsec]')];
    }else{
      if(document.body.classList.contains('gated')||!visible(document.getElementById('app'))||!document.querySelector('#who #salir'))return null;
      els=[...document.querySelectorAll('#tabs button[data-t]'),document.getElementById('equipo-admin')];
      role=document.querySelector('#who [data-r][aria-checked="true"]')?.dataset.r||document.querySelector('#who .rolepill')?.textContent||'';
    }
    const dict=portal==='a'?B:C;
    const modules=els.filter(visible).map(e=>({id:portal==='a'?e.dataset.ptsec:e.dataset.t||'equipo-admin',el:e})).filter(m=>dict[m.id]).map(m=>({...m,label:dict[m.id][0]}));
    const current=modules.find(m=>m.el.getAttribute('aria-current')==='page'||m.el.getAttribute('aria-selected')==='true'||(m.id==='equipo-admin'&&m.el.getAttribute('aria-pressed')==='true'))?.id||'';
    // Role/menu signature resets all chat when profile changes (including logout).
    return modules.length?{portal,role,modules,current,signature:portal+':'+role+':'+modules.map(m=>m.id).join('|')}:null;
  }
  let context=null,signature='',opened=false;
  function bubble(text,kind='bot'){const b=node('div',{class:'bubble '+kind},text);chat.append(b);return b;}
  function navigate(id,label){
    const c=getContext(),target=c?.modules.find(m=>m.id===id);
    if(!target){bubble('Esta sección ya no está disponible en tu perfil.');return;}
    target.el.click();setOpen(false);
  }
  function respond(question){
    const c=getContext();if(!c)return;
    bubble(question,'user');const a=answer(question,c);const b=bubble(a.text);
    if(a.target){const go=node('button',{type:'button',class:'go'},'Abrir '+a.label+' →');go.addEventListener('click',()=>navigate(a.target,a.label));b.append(go);}
    // Keep resource use bounded, and never persist text.
    while(chat.children.length>40)chat.firstChild.remove();
    chat.scrollTop=chat.scrollHeight;
  }
  function welcome(){chat.replaceChildren();input.value='';bubble('¡Hola! Soy Yeyé. Puedo guiarte para usar las secciones que tienes habilitadas. ¿Qué necesitas hacer?');if(!context)return;
    chat.append(node('p',{class:'caption'},'Tus secciones disponibles'));const opts=node('div',{class:'options'});
    for(const m of context.modules){const btn=node('button',{type:'button',class:'chip'},m.label);btn.addEventListener('click',()=>{const c=getContext();if(!c?.modules.some(x=>x.id===m.id))return;const dict=c.portal==='a'?B:C;const b=bubble(dict[m.id][2]);const go=node('button',{type:'button',class:'go'},'Abrir '+m.label+' →');go.addEventListener('click',()=>navigate(m.id,m.label));b.append(go);chat.scrollTop=chat.scrollHeight;});opts.append(btn);}chat.append(opts);chat.scrollTop=0;
  }
  function setOpen(flag){opened=flag;panel.hidden=!flag;launch.setAttribute('aria-expanded',String(flag));if(flag){sync();if(!chat.childElementCount)welcome();input.focus();}else if(!host.hidden)launch.focus();}
  function sync(){
    const c=getContext();context=c;
    const next=c?.signature||'';
    if(next!==signature){signature=next;chat.replaceChildren();input.value='';if(c&&opened)welcome();}
    host.hidden=!c;
    if(!c&&opened){opened=false;panel.hidden=true;launch.setAttribute('aria-expanded','false');}
  }
  launch.addEventListener('click',()=>setOpen(!opened));close.addEventListener('click',()=>setOpen(false));reset.addEventListener('click',welcome);
  root.addEventListener('keydown',e=>{if(e.key==='Escape'&&opened){e.stopPropagation();setOpen(false);}});
  form.addEventListener('submit',e=>{e.preventDefault();const q=input.value.trim();if(!q)return;input.value='';respond(q);input.focus();});
  // Only observe menu/auth structure and attributes (never customer content).
  let queued=false;const schedule=()=>{if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;sync();});};
  const obs=new MutationObserver(entries=>{if(entries.some(e=>e.target===document.body||e.target.id==='app'||e.target.id==='pt'||e.target.id==='who'||e.target.id==='tabs'||e.target.id==='ptside'||e.target.closest?.('#who,#tabs,#ptside')))schedule();});
  obs.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden','class','aria-hidden','aria-selected','aria-checked','aria-current','aria-pressed']});
  window.addEventListener('hashchange',schedule);sync();
})();
