{
const S={an:[],anf:'por_aprobar',cuf:'documentos_aprobados',ct:'sol',acredLink:'',devs:[],devOk:false,caps:{},capLoading:{},perfiles:[],solicitudes:[],mods:[],super:false,me:null,scores:{},wk:0,tab:'cartera',f:'todos',q:'',pf:'pendiente',rep:null,role:'cobranza',canEdit:false,canWrite:true,uid:null,cred:[],pagos:[],val:{},gest:[],reps:{},names:{},loaded:false,files:[]};
let db=null,user=null,assets=null,downloads=null,lastFocus=null;
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const usd=n=>'$'+(Number(n)||0).toLocaleString('es-VE',{minimumFractionDigits:2,maximumFractionDigits:2});
const pad=n=>String(n).padStart(2,'0');
const iso=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const today=()=>S.hoy||iso(new Date());
const dmy=s=>s?s.slice(8,10)+'/'+s.slice(5,7)+'/'+s.slice(0,4):'—';
const dm=s=>s?s.slice(8,10)+'/'+s.slice(5,7):'—';
const MES=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const DIA=['domingo','lunes','martes','miércoles','jueves','viernes','sábado'];
const nowIso=()=>new Date().toISOString();
const localDay=isoTs=>isoTs?iso(new Date(isoTs)):'';
const localTime=isoTs=>{if(!isoTs)return '';const d=new Date(isoTs);return pad(d.getHours())+':'+pad(d.getMinutes())};
S.rep=today();
function due(start,k,dia){const y=+start.slice(0,4),m=+start.slice(5,7)-1+k;const d=new Date(y,m,1);const last=new Date(d.getFullYear(),d.getMonth()+1,0).getDate();d.setDate(Math.min(dia||+start.slice(8,10),last));return iso(d)}
function d360(a,b){let y1=+a.slice(0,4),m1=+a.slice(5,7),d1=+a.slice(8,10),y2=+b.slice(0,4),m2=+b.slice(5,7),d2=+b.slice(8,10);if(d1===31)d1=30;if(d2===31&&d1>=30)d2=30;return 360*(y2-y1)+30*(m2-m1)+(d2-d1)}
function daysTo(s){const a=new Date(today()+'T00:00'),b=new Date(s+'T00:00');return Math.round((b-a)/864e5)}
function rel(s){const d=daysTo(s);if(d===0)return 'hoy';if(d===1)return 'mañana';if(d===-1)return 'ayer';return d>0?'en '+d+' días':'hace '+(-d)+' días'}
function nameOf(u){return (u&&S.names[u])||'Alguien'}
function initials(n){return String(n||'?').replace(/\(.*?\)/g,'').trim().split(/\s+/).slice(0,2).map(w=>w[0]).join('').toUpperCase()}
function parseMonto(v){v=String(v||'').replace(/[^\d.,-]/g,'');if(v.includes(',')&&v.includes('.'))v=v.replace(/\./g,'').replace(',','.');else if(v.includes(','))v=v.replace(',','.');const n=parseFloat(v);return isFinite(n)?Math.round(n*100)/100:NaN}
function parseNum(v){v=String(v||'').replace(/[^\d.,-]/g,'');if(!v.includes(',')&&/^-?\d{1,3}(\.\d{3})+$/.test(v))v=v.replace(/\./g,'');else if(v.includes(',')&&v.includes('.'))v=v.replace(/\./g,'').replace(',','.');else if(v.includes(','))v=v.replace(',','.');const n=parseFloat(v);return isFinite(n)?n:NaN}
const limpiar=t=>String(t||'').replace(/En el Drive: V[íi]ctor (Lares )?carg[óo]/gi,'Registrado contablemente:').replace(/Pago cargado por V[íi]ctor en el Drive\.?/gi,'Pago registrado contablemente.').replace(/V[íi]ctor (Lares )?(lo |los )?carg[óo]/gi,'Se registró').replace(/V[íi]ctor (Lares )?(lo |los )?carga/gi,'se registra').replace(/(cargad[oa]s? )?por V[íi]ctor( Lares)?/gi,'registrado contablemente').replace(/falta(n)? en el Drive/gi,'pendiente$1 de registro contable').replace(/(aún )?no (aparece|está) en el Drive/gi,'pendiente de registro contable').replace(/en el Drive/gi,'en contabilidad').replace(/del Drive/gi,'de contabilidad').replace(/al Drive/gi,'a contabilidad').replace(/el Drive/gi,'contabilidad').replace(/\bDrive\b/g,'contabilidad').replace(/V[íi]ctor( Lares)?/g,'Contabilidad').replace(/CAJA Y BANCO|Caja y Banco/g,'caja y bancos');
const SINCTA='Cuenta sin identificar',formaDe=p=>p.metodo&&!/^Registrado (en el Drive|contablemente)$/.test(p.metodo)?p.metodo:'',dondeTxt=p=>[p.cuenta,formaDe(p)].filter(Boolean).join(' · ')||'—';
function estadoPago(p){if(p.historico)return 'validado';const v=S.val[p.id];return v?v.estado:'pendiente'}
const cn=id=>S.cred.find(c=>c.id===id)||{cliente:'Crédito eliminado',placa:'—',origen:''};
const isVal=()=>S.role==='admin'&&S.mods.includes('admin');
const isCob=()=>S.role==='cobranza'&&S.mods.includes('cobranza');

function toast(t,label,fn){const e=$('toast'),b=$('tact');$('ttx').textContent=t;if(label){b.hidden=false;b.textContent=label;b.onclick=()=>{e.classList.remove('on');fn()}}else b.hidden=true;e.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove('on'),label?6500:3500)}

function calc(c){
  const corte=c.corte||'2026-12-01',t=today(),n=c.cuotasRest||0,cu=+c.cuota||0,base=+c.vencido||0,adj=+c.ajuste||0;
  const mine=S.pagos.filter(p=>p.creditoId===c.id&&(p.fecha||'')>=corte&&(p.fecha||'')<=t);
  const pagado=mine.filter(p=>estadoPago(p)==='validado').reduce((s,p)=>s+(+p.monto||0),0);
  const porVal=mine.filter(p=>estadoPago(p)==='pendiente').reduce((s,p)=>s+(+p.monto||0),0);
  const dues=[];for(let k=0;k<n;k++)dues.push(due(c.proximo,k,c.dia));
  const ME=moraEng(c,dues),pagC=pagado-ME.pagada;
  const cum=k=>k<0?base:base+adj+cu*(k+1);
  const past=dues.filter(d=>d<=t).length;const E=cum(past-1);
  const venc=Math.max(0,E-pagC);
  let prox=null,mprox=0;
  for(let k=past;k<n;k++){if(cum(k)>pagC+0.005){prox=dues[k];mprox=cum(k)-Math.max(pagC,cum(k-1));break}}
  let desde=null;
  if(venc>0.005){if(pagC+0.005<base)desde=c.vencidoDesde||null;else{for(let k=0;k<past;k++)if(cum(k)>pagC+0.005){desde=dues[k];break}}}
  const fm=t.slice(0,7);let lastM=-1;dues.forEach((d,i)=>{if(d.slice(0,7)<=fm)lastM=i});
  const mes=Math.max(0,cum(lastM)-pagC);
  const prom=S.gest.filter(x=>x.creditoId===c.id&&x.promesaFecha&&x.promesaFecha>=t).sort((a,b)=>(b.en||'').localeCompare(a.en||''))[0];
  const sinPlan=!n&&!base&&!cu;
  let est,cls,av,grp;
  if(venc>0.005){est='Vencido';cls='t-v';av='v';grp='venc'}
  else if(sinPlan){est=c.dia?'Cuota por definir':'Sin plan de cuotas';cls='t-n';av='';grp='sin'}
  else if(prox&&daysTo(prox)<=7){est='Vence '+rel(prox);cls='t-p';av='p';grp='semana'}
  else if(!prox){est='Liquidado';cls='t-ok';av='ok';grp='pagado'}
  else{est='Al día';cls='t-ok';av='ok';grp='luego'}
  const total=venc+(prox&&daysTo(prox)<=31?mprox:0);
  return {me:ME,pagC,exMes:cum(lastM),pagado,porVal,venc,prox,mprox:Math.max(0,mprox),mes,est,cls,av,grp,prom,dues,cum,desde,sinPlan,total,past};
}

function kpis(){
  if(S.tab==='equipo'&&S.super){$('kpis').innerHTML='';$('npend').hidden=true;$('sub').textContent='Configuración · Gestión de accesos y equipo';return}
  if(S.role==='cumplimiento'&&S.tab==='tareas-credito'){$('kpis').innerHTML='';$('npend').hidden=true;$('sub').textContent='Cumplimiento · Tareas de KYC y AML';return}
  if(S.role==='credito'){$('kpis').innerHTML='';$('npend').hidden=true;$('sub').textContent='Crédito · Solicitudes y tareas';return}
  if(S.tab==='aml'){$('kpis').innerHTML='';$('npend').hidden=true;$('sub').textContent='Cumplimiento · Revisión AML';return}
  if(S.tab==='solicitudes'){$('kpis').innerHTML='';$('npend').hidden=true;$('sub').textContent='Solicitudes · Registro directo y Aliados';return}
  if(S.role==='aliados'){$('kpis').innerHTML='';$('npend').hidden=true;$('sub').textContent='Aliados · concesionarios, cuentas y propuestas del simulador';return}
  if(S.role==='alquiler'){$('kpis').innerHTML='';$('npend').hidden=true;$('sub').textContent='Alquiler · flota, reservas, entregas y cuentas por cobrar';return}
  if(S.role==='tecnologia'){$('kpis').innerHTML='';$('npend').hidden=true;$('sub').textContent='Tecnología · procesos automáticos del servidor';return}
  if(soloLim()){$('kpis').innerHTML='';$('npend').hidden=true;if(S.mods.includes('cumplimiento')){const n=anList().length;$('sub').textContent='Cumplimiento · '+n+' '+(n===1?'solicitud':'solicitudes')}else $('sub').textContent=S.role==='aliados'?'Aliados':'Ventas';return}
  let v=0,nv=0,m=0;S.cred.forEach(c=>{const k=calc(c);v+=k.venc;if(k.venc>0.005)nv++;m+=k.mes});
  const fm=today().slice(0,7),mn=MES[+fm.slice(5,7)-1];
  const cobL=S.pagos.filter(p=>estadoPago(p)==='validado'&&(p.fecha||'').slice(0,7)===fm);
  const cob=cobL.reduce((s,p)=>s+(+p.monto||0),0);
  const pend=S.pagos.filter(p=>estadoPago(p)==='pendiente');
  const pm=pend.reduce((s,p)=>s+(+p.monto||0),0);
  $('kpis').innerHTML=`
   <button class="kpi bad" data-go="venc"><b class="num">${esc(usd(v))}</b><span class="l">Vencido por cobrar</span><small>${nv} ${nv===1?'cliente':'clientes'} con atraso</small></button>
   <div class="kpi"><b class="num">${esc(usd(m))}</b><span class="l">Falta por cobrar en ${mn}</span><small>incluye lo vencido</small></div>
   <div class="kpi ok"><b class="num">${esc(usd(cob))}</b><span class="l">Cobrado en ${mn}</span><small>${cobL.length} ${cobL.length===1?'pago registrado':'pagos registrados'}</small></div>
   <button class="kpi" data-go="pend"><b class="num">${esc(usd(pm))}</b><span class="l">Pendiente de registro</span><small>${pend.length} ${pend.length===1?'pago reportado pendiente de registro contable':'pagos reportados pendientes de registro contable'}</small></button>`;
  const np=$('npend');np.hidden=!pend.length;np.textContent=pend.length;np.setAttribute('aria-label',pend.length+' pendientes de registro contable');
  const d=new Date();$('sub').textContent=DIA[d.getDay()][0].toUpperCase()+DIA[d.getDay()].slice(1)+' '+d.getDate()+' de '+MES[d.getMonth()]+' · '+S.cred.length+' créditos en cartera';
}

function who(){
  const w=$('who'),me=S.me||{};
  const seg=S.mods.length>1?`<div class="seg" role="radiogroup" aria-label="Módulo">${S.mods.map(k=>`<button role="radio" data-r="${k}" aria-checked="${S.role===k}">${(MODS.find(x=>x[0]===k)||[0,k])[1]}</button>`).join('')}</div>`:`<span class="rolepill">${(MODS.find(x=>x[0]===S.role)||[0,''])[1]}${S.role==='finanzas'?' · solo lectura':''}</span>`;
  w.innerHTML=seg+(S.super?`<button type="button" id="equipo-admin" class="equipo-admin" data-admin-equipo aria-pressed="${S.tab==='equipo'}" title="Gestión de usuarios y accesos">Equipo</button>`:'')+`<button class="usr" id="salir" title="${esc(S.uid||'')}"><span class="uav" aria-hidden="true">${esc(initials(me.nombre||S.uid||'?'))}</span><span class="un">${esc((me.nombre||'').split(' ')[0]||'Salir')}</span><span class="vh">· cerrar sesión</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M15 17l5-5-5-5M20 12H9M12 4H5v16h7"/></svg></button>`;
  const vis=VIS[S.role]||VIS.cobranza;
  if(!(S.tab==='equipo'&&S.super)&&!vis.includes(S.tab))S.tab=vis[0];
  document.querySelectorAll('.tab').forEach(b=>b.hidden=!vis.includes(b.dataset.t));
  $('tabs').parentElement.hidden=S.tab==='equipo';
  concTab(); ventasBadge();
  $('fab').hidden=!(isCob()&&S.loaded&&(S.tab==='cartera'||S.tab==='pagos'));
  {const sg=w.querySelector('.seg'),on=sg&&sg.querySelector('[aria-checked=true]');if(on&&sg.scrollWidth>sg.clientWidth)sg.scrollLeft=Math.max(0,on.offsetLeft-sg.offsetLeft-(sg.clientWidth-on.offsetWidth)/2)}
}

const VIS={cobranza:['dash','intel','cartera','pagos','ventas','reporte'],credito:['solicitudes','tareas-credito'],admin:['dash','pagos','ventas','alquiler','reporte','finanzas'],finanzas:['finanzas','intel','dash','cartera','pagos','ventas','reporte'],cumplimiento:['tareas-credito','aml','solicitudes','cumplimiento'],comercial:['solicitudes','ventas'],legal:['ventas'],mercadeo:['ventas'],operaciones:['ventas'],aliados:['aliados'],alquiler:['alquiler'],tecnologia:['tec']};
const INICIO={cobranza:'cartera',credito:'solicitudes',admin:'ventas',finanzas:'finanzas',cumplimiento:'tareas-credito',comercial:'solicitudes',legal:'ventas',mercadeo:'ventas',operaciones:'ventas',aliados:'aliados',alquiler:'alquiler',tecnologia:'tec'};
const canScore=()=>(S.role==='credito'&&S.mods.includes('credito'))||(S.role==='admin'&&S.mods.includes('admin'));
const GRUPOS=[['venc','Vencidos','var(--red)'],['semana','Vencen en los próximos 7 días','#e0a100'],['luego','Al día','var(--green)'],['pagado','Liquidados','var(--green)'],['sin','Sin plan de cuotas','#9aa0b8']];
const FILTROS=[['todos','Todos',()=>true],['venc','Vencidos',r=>r.k.grp==='venc'],['singes','Vencidos sin gestión',r=>!!(r.sg&&r.sg.alerta)],['prev','Preventiva',r=>!!r.pv],['legal','Para Legal',r=>!!(r.lg&&!r.lg.ref)],['semana','Esta semana',r=>r.k.grp==='semana'],['prom','Con promesa',r=>!!r.k.prom],['val','Pendiente de registro',r=>r.k.porVal>0],['sinplan','Sin plan de cuotas',r=>r.k.grp==='sin'],['liq','Liquidados',r=>r.k.grp==='pagado'],['ce','Cobro especial',r=>r.c.ce],['vegas','Cartera Vegas',r=>r.c.origen==='Vegas'],['llev','Llévatelo',r=>r.c.origen==='Llévatelo']];
const ICM='<svg class="ci" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>';
const ICT='<svg class="ci" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/></svg>';
function contacto(c){if(c.ce&&c.ceGestor){const g=c.ceGestor;return {gestor:g,tel:(S.gestores||{})[g]||'',correo:''}}return {gestor:'',tel:c.telefono||'',correo:c.correo||''}}
function lineaContacto(c){const k=contacto(c);if(k.gestor)return `<span class="ct">${ICT}<span>Cobro especial · contactar a <b>${esc(k.gestor)}</b>: ${k.tel?esc(k.tel):'teléfono por cargar'}</span></span>`;
  const p=[];if(k.correo)p.push(`<span class="ct">${ICM}<span>${esc(k.correo)}</span></span>`);if(k.tel)p.push(`<span class="ct">${ICT}<span>${esc(k.tel)}</span></span>`);return p.length?p.join(''):'<span class="ct meta">Sin correo ni teléfono cargados</span>'}
function rowHtml({c,k,sg,pv,lg,tr}){
  const right=k.venc>0.005?`<div class="amt v"><b class="num">${esc(usd(k.venc))}</b><span>${k.desde?'vencido '+esc(rel(k.desde)):'vencido'}</span></div>`
    :k.prox?`<div class="amt"><b class="num">${esc(usd(k.mprox))}</b><span>${esc(dm(k.prox))} · ${esc(rel(k.prox))}</span></div>`
    :`<div class="amt"><b class="num" style="color:var(--mute)">${esc(usd(c.saldo))}</b><span>saldo</span></div>`;
  const tags=[lg?(lg.ref?`<span class="tag t-b">En Legal · día ${lg.d} de mora</span>`:`<span class="tag t-sg">Remitir a Legal · día ${lg.d} de mora</span>`):(tr?`<span class="tag t-n">Día ${tr.d} de mora</span>`:''),sg?(sg.alerta?`<span class="tag t-sg">${sg.nunca?'Sin gestión registrada':'Sin gestión hace '+sg.dias+' días'}</span>`:`<span class="tag t-n">Gestión hace ${sg.dias===0?'hoy':sg.dias===1?'1 día':sg.dias+' días'}</span>`):'',pv?`<span class="tag t-pv${pv.hecha?' ok':''}">${esc(pv.l)} · ${pv.hecha?'gestionada':'gestión pendiente'}</span>`:'',k.venc>0.005&&k.prox?`<span class="tag t-n">Próxima ${esc(usd(k.mprox))} el ${esc(dm(k.prox))}</span>`:'',k.prom?`<span class="tag t-b">Promete ${k.prom.promesaMonto?esc(usd(k.prom.promesaMonto))+' ':''}el ${esc(dm(k.prom.promesaFecha))}</span>`:'',k.porVal>0?`<span class="tag t-p">${esc(usd(k.porVal))} pendiente de registro</span>`:''].join('');
  return `<li><button class="row" data-c="${esc(c.id)}" aria-label="${esc(c.cliente)}, ${esc(k.est)}">
   <span class="av ${k.av}" aria-hidden="true">${esc(initials(c.cliente))}</span>
   <span class="info"><span class="nm">${esc(c.cliente)}${c.ce?` <span class="tag ce" title="Cobro especial">C.E${c.ceGestor?' · '+esc(c.ceGestor):''}</span>`:''}</span><span class="meta">${esc(c.vehiculo)} ${esc(c.anio||'')} · ${esc(c.placa||'sin placa')}${c.cedula?' · CI '+esc(c.cedula):''}<span class="dd">${c.dia?' · día '+esc(c.dia):''}</span></span><span class="cts">${lineaContacto(c)}</span></span>
   ${right}<span class="tags">${tags}</span></button></li>`;
}

function payCard(p){
  const c=cn(p.creditoId),v=S.val[p.id],e=estadoPago(p),caps=p.capturas||[];
  const first=caps.find(id=>/^[A-Za-z0-9_-]{8,64}$/.test(id));if(first)capSrc(first);
  const pdf=first&&p.capTipos&&p.capTipos[first]==='pdf';
  const shot=first?(pdf?`<button class="noimg" data-pdf="${esc(first)}" style="border:0">Ver PDF</button>`:`<button class="shotb" data-z="${esc(p.id)}" aria-label="Ver captura de ${esc(c.cliente)}"><img class="shot" src="${capSrc(first)}" alt="">${caps.length>1?`<span class="shotn">+${caps.length-1}</span>`:''}</button>`):'<div class="noimg">Sin captura</div>';
  const tag=p.fuente==='drive'?'<span class="tag t-b">Registrado contablemente</span>':e==='validado'?'<span class="tag t-ok">Registrado contablemente</span>':e==='rechazado'?'<span class="tag t-v">Rechazado</span>':'<span class="tag t-p">Pendiente de registro</span>';
  const k=S.cred.find(x=>x.id===p.creditoId)?calc(c):null;
  let acts='';
  if(e==='validado'&&!(v&&v.recibo)&&(isVal()||isCob()))acts+=`<button class="btn sm" data-emit="${esc(p.id)}">Emitir recibo</button>`;
  if(e==='validado'&&v&&v.recibo)acts+=`<button class="btn sm" data-rec="${esc(p.id)}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 4v11m0 0-4-4m4 4 4-4M5 20h14"/></svg>Recibo N° ${fmtN(v.recibo.numero)}</button>`;
  if(e==='pendiente'&&(isCob()||isVal()))acts=`<button class="btn o sm" data-del="${esc(p.id)}">Eliminar</button>`;
  return `<article class="pay">${shot}<div>
   <div class="nm">${esc(c.cliente)} ${tag}</div><div class="meta">${esc(c.placa)} · ${esc(c.vehiculo||'')}</div>
   <div class="big num">${esc(usd(p.monto))}</div>
   <div class="meta">${[p.cuenta?'Cayó en <b>'+esc(p.cuenta)+'</b>':'',esc(formaDe(p)),p.referencia?'Ref. <b>'+esc(limpiar(p.referencia))+'</b>':'','pagó el '+esc(dmy(p.fecha))].filter(Boolean).join(' · ')}</div>
   <div class="meta">Registró ${esc(nameOf(p.por))} el ${esc(dmy(localDay(p.en)))} a las ${esc(localTime(p.en))}</div>
   ${p.nota?`<div class="meta">“${esc(limpiar(p.nota))}”</div>`:''}
   
   ${v&&e==='rechazado'?`<div class="why">Rechazado por ${esc(nameOf(v.por))}: ${esc(v.motivo||'sin motivo')}</div>`:''}
   ${v&&v.recibo&&e==='validado'?`<div class="meta">Recibo emitido por ${esc(nameOf(v.por))} el ${esc(dmy(localDay(v.en)))} a las ${esc(localTime(v.en))}</div>`:''}
   </div>${acts?`<div class="acts">${acts}</div>`:''}</article>`;
}
function pagos(){
  const cnt=k=>S.pagos.filter(p=>k==='todos'||estadoPago(p)===k).length;
  const ch=[['pendiente','Pendientes de registro'],['validado','Registrados']].concat(cnt('rechazado')?[['rechazado','Rechazados']]:[]).concat([['todos','Todos']]);
  const l=S.pagos.filter(p=>(S.pf==='todos'||estadoPago(p)===S.pf)).sort((a,b)=>S.pf==='pendiente'?(a.en||'').localeCompare(b.en||''):(b.en||'').localeCompare(a.en||''));
  const emptyTxt={pendiente:['Sin pagos pendientes',''],validado:['Todavía no hay pagos registrados',''],rechazado:['Ningún pago rechazado',''],todos:['Todavía no hay pagos','Registra el primero desde la cartera.']}[S.pf];
  return `<div class="tool"><div class="chips" role="group" aria-label="Filtrar pagos" style="margin:0;flex:1">${ch.map(([k,t])=>`<button class="chip" data-pf="${k}" aria-pressed="${S.pf===k}">${t} <span class="c">${cnt(k)}</span></button>`).join('')}</div>
  ${isCob()?'<button class="btn dk" data-np=""><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>Registrar pago</button>':''}</div>
  
  ${l.length?`<div class="pays">${l.map(payCard).join('')}</div>`:`<div class="empty"><b>${emptyTxt[0]}</b>${emptyTxt[1]}</div>`}`;
}

function repData(d){
  const val=S.pagos.filter(p=>estadoPago(p)==='validado'&&(p.fecha||'')===d);
  const rech=S.pagos.filter(p=>{const v=S.val[p.id];return v&&v.estado==='rechazado'&&localDay(v.en)===d});
  const pend=S.pagos.filter(p=>estadoPago(p)==='pendiente');
  const ges=S.gest.filter(g=>(g.fecha||'')===d);
  return {val,rech,pend,ges};
}
const COLS=[
 ['Cliente',[['cliente','Nombre',c=>c.cliente],['cedula','CI / RIF',c=>c.cedula||''],['correo','Correo',c=>c.correo||''],['telefono','Teléfono',c=>c.telefono||''],['direccion','Dirección',c=>c.direccion||'']]],
 ['Vehículo',[['vehiculo','Vehículo',c=>c.vehiculo||''],['anio','Año',c=>c.anio||''],['placa','Placa',c=>c.placa||''],['fechaVenta','Fecha de venta',c=>c.fechaVenta?dmy(c.fechaVenta):'']]],
 ['Crédito',[['origen','Cartera',c=>c.origen||''],['ce','Cobro especial',c=>c.ce?'Sí':'No'],['gestor','Responsable cobro especial',c=>c.ce?c.ceGestor||'':''],['contacto','Teléfono de contacto',c=>contacto(c).tel],['precio','Precio de venta',c=>+c.precio||''],['financiado','Monto financiado',c=>+c.financiado||''],['cuota','Cuota mensual',c=>+c.cuota||0],['dia','Día de cobro',c=>c.dia||''],['cuotasRest','Cuotas por pagar',c=>c.cuotasRest||0]]],
 ['Saldos y cobro',[['saldo','Saldo al corte',c=>+c.saldo||0],['pagado','Cobrado desde el corte',(c,k)=>k.pagado],['saldoAct','Saldo actual estimado',(c,k)=>Math.max(0,(+c.saldo||0)-k.pagado)],['venc','Vencido hoy',(c,k)=>k.venc],['dias','Días de atraso',(c,k)=>k.venc>0.005&&k.desde?-daysTo(k.desde):0],['prox','Próximo cobro',(c,k)=>k.prox?dmy(k.prox):''],['mprox','Monto próximo cobro',(c,k)=>k.mprox],['estado','Estado',(c,k)=>k.est]]],
 ['Score y notas',[['score','Score crediticio',c=>S.scores[c.id]&&S.scores[c.id].score!=null?+S.scores[c.id].score:''],['banda','Banda del score',c=>{const x=S.scores[c.id];return x&&x.score!=null?banda(+x.score)[0]:''}],['semaforo','Semáforo de pago',(c,k)=>semaforo(c,k)[0]],['obs','Observaciones',c=>c.obs||'']]]
];
const ALLC=COLS.flatMap(g=>g[1]);
const PRESETS=[['contacto','Contacto',['cliente','cedula','correo','telefono','gestor','contacto']],['saldos','Saldos',['cliente','cedula','vehiculo','placa','financiado','saldoAct','venc','prox','mprox']],['venta','Ventas',['cliente','cedula','correo','vehiculo','anio','placa','fechaVenta','precio','financiado','origen']],['todo','Todo',ALLC.map(c=>c[0])]];
function selCols(){if(!S.xc){let v=null;try{v=JSON.parse(localStorage.getItem('cyc_xc')||'null')}catch{}S.xc=Array.isArray(v)&&v.length?v:['cliente','cedula','correo','vehiculo','placa','financiado','saldoAct']}return S.xc}
function filasCartera(){const f=S.xf||'todas';return S.cred.filter(c=>{const k=calc(c);return f==='todas'||(f==='vegas'&&c.origen==='Vegas')||(f==='llev'&&c.origen==='Llévatelo')||(f==='venc'&&k.venc>0.005)||(f==='aldia'&&k.venc<=0.005)||(f==='ce'&&c.ce)}).sort((a,b)=>(a.cliente||'').localeCompare(b.cliente||''))}
function bloqueCartera(dlg){
  const sel=selCols(),n=filasCartera().length;
  return `<section class="${dlg?'':'card '}xc" aria-labelledby="xc-t" style="margin-top:0">${dlg?'<p class="meta" style="margin:-6px 0 12px">Elige qué columnas quieres en el archivo. La selección se queda guardada.</p>':'<div class="wkh"><div><h3 id="xc-t">Descargar cartera</h3><p class="meta">Elige qué columnas quieres en el archivo. La selección se queda guardada para la próxima vez.</p></div></div>'}
   <div class="bar" role="group" aria-label="Selecciones rápidas">${PRESETS.map(([k,l])=>`<button class="chip" data-xp="${k}">${l}</button>`).join('')}<button class="chip" data-xp="ninguna">Ninguna</button></div>
   <div class="xg">${COLS.map(([g,cols])=>`<fieldset><legend>${g}</legend>${cols.map(([k,l])=>`<label class="xk"><input type="checkbox" data-xk="${k}" ${sel.includes(k)?'checked':''}><span>${l}</span></label>`).join('')}</fieldset>`).join('')}</div>
   <div class="xf"><div class="f"><label for="xf">Clientes</label><select id="xf">${[['todas','Toda la cartera'],['vegas','Solo cartera Vegas'],['llev','Solo Llévatelo'],['venc','Solo vencidos'],['aldia','Solo al día'],['ce','Solo cobro especial']].map(([v,l])=>`<option value="${v}" ${(S.xf||'todas')===v?'selected':''}>${l}</option>`).join('')}</select></div>
    <button class="btn" id="xdl" ${sel.length?'':'disabled'}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 4v11m0 0-4-4m4 4 4-4M5 20h14"/></svg>Descargar ${n} ${n===1?'cliente':'clientes'} · ${sel.length} ${sel.length===1?'columna':'columnas'}</button></div>
  </section>`;
}
function xcRefresh(k){if($('sheet').classList.contains('on')&&$('panel').querySelector('.xc'))openXc();else render();if(k){const n=document.querySelector('[data-xk="'+k+'"]');n&&n.focus()}}
function openXc(){const sc=$('panel').querySelector('.pb');if($('sheet').classList.contains('on')&&$('panel').querySelector('.xc')){sc.innerHTML=bloqueCartera(true);return}open('Descargar cartera',bloqueCartera(true))}
async function descargarCartera(){
  const sel=selCols(),cols=ALLC.filter(c=>sel.includes(c[0]));if(!cols.length){toast('Elige al menos una columna.');return}
  if(!window.XLSX){toast('No cargó el generador de Excel. Recarga la página.');return}
  const rows=[cols.map(c=>c[1]),...filasCartera().map(c=>{const k=calc(c);return cols.map(col=>{const v=col[2](c,k);return typeof v==='number'?Math.round(v*100)/100:v})})];
  const ws=XLSX.utils.aoa_to_sheet(rows);ws['!cols']=cols.map((c,i)=>({wch:Math.min(42,Math.max(10,...rows.map(r=>String(r[i]??'').length+2)))}));
  const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'Cartera');
  await downloads.save({filename:'Cartera_Llevatelo_'+today()+'.xlsx',data:new Blob([XLSX.write(wb,{type:'array',bookType:'xlsx'})])});toast('Cartera descargada: '+(rows.length-1)+' clientes.')
}
function reporte(){
  const d=S.rep,r=repData(d),sum=a=>a.reduce((s,p)=>s+(+p.monto||0),0),env=S.reps[d],isT=d===today();
  const s3=!!env;
  const dt=new Date(d+'T12:00');
  return bloqueCartera()+`<div class="grid2" style="margin-top:18px"><div>
   <h2 style="font-size:28px">Reporte del ${isT?'día':esc(DIA[dt.getDay()])} ${esc(dmy(d))}</h2>
   <div class="dnav"><button class="ibtn" data-dd="-1" aria-label="Día anterior"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="m15 6-6 6 6 6"/></svg></button><label class="vh" for="repd">Fecha del reporte</label><input type="date" id="repd" value="${esc(d)}" max="${today()}"><button class="ibtn" data-dd="1" aria-label="Día siguiente" ${isT?'disabled':''}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></button>${isT?'':'<button class="btn o sm" data-dd="0">Hoy</button>'}</div>
   <ol class="steps">

    <li class="${s3?'done':'now'}"><span class="n">${s3?'✓':'1'}</span><div><b>Enviar los pagos reportados a Contabilidad</b><div class="meta">${r.pend.length?r.pend.length+' '+(r.pend.length===1?'pago reportado pendiente':'pagos reportados pendientes')+' de registro contable ('+esc(usd(sum(r.pend)))+'). Se marcan automáticamente cuando se registran contablemente.':'No hay pagos reportados pendientes de cargar.'} El Excel trae también las gestiones y la cartera completa.</div><div class="qa" style="margin:0"><button class="btn sm" id="dl"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 4v11m0 0-4-4m4 4 4-4M5 20h14"/></svg>Descargar Excel</button><button class="btn o sm" id="cp">Copiar mensaje</button></div></div></li>
    <li class="${s3?'done':''}"><span class="n">${s3?'✓':'2'}</span><div><b>${s3?'Enviado a Contabilidad':'Marcar como enviado'}</b><div class="meta">${s3?'Marcado por '+esc(nameOf(env.por))+' a las '+esc(localTime(env.en))+'.':'Así el equipo sabe que se van a registrar contablemente.'}</div>${S.canWrite&&S.role!=='finanzas'?`<button class="btn ${s3?'o':''} sm" id="env">${s3?'Desmarcar':'Ya se lo mandé'}</button>`:''}</div></li>
   </ol></div>
   <div><div class="stats"><div><b class="num">${esc(usd(sum(r.val)))}</b><span>${r.val.length} registrados</span></div><div><b class="num">${esc(usd(sum(r.pend)))}</b><span>${r.pend.length} pendientes de registro</span></div><div><b>${r.ges.length}</b><span>${r.ges.length===1?'gestión':'gestiones'}</span></div><div><b>${r.rech.length}</b><span>${r.rech.length===1?'rechazado':'rechazados'}</span></div></div>
   <div class="tbl"><table><caption>Pagos registrados con fecha de ese día</caption><thead><tr><th scope="col">Recibo</th><th scope="col">Cliente</th><th scope="col" class="r">Monto</th><th scope="col">Método · Ref.</th></tr></thead><tbody>
   ${r.val.length?r.val.map(p=>{const c=cn(p.creditoId);const rv=S.val[p.id];return `<tr><td class="num">${rv&&rv.recibo?'<button class="btn o sm" data-rec="'+esc(p.id)+'">'+fmtN(rv.recibo.numero)+'</button>':'—'}</td><td>${esc(c.cliente)}<br><span class="meta">${esc(c.placa)}</span></td><td class="r num">${esc(usd(p.monto))}</td><td>${esc(dondeTxt(p))}${p.referencia?' · '+esc(limpiar(p.referencia)):''}</td></tr>`}).join(''):'<tr><td colspan="4" class="meta">Ningún pago registrado con esta fecha.</td></tr>'}
   </tbody></table></div>
   ${r.ges.length?`<div class="tbl" style="margin-top:14px"><table><caption>Gestiones de cobro</caption><thead><tr><th scope="col">Cliente</th><th scope="col">Resultado</th><th scope="col">Promesa</th></tr></thead><tbody>${r.ges.map(g=>`<tr><td>${esc(cn(g.creditoId).cliente)}</td><td>${esc(g.tipo)}: ${esc(g.resultado)}${g.nota?'<br><span class="meta">'+esc(g.nota)+'</span>':''}</td><td class="num">${g.promesaFecha?esc(usd(g.promesaMonto))+' · '+esc(dm(g.promesaFecha)):'—'}</td></tr>`).join('')}</tbody></table></div>`:''}
  </div></div>`+seccionReportes();
}

/* ===== Ventas: el módulo vive en ventas/vt-core.js y ventas/vt-ui.js; aquí solo se monta ===== */
function ventasMontar(){
  if(!window.VTUI){$('main').innerHTML='<div class="empty"><b>Ventas no cargó</b>Recarga la página.</div>';return}
  const roles=S.super?Object.keys(VT.ROLES).filter(r=>!['ALIADO','CLIENTE','SISTEMA','SEGUROS','TRACKER'].includes(r)):VT.rolesDeMods(S.mods);
  const key=S.uid+'|'+S.role+'|'+roles.join(',');
  if($('vtroot')&&ventasMontar.k===key&&!aliadosMontar.vt)return;aliadosMontar.vt=false;
  ventasMontar.k=key;$('main').innerHTML='<div id="vtroot"></div>';
  VTUI.montar($('vtroot'),{modo:'interno',firebase,actor:{tipo:'interno',email:S.uid,uid:S.uid,nombre:(S.me||{}).nombre||S.uid,roles,modulo:S.role,abrirId:S.abrirLV||'',super:!!S.super,rolActivo:(VT.MOD_ROLES[S.role]||[])[0]||''}});S.abrirLV='';
}

/* ===== Alquiler: el módulo vive en alquiler/alq-core.js y alquiler/alq-ui.js; aquí solo se monta ===== */
function alquilerMontar(){if(window.VTUI&&$('vtroot'))VTUI.desmontar();
  if(!window.ALQ){$('main').innerHTML='<div class="empty"><b>Alquiler no cargó</b>Recarga la página.</div>';return}
  const solo=S.role==='admin',pm={solo,operar:!solo&&(S.super||S.mods.includes('alquiler')),concilia:solo};
  if($('alqroot')){ALQ.modo(pm);return}
  ALQ.montar($('main'),{firebase,email:S.uid,sup:!!S.super,usd,toast,open,close,logo:'logo.png',vista:solo?'conciliacion':'',...pm})}
/* Administración: la pestaña se llama Conciliación y lleva el número de alquileres por conciliar */
let concN=0,concUn=null;
function concTab(){const ad=S.role==='admin',b=$('nconc');$('alqlb').textContent=ad?'Conciliación':'Alquiler';b.hidden=!ad||!concN;b.textContent=concN;b.setAttribute('aria-label',concN+' '+(concN===1?'alquiler':'alquileres')+' por conciliar');
  if(!concUn&&window.ALQC&&fs&&(S.super||S.mods.includes('admin'))){concUn=fs.collection('alq_ord').where('estado','in',['activa','cerrada']).onSnapshot(s=>{concN=s.docs.filter(d=>ALQC.saldo(d.data())>0).length;concTab()},()=>{});unsubs.push(()=>{concUn&&concUn();concUn=null})}}


/* Contador en Administración: solo las tareas activas del área, no otros departamentos. */
let ventaAdminUn=null,ventaAdminN=0;
function ventaAdminCuenta(rows){return rows.reduce((n,e)=>{const r=e.resumen||{};return n+(r.estado==='CANCELADA'?0:Object.values(r.tareas||{}).filter(t=>t.r==='ADMIN'&&VT.ABIERTA(t.e)).length)},0)}
function ventasBadge(){
  const b=$('nventas'),ad=S.role==='admin'&&(S.super||S.mods.includes('admin'));
  if(!b)return;
  const pintar=()=>{b.hidden=!(S.role==='admin'&&ventaAdminN);b.textContent=String(ventaAdminN);b.setAttribute('aria-label',ventaAdminN+' '+(ventaAdminN===1?'tarea pendiente':'tareas pendientes')+' de ventas de Administración');};
  if(!ad){if(ventaAdminUn){ventaAdminUn();ventaAdminUn=null;}ventaAdminN=0;pintar();return;}
  pintar();
  if(!ventaAdminUn&&window.VT&&fs&&S.devOk){ventaAdminUn=fs.collection('vta_exp').onSnapshot(s=>{ventaAdminN=ventaAdminCuenta(s.docs.map(d=>d.data()));pintar()},()=>{ventaAdminN=0;pintar()});unsubs.push(()=>{if(ventaAdminUn){ventaAdminUn();ventaAdminUn=null;}ventaAdminN=0;});}
}
/* ===== Tecnología: revisión contable en el servidor (función programada de Firebase). Solo lectura: el programa escribe cyc_tec/revision_drive en cada ejecución. ===== */
const TEC={d:null,un:null,err:''};
function tecMontar(){if(window.VTUI&&$('vtroot'))VTUI.desmontar();
  if(!TEC.un)TEC.un=fs.collection(PFX+'tec').doc('revision_drive').onSnapshot(x=>{TEC.d=x.exists?x.data():false;TEC.err='';if(S.tab==='tec')tecPintar()},e=>{TEC.err=e.code||'error';if(S.tab==='tec')tecPintar()});
  tecPintar()}
function tecPintar(){const m=$('main');if(!m)return;const d=TEC.d;
  if(TEC.err){m.innerHTML=`<div class="empty"><b>No se pudo leer la revisión</b>${esc(TEC.err==='permission-denied'?'Tu perfil no tiene el módulo Tecnología o falta publicar las reglas.':TEC.err)}</div>`;return}
  if(d===null){m.innerHTML='<div class="empty"><b>Cargando…</b></div>';return}
  if(d===false){m.innerHTML='<div class="empty"><b>Todavía no hay ejecuciones</b>El programa guarda aquí el resultado de cada revisión contable.</div>';return}
  const r=d.resumen||{},l=d.leidos||{},ap=d.aplicados||{};const hora=d.en?new Date(d.en).toLocaleString('es-VE',{timeZone:'America/Caracas',dateStyle:'medium',timeStyle:'short'}):'—';
  const prev=d.modo!=='live';const u=n=>usd(+n||0);
  const sec=(t,arr,cols,vacio)=>`<section class="card tecs"><h3>${esc(t)} <span class="meta">${(arr||[]).length}</span></h3>${(arr||[]).length?`<div class="tw"><table class="tt"><thead><tr>${cols.map(c=>`<th>${esc(c[0])}</th>`).join('')}</tr></thead><tbody>${arr.map(x=>`<tr>${cols.map(c=>`<td${c[2]?' class="num"':''}>${esc(String(c[1](x)??''))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`:`<p class="meta">${esc(vacio)}</p>`}</section>`;
  const uc=d.resumen&&d.resumen.ultimaRevisionClaude;
  m.innerHTML=`<style>.tech{display:grid;gap:14px}.tecs h3{margin:0 0 8px;font-size:15px}.tw{overflow-x:auto}.tt{width:100%;border-collapse:collapse;font-size:13px}.tt th{text-align:left;font-weight:600;color:var(--mut,#667);padding:6px 8px;border-bottom:1px solid var(--line,#e5e7ef);white-space:nowrap}.tt td{padding:6px 8px;border-bottom:1px solid var(--line,#eef0f5);vertical-align:top}.tt td.num{text-align:right;white-space:nowrap}.tecban{padding:12px 14px;border-radius:12px;background:${prev?'#fff7e0':'#e8f7ee'};border:1px solid ${prev?'#f0d58a':'#a9dcbc'}}.tecg{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}.tecg div{background:var(--card,#fff);border:1px solid var(--line,#e5e7ef);border-radius:12px;padding:10px 12px}.tecg b{display:block;font-size:20px}.tecg span{font-size:12px;color:var(--mut,#667)}.tecs ul{margin:0;padding-left:18px;font-size:13px}.tecs li{margin:4px 0}</style>
  <div class="tech">
   <div class="tecban"><b>Revisión contable en el servidor · ${prev?'vista previa':'en producción'}</b><br><span class="meta">Última ejecución: ${esc(hora)} · ${esc(String(d.segundos||0))} s.${prev?' En vista previa el programa no cambia créditos ni pagos: muestra lo que haría. La carga real la sigue haciendo la revisión actual.':''}</span>${uc?`<br><span class="meta">Revisión actual: ${esc(uc.en?new Date(uc.en).toLocaleString('es-VE',{timeZone:'America/Caracas',dateStyle:'medium',timeStyle:'short'}):'—')} · ${esc(uc.estado||'')}</span>`:''}</div>
   <div class="tecg"><div><b>${r.creditosNuevos||0}</b><span>Créditos nuevos</span></div><div><b>${r.pagosNuevos||0}</b><span>Pagos contables por registrar</span></div><div><b>${r.marcar||0}</b><span>Reportados ya registrados contablemente</span></div><div><b>${r.cuentas||0}</b><span>Pagos con cuenta ubicada</span></div><div><b>${r.incongruencias||0}</b><span>Incongruencias</span></div><div><b>${r.avisos||0}</b><span>Avisos</span></div></div>
   <p class="meta">Leído: ${l.creditos||0} créditos y ${l.pagos||0} pagos de la plataforma; ${l.bloquesLlevatelo||0} clientes de Llévatelo, ${l.bloquesVegas||0} de Vegas, ${l.tablasVegas||0} tablas y ${l.movimientosCaja||0} ingresos de Caja y Banco en la hoja contable.${d.modo==='live'?` Aplicado: ${ap.creditos||0} créditos, ${ap.pagos||0} pagos, ${ap.marcados||0} marcados, ${ap.cuentas||0} cuentas${(ap.errores||[]).length?', '+ap.errores.length+' errores':''}.`:''}</p>
   ${sec('Créditos nuevos',d.creditosNuevos,[['ID',x=>x.id],['Cliente',x=>x.cliente],['Cartera',x=>x.origen],['Saldo',x=>u(x.saldo),1],['Nota',x=>x.obs]],'Ningún crédito nuevo en contabilidad.')}
   ${sec('Pagos contables por registrar',d.pagosNuevos,[['Crédito',x=>x.id],['Cliente',x=>x.cliente],['Fecha',x=>fd(x.fecha)],['Monto',x=>u(x.monto),1],['Cuenta',x=>x.cuenta||'—'],['Detalle contable',x=>x.detalle]],'Todos los pagos contables ya están en la plataforma.')}
   ${sec('Reportados por cobranza ya registrados contablemente',d.marcar,[['Crédito',x=>x.id],['Cliente',x=>x.cliente],['Fecha',x=>fd(x.fecha)],['Reportado',x=>u(x.montoReportado),1],['En contabilidad',x=>u(x.monto),1],['Dónde',x=>x.drive]],'Ninguno.')}
   ${sec('Incongruencias',d.incongruencias,[['Crédito',x=>x.id],['Cliente',x=>x.cliente],['Campo',x=>x.campo],['Plataforma',x=>typeof x.plataforma==='number'?u(x.plataforma):x.plataforma,1],['Contabilidad',x=>typeof x.drive==='number'?u(x.drive):x.drive,1],['Nota',x=>x.nota]],'La plataforma y contabilidad coinciden.')}
   ${sec('Saldos que no coinciden (informativo)',d.saldos,[['Crédito',x=>x.id],['Cliente',x=>x.cliente],['Plataforma',x=>u(x.plataforma),1],['Contabilidad',x=>u(x.drive),1],['Diferencia',x=>u(x.dif),1]],'Los saldos coinciden.')}
   <p class="meta">El saldo contable de cada cliente lleva solo el capital y la plataforma descuenta los pagos completos, por eso suelen diferir. No se corrige nada por esta diferencia.</p>
   ${sec('Pagos sin cuenta ubicada en Caja y Banco',(d.cuentas||[]).filter(x=>!x.cuenta),[['Crédito',x=>x.id],['Cliente',x=>x.cliente],['Fecha',x=>fd(x.fecha)],['Monto',x=>u(x.monto),1]],'Todos los pagos del mes tienen su cuenta.')}
   ${sec('Pendientes de registro contable',d.pendientes,[['Crédito',x=>x.id],['Cliente',x=>x.cliente],['Fecha',x=>fd(x.fecha)],['Monto',x=>u(x.monto),1]],'No hay pagos reportados esperando más de 2 días.')}
   <section class="card tecs"><h3>Avisos <span class="meta">${(d.avisos||[]).length}</span></h3>${(d.avisos||[]).length?`<ul>${d.avisos.map(a=>`<li>${esc(a)}</li>`).join('')}</ul>`:'<p class="meta">Sin avisos.</p>'}</section>
  </div>`}
const fd=f=>f?String(f).slice(8,10)+'/'+String(f).slice(5,7)+'/'+String(f).slice(0,4):'—';

/* ===== Aliados: administración de aliadosllevatelo.com (concesionarios, cuentas y asesores, propuestas del simulador) ===== */
const AL={tab:'conc',dealers:null,props:null,q:'',fe:'',unsub:[]};
const AL_PEST={enviada:['Enviada','t-b'],en_evaluacion:['En evaluación','t-p'],aprobada:['Aprobada','t-ok'],rechazada:['Rechazada','t-v'],desistida:['Desistida','t-n']};
const AL_DEST={pendiente:['Por aprobar','t-p'],aprobado:['Aprobado','t-ok'],rechazado:['Rechazado','t-v'],suspendido:['Suspendido','t-n']};
const alFecha=v=>{const d=v&&v.toDate?v.toDate():(v?new Date(v):null);return d&&!isNaN(d)?d.toLocaleDateString('es-VE',{day:'2-digit',month:'2-digit',year:'numeric'})+' '+d.toLocaleTimeString('es-VE',{hour:'2-digit',minute:'2-digit'}):''};
const alTs=v=>v&&v.toMillis?v.toMillis():(v?new Date(v).getTime():0);
function aliadosDatos(){if(AL.unsub.length)return;
  AL.unsub.push(fs.collection('dealers').onSnapshot(s=>{AL.dealers=s.docs.map(d=>Object.assign({id:d.id},d.data()));if(S.tab==='aliados'&&AL.tab==='cuentas')aliadosPintar()},()=>{AL.dealers=[]}));
  AL.unsub.push(fs.collection('propuestas').orderBy('creado','desc').limit(1000).onSnapshot(s=>{AL.props=s.docs.map(d=>Object.assign({id:d.id},d.data()));if(S.tab==='aliados'&&AL.tab==='props')aliadosPintar()},()=>{AL.props=[]}))}
function aliadosMontar(){aliadosDatos();
  const nav=`<div class="chips" role="group" aria-label="Aliados" style="flex-wrap:wrap;margin:4px 0 14px">${[['conc','Concesionarios'],['cuentas','Cuentas y asesores'],['props','Propuestas del simulador']].map(([k,t])=>`<button class="chip" data-alt="${k}" aria-pressed="${AL.tab===k}">${t}</button>`).join('')}</div>`;
  if(AL.tab==='conc'){
    if(aliadosMontar.vt&&$('vtroot')&&$('alnav')){$('alnav').innerHTML=nav;return}
    $('main').innerHTML=`<div id="alnav">${nav}</div><div id="vtroot"></div>`;aliadosMontar.vt=true;ventasMontar.k='';
    if(!window.VTUI){$('vtroot').innerHTML='<div class="empty"><b>No cargó</b>Recarga la página.</div>';return}
    const roles=(S.super?Object.keys(VT.ROLES).filter(r=>!['ALIADO','CLIENTE','SISTEMA','SEGUROS','TRACKER'].includes(r)):VT.rolesDeMods(S.mods)).concat(['ALIADOS']);
    VTUI.montar($('vtroot'),{modo:'interno',firebase,vista:'ali',vistas:['ali'],actor:{tipo:'interno',email:S.uid,uid:S.uid,nombre:(S.me||{}).nombre||S.uid,roles,super:!!S.super,rolActivo:'ALIADOS'}});return}
  if(window.VTUI&&$('vtroot'))VTUI.desmontar();aliadosMontar.vt=false;
  $('main').innerHTML=`<div id="alnav">${nav}</div><div id="albody"></div>`;aliadosPintar()}
function aliadosPintar(){const b=$('albody');if(!b)return;
  if(AL.tab==='cuentas')b.innerHTML=alCuentas();else b.innerHTML=alProps()}
function alCuentas(){if(!AL.dealers)return '<div class="empty"><b>Cargando cuentas…</b></div>';
  const tit=AL.dealers.filter(d=>d.rol!=='asesor').sort((a,b)=>String(a.nombre).localeCompare(String(b.nombre)));
  const ase=id=>AL.dealers.filter(d=>d.rol==='asesor'&&d.orgId===id).sort((a,b)=>String(a.contacto).localeCompare(String(b.contacto)));
  const opts=id=>tit.filter(t=>t.id!==id&&t.estado==='aprobado').map(t=>`<option value="${esc(t.id)}">${esc(t.nombre||t.email)}</option>`).join('');
  const est=d=>{const x=AL_DEST[d.estado]||[d.estado||'—','t-n'];return `<span class="tag ${x[1]}">${esc(x[0])}</span>`};
  return `<p class="meta" style="margin:0 0 12px">Cada concesionario tiene una cuenta titular y sus asesores. Une una cuenta como asesor de otro concesionario o sepárala para que sea titular. La aprobación, el tipo de aliado y los recaudos están en «Concesionarios».</p>
  <div class="tbl"><table><thead><tr><th scope="col">Concesionario y cuentas</th><th scope="col">Estado</th><th scope="col">Acción</th></tr></thead><tbody>${tit.map(t=>{const as=ase(t.id);
    return `<tr><td><b>${esc(t.nombre||'')}</b><br><span class="meta">Titular · ${esc(t.contacto||'')}<br>${esc(t.email||'')}</span></td><td>${est(t)}</td><td>${as.length?'<span class="meta">'+as.length+' asesor(es)</span>':`<div style="display:flex;gap:6px;flex-wrap:wrap"><select data-alsel="${esc(t.id)}" aria-label="Concesionario"><option value="">Unir como asesor de…</option>${opts(t.id)}</select><button class="btn o sm" data-alunir="${esc(t.id)}">Unir</button></div>`}</td></tr>`
      +as.map(a=>`<tr><td style="padding-left:28px">${esc(a.contacto||'')}<br><span class="meta">Asesor · ${esc(a.email||'')}</span></td><td>${est(a)}</td><td><button class="btn o sm" data-alsep="${esc(a.id)}">Separar como titular</button></td></tr>`).join('')}).join('')}</tbody></table></div>`}
function alProps(){if(!AL.props)return '<div class="empty"><b>Cargando propuestas…</b></div>';
  const q=AL.q.trim().toLowerCase(),xs=AL.props.filter(p=>(!AL.fe||p.estado===AL.fe)&&(!q||[(p.cliente||{}).nombre,(p.cliente||{}).cedula,p.vehiculo,p.concesionario,p.asesor,p.email].join(' ').toLowerCase().includes(q)));
  const cnt=k=>AL.props.filter(p=>p.estado===k).length;
  return `<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:end;margin-bottom:12px"><label class="f" style="flex:1;min-width:220px"><span>Buscar</span><input id="alq" value="${esc(AL.q)}" placeholder="Cliente, cédula, vehículo o concesionario"></label>
    <label class="f" style="min-width:200px"><span>Estado</span><select id="alfe"><option value="">Todos (${AL.props.length})</option>${Object.entries(AL_PEST).map(([k,[t]])=>`<option value="${k}"${AL.fe===k?' selected':''}>${t} (${cnt(k)})</option>`).join('')}</select></label></div>
  ${xs.length?`<div class="tbl"><table><thead><tr><th scope="col">Cliente y vehículo</th><th scope="col">Concesionario</th><th scope="col" class="r">Cuota</th><th scope="col">Estado</th></tr></thead><tbody>${xs.slice(0,300).map(p=>{const e=AL_PEST[p.estado]||[p.estado,'t-n'];
    return `<tr data-alprop="${esc(p.id)}" style="cursor:pointer"><td><b>${esc((p.cliente||{}).nombre||'')}</b><br><span class="meta">${esc(p.vehiculo||'')} · ${esc(p.cond==='nuevo'?'nuevo':'usado')} · ${esc(usd(p.precio))}</span></td><td>${esc(p.concesionario||'')}<br><span class="meta">${esc([p.asesor,alFecha(p.creado)].filter(Boolean).join(' · '))}</span></td><td class="r num">${esc(usd(p.cuota))}<br><span class="meta">${esc(p.plazo)} meses</span></td><td><span class="tag ${e[1]}">${esc(e[0])}</span></td></tr>`}).join('')}</tbody></table></div>`:'<div class="empty"><b>Sin propuestas</b>Las propuestas que guardan los concesionarios en el simulador aparecen aquí.</div>'}`}
function alAbrirProp(id){const p=(AL.props||[]).find(x=>x.id===id);if(!p)return;const c=p.cliente||{},h=(p.historial||[]).slice().reverse();
  const dl=xs=>`<div class="kv" style="grid-template-columns:repeat(auto-fill,minmax(180px,1fr))">${xs.filter(x=>x[1]!==''&&x[1]!=null&&x[1]!==undefined).map(([k,v])=>`<div><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('')}</div>`;
  open(esc((c.nombre||'Propuesta')+' · '+(p.vehiculo||'')),
    dl([['Concesionario',p.concesionario],['Asesor',p.asesor],['Cuenta que la envió',p.email],['Cliente',c.nombre],['Cédula',c.cedula],['Teléfono',c.telefono],['Vehículo',p.vehiculo],['Condición',p.cond==='nuevo'?'Nuevo':'Usado'],['Kilometraje',p.km],['Precio',usd(p.precio)],['Lo que tiene el cliente',usd(p.disponible)],['Inicial al vehículo',usd(p.inicial)],['Monto financiado',usd(p.financiado)],['Plazo',p.plazo+' meses'],['Cuota mensual',usd(p.cuota)],['Comentario del concesionario',p.comentario],['Enviada',alFecha(p.creado)]])
    +`<form class="form" id="alpf" novalidate><label class="f"><span>Estado</span><select id="alpe">${Object.entries(AL_PEST).map(([k,[t]])=>`<option value="${k}"${p.estado===k?' selected':''}>${t}</option>`).join('')}</select></label>
      <label class="f"><span>Nota de Llévatelo (la ve el concesionario)</span><textarea id="alpn" rows="3" maxlength="500">${esc(p.notaLlevatelo||'')}</textarea></label><p class="meta" id="alpm" role="alert"></p></form>`
    +(h.length?`<h3 style="font-size:15px;margin:18px 0 6px">Historial</h3><ul style="margin:0;padding-left:18px">${h.map(x=>`<li class="meta">${esc((AL_PEST[x.estado]||[x.estado])[0])} · ${esc(alFecha(x.fecha))} · ${esc(x.por||'')}${x.nota?' · '+esc(x.nota):''}</li>`).join('')}</ul>`:''),
    `<button class="btn" id="alpok">Guardar</button>`);
  $('alpok').onclick=async()=>{const e=$('alpe').value,n=$('alpn').value.trim();if(e===p.estado&&n===(p.notaLlevatelo||''))return close();
    const hist=(p.historial||[]).concat([Object.assign({estado:e,fecha:new Date().toISOString(),por:S.uid},n?{nota:n.slice(0,500)}:{})]);
    $('alpok').disabled=true;try{await fs.collection('propuestas').doc(p.id).update({estado:e,notaLlevatelo:n,actualizado:firebase.firestore.FieldValue.serverTimestamp(),historial:hist});close();toast('Propuesta actualizada.')}
    catch(x){$('alpok').disabled=false;$('alpm').textContent='No se pudo guardar. '+(x.code==='permission-denied'?'Tu perfil no tiene permiso para el módulo Aliados.':'Intenta de nuevo.')}}}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-alt],[data-alunir],[data-alsep],[data-alprop]');if(!b||S.tab!=='aliados')return;
  if(b.dataset.alt){AL.tab=b.dataset.alt;aliadosMontar();return}
  if(b.dataset.alprop){alAbrirProp(b.dataset.alprop);return}
  const ts=firebase.firestore.FieldValue.serverTimestamp();
  if(b.dataset.alunir){const id=b.dataset.alunir,sel=document.querySelector(`[data-alsel="${CSS.escape(id)}"]`),t=sel&&sel.value,T=(AL.dealers||[]).find(x=>x.id===t),D=(AL.dealers||[]).find(x=>x.id===id);
    if(!T){toast('Elige el concesionario.');return}
    try{await fs.collection('dealers').doc(id).update({rol:'asesor',orgId:t,nombre:T.nombre||'',razonSocial:T.razonSocial||'',revisadoPor:S.uid,revisadoEn:ts});toast((D&&D.contacto||'La cuenta')+' ahora es asesor de '+(T.nombre||''))}catch(x){toast('No se pudo unir la cuenta.')}return}
  if(b.dataset.alsep){const id=b.dataset.alsep;try{await fs.collection('dealers').doc(id).update({rol:'titular',orgId:id,revisadoPor:S.uid,revisadoEn:ts});toast('La cuenta ahora es titular de su propio concesionario.')}catch(x){toast('No se pudo separar la cuenta.')}}});
document.addEventListener('input',e=>{if(S.tab!=='aliados')return;if(e.target.id==='alq'){AL.q=e.target.value;const pos=e.target.selectionStart;aliadosPintar();const n=$('alq');if(n){n.focus();try{n.setSelectionRange(pos,pos)}catch(x){}}}});
document.addEventListener('change',e=>{if(S.tab!=='aliados')return;if(e.target.id==='alfe'){AL.fe=e.target.value;aliadosPintar()}});
function render(){
  who();
  document.querySelectorAll('.tab').forEach(b=>{const on=b.dataset.t===S.tab;b.setAttribute('aria-selected',on);b.tabIndex=on?0:-1;if(on&&render.t!==S.tab){render.t=S.tab;const n=b.parentNode;if(n.scrollWidth>n.clientWidth)n.scrollLeft=b.offsetLeft-n.offsetLeft-(n.clientWidth-b.offsetWidth)/2}});
  $('main').setAttribute('aria-labelledby',S.tab==='equipo'?'equipo-admin':'tab-'+S.tab);
  // La consulta de identidad solo requiere sesión, perfil y equipo aprobados.
  if(!S.loaded){
    if(!started||!S.devOk)return;
    if(!['solicitudes','aml','tareas-credito'].includes(S.tab)){
      if($('main').querySelector('[data-kyrole]'))$('main').innerHTML='<div class="empty" role="status">Cargando datos…</div>';
      return;
    }
  }
  kpis();
  const ro='';
  const a=document.activeElement,aid=a&&a.id,pos=a&&a.selectionStart;
  if(S.tab==='aliados'){aliadosMontar();return}
  if(S.tab==='tec'){tecMontar();return}
  if(S.tab==='alquiler'){alquilerMontar();return}
  if(S.tab==='ventas'){ventasMontar();return}
  if(window.VTUI&&$('vtroot'))VTUI.desmontar();
  if(S.tab==='aml'&&canCump()){CentroDidit.montarAml($('main'),S.amlAbrir||'');S.amlAbrir='';return}
  if(S.role==='cumplimiento'&&S.tab==='tareas-credito'&&canCump()){CentroDidit.montarCredito($('main'),'cumplimiento',id=>{S.amlAbrir=id;S.tab='aml';render()});return}
  if(S.role==='credito'&&['solicitudes','tareas-credito'].includes(S.tab)){
    CentroDidit.montarCredito($('main'),S.tab==='tareas-credito'?'tareas':'solicitudes');
    return;
  }
  if(S.tab==='solicitudes'){
    CentroDidit.montar($('main'),S.role,id=>{S.abrirLV=id;S.tab='ventas';render()});
    return;
  }
  $('main').innerHTML=ro+(S.tab==='dash'?dash():S.tab==='intel'?intel():S.tab==='cartera'?cartera():S.tab==='pagos'?pagos():S.tab==='finanzas'?finanzas():S.tab==='credito'?credito():S.tab==='cumplimiento'?cumplimiento():S.tab==='equipo'&&S.super?equipo():reporte());
  if(aid==='q'||aid==='dq'){const n=$(aid);if(n){n.focus();try{n.setSelectionRange(pos,pos)}catch{}}}
}

/* diálogo accesible */
function open(title,body,foot,cls){if(!$('sheet').classList.contains('on'))lastFocus=document.activeElement;S.panel='';$('panel').className='panel'+(cls?' '+cls:'');$('panel').innerHTML=`<div class="ph"><div><h2 id="dlgt">${title}</h2></div><button class="x" data-close aria-label="Cerrar">×</button></div><div class="pb">${body}</div>${foot?`<div class="pf">${foot}</div>`:''}`;$('sheet').classList.add('on');document.body.classList.add('lock');setTimeout(()=>{if(S.skipFocus){S.skipFocus=false;return}const f=$('panel').querySelector('[autofocus]')||$('panel').querySelector('input,select,textarea,button:not([data-close])')||$('panel').querySelector('button');f&&f.focus()},30)}
function close(){if(!$('sheet').classList.contains('on'))return;S.panel='';$('sheet').classList.remove('on');document.body.classList.remove('lock');S.files=[];if(lastFocus&&document.contains(lastFocus))lastFocus.focus()}
$('sheet').addEventListener('mousedown',e=>{if(e.target.id==='sheet')close()});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){if($('zoom').classList.contains('on'))closeZoom();else close();return}
  if(e.key==='Tab'){const box=$('zoom').classList.contains('on')?$('zoom'):$('sheet').classList.contains('on')?$('panel'):null;if(!box)return;const fs=[...box.querySelectorAll('button,a[href],input,select,textarea,[tabindex]:not([tabindex="-1"])')].filter(x=>!x.disabled&&x.offsetParent);if(!fs.length)return;const f=fs[0],l=fs[fs.length-1];if(e.shiftKey&&document.activeElement===f){e.preventDefault();l.focus()}else if(!e.shiftKey&&document.activeElement===l){e.preventDefault();f.focus()}}
  if((e.key==='ArrowRight'||e.key==='ArrowLeft')&&e.target.classList&&e.target.classList.contains('tab')){const ts=[...document.querySelectorAll('.tab')].filter(x=>!x.hidden);let i=ts.indexOf(e.target)+(e.key==='ArrowRight'?1:-1);i=(i+ts.length)%ts.length;S.tab=ts[i].dataset.t;render();ts[i].focus()}
  if(e.key==='/'&&!/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)&&(S.tab==='cartera'||S.tab==='credito'||S.tab==='cumplimiento')&&!$('sheet').classList.contains('on')){e.preventDefault();$('q')&&$('q').focus()}
});
let zList=[],zI=0;
function openZoom(pid){const p=S.pagos.find(x=>x.id===pid);if(!p)return;zList=(p.capturas||[]).filter(id=>!(p.capTipos&&p.capTipos[id]==='pdf'));zI=0;if(!zList.length)return;lastFocus=document.activeElement;$('zimg').src=capSrc(zList[0]);$('zoom').classList.add('on');$('zx').focus()}
function closeZoom(){$('zoom').classList.remove('on');lastFocus&&lastFocus.focus()}
$('zoom').addEventListener('click',e=>{if(e.target.id==='zimg'&&zList.length>1){zI=(zI+1)%zList.length;$('zimg').src=capSrc(zList[zI])}else closeZoom()});

const METODOS=['Zelle','Efectivo USD','USDT / Binance','Bank of America','Chase','Otro'];
function formPago(id){
  S.files=[];
  const opts=S.cred.slice().sort((a,b)=>(a.cliente||'').localeCompare(b.cliente||'')).map(c=>`<option value="${esc(c.id)}" ${c.id===id?'selected':''}>${esc(c.cliente)} · ${esc(c.placa||'sin placa')}</option>`).join('');
  const body=`<form class="form" id="fp" novalidate>
   <div class="f"><label for="p_c">Cliente</label><select id="p_c" required ${id?'':'autofocus'}>${id?'':'<option value="">Elige el cliente</option>'}${opts}</select><span class="er" id="e_c" hidden></span></div>
   <div class="f"><label for="p_m">Monto recibido</label><div class="money"><input id="p_m" type="text" inputmode="decimal" autocomplete="off" placeholder="0,00" aria-describedby="h_m e_m" ${id?'autofocus':''}></div><div class="quick" id="quick"></div><span class="hint" id="h_m">En dólares. Puede ser un abono parcial.</span><span class="er" id="e_m" hidden></span></div>
   <div class="two"><div class="f"><label for="p_f">Fecha del pago</label><input id="p_f" type="date" required value="${today()}" max="${today()}"></div>
   <div class="f"><label for="p_r">Referencia</label><input id="p_r" type="text" autocomplete="off" placeholder="Nº de operación" aria-describedby="e_r"><span class="er" id="e_r" hidden></span></div></div>
   <fieldset class="f" style="border:0;padding:0;margin:0"><legend class="lb" style="padding:0;margin-bottom:6px;font-weight:700;font-size:14px">Método</legend><div class="radios">${METODOS.map((m,i)=>`<label><input type="radio" name="p_t" value="${m}" ${i===0?'checked':''}><span>${m}</span></label>`).join('')}</div></fieldset>
   <div class="f"><span class="lb">Capturas o relación de cobro</span>${assets?`<label class="drop" id="drop" for="p_i"><b>Toca para adjuntar</b>o arrastra aquí las imágenes o el PDF<input id="p_i" class="vh" type="file" accept="image/*,application/pdf" multiple></label><div class="previews" id="pvs"></div>`:''}</div>
   <div class="f"><label for="p_n">Nota <span class="hint">(opcional)</span></label><textarea id="p_n" placeholder="Ej.: abonó parte de la cuota; el resto el viernes"></textarea></div>
  </form>`;
  open('Registrar pago',body,`<button class="btn o" type="button" data-close>Cancelar</button><button class="btn" type="submit" form="fp" id="p_s">Guardar pago</button>`);
  const qk=()=>{const c=S.cred.find(x=>x.id===$('p_c').value);if(!c){$('quick').innerHTML='';return}const k=calc(c);const o=[];if(k.venc>0.005)o.push(['Vencido',k.venc]);if(k.prox)o.push(['Próxima cuota',k.mprox]);if(k.venc>0.005&&k.prox)o.push(['Vencido + próxima',k.venc+k.mprox]);$('quick').innerHTML=o.map(([l,v])=>`<button type="button" data-fill="${v.toFixed(2)}">${l} · ${esc(usd(v))}</button>`).join('')};
  qk();$('p_c').onchange=qk;
  if(assets){const inp=$('p_i'),dr=$('drop');inp.onchange=()=>{addFiles([...inp.files]);inp.value=''};['dragenter','dragover'].forEach(ev=>dr.addEventListener(ev,e=>{e.preventDefault();dr.classList.add('over')}));['dragleave','drop'].forEach(ev=>dr.addEventListener(ev,e=>{e.preventDefault();dr.classList.remove('over')}));dr.addEventListener('drop',e=>addFiles([...e.dataTransfer.files]))}
  $('fp').onsubmit=async e=>{e.preventDefault();
    const err=(id,msg)=>{const el=$('e_'+id),inp=$(id==='c'?'p_c':id==='m'?'p_m':'p_r');el.hidden=!msg;el.textContent=msg||'';inp.setAttribute('aria-invalid',!!msg);return !!msg};
    const cid=$('p_c').value,m=parseMonto($('p_m').value),met=document.querySelector('input[name=p_t]:checked').value,ref=$('p_r').value.trim();
    const bad=[err('c',cid?'':'Elige el cliente.'),err('m',m>0?'':'Escribe un monto mayor que cero.'),err('r',(ref||met==='Efectivo USD'||met==='Otro')?'':'Escribe la referencia de la operación.')];
    if(bad.some(Boolean)){const f=$('panel').querySelector('[aria-invalid=true]');f&&f.focus();return}
    const b=$('p_s');b.disabled=true;b.textContent=S.files.length?'Subiendo capturas…':'Guardando…';
    try{const caps=[],tipos={};for(const f of S.files){const tp=f.type==='application/pdf'?'application/pdf':(/^image\/(png|jpeg|gif|webp)$/.test(f.type)?f.type:'image/jpeg');const r=await assets.upload(f,{type:tp});caps.push(r.id);tipos[r.id]=tp==='application/pdf'?'pdf':'img'}
      const cr=S.cred.find(x=>x.id===cid),kk=cr?calc(cr):null,ref2=await db.collection('pagos').add({creditoId:cid,monto:m,fecha:$('p_f').value||today(),metodo:met,referencia:ref,nota:$('p_n').value.trim(),capturas:caps,capTipos:tipos,por:S.uid,en:nowIso()});
      if(kk){const meta=kk.venc>0.005?kk.venc+(kk.me?kk.me.pend:0):kk.mprox,res=m>=meta-0.005?'Pagó completo':'Pago parcial',mo=monedaDe({metodo:met});
        try{await db.collection('gestiones').add({creditoId:cid,tipo:'Registro de pago',contacto:true,resultado:res,pago:{monto:m,moneda:mo,medio:met},pagoId:ref2&&ref2.id||'',nota:`${res}: ${mo} ${n2(m)} reportado, pendiente de registro contable · ${met}${ref?' · ref. '+ref:''}.`,proxGestion:res==='Pago parcial'?addDays(today(),freqDe(cr)):'',vencido:Math.round(kk.venc*100)/100,diasMora:kk.venc>0.005&&kk.desde?-daysTo(kk.desde):0,auto:true,fecha:today(),por:S.uid,en:nowIso()})}catch(e){}}
      if(S.panel==='x'&&S.xid===cid)detalle(cid,'bal');else close();toast('Pago de '+usd(m)+' reportado. Queda pendiente de registro contable.');
    }catch(er){b.disabled=false;b.textContent='Guardar pago';toast(er.code==='too_large'?'Un archivo es muy pesado. Los PDF pueden pesar hasta 700 KB; las fotos se comprimen solas.':er.code==='unsupported_type'?'Ese tipo de archivo no se puede adjuntar. Usa una imagen o un PDF.':'No se pudo guardar el pago. Revisa tu conexión e inténtalo de nuevo.')}};
}
function addFiles(fs){for(const f of fs){if(!/^image\/|application\/pdf/.test(f.type)){toast('Solo imágenes o PDF.');continue}if(f.size>20*1024*1024){toast(f.name+' pesa más de 20 MB.');continue}S.files.push(f)}drawPv()}
function drawPv(){const box=$('pvs');if(!box)return;box.innerHTML='';S.files.forEach((f,i)=>{const d=document.createElement('div');d.className='pv';if(f.type==='application/pdf'){const p=document.createElement('div');p.className='pdf';p.textContent='PDF';d.appendChild(p)}else{const im=document.createElement('img');im.alt=f.name;im.src=URL.createObjectURL(f);d.appendChild(im)}const b=document.createElement('button');b.type='button';b.textContent='×';b.setAttribute('aria-label','Quitar '+f.name);b.onclick=()=>{S.files.splice(i,1);drawPv()};d.appendChild(b);box.appendChild(d)})}

/* ===== Propuesta de optimización (Rafael): gestiones, preventiva, ficha financiera, reportes ===== */
const CANALES=['Llamada','WhatsApp','Visita','Correo electrónico'];
const RESULTADOS=['Contacto efectivo','Primer intento de contacto','Segundo intento de contacto','No contesta','Pago parcial','Pagó completo','Solicitó prórroga','Sin fecha de pago','Se niega a pagar','Referido a Legal','Promesa de pago','Otro'];
const NOTAS={'Contacto efectivo':'Se estableció contacto con el cliente y se le informó el estado de su obligación.','Primer intento de contacto':'Se realiza primer intento de contacto para informar sobre la obligación pendiente.','Segundo intento de contacto':'Se realiza segundo intento de contacto para dar continuidad a la gestión de cobranza.','No contesta':'Se intenta establecer comunicación con el cliente sin obtener respuesta.','Pago parcial':'El cliente informa haber realizado un abono parcial. Se mantiene seguimiento del saldo pendiente.','Pagó completo':'El cliente informa haber realizado el pago completo de la obligación gestionada, sujeto a validación.','Solicitó prórroga':'El cliente solicita una extensión del plazo de pago, pendiente de evaluación.','Sin fecha de pago':'El cliente no establece una fecha concreta para el cumplimiento de su obligación.','Se niega a pagar':'El cliente manifiesta su negativa a efectuar el pago correspondiente.','Referido a Legal':'El expediente ha sido remitido al área legal para la gestión correspondiente.','Promesa de pago':'El cliente establece un compromiso de pago por el monto y fecha registrados.','Otro':''};
const addDays=(s,n)=>{const d=new Date(s+'T12:00');d.setDate(d.getDate()+n);return iso(d)};
const gDay=g=>g.fecha||localDay(g.en)||'';
function gestDe(id){return S.gest.filter(g=>g.creditoId===id).sort((a,b)=>(b.en||gDay(b)).localeCompare(a.en||gDay(a)))}
function sinGestion(c,k){if(!(k.venc>0.005)||c.castigado)return null;const g=gestDe(c.id)[0];
  const d=g?-daysTo(gDay(g)):(k.desde?-daysTo(k.desde):null),fq=freqDe(c),px=!!(g&&g.proxGestion&&g.proxGestion<today());return {dias:d,nunca:!g,freq:fq,prox:px,alerta:d==null||d>fq||px}}
const HITOS={7:['7 días antes','Seguimiento preventivo'],3:['3 días antes','Recordatorio de vencimiento'],1:['1 día antes','Vencimiento inmediato'],0:['Día 0','Vence hoy'],'-1':['Día +1','Pasó a cartera vencida']};
function preventiva(c,k){let off,ref;
  if(k.venc>0.005){if(!k.desde||-daysTo(k.desde)!==1)return null;off=-1;ref=k.desde}
  else{if(!k.prox||!(k.mprox>0.005))return null;const d=daysTo(k.prox);if(d<0||d>7)return null;off=d===0?0:d===1?1:d<=3?3:7;ref=k.prox}
  const inicio=addDays(ref,-off);const hecha=S.gest.some(g=>g.creditoId===c.id&&gDay(g)>=inicio);
  return {off,ref,inicio,hecha,l:HITOS[off][0],t:HITOS[off][1]}}
const TRAMOS=[[1,14,'Días 1 a 14','Contacto directo, detalle de la deuda y seguimiento de compromisos'],[15,15,'Día 15','Remitir a Legal si no regulariza la cuota y sus accesorios'],[16,30,'Días 16 a 30','Gestión formal coordinada con Legal'],[31,60,'Días 31 a 60','Evaluación del caso y de las actuaciones formales con Legal'],[61,90,'Días 61 a 90','Evaluación de resolución contractual con Legal'],[91,1e9,'Más de 90 días','Recuperación o acciones de cobro con Legal']];
function diasMora(k){return k.venc>0.005&&k.desde?-daysTo(k.desde)+1:0}
function tramo(k){const d=diasMora(k);if(d<1)return null;const x=TRAMOS.find(t=>d>=t[0]&&d<=t[1]);return {d,l:x[2],t:x[3]}}
function legal(c,k){const d=diasMora(k);if(d<15)return null;return {d,ref:S.gest.some(g=>g.creditoId===c.id&&g.resultado==='Referido a Legal'&&gDay(g)>=k.desde)}}
const n2=n=>(Number(n)||0).toLocaleString('es-VE',{minimumFractionDigits:2,maximumFractionDigits:2});
const primerNombre=c=>String(c.cliente||'').replace(/\(.*?\)/g,'').trim().split(/\s+/)[0]||'';
function msgPreventivo(c,k){return `Hola, ${primerNombre(c)}. Te recordamos que tu próxima fecha de cobro con LLÉVATELO es el ${dmy(k.prox)}, por un monto de USD ${n2(k.mprox)}.`+(k.venc>0.005?` Además, tu cuenta tiene un saldo vencido anterior de USD ${n2(k.venc+(k.me?k.me.pend:0))}, que es aparte de esta cuota.`:'')+` Puedes realizar el pago mediante nuestros canales oficiales y enviarnos el comprobante para su verificación. Si necesitas revisar tu estado de cuenta o los datos de pago, estamos disponibles para ayudarte.`}
function msgAtraso(c,k){return `Hola, ${primerNombre(c)}. A la fecha ${dmy(today())}, tu financiamiento registra un monto vencido de USD ${n2(k.venc+(k.me?k.me.pend:0))}. ${c.origen==='Llévatelo'?`Nuestra política no contempla período de gracia y establece mora del ${String(moraCfg().tasa).replace('.',',')} % mensual sobre capital y otros gastos vencidos. `:''}Adjuntamos el detalle actualizado para que puedas revisar y regularizar el pago. Si ya pagaste, envíanos el comprobante para conciliarlo.`}
function filaCartera(c){const k=calc(c);return {c,k,sg:sinGestion(c,k),pv:preventiva(c,k),lg:legal(c,k),tr:tramo(k)}}
/* ---- motor financiero ---- */
const addMonths=(s0,n)=>{const y=+s0.slice(0,4),m=+s0.slice(5,7)-1+n,d=+s0.slice(8,10);const last=new Date(y,m+1,0).getDate();return iso(new Date(y,m,Math.min(d,last)))};
/* Política de mora (manual del 02/12/2026): 1 % mensual, sin gracia, desde el día de cobro; base = capital vencido + otros gastos vencidos
   (sin intereses, sin mora anterior, sin capital futuro); fracciones de mes prorrateadas en base 30/360;
   pagos: primero mora y luego cuotas, de la más antigua a la más nueva. */
function moraEng(c,dues){const corte=c.corte||'2026-12-01',t=today(),M=moraCfg(),cu=+c.cuota||0,adj=+c.ajuste||0,bm=+c.baseMora||0,lle=c.origen==='Llévatelo',plan=Array.isArray(c.planMora)&&c.planMora.length?c.planMora:null;
  const r=plan?(cu>0?Math.min(1,(+plan[0].base||0)/cu):1):(bm>0?(cu>0?Math.min(1,bm/cu):1):null);
  const ob=[];const base=+c.vencido||0;if(base>0.005)ob.push({n:0,label:'Vencido al corte',fecha:(c.vencidoDesde||corte),monto:base,base:+c.baseMoraVencido>0?+c.baseMoraVencido:(r!=null?base*r:0)});
  dues.forEach((d,i)=>{const m=Math.round((cu+(i===0?adj:0))*100)/100;const pb=plan&&plan[i]?+plan[i].base:(r!=null?m*r:0);ob.push({n:i+1,nro:plan&&plan[i]?plan[i].n:null,label:'Cuota '+(plan&&plan[i]?plan[i].n:i+1),fecha:d,monto:m,base:Math.min(m,pb)})});ob.forEach(o=>{o.rest=o.monto});
  const ps=S.pagos.filter(p=>p.creditoId===c.id&&(p.fecha||'')>=corte&&(p.fecha||'')<=t&&estadoPago(p)==='validado').sort((a,b)=>(a.fecha||'').localeCompare(b.fecha||'')||(a.en||'').localeCompare(b.en||''));
  const activo=lle&&M.tasa>0&&r!=null,ev=[];
  if(activo)ob.forEach(o=>{if(o.fecha>=t)return;o.ult=o.fecha<corte?corte:o.fecha;if(c.graciaHasta&&o.ult<c.graciaHasta)o.ult=c.graciaHasta;for(let k=1;k<240;k++){const f=addMonths(o.ult,k);if(f>t)break;ev.push({fecha:f,t:0,o})}});
  ps.forEach(p=>ev.push({fecha:p.fecha,t:1,p}));if(activo)ev.push({fecha:t,t:2});ev.sort((a,b)=>a.fecha.localeCompare(b.fecha)||a.t-b.t);
  let pend=0,tot=0,pag=0;const asig={},dev=[];
  /* Mora diaria en base comercial 30/360, igual que las tablas de amortización (tasa mensual = anual / 12):
     cada mes completo genera la tasa entera y una fracción de mes genera tasa × días / 30. */
  const accr=(f,tipo,solo)=>{for(const o of (solo?[solo]:ob)){if(!o.ult||o.ult>=f)continue;const b=Math.round(Math.min(o.rest,o.base)*100)/100,d=d360(o.ult,f);o.ult=f;if(b<=0.005||d<=0)continue;const x=Math.round(b*M.tasa*d/30)/100;if(x>0){tot+=x;pend+=x;dev.push({fecha:f,o,base:b,monto:x,dias:d,tipo})}}};
  for(const e of ev){if(e.t===0){accr(e.fecha,'mes',e.o);continue}if(e.t===2){accr(e.fecha,'curso');continue}
    if(activo)accr(e.fecha,'pago');
    const p=e.p;let rem=+p.monto||0;asig[p.id]=[];const xm=Math.min(pend,rem);if(xm>0.005){pend-=xm;pag+=xm;rem-=xm;asig[p.id].push({n:'m',label:'Mora',monto:xm,completa:pend<0.005})}
    for(const o of ob){if(rem<=0.005)break;if(o.rest<=0.005)continue;const x=Math.min(o.rest,rem);o.rest-=x;rem-=x;asig[p.id].push({n:o.n,label:o.label,monto:x,completa:o.rest<=0.005})}
    if(rem>0.005)asig[p.id].push({n:null,label:'Abono adelantado',monto:rem,completa:true})}
  const frac=dev.some(d=>d.tipo!=='mes'&&d.dias<30);
  return {mora:Math.round(tot*100)/100,pend:Math.round(pend*100)/100,pagada:Math.round(pag*100)/100,asig,ob,ps,dev,activo,r,frac,exenta:!lle,sinDesglose:lle&&M.tasa>0&&r==null,plan:!!plan}}
function moraCfg(){const m=S.mora||{};return {tasa:m.tasa===undefined?1:Math.max(0,+m.tasa||0),tipo:'mensual',gracia:0}}
function balance(c,k){const ME=k.me||moraEng(c,k.dues),t=today(),saldo0=+c.saldo||0,M=moraCfg();
  const ev=[];ME.ob.forEach(o=>{if(o.fecha<=t)ev.push({fecha:o.fecha,t:0,o})});ME.dev.forEach(d=>ev.push({fecha:d.fecha,t:1,d}));ME.ps.forEach(p=>ev.push({fecha:p.fecha,t:2,p}));
  ev.sort((a,b)=>a.fecha.localeCompare(b.fecha)||a.t-b.t);
  let venc=0,mp=0,cap=0;const filas=[];
  for(const e of ev){if(e.t===0){venc+=e.o.monto;filas.push({fecha:e.fecha,tipo:'cuota',n:e.o.label,cuota:e.o.monto,pct:0,interes:0,acum:venc+mp,pago:0,pend:venc+mp,saldo:saldo0-cap+mp})}
    else if(e.t===1){mp+=e.d.monto;filas.push({fecha:e.fecha,tipo:'mora',n:e.d.o.label,base:e.d.base,dias:e.d.dias,curso:e.d.tipo==='curso',cuota:0,pct:Math.round(M.tasa*e.d.dias/30*1000)/1000,interes:e.d.monto,acum:venc+mp,pago:0,pend:venc+mp,saldo:saldo0-cap+mp})}
    else{const a=ME.asig[e.p.id]||[],xm=a.filter(x=>x.n==='m').reduce((s,x)=>s+x.monto,0),pg=+e.p.monto||0,antes=venc+mp;mp=Math.max(0,mp-xm);venc=Math.max(0,venc-(pg-xm));cap+=pg-xm;
      filas.push({fecha:e.fecha,tipo:'pago',n:a.map(x=>x.label).join(', '),cuota:0,pct:0,interes:0,acum:antes,pago:pg,pend:venc+mp,saldo:saldo0-cap+mp,ref:e.p.referencia||''})}}
  return {filas,mora:ME.mora,moraPend:ME.pend,asig:ME.asig,ps:ME.ps,ob:ME.ob,M,ME}}
function resumenFin(c,k){const B=balance(c,k),todos=S.pagos.filter(p=>p.creditoId===c.id);const val=todos.filter(p=>estadoPago(p)==='validado');const ult=[...val].sort((a,b)=>(b.fecha||'').localeCompare(a.fecha||''))[0];
  const pend=todos.filter(p=>estadoPago(p)==='pendiente');const cap=Math.max(0,(+c.saldo||0)-(k.pagado-B.ME.pagada));
  return {B,financiado:+c.financiado||0,pagado:k.pagado,cap,venc:k.venc,mora:B.mora,moraPend:B.moraPend,deudaVenc:k.venc+B.moraPend,saldoAct:cap+B.moraPend,ult,pend,pendM:pend.reduce((s,p)=>s+(+p.monto||0),0)}}
const estLbl=e=>e==='pendiente'?'Pendiente de registro':e==='validado'?'Registrado contablemente':'Rechazado',estCls=e=>e==='validado'?'t-ok':e==='rechazado'?'t-v':'t-p';
function cuotaDePago(B,p){if(p.historico)return p.detalle||'Antes del corte';const a=B.asig[p.id];if(!a||!a.length)return estadoPago(p)==='validado'?'—':'—';return a.map(x=>x.label+(x.n===null?'':(x.completa?'':' (parcial)'))).join(', ')}
async function excelFicha(id){const c=S.cred.find(x=>x.id===id);if(!c||!window.XLSX){toast('No se pudo preparar el Excel.');return}const k=calc(c),B=balance(c,k);
  const pays=S.pagos.filter(p=>p.creditoId===id).sort((a,b)=>(a.fecha||'').localeCompare(b.fecha||''));
  const wb=XLSX.utils.book_new(),add=(n,rows)=>{const ws=XLSX.utils.aoa_to_sheet(rows);ws['!cols']=rows[0].map((h,i)=>({wch:Math.min(40,Math.max(10,...rows.map(r=>String(r[i]??'').length+2)))}));XLSX.utils.book_append_sheet(wb,ws,n)};
  add('Historial de pagos',[['Fecha de pago','N.º de cuota','Referencia','Cuenta donde cayó / forma','Monto US$','Estado','Recibo','Registró','Fecha de registro'],...pays.map(p=>{const v=S.val[p.id]||{};return [dmy(p.fecha),cuotaDePago(B,p),p.referencia||'',dondeTxt(p),+p.monto||0,estLbl(estadoPago(p)),v.recibo?fmtN(v.recibo.numero):'',nameOf(p.por),p.en?dmy(localDay(p.en))+' '+localTime(p.en):'']})]);
  add('Balance financiero',[['Fecha','Movimiento','Monto de cuota','Interés (%)','Monto del interés','Deuda acumulada','Pago o abono','Deuda pendiente','Saldo deudor total'],...B.filas.map(f=>[dmy(f.fecha),f.tipo==='cuota'?f.n:f.tipo==='pago'?'Pago '+f.n:'Mora · '+f.n+' (base '+f.base+')',f.cuota||'',f.tipo==='mora'?f.pct/100:'',f.interes||'',f.acum,f.pago||'',f.pend,f.saldo])]);
  try{await downloads.save({filename:'Historial_'+(c.cliente||'cliente').replace(/\s+/g,'_')+'_'+today()+'.xlsx',data:new Blob([XLSX.write(wb,{type:'array',bookType:'xlsx'})])});toast('Excel descargado.')}catch(er){if(er.code!=='declined')toast('No se pudo descargar.')}}
function formMora(){const m=moraCfg();
  open('Tasa de mora',`<p class="meta" style="margin:-6px 0 14px">Según el manual de políticas confirmado por Dirección el 02/12/2026: 1 % mensual, sin período de gracia, desde el día de cobro.</p><form class="form" id="fm" novalidate><div class="f"><label for="m_t">Tasa mensual (%)</label><input id="m_t" inputmode="decimal" value="${esc(String(m.tasa).replace('.',','))}"><span class="hint">Cámbiala solo si Dirección modifica la política.</span></div></form>`,
   `<button class="btn o" type="button" data-close>Cancelar</button><button class="btn" type="submit" form="fm" id="m_s">Guardar</button>`);
  $('fm').onsubmit=async e=>{e.preventDefault();const t=parseNum($('m_t').value);if(!(t>=0)){$('m_t').setAttribute('aria-invalid','true');return}$('m_s').disabled=true;
    try{await db.doc('config/mora').set({tasa:t,tipo:'mensual',gracia:0,por:S.uid,en:nowIso()});close();toast('Tasa de mora guardada.')}catch(er){$('m_s').disabled=false;toast('No se pudo guardar. Solo Administración puede cambiarla.')}}}
/* ---- gestiones ---- */
/* ---- reportes ---- */
const efectivo=g=>!['No contesta','Número equivocado'].includes(g.resultado);
function rango(){const h=S.rHasta||S.rep||today(),d=S.rDesde&&S.rDesde<=h?S.rDesde:h;return [d,h]}
function gestRep(d,h){const G=S.gest.filter(g=>{const x=gDay(g);return x>=d&&x<=h}).sort((a,b)=>(a.en||gDay(a)).localeCompare(b.en||gDay(b)));
  const filas=G.map(g=>{const c=cn(g.creditoId),cr=S.cred.find(x=>x.id===g.creditoId),k=cr?calc(cr):null;return {g,c,mora:g.diasMora!=null?g.diasMora:(k&&k.venc>0.005&&k.desde?-daysTo(k.desde):0),venc:g.vencido!=null?+g.vencido:(k?k.venc:0)}});
  const venc=S.cred.map(c=>({c,k:calc(c)})).filter(r=>r.k.venc>0.005),gest=new Set(G.map(g=>g.creditoId));
  const I={total:G.length,clientes:gest.size,efectivos:G.filter(efectivo).length,sinResp:G.filter(g=>!efectivo(g)).length,promesas:G.filter(g=>g.resultado==='Promesa de pago').length,comprometido:G.filter(g=>g.resultado==='Promesa de pago').reduce((s,g)=>s+(+g.promesaMonto||0),0),legal:G.filter(g=>g.resultado==='Referido a Legal').length,pendientes:venc.filter(r=>!gest.has(r.c.id)).length};
  return {filas,I}}
function concRep(d,h){const P=S.pagos.filter(p=>{if(p.historico)return false;const x=localDay(p.en)||p.fecha||'';return x>=d&&x<=h}).sort((a,b)=>(a.en||'').localeCompare(b.en||''));
  const cache={};const cuota=p=>{const cr=S.cred.find(x=>x.id===p.creditoId);if(!cr)return '';if(!cache[cr.id])cache[cr.id]=balance(cr,calc(cr));return cuotaDePago(cache[cr.id],p)};
  const filas=P.map(p=>({p,c:cn(p.creditoId),v:S.val[p.id]||{},e:estadoPago(p),cuota:cuota(p)}));const sm=a=>a.reduce((s,f)=>s+(+f.p.monto||0),0);
  const I={total:P.length,totalM:sm(filas),val:sm(filas.filter(f=>f.e==='validado')),pend:sm(filas.filter(f=>f.e==='pendiente')),rech:sm(filas.filter(f=>f.e==='rechazado')),nVal:filas.filter(f=>f.e==='validado').length,nPend:filas.filter(f=>f.e==='pendiente').length,nRech:filas.filter(f=>f.e==='rechazado').length};
  return {filas,I}}
const monedaDe=p=>p.moneda||(/bs|bol[ií]var|pago m[oó]vil/i.test(p.metodo||'')?'Bs':'USD');
function repAoa(tipo,d,h){if(tipo==='gestion'){const {filas,I}=gestRep(d,h);return {I:[['Indicador','Valor'],['Total de gestiones',I.total],['Clientes gestionados',I.clientes],['Contactos efectivos',I.efectivos],['Contactos sin respuesta',I.sinResp],['Promesas de pago',I.promesas],['Monto comprometido US$',I.comprometido],['Referidos a Legal',I.legal],['Vencidos pendientes de gestión',I.pendientes]],
   D:[['Fecha y hora','Cliente','CI / RIF','Días de mora','Monto vencido US$','Canal','Resultado','Observaciones','Fecha promesa','Monto promesa US$','Próxima gestión','Analista'],...filas.map(f=>[dmy(gDay(f.g))+(f.g.en?' '+localTime(f.g.en):''),f.c.cliente,f.c.cedula||'',f.mora,f.venc,f.g.tipo,f.g.resultado,f.g.nota||'',f.g.promesaFecha?dmy(f.g.promesaFecha):'',f.g.promesaMonto||'',f.g.proxGestion?dmy(f.g.proxGestion):'',nameOf(f.g.por)])]}}
  const {filas,I}=concRep(d,h);return {I:[['Indicador','Valor'],['Pagos registrados',I.total],['Monto registrado US$',I.totalM],['Monto registrado contablemente US$',I.val],['Monto pendiente de registro contable US$',I.pend],['Monto rechazado US$',I.rech],['Operaciones validadas',I.nVal],['Operaciones pendientes de registro contable',I.nPend],['Operaciones rechazadas',I.nRech]],
   D:[['Fecha del pago','Fecha de registro','Cliente','CI / RIF','N.º de cuota','N.º de recibo','Cuenta / forma','Referencia','Moneda','Monto recibido','Tasa de cambio','Equivalente US$','Estado','Fecha de validación','Validó','Observaciones'],...filas.map(f=>[dmy(f.p.fecha),f.p.en?dmy(localDay(f.p.en))+' '+localTime(f.p.en):'',f.c.cliente,f.c.cedula||'',f.cuota,f.v.recibo?fmtN(f.v.recibo.numero):'',dondeTxt(f.p),f.p.referencia||'',monedaDe(f.p),+f.p.monto||0,f.p.tasa||'',f.p.montoUsd!=null?+f.p.montoUsd:(monedaDe(f.p)==='USD'?+f.p.monto||0:''),estLbl(f.e),f.v.en?dmy(localDay(f.v.en))+' '+localTime(f.v.en):'',f.v.por?nameOf(f.v.por):'',limpiar(f.v.motivo||f.p.nota||'')])]}}
const RTN={gestion:'Reporte de gestión de cobranza',conciliacion:'Reporte de conciliación de pagos'};
function seccionReportes(){const [d,h]=rango(),t=S.rt==='conciliacion'?'conciliacion':'gestion',A=repAoa(t,d,h),dest=(S.repDest||{})[t]||'';
  const envios=Object.values(S.reps||{}).filter(x=>x.tipo&&x.en).sort((a,b)=>b.en.localeCompare(a.en)).slice(0,5);
  const I=A.I.slice(1),D=A.D;const money=/US\$/;
  return `<section class="card rp" style="margin-top:18px" aria-labelledby="rp-h"><div class="rph"><div><h2 id="rp-h" style="font-size:24px">Reportes</h2><p class="meta" style="margin:2px 0 0">Elige el período, revisa la vista previa y descarga o envía cada reporte por separado.</p></div>
   <div class="rpr"><div class="f"><label for="r_d">Desde</label><input type="date" id="r_d" value="${esc(d)}" max="${today()}"></div><div class="f"><label for="r_h">Hasta</label><input type="date" id="r_h" value="${esc(h)}" max="${today()}"></div></div></div>
   <div class="chips" role="group" aria-label="Tipo de reporte" style="flex-wrap:wrap;margin-top:12px"><button class="chip" data-rt="gestion" aria-pressed="${t==='gestion'}">Gestión de cobranza</button><button class="chip" data-rt="conciliacion" aria-pressed="${t==='conciliacion'}">Conciliación de pagos</button></div>
   <div class="rpi">${I.map(([l,v])=>`<div><b class="num">${money.test(l)?esc(usd(v)):esc(v)}</b><span>${esc(l.replace(' US$',''))}</span></div>`).join('')}</div>
   ${D.length>1?`<div class="tbl"><table class="rpt"><thead><tr>${D[0].map(x=>`<th scope="col">${esc(x)}</th>`).join('')}</tr></thead><tbody>${D.slice(1,61).map(r=>`<tr>${r.map((x,i)=>`<td class="${typeof x==='number'?'r num':''}">${typeof x==='number'&&money.test(D[0][i])?esc(usd(x)):esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>${D.length>61?`<p class="meta">Vista previa de 60 de ${D.length-1} filas. El Excel trae todas.</p>`:''}`:`<div class="empty" style="box-shadow:none;background:var(--gray)"><b>Sin movimientos en el período</b>${t==='gestion'?'No hay gestiones registradas entre esas fechas.':'No hay pagos registrados entre esas fechas.'}</div>`}
   <div class="rpa"><button class="btn sm" data-rxl="${t}">Descargar Excel</button><button class="btn o sm" data-rmail="${t}">Enviar por correo</button><span class="meta">Destinatarios: ${dest?esc(dest):'sin configurar'}</span>${S.super||isVal()?`<button class="lnk meta" data-rdest="${t}">Editar destinatarios</button>`:''}</div>
   ${envios.length?`<div class="rpl"><b style="font-size:14px">Últimos envíos</b><ul>${envios.map(x=>`<li class="meta">${esc(RTN[x.tipo]||x.tipo)} · ${esc(dmy(x.desde))}${x.hasta&&x.hasta!==x.desde?' al '+esc(dmy(x.hasta)):''} · a ${esc(x.destinatarios||'')} · ${esc(nameOf(x.por))}, ${esc(dmy(localDay(x.en)))} ${esc(localTime(x.en))} · ${esc(x.estado||'')}</li>`).join('')}</ul></div>`:''}
  </section>`}
async function repExcel(t){if(!window.XLSX){toast('No cargó el generador de Excel. Recarga la página.');return false}const [d,h]=rango(),A=repAoa(t,d,h);
  const wb=XLSX.utils.book_new(),add=(n,rows)=>{const ws=XLSX.utils.aoa_to_sheet(rows);ws['!cols']=rows[0].map((x,i)=>({wch:Math.min(44,Math.max(10,...rows.map(r=>String(r[i]??'').length+2)))}));XLSX.utils.book_append_sheet(wb,ws,n)};
  add('Indicadores',[[RTN[t]],['Período',dmy(d)+(h!==d?' al '+dmy(h):'')],[],...A.I]);add('Detalle',A.D);
  try{await downloads.save({filename:(t==='gestion'?'Gestion_Cobranza_':'Conciliacion_Pagos_')+d+(h!==d?'_a_'+h:'')+'.xlsx',data:new Blob([XLSX.write(wb,{type:'array',bookType:'xlsx'})])});toast('Excel descargado.');return true}catch(er){if(er.code!=='declined')toast('No se pudo descargar el Excel.');return false}}
async function repMail(t){const dest=(S.repDest||{})[t]||'';if(!dest){toast('Primero configura los destinatarios de este reporte.');return}const [d,h]=rango(),A=repAoa(t,d,h);
  const ok=await repExcel(t);if(!ok)return;const per=dmy(d)+(h!==d?' al '+dmy(h):'');
  const body=`Buenas, les comparto el ${RTN[t].toLowerCase()} del ${per}.\n\n`+A.I.slice(1).map(([l,v])=>`${l.replace(' US$','')}: ${/US\$/.test(l)?usd(v):v}`).join('\n')+`\n\nAdjunto el Excel con el detalle.`;
  location.href='mailto:'+dest.split(/[,;\s]+/).filter(Boolean).map(encodeURIComponent).join(',')+'?subject='+encodeURIComponent(RTN[t]+' · '+per)+'&body='+encodeURIComponent(body);
  try{await db.doc('reportes/envio_'+Date.now()).set({tipo:t,desde:d,hasta:h,destinatarios:dest,estado:'Preparado en el correo, con Excel descargado para adjuntar',por:S.uid,en:nowIso()})}catch(e){}
  toast('Se abrió tu correo con el resumen. Adjunta el Excel que se acaba de descargar.')}
function formDest(t){const v=(S.repDest||{})[t]||'';open('Destinatarios · '+RTN[t],`<form class="form" id="fd2" novalidate><div class="f"><label for="d_e">Correos</label><textarea id="d_e" rows="3" placeholder="gerencia@llevatelo.com.ve, administracion@llevatelo.com.ve">${esc(v)}</textarea><span class="hint">Separa los correos con comas.</span><span class="er" id="e_de" hidden>Revisa los correos: hay uno que no es válido.</span></div></form>`,
  `<button class="btn o" type="button" data-close>Cancelar</button><button class="btn" type="submit" form="fd2" id="d_s2">Guardar</button>`);
  $('fd2').onsubmit=async e=>{e.preventDefault();const l=$('d_e').value.split(/[,;\s]+/).filter(Boolean);if(l.some(x=>!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x))){$('e_de').hidden=false;return}$('d_s2').disabled=true;
    try{await db.doc('config/reportes').set({...(S.repDest||{}),[t]:l.join(', '),por:S.uid,en:nowIso()});close();toast('Destinatarios guardados.')}catch(er){$('d_s2').disabled=false;toast('No se pudo guardar. Solo Administración puede cambiarlos.')}}}

const FIELDS=[['cliente','Cliente','text',1],['cedula','CI / RIF','text'],['nacimiento','Fecha de nacimiento','date'],['correo','Correo','email'],['telefono','Teléfono','tel'],['telefono2','Teléfono alternativo','tel'],['direccion','Dirección','text'],['genero','Género','sel',0,()=>IV_GEN],['estado','Estado de residencia','sel',0,()=>ivEstados()],['municipio','Municipio','list',0,'dl_mun'],['ciudad','Ciudad','list',0,'dl_ciu'],['parroquia','Parroquia','list',0,'dl_par'],['sector','Sector o urbanización','list',0,'dl_sec'],['fechaVenta','Fecha de venta','date'],['precio','Precio de venta (US$)','number'],['financiado','Monto financiado (US$)','number'],['vehiculo','Vehículo','text'],['marca','Marca','list',0,'dl_mar'],['modelo','Modelo','list',0,'dl_mod'],['tipo','Tipo de vehículo','sel',0,()=>IV_TIPOS],['condicion','Condición del vehículo','sel',0,()=>['Nuevo','Usado']],['anio','Año','number'],['placa','Placa','text'],['origen','Cartera','sel'],['cuota','Cuota mensual (US$)','number'],['baseMora','Capital + otros gastos por cuota (base de mora, US$)','number'],['dia','Día de cobro','number'],['proximo','Fecha de la próxima cuota','date'],['cuotasRest','Cuotas que faltan','number'],['vencido','Vencido al corte (US$)','number'],['vencidoDesde','Vencido desde','date'],['graciaHasta','Prórroga sin mora hasta','date'],['ajuste','Ajuste a la próxima cuota (US$)','number'],['saldo','Saldo al corte (US$)','number'],['corte','Fecha de corte','date'],['tasa','Tasa anual (%)','number'],['plazo','Plazo (número de cuotas)','number'],['moneda','Moneda de pago','text'],['cuentaPago','Cuenta habilitada para el pago','text'],['asesor','Asesor comercial','text'],['aprobo','Aprobación de Riesgo','text'],['analista','Analista de cobranza','text']];
function campoHtml(c,[k,l,t,req,o]){return `<div class="f"><label for="c_${k}">${l}</label>${t==='sel'&&!o?`<select id="c_${k}"><option ${c[k]==='Llévatelo'?'selected':''}>Llévatelo</option><option ${c[k]==='Vegas'?'selected':''}>Vegas</option></select>`:t==='sel'?`<select id="c_${k}"><option value="">Sin dato</option>${o().map(v=>`<option ${c[k]===v?'selected':''}>${esc(v)}</option>`).join('')}${c[k]&&!o().includes(c[k])?`<option selected>${esc(c[k])}</option>`:''}</select>`:t==='list'?`<input id="c_${k}" list="${o}" autocomplete="off" value="${esc(c[k]??'')}">`:`<input id="c_${k}" type="${t}" ${t==='number'?'step="0.01" inputmode="decimal"':''} ${req?'required':''} value="${esc(c[k]??'')}">`}</div>`}
const DATOS_CLI=['cedula','nacimiento','correo','telefono','telefono2','direccion','genero','estado','municipio','ciudad','parroquia','sector','marca','modelo','tipo','condicion'];
const puedeDatos=()=>(S.role==='cobranza'||S.role==='credito')&&S.mods.includes(S.role);
function formDatos(id){const c=S.cred.find(x=>x.id===id);if(!c)return;const F=DATOS_CLI.map(k=>FIELDS.find(f=>f[0]===k)).filter(Boolean);
  const grp=(t,ks)=>`<h3 class="sec" style="margin-top:6px">${t}</h3><div class="two">${F.filter(f=>ks.includes(f[0])).map(f=>campoHtml(c,f)).join('')}</div>`;
  const body=`<p class="meta" style="margin:-6px 0 14px">Datos del cliente y del vehículo para el análisis de cartera. Las condiciones del crédito y los montos no se cambian aquí: vienen de contabilidad.</p><form class="form" id="fd" novalidate>
   ${grp('Cliente',['cedula','nacimiento','genero','correo','telefono','telefono2'])}${grp('Residencia',['estado','municipio','ciudad','parroquia','sector','direccion'])}${grp('Vehículo',['marca','modelo','tipo','condicion'])}
   ${['dl_mun','dl_ciu','dl_par','dl_sec','dl_mar','dl_mod'].map(x=>`<datalist id="${x}"></datalist>`).join('')}<p class="er" id="fd_er" hidden></p></form>`;
  open('Datos de '+esc(c.cliente),body,`<button class="btn o" type="button" data-close>Cancelar</button><button class="btn" type="submit" form="fd" id="fd_s">Guardar datos</button>`);ivLlenarListas();
  $('fd').onsubmit=async e=>{e.preventDefault();const o={};F.forEach(([k])=>{const n=$('c_'+k);if(n)o[k]=n.value.trim()});
    if(o.nacimiento&&(o.nacimiento>today()||o.nacimiento<'1900-01-01')){const er=$('fd_er');er.hidden=false;er.textContent='Revisa la fecha de nacimiento.';$('c_nacimiento').focus();return}
    if(o.correo)o.correo=o.correo.toLowerCase();
    /* mismos límites que exigen las reglas de la base de datos, para que un dato largo no impida guardar */
    const LIM={cedula:30,nacimiento:10,correo:120,telefono:40,telefono2:40,direccion:300,estado:40,municipio:80,ciudad:80,parroquia:80,sector:120,marca:40,modelo:80,tipo:30};
    Object.keys(LIM).forEach(k=>{if(typeof o[k]==='string'&&o[k].length>LIM[k])o[k]=o[k].slice(0,LIM[k])});
    if(o.genero&&!['Femenino','Masculino'].includes(o.genero))delete o.genero;
    if(o.condicion&&!['Nuevo','Usado'].includes(o.condicion)){const v=o.condicion.toLowerCase();if(v==='nuevo')o.condicion='Nuevo';else if(v==='usado')o.condicion='Usado';else delete o.condicion}
    const ch={};Object.keys(o).forEach(k=>{if(String(c[k]??'').trim()!==o[k])ch[k]=o[k]});
    if(!Object.keys(ch).length){close();toast('No hubo cambios.');return}
    $('fd_s').disabled=true;try{await fs.collection(PFX+'creditos').doc(id).set({...ch,datosPor:S.uid,datosEn:nowIso()},{merge:true});close();toast('Datos de '+c.cliente+' guardados.')}
    catch(x){$('fd_s').disabled=false;const er=$('fd_er');er.hidden=false;console.error('datos cliente',x);
      /* si falla la verificación de seguridad del navegador (App Check), las lecturas abiertas siguen pero no se puede guardar */
      let ac=true;try{if(firebase.appCheck)await firebase.appCheck().getToken(true)}catch(e){ac=false}
      er.textContent=!ac?'Este navegador no pasó la verificación de seguridad de la plataforma, por eso no se pueden guardar cambios. Ábrela en Chrome o Safari normal (no en un navegador con inteligencia artificial) e intenta de nuevo.'
        :x&&x.code==='permission-denied'?'No se pudieron guardar los datos: la base de datos no aceptó el cambio ('+Object.keys(ch).join(', ')+'). Recarga la página e intenta de nuevo; si sigue, avisa a soporte.'
        :'No se pudieron guardar los datos. Revisa tu conexión e intenta de nuevo.'}}}
function formCredito(id){
  const c=id?S.cred.find(x=>x.id===id):{origen:'Llévatelo',corte:today(),proximo:today(),cuotasRest:0,vencido:0,ajuste:0};
  const body=`<p class="meta" style="margin:-6px 0 14px">Los pagos validados desde la fecha de corte se descuentan solos. Un ajuste negativo es un adelanto; uno positivo, un faltante que se suma a la próxima cuota.</p><form class="form" id="fc" novalidate><div class="two">${FIELDS.map(f=>campoHtml(c,f)).join('')}
   <div class="f"><label for="c_ce">Cobro especial (C.E)</label><select id="c_ce"><option value="0">No</option><option value="1" ${c.ce?'selected':''}>Sí</option></select></div>
   <div class="f"><label for="c_cast">Castigado</label><select id="c_cast"><option value="0">No</option><option value="1" ${c.castigado?'selected':''}>Sí</option></select></div>
   <div class="f"><label for="c_g">Responsable del cobro especial</label><select id="c_g"><option value="">—</option>${Object.keys(S.gestores||{}).map(g=>`<option ${c.ceGestor===g?'selected':''}>${esc(g)}</option>`).join('')}</select></div></div>
   <div class="f"><label for="c_obs">Observación</label><textarea id="c_obs">${esc(c.obs||'')}</textarea></div>${['dl_mun','dl_ciu','dl_par','dl_sec','dl_mar','dl_mod'].map(x=>`<datalist id="${x}"></datalist>`).join('')}</form>`;
  open(id?'Editar crédito':'Nuevo crédito',body,`<button class="btn o" type="button" data-close>Cancelar</button><button class="btn" type="submit" form="fc" id="c_s">Guardar</button>`);ivLlenarListas();
  $('fc').onsubmit=async e=>{e.preventDefault();if(!$('c_cliente').value.trim()){$('c_cliente').setAttribute('aria-invalid','true');$('c_cliente').focus();return}$('c_s').disabled=true;const o={};
    FIELDS.forEach(([k,,t])=>{const v=$('c_'+k).value;o[k]=t==='number'?(parseFloat(v)||0):v.trim()});o.ce=$('c_ce').value==='1';o.ceGestor=o.ce?$('c_g').value:'';o.castigado=$('c_cast').value==='1';if(o.castigado&&!(id&&S.cred.find(x=>x.id===id)||{}).castigado)o.castigadoEn=today();o.obs=$('c_obs').value.trim();
    try{if(id)await db.doc('creditos/'+id).update(o);else await db.collection('creditos').add(o);close();toast(id?'Crédito actualizado.':'Crédito creado.')}
    catch(er){$('c_s').disabled=false;toast('No se pudo guardar el crédito.')}};
}
function formRechazo(pid){
  const p=S.pagos.find(x=>x.id===pid);const M=['La referencia no aparece en el banco','El monto no coincide','Captura ilegible o incompleta','Pago duplicado'];
  open('Rechazar pago',`<p class="meta" style="margin:-6px 0 14px">${esc(cn(p&&p.creditoId).cliente)} · ${esc(usd(p&&p.monto))}. Cobranza verá el motivo.</p><form class="form" id="fr" novalidate><div class="quick">${M.map(m=>`<button type="button" data-mot="${esc(m)}">${esc(m)}</button>`).join('')}</div><div class="f"><label for="r_m">Motivo</label><textarea id="r_m" autofocus aria-describedby="e_rm"></textarea><span class="er" id="e_rm" hidden>Escribe el motivo del rechazo.</span></div></form>`,
   `<button class="btn o" type="button" data-close>Cancelar</button><button class="btn redf" type="submit" form="fr">Rechazar pago</button>`);
  $('fr').onsubmit=async e=>{e.preventDefault();const m=$('r_m').value.trim();if(!m){$('e_rm').hidden=false;$('r_m').setAttribute('aria-invalid','true');$('r_m').focus();return}
    try{await db.doc('validaciones/'+pid).set({estado:'rechazado',motivo:m,por:S.uid,en:nowIso()});close();toast('Pago rechazado.','Deshacer',()=>db.doc('validaciones/'+pid).delete())}catch(er){toast('No se pudo rechazar el pago.')}};
}

/* ===== Recibos PDF ===== */
const EMPRESA={nombre:'GRUPO LLÉVATELO, C.A.',rif:'J-50860511-0',iva:'Contribuyente Ordinario del IVA',dir:'Av. La Estancia, Torre Banaven, Torre D, Piso 1, Ofic. 15-D, Chuao, Caracas',tel:'(+58) 0424-8573166',mail:'administracion@llevatelo.com.ve'};
const RECIBO_BASE=2; /* último número emitido antes de la app */
const fmtN=n=>String(n).padStart(6,'0');
const mesDe=s=>s?MES[+s.slice(5,7)-1]+' '+s.slice(0,4):'';
function nextRecibo(){let m=Math.max(RECIBO_BASE,S.cfgRec||0);Object.values(S.val).forEach(v=>{const n=v.recibo&&+v.recibo.numero;if(n>m)m=n});return m+1}
function letras(n){
  const U=['','uno','dos','tres','cuatro','cinco','seis','siete','ocho','nueve','diez','once','doce','trece','catorce','quince','dieciséis','diecisiete','dieciocho','diecinueve','veinte','veintiuno','veintidós','veintitrés','veinticuatro','veinticinco','veintiséis','veintisiete','veintiocho','veintinueve'];
  const D=['','','','treinta','cuarenta','cincuenta','sesenta','setenta','ochenta','noventa'];
  const C=['','ciento','doscientos','trescientos','cuatrocientos','quinientos','seiscientos','setecientos','ochocientos','novecientos'];
  const c99=x=>x<30?U[x]:D[Math.floor(x/10)]+(x%10?' y '+U[x%10]:'');
  const c999=x=>x===100?'cien':(x>=100?C[Math.floor(x/100)]+(x%100?' '+c99(x%100):''):c99(x));
  const c=x=>{if(x===0)return 'cero';let out=[];const mill=Math.floor(x/1e6),mil=Math.floor(x%1e6/1000),r=x%1000;
    if(mill)out.push(mill===1?'un millón':c999(mill).replace(/uno$/,'un')+' millones');
    if(mil)out.push(mil===1?'mil':c999(mil).replace(/uno$/,'un').replace(/veintiuno$/,'veintiún')+' mil');
    if(r)out.push(c999(r));return out.join(' ')};
  const e=Math.floor(n+1e-9),ct=Math.round((n-e)*100);
  let w=c(e);w=w.replace(/uno$/,'un');return (w.charAt(0).toUpperCase()+w.slice(1))+' '+(e===1?'dólar':'dólares')+' con '+pad(ct)+'/100';
}
function alloc(c,monto){
  const k=calc(c),L=[];let r=Math.round(monto*100)/100;
  const mp=k.me?k.me.pend:0;if(mp>0.005&&r>0){const a=Math.min(r,mp);L.push(['Pago de interés de mora'+(a+0.005<mp?' (parcial)':''),a]);r-=a}
  if(k.sinPlan){if(r>0.005)L.push(['Abono al saldo del vehículo '+(c.placa||''),r]);return L.map(([d,m])=>[d,Math.round(m*100)/100])}
  if(k.venc>0.005&&r>0){const a=Math.min(r,k.venc);L.push([(a+0.005<k.venc?'Abono parcial a cuota vencida':'Pago de cuota vencida')+(k.desde?' de '+mesDe(k.desde):''),a]);r-=a}
  if(r>0.005&&k.prox){const a=Math.min(r,k.mprox);L.push([(a+0.005<k.mprox?'Abono parcial a cuota financiera de ':'Pago de cuota financiera de ')+mesDe(k.prox)+' (vence '+dmy(k.prox)+')',a]);r-=a}
  if(r>0.005)L.push(['Abono adelantado a cuotas siguientes / aporte extra a capital',r]);
  return L.map(([d,m])=>[d,Math.round(m*100)/100]);
}
function despues(c,pid){const sv=S.val[pid];S.val[pid]={estado:'validado'};const k=calc(c);if(sv)S.val[pid]=sv;else delete S.val[pid];return {venc:k.venc,prox:k.prox,mprox:k.mprox}}
const pdfSafe=s=>String(s??'').replace(/[^\x20-\x7E\xA0-\xFF–—‘’“”•…]/g,'');
async function reciboPDF(p,v){
  const {PDFDocument,StandardFonts,rgb}=PDFLib;
  const R=v.recibo,c=cn(p.creditoId),cl=R.cliente||{};
  const pdf=await PDFDocument.create();pdf.setTitle('Recibo de pago N° '+fmtN(R.numero));pdf.setAuthor(EMPRESA.nombre);pdf.setCreator('Centro de Gestión Llévatelo');
  const pg=pdf.addPage([612,792]),F=await pdf.embedFont(StandardFonts.Helvetica),B=await pdf.embedFont(StandardFonts.HelveticaBold);
  const hex=h=>rgb(parseInt(h.slice(1,3),16)/255,parseInt(h.slice(3,5),16)/255,parseInt(h.slice(5,7),16)/255);
  const BLUE=hex('#0047FF'),NAVY=hex('#19195B'),MUTE=hex('#565B7C'),LINE=hex('#E3E5EF'),GRAY=hex('#F4F5F9'),LIME=hex('#C8FD92'),WHITE=rgb(1,1,1);
  const T=(t,x,y,o={})=>{t=pdfSafe(t);const f=o.b?B:F,s=o.s||9;let xx=x;if(o.r)xx=x-f.widthOfTextAtSize(t,s);if(o.c)xx=x-f.widthOfTextAtSize(t,s)/2;pg.drawText(t,{x:xx,y,size:s,font:f,color:o.col||NAVY})};
  const wrap=(t,w,s,f)=>{const out=[];let line='';pdfSafe(t).split(/\s+/).forEach(word=>{const tr=line?line+' '+word:word;if(f.widthOfTextAtSize(tr,s)>w&&line){out.push(line);line=word}else line=tr});if(line)out.push(line);return out};
  const M=48,W=612-2*M;
  pg.drawRectangle({x:0,y:784,width:612,height:8,color:BLUE});
  try{const png=await pdf.embedPng(await (await fetch('logo.png')).arrayBuffer());const h=30,w=png.width*h/png.height;pg.drawImage(png,{x:M,y:728,width:w,height:h})}catch(e){T('Llévatelo',M,736,{b:1,s:22,col:BLUE})}
  T('RECIBO DE PAGO',612-M,748,{b:1,s:16,r:1});
  T('N° '+fmtN(R.numero),612-M,726,{b:1,s:20,r:1,col:BLUE});
  T('Fecha de emisión: '+dmy(R.fecha),612-M,710,{s:9,r:1,col:MUTE});
  let y=708;T(EMPRESA.nombre,M,y,{b:1,s:10});y-=12;T('RIF '+EMPRESA.rif+'  ·  '+EMPRESA.iva,M,y,{s:8,col:MUTE});y-=11;T(EMPRESA.dir,M,y,{s:8,col:MUTE});y-=11;T('Tel. '+EMPRESA.tel+'  ·  '+EMPRESA.mail,M,y,{s:8,col:MUTE});
  y=650;pg.drawLine({start:{x:M,y},end:{x:612-M,y},thickness:1,color:LINE});
  const box=(x,w,title,rows)=>{const h=92;pg.drawRectangle({x,y:y-12-h,width:w,height:h,color:GRAY});T(title,x+12,y-30,{b:1,s:8,col:BLUE});let yy=y-46;rows.forEach(([k,val])=>{T(k,x+12,yy,{s:8,col:MUTE});const ls=wrap(val||'—',w-100,9,F).slice(0,2);ls.forEach((l,i)=>T(l,x+88,yy-i*11,{s:9,b:i===0&&k==='Nombre'}));yy-=ls.length>1?24:13})};
  const half=(W-12)/2;
  box(M,half,'RECIBIDO DE',[['Nombre',c.cliente],['CI / RIF',cl.cedula],['Teléfono',cl.telefono],['Dirección',cl.direccion]]);
  box(M+half+12,half,'DATOS DEL CRÉDITO',[['Vehículo',(c.vehiculo||'')+' '+(c.anio||'')],['Placa',c.placa],['Día de cobro',c.dia?'Día '+c.dia+' de cada mes':'—'],['Cuota mensual',c.cuota?usd(c.cuota):'—']]);
  y=y-12-92-22;
  pg.drawRectangle({x:M,y:y-6,width:W,height:22,color:NAVY});
  T('N°',M+10,y+1,{b:1,s:8,col:WHITE});T('DESCRIPCIÓN',M+36,y+1,{b:1,s:8,col:WHITE});T('MONEDA',M+W-140,y+1,{b:1,s:8,col:WHITE});T('MONTO',M+W-10,y+1,{b:1,s:8,col:WHITE,r:1});
  y-=24;
  R.lineas.forEach(([d,m],i)=>{const ls=wrap(d,W-200,9.5,F);T(String(i+1),M+10,y,{s:9.5,col:MUTE});ls.forEach((l,j)=>T(l,M+36,y-j*12,{s:9.5}));T('USD',M+W-140,y,{s:9.5,col:MUTE});T(usd(m).replace('$',''),M+W-10,y,{s:9.5,r:1,b:1});const ly=y-12*(ls.length-1)-8;pg.drawLine({start:{x:M,y:ly},end:{x:612-M,y:ly},thickness:.6,color:LINE});y=ly-15});
  const tot=R.lineas.reduce((s,l)=>s+l[1],0);
  y+=2;T('Subtotal',M+W-140,y,{s:9,col:MUTE});T('USD '+usd(tot).replace('$',''),M+W-10,y,{s:9,r:1});
  y-=26;pg.drawRectangle({x:M+W-230,y:y-8,width:230,height:30,color:BLUE});T('TOTAL PAGADO',M+W-220,y+3,{b:1,s:10,col:WHITE});T('USD '+usd(tot).replace('$',''),M+W-10,y+2,{b:1,s:14,col:WHITE,r:1});
  T('Son: '+letras(tot)+'.',M,y+2,{s:8.5,col:MUTE});
  y-=26;
  if(R.tasa>0){T('Equivalente referencial: Bs. '+(tot*R.tasa).toLocaleString('es-VE',{minimumFractionDigits:2,maximumFractionDigits:2})+' a la tasa oficial BCV de Bs. '+R.tasa.toLocaleString('es-VE',{minimumFractionDigits:4,maximumFractionDigits:4})+' por USD.',M,y,{s:8.5,col:MUTE});y-=16}
  /* detalle del pago y estado */
  y-=6;const colw=(W-12)/2;
  const sec=(x,title,rows)=>{T(title,x,y,{b:1,s:8,col:BLUE});let yy=y-16;rows.forEach(([k,val])=>{T(k,x,yy,{s:8.5,col:MUTE});T(val||'—',x+colw-6,yy,{s:9,r:1,b:1});pg.drawLine({start:{x,y:yy-5},end:{x:x+colw-6,y:yy-5},thickness:.5,color:LINE});yy-=17});return yy};
  const y1=sec(M,'DETALLE DEL PAGO',[['Recibido en',p.cuenta||'—'],['Forma de pago',formaDe(p)||'—'],['Referencia',p.referencia||'—'],['Fecha del pago',dmy(p.fecha)],['Emitido por',R.validadoPor||'Administración'],['Fecha de validación',dmy(R.fecha)+' '+(R.hora||'')]]);
  const a=R.despues||{};
  const y2=sec(M+colw+12,'ESTADO DEL CRÉDITO TRAS ESTE PAGO',[['Monto vencido pendiente',usd(a.venc||0)],['Próxima cuota',a.prox?usd(a.mprox):'Sin cuotas pendientes'],['Fecha de vencimiento',a.prox?dmy(a.prox):'—'],['Cuotas por pagar',String(c.cuotasRest||0)+' (plan original)'],['Recibo',fmtN(R.numero)]]);
  y=Math.min(y1,y2)-10;
  T('OBSERVACIONES',M,y,{b:1,s:8,col:BLUE});y-=6;
  const ol=wrap(R.obs||'—',W-24,9,F).slice(0,4);const oh=ol.length*12+16;
  pg.drawRectangle({x:M,y:y-oh,width:W,height:oh,borderColor:LINE,borderWidth:1,color:WHITE});ol.forEach((l,i)=>T(l,M+12,y-16-i*12,{s:9}));
  y=Math.min(y-oh-56,150);
  pg.drawLine({start:{x:M+W-220,y},end:{x:612-M,y},thickness:1,color:NAVY});
  T('RECIBIDO CONFORME Y SELLO',M+W-110,y-12,{b:1,s:8,c:1});T(EMPRESA.nombre+'  ·  RIF '+EMPRESA.rif,M+W-110,y-23,{s:7.5,c:1,col:MUTE});
  pg.drawRectangle({x:M,y:y-26,width:160,height:34,color:LIME});T('¡Gracias por su confianza!',M+12,y-13,{b:1,s:10,col:hex('#143331')});
  pg.drawLine({start:{x:M,y:64},end:{x:612-M,y:64},thickness:.6,color:LINE});
  T('Documento no válido como factura fiscal (SENIAT - Providencia Administrativa N° 00071).',306,50,{s:7.5,c:1,col:MUTE});
  T('Recibo N° '+fmtN(R.numero)+'  ·  emitido el '+dmy(R.fecha)+' '+(R.hora||'')+'  ·  control interno '+p.id,306,38,{s:7,c:1,col:MUTE});
  return await pdf.save();
}
async function bajarRecibo(pid){
  const p=S.pagos.find(x=>x.id===pid),v=S.val[pid];
  if(!p||!v||!v.recibo){toast('Este pago no tiene recibo.');return}
  if(!window.PDFLib){toast('No cargó el generador de PDF. Recarga la página.');return}
  if(!downloads){toast('No se pudo preparar la descarga.');return}
  try{const bytes=await reciboPDF(p,v);const c=cn(p.creditoId);
    await downloads.save({filename:'Recibo_'+fmtN(v.recibo.numero)+'_'+(c.cliente||'cliente').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^A-Za-z0-9]+/g,'_')+'.pdf',data:new Blob([bytes])});return true}
  catch(er){if(er&&er.code==='declined')return false;toast('No se pudo generar el recibo. Inténtalo de nuevo.');return false}
}
function formValidar(pid){
  const p=S.pagos.find(x=>x.id===pid);if(!p)return;if(S.val[pid]&&S.val[pid].recibo){bajarRecibo(pid);return}const c=S.cred.find(x=>x.id===p.creditoId)||cn(p.creditoId);
  const L=alloc(c,+p.monto||0),num=nextRecibo();let tasa='';try{tasa=localStorage.getItem('cob_tasa')||''}catch{}
  const obs='Pago recibido'+(p.cuenta?' en '+p.cuenta:'')+(formaDe(p)?' por '+formaDe(p):'')+(p.referencia?', referencia '+p.referencia:'')+', el '+dmy(p.fecha)+'.'+(p.nota?' '+p.nota:'');
  const falta=!c.cedula||!c.direccion;
  const body=`<p class="meta" style="margin:-6px 0 14px">${esc(c.cliente)} · ${esc(usd(p.monto))} · ${esc(dondeTxt(p))}${p.referencia?' · Ref. '+esc(limpiar(p.referencia)):''}</p>
   <div class="card" style="box-shadow:none;background:var(--soft);margin-bottom:16px"><div style="display:flex;justify-content:space-between;gap:12px;align-items:baseline;flex-wrap:wrap"><b>Recibo N° ${fmtN(num)}</b><span class="meta">se descarga en PDF al emitirlo</span></div>
   <table style="margin-top:8px"><tbody>${L.map(([d,m])=>`<tr><td>${esc(d)}</td><td class="r num"><b>${esc(usd(m))}</b></td></tr>`).join('')}</tbody></table></div>
   ${falta?'<div class="note">Completa los datos del cliente para que el recibo salga completo. Se guardan en su crédito.</div>':''}
   <form class="form" id="fv" novalidate><div class="two">
    <div class="f"><label for="v_ci">CI / RIF del cliente</label><input id="v_ci" value="${esc(c.cedula||'')}" placeholder="V-12.345.678" autocomplete="off"></div>
    <div class="f"><label for="v_tel">Teléfono</label><input id="v_tel" type="tel" value="${esc(c.telefono||'')}" placeholder="0414-1234567"></div></div>
    <div class="f"><label for="v_dir">Dirección</label><input id="v_dir" value="${esc(c.direccion||'')}" placeholder="Ciudad, urbanización, calle"></div>
    <div class="f"><label for="v_tasa">Tasa BCV del día <span class="hint">(opcional, para el equivalente en bolívares)</span></label><input id="v_tasa" inputmode="decimal" value="${esc(tasa)}" placeholder="Ej.: 917,7751"></div>
    <div class="f"><label for="v_obs">Observaciones del recibo</label><textarea id="v_obs">${esc(obs)}</textarea></div></form>`;
  open('Emitir recibo',body,`<button class="btn o" type="button" data-close>Cancelar</button><button class="btn" type="submit" form="fv" id="v_s"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M5 12l5 5L20 7"/></svg>Emitir y descargar recibo</button>`);
  $('fv').onsubmit=async e=>{e.preventDefault();const b=$('v_s');b.disabled=true;b.lastChild.textContent='Emitiendo…';
    const cl={cedula:$('v_ci').value.trim(),telefono:$('v_tel').value.trim(),direccion:$('v_dir').value.trim()};
    const t=parseNum($('v_tasa').value);if(t>0){try{localStorage.setItem('cob_tasa',$('v_tasa').value.trim())}catch{}}
    const now=new Date(),vdoc={estado:'validado',por:S.uid,en:now.toISOString(),recibo:{numero:0,fecha:today(),hora:localTime(now.toISOString()),lineas:alloc(c,+p.monto||0),tasa:t>0?t:0,obs:$('v_obs').value.trim(),cliente:cl,validadoPor:(S.me&&S.me.nombre)||S.uid,despues:despues(c,pid)}};
    try{await guardarValidacion(pid,vdoc);S.val[pid]={id:pid,...vdoc};
      if(S.canEdit&&c.id&&(cl.cedula!==(c.cedula||'')||cl.telefono!==(c.telefono||'')||cl.direccion!==(c.direccion||'')))db.doc('creditos/'+c.id).update(cl).catch(()=>{});
      close();const ok=await bajarRecibo(pid);
      toast('Recibo N° '+fmtN(vdoc.recibo.numero)+(ok?' descargado':' emitido'));
    }catch(er){b.disabled=false;b.lastChild.textContent='Emitir y descargar recibo';toast('No se pudo emitir el recibo. Inténtalo de nuevo.')}};
}

/* ===== Módulo de Crédito ===== */
const BANDAS=[['Aprobado',700,1000,'var(--green)','t-ok'],['Condicional',550,699,'#e0a100','t-p'],['Rechazado',0,549,'var(--red)','t-v']];
const PESOS=[['buro','Buró de crédito',.25],['demo','Perfil demográfico',.20],['doc','Análisis documental',.55]];
function banda(sc){if(sc==null||sc==='')return null;return BANDAS.find(b=>sc>=b[1]&&sc<=b[2])||BANDAS[2]}
function semaforo(c,k){const d=k.venc>0.005&&k.desde?-daysTo(k.desde):k.venc>0.005?1:0;if(d>30||(c.ce&&d>0))return ['Rojo','t-v','Atraso de más de 30 días'+(c.ce?' o cobro especial con atraso':'')];if(d>0||c.ce)return ['Amarillo','t-p',d>0?'Atraso de '+d+' días':'En cobro especial'];if(k.sinPlan)return ['Sin datos','t-n','Sin plan de cuotas'];return ['Verde','t-ok','Al día']}
function comport(id){const ps=S.pagos.filter(p=>p.creditoId===id);const val=ps.filter(p=>estadoPago(p)==='validado').length,rech=ps.filter(p=>estadoPago(p)==='rechazado').length;
  const pr=S.gest.filter(g=>g.creditoId===id&&g.promesaFecha&&g.promesaFecha<today());const ok=pr.filter(g=>ps.some(p=>estadoPago(p)==='validado'&&(p.fecha||'')>=g.fecha&&(p.fecha||'')<=g.promesaFecha)).length;
  return {val,rech,prom:pr.length,promOk:ok,gest:S.gest.filter(g=>g.creditoId===id).length}}
function gauge(sc,size){const b=banda(sc),pctv=sc==null?0:Math.max(0,Math.min(1,sc/1000)),r=size/2-8,cx=size/2,cy=size/2,len=Math.PI*r;
  return `<svg class="gauge" width="${size}" height="${size/2+14}" viewBox="0 0 ${size} ${size/2+14}" role="img" aria-label="${sc==null?'Sin score':'Score '+sc+' de 1000'}"><path d="M8 ${cy} A ${r} ${r} 0 0 1 ${size-8} ${cy}" fill="none" stroke="#e3e5ef" stroke-width="12" stroke-linecap="round"/>${sc==null?'':`<path d="M8 ${cy} A ${r} ${r} 0 0 1 ${size-8} ${cy}" fill="none" stroke="${b[3]}" stroke-width="12" stroke-linecap="round" stroke-dasharray="${(len*pctv).toFixed(1)} ${len.toFixed(1)}"/>`}<text x="${cx}" y="${cy-2}" text-anchor="middle" font-size="${size/4.6}" font-weight="700" fill="#19195B">${sc==null?'—':sc}</text><text x="${cx}" y="${cy+12}" text-anchor="middle" font-size="10" fill="#565b7c">${sc==null?'sin score':'de 1.000'}</text></svg>`}
function creditoScore(){
  const rows=S.cred.map(c=>{const k=calc(c),s=S.scores[c.id]||null;return {c,k,s,sc:s&&s.score!=null?+s.score:null,sem:semaforo(c,k)}});
  const con=rows.filter(r=>r.sc!=null),prom=con.length?Math.round(con.reduce((a,r)=>a+r.sc,0)/con.length):null;
  const nb=BANDAS.map(b=>con.filter(r=>banda(r.sc)[0]===b[0]).length);
  const rojos=rows.filter(r=>r.sem[0]==='Rojo').length,amar=rows.filter(r=>r.sem[0]==='Amarillo').length;
  const q=S.q.trim().toLowerCase();const shown=(q?rows.filter(r=>((r.c.cliente||'')+' '+(r.c.placa||'')).toLowerCase().includes(q)):rows).sort((a,b)=>(b.sc??-1)-(a.sc??-1)||(a.c.cliente||'').localeCompare(b.c.cliente||''));
  return `<div class="fhead"><div><h2 style="font-size:28px">Crédito</h2><p class="meta" style="margin:4px 0 0">Score crediticio y comportamiento de pago de cada cliente.</p></div></div>
  <div class="card dev"><div><span class="tag t-b">Modelo en desarrollo</span><h3>El modelo de score crediticio está en desarrollo</h3>
   <p>El módulo ya está listo para recibirlo. Mientras se desarrolla el modelo, el equipo de Crédito puede cargar el score de cada cliente a mano o desde una evaluación externa (Acredita).</p>
   <ul class="plan"><li><b>Escala</b> de 0 a 1.000</li><li><b>Aprobado</b> desde 700 · <b>condicional</b> de 550 a 699 · <b>rechazado</b> por debajo de 550</li><li><b>Componentes previstos:</b> ${PESOS.map(p=>p[1].toLowerCase()+' '+Math.round(p[2]*100)+'%').join(', ')}</li></ul></div>
   <div class="devg">${gauge(null,170)}</div></div>
  <div class="fk">
   <div class="fkc"><span class="l">Clientes con score</span><b>${con.length} de ${rows.length}</b><small>${con.length?pctT(con.length,rows.length)+' de la cartera evaluada':'aún sin evaluaciones cargadas'}</small></div>
   <div class="fkc"><span class="l">Score promedio</span><b>${prom==null?'—':prom}</b><small>${prom==null?'se calcula al cargar scores':esc(banda(prom)[0])}</small></div>
   <div class="fkc ${rojos?'bad':'ok'}"><span class="l">Semáforo rojo</span><b>${rojos}</b><small>más de 30 días de atraso, o cobro especial con atraso</small></div>
   <div class="fkc ${amar?'mid':'ok'}"><span class="l">Semáforo amarillo</span><b>${amar}</b><small>atraso de hasta 30 días o en cobro especial</small></div>
  </div>
  <section class="card" style="margin-bottom:14px"><h3 style="font-size:17px">Distribución por banda</h3><p class="meta" style="margin:2px 0 12px">${con.length?'Clientes evaluados según su score.':'Aparecerá cuando se carguen los primeros scores.'}</p>
   <div class="stk" role="img" aria-label="${BANDAS.map((b,i)=>b[0]+' '+nb[i]).join(', ')}">${con.length?BANDAS.map((b,i)=>`<i style="width:${pct(nb[i],con.length).toFixed(1)}%;background:${b[3]}"></i>`).join(''):''}</div>
   <div class="leg">${BANDAS.map((b,i)=>`<span><i style="background:${b[3]}"></i>${b[0]} (${b[0]==='Aprobado'?'700+':b[0]==='Condicional'?'550–699':'menos de 550'}) · ${nb[i]}</span>`).join('')}<span><i style="background:#e3e5ef"></i>Sin score · ${rows.length-con.length}</span></div></section>
  <div class="tool"><div class="sbox"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><label class="vh" for="q">Buscar cliente</label><input id="q" type="search" placeholder="Buscar cliente o placa" value="${esc(S.q)}" autocomplete="off">${S.q?'<button class="clr" id="qclr" aria-label="Borrar búsqueda">×</button>':''}</div></div>
  <div class="tbl"><table class="sct"><thead><tr><th scope="col">Cliente</th><th scope="col">Score</th><th scope="col">Banda</th><th scope="col">Comportamiento de pago</th><th scope="col">Evaluado</th><th scope="col"><span class="vh">Acción</span></th></tr></thead><tbody>
  ${shown.map(r=>{const b=banda(r.sc);return `<tr><td><button class="lnk" data-sc="${esc(r.c.id)}">${esc(r.c.cliente)}</button>${r.c.ce?' <span class="tag ce">C.E</span>':''}<br><span class="meta">${esc(r.c.placa||'sin placa')} · ${esc(r.c.origen)}</span></td>
   <td class="num"><b class="scn">${r.sc==null?'—':r.sc}</b></td><td>${b?`<span class="tag ${b[4]}">${b[0]}</span>`:'<span class="tag t-n">Sin score</span>'}</td>
   <td><span class="tag ${r.sem[1]}">${r.sem[0]}</span> <span class="meta">${esc(r.sem[2])}</span></td><td class="meta">${r.s&&r.s.fecha?esc(dmy(r.s.fecha))+'<br>'+esc(r.s.fuente||''):'—'}</td>
   <td>${canScore()?`<button class="btn o sm" data-scf="${esc(r.c.id)}">${r.sc==null?'Cargar':'Actualizar'}</button>`:''}</td></tr>`}).join('')}
  </tbody></table></div>`;
}
/* ===== Análisis de solicitudes (Crédito + Cumplimiento) ===== */
const canDocs=()=>S.super||(S.role==='credito'&&S.mods.includes('credito'))||(S.role==='admin'&&S.mods.includes('admin'));
const soloCump=()=>!S.super&&S.mods.length===1&&S.mods[0]==='cumplimiento';
/* Perfiles sin acceso a la cartera (Cumplimiento y las áreas de Ventas) no leen créditos, pagos ni gestiones. */
const MODS_LIM=['cumplimiento','comercial','legal','mercadeo','operaciones','aliados','alquiler','tecnologia'];
const soloLim=()=>!S.super&&S.mods.length>0&&S.mods.every(m=>MODS_LIM.includes(m));
const canCump=()=>S.super||(S.role==='cumplimiento'&&S.mods.includes('cumplimiento'));
const seeAnalisis=()=>S.super||['credito','admin','cumplimiento'].some(m=>S.mods.includes(m));
function capacidad(i,g){i=+i||0;g=+g||0;if(!i)return null;return Math.round(Math.max(0,Math.min(i*0.3,(i-g)*0.7))*100)/100}
function capOf(a){const c=capacidad(a.ingresos,a.gastos);return c!=null?c:(a.capacidadDashmin!=null&&a.capacidadDashmin!==''?+a.capacidadDashmin:null)}
const est=a=>a.estado||'por_aprobar';
const noCal=a=>{const c=a.resultado&&a.resultado.capacidad!=null?+a.resultado.capacidad:capOf(a);return c!=null&&c<300};
const AN_FN={
  por_aprobar:a=>est(a)==='por_aprobar'&&a.enDashmin!==false&&!noCal(a),
  no_califica:a=>est(a)==='por_aprobar'&&a.enDashmin!==false&&noCal(a),
  documentos_aprobados:a=>est(a)==='documentos_aprobados',
  cumplimiento_ok:a=>est(a)==='cumplimiento_ok',
  resultado:a=>est(a)==='resultado',
  rechazado_cumplimiento:a=>est(a)==='rechazado_cumplimiento',
  fuera:a=>est(a)==='por_aprobar'&&a.enDashmin===false,
  revisadas:a=>['cumplimiento_ok','rechazado_cumplimiento','resultado'].includes(est(a))&&!!a.cumplimiento};
const STEPS=[['por_aprobar','Paso 1','Revisión de documentos','Crédito revisa los 8 documentos'],['documentos_aprobados','Paso 2','Cumplimiento','Agile Check y veredicto'],['cumplimiento_ok','Paso 3','Acredita','Envío del link y puntaje'],['resultado','Paso 4','Veredicto','Resultado de Acredita']];
const SUBF=[['no_califica','No califican por capacidad'],['rechazado_cumplimiento','Rechazadas por cumplimiento'],['fuera','Ya no están en Por aprobar']];
const AN_F=[...STEPS,...SUBF];
const CU_F=[['documentos_aprobados','Por revisar'],['revisadas','Revisadas']];
const IC={ia:'<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/></svg>'};
const alertHi=x=>/^!|no llega|no califica|no coincide|Didit leyó|facial baja|OFAC|sancion|9 dígitos|PEP|DGCIM|SEBIN/i.test(x);
const fmtF=s=>s?dmy(String(s).slice(0,10)):'';
const DEC={aprobado:['Aprobado','t-ok'],condicional:['Aprobado con condiciones','t-p'],rechazado:['Rechazado','t-v']};
function decidir(r){
  if(r.capacidad!=null&&r.capacidad<300)return ['rechazado','Capacidad menor a US$300 al mes'];
  if(r.score>=600)return ['aprobado','Puntaje de 600 o más'];
  if(r.score>=400)return ['condicional','50% de inicial, máximo 24 meses y fiador'];
  return ['rechazado','Puntaje menor a 400'];
}
const anList=()=>S.an.filter(a=>!String(a.id).startsWith('_'));
const anGet=id=>S.an.find(x=>x.id===id);
function waNum(t){let d=String(t||'').replace(/\D/g,'');if(d.startsWith('00'))d=d.slice(2);if(d.startsWith('0'))d='58'+d.slice(1);else if(d.length===10&&d.startsWith('4'))d='58'+d;return d}
function acredMsg(a,link){const n=String(a.nombre||'').trim().split(/\s+/)[0]||'';return `Hola${n?' '+n:''}, te saluda el equipo de Llévatelo. Tus documentos fueron aprobados. El siguiente paso de tu solicitud es una evaluación de perfil con Acredita, que toma pocos minutos. Hazla desde este enlace: ${link||'[enlace de Acredita]'}\n\nCualquier duda nos escribes por aquí.`}
function credito(){
  if(!seeAnalisis())return creditoScore();
  const n=anList().filter(AN_FN.por_aprobar).length;
  const seg=`<div class="chips" role="group" aria-label="Secciones de Crédito" style="margin-bottom:14px;flex-wrap:wrap"><button class="chip" data-ct="sol" aria-pressed="${S.ct!=='score'}">Análisis de solicitudes <span class="c">${n}</span></button><button class="chip" data-ct="score" aria-pressed="${S.ct==='score'}">Score de cartera</button></div>`;
  return seg+(S.ct==='score'?creditoScore():analisis(false));
}
function cumplimiento(){return cuentasCump()+analisis(true)}
/* Cuentas de concesionarios: las registra la cuenta maestra en el portal de aliados y Cumplimiento las aprueba antes de usarlas en una venta */
const CC={lista:null,ver:false,un:null};
function cuentasDatos(){if(CC.un)return;CC.un=fs.collection('vta_cuentas').onSnapshot(s=>{CC.lista=s.docs.map(d=>({id:d.id,...d.data()}));if(S.tab==='cumplimiento')render()},e=>{CC.lista=[];console.warn('vta_cuentas',e)})}
function cuentasCump(){cuentasDatos();if(!CC.lista)return '';
  const pend=CC.lista.filter(x=>x.estado==='PENDIENTE').sort((a,b)=>String(a.creado).localeCompare(String(b.creado))),otras=CC.lista.filter(x=>x.estado!=='PENDIENTE').sort((a,b)=>String(b.revisadoEn||'').localeCompare(String(a.revisadoEn||'')));
  const fila=x=>`<tr><td><b>${esc((x.org||{}).nombre||'')}</b><br><span class="meta">${esc(x.creadoPor||'')} · ${esc(alFecha(x.creado))}</span></td><td>${esc(x.tipo||'')}${x.banco?' · '+esc(x.banco):''}<br><span class="meta">${esc([x.titular,x.doc].filter(Boolean).join(' · '))}</span></td><td>${esc(x.cuenta||'')}</td><td>${x.estado==='PENDIENTE'?`<div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn sm" data-ccok="${esc(x.id)}">Aprobar</button><button class="btn o sm" data-ccno="${esc(x.id)}">Rechazar</button></div>`:`<span class="tag ${x.estado==='APROBADA'?'t-ok':'t-v'}">${x.estado==='APROBADA'?'Aprobada':'Rechazada'}</span>${x.obs?'<br><span class="meta">'+esc(x.obs)+'</span>':''}`}</td></tr>`;
  const tabla=xs=>`<div class="tbl ccmob"><table><thead><tr><th scope="col">Concesionario</th><th scope="col">Cuenta</th><th scope="col">Número, correo o wallet</th><th scope="col">Decisión</th></tr></thead><tbody>${xs.map(fila).join('')}</tbody></table></div>`;
  return `<section class="card" style="margin-bottom:16px"><h3 style="margin:0 0 6px">Cuentas de concesionarios por aprobar ${pend.length?`<span class="tag t-p">${pend.length}</span>`:''}</h3><p class="meta" style="margin:0 0 10px">Cada cuenta nueva que registra un concesionario para recibir pagos (Venezuela, EE. UU., Panamá, Zelle o USDT) queda en espera hasta que Cumplimiento la aprueba. Aprobada, ya se puede usar en las ventas.</p>
    ${pend.length?tabla(pend):'<p class="meta" style="margin:0">No hay cuentas por aprobar.</p>'}
    ${otras.length?`<p style="margin:10px 0 0"><button class="btn o sm" data-ccver>${CC.ver?'Ocultar':'Ver'} las revisadas (${otras.length})</button></p>${CC.ver?tabla(otras):''}`:''}</section>`}
async function ccDecidir(id,ok,obs){try{await fs.collection('vta_cuentas').doc(id).update({estado:ok?'APROBADA':'RECHAZADA',obs:obs||'',revisadoPor:S.uid,revisadoEn:new Date().toISOString()});toast(ok?'Cuenta aprobada.':'Cuenta rechazada.');
  const x=(CC.lista||[]).find(c=>c.id===id);if(x)try{await fs.collection('vta_notif').add({orgId:x.orgId,titulo:ok?'Cuenta aprobada: '+x.tipo:'Cuenta rechazada: '+x.tipo,cuerpo:ok?'Cumplimiento aprobó tu cuenta '+[x.banco,x.cuenta].filter(Boolean).join(' · ')+'. Ya puedes usarla en tus ventas.':'Cumplimiento no aprobó tu cuenta '+[x.banco,x.cuenta].filter(Boolean).join(' · ')+'. Motivo: '+(obs||''),icono:'bal',tono:ok?'green':'red',en:new Date().toISOString(),leida:false})}catch(e){}}
  catch(e){toast(e.code==='permission-denied'?'Tu perfil no tiene permiso para aprobar cuentas.':'No se pudo guardar.')}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-ccok],[data-ccno],[data-ccver]');if(!b||S.tab!=='cumplimiento')return;
  if(b.hasAttribute('data-ccver')){CC.ver=!CC.ver;render();return}
  if(b.dataset.ccok){ccDecidir(b.dataset.ccok,true);return}
  const id=b.dataset.ccno;open('Rechazar la cuenta','<form class="form" novalidate><label class="f"><span>Motivo (lo ve el concesionario)</span><textarea id="ccobs" rows="3" maxlength="400"></textarea></label><p class="meta" id="ccm" role="alert"></p></form>','<button class="btn" id="ccgo">Rechazar</button>');
  $('ccgo').onclick=async()=>{const o=$('ccobs').value.trim();if(!o){$('ccm').textContent='Escribe el motivo.';return}await ccDecidir(id,false,o);close()}});
function anCard(a,cu){
  const e=est(a),id=esc(a.id),c=a.cumplimiento,l=a.linkEnviado,r=a.resultado,nc=noCal(a);
  const cap=r&&r.capacidad!=null?+r.capacidad:capOf(a);
  const quien=(p,en)=>p?`<div class="meta">${esc(nameOf(p))} · ${esc(dmy(localDay(en)))}</div>`:'';
  let badge,next='';
  if(e==='resultado'&&r){const d=DEC[r.decision]||['—','t-n'];badge=`<span class="tag ${d[1]}">Veredicto: ${d[0]}</span>`;next=`Puntaje ${esc(r.score)}`+((r.condiciones||[]).length?' · '+esc(r.condiciones.join(' · ')):(r.motivo?' · '+esc(r.motivo):''))}
  else if(e==='rechazado_cumplimiento'){badge='<span class="tag t-v">Rechazada por cumplimiento</span>';next='Solicitud cerrada'}
  else if(e==='cumplimiento_ok'){badge=`<span class="tag t-ok">Cumplimiento aprobado</span>${c&&c.pep?' <span class="tag t-b">PEP</span>':''}`;next=nc?'':(l&&l.en?`Link enviado el ${esc(dm(localDay(l.en)))} · Siguiente: cargar el resultado`:'Siguiente: enviar el link de Acredita')}
  else if(e==='documentos_aprobados'){badge='<span class="tag t-b">Documentos aprobados</span>';next='Siguiente: veredicto de Cumplimiento'}
  else{badge='<span class="tag t-n">Por aprobar</span>';next=a.enDashmin===false?'Ya no aparece en Por aprobar en dashmin':(nc?'':'Siguiente: Crédito revisa los documentos en dashmin')}
  const by=e==='documentos_aprobados'?quien(a.docsPor,a.docsEn):(['cumplimiento_ok','rechazado_cumplimiento'].includes(e)&&c?quien(c.por,c.en):(e==='resultado'&&r?quien(r.por,r.en):''));
  const blockMsg='<div class="block" role="note">No califica: capacidad menor a US$300 al mes</div>';
  let act='';
  if(cu){if(canCump()&&['documentos_aprobados','cumplimiento_ok','rechazado_cumplimiento'].includes(e))act=`<button class="btn ${e==='documentos_aprobados'?'':'o '}sm" data-cump="${id}">${e==='documentos_aprobados'?'Dar veredicto':'Cambiar veredicto'}</button>`}
  else if(e==='por_aprobar'){act=nc?blockMsg:(canDocs()?`<button class="btn sm" data-docok="${id}">Documentos aprobados</button>`:'')}
  else if(e==='documentos_aprobados'){act=(canCump()?`<button class="btn sm" data-cump="${id}">Veredicto de cumplimiento</button>`:'')+(canDocs()?`<button class="btn o sm" data-docundo="${id}">Deshacer aprobación</button>`:'')}
  else if(e==='cumplimiento_ok'){act=nc?blockMsg:(canDocs()?(l&&l.en?`<button class="btn sm" data-anres="${id}">Cargar resultado</button><button class="btn o sm" data-anlink="${id}">Reenviar link</button>`:`<button class="btn sm" data-anlink="${id}">Enviar link de Acredita</button><button class="btn o sm" data-anres="${id}">Cargar resultado</button>`):'')}
  else if(e==='resultado'){act=`<button class="btn sm" data-ver="${id}">Ver veredicto</button>`+(canDocs()?`<button class="btn o sm" data-anres="${id}">Editar resultado</button>`:'')}
  const al=a.alertas||[];
  const fecha=fmtF(a.fechaSolicitud)||(a.creado?dmy(localDay(a.creado)):'');
  return `<li class="anc${cu?' cu':''}">
   <div class="who"><span class="av" aria-hidden="true">${esc(initials(a.nombre))}</span><div><div class="nm">${esc(a.nombre||'Sin nombre')}</div>
    <div class="meta">${a.cedula?'CI '+esc(a.cedula):'Sin cédula'}${a.dashminId?' · '+esc(a.dashminId):''}${fecha?' · recibida '+esc(fecha):''}</div>
    <div class="meta">${esc(a.correo||'')}${a.correo&&a.telefono?' · ':''}${esc(a.telefono||'')}</div>
    ${c&&c.nota?`<div class="meta" style="margin-top:4px">Nota de cumplimiento: ${esc(c.nota)}</div>`:''}</div></div>
   ${cu?'':`<div><span class="lbl">Capacidad mensual</span>${cap==null?'<span class="meta">Sin datos</span>':`<div class="acap">${esc(usd(cap))}</div><div style="margin-top:4px">${nc?'<span class="tag t-v">Menos de US$300</span>':'<span class="tag t-ok">Califica</span>'}</div>`}
    <div class="meta" style="margin-top:6px">Ingreso ${a.ingresos!=null&&a.ingresos!==''?esc(usd(a.ingresos)):'—'} · gastos ${a.gastos!=null&&a.gastos!==''?esc(usd(a.gastos)):'—'}</div></div>`}
   <div><span class="lbl">Estado</span>${badge}${by}${next?`<div class="next">${next}</div>`:''}<div style="margin-top:8px"><span class="lbl">Identidad (Didit)</span>${a.didit?didTag(a.didit)+`<div class="meta">${esc(dmy(localDay(a.didit.fecha)))}${a.didit.alertas&&a.didit.alertas.length?' · '+esc(a.didit.alertas[0]):''}${didAml(a.didit.amlCoincidencias)}</div>`:'<span class="meta">Sin verificación encontrada</span>'}</div></div>
   <div class="act">${act}</div>
   ${al.length||a.resumenIA?`<div class="alrt">${al.length?`<ul aria-label="Alertas">${al.map(x=>`<li class="${alertHi(x)?'hi':''}"><i aria-hidden="true"></i><span><span class="vh">${alertHi(x)?'Alerta importante: ':'Revisar: '}</span>${esc(x)}</span></li>`).join('')}</ul>`:'<span class="meta" style="flex:1">Sin alertas</span>'}${a.resumenIA?`<button class="ia" data-ia="${id}">${IC.ia}Ver análisis IA</button>`:''}</div>`:''}
  </li>`;
}
/* ===== Verificación de identidad (Didit): estados leídos por API cada 30 minutos ===== */
const DID=[['aprobada','Aprobadas','t-ok'],['en_curso','En curso','t-b'],['en_revision','En revisión','t-p'],['sin_iniciar','Sin iniciar','t-n'],['abandonada','Abandonadas o vencidas','t-n'],['rechazada','Rechazadas','t-v'],['doc_vencido','Documento vencido','t-v']];
const didTag=d=>{const x=DID.find(y=>y[0]===d.estado)||[d.estado,d.estadoTxt||'—','t-n'];return `<span class="tag ${x[2]}">${esc(d.estadoTxt||x[1])}</span>`};
const didAml=n=>n==null?' · AML sin resultado':n===0?' · AML sin coincidencias':' · AML con '+esc(n)+' coincidencia(s) para revisar';
function didPanel(){const r=S.an.find(a=>a.id==='_didit');
  if(!r)return `<section class="card" style="margin:0 0 14px;padding:14px 16px"><b>Verificación de identidad (Didit)</b><p class="meta" style="margin:4px 0 0">Aún no hay resultados sincronizados.</p></section>`;
  const pe=r.porEstado||{},sel=S.didf||'',ses=(r.sesiones||[]).filter(x=>!sel||x.estado===sel);
  const chips=DID.filter(([k])=>pe[k]||k===sel).map(([k,l,c])=>`<button class="chip" data-didf="${k}" aria-pressed="${sel===k}">${l} <span class="c">${pe[k]||0}</span></button>`).join('');
  return `<section class="card" style="margin:0 0 14px;padding:14px 16px"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:baseline"><b>Verificación de identidad (Didit) · últimos 30 días</b><span class="meta">${r.total30||0} verificaciones · actualizado ${esc(dmy(localDay(r.actualizado)))} ${esc(localTime(r.actualizado))}</span></div>
   <div class="chips" role="group" aria-label="Estados de la verificación" style="margin-top:10px;flex-wrap:wrap">${chips}${sel?'<button class="chip" data-didf="_" aria-pressed="false">Ver todas</button>':''}</div>
   ${sel?`<ul class="meta" style="margin:10px 0 0;padding-left:18px">${ses.map(x=>`<li>${esc(x.nombre)} · ${esc(dmy(localDay(x.fecha)))}${x.numero?' · sesión '+esc(x.numero):''}${x.alerta?' · <b>'+esc(x.alerta)+'</b>':''}${didAml(x.aml)}${x.exp?' · Aliados '+esc(x.exp):x.solicitud?'':' · sin solicitud en el análisis'}</li>`).join('')||'<li>Ninguna</li>'}</ul>`:''}</section>`}
function analisis(cu){
  const all=anList(),q=S.q.trim().toLowerCase(),F=cu?CU_F:AN_F,fk=cu?'cuf':'anf';
  const f=F.some(x=>x[0]===S[fk])?S[fk]:F[0][0];
  const sync=S.an.find(a=>a.id==='_sync');
  const list=all.filter(AN_FN[f]).filter(a=>!q||((a.nombre||'')+' '+(a.cedula||'')+' '+(a.correo||'')+' '+(a.dashminId||'')).toLowerCase().includes(q))
    .sort((x,y)=>(y.fechaSolicitud||y.creado||'').localeCompare(x.fechaSolicitud||x.creado||'')||(x.nombre||'').localeCompare(y.nombre||''));
  const cnt=k=>all.filter(AN_FN[k]).length;
  const head=`<div class="anh"><div><h2>${cu?'Cumplimiento':'Análisis de solicitudes'}</h2><p class="meta" style="margin:4px 0 0">${cu?'Revisa en Agile Check y da tu veredicto antes de que se envíe Acredita.':'Solicitudes de dashmin en Por aprobar. '+(sync&&sync.sincronizado?'Última revisión: '+esc(dmy(localDay(sync.sincronizado)))+', '+esc(localTime(sync.sincronizado))+'.':'Aún sin revisión.')}</p></div></div>`;
  const how=cu?`<details class="how"><summary>Cómo dar el veredicto</summary><ol><li>Busca al cliente en Agile Check con nombre y cédula.</li><li>Sin coincidencias: Sí, apto. Coincidencia en listas restrictivas: No, se rechaza.</li><li>Si es PEP, haz la verificación más estricta (cargo, origen de fondos, medios adversos) antes de aprobar y márcalo.</li><li>Solo a los aprobados se les envía el link de Acredita.</li></ol></details>`
    :`<details class="how"><summary>Cómo funciona el proceso</summary><ol><li>Crédito revisa los 8 documentos en dashmin y marca "Documentos aprobados". Con capacidad menor a US$300 la solicitud no avanza.</li><li>Cumplimiento revisa en Agile Check y da su veredicto.</li><li>Si cumplimiento aprueba, Crédito envía el link de Acredita por WhatsApp y correo.</li><li>Crédito carga el puntaje: 600 o más, aprobado; de 400 a 599, aprobado con 50% de inicial, máximo 24 meses y fiador; menos de 400, rechazado.</li></ol><p class="meta" style="margin:0 0 16px">En dashmin la solicitud sigue en Por aprobar hasta que Ticz agregue el estado nuevo.</p></details>`;
  const nav=cu?`<div class="chips" role="group" aria-label="Filtrar solicitudes" style="flex-wrap:wrap">${F.map(([k,l])=>`<button class="chip" data-cuf="${k}" aria-pressed="${f===k}">${l} <span class="c">${cnt(k)}</span></button>`).join('')}</div>`
    :`<ol class="pipe" aria-label="Etapas del análisis">${STEPS.map(([k,s,l,w])=>`<li><button data-anf="${k}" aria-pressed="${f===k}"><span class="ps">${s}</span><span class="pn">${cnt(k)}</span><span class="pl">${l}</span><span class="pw">${w}</span></button></li>`).join('')}</ol>
     <div class="sub" role="group" aria-label="Otros filtros">${SUBF.map(([k,l])=>`<button data-anf="${k}" aria-pressed="${f===k}">${l} (${cnt(k)})</button>`).join('')}</div>`;
  const search=`<div class="tool"><div class="sbox"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><label class="vh" for="q">Buscar solicitud</label><input id="q" type="search" placeholder="Buscar por nombre, cédula, correo o ID" value="${esc(S.q)}" autocomplete="off">${S.q?'<button class="clr" id="qclr" aria-label="Borrar búsqueda">×</button>':''}</div></div>`;
  const fx=F.find(x=>x[0]===f)||[];const fl=fx[2]||fx[1]||'';
  const body=list.length?`<ul class="anl" aria-label="${esc(fl)}">${list.map(a=>anCard(a,cu)).join('')}</ul>`
    :`<div class="empty"><b>${all.length?'No hay solicitudes aquí':'Sin solicitudes todavía'}</b>${all.length?(q?'Prueba con otra búsqueda.':'Cuando una solicitud llegue a esta etapa aparecerá aquí.'):'Aparecerán cuando se haga la primera revisión de dashmin.'}</div>`;
  return head+how+didPanel()+nav+search+body;
}
const hist=(a,estado,nota)=>[...(a.historial||[]),{estado,fecha:nowIso(),por:S.uid,...(nota?{nota}:{})}].slice(-50);
function verIA(id){const a=anGet(id);if(!a)return;open('Análisis IA · '+esc(a.nombre||''),`<p class="meta" style="margin:-6px 0 12px">Base para el analista, hecha con los datos de dashmin${a.analisisIAEn?' el '+esc(dmy(localDay(a.analisisIAEn)))+' a las '+esc(localTime(a.analisisIAEn)):''}. No reemplaza la revisión de los documentos.</p>${(a.alertas||[]).length?`<h3 class="sec">Alertas</h3><ul style="margin:0 0 12px;padding-left:18px">${a.alertas.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}<h3 class="sec">Resumen</h3><div style="white-space:pre-wrap;line-height:1.5">${esc(a.resumenIA||'')}</div>`,`<button class="btn" type="button" data-close>Cerrar</button>`)}
function anCtx(a){const al=a.alertas||[];return al.length?`<div class="ctx"><b style="font-size:14px">Alertas del análisis IA</b><ul>${al.map(x=>`<li class="meta">${alertHi(x)?'● ':'○ '}${esc(x)}</li>`).join('')}</ul>${a.resumenIA?`<details style="margin-top:8px"><summary class="lnk meta" style="cursor:pointer">Ver análisis completo</summary><div style="white-space:pre-wrap;margin-top:8px;font-size:14px;line-height:1.5">${esc(a.resumenIA)}</div></details>`:''}</div>`:''}
function formDocs(id){const a=anGet(id);if(!a)return;if(noCal(a)){toast('No califica: capacidad menor a US$300 al mes.');return}
  open('Aprobar documentos',`<p class="meta" style="margin:-6px 0 14px">${esc(a.nombre)}${a.cedula?' · CI '+esc(a.cedula):''}</p>${anCtx(a)}<form class="form" id="fd" novalidate><label class="tgl"><input type="checkbox" id="d_ok"><span><b>Revisé los 8 documentos en dashmin y están correctos</b><small>La solicitud pasa a Cumplimiento.</small></span></label><div class="f"><label for="d_n">Nota para Cumplimiento <span class="hint">(opcional)</span></label><textarea id="d_n" rows="3" placeholder="Ej.: ingresos respaldados con estados de cuenta"></textarea></div></form>`,
   `<button class="btn o" type="button" data-close>Cancelar</button><button class="btn" type="submit" form="fd" id="d_s" disabled>Aprobar documentos</button>`);
  $('d_ok').addEventListener('change',()=>{$('d_s').disabled=!$('d_ok').checked});
  $('fd').onsubmit=async e=>{e.preventDefault();if(!$('d_ok').checked)return;$('d_s').disabled=true;const nota=$('d_n').value.trim().slice(0,500);
    try{await db.doc('analisis/'+id).update({estado:'documentos_aprobados',docsPor:S.uid,docsEn:nowIso(),notaDocs:nota,historial:hist(a,'documentos_aprobados',nota)});close();toast('Documentos aprobados. Pasó a Cumplimiento.')}
    catch(er){$('d_s').disabled=false;toast('No se pudo guardar. Revisa tu conexión o permisos.')}};
}
async function undoDocs(id){const a=anGet(id);if(!a)return;
  try{await db.doc('analisis/'+id).update({estado:'por_aprobar',docsPor:'',docsEn:'',historial:hist(a,'por_aprobar','Se deshizo la aprobación de documentos')});toast('La solicitud volvió a Por aprobar.')}catch(er){toast('No se pudo deshacer.')}}
function formCump(id){const a=anGet(id);if(!a)return;const c=a.cumplimiento||{};const v0=c.veredicto||'';
  open('Veredicto de cumplimiento',`<p class="meta" style="margin:-6px 0 14px">${esc(a.nombre)}${a.cedula?' · CI '+esc(a.cedula):''}${a.correo?' · '+esc(a.correo):''}</p>${anCtx(a)}<form class="form" id="fk" novalidate>
   <fieldset class="rcs"><legend>¿Pasa cumplimiento?</legend>
    <label class="rcard ok"><input type="radio" name="k_v" value="si" ${v0==='si'?'checked':''}><span><b>Sí, apto para continuar</b><small>Sin coincidencias, o PEP que pasó la verificación más estricta. Se habilita el envío de Acredita.</small></span></label>
    <label class="rcard no"><input type="radio" name="k_v" value="no" ${v0==='no'?'checked':''}><span><b>No, se rechaza</b><small>Coincidencia en listas restrictivas u otro impedimento. La solicitud se cierra y el cliente no ve el motivo.</small></span></label>
   </fieldset><span class="er" id="e_kv" hidden>Elige si pasa o no cumplimiento.</span>
   <label class="tgl"><input type="checkbox" id="k_p" ${c.pep?'checked':''}><span><b>Es PEP</b><small>Márcalo solo si ya hiciste la verificación más estricta.</small></span></label>
   <div class="f"><label for="k_n">Nota interna <span class="hint">(opcional; el cliente no la ve)</span></label><textarea id="k_n" rows="3" placeholder="Ej.: sin coincidencias en Agile Check">${esc(c.nota||'')}</textarea></div></form>`,
   `<button class="btn o" type="button" data-close>Cancelar</button><button class="btn" type="submit" form="fk" id="k_s">Guardar veredicto</button>`);
  const sync=()=>{const s=document.querySelector('input[name=k_v]:checked'),b=$('k_s');b.classList.toggle('redf',!!s&&s.value==='no');b.textContent=!s?'Guardar veredicto':s.value==='si'?'Aprobar cumplimiento':'Rechazar solicitud';if(s)$('e_kv').hidden=true};
  document.querySelectorAll('input[name=k_v]').forEach(r=>r.addEventListener('change',sync));sync();
  $('fk').onsubmit=async e=>{e.preventDefault();const sel=document.querySelector('input[name=k_v]:checked');if(!sel){$('e_kv').hidden=false;document.querySelector('input[name=k_v]').focus();return}
    const v=sel.value,nota=$('k_n').value.trim().slice(0,500);$('k_s').disabled=true;const nuevo=v==='si'?'cumplimiento_ok':'rechazado_cumplimiento';
    try{await db.doc('analisis/'+id).update({estado:est(a)==='resultado'&&v==='si'?'resultado':nuevo,cumplimiento:{veredicto:v,pep:$('k_p').checked,nota,por:S.uid,en:nowIso()},historial:hist(a,nuevo,nota)});close();toast(v==='si'?'Cumplimiento aprobado. Crédito ya puede enviar el link de Acredita.':'Solicitud rechazada por cumplimiento.')}
    catch(er){$('k_s').disabled=false;toast('No se pudo guardar el veredicto.')}};
}
function formLink(id){const a=anGet(id);if(!a)return;if(noCal(a)){toast('No califica: capacidad menor a US$300 al mes.');return}let saved='';try{saved=localStorage.getItem('cyc_acred')||''}catch{}const link=S.acredLink||saved;
  open('Enviar link de Acredita',`<p class="meta" style="margin:-6px 0 14px">${esc(a.nombre)} · ${esc(a.telefono||'sin teléfono')} · ${esc(a.correo||'sin correo')}</p><form class="form" id="fl" novalidate>
   <div class="f"><label for="l_link">Enlace de Acredita</label><input id="l_link" type="url" inputmode="url" placeholder="https://" value="${esc(link)}"><span class="hint">Se guarda para los próximos envíos.</span></div>
   <div class="f"><label for="l_msg">Mensaje</label><textarea id="l_msg" rows="7">${esc(acredMsg(a,link))}</textarea></div>
   <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:6px"><button type="button" class="btn o sm" data-wa="${esc(id)}" ${a.telefono?'':'disabled'}>Abrir WhatsApp</button><button type="button" class="btn o sm" data-mail="${esc(id)}" ${a.correo?'':'disabled'}>Abrir correo</button></div>
   <p class="meta">Abre WhatsApp y el correo, envía el mensaje y luego marca el envío.</p></form>`,
   `<button class="btn o" type="button" data-close>Cancelar</button><button class="btn" type="submit" form="fl" id="l_s">Marcar link como enviado</button>`);
  $('l_link').addEventListener('change',()=>{$('l_msg').value=acredMsg(a,$('l_link').value.trim())});
  $('fl').onsubmit=async e=>{e.preventDefault();const v=$('l_link').value.trim();if(!/^https?:\/\/\S+$/.test(v)){$('l_link').setAttribute('aria-invalid','true');$('l_link').focus();toast('Escribe el enlace de Acredita.');return}
    $('l_s').disabled=true;await saveAcred(v);
    try{await db.doc('analisis/'+id).update({linkEnviado:{en:nowIso(),por:S.uid,link:v},historial:hist(a,'link_enviado')});close();toast('Envío registrado.')}catch(er){$('l_s').disabled=false;toast('No se pudo registrar el envío.')}};
}
async function saveAcred(v){try{localStorage.setItem('cyc_acred',v)}catch{}if(/^https?:\/\/\S+$/.test(v||'')&&v!==S.acredLink&&(S.super||S.mods.includes('admin'))){try{await db.doc('config/acredita').set({link:v,por:S.uid,en:nowIso()});S.acredLink=v}catch(e){}}}
function linkVals(a){const v=$('l_link')?$('l_link').value.trim():'';saveAcred(v);return $('l_msg')?$('l_msg').value:acredMsg(a,v)}
function openWa(id){const a=anGet(id);if(!a)return;window.open('https://wa.me/'+waNum(a.telefono)+'?text='+encodeURIComponent(linkVals(a)),'_blank','noopener')}
function openMail(id){const a=anGet(id);if(!a)return;location.href='mailto:'+encodeURIComponent(a.correo)+'?subject='+encodeURIComponent('Llévatelo: siguiente paso de tu solicitud')+'&body='+encodeURIComponent(linkVals(a))}
function franja(sc){return sc>=800?'800–999 · riesgo muy bajo':sc>=600?'600–799':sc>=400?'400–599':sc>=200?'200–399':'0–199'}
function condiciones(d,cap,m){const cu=cap!=null?'Cuota máxima '+usd(cap)+' al mes':'';
  if(d==='aprobado')return [cu,'Condiciones normales de financiamiento'].filter(Boolean);
  if(d==='condicional')return ['Inicial mínima del 50% del precio','Plazo máximo de 24 meses','Fiador obligatorio',cu].filter(Boolean);
  return [m]}
function verdHtml(o,d,m){if(o.score==null||o.score<0||o.score>999)return '<div class="verd vn"><span class="vl">Veredicto</span><b>Escribe el puntaje para ver el veredicto</b></div>';
  const k={aprobado:'vok',condicional:'vmid',rechazado:'vbad'}[d];
  return `<div class="verd ${k}" role="status"><span class="vl">Veredicto</span><b>${DEC[d][0]}</b><span class="vs">Puntaje ${o.score} · franja ${franja(o.score)}${o.capacidad!=null?' · capacidad '+usd(o.capacidad)+'/mes':''}</span><ul>${condiciones(d,o.capacidad,m).map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div>`}
function formRes(id){const a=anGet(id);if(!a)return;if(noCal(a)&&!a.resultado){toast('No califica: capacidad menor a US$300 al mes.');return}const r=a.resultado||{};let sop=r.soporte||'';
  open('Resultado de Acredita',`<p class="meta" style="margin:-6px 0 14px">${esc(a.nombre)}${a.cedula?' · CI '+esc(a.cedula):''} · ingreso declarado ${a.ingresos!=null&&a.ingresos!==''?esc(usd(a.ingresos)):'—'}, gastos ${a.gastos!=null&&a.gastos!==''?esc(usd(a.gastos)):'—'}</p><form class="form" id="fx" novalidate>
   <div class="two"><div class="f"><label for="x_s">Puntaje de Acredita (0 a 999)</label><input id="x_s" inputmode="numeric" maxlength="3" autocomplete="off" value="${esc(r.score??'')}" aria-describedby="e_xs x_p" style="font-size:22px;font-weight:800"><span class="er" id="e_xs" hidden>Escribe un puntaje entre 0 y 999.</span></div>
   <div class="f"><label for="x_d">Fecha del resultado</label><input id="x_d" type="date" value="${esc(r.fecha||today())}" max="${today()}"></div></div>
   <div id="x_p" aria-live="polite"></div>
   <div class="f"><label for="x_i">Ingreso verificado <span class="hint">(opcional, USD según estados de cuenta)</span></label><input id="x_i" inputmode="decimal" value="${esc(r.ingresoVer??'')}"><span class="hint">Si es menor que el declarado, la capacidad se recalcula con este monto.</span></div>
   <div class="f"><label for="x_f">Captura del resultado <span class="hint">(opcional, imagen)</span></label><input id="x_f" type="file" accept="image/*"><div id="x_fp">${sop?'<span class="hint">Ya hay una captura guardada. Sube otra para reemplazarla.</span>':''}</div></div>
   <div class="f"><label for="x_n">Nota <span class="hint">(opcional)</span></label><textarea id="x_n" rows="2">${esc(r.nota||'')}</textarea></div></form>`,
   `<button class="btn o" type="button" data-close>Cancelar</button><button class="btn" type="submit" form="fx" id="x_b">Guardar veredicto</button>`);
  const calcR=()=>{const s=parseNum($('x_s').value),iv=parseMonto($('x_i').value);let ing=a.ingresos!=null&&a.ingresos!==''?+a.ingresos:null;if(isFinite(iv)&&iv>0)ing=ing!=null?Math.min(ing,iv):iv;
    const c=ing!=null?capacidad(ing,a.gastos):capOf(a);const o={score:isFinite(s)?Math.round(s):null,ingresoVer:isFinite(iv)&&iv>0?iv:null,capacidad:c};const [d,m]=decidir({...o,score:o.score??-1});return {o,d,m}};
  const prev=()=>{const {o,d,m}=calcR();$('x_p').innerHTML=verdHtml(o,d,m);if(o.score!=null&&o.score>=0&&o.score<=999){$('e_xs').hidden=true;$('x_s').removeAttribute('aria-invalid')}};
  ['x_s','x_i'].forEach(k=>$(k).addEventListener('input',prev));prev();
  $('x_f').addEventListener('change',async()=>{const f=$('x_f').files[0];if(!f)return;$('x_fp').innerHTML='<span class="hint">Procesando…</span>';try{const d=await fileToData(f);if(d.length>700000)throw {code:'too_large'};sop=d;$('x_fp').innerHTML=`<img src="${sop}" alt="Captura del resultado" style="max-width:100%;max-height:220px;border-radius:12px;margin-top:6px">`}catch(x){$('x_fp').innerHTML='<span class="er">No se pudo usar esa imagen. Prueba con una captura más liviana.</span>'}});
  $('fx').onsubmit=async e=>{e.preventDefault();const {o,d,m}=calcR();if(o.score==null||o.score<0||o.score>999){$('e_xs').hidden=false;$('x_s').setAttribute('aria-invalid','true');$('x_s').focus();return}
    $('x_b').disabled=true;const res={...o,decision:d,motivo:m,condiciones:condiciones(d,o.capacidad,m),fecha:$('x_d').value||today(),nota:$('x_n').value.trim().slice(0,500),soporte:sop||'',por:S.uid,en:nowIso()};
    try{await db.doc('analisis/'+id).update({estado:'resultado',resultado:res,historial:hist(a,'resultado',DEC[d][0]+' · puntaje '+o.score)});close();S.anf='resultado';render();verVer(id)}
    catch(er){$('x_b').disabled=false;toast('No se pudo guardar el veredicto.')}};
}
function verVer(id){const a=anGet(id);if(!a||!a.resultado)return;const r=a.resultado;
  open('Veredicto · '+esc(a.nombre||''),`${verdHtml({score:r.score,capacidad:r.capacidad},r.decision,r.motivo)}
   <div class="kv" style="margin-top:14px"><div><span>Fecha del resultado</span><b>${esc(dmy(r.fecha))}</b></div><div><span>Cargado por</span><b>${esc(nameOf(r.por))}</b></div><div><span>Ingreso usado</span><b>${r.ingresoVer?esc(usd(Math.min(+a.ingresos||r.ingresoVer,r.ingresoVer)))+' (verificado)':esc(usd(a.ingresos))+' (declarado)'}</b></div><div><span>Cumplimiento</span><b>${a.cumplimiento?(a.cumplimiento.veredicto==='si'?'Aprobado':'Rechazado')+(a.cumplimiento.pep?' · PEP':''):'—'}</b></div></div>
   ${r.nota?`<div class="note" style="margin-top:12px;background:var(--gray);color:var(--ink)">${esc(r.nota)}</div>`:''}
   ${r.soporte?`<h3 class="sec">Captura del resultado</h3><img src="${r.soporte}" alt="Captura del resultado de Acredita" style="max-width:100%;border-radius:12px">`:''}`,
   `${canDocs()?`<button class="btn o" type="button" data-anres="${esc(id)}">Editar resultado</button>`:''}<button class="btn" type="button" data-close>Cerrar</button>`)}
/* Revisión de dashmin: recibe la lista completa de Por aprobar y la sincroniza. */
window.cycSyncAnalisis=async(lista,opt)=>{
  if(!fs||!S.uid||!(S.super||S.mods.includes('credito')||S.mods.includes('admin')))throw new Error('Sin sesión o sin permiso para Crédito');
  if(!Array.isArray(lista))throw new Error('La lista debe ser un arreglo');
  llvTouch();
  const completa=!opt||opt.completa!==false,now=nowIso(),col=fs.collection(PFX+'analisis');
  const t=(v,n)=>String(v??'').trim().slice(0,n),m=v=>{if(v==null||v==='')return null;const x=parseNum(v);return isFinite(x)?x:null};
  const snap=await col.get(),cur={};snap.forEach(d=>{if(!d.id.startsWith('_'))cur[d.id]=d.data()});
  const ops=[],ids=new Set();let nuevos=0,actualizados=0,fuera=0;
  for(const s of lista){const id=t(s.id||s.cedula,60).replace(/[^\w-]/g,'');if(!id||ids.has(id))continue;ids.add(id);
    const d={nombre:t(s.nombre,120),cedula:t(s.cedula,30),correo:t(s.correo,120),telefono:t(s.telefono,40),ciudad:t(s.ciudad,80),ingresos:m(s.ingresos),gastos:m(s.gastos),capacidadDashmin:m(s.capacidad),fechaSolicitud:t(s.fechaSolicitud,40),estadoDashmin:t(s.estadoDashmin||'Por aprobar',40),dashminId:t(s.dashminId||s.id,60),enDashmin:true,sincronizado:now};
    if(s.resumenIA){d.resumenIA=t(s.resumenIA,4000);d.alertas=(Array.isArray(s.alertas)?s.alertas:[]).slice(0,8).map(x=>t(x,160)).filter(Boolean);d.analisisIAEn=now}
    if(!cur[id]){d.estado='por_aprobar';d.creado=now;d.historial=[{estado:'por_aprobar',fecha:now,por:'revision-dashmin'}];nuevos++}else actualizados++;
    ops.push([id,d])}
  if(completa)for(const id in cur){if(!ids.has(id)&&cur[id].enDashmin!==false){ops.push([id,{enDashmin:false,sincronizado:now}]);fuera++}}
  ops.push(['_sync',{sincronizado:now,total:ids.size,por:S.uid}]);
  for(let i=0;i<ops.length;i+=400){const b=fs.batch();ops.slice(i,i+400).forEach(([id,d])=>b.set(col.doc(id),d,{merge:true}));await b.commit()}
  return {nuevos,actualizados,fuera,total:ids.size,en:now};
};

function fichaCredito(id){
  const c=S.cred.find(x=>x.id===id);if(!c)return;const k=calc(c),s=S.scores[id]||{},sc=s.score!=null?+s.score:null,b=banda(sc),sem=semaforo(c,k),cm=comport(id);
  const comp=PESOS.map(([key,l,w])=>{const v=s[key];return `<li><span class="bl">${l} <small class="meta">${Math.round(w*100)}%</small></span><span class="bt"><i class="cn" style="width:${v!=null&&v!==''?Math.min(100,+v):0}%"></i></span><span class="bv num">${v!=null&&v!==''?esc(v)+'/100':'—'}</span></li>`}).join('');
  const hist=(s.historial||[]).slice(-6).reverse();
  open(`${esc(c.cliente)}${c.ce?' <span class="tag ce">C.E</span>':''}`,`<div class="meta" style="margin:-6px 0 12px">${esc(c.vehiculo)} ${esc(c.anio||'')} · ${esc(c.placa||'sin placa')} · Cartera ${esc(c.origen)}</div>
   <div class="scg"><div>${gauge(sc,190)}</div><div><span class="l meta">Resultado</span><div style="margin:4px 0 8px">${b?`<span class="tag ${b[4]}" style="font-size:14px">${b[0]}</span>`:'<span class="tag t-n" style="font-size:14px">Sin score</span>'}</div>
    <div class="meta">${sc==null?'Todavía no se ha evaluado a este cliente.':'Evaluado el '+esc(dmy(s.fecha))+(s.fuente?' por '+esc(s.fuente):'')+'.'}</div>${s.notas?`<div class="note" style="margin-top:10px">${esc(s.notas)}</div>`:''}</div></div>
   <h3 class="sec">Componentes del score</h3><div class="scbars"><ul class="bars">${comp}</ul></div>
   <h3 class="sec">Comportamiento de pago</h3>
   <div class="kv"><div><span>Semáforo</span><b><span class="tag ${sem[1]}">${sem[0]}</span></b></div><div><span>Atraso actual</span><b>${k.venc>0.005?(k.desde?(-daysTo(k.desde))+' días':'con atraso'):'Al día'}</b></div><div><span>Vencido hoy</span><b>${esc(usd(k.venc))}</b></div><div><span>Cuota mensual</span><b>${esc(usd(c.cuota))}</b></div>
   <div><span>Pagos validados</span><b>${cm.val}</b></div><div><span>Pagos rechazados</span><b>${cm.rech}</b></div><div><span>Promesas cumplidas</span><b>${cm.prom?cm.promOk+' de '+cm.prom:'—'}</b></div><div><span>Gestiones de cobro</span><b>${cm.gest}</b></div></div>
   ${hist.length>1?`<h3 class="sec">Historial de scores</h3><ul class="tl">${hist.map(h=>`<li><span class="ic ${(banda(h.score)||[])[4]||'t-n'}" aria-hidden="true">${h.score>=700?'A':h.score>=550?'C':'R'}</span><div><b>${esc(h.score)}</b> · ${esc(dmy(h.fecha))} · ${esc(h.fuente||'')}</div></li>`).join('')}</ul>`:''}`,
   canScore()?`<button class="btn" data-scf="${esc(id)}">${sc==null?'Cargar score':'Actualizar score'}</button>`:'');
}
function formScore(id){
  const c=cn(id),s=S.scores[id]||{};
  const body=`<p class="meta" style="margin:-6px 0 14px">${esc(c.cliente)} · Puedes escribir el score total, o los tres componentes y la app calcula el total con los pesos previstos.</p><form class="form" id="fs" novalidate>
   <div class="two">${PESOS.map(([key,l,w])=>`<div class="f"><label for="s_${key}">${l} (${Math.round(w*100)}%)</label><input id="s_${key}" inputmode="numeric" placeholder="0 a 100" value="${esc(s[key]??'')}"></div>`).join('')}
   <div class="f"><label for="s_score">Score total (0 a 1.000)</label><input id="s_score" inputmode="numeric" value="${esc(s.score??'')}" aria-describedby="s_h e_s"><span class="hint" id="s_h"></span><span class="er" id="e_s" hidden></span></div></div>
   <div class="two"><div class="f"><label for="s_f">Fuente</label><select id="s_f">${['Modelo Llévatelo','Rendi Group','Acredita','Evaluación manual'].map(o=>`<option ${s.fuente===o?'selected':''}>${o}</option>`).join('')}</select></div>
   <div class="f"><label for="s_d">Fecha de evaluación</label><input id="s_d" type="date" value="${esc(s.fecha||today())}" max="${today()}"></div></div>
   <div class="f"><label for="s_n">Notas <span class="hint">(opcional)</span></label><textarea id="s_n" placeholder="Ej.: buró limpio, ingresos verificados con recibos de pago">${esc(s.notas||'')}</textarea></div></form>`;
  open(s.score!=null?'Actualizar score':'Cargar score',body,`<button class="btn o" type="button" data-close>Cancelar</button><button class="btn" type="submit" form="fs" id="s_s">Guardar score</button>`);
  const calcT=()=>{const v=PESOS.map(([k])=>parseNum($('s_'+k).value));if(v.every(x=>x>=0&&x<=100)){const t=Math.round(PESOS.reduce((a,[,,w],i)=>a+v[i]*w,0)*10);$('s_score').value=t;$('s_h').textContent='Calculado con los componentes: '+t+' ('+banda(t)[0].toLowerCase()+').'}};
  PESOS.forEach(([k])=>$('s_'+k).addEventListener('input',calcT));
  $('fs').onsubmit=async e=>{e.preventDefault();const sc=Math.round(parseNum($('s_score').value));const er=$('e_s');
    if(!(sc>=0&&sc<=1000)){er.hidden=false;er.textContent='Escribe un score entre 0 y 1.000.';$('s_score').setAttribute('aria-invalid','true');$('s_score').focus();return}
    const o={score:sc,fuente:$('s_f').value,fecha:$('s_d').value||today(),notas:$('s_n').value.trim(),por:S.uid,en:nowIso()};PESOS.forEach(([k])=>{const v=parseNum($('s_'+k).value);o[k]=v>=0&&v<=100?v:null});
    o.historial=[...(s.historial||[]),{score:sc,fecha:o.fecha,fuente:o.fuente}].slice(-24);
    $('s_s').disabled=true;try{await db.doc('scores/'+id).set(o);close();toast('Score de '+c.cliente+' guardado: '+sc+' ('+banda(sc)[0].toLowerCase()+').')}catch(er2){$('s_s').disabled=false;toast('No se pudo guardar el score.')}};
}

/* ===== Ingresos de la semana ===== */
function semana(off){
  const t=new Date(today()+'T12:00');const dow=(t.getDay()+6)%7;const ws=new Date(t);ws.setDate(t.getDate()-dow+7*off);
  const days=[];for(let i=0;i<7;i++){const d=new Date(ws);d.setDate(ws.getDate()+i);days.push(iso(d))}
  const a=days[0],b=days[6],items=[];
  S.cred.forEach(c=>{const k=calc(c);k.dues.forEach((d,j)=>{if(d<a||d>b)return;const total=k.cum(j)-k.cum(j-1);const owe=Math.max(0,k.cum(j)-Math.max(k.pagado,k.cum(j-1)));items.push({c,d,total:Math.max(0,total),owe,k})})});
  const cobr=S.pagos.filter(p=>estadoPago(p)==='validado'&&p.fecha>=a&&p.fecha<=b);
  const porVal=S.pagos.filter(p=>estadoPago(p)==='pendiente'&&p.fecha>=a&&p.fecha<=b);
  const prom=S.gest.filter(g=>g.promesaFecha&&g.promesaFecha>=a&&g.promesaFecha<=b);
  const venc=S.cred.reduce((s,c)=>s+calc(c).venc,0);
  const esperado=items.reduce((s,x)=>s+x.total,0),pend=items.reduce((s,x)=>s+x.owe,0);
  const entro=cobr.reduce((s,p)=>s+(+p.monto||0),0),cob=Math.max(0,esperado-pend),pv=porVal.reduce((s,p)=>s+(+p.monto||0),0);
  return {entro,a,b,days,items:items.sort((x,y)=>x.d.localeCompare(y.d)||y.owe-x.owe),esperado,pend,cob,pv,prom,venc,cobr};
}
const DCORTO=['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'];
function bloqueSemana(){
  const W=semana(S.wk||0),t=today(),max=Math.max(1,...W.days.map(d=>W.items.filter(x=>x.d===d).reduce((s,x)=>s+x.total,0)));
  const rango=(+W.a.slice(8,10))+' '+(W.a.slice(5,7)!==W.b.slice(5,7)?MES[+W.a.slice(5,7)-1]+' ':'')+'al '+(+W.b.slice(8,10))+' de '+MES[+W.b.slice(5,7)-1];
  const titulo=S.wk===0||!S.wk?'esta semana':S.wk===1?'la próxima semana':S.wk===-1?'la semana pasada':'la semana del '+dmy(W.a);
  const prog=W.esperado>0?Math.min(100,W.cob/W.esperado*100):0;
  const promM=W.prom.reduce((s,g)=>s+(+g.promesaMonto||0),0);
  return `<section class="card wk" aria-labelledby="wk-t">
   <div class="wkh"><div><h3 id="wk-t">Ingresos esperados ${esc(titulo)}</h3><p class="meta">${esc(rango)} · cuotas que vencen en estos 7 días</p></div>
    <div class="dnav" style="margin:0"><button class="ibtn" data-wk="-1" aria-label="Semana anterior"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="m15 6-6 6 6 6"/></svg></button>${S.wk?'<button class="btn o sm" data-wk="0">Esta semana</button>':''}<button class="ibtn" data-wk="1" aria-label="Semana siguiente"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></button></div></div>
   <div class="wkn"><div class="wkbig"><span class="l">Debemos recibir</span><b class="num">${esc(usd(W.esperado))}</b><small>${W.items.length} ${W.items.length===1?'cuota':'cuotas'} · ${new Set(W.items.map(x=>x.c.id)).size} clientes</small></div>
    <div><span class="l">Ya cobrado de estas cuotas</span><b class="num" style="color:var(--blue)">${esc(usd(W.cob))}</b><small>en total entraron ${esc(usd(W.entro))} esta semana</small></div>
    <div><span class="l">Falta por cobrar</span><b class="num">${esc(usd(W.pend))}</b><small>${W.pv>0?esc(usd(W.pv))+' esperando validación':'de las cuotas de la semana'}</small></div>
    <div><span class="l">Además, vencido por recuperar</span><b class="num" style="color:var(--red)">${esc(usd(W.venc))}</b><small>${W.prom.length?W.prom.length+' promesas esta semana · '+esc(usd(promM)):'sin promesas para esta semana'}</small></div></div>
   <div class="prog" role="progressbar" aria-label="Avance de la semana" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${prog.toFixed(0)}"><i style="width:${prog.toFixed(1)}%"></i></div><p class="meta" style="margin:6px 0 16px">${prog.toFixed(0)}% de lo esperado ya está cobrado.</p>
   <ul class="wkd">${W.days.map((d,i)=>{const l=W.items.filter(x=>x.d===d),v=l.reduce((s,x)=>s+x.total,0),o=l.reduce((s,x)=>s+x.owe,0);return `<li class="${d===t?'hoy':''}${d<t?' pas':''}"><span class="dn">${DCORTO[i]} ${+d.slice(8,10)}</span><span class="db"><i class="dpaid" style="height:${((v-o)/max*100).toFixed(1)}%"></i><i class="dpend" style="height:${(o/max*100).toFixed(1)}%"></i></span><span class="dv num">${v?esc(usd(v).replace(/,\d\d$/,'')):'—'}</span><span class="dc">${l.length?l.length+(l.length===1?' cuota':' cuotas'):''}</span></li>`}).join('')}</ul>
   <div class="leg"><span><i style="background:var(--green)"></i>Cobrado</span><span><i style="background:var(--blue)"></i>Por cobrar</span></div>
   ${W.items.length?`<div class="tbl" style="box-shadow:none;border:1px solid var(--line);margin-top:14px"><table><thead><tr><th scope="col">Día</th><th scope="col">Cliente</th><th scope="col" class="r">Cuota</th><th scope="col" class="r">Falta</th><th scope="col">Estado</th></tr></thead><tbody>
    ${W.items.map(x=>`<tr><td class="num">${esc(DCORTO[(new Date(x.d+'T12:00').getDay()+6)%7])} ${esc(dm(x.d))}</td><td><button class="lnk" data-c="${esc(x.c.id)}">${esc(x.c.cliente)}</button>${x.c.ce?' <span class="tag ce">C.E</span>':''}<br><span class="meta">${esc(x.c.placa)}</span></td><td class="r num">${esc(usd(x.total))}</td>${(()=>{const tg=x.owe<=0.005?'<span class="tag t-ok">Cobrada</span>':x.d<t?'<span class="tag t-v">Vencida</span>':x.d===t?'<span class="tag t-p">Vence hoy</span>':'<span class="tag t-n">Por vencer</span>';return `<td class="r num"><b>${esc(usd(x.owe))}</b><span class="mt"><br>${tg}</span></td><td class="dk5">${tg}</td>`})()}</tr>`).join('')}</tbody></table></div>`:'<p class="meta">No vencen cuotas esta semana.</p>'}
  </section>`;
}

/* ===== Módulo de Finanzas ===== */
function finData(){
  const t=today(),fm=t.slice(0,7);
  const R=S.cred.map(c=>{const k=calc(c);const vivo=Math.max(0,(+c.saldo||0)-k.pagado);const dias=k.venc>0.005&&k.desde?Math.max(1,-daysTo(k.desde)):k.venc>0.005?1:0;return {c,k,vivo,dias}});
  const cartera=R.reduce((s,r)=>s+r.vivo,0),venc=R.reduce((s,r)=>s+r.k.venc,0);
  const par=d=>R.filter(r=>r.dias>d).reduce((s,r)=>s+r.vivo,0);
  const B=[['1 a 30 días',1,30],['31 a 60 días',31,60],['61 a 90 días',61,90],['Más de 90 días',91,1e9]].map(([l,a,b])=>{const x=R.filter(r=>r.dias>=a&&r.dias<=b);return {l,n:x.length,m:x.reduce((s,r)=>s+r.k.venc,0)}});
  const exig=R.reduce((s,r)=>s+r.k.exMes,0);
  const valMes=S.pagos.filter(p=>estadoPago(p)==='validado'&&(p.fecha||'').slice(0,7)===fm);
  const cob=valMes.reduce((s,p)=>s+(+p.monto||0),0);
  const met={},metN={};valMes.forEach(p=>{const k=p.cuenta||SINCTA;met[k]=(met[k]||0)+(+p.monto||0);metN[k]=(metN[k]||0)+1});
  const flujo=[];for(let i=0;i<6;i++){const d=new Date(+fm.slice(0,4),+fm.slice(5,7)-1+i,1),key=iso(d).slice(0,7);let v=0,l=0;
    R.forEach(({c,k})=>{k.dues.forEach((dd,j)=>{if(dd.slice(0,7)!==key)return;const owe=Math.max(0,k.cum(j)-Math.max(k.pagado,k.cum(j-1)));if(c.origen==='Vegas')v+=owe;else l+=owe});if(i===0&&k.venc>0.005){if(c.origen==='Vegas')v+=0;}});
    flujo.push({key,label:MES[d.getMonth()].slice(0,3)+' '+String(d.getFullYear()).slice(2),v,l})}
  const top=[...R].sort((a,b)=>b.vivo-a.vivo).slice(0,5);
  const by=f=>R.filter(f).reduce((s,r)=>s+r.vivo,0);
  const est={venc:R.filter(r=>r.k.grp==='venc').length,semana:R.filter(r=>r.k.grp==='semana').length,ok:R.filter(r=>r.k.grp==='luego'||r.k.grp==='pagado').length,sin:R.filter(r=>r.k.grp==='sin').length};
  const pend=S.pagos.filter(p=>estadoPago(p)==='pendiente');
  const edadPend=pend.length?pend.reduce((s,p)=>s+(Date.now()-new Date(p.en||Date.now()))/36e5,0)/pend.length:0;
  const vals=Object.values(S.val).filter(v=>v.estado==='validado');
  const tVal=vals.map(v=>{const p=S.pagos.find(x=>x.id===v.id);return p&&p.en&&v.en?(new Date(v.en)-new Date(p.en))/36e5:null}).filter(x=>x!==null&&x>=0);
  const decid=Object.values(S.val).length,rech=Object.values(S.val).filter(v=>v.estado==='rechazado').length;
  const proms=S.gest.filter(g=>g.promesaFecha);const vig=proms.filter(g=>g.promesaFecha>=t);
  const venci=proms.filter(g=>g.promesaFecha<t);const cumpl=venci.filter(g=>S.pagos.some(p=>p.creditoId===g.creditoId&&estadoPago(p)==='validado'&&(p.fecha||'')>=g.fecha&&(p.fecha||'')<=g.promesaFecha));
  const recMes=vals.filter(v=>v.recibo&&(v.recibo.fecha||'').slice(0,7)===fm);const ultimo=Math.max(RECIBO_BASE,...vals.map(v=>v.recibo?+v.recibo.numero:0));
  const diasMes=[];const n=+t.slice(8,10);for(let d=1;d<=n;d++){const key=fm+'-'+pad(d);diasMes.push({d,m:valMes.filter(p=>p.fecha===key).reduce((s,p)=>s+(+p.monto||0),0)})}
  return {R,cartera,venc,par30:par(30),par90:par(90),B,exig,cob,met,metN,flujo,top,veg:by(r=>r.c.origen==='Vegas'),lle:by(r=>r.c.origen==='Llévatelo'),ce:by(r=>r.c.ce),est,pend,edadPend,tVal:tVal.length?tVal.reduce((a,b)=>a+b,0)/tVal.length:null,decid,rech,vig,venci,cumpl,recMes,ultimo,diasMes,valMes};
}
const pct=(a,b)=>b>0?(a/b*100):0;
const pctT=(a,b)=>b>0?(a/b*100).toLocaleString('es-VE',{maximumFractionDigits:1})+'%':'—';
const hrs=h=>h===null?'—':h<1?Math.round(h*60)+' min':h<48?h.toLocaleString('es-VE',{maximumFractionDigits:1})+' h':(h/24).toLocaleString('es-VE',{maximumFractionDigits:1})+' días';
function bars(rows,max,cls){return `<ul class="bars">${rows.map(([l,v,sub,c2])=>`<li><span class="bl">${esc(l)}</span><span class="bt"><i class="${c2||cls||''}" style="width:${max>0?Math.max(v>0?2:0,v/max*100).toFixed(1):0}%"></i></span><span class="bv num">${esc(usd(v))}${sub?`<small>${esc(sub)}</small>`:''}</span></li>`).join('')}</ul>`}
function canFin(){return S.super||(S.mods||[]).includes('finanzas')}
function finanzas(){const nav=canFin()?finNav():'';if(nav&&S.fv&&S.fv!=='ind')return nav+finEstados(S.fv);return nav+finIndicadores()}
function finIndicadores(){
  const F=finData(),mn=MES[+today().slice(5,7)-1];
  const mor=pct(F.venc,F.cartera),efe=pct(F.cob,F.exig),conc=pct(F.top[0]?F.top[0].vivo:0,F.cartera);
  const tone=(v,good,bad,inv)=>{const x=inv?-v:v,g=inv?-good:good,b=inv?-bad:bad;return x>=g?'ok':x<=b?'bad':'mid'};
  const maxF=Math.max(...F.flujo.map(f=>f.v+f.l),1),maxB=Math.max(...F.B.map(b=>b.m),1),maxD=Math.max(...F.diasMes.map(d=>d.m),1);
  const insights=[];
  if(conc>20)insights.push(`El cliente más grande (${F.top[0].c.cliente}) concentra el ${pctT(F.top[0].vivo,F.cartera)} de la cartera. Un atraso suyo mueve todos los indicadores.`);
  if(F.B[3].m>0)insights.push(`Hay ${usd(F.B[3].m)} con más de 90 días de atraso (${F.B[3].n} ${F.B[3].n===1?'cliente':'clientes'}). Es la deuda con menor probabilidad de recuperación.`);
  if(F.pend.length)insights.push(`${F.pend.length} ${F.pend.length===1?'pago espera':'pagos esperan'} validación desde hace ${hrs(F.edadPend)} en promedio (${usd(F.pend.reduce((s,p)=>s+(+p.monto||0),0))}).`);
  if(pct(F.ce,F.cartera)>10)insights.push(`El ${pctT(F.ce,F.cartera)} de la cartera está en cobro especial.`);
  return `<div class="fhead"><div><h2 style="font-size:28px">Finanzas</h2><p class="meta" style="margin:4px 0 0">Indicadores de la cartera al ${esc(dmy(today()))}. Calculados con los pagos registrados contablemente.</p></div><button class="btn o" id="finxl"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 4v11m0 0-4-4m4 4 4-4M5 20h14"/></svg>Informe en Excel</button></div>
  <div class="fk">
   <div class="fkc"><span class="l">Cartera viva</span><b class="num">${esc(usd(F.cartera))}</b><small>${F.R.length} créditos · saldo al corte menos lo cobrado</small></div>
   <div class="fkc ${tone(mor,5,15,true)}"><span class="l">Índice de morosidad</span><b class="num">${pctT(F.venc,F.cartera)}</b><small>${esc(usd(F.venc))} vencido sobre la cartera</small></div>
   <div class="fkc ${tone(pct(F.par30,F.cartera),5,15,true)}"><span class="l">Cartera en riesgo +30 días (PAR 30)</span><b class="num">${pctT(F.par30,F.cartera)}</b><small>${esc(usd(F.par30))} en créditos con más de 30 días de atraso</small></div>
   <div class="fkc ${tone(efe,90,60)}"><span class="l">Efectividad de cobranza de ${mn}</span><b class="num">${pctT(F.cob,F.exig)}</b><small>${esc(usd(F.cob))} cobrado de ${esc(usd(F.exig))} exigible</small></div>
  </div>
  ${bloqueSemana()}
  ${insights.length?`<div class="card ins"><h3>Lo que hay que mirar</h3><ul>${insights.map(i=>`<li>${esc(i)}</li>`).join('')}</ul></div>`:''}
  <div class="fg">
   <section class="card"><h3>Flujo de cobro esperado, próximos 6 meses</h3><p class="meta">Cuotas que vencen cada mes, descontando lo ya cobrado. No incluye lo vencido.</p>
    <ul class="cols">${F.flujo.map(f=>`<li><span class="cv num">${esc(usd(f.v+f.l).replace(/,\d\d$/,''))}</span><span class="cb"><i class="cl" style="height:${(f.l/maxF*100).toFixed(1)}%"></i><i class="cvg" style="height:${(f.v/maxF*100).toFixed(1)}%"></i></span><span class="cm">${esc(f.label)}</span></li>`).join('')}</ul>
    <div class="leg"><span><i class="cl"></i>Llévatelo</span><span><i class="cvg"></i>Cartera Vegas</span></div></section>
   <section class="card"><h3>Antigüedad de la deuda vencida</h3><p class="meta">Monto vencido según los días de atraso.</p>${bars(F.B.map((b,i)=>[b.l,b.m,b.n+(b.n===1?' cliente':' clientes'),['a1','a2','a3','a4'][i]]),maxB)}
    <div class="mini m4"><div><b class="num">${pctT(F.par90,F.cartera)}</b><span>PAR 90</span></div><div><b>${F.est.venc}</b><span>clientes vencidos</span></div><div><b>${F.est.ok}</b><span>al día</span></div><div><b>${F.est.sin}</b><span>sin plan</span></div></div></section>
   <section class="card"><h3>Concentración de la cartera</h3><p class="meta">Los 5 clientes con mayor saldo: ${pctT(F.top.reduce((s,r)=>s+r.vivo,0),F.cartera)} del total.</p>
    ${bars(F.top.map(r=>[r.c.cliente,r.vivo,pctT(r.vivo,F.cartera),r.k.venc>0.005?'a4':'']),F.top[0]?F.top[0].vivo:1,'cn')}</section>
   <section class="card"><h3>Composición</h3><p class="meta">De dónde viene la cartera viva.</p>
    <div class="stk" role="img" aria-label="Llévatelo ${pctT(F.lle,F.cartera)}, Vegas ${pctT(F.veg,F.cartera)}"><i class="cl" style="width:${pct(F.lle,F.cartera).toFixed(1)}%"></i><i class="cvg" style="width:${pct(F.veg,F.cartera).toFixed(1)}%"></i></div>
    <div class="leg"><span><i class="cl"></i>Llévatelo ${esc(usd(F.lle))} · ${pctT(F.lle,F.cartera)}</span><span><i class="cvg"></i>Cartera Vegas ${esc(usd(F.veg))} · ${pctT(F.veg,F.cartera)}</span></div>
    <div class="mini"><div><b class="num">${esc(usd(F.ce))}</b><span>en cobro especial · ${pctT(F.ce,F.cartera)}</span></div><div><b class="num">${esc(usd(F.R.length?F.cartera/F.R.length:0))}</b><span>saldo promedio por crédito</span></div></div></section>
   <section class="card"><h3>Cobranza de ${mn}</h3><p class="meta">${F.valMes.length} ${F.valMes.length===1?'pago registrado':'pagos registrados'} · ${F.recMes.length} ${F.recMes.length===1?'recibo emitido':'recibos emitidos'} · último N° ${fmtN(F.ultimo)}</p>
    <ul class="days" aria-label="Cobrado por día">${F.diasMes.map(d=>`<li title="${d.d}: ${esc(usd(d.m))}"><i style="height:${d.m>0?Math.max(4,d.m/maxD*100).toFixed(1):0}%"></i><span>${d.d%5===0||d.d===1?d.d:''}</span></li>`).join('')}</ul>
    ${Object.keys(F.met).length?`<h4 style="margin:16px 0 2px">Dónde cayó el dinero</h4><p class="meta" style="margin:0 0 8px">Cuenta en la que entró cada pago, según los registros de caja y bancos.</p>`+bars(Object.entries(F.met).sort((a,b)=>b[1]-a[1]).map(([m,v])=>[m,v,F.metN[m]+(F.metN[m]===1?' pago · ':' pagos · ')+pctT(v,F.cob),m===SINCTA?'a4':'']),Math.max(...Object.values(F.met)),'cn'):'<p class="meta">Todavía no hay pagos registrados este mes.</p>'}</section>
   <section class="card"><h3>Calidad del proceso</h3><p class="meta">Qué tan rápido se registra contablemente lo que reporta cobranza.</p>
    <div class="mini m3"><div><b>${F.pend.length}</b><span>pagos reportados sin registro contable</span></div><div><b>${hrs(F.pend.length?F.edadPend:null)}</b><span>espera promedio</span></div>
    <div><b>${pctT(F.rech,F.decid)}</b><span>pagos rechazados</span></div><div><b>${F.vig.length}</b><span>promesas vigentes · ${esc(usd(F.vig.reduce((s,g)=>s+(+g.promesaMonto||0),0)))}</span></div><div><b>${pctT(F.cumpl.length,F.venci.length)}</b><span>promesas cumplidas</span></div></div></section>
  </div>`;
}
async function finExcel(){
  if(!window.XLSX||!downloads){toast('La descarga no está disponible en esta vista.');return}
  const F=finData(),wb=XLSX.utils.book_new(),add=(n,rows)=>{const ws=XLSX.utils.aoa_to_sheet(rows);ws['!cols']=rows[0].map((h,i)=>({wch:Math.min(46,Math.max(12,...rows.map(r=>String(r[i]??'').length+2)))}));XLSX.utils.book_append_sheet(wb,ws,n)};
  add('Indicadores',[['Indicador','Valor','Detalle'],['Cartera viva',F.cartera,F.R.length+' créditos'],['Monto vencido',F.venc,''],['Índice de morosidad',pct(F.venc,F.cartera)/100,'vencido / cartera'],['PAR 30',pct(F.par30,F.cartera)/100,F.par30],['PAR 90',pct(F.par90,F.cartera)/100,F.par90],['Exigible del mes',F.exig,''],['Cobrado validado del mes',F.cob,F.valMes.length+' pagos'],['Efectividad de cobranza',pct(F.cob,F.exig)/100,''],['Cartera Llévatelo',F.lle,''],['Cartera Vegas',F.veg,''],['Cartera en cobro especial',F.ce,''],['Pagos pendientes de registro contable',F.pend.length,F.pend.reduce((s,p)=>s+(+p.monto||0),0)],['Tasa de rechazo',pct(F.rech,F.decid)/100,''],['Promesas vigentes',F.vig.length,''],['Cumplimiento de promesas',pct(F.cumpl.length,F.venci.length)/100,F.cumpl.length+' de '+F.venci.length],['Último recibo emitido',fmtN(F.ultimo),'']]);
  {const W=semana(S.wk||0);add('Semana',[['Ingresos esperados del '+dmy(W.a)+' al '+dmy(W.b)],['Debemos recibir',W.esperado],['Cobrado y validado',W.cob],['Falta por cobrar',W.pend],['Vencido por recuperar',W.venc],[],['Fecha','Cliente','Placa','Cartera','Cuota','Falta'],...W.items.map(x=>[dmy(x.d),x.c.cliente,x.c.placa,x.c.origen,x.total,x.owe])])}
  add('Cobranza por cuenta',[['Cuenta donde cayó','Pagos','Monto US$','% del mes'],...Object.entries(F.met).sort((a,b)=>b[1]-a[1]).map(([m,v])=>[m,F.metN[m],v,pct(v,F.cob)/100]),[],['Fecha del pago','Cliente','Placa','Cuenta donde cayó','Forma de pago','Monto US$','Detalle en caja y bancos'],...F.valMes.slice().sort((a,b)=>(a.fecha||'').localeCompare(b.fecha||'')).map(p=>{const c=cn(p.creditoId);return [dmy(p.fecha),c.cliente,c.placa,p.cuenta||SINCTA,formaDe(p),+p.monto||0,p.caja?p.caja.fecha+' · '+p.caja.detalle:'']})]);
  add('Antigüedad',[['Tramo','Clientes','Monto vencido'],...F.B.map(b=>[b.l,b.n,b.m])]);
  add('Flujo esperado',[['Mes','Llévatelo','Cartera Vegas','Total'],...F.flujo.map(f=>[f.label,f.l,f.v,f.l+f.v])]);
  add('Por crédito',[['Cliente','Placa','Cartera','C.E','Saldo al corte','Cobrado validado','Cartera viva','Vencido','Días de atraso','Próximo cobro','Monto próximo','Estado'],...F.R.map(r=>[r.c.cliente,r.c.placa,r.c.origen,r.c.ce?'Sí':'No',+r.c.saldo||0,r.k.pagado,r.vivo,r.k.venc,r.dias,r.k.prox?dmy(r.k.prox):'',r.k.mprox,r.k.est])]);
  const buf=XLSX.write(wb,{type:'array',bookType:'xlsx'});
  try{await downloads.save({filename:'Finanzas_Llevatelo_'+today()+'.xlsx',data:new Blob([buf])});toast('Informe de finanzas descargado.')}catch(er){if(er.code!=='declined')toast('No se pudo descargar el informe.')}
}

function aoa(){
  const d=S.rep,r=repData(d);const row=p=>{const c=cn(p.creditoId),v=S.val[p.id]||{};return [v.recibo?fmtN(v.recibo.numero):'',c.cliente,c.placa,c.origen,p.fecha,+p.monto||0,dondeTxt(p),limpiar(p.referencia),limpiar(p.nota),nameOf(p.por),p.historico?'Registrado contablemente':estLbl(estadoPago(p)),v.por?nameOf(v.por):'',v.en?dmy(localDay(v.en))+' '+localTime(v.en):'',v.motivo||'']};
  const H=['Recibo N°','Cliente','Placa','Cartera','Fecha del pago','Monto US$','Cuenta / forma','Referencia','Nota','Registró','Estado','Validó','Validado el','Motivo'];
  const cart=S.cred.map(c=>{const k=calc(c);return [c.cliente+(c.ce?' (C.E)':''),c.vehiculo,c.anio||'',c.placa,c.origen,c.dia||'',+c.cuota||0,+c.saldo||0,k.pagado,k.venc,k.prox?dmy(k.prox):'',k.mprox,k.est]});
  return {'Pendientes de registro':[H,...r.pend.map(row)],'Registrados ese día':[H,...r.val.map(row)],
   'Gestiones':[['Cliente','Placa','Contacto','Resultado','Fecha prometida','Monto prometido','Nota','Registró'],...r.ges.map(g=>{const c=cn(g.creditoId);return [c.cliente,c.placa,g.tipo,g.resultado,g.promesaFecha?dmy(g.promesaFecha):'',g.promesaMonto||'',g.nota||'',nameOf(g.por)]})],
   'Cartera':[['Cliente','Vehículo','Año','Placa','Cartera','Día de cobro','Cuota','Saldo al corte','Cobrado desde el corte','Vencido hoy','Próximo cobro','Monto próximo cobro','Estado'],...cart]};
}
async function descargar(btn){
  if(!window.XLSX){toast('No cargó el generador de Excel. Recarga la página.');return}
  if(!downloads){toast('No se pudo preparar la descarga.');return}
  const wb=XLSX.utils.book_new(),A=aoa();
  for(const [n,rows] of Object.entries(A)){const ws=XLSX.utils.aoa_to_sheet(rows);ws['!cols']=rows[0].map((h,i)=>({wch:Math.min(40,Math.max(10,...rows.map(r=>String(r[i]??'').length+2)))}));XLSX.utils.book_append_sheet(wb,ws,n)}
  const buf=XLSX.write(wb,{type:'array',bookType:'xlsx'});
  try{await downloads.save({filename:'Reporte_Cobranzas_'+S.rep+'.xlsx',data:new Blob([buf])});toast('Excel descargado.')}
  catch(er){if(er.code!=='declined')toast('No se pudo descargar el Excel. Inténtalo de nuevo.')}
}
function mensaje(){const r=repData(S.rep),s=a=>a.reduce((x,p)=>x+(+p.monto||0),0);
  return `Buenas, te paso el reporte de cobranzas del ${dmy(S.rep)}.\n\nPagos reportados para registrar: ${r.pend.length} por ${usd(s(r.pend))}\n`+r.pend.map(p=>{const c=cn(p.creditoId);return `- ${c.cliente} (${c.placa}): ${usd(p.monto)} por ${p.metodo}${p.referencia?', ref. '+p.referencia:''}, pagó el ${dmy(p.fecha)}`}).join('\n')+`\n\nGestiones: ${r.ges.length}\n\nTe mando el Excel para su registro contable.`}
async function copiar(){const t=mensaje();try{await navigator.clipboard.writeText(t);toast('Mensaje copiado. Pégalo en WhatsApp.')}catch{open('Mensaje para Contabilidad',`<div class="f"><label for="msg">Copia este texto</label><textarea id="msg" style="min-height:280px">${esc(t)}</textarea></div>`,`<button class="btn" data-close>Listo</button>`);setTimeout(()=>{$('msg').select()},60)}}

document.addEventListener('click',async e=>{
  const t=e.target.closest('button,a,[data-ivgeo]');if(!t)return;
  if(t.hasAttribute('data-close')){close();return}
  if(t.hasAttribute('data-admin-equipo')&&S.super){
    if(S.tab==='equipo'){S.tab=S.tabAntesEquipo||INICIO[S.role]}else{S.tabAntesEquipo=S.tab;S.tab='equipo'}
    render();window.scrollTo({top:0});return
  }
  if(t.dataset.t){if((VIS[S.role]||[]).includes(t.dataset.t)){S.tab=t.dataset.t;render();window.scrollTo({top:0})}return}
  if(t.dataset.xt){detalle(S.xid,t.dataset.xt);return}
  if(t.dataset.xback){detalle(t.dataset.xback);return}
  if(t.dataset.trs!==undefined){S.trSel=t.dataset.trs===S.trSel?'':t.dataset.trs;S.spSel=null;render();if(S.trSel){const el=document.getElementById('trd-h');el&&el.scrollIntoView({behavior:'smooth',block:'start'})}return}
  if(t.dataset.sp!==undefined){S.spSel=+t.dataset.sp===S.spSel?null:+t.dataset.sp;render();return}
  if(t.dataset.lm){S.lm=t.dataset.lm;render();return}
  if(t.dataset.bm){S.bm=t.dataset.bm;render();return}
  if(t.dataset.bn){S.bn=t.dataset.bn;render();return}
  if(t.dataset.vtr){S.tab='cartera';S.f='todos';S.q='';S.trs=new Set([t.dataset.vtr]);render();window.scrollTo({top:0});return}
  if(t.dataset.vf){S.tab='cartera';S.f=t.dataset.vf;render();window.scrollTo({top:0});return}
  if(t.dataset.trclr){S.trs=new Set();render();return}
  if(t.dataset.qc){(S.qc||(S.qc={}))[t.dataset.qc]=t.dataset.v==='1';render();const b=document.querySelector(`[data-qs="${t.dataset.qc}"]`);b&&b.focus();return}
  if(t.dataset.qs){t.disabled=true;await gestRapida(t.dataset.qs);return}
  if(t.dataset.freq){formFreq();return}
  if(t.dataset.ge){formGestion(null,t.dataset.ge);return}
  if(t.dataset.gdel){borrarGestion(t.dataset.gdel);return}
  if(t.dataset.grest){try{await db.doc('gestiones/'+t.dataset.grest).update({borrado:false,restauradoPor:S.uid,restauradoEn:nowIso()});toast('Gestión restaurada.')}catch(er){toast('No se pudo restaurar.')}return}
  if(t.dataset.gpdf){t.disabled=true;await gestPdf(t.dataset.gpdf);t.disabled=false;return}
  if(t.dataset.dsel){formDiario();return}
  if(t.dataset.dsend){enviarDiario();return}
  if(t.dataset.ct){S.ct=t.dataset.ct;render();return}
  if(t.dataset.anf){S.anf=t.dataset.anf;render();return}
  if(t.dataset.didf){S.didf=t.dataset.didf==='_'||S.didf===t.dataset.didf?'':t.dataset.didf;render();return}
  if(t.dataset.cuf){S.cuf=t.dataset.cuf;render();return}
  if(t.dataset.docok){formDocs(t.dataset.docok);return}
  if(t.dataset.ia){verIA(t.dataset.ia);return}
  if(t.dataset.fxl){excelFicha(t.dataset.fxl);return}
  if(t.dataset.mora){formMora();return}
  if(t.dataset.rt){S.rt=t.dataset.rt;render();return}
  if(t.dataset.rxl){repExcel(t.dataset.rxl);return}
  if(t.dataset.rmail){repMail(t.dataset.rmail);return}
  if(t.dataset.rdest){formDest(t.dataset.rdest);return}
  if(t.dataset.ver){verVer(t.dataset.ver);return}
  if(t.dataset.docundo){undoDocs(t.dataset.docundo);return}
  if(t.dataset.cump){formCump(t.dataset.cump);return}
  if(t.dataset.anlink){formLink(t.dataset.anlink);return}
  if(t.dataset.anres){formRes(t.dataset.anres);return}
  if(t.dataset.wa){openWa(t.dataset.wa);return}
  if(t.dataset.mail){openMail(t.dataset.mail);return}
  if(t.dataset.go){if(t.dataset.go==='venc'){S.tab='cartera';S.f='venc'}else{S.tab='pagos';S.pf='pendiente'}render();$('main').focus({preventScroll:true});return}
  if(t.dataset.r){if(!S.mods.includes(t.dataset.r))return;S.role=t.dataset.r;try{localStorage.setItem('cob_role',S.role)}catch{}S.tab=INICIO[S.role];render();window.scrollTo({top:0});return}
  if(t.dataset.f){S.f=t.dataset.f;render();return}
  if(t.dataset.pf){S.pf=t.dataset.pf;render();return}
  if(t.dataset.z){openZoom(t.dataset.z);return}
  if(t.id==='zx'){closeZoom();return}
  if(t.dataset.c){detalle(t.dataset.c);return}
  if('np' in t.dataset){formPago(t.dataset.np||null);return}
  if(t.id==='fab'){formPago(null);return}
  if(t.dataset.ng){formGestion(t.dataset.ng);return}
  if(t.dataset.ed){formCredito(t.dataset.ed);return}
  if(t.dataset.edd){formDatos(t.dataset.edd);return}
  if(t.dataset.fill){$('p_m').value=Number(t.dataset.fill).toLocaleString('es-VE',{minimumFractionDigits:2,maximumFractionDigits:2});$('p_m').focus();return}
  if(t.dataset.mot){$('r_m').value=t.dataset.mot;$('r_m').focus();return}
  if(t.dataset.dd!==undefined){const v=+t.dataset.dd;if(v===0)S.rep=today();else{const d=new Date(S.rep+'T12:00');d.setDate(d.getDate()+v);const n=iso(d);if(n<=today())S.rep=n}render();return}
  if(t.id==='qclr'){S.q='';render();$('q').focus();return}
  if(t.id==='nuevo'){formCredito(null);return}
  if(t.id==='dl'){descargar(t);return}
  if(t.id==='cp'){copiar();return}
  if(ivClick(t))return;
  if(t.id==='finxl'){finExcel();return}
  if(t.id==='finest'){finEstExcel();return}
  if(t.dataset.fv){S.fv=t.dataset.fv;render();window.scrollTo(0,0);return}
  if(t.dataset.fcm){S.fcm=t.dataset.fcm;render();return}
  if(t.dataset.xp){const pr=PRESETS.find(p=>p[0]===t.dataset.xp);S.xc=pr?[...pr[2]]:[];try{localStorage.setItem('cyc_xc',JSON.stringify(S.xc))}catch{}xcRefresh();return}
  if(t.id==='xopen'){openXc();return}
  if(t.id==='xdl'){descargarCartera();return}
  if(t.dataset.sc){fichaCredito(t.dataset.sc);return}
  if(t.dataset.scf){formScore(t.dataset.scf);return}
  if(t.dataset.wk!==undefined){const v=+t.dataset.wk;S.wk=v===0?0:(S.wk||0)+v;render();return}
  if(t.id==='env'){const d=S.rep;t.disabled=true;try{if(S.reps[d])await db.doc('reportes/'+d).delete();else{await db.doc('reportes/'+d).set({por:S.uid,en:nowIso()});toast('Reporte marcado como enviado.')}}catch(er){t.disabled=false;toast('No se pudo guardar. Inténtalo de nuevo.')}return}
  if(t.dataset.ok||t.dataset.emit){formValidar(t.dataset.ok||t.dataset.emit);return}
  if(t.dataset.rec){t.disabled=true;await bajarRecibo(t.dataset.rec);t.disabled=false;return}
  if(t.dataset.no){formRechazo(t.dataset.no);return}
  if(t.dataset.undo){try{await db.doc('validaciones/'+t.dataset.undo).delete();toast('El pago volvió a "por validar".')}catch(er){toast('No se pudo deshacer.')}return}
  if(t.dataset.del){const id=t.dataset.del,p=S.pagos.find(x=>x.id===id);if(!p)return;const {id:_,...data}=p;try{await db.doc('pagos/'+id).delete();toast('Pago eliminado.','Deshacer',()=>db.doc('pagos/'+id).set(data))}catch(er){toast('No se pudo eliminar el pago.')}return}
});
document.addEventListener('input',e=>{if(e.target.id==='q'){S.q=e.target.value;render()}else if(e.target.id==='dq'){S.dq=e.target.value;render()}});
document.addEventListener('toggle',e=>{if(e.target.classList&&e.target.classList.contains('trd'))S.trOpen=e.target.open},true);
document.addEventListener('change',e=>{if(ivChange(e.target))return;if(e.target.dataset&&e.target.dataset.trk){const k=e.target.dataset.trk;S.trs=S.trs||new Set();if(e.target.checked)S.trs.add(k);else S.trs.delete(k);S.trOpen=true;render();const n=document.querySelector(`[data-trk="${k}"]`);n&&n.focus();return}if(e.target.dataset&&e.target.dataset.xk){const k=e.target.dataset.xk,sel=selCols();S.xc=e.target.checked?[...new Set([...sel,k])]:sel.filter(x=>x!==k);try{localStorage.setItem('cyc_xc',JSON.stringify(S.xc))}catch{}xcRefresh(e.target.dataset.xk);return}if(e.target.id==='xf'){S.xf=e.target.value;xcRefresh();return}if(e.target.id==='r_d'||e.target.id==='r_h'){const v=e.target.value&&e.target.value<=today()?e.target.value:today();if(e.target.id==='r_d')S.rDesde=v;else S.rHasta=v;render();return}if(e.target.id==='repd'){const v=e.target.value;S.rep=v&&v<=today()?v:today();render()}});

/* ===== Cobranzas v2 (propuesta de Rafael, dic 2026): dashboard general, vista de cobranzas y expediente del cliente ===== */
const TR2=[['aldia','Al día',0,0],['t1','1–30',1,30],['t2','31–60',31,60],['t3','61–90',61,90],['t4','91–180',91,180],['t5','Más de 180',181,1e9],['cast','Castigados',0,0]];
const trLbl=k=>(TR2.find(t=>t[0]===k)||[0,''])[1];
const trNom=k=>k==='aldia'?'al día':k==='cast'?'castigados':'de '+trLbl(k).replace('Más de 180','más de 180').replace('–',' a ')+(k==='t5'?' días':' días');
/* Altura de mora: el mismo conteo de días de mora de la política (día 60 → 31–60; al día siguiente → 61–90). */
function trKey(c,k){if(c.castigado)return 'cast';if(!(k.venc>0.005))return 'aldia';const d=Math.max(1,diasMora(k));return (TR2.find(t=>t[2]&&d>=t[2]&&d<=t[3])||TR2[5])[0]}
function cobCfg(){const f=((S.cobCfg||{}).frecuencia)||{};return {freq:{'Llévatelo':+f['Llévatelo']>0?+f['Llévatelo']:3,Vegas:+f.Vegas>0?+f.Vegas:3}}}
const freqDe=c=>cobCfg().freq[c.origen==='Vegas'?'Vegas':'Llévatelo'];
let FC={v:-1,h:'',m:new Map()};
function fila2(c){if(FC.v!==S.ver||FC.h!==today())FC={v:S.ver,h:today(),m:new Map()};let r=FC.m.get(c.id);if(r)return r;
  const b=filaCartera(c),R=resumenFin(c,b.k);r={...b,R,venc:c.castigado?0:R.deudaVenc,total:Math.max(R.saldoAct,c.castigado?0:R.deudaVenc),tk:trKey(c,b.k),ult:gestDe(c.id)[0]||null};
  r.hl=!c.castigado&&!!((r.sg&&r.sg.alerta)||(r.pv&&!r.pv.hecha));FC.m.set(c.id,r);return r}
function enFecha(d,fn){const h=S.hoy;S.hoy=d;try{return fn()}finally{S.hoy=h}}
function apertura(d){return enFecha(d,()=>{const o={};S.cred.forEach(c=>{if(c.castigado)return;const k=calc(c);o[c.id]=k.venc+(k.me?k.me.pend:0)});return o})}
let SER={k:''};
function serie(){const t=today(),key=S.ver+'|'+t;if(SER.k===key)return SER.v;const c0=S.cred.map(c=>c.corte||'2026-12-01').sort()[0]||t;let d0=addDays(t,-29);if(d0<c0)d0=c0;if(d0>t)d0=t;
  const pts=[];for(let d=d0;d<=t;d=addDays(d,1)){pts.push(enFecha(d,()=>{const o={fecha:d,tot:0};TR2.forEach(x=>o[x[0]]={m:0,ids:[]});S.cred.forEach(c=>{const k=calc(c),key2=trKey(c,k);if(key2==='aldia'||key2==='cast')return;const v=k.venc+(k.me?k.me.pend:0);o[key2].m+=v;o[key2].ids.push(c.id);o.tot+=v});return o}))}
  SER={k:key,v:pts};return pts}
const P1=x=>x==null||!isFinite(x)?'—':(x*100).toLocaleString('es-VE',{minimumFractionDigits:1,maximumFractionDigits:1})+' %';
function dashData(){const rows=S.cred.map(fila2),act=rows.filter(r=>!r.c.castigado),mor=act.filter(r=>r.k.venc>0.005);const sm=(a,f)=>a.reduce((s,r)=>s+f(r),0);
  const total=sm(rows,r=>r.total),cast=sm(rows.filter(r=>r.c.castigado),r=>r.total),venc=sm(mor,r=>r.venc),alDia=sm(act.filter(r=>!(r.k.venc>0.005)),r=>r.total),porVencer=sm(mor,r=>Math.max(0,r.total-r.venc)),mes=sm(act,r=>r.k.mes);
  const t=today(),fm=t.slice(0,7),ini=fm+'-01';
  const pagMes=S.pagos.filter(p=>!p.historico&&estadoPago(p)==='validado'&&(p.fecha||'').slice(0,7)===fm&&!(cn(p.creditoId).castigado));const cob=pagMes.reduce((s,p)=>s+(+p.monto||0),0);
  const ap=apertura(addDays(ini,-1));let aper=0,rec=0;act.forEach(r=>{const a=ap[r.c.id]||0;if(a<=0.005)return;aper+=a;rec+=Math.min(a,pagMes.filter(p=>p.creditoId===r.c.id).reduce((s,p)=>s+(+p.monto||0),0))});
  const G=S.gest,prog=G.filter(g=>g.proxGestion&&g.proxGestion.slice(0,7)===fm),hecha=g=>G.some(x=>x!==g&&x.creditoId===g.creditoId&&(x.en||gDay(x))>(g.en||gDay(g))&&gDay(x)<=t);
  const nh=prog.filter(hecha).length,vencidas=prog.filter(g=>g.proxGestion<=t).length;
  const tr=TR2.map(([key,l])=>{const l2=rows.filter(r=>r.tk===key);return {key,l,n:l2.length,m:key==='aldia'||key==='cast'?sm(l2,r=>r.total):sm(l2,r=>r.venc),rows:l2}});
  const base=total-cast,dias=new Date(+t.slice(0,4),+t.slice(5,7),0).getDate();
  return {rows,total,cast,venc,alDia,porVencer,mes,n:rows.length,moros:base>0?venc/base:null,aper,rec,recup:aper>0?rec/aper:null,cob,exig:mes+cob,prog:prog.length,nh,vencidas,tr,avance:(+t.slice(8,10))/dias,
    sinG:act.filter(r=>r.sg&&r.sg.alerta),prev:act.filter(r=>r.pv&&!r.pv.hecha),leg:act.filter(r=>r.lg&&!r.lg.ref),pend:S.pagos.filter(p=>estadoPago(p)==='pendiente')}}
function barras(D,modo,tipo){const items=D.tr,tot=tipo==='m'?items.filter(x=>x.key!=='aldia'&&x.key!=='cast').reduce((s,x)=>s+x.m,0):D.n;
  const val=x=>tipo==='m'?x.m:x.n,mx=Math.max(1,...items.map(val));
  const lab=x=>{if(modo==='pct'){if(tipo==='m'){if(x.key==='aldia'||x.key==='cast')return P1(D.total>0?x.m/D.total:0);return P1(tot>0?x.m/tot:0)}return P1(tot>0?x.n/tot:0)}return tipo==='m'?usd(x.m).replace(/,\d\d$/,''):String(x.n)};
  return `<div class="bc" role="group" aria-label="${tipo==='m'?'Importe por tramo':'Cantidad de financiamientos por tramo'}">${items.map(x=>`<button class="${tipo==='n'?'n':''}${S.trSel===x.key?' on':''}" data-trs="${x.key}" aria-pressed="${S.trSel===x.key}" aria-label="${esc(x.l)}: ${esc(lab(x))}"><span class="bv num">${esc(lab(x))}</span><i style="height:${(val(x)/mx*100).toFixed(1)}%"></i><span class="bl">${esc(x.l)}</span></button>`).join('')}</div>`}
function linea(pts,key,modo){const W=600,H=200,pl=8,pr=8,pt=22,pb=8;const vals=pts.map(p=>modo==='pct'?(p.tot>0?p[key].m/p.tot*100:0):p[key].m);const mx=Math.max(1,...vals)*1.12;const n=pts.length;
  const X=i=>n<2?W/2:pl+i*(W-pl-pr)/(n-1),Y=v=>pt+(H-pt-pb)*(1-v/mx);const d=vals.map((v,i)=>(i?'L':'M')+X(i).toFixed(1)+' '+Y(v).toFixed(1)).join(' ');
  const fmt=v=>modo==='pct'?v.toLocaleString('es-VE',{maximumFractionDigits:1})+' %':usd(v).replace(/,\d\d$/,'');
  const step=Math.max(1,Math.ceil(n/7));
  return `<div class="lc"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${[0,.25,.5,.75,1].map(f=>`<line x1="0" x2="${W}" y1="${(pt+(H-pt-pb)*f).toFixed(1)}" y2="${(pt+(H-pt-pb)*f).toFixed(1)}" stroke="#e3e5ef"/>`).join('')}<path d="${d}" fill="none" stroke="var(--blue)" stroke-width="2.5" vector-effect="non-scaling-stroke"/></svg>
   ${vals.map((v,i)=>`<button class="lp${S.spSel===i?' on':''}" style="left:${(X(i)/W*100).toFixed(2)}%;top:${(Y(v)/H*100).toFixed(2)}%" data-sp="${i}" aria-label="${esc(dmy(pts[i].fecha))}: ${esc(fmt(v))}"><span class="vh">${esc(fmt(v))}</span></button>`).join('')}
   <div class="lx">${pts.map((p,i)=>i%step===0||i===n-1?`<span style="left:${(X(i)/W*100).toFixed(2)}%">${esc(dm(p.fecha))}</span>`:'').join('')}</div></div>`}
function dash(){const D=dashData(),t=today(),mn=MES[+t.slice(5,7)-1];const pc=(a,b)=>b>0?a/b:0;
  const cu=pc(D.cob,D.exig),gp=pc(D.nh,D.prog),okC=cu>=D.avance,okG=D.nh>=D.vencidas;
  const pbar=(v,ok)=>`<div class="pbar" aria-hidden="true"><i style="width:${Math.min(100,v*100).toFixed(1)}%;background:${ok?'#1d7a4e':'#a15c07'}"></i></div>`;
  const q=(S.dq||'').trim().toLowerCase(),res=q?D.rows.filter(({c})=>((c.cliente||'')+' '+(c.placa||'')+' '+(c.cedula||'')+' '+(c.vehiculo||'')).toLowerCase().includes(q)).slice(0,6):[];
  const sel=S.trSel?D.tr.find(x=>x.key===S.trSel):null;
  let det='';
  if(sel){const pts=serie(),serial=sel.key!=='aldia'&&sel.key!=='cast',sp=S.spSel!=null&&pts[S.spSel]?pts[S.spSel]:null;
    det=`<section class="card dsec" aria-labelledby="trd-h" style="margin-top:14px"><div class="dsh"><div><span class="eyb">Detalle del tramo</span><h2 id="trd-h">${sel.key==='aldia'?'Financiamientos al día':sel.key==='cast'?'Financiamientos castigados':'Mora de '+esc(sel.l.replace('Más de 180','más de 180'))+' días'}</h2></div><button class="x" data-trs="" aria-label="Cerrar detalle">×</button></div>
     <div class="dk3"><div><span>${serial?'Deuda vencida del tramo':'Saldo del grupo'}</span><b class="num">${esc(usd(sel.m))}</b></div><div><span>Financiamientos</span><b class="num">${sel.n}</b></div><div><span>${serial?'Participación en la deuda vencida':'Participación en la deuda total'}</span><b class="num">${esc(P1(serial?pc(sel.m,D.venc):pc(sel.m,D.total)))}</b></div></div>
     ${serial&&pts.length?`<div class="dgr"><div><div class="dsh" style="margin:14px 0 6px"><h3 style="font-size:16px;margin:0">Evolución del saldo vencido</h3><div class="tg" role="group" aria-label="Unidad"><button data-lm="m" aria-pressed="${S.lm!=='pct'}">Importe</button><button data-lm="pct" aria-pressed="${S.lm==='pct'}">% de deuda vencida</button></div></div>${linea(pts,sel.key,S.lm)}
       <p class="meta" style="margin:6px 0 0">${pts.length>1?`El ${esc(dmy(pts[0].fecha))} había ${esc(usd(pts[0][sel.key].m))} vencidos en este tramo; al ${esc(dmy(pts[pts.length-1].fecha))} quedan ${esc(usd(pts[pts.length-1][sel.key].m))}.`:'La serie empieza el día del corte; cada día se suma un punto.'} Toca un punto para ver el detalle.</p></div>
       <aside class="dside">${sp?`<b>${esc(dmy(sp.fecha))}</b><div class="num" style="font-size:22px;font-weight:700">${esc(usd(sp[sel.key].m))}</div><span class="meta">${esc(P1(pc(sp[sel.key].m,sp.tot)))} de la deuda vencida de ese día · ${sp[sel.key].ids.length} ${sp[sel.key].ids.length===1?'expediente':'expedientes'}</span><ul class="ml">${sp[sel.key].ids.map(id=>`<li><button class="lnk" data-c="${esc(id)}">${esc(cn(id).cliente)}</button></li>`).join('')||'<li class="meta">Ninguno</li>'}</ul>`:`<b>Cómo leer la gráfica</b><span class="meta">Cada punto muestra cuánto dinero seguía vencido en este tramo ese día. Al seleccionar uno ves el importe, su peso sobre la deuda vencida de esa fecha y los expedientes.</span>`}
       <button class="btn sm" data-vtr="${sel.key}" style="margin-top:12px">Ver cartera ${esc(trNom(sel.key))}</button></aside></div>`:`<div style="margin-top:12px"><button class="btn sm" data-vtr="${sel.key}">Ver cartera ${esc(trNom(sel.key))}</button></div>`}
     ${sel.rows.length?`<div class="tbl" style="margin-top:14px;box-shadow:none;border:1px solid var(--line)"><table><thead><tr><th scope="col">Cliente</th><th scope="col">Vehículo</th><th scope="col" class="r">Deuda vencida</th><th scope="col" class="r">Deuda total</th><th scope="col">Última gestión</th></tr></thead><tbody>${sel.rows.slice().sort((a,b)=>b.venc-a.venc||b.total-a.total).map(r=>`<tr><td><button class="lnk" data-c="${esc(r.c.id)}">${esc(r.c.cliente)}</button></td><td>${esc(r.c.vehiculo||'')} ${esc(r.c.placa||'')}</td><td class="r num">${esc(usd(r.venc))}</td><td class="r num">${esc(usd(r.total))}</td><td>${r.ult?esc(r.ult.resultado)+' · '+esc(dm(gDay(r.ult))):'<span class="meta">Sin gestión</span>'}</td></tr>`).join('')}</tbody></table></div>`:''}
    </section>`}
  const kc=(l,v,s,cls,go)=>`<${go?'button':'div'} class="dkc${cls?' '+cls:''}"${go?` ${go}`:''}><span class="l">${l}</span><b class="num">${v}</b>${s?`<small>${s}</small>`:''}</${go?'button':'div'}>`;
  const dsel=JSON.parse(localStorage.getItem('cyc_dd')||'[]');
  return `<div class="dhead"><div><span class="eyb">Cobranzas</span><h2 style="font-size:26px;margin:0">Dashboard general</h2><p class="meta" style="margin:2px 0 0">Corte al ${esc(dmy(t))} · saldos, recuperación y alertas de la cartera</p></div></div>
   <div class="dkg">
    ${kc('Deuda total a cobrar',esc(usd(D.total)),D.porVencer>0.005?'incluye '+esc(usd(D.porVencer))+' por vencer de clientes en mora':'saldo de toda la cartera')}
    ${kc('Por cobrar en '+mn,esc(usd(D.mes)),'incluye lo vencido')}
    ${kc('Deuda vencida',esc(usd(D.venc)),D.tr.filter(x=>x.key!=='aldia'&&x.key!=='cast').reduce((s,x)=>s+x.n,0)+' financiamientos en mora','bad','data-go="venc"')}
    ${kc('Deuda castigada',esc(usd(D.cast)),D.tr[6].n?D.tr[6].n+' '+(D.tr[6].n===1?'financiamiento':'financiamientos'):'ninguno castigado')}
    ${kc('Deuda al día',esc(usd(D.alDia)),D.tr[0].n+' financiamientos sin atraso')}
    ${kc('Financiamientos',String(D.n),'en la cartera')}
    ${kc('Índice de morosidad',esc(P1(D.moros)),'vencido ÷ saldo activo (sin castigados)')}
    ${kc('Recuperación de vencida',esc(P1(D.recup)),D.aper>0?esc(usd(D.rec))+' de '+esc(usd(D.aper))+' vencidos al cierre del mes anterior':'no había deuda vencida al abrir el mes')}
   </div>
   <div class="dg2">
    <section class="card dsec"><div class="dbl"><h3>Cumplimiento del mes</h3><p class="meta">${esc(usd(D.cob))} conciliados de ${esc(usd(D.exig))} exigibles en ${mn}</p>${pbar(cu,okC)}<span class="pl ${okC?'ok':'lag'}">${esc(P1(cu))} · ${okC?'En avance':'Rezago'}</span></div>
     <div class="dbl"><h3>Gestiones programadas</h3><p class="meta">${D.nh} completadas de ${D.prog} programadas para ${mn}</p>${pbar(gp,okG)}<span class="pl ${okG?'ok':'lag'}">${esc(P1(D.prog?gp:null))} · ${okG?'En avance':'Rezago'}</span></div>
     <p class="meta" style="margin:10px 0 0;font-size:12px">El avance se compara con la parte del mes que ya pasó (${esc(P1(D.avance))}) y, en gestiones, con las que ya debían hacerse (${D.vencidas}).</p></section>
    <section class="card dsec"><div class="dbl"><h3>Alertas e historial</h3><div class="dal">
      <button class="alb-i${D.sinG.length?' bad':''}" data-vf="singes"><b>${D.sinG.length}</b> vencidos sin gestión</button>
      <button class="alb-i${D.pend.length?'':''}" data-go="pend"><b>${D.pend.length}</b> ${D.pend.length===1?'pago reportado pendiente':'pagos reportados pendientes'} de registro contable${D.pend.length?' · '+esc(usd(D.pend.reduce((s,p)=>s+(+p.monto||0),0))):''}</button>
      <button class="alb-i" data-vf="prev"><b>${D.prev.length}</b> preventivas pendientes</button>
      <button class="alb-i${D.leg.length?' bad':''}" data-vf="legal"><b>${D.leg.length}</b> para Legal</button></div>
      <div class="sbox" style="margin-top:10px"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><label class="vh" for="dq">Buscar cliente para ver su historial</label><input id="dq" type="search" placeholder="Buscar cliente para revisar su historial" value="${esc(S.dq||'')}" autocomplete="off"></div>
      ${q?`<ul class="ml">${res.map(r=>`<li><button class="lnk" data-c="${esc(r.c.id)}">${esc(r.c.cliente)}</button> <span class="meta">${esc(r.c.placa||'')} · ${r.k.venc>0.005?'vencido '+esc(usd(r.venc)):'al día'}</span></li>`).join('')||'<li class="meta">Sin resultados</li>'}</ul>`:''}</div></section>
   </div>
   <section class="card dsec" style="margin-top:14px" aria-labelledby="dm-h"><div class="dsh"><div><h2 id="dm-h" style="font-size:20px;margin:0">Distribución por altura de mora</h2><p class="meta" style="margin:2px 0 0">Selecciona un tramo para ver montos, porcentajes y los financiamientos incluidos.</p></div></div>
    <div class="dg2" style="margin-top:12px"><div><div class="dsh"><h3 style="font-size:15px;margin:0">Importe por tramo (USD)</h3><div class="tg" role="group" aria-label="Unidad del importe"><button data-bm="m" aria-pressed="${S.bm!=='pct'}">Importe</button><button data-bm="pct" aria-pressed="${S.bm==='pct'}">% del saldo</button></div></div>${barras(D,S.bm,'m')}</div>
     <div><div class="dsh"><h3 style="font-size:15px;margin:0">Cantidad de financiamientos</h3><div class="tg" role="group" aria-label="Unidad de la cantidad"><button data-bn="n" aria-pressed="${S.bn!=='pct'}">Cantidad</button><button data-bn="pct" aria-pressed="${S.bn==='pct'}">% de financiamientos</button></div></div>${barras(D,S.bn,'n')}</div></div>
    <p class="meta" style="margin:8px 0 0;font-size:12px">Al día y castigados muestran el saldo del grupo; los tramos de mora muestran la deuda vencida. En porcentaje, cada tramo de mora se mide sobre la deuda vencida activa (${esc(usd(D.venc))}).</p></section>
   ${det}
   ${(()=>{const dv=S.driveCfg;if(!dv)return `<section class="card dsec" style="margin-top:14px"><h3 style="margin:0">Conciliación contable</h3><p class="meta" style="margin:4px 0 0">Todavía no ha corrido. Cada hora se concilian los pagos registrados contablemente con los de la plataforma y se agregan los que falten.</p></section>`;
     const nv=Array.isArray(dv.nuevos)?dv.nuevos:[],pe=Array.isArray(dv.pendientes)?dv.pendientes:[];
     return `<section class="card dsec" style="margin-top:14px"><div class="dsh"><div><h3 style="margin:0">Conciliación contable</h3><p class="meta" style="margin:2px 0 0">Última revisión: ${esc(dmy(localDay(dv.en)))} ${esc(localTime(dv.en))}${dv.estado?' · '+esc(dv.estado):''}</p></div></div>
      <div class="dk3"><div><span>Pagos registrados agregados</span><b class="num">${nv.length}</b></div><div><span>Monto agregado</span><b class="num">${esc(usd(nv.reduce((x,y)=>x+(+y.monto||0),0)))}</b></div><div><span>Pendientes de registro contable</span><b class="num">${pe.length}</b></div></div>
      ${nv.length?`<ul class="ml">${nv.map(x=>`<li>${esc(x.cliente||'')} · <b class="num">${esc(usd(x.monto))}</b> · ${esc(dmy(x.fecha))}${x.detalle?' · <span class="meta" style="display:inline">'+esc(x.detalle)+'</span>':''}</li>`).join('')}</ul>`:''}
      ${pe.length?`<p class="meta" style="margin:10px 0 0">Pendientes de registro: ${pe.map(x=>esc(x.cliente||'')+' '+esc(usd(x.monto))).join(' · ')}</p>`:''}${dv.nota?`<p class="meta" style="margin:8px 0 0">${esc(limpiar(dv.nota))}</p>`:''}</section>`})()}
   ${(()=>{const rows=D.rows.slice().sort((a,b)=>b.venc-a.venc||b.total-a.total||(a.c.cliente||'').localeCompare(b.c.cliente||''));
     const ult=id=>S.pagos.filter(p=>p.creditoId===id&&estadoPago(p)!=='rechazado').sort((a,b)=>(b.fecha||'').localeCompare(a.fecha||'')||(b.en||'').localeCompare(a.en||''))[0];
     const sm=f=>rows.reduce((x,r)=>x+f(r),0);
     return `<section class="card dsec" style="margin-top:14px" aria-labelledby="cc-h"><div class="dsh"><div><h2 id="cc-h" style="font-size:20px;margin:0">Cartera completa</h2><p class="meta" style="margin:2px 0 0">${rows.length} financiamientos · toca un cliente para abrir su expediente</p></div><button class="btn o sm" id="xopen">Descargar cartera</button></div>
      <div class="tbl" style="margin-top:12px;box-shadow:none;border:1px solid var(--line)"><table class="cct"><thead><tr><th scope="col">Cliente</th><th scope="col">Cartera</th><th scope="col">Cobra</th><th scope="col">Estado</th><th scope="col" class="r">Deuda vencida</th><th scope="col" class="r">Días de mora</th><th scope="col">Próxima cuota</th><th scope="col">Último pago</th><th scope="col" class="r">Deuda total</th></tr></thead><tbody>
      ${rows.map(r=>{const c=r.c,k=r.k,u=ult(c.id),dmor=diasMora(k);return `<tr><td><button class="lnk" data-c="${esc(c.id)}">${esc(c.cliente)}</button><br><span class="meta" style="font-size:12px;margin:0">${esc(c.vehiculo||'')} · ${esc(c.placa||'sin placa')}</span></td><td>${esc(c.origen||'')}</td><td>${c.ce?'Cobro especial · '+esc(c.ceGestor||''):'Llévatelo'}</td><td><span class="tag ${c.castigado?'t-n':k.cls}">${c.castigado?'Castigado':esc(k.est)}</span></td><td class="r num${r.venc>0.005?' rd':''}">${esc(usd(r.venc))}</td><td class="r num">${dmor||'—'}</td><td class="num">${k.prox?esc(usd(k.mprox))+' · '+esc(dm(k.prox)):'—'}</td><td class="num">${u?esc(usd(u.monto))+' · '+esc(dm(u.fecha))+(u.fuente==='drive'?' · registrado':estadoPago(u)==='pendiente'?' · pendiente de registro':''):'—'}</td><td class="r num">${esc(usd(r.total))}</td></tr>`}).join('')}
      <tr class="tot"><td colspan="4"><b>Total</b></td><td class="r num"><b>${esc(usd(sm(r=>r.venc)))}</b></td><td></td><td class="num"><b>${esc(usd(sm(r=>r.k.prox&&daysTo(r.k.prox)<=31?r.k.mprox:0)))}</b> <span class="meta" style="display:inline;font-size:12px">próx. 31 días</span></td><td></td><td class="r num"><b>${esc(usd(sm(r=>r.total)))}</b></td></tr></tbody></table></div></section>`})()}
   <section class="card dsec rdia" style="margin-top:14px"><div><h3 style="margin:0">Reporte diario de cobranzas</h3><p class="meta" style="margin:2px 0 0">Selecciona uno o varios correos y envía el reporte de gestión del día.${dsel.length?' Destinatarios: '+esc(dsel.join(', ')):''}</p></div>
    <div class="rda"><button class="btn o sm" data-dsel="1">Seleccionar destinatarios</button><button class="btn sm" data-dsend="1">Enviar reporte</button></div></section>`}

/* ---- Vista de cobranzas ---- */
const ICS='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 3h11l3 3v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M7 3v5h8V3M7 21v-7h10v7"/></svg>';
function ultTxt(u){if(!u)return '<span class="meta">Sin gestión registrada</span>';return `<b>${esc(u.resultado)}</b>${u.promesaFecha&&u.promesaFecha>=today()?' · promete el '+esc(dm(u.promesaFecha)):''}${u.resultado==='Referido a Legal'?' · en Legal':''} <span class="meta">· ${esc(dm(gDay(u)))}${u.tipo?' · '+esc(u.tipo):''}</span>${u.nota?`<span class="un2">${esc(limpiar(u.nota))}</span>`:''}`}
function fila2Html(r){const {c,k,sg,pv,lg}=r,id=esc(c.id),can=S.canWrite&&(isCob()||isVal()),qc=(S.qc||{})[c.id],cons=S.cons&&S.cons.has(c.id);
  const tags=[c.castigado?'<span class="tag t-n">Castigado</span>':'',lg?(lg.ref?`<span class="tag t-b">En Legal · día ${lg.d}</span>`:`<span class="tag t-sg">Remitir a Legal · día ${lg.d}</span>`):'',sg&&sg.alerta&&!sg.nunca?`<span class="tag t-sg">${sg.prox&&sg.dias<=sg.freq?'Próxima gestión vencida':'Sin gestión hace '+sg.dias+' días'}</span>`:'',pv&&!pv.hecha?`<span class="tag t-pv">Preventiva · ${esc(pv.l.toLowerCase())}</span>`:'',k.porVal>0?`<span class="tag t-p">${esc(usd(k.porVal))} pendiente de registro</span>`:''].join('');
  return `<li class="cr${r.hl?' hl':''}">
   <button class="cr-n" data-c="${id}"><span class="av ${k.av}" aria-hidden="true">${esc(initials(c.cliente))}</span><span class="cr-i"><span class="nm">${esc(c.cliente)}${c.ce?` <span class="tag ce">C.E${c.ceGestor?' · '+esc(c.ceGestor):''}</span>`:''}</span><span class="meta">${esc(c.vehiculo||'')} ${esc(c.anio||'')} · ${esc(c.placa||'sin placa')}${r.tk!=='aldia'?' · '+(r.tk==='cast'?'castigado':esc(trLbl(r.tk))+' días'):''}</span></span></button>
   <div class="cr-v"><span class="cl">Deuda vencida</span><b class="num${r.venc>0.005?' red':''}">${esc(usd(r.venc))}</b></div>
   <div class="cr-t"><span class="cl">Deuda total</span><b class="num">${esc(usd(r.total))}</b></div>
   <div class="cr-g"><span class="cl">Última gestión</span><span class="ug">${ultTxt(r.ult)}</span>${tags?`<span class="tags">${tags}</span>`:''}</div>
   <div class="cr-a"><button class="btn o sm" data-c="${id}">Consultar cliente</button>${can&&cons?`<div class="qc" role="group" aria-label="¿Hubo contacto con ${esc(c.cliente)}?"><span class="cl">Contacto</span><button class="qb" data-qc="${id}" data-v="1" aria-pressed="${qc===true}">Sí</button><button class="qb" data-qc="${id}" data-v="0" aria-pressed="${qc===false}">No</button><button class="qs" data-qs="${id}" ${qc===undefined?'disabled':''} aria-label="Guardar la gestión de contacto" title="Guardar la gestión">${ICS}</button></div>`:''}</div></li>`}
function cartera(){
  const all=S.cred.map(fila2),q=S.q.trim().toLowerCase();
  const base=q?all.filter(({c})=>((c.cliente||'')+' '+(c.placa||'')+' '+(c.vehiculo||'')+' '+(c.cedula||'')+' '+(c.correo||'')+' '+(c.telefono||'')+' '+(c.ceGestor||'')).toLowerCase().includes(q)):all;
  const trs=S.trs||(S.trs=new Set()),byTr=trs.size?base.filter(r=>trs.has(r.tk)):base;
  const F=FILTROS.find(f=>f[0]===S.f)||FILTROS[0],shown=byTr.filter(F[2]);
  shown.sort((a,b)=>(b.hl?1:0)-(a.hl?1:0)||b.venc-a.venc||b.total-a.total||(a.c.cliente||'').localeCompare(b.c.cliente||''));
  const fq=cobCfg().freq,nsg=byTr.filter(r=>r.sg&&r.sg.alerta).length,npv=byTr.filter(r=>r.pv&&!r.pv.hecha).length,nlg=byTr.filter(r=>r.lg&&!r.lg.ref).length,nsp=byTr.filter(r=>r.k.grp==='sin').length;
  const tv=shown.reduce((s,r)=>s+r.venc,0),tt=shown.reduce((s,r)=>s+r.total,0);
  return `<div class="tool"><div class="sbox"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><label class="vh" for="q">Buscar cliente, cédula, placa o vehículo</label><input id="q" type="search" placeholder="Buscar cliente, cédula, placa o vehículo" value="${esc(S.q)}" autocomplete="off">${S.q?'<button class="clr" id="qclr" aria-label="Borrar búsqueda">×</button>':''}</div>
   <details class="trd"${S.trOpen?' open':''}><summary class="btn o">Tramos de mora${trs.size?` <span class="badge">${trs.size}</span>`:''}<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></summary><div class="trp" role="group" aria-label="Tramos de mora">${TR2.map(t=>`<label><input type="checkbox" data-trk="${t[0]}" ${trs.has(t[0])?'checked':''}><span>${esc(t[1])}${t[2]?' días':''}</span><span class="c">${base.filter(r=>r.tk===t[0]).length}</span></label>`).join('')}${trs.size?'<button class="lnk" data-trclr="1">Quitar filtro de tramos</button>':''}</div></details>
   ${isCob()?'<button class="btn dk" data-np=""><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>Registrar pago</button>':''}
   <button class="btn o" id="xopen"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 4v11m0 0-4-4m4 4 4-4M5 20h14"/></svg>Descargar cartera</button>
   ${isVal()?'<button class="btn o" id="nuevo">Nuevo crédito</button>':''}</div>
   ${nsg||npv||nlg||nsp?`<div class="alb" role="status">${nlg?`<button class="alb-i bad" data-f="legal"><b>${nlg}</b> ${nlg===1?'cliente cumple':'clientes cumplen'} 15 días o más de mora: remitir a Legal</button>`:''}${nsg?`<button class="alb-i bad" data-f="singes"><b>${nsg}</b> ${nsg===1?'cliente vencido':'clientes vencidos'} sin gestión en el plazo</button>`:''}${npv?`<button class="alb-i" data-f="prev"><b>${npv}</b> ${npv===1?'alerta preventiva pendiente':'alertas preventivas pendientes'}</button>`:''}${nsp?`<button class="alb-i bad" data-f="sinplan"><b>${nsp}</b> ${nsp===1?'financiamiento sin plan de cuotas: no tiene fechas de vencimiento':'financiamientos sin plan de cuotas: no tienen fechas de vencimiento'}</button>`:''}</div>`:''}
   <div class="chips" role="group" aria-label="Filtrar cartera">${FILTROS.map(([k,l,fn])=>`<button class="chip" data-f="${k}" aria-pressed="${S.f===k}">${l} <span class="c">${byTr.filter(fn).length}</span></button>`).join('')}</div>
   <div class="cnt"><p class="count" aria-live="polite">${shown.length===S.cred.length?'Mostrando los '+shown.length+' créditos':'Mostrando '+shown.length+' de '+S.cred.length+' créditos'}${trs.size?' · tramos: '+[...trs].map(trLbl).join(', '):''} · vencido ${esc(usd(tv))} · total ${esc(usd(tt))}</p>
    <span class="meta" style="font-size:13px">Alerta sin gestión: cada ${fq['Llévatelo']} ${fq['Llévatelo']===1?'día':'días'} (Llévatelo) y ${fq.Vegas} (Vegas)${S.super||isVal()?' · <button class="lnk" data-freq="1">Cambiar</button>':''}</span></div>
   ${shown.length?`<div class="crw"><div class="crh" aria-hidden="true"><span>Cliente</span><span>Deuda vencida</span><span>Deuda total</span><span>Última gestión</span><span>Consultar y contacto</span></div><ul class="crl">${shown.map(fila2Html).join('')}</ul></div>
   <p class="meta" style="margin:10px 4px 0;font-size:13px">Las filas resaltadas necesitan gestión (vencidos sin gestión en el plazo o preventivas pendientes); el pase a Legal se indica con su etiqueta. Después de consultar al cliente, elige Sí o No en Contacto y guarda: se registra la gestión y se quita el resaltado hasta que vuelva a vencer el plazo.</p>`:`<div class="empty"><b>No hay resultados</b>${q?'Prueba con otro nombre, cédula o placa.':'Ningún crédito cumple este filtro.'}</div>`}`;
}
async function gestRapida(id){const c=S.cred.find(x=>x.id===id);const v=(S.qc||{})[id];if(!c||v===undefined)return;const r=fila2(c),k=r.k;
  const o={creditoId:id,tipo:'Llamada',contacto:v,resultado:v?'Contacto efectivo':'No contesta',nota:v?'Se estableció contacto con el cliente desde la vista de cobranzas.':'Se intentó contactar al cliente sin obtener respuesta.',proxGestion:addDays(today(),freqDe(c)),vencido:Math.round(k.venc*100)/100,diasMora:k.venc>0.005&&k.desde?-daysTo(k.desde):0,alerta:r.pv?r.pv.l:'',rapida:true,fecha:today(),por:S.uid,en:nowIso()};
  try{await db.collection('gestiones').add(o);delete S.qc[id];S.cons.delete(id);toast('Gestión guardada: '+(v?'hubo contacto':'sin contacto')+'. Próxima el '+dmy(o.proxGestion)+'.');render()}catch(er){toast('No se pudo guardar la gestión.')}}
function formFreq(){const f=cobCfg().freq;
  open('Frecuencia de alertas',`<p class="meta" style="margin:-6px 0 14px">Si un cliente sigue vencido y pasa este número de días sin una gestión nueva, vuelve a aparecer resaltado y en "Vencidos sin gestión". También vuelve cuando llega la fecha de la próxima gestión.</p><form class="form" id="ffq" novalidate><div class="two"><div class="f"><label for="q_l">Cartera Llévatelo (días)</label><input id="q_l" type="number" min="1" max="60" value="${f['Llévatelo']}"></div><div class="f"><label for="q_v">Cartera Vegas (días)</label><input id="q_v" type="number" min="1" max="60" value="${f.Vegas}"></div></div></form>`,
   `<button class="btn o" type="button" data-close>Cancelar</button><button class="btn" type="submit" form="ffq" id="q_s">Guardar</button>`);
  $('ffq').onsubmit=async e=>{e.preventDefault();const l=Math.round(+$('q_l').value),v=Math.round(+$('q_v').value);if(!(l>=1&&l<=60)){$('q_l').setAttribute('aria-invalid','true');$('q_l').focus();return}if(!(v>=1&&v<=60)){$('q_v').setAttribute('aria-invalid','true');$('q_v').focus();return}
    $('q_s').disabled=true;try{await db.doc('config/cobranza').set({frecuencia:{'Llévatelo':l,Vegas:v},por:S.uid,en:nowIso()});close();toast('Frecuencia de alertas guardada.')}catch(er){$('q_s').disabled=false;toast('No se pudo guardar. Solo Administración puede cambiarla.')}}}

/* ---- Expediente del cliente ---- */
const edad=s=>{if(!s)return null;const b=new Date(s+'T12:00'),n=new Date();let a=n.getFullYear()-b.getFullYear();if(n.getMonth()<b.getMonth()||(n.getMonth()===b.getMonth()&&n.getDate()<b.getDate()))a--;return a>0&&a<120?a:null};
const waDe=t=>{const d=String(t||'').replace(/\D/g,'');return d?d.replace(/^0/,'58'):''};
function etapaHtml(c,k){const tr=tramo(k),lg=legal(c,k),pv=preventiva(c,k),wa=waDe(contacto(c).tel);
  return tr?`<div class="etapa ${lg&&!lg.ref?'bad':''}"><span class="lbl">Etapa de cobro</span><b>${esc(tr.l)} · día ${tr.d} de mora</b><span class="meta">${lg?(lg.ref?'Ya fue referido a Legal. ':'Corresponde remitir a Legal. '):''}${esc(tr.t)}</span>${wa?`<a class="btn o sm" href="https://wa.me/${esc(wa)}?text=${encodeURIComponent(msgAtraso(c,k))}" target="_blank" rel="noopener">Enviar aviso de atraso</a>`:''}</div>`
    :(pv&&k.prox?`<div class="etapa"><span class="lbl">Etapa de cobro</span><b>Cobranza preventiva · ${esc(pv.l.toLowerCase())}</b><span class="meta">La cuota del ${esc(dmy(k.prox))} todavía no está en mora. ${pv.hecha?'Ya se gestionó esta alerta.':'Falta registrar la gestión de esta alerta.'}</span>${wa?`<a class="btn o sm" href="https://wa.me/${esc(wa)}?text=${encodeURIComponent(msgPreventivo(c,k))}" target="_blank" rel="noopener">Enviar recordatorio</a>`:''}</div>`:'')}
/* Libro del financiamiento: cada cuota, interés de mora y pago conciliado en orden de fecha; la fila Hoy separa lo exigible de las cuotas futuras. */
function libro(c,k){const ME=k.me,t=today(),obs=ME.ob.map(o=>({...o,r:o.monto})),byN={};obs.forEach(o=>byN[o.n]=o);const saldo0=+c.saldo||0;
  const ev=[];obs.forEach(o=>{if(o.fecha<=t)ev.push({f:o.fecha,t:0,o})});ME.dev.forEach(d=>ev.push({f:d.fecha,t:1,d}));ME.ps.forEach(p=>ev.push({f:p.fecha,t:2,p}));
  ev.sort((a,b)=>a.f.localeCompare(b.f)||a.t-b.t);let mp=0,cp=0,tm=0,tpg=0,ti=0,tc=0;const due=new Set(),rows=[];const acum=()=>[...due].reduce((s,o)=>s+o.r,0)+mp;
  const nro=o=>o.n===0?'—':(o.nro||o.n);
  for(const e of ev){if(e.t===0){due.add(e.o);rows.push({n:nro(e.o),f:e.f,ref:e.o.n===0?'Vencido al corte':'Cuota regular',cuota:e.o.monto,sc:e.o.r,ac:acum(),sp:saldo0-cp})}
    else if(e.t===1){const o=byN[e.d.o.n]||e.d.o;mp+=e.d.monto;tm+=e.d.monto;rows.push({n:nro(o),f:e.f,ref:'Interés de mora'+(e.d.dias&&e.d.dias!==30?' ('+e.d.dias+' días)':''),mora:e.d.monto,sc:(o.r||0)+mp,ac:acum(),sp:saldo0-cp})}
    else{const p=e.p,a=ME.asig[p.id]||[],xm=a.filter(x=>x.n==='m').reduce((s,x)=>s+x.monto,0),pg=+p.monto||0;mp=Math.max(0,mp-xm);cp+=pg-xm;tpg+=pg;ti+=xm;tc+=pg-xm;let last=null;
      a.forEach(x=>{if(x.n==='m'||x.n===null)return;const o=byN[x.n];if(o){o.r=Math.max(0,o.r-x.monto);last=o}});const v=S.val[p.id];
      rows.push({n:last?nro(last):'—',f:e.f,ref:v&&v.recibo?'Recibo N.º '+fmtN(v.recibo.numero):'Pago'+(p.referencia?' · ref. '+p.referencia:'')+(dondeTxt(p)!=='—'?' · '+dondeTxt(p):''),pago:pg,ic:[xm,pg-xm],sc:last?last.r:0,ac:acum(),sp:saldo0-cp,bp:true})}}
  const hoy={hoy:true,f:t,ac:acum(),sp:saldo0-cp};const fut=obs.filter(o=>o.fecha>t).sort((a,b)=>a.fecha.localeCompare(b.fecha));let run=hoy.ac;
  const frows=fut.map(o=>{run+=o.r;return {n:nro(o),f:o.fecha,ref:'Cuota regular',cuota:o.monto,sc:o.r,ac:run,sp:saldo0-cp,fut:true}});
  const orig=obs.reduce((s,o)=>s+o.monto,0),porPagar=obs.reduce((s,o)=>s+o.r,0)+mp,cuotas=obs.filter(o=>o.n>0),pend=cuotas.filter(o=>o.r>0.005).length;
  const prox=fut.find(o=>o.r>0.005);
  return {rows,hoy,frows,orig,porPagar,pagado:tpg,mora:tm,ti,tc,venc:hoy.ac,sp:saldo0-cp,saldo0,pend,nCuotas:+c.plazo>0?Math.max(+c.plazo,cuotas.length):cuotas.length,prox:prox?prox.r:0,proxF:prox?prox.fecha:null}}
function balanceHtml(c,k){const L=libro(c,k),R=resumenFin(c,k),corte=dm(c.corte||'2026-12-01'),id=esc(c.id);const nd=v=>v?esc(n2(v)):'—';
  const tr=f=>`<tr class="${f.bp?'bp':''}${f.fut?' fu':''}"><td class="c">${esc(f.n)}</td><td class="num">${esc(dmy(f.f))}</td><td>${esc(f.ref)}</td><td class="r num">${nd(f.cuota)}</td><td class="r num">${nd(f.mora)}</td><td class="r num">${nd(f.pago)}</td><td class="r num">${f.ic?esc(n2(f.ic[0]))+' / '+esc(n2(f.ic[1])):'—'}</td><td class="r num">${esc(n2(f.sc))}</td><td class="r num">${esc(n2(f.ac))}</td><td class="r num">${esc(n2(f.sp))}</td></tr>`;
  const pays=S.pagos.filter(p=>p.creditoId===c.id).sort((a,b)=>(a.fecha||'').localeCompare(b.fecha||'')||(a.en||'').localeCompare(b.en||''));const B=R.B;
  return `<div class="xk4"><div><span>Capital financiado</span><b class="num">${R.financiado?esc(usd(R.financiado)):'—'}</b></div><div><span>Pagos conciliados desde el ${esc(corte)}</span><b class="num">${esc(usd(L.pagado))}</b>${R.pend.length?`<small class="meta">${esc(usd(R.pendM))} reportado, pendiente de registro contable</small>`:''}</div><div class="hi"><span>Saldo de la próxima cuota</span><b class="num">${esc(usd(L.prox))}</b>${L.proxF?`<small class="meta">${esc(dmy(L.proxF))}</small>`:''}</div><div><span>Cuotas pendientes de cobro</span><b class="num">${L.pend} de ${L.nCuotas}</b></div></div>
   ${L.rows.length||L.frows.length?`<div class="tbl lib" style="margin-top:12px"><table><thead><tr><th scope="col" class="c">N.º</th><th scope="col">Fecha</th><th scope="col">Referencia</th><th scope="col" class="r">Cuota completa</th><th scope="col" class="r">Interés de mora</th><th scope="col" class="r">Pago conciliado</th><th scope="col" class="r">Aplicado I / C</th><th scope="col" class="r">Saldo de cuota</th><th scope="col" class="r">Deuda acumulada</th><th scope="col" class="r">Saldo pendiente</th></tr></thead><tbody>
    ${L.rows.map(tr).join('')}<tr class="hoy"><td class="c">—</td><td><b>Hoy · ${esc(dmy(L.hoy.f))}</b></td><td><b>Balance actual ${esc(usd(L.porPagar))}</b></td><td class="r">—</td><td class="r">—</td><td class="r">—</td><td class="r">—</td><td class="r">—</td><td class="r num"><b>${esc(n2(L.hoy.ac))}</b></td><td class="r num"><b>${esc(n2(L.hoy.sp))}</b></td></tr>${L.frows.map(tr).join('')}
    <tr class="tot"><td class="c">—</td><td>—</td><td><b>Totales del plan</b></td><td class="r num">${esc(n2(L.orig))}</td><td class="r num">${esc(n2(L.mora))}</td><td class="r num">${esc(n2(L.pagado))}</td><td class="r num">${esc(n2(L.ti))} / ${esc(n2(L.tc))}</td><td class="r num">${esc(n2(L.porPagar))}</td><td class="r num">${esc(n2(L.porPagar))}</td><td class="r num">${esc(n2(L.sp))}</td></tr></tbody></table></div>
    <div class="lsum"><div><span>Deuda original</span><b class="num">${esc(usd(L.orig))}</b></div><div><span>Pagos conciliados</span><b class="num">${esc(usd(L.pagado))}</b></div><div class="hi"><span>Balance por pagar</span><b class="num">${esc(usd(L.porPagar))}</b></div><div class="${L.venc>0.005?'v':''}"><span>Vencido al corte de hoy</span><b class="num">${esc(usd(L.venc))}</b></div></div>
    <p class="meta" style="margin:6px 0 0;font-size:12px">I / C = interés de mora / cuota. Desde Hoy, la deuda acumulada proyecta las próximas cuotas con los abonos ya conciliados. Saldo pendiente = ${esc(usd(L.saldo0))} al ${esc(corte)} − ${esc(usd(L.tc))} abonados a cuotas = ${esc(usd(L.sp))}. El balance por pagar suma las cuotas que faltan tal como están en el plan, por eso puede ser mayor que el saldo pendiente cuando las cuotas incluyen intereses. ${B.ME.exenta?'Cartera asumida de Vegas: no genera mora.':`Mora del ${esc(String(B.M.tasa).replace('.',','))} % mensual sin gracia; los pagos cubren primero la mora y luego la cuota más antigua.`}</p>`:'<p class="meta">Este crédito no tiene plan de cuotas cargado todavía.</p>'}
   <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-top:18px"><h4 style="margin:0">Pagos registrados</h4><div class="qa" style="margin:0"><button class="btn o sm" data-fxl="${id}">Descargar Excel</button>${S.super||isVal()?'<button class="btn o sm" data-mora="1">Configurar mora</button>':''}</div></div>
   ${pays.length?`<div class="tbl" style="margin-top:8px"><table class="hp"><thead><tr><th scope="col">Fecha de pago</th><th scope="col">Aplicado a</th><th scope="col">Referencia</th><th scope="col">Cuenta donde cayó</th><th scope="col" class="r">Monto</th><th scope="col">Estado</th><th scope="col"><span class="vh">Comprobante</span></th></tr></thead><tbody>
   ${pays.map(p=>{const e=estadoPago(p),cap=(p.capturas||[]).length;return `<tr><td class="num">${esc(dmy(p.fecha))}</td><td>${esc(cuotaDePago(B,p))}</td><td class="num">${esc(p.referencia||'—')}</td><td>${esc(dondeTxt(p))}</td><td class="r num">${esc(usd(p.monto))}</td><td><span class="tag ${estCls(e)}">${p.historico?'Registrado contablemente':e==='pendiente'?'Pendiente de registro':e==='validado'?'Registrado contablemente':'Rechazado'}</span></td><td>${cap?`<button class="btn o sm" data-z="${esc(p.id)}">Ver</button>`:''}${e==='validado'&&S.val[p.id]&&S.val[p.id].recibo?` <button class="btn o sm" data-rec="${esc(p.id)}">Recibo</button>`:''}</td></tr>`}).join('')}</tbody></table></div>
   ${pays.some(p=>p.historico)?`<p class="meta" style="margin:8px 0 0;font-size:12px">Los pagos anteriores al ${esc(corte)} vienen de los registros contables y ya están descontados del saldo al corte.</p>`:''}`:'<p class="meta">Todavía no hay pagos registrados.</p>'}`}
function condHtml(c,k){const s=S.scores[c.id]||{},sc=s.score!=null?+s.score:null,b=banda(sc);const v=x=>x!=null&&x!==''&&x!==0?esc(x):'<span class="meta">Sin cargar</span>';
  const it=(l,x)=>`<div><span>${l}</span><b>${x}</b></div>`;
  return `<div class="xcd"><div class="xcl">
    <section class="blk"><h4>Financiamiento</h4><div class="kv x3">${it('Fecha del financiamiento',c.fechaVenta?esc(dmy(c.fechaVenta)):v(''))}${it('Precio de venta',+c.precio?esc(usd(c.precio)):v(''))}${it('Monto financiado',+c.financiado?esc(usd(c.financiado)):v(''))}${it('Tasa anual',+c.tasa?esc(String(c.tasa).replace('.',','))+' %':(c.tasa===0&&+c.plazo>0?'0 % (sin interés)':v('')))}${it('Cuota mensual',+c.cuota?esc(usd(c.cuota)):v(''))}${it('Plazo',+c.plazo?esc(c.plazo)+' cuotas':v(''))}${it('Cuotas por pagar',esc(c.cuotasRest||0))}${it('Día de cobro',c.dia?esc(c.dia):v(''))}${it('Saldo al '+esc(dm(c.corte||'2026-12-01')),esc(usd(c.saldo)))}</div>
     <p class="meta" style="margin:6px 0 0;font-size:12px">Cartera ${esc(c.origen||'')}${c.origen==='Vegas'?' · asumida de Vegas, sin interés de mora':' · mora del '+esc(String(moraCfg().tasa).replace('.',','))+' % mensual sin gracia'}${c.obs?' · '+esc(c.obs):''}</p></section>
    <section class="blk"><h4>Pago</h4><div class="kv x3">${it('Moneda',esc(c.moneda||'USD'))}${it('Cuenta habilitada',v(c.cuentaPago))}${it('Cobro especial',c.ce?'Sí · '+esc(c.ceGestor||''):'No')}</div></section>
    <section class="blk"><h4>Responsables</h4><div class="kv x3">${it('Asesor comercial',v(c.asesor))}${it('Aprobación de Riesgo',v(c.aprobo))}${it('Analista de cobranza',v(c.analista||(c.ce?c.ceGestor:'')))}</div>${isVal()?'<p class="meta" style="margin:6px 0 0;font-size:12px">Los datos que faltan se cargan en Editar crédito.</p>':''}</section>
   </div><aside class="xcr"><h4>Medidor de score</h4>${gauge(sc,180)}${sc!=null?`<span class="tag ${b[4]}">${esc(b[0])}</span><p class="meta" style="margin:6px 0 0;font-size:13px">Fuente: ${esc(s.fuente||'Crédito')} · ${esc(dmy(s.fecha||localDay(s.en)))}</p>`:'<p class="meta" style="margin:6px 0 0;font-size:13px">Sin score. Escala 0 a 1.000.</p>'}${canScore()?`<button class="btn o sm" style="margin-top:10px" data-scf="${esc(c.id)}">${sc!=null?'Actualizar score':'Cargar score'}</button>`:''}</aside></div>`}
function canEditG(g){return S.canWrite&&(isCob()||isVal())&&(g.por===S.uid||isVal()||S.super)}
function pagoTxt(g){const p=g.pagoId?S.pagos.find(x=>x.id===g.pagoId):null,e=p?estadoPago(p):null;const pg=g.pago||{};
  if(!p&&!pg.monto)return '';const m=pg.monto||(p&&p.monto),mo=pg.moneda||(p?monedaDe(p):'USD'),me=pg.medio||(p&&p.metodo)||'';
  return `<div class="gpg"><b>${esc(mo)} ${esc(n2(m))}</b>${me?' · '+esc(me):''} ${p?`<span class="tag ${estCls(e)}">${e==='pendiente'?'Pendiente de registro':e==='validado'?'Registrado contablemente':'Rechazado'}</span>`:'<span class="tag t-n">Pago sin registrar</span>'}</div>`}
function comentariosHtml(c){const L=(S.gestAll||S.gest).filter(g=>g.creditoId===c.id).sort((a,b)=>(b.en||gDay(b)).localeCompare(a.en||gDay(a))),act=L.filter(g=>!g.borrado),del=L.filter(g=>g.borrado),id=esc(c.id),can=S.canWrite&&(isCob()||isVal());
  return `<div class="cmh"><h4 style="margin:0">Comentarios</h4><div class="qa" style="margin:0">${can?`<button class="btn sm" data-ng="${id}">Anotar gestión</button>`:''}<button class="btn o sm" data-gpdf="${id}" ${act.length?'':'disabled'}>Exportar historial PDF</button></div></div>
   ${act.length?`<ul class="gcl">${act.map(g=>`<li class="gc${g.resultado==='Pago parcial'||g.resultado==='Pagó completo'?' pay':''}"><div class="gct"><span class="meta">${esc(dmy(gDay(g)))} / ${esc(g.tipo||'—')}${g.contacto===true?' · <span class="tag t-ok">Contacto: Sí</span>':g.contacto===false?' · <span class="tag t-n">Contacto: No</span>':''}</span>${canEditG(g)?`<span class="gca"><button class="btn o sm" data-ge="${esc(g.id)}">Editar</button><button class="btn red sm" data-gdel="${esc(g.id)}">Borrar</button></span>`:''}</div>
     <b class="gcr">${esc(g.resultado)}</b>${g.nota?`<p>${esc(limpiar(g.nota))}</p>`:''}${pagoTxt(g)}
     ${g.promesaFecha?`<div class="meta">Promesa: ${g.promesaMonto?esc(usd(g.promesaMonto))+' ':''}el ${esc(dmy(g.promesaFecha))}${g.promesaConceptos&&g.promesaConceptos.length?' · '+esc(g.promesaConceptos.join(', ').toLowerCase()):''}</div>`:''}
     ${g.proxGestion?`<div class="meta">Próxima gestión: ${esc(dmy(g.proxGestion))}</div>`:''}${g.minuta?`<div class="gmin"><b>Minuta del abogado</b>${esc(g.minuta)}</div>`:''}
     <div class="meta gby">Registró ${esc(nameOf(g.por))}${g.en?' · '+esc(dmy(localDay(g.en)))+' '+esc(localTime(g.en)):''}${g.editadoPor?' · Editó '+esc(nameOf(g.editadoPor))+' el '+esc(dmy(localDay(g.editadoEn)))+' '+esc(localTime(g.editadoEn)):''}${g.diasMora?' · '+esc(g.diasMora)+' días de mora':''}${g.auto?' · automática al registrar el pago':''}</div></li>`).join('')}</ul>`:'<p class="meta">Todavía no hay gestiones registradas.</p>'}
   ${del.length?`<details class="gdl"><summary class="meta">${del.length} ${del.length===1?'gestión borrada':'gestiones borradas'}</summary><ul>${del.map(g=>`<li class="meta">${esc(dmy(gDay(g)))} · ${esc(g.resultado)} · borró ${esc(nameOf(g.borradoPor))} el ${esc(dmy(localDay(g.borradoEn)))} ${esc(localTime(g.borradoEn))}${isVal()||S.super?` <button class="lnk" data-grest="${esc(g.id)}">Restaurar</button>`:''}</li>`).join('')}</ul></details>`:''}`}
function detalle(id,tab,bg){const c=S.cred.find(x=>x.id===id);if(!c)return;if(tab)S.xt=tab;else if(S.xid!==id)S.xt='cond';S.xid=id;(S.cons||(S.cons=new Set())).add(id);
  const r=fila2(c),k=r.k,ctc=contacto(c),can=S.canWrite&&(S.role==='cobranza'||S.role==='admin');
  const wa=waDe(ctc.tel),alt=ctc.gestor?c.telefono:c.telefono2,wa2=waDe(alt),ed=edad(c.nacimiento),nG=S.gest.filter(g=>g.creditoId===id).length;
  const resp=ctc.gestor?'Cobro especial · '+ctc.gestor:(c.analista?'Cobranza · '+c.analista:'Cliente directo');
  const body=`<div class="xh"><div class="xhc"><span class="lbl">Contacto para gestión</span><b>${esc(resp)} / ${ctc.tel?esc(ctc.tel):'sin teléfono'}</b><span class="xs">${ctc.gestor?'Intermediario de cobro especial. WhatsApp alternativo: el cliente'+(alt?' ('+esc(alt)+')':' (sin teléfono cargado)'):alt?'Teléfono alternativo: '+esc(alt):'Sin intermediario ni teléfono alternativo'}</span>
     <div class="xhb">${wa?`<a class="wab" href="https://wa.me/${esc(wa)}" target="_blank" rel="noopener">Abrir WhatsApp</a>`:''}${wa2?`<a class="wab" href="https://wa.me/${esc(wa2)}" target="_blank" rel="noopener">WhatsApp alternativo</a>`:''}${c.correo?`<a class="wab" href="mailto:${esc(c.correo)}">Correo</a>`:''}</div></div>
    <div class="xhi"><span class="xs">Cédula ${c.cedula?'V-'+esc(String(c.cedula).replace(/^[VvEeJj]-?/,'')):'sin cargar'}${ed?' / '+ed+' años':''}</span><span class="xs">${c.correo?esc(c.correo):'Sin correo'} / ${c.direccion?esc(c.direccion):'Dirección sin cargar'}</span><span class="xs">${esc(c.vehiculo||'')} ${esc(c.anio||'')} · ${esc(c.placa||'sin placa')} · Cartera ${esc(c.origen||'')} · <span class="tag ${k.cls}">${esc(k.est)}</span></span></div></div>
   <div class="xs2"><div><span>Deuda vencida</span><b class="num${r.venc>0.005?' red':''}">${esc(usd(r.venc))}</b></div><div><span>Deuda total</span><b class="num">${esc(usd(r.total))}</b></div><div><span>Próxima cuota</span><b class="num">${k.prox?esc(usd(k.mprox)):'—'}</b>${k.prox?`<small class="meta">${esc(dmy(k.prox))} · ${esc(rel(k.prox))}</small>`:''}</div>${can?`<div class="xa"><button class="btn sm" data-np="${esc(id)}">Registrar pago</button><button class="btn o sm" data-ng="${esc(id)}">Anotar gestión</button></div>`:''}</div>
   ${etapaHtml(c,k)}
   <div class="xt" role="tablist" aria-label="Expediente">${[['cond','Condiciones del contrato'],['bal','Balance financiero'],['com','Comentarios'+(nG?' · '+nG:'')]].map(([key,l])=>`<button role="tab" data-xt="${key}" aria-selected="${S.xt===key}" tabindex="${S.xt===key?0:-1}">${l}</button>`).join('')}</div>
   <div class="xp" role="tabpanel">${S.xt==='bal'?balanceHtml(c,k):S.xt==='com'?comentariosHtml(c):condHtml(c,k)}</div>`;
  const pb=$('panel').querySelector('.pb'),keep=$('sheet').classList.contains('on')&&S.panel==='x'&&pb?pb.scrollTop:null;
  if(bg)S.skipFocus=true;open(`${esc(c.cliente)}${c.ce?' <span class="tag ce">C.E</span>':''}${c.castigado?' <span class="tag t-n">Castigado</span>':''}`,body,isVal()?`<button class="btn o" data-ed="${esc(id)}">Editar crédito</button>`:puedeDatos()?`<button class="btn o" data-edd="${esc(id)}">Completar datos del cliente</button>`:'','wide');S.panel='x';
  if(keep!=null){const p2=$('panel').querySelector('.pb');if(p2)p2.scrollTop=keep}
  if(tab)setTimeout(()=>{const b=$('panel').querySelector(`[data-xt="${tab}"]`);b&&b.focus()},40);
}
/* ---- Anotar / editar gestión ---- */
const MONEDAS=['USD','USDT','Bolívares','Euros','Divisa en efectivo'],MEDIOS=['Zelle','Transferencia','Pago móvil','Binance / USDT','Efectivo','Otro'];
function formGestion(id,gid){const g=gid?(S.gestAll||S.gest).find(x=>x.id===gid):null;if(g)id=g.creditoId;const c=S.cred.find(x=>x.id===id)||cn(id);const k=c.id?calc(c):null;
  const pv=c.id&&k?preventiva(c,k):null,lg=c.id&&k?legal(c,k):null,r=c.id?fila2(c):null,desde=S.panel==='x'&&S.xid===id;let auto=g?g.nota||'':'';
  const pays=S.pagos.filter(p=>p.creditoId===id&&estadoPago(p)!=='rechazado'&&!p.historico).sort((a,b)=>(b.fecha||'').localeCompare(a.fecha||''));const pg=(g&&g.pago)||{};
  const body=`<p class="meta" style="margin:-6px 0 14px">${esc(c.cliente)}${r?' · <b style="color:var(--red)">Vencida '+esc(usd(r.venc))+'</b> / Total '+esc(usd(r.total)):''}${pv?' · alerta '+esc(pv.l.toLowerCase()):''}</p><form class="form" id="fg" novalidate>
   <div class="two"><div class="f"><label for="g_d">Fecha de gestión</label><input id="g_d" type="date" max="${today()}" value="${esc(g?gDay(g):today())}"></div>
    <fieldset class="f" style="border:0;padding:0;margin:0"><legend class="lb" style="padding:0;margin-bottom:6px;font-weight:700;font-size:14px">¿Hubo contacto?</legend><div class="radios"><label><input type="radio" name="g_k" value="1" ${g&&g.contacto===true?'checked':''}><span>Sí</span></label><label><input type="radio" name="g_k" value="0" ${g&&g.contacto===false?'checked':''}><span>No</span></label></div><span class="er" id="e_k" hidden>Indica si hubo contacto.</span></fieldset></div>
   <div class="two"><div class="f"><label for="g_t">Canal</label><select id="g_t">${CANALES.concat(g&&g.tipo&&!CANALES.includes(g.tipo)?[g.tipo]:[]).map(m=>`<option ${g&&g.tipo===m?'selected':''}>${esc(m)}</option>`).join('')}</select><span class="hint">Llamada, WhatsApp, visita o correo.</span></div>
    <div class="f"><label for="g_r">Resultado</label><select id="g_r" aria-describedby="e_r"><option value="">Elige el resultado</option>${RESULTADOS.map(m=>`<option ${g&&g.resultado===m?'selected':''}>${esc(m)}</option>`).join('')}</select><span class="er" id="e_r" hidden>Elige el resultado de la gestión.</span></div></div>
   <div class="two" id="payBox" hidden><div class="f"><label for="g_pm">Monto del pago</label><div class="money"><input id="g_pm" type="text" inputmode="decimal" placeholder="0,00" value="${pg.monto?esc(n2(pg.monto)):''}"></div><span class="er" id="e_pm" hidden>Indica el monto del pago.</span></div>
    <div class="f"><label for="g_pmo">Moneda</label><select id="g_pmo">${MONEDAS.map(m=>`<option ${pg.moneda===m?'selected':''}>${m}</option>`).join('')}</select></div>
    <div class="f"><label for="g_pme">Medio de pago</label><select id="g_pme">${MEDIOS.map(m=>`<option ${pg.medio===m?'selected':''}>${m}</option>`).join('')}</select><span class="hint">Zelle se registra como medio de pago.</span></div>
    <div class="f"><label for="g_pid">Pago registrado</label><select id="g_pid"><option value="">Sin vincular</option>${pays.map(p=>`<option value="${esc(p.id)}" ${g&&g.pagoId===p.id?'selected':''}>${esc(dm(p.fecha))} · ${esc(usd(p.monto))} · ${estadoPago(p)==='validado'?'registrado':'pendiente de registro'}</option>`).join('')}</select><span class="hint">Vincula el comentario al pago para ver su conciliación.</span></div></div>
   <div class="two" id="promBox" hidden><div class="f"><label for="g_f">Fecha prometida</label><input id="g_f" type="date" min="${today()}" value="${esc(g&&g.promesaFecha||'')}"><span class="er" id="e_f" hidden></span></div><div class="f"><label for="g_m">Monto comprometido</label><div class="money"><input id="g_m" type="text" inputmode="decimal" placeholder="0,00" value="${g&&g.promesaMonto?esc(n2(g.promesaMonto)):''}"></div><span class="er" id="e_m" hidden>Indica el monto comprometido.</span></div><fieldset class="f" style="border:0;padding:0;margin:0;grid-column:1/-1"><legend style="padding:0;margin-bottom:6px;font-weight:700;font-size:14px">Conceptos que cubrirá</legend><div class="radios">${['Mora','Cuota vencida','Cuota próxima','Otros gastos'].map(m=>`<label><input type="checkbox" name="g_c" value="${m}" ${g&&(g.promesaConceptos||[]).includes(m)?'checked':''}><span>${m}</span></label>`).join('')}</div><span class="er" id="e_c" hidden>Marca al menos un concepto.</span></fieldset></div>
   <div class="f"><label for="g_n">Comentario completo</label><textarea id="g_n" rows="3" placeholder="Elige un resultado para ver la nota sugerida">${esc(g?g.nota||'':'')}</textarea><span class="hint">La nota sugerida se puede editar.</span></div>
   <div class="f"><label for="g_p">Próxima gestión</label><input id="g_p" type="date" min="${today()}" value="${esc(g&&g.proxGestion||addDays(today(),c.id?freqDe(c):3))}"><span class="er" id="e_p" hidden>Indica la fecha de la próxima gestión.</span></div>
   ${lg||(g&&g.minuta)?`<div class="f"><label for="g_mi">Minuta del abogado <span class="hint">(visible porque el caso está en gestión legal)</span></label><textarea id="g_mi" rows="2">${esc(g&&g.minuta||'')}</textarea></div>`:''}
   <p class="hint" style="margin:0">Anotar un pago aquí no cambia el saldo: el pago se registra aparte y lo concilia Administración. La promesa no cambia la fecha de cobro, la tasa ni los saldos.</p></form>`;
  open(g?'Editar gestión':'Anotar gestión',body,`<button class="btn o" type="button" ${desde?`data-xback="${esc(id)}"`:'data-close'}>Cancelar</button><button class="btn" type="submit" form="fg" id="g_s">${g?'Guardar cambios':'Guardar gestión'}</button>`);
  const sync=()=>{const v=$('g_r').value;$('promBox').hidden=v!=='Promesa de pago';$('payBox').hidden=!(v==='Pago parcial'||v==='Pagó completo');if(v)$('e_r').hidden=true;const n=$('g_n');if(v&&(n.value.trim()===''||n.value===auto)){auto=NOTAS[v]||'';n.value=auto}};
  $('g_r').onchange=sync;sync();
  document.querySelectorAll('input[name=g_k]').forEach(x=>x.onchange=()=>{$('e_k').hidden=true;if(x.value==='0'&&!$('g_r').value){$('g_r').value='No contesta';sync()}});
  $('fg').onsubmit=async e=>{e.preventDefault();const kk=document.querySelector('input[name=g_k]:checked'),res=$('g_r').value;
    if(!kk){$('e_k').hidden=false;document.querySelector('input[name=g_k]').focus();return}
    if(!res){$('e_r').hidden=false;$('g_r').setAttribute('aria-invalid','true');$('g_r').focus();return}
    const pf=$('g_f').value,pm=parseMonto($('g_m').value),esPago=res==='Pago parcial'||res==='Pagó completo',pgm=parseMonto($('g_pm').value);
    if(res==='Promesa de pago'){if(!pf){$('e_f').hidden=false;$('e_f').textContent='Indica para cuándo se comprometió a pagar.';$('g_f').setAttribute('aria-invalid','true');$('g_f').focus();return}if(!(pm>0)){$('e_m').hidden=false;$('g_m').setAttribute('aria-invalid','true');$('g_m').focus();return}if(!document.querySelector('input[name=g_c]:checked')){$('e_c').hidden=false;return}}
    if(esPago&&!(pgm>0)){$('e_pm').hidden=false;$('g_pm').setAttribute('aria-invalid','true');$('g_pm').focus();return}
    if(res!=='Pagó completo'&&!$('g_p').value){$('e_p').hidden=false;$('g_p').setAttribute('aria-invalid','true');$('g_p').focus();return}
    $('g_s').disabled=true;const fd=$('g_d').value&&$('g_d').value<=today()?$('g_d').value:today();
    const o={tipo:$('g_t').value,contacto:kk.value==='1',resultado:res,promesaFecha:res==='Promesa de pago'?pf:'',promesaMonto:res==='Promesa de pago'?pm:0,promesaConceptos:res==='Promesa de pago'?[...document.querySelectorAll('input[name=g_c]:checked')].map(x=>x.value):[],
      pago:esPago?{monto:pgm,moneda:$('g_pmo').value,medio:$('g_pme').value}:null,pagoId:esPago?$('g_pid').value||'':'',nota:$('g_n').value.trim(),proxGestion:res==='Pagó completo'?($('g_p').value||''):$('g_p').value,minuta:$('g_mi')?$('g_mi').value.trim():(g&&g.minuta)||'',fecha:fd};
    try{if(g){await db.doc('gestiones/'+g.id).update({...o,editadoPor:S.uid,editadoEn:nowIso(),ediciones:[...(g.ediciones||[]),{por:S.uid,en:nowIso()}]})}
      else await db.collection('gestiones').add({creditoId:id,...o,vencido:k?Math.round(k.venc*100)/100:0,diasMora:k&&k.venc>0.005&&k.desde?-daysTo(k.desde):0,alerta:pv?pv.l:'',por:S.uid,en:nowIso()});
      toast(g?'Gestión actualizada.':'Gestión guardada.');if(desde)detalle(id,'com');else close()}catch(er){$('g_s').disabled=false;toast('No se pudo guardar la gestión. Inténtalo de nuevo.')}};
}
async function borrarGestion(gid){const g=(S.gestAll||S.gest).find(x=>x.id===gid);if(!g)return;
  try{await db.doc('gestiones/'+gid).update({borrado:true,borradoPor:S.uid,borradoEn:nowIso()});if(S.panel==='x'&&S.xid===g.creditoId)detalle(g.creditoId,'com');
    toast('Gestión borrada. Queda registro de quién la borró.','Deshacer',async()=>{await db.doc('gestiones/'+gid).update({borrado:false,restauradoPor:S.uid,restauradoEn:nowIso()});if(S.panel==='x'&&S.xid===g.creditoId)detalle(g.creditoId,'com')})}catch(er){toast('No se pudo borrar la gestión.')}}
async function gestPdf(id){const c=S.cred.find(x=>x.id===id);if(!c)return;if(!window.PDFLib){toast('No cargó el generador de PDF. Recarga la página.');return}
  const L=S.gest.filter(g=>g.creditoId===id).sort((a,b)=>(b.en||gDay(b)).localeCompare(a.en||gDay(a)));const {PDFDocument,StandardFonts,rgb}=PDFLib;
  const doc=await PDFDocument.create(),f=await doc.embedFont(StandardFonts.Helvetica),fb=await doc.embedFont(StandardFonts.HelveticaBold);const W=595,H=842,M=48,navy=rgb(25/255,25/255,91/255),mute=rgb(.34,.36,.49),blue=rgb(0,71/255,1);
  let pg=doc.addPage([W,H]),y=H-M;const np=()=>{pg=doc.addPage([W,H]);y=H-M};
  const wrap=(t,font,sz,w)=>{const out=[];String(t||'').split(/\n/).forEach(par=>{let line='';par.split(/\s+/).forEach(wd=>{const tt=line?line+' '+wd:wd;if(font.widthOfTextAtSize(pdfSafe(tt),sz)>w&&line){out.push(line);line=wd}else line=tt});out.push(line)});return out};
  const txt=(t,{font=f,sz=10,col=navy,x=M,w=W-2*M,gap=3}={})=>{for(const ln of wrap(t,font,sz,w)){if(y<M+sz){np()}pg.drawText(pdfSafe(ln),{x,y:y-sz,size:sz,font,color:col});y-=sz+gap}};
  txt('LLÉVATELO · Centro de Gestión',{font:fb,sz:9,col:blue});y-=4;txt('Historial de gestiones',{font:fb,sz:20});y-=2;
  txt(`${c.cliente||''}${c.cedula?' · CI '+c.cedula:''} · ${c.vehiculo||''} ${c.anio||''} · ${c.placa||'sin placa'} · Cartera ${c.origen||''}`,{sz:10,col:mute});
  txt(`Generado el ${dmy(today())} a las ${localTime(nowIso())} por ${nameOf(S.uid)} · ${L.length} ${L.length===1?'gestión':'gestiones'}`,{sz:9,col:mute});y-=10;
  L.forEach(g=>{if(y<M+90)np();pg.drawLine({start:{x:M,y},end:{x:W-M,y},thickness:.6,color:rgb(.89,.9,.94)});y-=10;
    txt(`${dmy(gDay(g))} / ${g.tipo||'—'}${g.contacto===true?' · Contacto: Sí':g.contacto===false?' · Contacto: No':''}`,{sz:9,col:mute});txt(g.resultado||'',{font:fb,sz:12});if(g.nota)txt(limpiar(g.nota),{sz:10});
    const p=g.pagoId?S.pagos.find(x=>x.id===g.pagoId):null,pgx=g.pago||{};if(pgx.monto||p)txt(`Pago: ${pgx.moneda||'USD'} ${n2(pgx.monto||(p&&p.monto))}${pgx.medio?' · '+pgx.medio:''}${p?' · '+(estadoPago(p)==='validado'?'conciliado':estadoPago(p)==='pendiente'?'por conciliar':'rechazado'):' · sin registrar'}`,{sz:10});
    if(g.promesaFecha)txt(`Promesa: ${g.promesaMonto?usd(g.promesaMonto)+' ':''}el ${dmy(g.promesaFecha)}`,{sz:10});if(g.proxGestion)txt('Próxima gestión: '+dmy(g.proxGestion),{sz:10});if(g.minuta)txt('Minuta del abogado: '+g.minuta,{sz:10});
    txt(`Registró ${nameOf(g.por)}${g.en?' · '+dmy(localDay(g.en))+' '+localTime(g.en):''}${g.editadoPor?' · Editó '+nameOf(g.editadoPor)+' el '+dmy(localDay(g.editadoEn)):''}`,{sz:8,col:mute});y-=8});
  try{await downloads.save({filename:'Historial_gestiones_'+(c.cliente||'cliente').replace(/\s+/g,'_')+'_'+today()+'.pdf',data:new Blob([await doc.save()],{type:'application/pdf'})});toast('PDF descargado.')}catch(er){if(er.code!=='declined')toast('No se pudo generar el PDF.')}}
/* ---- Reporte diario: selección de destinatarios ---- */
function correosConocidos(){const s=new Set();Object.values(S.repDest||{}).forEach(v=>{if(typeof v==='string')v.split(/[,;\s]+/).forEach(x=>{if(/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x))s.add(x.toLowerCase())})});S.perfiles.forEach(p=>{if(p.activo!==false&&/@/.test(p.id))s.add(p.id.toLowerCase())});JSON.parse(localStorage.getItem('cyc_dd')||'[]').forEach(x=>s.add(x));return [...s].sort()}
function formDiario(enviar){const sel=new Set(JSON.parse(localStorage.getItem('cyc_dd')||'[]')),L=correosConocidos();
  open('Reporte diario de cobranzas',`<p class="meta" style="margin:-6px 0 14px">Reporte de gestión del ${esc(dmy(today()))}. Elige uno o varios correos.</p><form class="form" id="fdd" novalidate><div class="radios col">${L.map(x=>`<label><input type="checkbox" name="dd" value="${esc(x)}" ${sel.has(x)?'checked':''}><span>${esc(x)}${S.names[x]?' · '+esc(S.names[x]):''}</span></label>`).join('')||'<p class="meta">No hay correos guardados todavía.</p>'}</div>
   <div class="f"><label for="dd_o">Otros correos</label><input id="dd_o" type="text" placeholder="nombre@llevatelo.com.ve, otro@llevatelo.com.ve"><span class="er" id="e_dd" hidden></span></div></form>`,
   `<button class="btn o" type="button" data-close>Cancelar</button><button class="btn o" type="button" id="dd_g">Guardar selección</button><button class="btn" type="submit" form="fdd">Enviar reporte</button>`);
  const leer=()=>{const o=$('dd_o').value.split(/[,;\s]+/).filter(Boolean).map(x=>x.toLowerCase());if(o.some(x=>!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x))){$('e_dd').hidden=false;$('e_dd').textContent='Revisa los correos: hay uno que no es válido.';return null}
    const l=[...new Set([...document.querySelectorAll('input[name=dd]:checked')].map(x=>x.value).concat(o))];if(!l.length){$('e_dd').hidden=false;$('e_dd').textContent='Elige al menos un correo.';return null}try{localStorage.setItem('cyc_dd',JSON.stringify(l))}catch{}return l};
  $('dd_g').onclick=()=>{if(leer()){close();toast('Destinatarios guardados.');render()}};
  $('fdd').onsubmit=async e=>{e.preventDefault();const l=leer();if(!l)return;close();await enviarDiario(l)}}
async function enviarDiario(l){l=l||JSON.parse(localStorage.getItem('cyc_dd')||'[]');if(!l.length){formDiario(true);return}const d0=S.rDesde,h0=S.rHasta;S.rDesde=S.rHasta=today();const rd=S.repDest;S.repDest={...(rd||{}),gestion:l.join(', ')};try{await repMail('gestion')}finally{S.rDesde=d0;S.rHasta=h0;S.repDest=rd;render()}}

function names(){S.names={};S.perfiles.forEach(p=>S.names[p.id]=p.nombre||p.id);}
async function autoSeed(){if(!S.super||!S.loaded||S.importing||!S.seedJson)return;S.importing=true;try{const sid=S.seedId;await importar(new Blob([S.seedJson]),true);await fs.collection(PFX+'config').doc(sid).delete();S.importing=false}catch(e){S.importing=false}}
function startData(){
  started=true;
  const timer=setTimeout(()=>{if(started&&!S.loaded&&!['solicitudes','aml','tareas-credito'].includes(S.tab))$('main').innerHTML='<div class="empty"><b>Sin conexión todavía</b>No se pudo conectar con la base de datos. La app sigue intentando; revisa tu internet.</div>'},10000);
  let got=0;const N=soloLim()?(S.mods.includes('cumplimiento')?2:1):S.super?10:8;const done=()=>{if(++got>=N&&!S.loaded){S.loaded=true;clearTimeout(timer)}};
  let rt=0;const sched=()=>{S.ver=(S.ver||0)+1;cancelAnimationFrame(rt);rt=requestAnimationFrame(()=>{names();render();if(S.panel==='x'&&S.xid&&$('sheet').classList.contains('on')&&!$('panel').contains(document.activeElement&&document.activeElement.matches('input,textarea,select')?document.activeElement:null))detalle(S.xid,null,true);autoSeed()})};
  const sub=(col,fn)=>{let first=true;db.collection(col).onSnapshot(s=>{fn(s.docs.map(d=>({id:d.id,...d.data()})));if(first){first=false;done()}sched()},err=>{if(first){first=false;done()}console.error(col,err);toast('Sin permiso para leer '+col+'.');sched()})};
  if(!S.super&&S.mods.length===1&&S.mods[0]==='credito'){S.loaded=true;clearTimeout(timer);render();return}
  if(EXCEP[S.uid]&&S.mods.every(m=>m==='alquiler')){S.loaded=true;clearTimeout(timer);render();return}
  if(soloLim()){if(S.mods.includes('cumplimiento'))sub('analisis',a=>S.an=a);sub('perfiles',a=>S.perfiles=a);render();return}
  sub('creditos',a=>S.cred=a);sub('pagos',a=>S.pagos=a);sub('validaciones',a=>{S.val={};a.forEach(v=>S.val[v.id]=v)});sub('gestiones',a=>{S.gestAll=a;S.gest=a.filter(g=>!g.borrado)});sub('reportes',a=>{S.reps={};a.forEach(v=>S.reps[v.id]=v)});sub('scores',a=>{S.scores={};a.forEach(v=>S.scores[v.id]=v)});if(seeAnalisis())sub('analisis',a=>S.an=a);
  if(canFin())db.collection('fin').onSnapshot(qs=>{const o={};qs.docs.forEach(d=>o[d.id]={id:d.id,...d.data()});S.fin=o;if(window.ALQ&&o.principal){const V=FIN.raw('principal');if(V)ALQ.sincronizar(firebase,V,o.principal.en||'',S.uid)}if(window.ALQ&&o.resultados&&o.caja){const R=FIN.raw('resultados'),K=FIN.raw('caja');if(R&&K)ALQ.partidas(firebase,R,K,o.resultados.en||'',S.uid)}sched()},err=>console.warn('fin',err));
  sub('perfiles',a=>S.perfiles=a);sub('config',a=>{S.mora=(a.find(x=>x.id==='mora')||{});S.driveCfg=(a.find(x=>x.id==='drive')||null);S.cobCfg=(a.find(x=>x.id==='cobranza')||{});S.repDest=(a.find(x=>x.id==='reportes')||{});S.acredLink=((a.find(x=>x.id==='acredita')||{}).link)||'';S.cfgRec=+((a.find(x=>x.id==='recibos')||{}).ultimo||0);const sd=a.filter(x=>/^(seed|patch)/.test(x.id)&&x.json).sort((x,y)=>((x.id==='seed'?'0':'1')+x.id).localeCompare((y.id==='seed'?'0':'1')+y.id))[0];S.seedJson=sd&&sd.json||null;S.seedId=sd&&sd.id;const gs=a.find(x=>x.id==='gestores');let gl=gs&&gs.lista;if(!gl&&gs&&gs.json){try{gl=JSON.parse(gs.json)}catch(e){}}S.gestores=gl||S.gestores||{Mariel:'',Jorge:'',Juan:''}});if(S.super){sub('solicitudes',a=>S.solicitudes=a);sub('dispositivos',a=>S.devs=a)}
  render();
}

/* ===== Finanzas · espejo de los estados financieros del Drive de Llévatelo =====
   Fuente: Google Sheet "LLEVATELO". Un script de Google copia cada
   10 minutos las pestañas PRINCIPAL, RESULTADOS y CAJA Y BANCO a Firestore (cyc_fin/*), tal como se ven.
   Aquí se leen y se presentan como estados financieros (presentación según NIIF para las PYMES):
   estado de situación financiera, estado de resultados, balance de comprobación y flujo de efectivo. */
const FIN={
  num(s){s=String(s==null?'':s).trim();if(!s)return null;s=s.replace(/[$€\s]/g,'');const neg=/^\(.*\)$/.test(s)||/^-/.test(s);s=s.replace(/[()-]/g,'');if(!s)return 0;
    if(!/\d/.test(s))return null;if(s.includes(',')&&s.includes('.')){s=s.lastIndexOf(',')>s.lastIndexOf('.')?s.replace(/\./g,'').replace(',','.'):s.replace(/,/g,'')}else if(s.includes(','))s=s.replace(',','.');else if(/^\d{1,3}(\.\d{3})+$/.test(s))s=s.replace(/\./g,'');
    const n=parseFloat(s);return isFinite(n)?(neg?-n:n):null},
  money(s){return /[$€]|^\(?-?[\d.,]+\)?$/.test(String(s||'').trim())?FIN.num(s):null},
  norm(s){return String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').trim().toUpperCase()},
  date(s){s=String(s||'').trim();let m=s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);if(m)return m[3]+'-'+String(m[2]).padStart(2,'0')+'-'+String(m[1]).padStart(2,'0');
    if(/^\d{5}$/.test(s)){const d=new Date(Date.UTC(1899,11,30)+(+s)*864e5);return d.toISOString().slice(0,10)}return null},
  title(s){s=String(s||'').replace(/\s+/g,' ').trim();if(!s)return '';const lo=(s.match(/[a-záéíóúñ]/g)||[]).length,up=(s.match(/[A-ZÁÉÍÓÚÑ]/g)||[]).length;if(lo*3>up)return s;return s.toLowerCase().replace(/(^|[\s(/-])([a-záéíóúñ])/g,(a,b,c)=>b+c.toUpperCase()).replace(/\b(De|Del|La|Las|Los|Y|E|En|A|Para|Por|Con|Al)\b/g,w=>w.toLowerCase()).replace(/\b(Ce|Gps|Sapi|Bofa|Llc|Usdt|Ccs|Cxc|Cxp|Islr|Sso|Faov|Tdc|Bs|Bcv)\b/gi,w=>w.toUpperCase()).replace(/^./,c=>c.toUpperCase())},
  cta(n){const N=FIN.norm(n);if(/MEGA MILENIUM/.test(N))return 'Mega Milenium Cars · BofA';if(/BANK OF AMERICA|BOFA/.test(N))return 'Bank of America · Llévatelo';if(/CHASE/.test(N))return 'JP Morgan Chase';if(/TESORERIA VEGAS/.test(N))return 'Tesorería Vegas Cars';if(/BINANCE/.test(N))return 'Binance';if(/CAJA CHICA DOLAR|EFECTIVO DOLAR/.test(N))return 'Efectivo en dólares';if(/MASTERCARD|TARJETA DE CREDITO/.test(N))return 'Tarjeta de crédito Mastercard 5212';if(/INVERSION INICIAL/.test(N))return 'Disponibilidad de inversión inicial';if(/BANESCO/.test(N))return 'Banesco (bolívares)';if(/CAJA EUROS/.test(N))return 'Caja en euros';if(/EFECTIVO EUROS/.test(N))return 'Efectivo en euros';return FIN.title(n)},
  year(s){return /^\d\.\d{3}$/.test(String(s).trim())?String(s).trim().replace('.',''):String(s||'').trim()},
  raw(k){const d=S.fin&&S.fin[k];if(!d||!d.json)return null;if(d._v)return d._v;try{d._v=JSON.parse(d.json)}catch(e){d._v=null}return d._v},
  memo(k,fn){const d=S.fin&&S.fin[k];const key=d?(d.en||'')+(d.json||'').length:'';FIN._m=FIN._m||{};if(FIN._m[k]&&FIN._m[k].key===key)return FIN._m[k].v;const v=fn();FIN._m[k]={key,v};return v},
  f(v){if(v==null||!isFinite(v))return '—';if(Math.abs(v)<0.005)return '–';return v<0?'('+usd(-v)+')':usd(v)},
  MES:['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre']
};

/* ---------- Estado de situación financiera (pestaña PRINCIPAL) ---------- */
const FIN_SEC=[[/^(CAJAS Y BANCOS|DISPONIBLE)$/,'caja'],[/^VENTAS A CREDITO POR COBRAR/,'cxc'],[/^CARTERA COMPRADA$/,'cartera'],[/^ANTICIPOS PARA ADQUISICION/,'antveh'],[/^ANTICIPOS$/,'anticipos'],
  [/^OTRAS CUENTAS POR COBRAR/,'otras'],[/^ACTUALMENTE EN SERVICIO/,'servicio'],[/^ACTIVOS?( FIJOS)? INTANGIBLES?$/,'intang'],[/^ACTIVOS$/,'ppe'],[/^INVENTARIO EN REACONDICIONAM/,'reac'],[/^INVENTARIO LISTO/,'listo'],[/^INVENTARIO EN TRANSITO/,'trans'],
  [/^INVENTARIO DE RETAIL$/,'retail'],[/^EN REVISION PARA LA COMPRA/,'rev'],[/^CUENTAS POR PAGAR$/,'cxp'],[/^CAPITAL$/,'capital']];
function finBalance(){const V=FIN.raw('principal');if(!V)return null;return FIN.memo('bal',()=>{
  const g=(r,c)=>(V[r]&&V[r][c]!=null?String(V[r][c]):'').trim();const it={},tot={};let sec=null;
  const fecha=FIN.date(g(1,9))||null;
  tot.circulante=FIN.num(g(6,2));tot.porPagar=FIN.num(g(6,5));tot.ejercicio=FIN.num(g(6,8));
  for(let r=0;r<V.length;r++){
    const texts=[1,2,3,4].map(c=>g(r,c)).filter(Boolean),head=FIN.norm(texts[0]||''),v=FIN.money(g(r,9));
    if(/^TOTAL A FAVOR/.test(head)){tot.activo=v;continue}
    if(/^DEBEMOS/.test(head)){tot.pasivoCapital=FIN.num(g(r,6));continue}
    if(/^TOTAL CAPITAL/.test(head)){tot.capital=v;continue}
    if(/^TOTAL CUENTAS POR PAGAR/.test(head)){tot.cxp=v;continue}
    if(/^TOTAL/.test(head))continue;
    const hit=FIN_SEC.find(([re])=>re.test(head));
    if(hit&&(v==null||hit[1]==='caja'||texts.length===1&&!(hit[1]==='retail'&&g(r,2)))){if(!(hit[1]==='retail'&&v!=null&&g(r,2))){sec=hit[1];continue}}
    if(!sec||v==null||Math.abs(v)<0.005)continue;
    if(/^(CLIENTE|MARCA|FECHA|EMPLEADO$)/.test(FIN.norm(g(r,2)))&&!/EMPLEADO/.test(FIN.norm(g(r,2))))continue;
    let n,d;
    if(['reac','listo','trans','rev','antveh'].includes(sec)){{let mk=FIN.date(g(r,2))?'':g(r,2),br=g(r,3)||mk,mo=g(r,4),yr=FIN.year(g(r,5));if(br&&FIN.norm(mo).startsWith(FIN.norm(br)))br='';if(yr&&FIN.norm(mo).includes(yr))yr='';n=[br,mo,yr].filter(Boolean).map(FIN.title).join(' ')}if(!n)n=FIN.title(g(r,2));d=[FIN.date(g(r,2))?dmy(FIN.date(g(r,2))):'',g(r,6)].filter(Boolean).join(' · ')}
    else{n=FIN.title(g(r,2)||g(r,3));const ex=[3,4,5,6].map(c=>g(r,c)).filter(x=>x&&!/[$€]/.test(x)&&!/^CANTIDAD DE/i.test(x)).map(FIN.year);d=ex.join(' · ')}
    if(sec==='caja'||/MASTERCARD/.test(FIN.norm(n)))n=FIN.cta(n);(it[sec]=it[sec]||[]).push({n,d,v});
  }
  if(it.ppe){const re=/INTANGIBL|MARCA|SOFTWARE|LICENCIA|PLATAFORMA|DESARROLLO|PROGRAMA/;it.intang=(it.intang||[]).concat(it.ppe.filter(x=>re.test(FIN.norm(x.n))));it.ppe=it.ppe.filter(x=>!re.test(FIN.norm(x.n)))}
  const S_=k=>(it[k]||[]).reduce((s,x)=>s+x.v,0);
  const grupos={
    efectivo:{l:'Efectivo y equivalentes de efectivo',k:['caja']},
    cxc:{l:'Cuentas por cobrar por ventas a crédito (Llévatelo)',k:['cxc']},
    cartera:{l:'Cartera de créditos adquirida a Vegas Cars',k:['cartera']},
    otras:{l:'Otras cuentas por cobrar',k:['otras','servicio']},
    anticipos:{l:'Anticipos a proveedores',k:['anticipos','antveh']},
    inventario:{l:'Inventario de vehículos',k:['reac','listo','trans','rev']},
    retail:{l:'Inventario de mercancía (retail)',k:['retail']},
    ppe:{l:'Propiedad, planta y equipo',k:['ppe']},
    intang:{l:'Activos intangibles',k:['intang']},
    cxp:{l:'Cuentas por pagar comerciales y otras',k:['cxp']},
    aportes:{l:'Aportes de los socios',k:['capital']}};
  Object.values(grupos).forEach(G=>{G.items=G.k.flatMap(k=>(it[k]||[]).map(x=>({...x,s:k})));G.v=G.items.reduce((s,x)=>s+x.v,0)});
  const sub={reac:'En reacondicionamiento',listo:'Listo para la venta',trans:'En tránsito',rev:'Vehículo en revisión para la compra (ajuste contable)',caja:'',cxc:'',cartera:'',otras:'',servicio:'En servicio, por cobrar al costo',anticipos:'',antveh:'Anticipos para adquisición de vehículos',ppe:'',intang:'',cxp:'',capital:'',retail:''};
  const AC=['efectivo','cxc','cartera','otras','anticipos','inventario','retail'].reduce((s,k)=>s+grupos[k].v,0),ANC=grupos.ppe.v+grupos.intang.v;let A=AC+ANC;if(tot.activo!=null&&Math.abs(tot.activo-A)<0.05)A=tot.activo;
  const P=grupos.cxp.v,K=grupos.aportes.v;let RA=A-P-K;if(tot.ejercicio!=null&&Math.abs(tot.ejercicio-RA)<0.05)RA=tot.ejercicio;
  return {fecha,grupos,sub,AC,ANC,A,P,K,RA,tot,it};
})}

/* ---------- Libro de ingresos y gastos (pestaña RESULTADOS) ---------- */
const FIN_GASTO={NOMINA:'sueldos',SSO:'aportes',FAOV:'aportes',PAP:'aportes',INCES:'aportes',LIQ:'aportes',LIQUIDACION:'aportes',
  GA:'admin',GAV:'admin',GV:'vehiculos',GOP:'operativos',GOL:'operativos',GG:'operativos',FLETE:'operativos',TRASLADO:'operativos',TRAS:'operativos',VIATICOS:'operativos',
  MARKETING:'mercadeo',INVERSION:'inicio','GASTOS DE INICIO':'inicio',COMISION:'financieros',ISLR:'impuestos',IVA:'impuestos',GI:'impuestos',DC:'cambiario'};
const FIN_ING_L={ventas:'Venta de vehículos',intereses:'Intereses y mora del financiamiento',comisiones:'Comisiones y cargos por originación',gadm:'Cargos administrativos mensuales',servicios:'Seguros, GPS y asistencia cobrados',otros:'Otros ingresos'};
const FIN_GAS_L={sueldos:'Sueldos y salarios',aportes:'Aportes, prestaciones y liquidaciones',admin:'Gastos de administración y ventas',vehiculos:'Gastos de vehículos',operativos:'Gastos operativos, logística y viáticos',mercadeo:'Publicidad y mercadeo',inicio:'Gastos de inicio de operaciones',otros:'Otros gastos'};
function finIngCat(code,desc){const d=FIN.norm(desc);
  if(/MENSUAL/.test(d)&&/GASTO/.test(d))return 'gadm';if(/GPS|SEGURO|POLIZA|GRUA|GRUERO|ASISTENCIA/.test(d))return 'servicios';if(/COMISI/.test(d))return 'comisiones';
  if(/GASTOS? ADMINISTRATIVO/.test(d))return 'comisiones';if(/INTERES|MORA|CUOTA/.test(d))return 'intereses';if(/REINTEGRO|RENTEGRO/.test(d))return 'otros';
  return code==='I'?'intereses':code==='OI'?'gadm':code==='GAI'?'comisiones':'otros'}
function finLibro(){const V=FIN.raw('resultados');if(!V)return null;return FIN.memo('libro',()=>{
  const g=(r,c)=>(V[r]&&V[r][c]!=null?String(V[r][c]):'').trim();const ing=[],egr=[],tot={};let mode='ing',last=null;
  for(let r=0;r<V.length;r++){const h=FIN.norm(g(r,1));
    if(h==='TOTAL AUMENTOS'){tot.ventas=FIN.num(g(r,6));tot.costo=FIN.num(g(r,7));tot.utilidad=FIN.num(g(r,10));continue}
    if(h==='PAGOS DEL DIA'){mode='egr';continue}
    if(h==='TOTAL POR PAGAR'){tot.gastos=FIN.num(g(r,12));mode='fin';continue}
    if(FIN.norm(g(r,2))==='TOTAL'&&mode==='fin'){tot.resultado=FIN.num(g(r,10));tot.fecha=FIN.date(g(r,5));continue}
    if(mode==='ing'){const f=FIN.date(g(r,1)),code=FIN.norm(g(r,2));if(f)last=f;
      if(code==='VENTA'){const pv=FIN.num(g(r,6))||0,co=FIN.num(g(r,7))||0,gps=FIN.num(g(r,8))||0,gr=FIN.num(g(r,9))||0;if(!pv&&!co)continue;ing.push({f:f||last,tipo:'venta',ref:g(r,3),d:g(r,4),pv,co,gps,gr,v:FIN.num(g(r,10))||0})}
      else if(f&&code){const v=FIN.num(g(r,10));if(v==null||Math.abs(v)<0.005)continue;ing.push({f,tipo:finIngCat(code,g(r,4)),code,ref:g(r,3),d:g(r,4),cli:g(r,6),v})}}
    else if(mode==='egr'){const f=FIN.date(g(r,1)),code=FIN.norm(g(r,2)),v=FIN.num(g(r,12));if(!f||v==null||Math.abs(v)<0.005||!code)continue;egr.push({f,code,cat:FIN_GASTO[code]||(code==='COMISION BANCARIA'?'financieros':'otros'),d:g(r,3),v})}}
  const meses=[...new Set([...ing,...egr].map(x=>(x.f||'').slice(0,7)).filter(Boolean))].sort();
  const per=m=>{const I=ing.filter(x=>(x.f||'').slice(0,7)===m||m==='*'),E=egr.filter(x=>(x.f||'').slice(0,7)===m||m==='*');const o={};
    Object.keys(FIN_ING_L).forEach(k=>o['i_'+k]=0);I.forEach(x=>{if(x.tipo==='venta'){o.i_ventas+=x.pv;o.c_veh=(o.c_veh||0)+x.co;o.c_gps=(o.c_gps||0)+x.gps+x.gr}else o['i_'+x.tipo]=(o['i_'+x.tipo]||0)+x.v});
    o.c_veh=o.c_veh||0;o.c_gps=o.c_gps||0;Object.keys(FIN_GAS_L).forEach(k=>o['g_'+k]=0);o.g_financieros=0;o.g_impuestos=0;o.g_cambiario=0;E.forEach(x=>o['g_'+x.cat]=(o['g_'+x.cat]||0)+x.v);
    o.ingresos=Object.keys(FIN_ING_L).reduce((s,k)=>s+o['i_'+k],0);o.costo=o.c_veh+o.c_gps;o.bruta=o.ingresos-o.costo;
    o.gop=Object.keys(FIN_GAS_L).reduce((s,k)=>s+o['g_'+k],0);o.operacion=o.bruta-o.gop;o.antes=o.operacion-o.g_financieros-o.g_cambiario;o.resultado=o.antes-o.g_impuestos;return o};
  const M={};meses.forEach(m=>M[m]=per(m));const T=per('*');
  return {ing,egr,meses,M,T,tot};
})}

/* ---------- Caja y bancos (pestaña CAJA Y BANCO) ---------- */
const FIN_FLU={
  transfer:/FONDEO|TRANSFERENCIA ENTRE|ABONO DE TARJETA|PAGO DE TARJETA|RECIBIDO DE LA W[H]?ALLET|ENVIADO A BINANCE|TRASPASO/,
  aportes:/INVERSION INICIAL|POR PAGAR A LUIS|APORTE DE SOCIO|PRESTAMO|INICIO \(POR PAGAR/,
  devoluciones:/DEVOLUCION|REINTEGRO|DEVOLVIERON/,
  otros_in:/\bBONO REGALO\b/,
  vehiculos:/GUAZI|COMPRA DE VEHICULO|COMPRA DEL VEHICULO|ABONO CUENTAS POR PAGAR|CORREDOR AUTOS|YILANQUNCHE|MAQUINA AUTOS|PAGO DE VEHICULO|BERA CABUDARE/,
  nomina:/NOMINA|SUELDO|CESTA ?TICKET|\bGASTOS ?N\b|PARTIDA N\b|LIQUIDACION|\bBONO\b|QUINCENA/,
  mercadeo:/MARKETING|\bMETA\b|FACEBK|HUBSPOT|AMAZON|PUBLICIDAD/,
  servicios:/SOFTWARE|OPENAI|CHATGPT|ODOO|DIDIT|ILOVE ?PDF|ZAPSIGN|INFOMANIAK|HOSTINGER|BUBBLE|HONORARIO|CONTAB|TICZ|LICENCIA|CONSULT|3MIT|ABOGADO|NOTARI|SERVICIOS|GASTOS ADMINISTRATIVOS/};
function finFluCat(m){const N=FIN.norm(m.d);if(FIN_FLU.transfer.test(N))return 'transfer';if(FIN_FLU.aportes.test(N))return 'aportes';if(FIN_FLU.devoluciones.test(N))return 'devoluciones';
  if(m.i>0&&!m.e)return FIN_FLU.otros_in.test(N)?'otros_op':'clientes';
  for(const k of ['vehiculos','nomina','mercadeo','servicios'])if(FIN_FLU[k].test(N))return k;return 'otros_op'}
const FIN_FLU_L={clientes:'Cobros a clientes (cuotas, iniciales y ventas)',devoluciones:'Devoluciones y reintegros',vehiculos:'Compras de vehículos y pagos a proveedores',nomina:'Pagos al personal',mercadeo:'Publicidad y mercadeo',servicios:'Software, honorarios y servicios',otros_op:'Otros pagos y cobros de operación',aportes:'Aportes y préstamos de socios',transfer:'Transferencias entre cuentas propias'};
function finCaja(){const V=FIN.raw('caja');if(!V)return null;return FIN.memo('caja',()=>{
  const g=(r,c)=>(V[r]&&V[r][c]!=null?String(V[r][c]):'').trim();
  let hr=-1;for(let r=0;r<12&&hr<0;r++)if((V[r]||[]).filter(x=>FIN.norm(x)==='DESCRIPCION').length>2)hr=r;if(hr<0)return null;
  const cols=(V[hr]||[]).map((x,i)=>FIN.norm(x)==='DESCRIPCION'?i:-1).filter(i=>i>=0);
  const cuentas=cols.map(d=>{const nombre=FIN.cta(g(1,d))||'Cuenta',sd=FIN.money(g(1,d+3));const N=FIN.norm(nombre);
    const tipo=/TARJETA DE CREDITO|MASTERCARD/.test(N)?'tdc':/EURO/.test(N)?'eur':/ BS$|BOLIVAR|BANESCO/.test(N)?'bs':'usd';
    const mov=[];let last=null;
    for(let r=hr+2;r<V.length;r++){const f=FIN.date(g(r,d-1)),desc=g(r,d),i=FIN.num(g(r,d+1)),e=FIN.num(g(r,d+2)),s=FIN.num(g(r,d+3));
      if(f)last=f;if(!(i||e))continue;mov.push({f:f||last,d:desc,i:i||0,e:e||0,s})}
    const fin=mov.length?mov.reduce((s,m)=>s+m.i-m.e,0):0;
    return {nombre,tipo,saldo:sd,calc:fin,mov}});
  /* transferencias entre cuentas propias: mismo monto, misma fecha (±1 día), salida en una y entrada en otra */
  const all=[];cuentas.forEach((c,ci)=>c.mov.forEach(m=>all.push({...m,ci})));
  all.forEach(m=>{m.cat=finFluCat(m)});
  const outs=all.filter(m=>m.e>0&&cuentas[m.ci].tipo!=='tdc'),ins=all.filter(m=>m.i>0);
  outs.forEach(o=>{const p=ins.find(i=>!i._par&&i.ci!==o.ci&&Math.abs(i.i-o.e)<0.01&&i.f&&o.f&&Math.abs(new Date(i.f)-new Date(o.f))<=864e5*2&&(/FONDEO|TRANSFER|TRASPASO|ABONO DE TARJETA|WALLET|WHALLET/.test(FIN.norm(i.d+' '+o.d))));if(p){p._par=o._par=1;p.cat=o.cat='transfer'}});
  const meses=[...new Set(all.map(m=>(m.f||'').slice(0,7)).filter(Boolean))].sort();
  return {cuentas,all,meses};
})}
function finFlujoMes(C,m){const usdC=C.cuentas.map((c,i)=>i).filter(i=>C.cuentas[i].tipo==='usd');
  const inMes=x=>(x.f||'').slice(0,7)===m,antes=x=>(x.f||'')<m+'-01';
  const porCta=usdC.map(i=>{const c=C.cuentas[i],a=c.mov.filter(antes),b=c.mov.filter(inMes);const ini=a.reduce((s,x)=>s+x.i-x.e,0),ent=b.reduce((s,x)=>s+x.i,0),sal=b.reduce((s,x)=>s+x.e,0);return {c,ini,ent,sal,fin:ini+ent-sal}});
  const mov=C.all.filter(x=>usdC.includes(x.ci)&&inMes(x));const cat={};mov.forEach(x=>{cat[x.cat]=cat[x.cat]||{i:0,e:0,n:0};cat[x.cat].i+=x.i;cat[x.cat].e+=x.e;cat[x.cat].n++});
  return {porCta,mov,cat,ini:porCta.reduce((s,x)=>s+x.ini,0),fin:porCta.reduce((s,x)=>s+x.fin,0)}}

/* ---------- Vistas ---------- */
function finFuente(){const d=S.fin||{},en=['principal','resultados','caja'].map(k=>d[k]&&d[k].en).filter(Boolean).sort()[0];
  if(!en)return '<p class="meta">Sin datos contables. La lectura automática se actualiza cada 10 minutos.</p>';
  const min=Math.max(0,Math.round((Date.now()-new Date(en))/6e4));
  return `<p class="meta" style="margin:4px 0 0">Fuente: registros contables de Llévatelo. Actualizado ${min<1?'hace menos de un minuto':min<60?'hace '+min+' min':'el '+esc(dmy(localDay(en)))+' a las '+esc(localTime(en))}${min>45?' · <b style="color:var(--bad,#b42318)">la lectura automática lleva más de 45 minutos sin correr</b>':''}.</p>`}
function finNav(){const t=[['ind','Indicadores de cartera'],['bal','Balance general'],['res','Estado de resultados'],['comp','Balance de comprobación'],['caja','Flujo de caja']];
  return `<div class="fnav" role="tablist" aria-label="Vistas de Finanzas">${t.map(([k,l])=>`<button role="tab" data-fv="${k}" aria-selected="${(S.fv||'ind')===k}" aria-checked="${(S.fv||'ind')===k}">${l}</button>`).join('')}</div>`}
function finChk(ok,txt){return `<li class="${ok?'ok':'bad'}"><span aria-hidden="true">${ok?'✓':'!'}</span> ${txt}</li>`}
function finRows(rows){return rows.map(r=>r.h?`<tr class="fh"><th colspan="${r.span||2}" scope="rowgroup">${esc(r.h)}</th></tr>`:`<tr class="${r.c||''}"><td>${r.det?`<details><summary>${esc(r.l)}</summary><div class="fdet">${r.det}</div></details>`:esc(r.l)}</td>${(r.vs||[r.v]).map(v=>`<td class="r num">${FIN.f(v)}</td>`).join('')}</tr>`).join('')}
const FIN_ACT_CAT=t=>{t=FIN.norm?FIN.norm(t):String(t||'').toUpperCase();t=String(t).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().trim();return /INTANGIBL/.test(t)?'intangibles':/^HERRAMIENTA/.test(t)?'herramientas':/^EQUIPO/.test(t)?'equipos':/^VEHICULO/.test(t)?'vehiculos':/^MOBILIARIO/.test(t)?'mobiliarios':''};
function finActivos(){const V=FIN.raw('activos');if(!V)return null;return FIN.memo('activos',()=>{const o={};let h=-1;
  for(let i=0;i<V.length;i++){const r=V[i]||[];if(h<0){if(String(r[3]||'').trim().toUpperCase()==='DESCRIPCION')h=i;continue}
    const d=String(r[3]||'').trim();if(!d)continue;const k=FIN_ACT_CAT(r[4]);if(!k)continue;
    (o[k]=o[k]||[]).push({f:String(r[1]||'').trim(),q:String(r[2]||'').trim(),d,v:FIN.num(r[5])||0,obs:String(r[6]||'').trim()})}
  return o})}
function finActDet(n,v){const A=finActivos(),k=FIN_ACT_CAT(n);const L=A&&k&&A[k];if(!L||!L.length)return null;const tot=L.reduce((s,x)=>s+x.v,0),ok=Math.abs(tot-v)<0.02;
  return `<tr><td colspan="2" class="fadc"><details class="fad"><summary><span class="fadn">${esc(n)}<small>${L.length} ${L.length===1?'registro':'registros'}</small></span><span class="num">${FIN.f(v)}</span></summary>
   <div class="fadw"><table class="fadt"><thead><tr><th scope="col">Fecha</th><th scope="col">Descripción</th><th scope="col" class="r">Cant.</th><th scope="col" class="r">Valor</th></tr></thead><tbody>
   ${L.map(x=>`<tr${x.v===0?' class="z"':''}><td class="num">${esc(x.f)}</td><td>${esc(x.d)}${x.obs?`<span class="fado">${esc(x.obs)}</span>`:''}</td><td class="r num">${esc(x.q||'—')}</td><td class="r num">${FIN.f(x.v)}</td></tr>`).join('')}
   </tbody><tfoot><tr><th scope="row" colspan="3">Total ${esc(n.toLowerCase())}</th><td class="r num">${FIN.f(tot)}</td></tr></tfoot></table>${ok?'':`<p class="meta" style="margin:6px 0 0">La suma del detalle (${FIN.f(tot)}) no coincide con el saldo contable (${FIN.f(v)}).</p>`}</div></details></td></tr>`}
function finDet(items,sub,act){let cur=null;return '<table class="ftd">'+items.map(x=>{let h='';if(sub&&sub[x.s]&&x.s!==cur){cur=x.s;h=`<tr><td colspan="2" class="meta" style="padding-top:8px"><b>${esc(sub[x.s])}</b></td></tr>`}else if(x.s!==cur)cur=x.s;const ad=act?finActDet(x.n,x.v):null;return h+(ad||`<tr><td>${esc(x.n)}${x.d?`<span class="meta"> · ${esc(x.d)}</span>`:''}</td><td class="r num">${FIN.f(x.v)}</td></tr>`)}).join('')+'</table>'}
function finHead(t,sub,btn){return `<div class="fhead"><div><h2 style="font-size:28px">${esc(t)}</h2>${sub}</div>${btn===false?'':`<button class="btn o" id="finest"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 4v11m0 0-4-4m4 4 4-4M5 20h14"/></svg>Estados en Excel</button>`}</div>`}
function finSinDatos(t){return finHead(t,finFuente(),false)+`<div class="card"><p>Para ver esta parte, la lectura automática de los registros contables tiene que estar conectada. </p></div>`}

function finBalView(){const B=finBalance(),L=finLibro();if(!B)return finSinDatos('Balance general');const G=B.grupos,fe=B.fecha||today();
  const it=k=>({l:G[k].l,v:G[k].v,det:G[k].items.length?finDet(G[k].items,B.sub,k==='ppe'||k==='intang'):''});
  const rows=[{h:'Activos corrientes'},it('efectivo'),it('cxc'),it('cartera'),it('otras'),it('anticipos'),it('inventario'),it('retail'),{l:'Total activos corrientes',v:B.AC,c:'st'},
    {h:'Activos no corrientes'},it('ppe'),it('intang'),{l:'Total activos no corrientes',v:B.ANC,c:'st'},{l:'TOTAL ACTIVOS',v:B.A,c:'tt'},
    {h:'Pasivos corrientes'},it('cxp'),{l:'TOTAL PASIVOS',v:B.P,c:'tt'},
    {h:'Patrimonio'},it('aportes'),{l:'Resultados acumulados (pérdida)',v:B.RA},{l:'TOTAL PATRIMONIO',v:B.K+B.RA,c:'tt'},{l:'TOTAL PASIVOS Y PATRIMONIO',v:B.P+B.K+B.RA,c:'tt'}].filter(r=>r.h||r.c||Math.abs(r.v)>0.004);
  const chk=[finChk(Math.abs(B.A-(B.P+B.K+B.RA))<0.02,'Activos = pasivos + patrimonio'),
    B.tot.activo!=null?finChk(Math.abs(B.tot.activo-B.A)<1,`Total de activos igual al de contabilidad: ${FIN.f(B.tot.activo)}`):'',
    B.tot.ejercicio!=null?finChk(Math.abs(B.tot.ejercicio-B.RA)<1,`Resultado acumulado igual a la "operación del ejercicio" de contabilidad: ${FIN.f(B.tot.ejercicio)}`):'',
    L&&L.tot.resultado!=null?finChk(Math.abs(L.tot.resultado-B.RA)<1,`Coincide con el resultado del libro de ingresos y gastos (RESULTADOS): ${FIN.f(L.tot.resultado)}`):''].join('');
  const liq=B.P>0?(B.AC/B.P):null,inv=G.inventario.v;
  return finHead('Balance general',`<p class="meta" style="margin:4px 0 0">Estado de situación financiera de Llévatelo al ${esc(dmy(fe))}. En dólares.</p>`+finFuente())+`
  <div class="fk"><div class="fkc"><span class="l">Total activos</span><b class="num">${FIN.f(B.A)}</b><small>${esc(usd(G.efectivo.v))} en efectivo y bancos</small></div>
   <div class="fkc"><span class="l">Cartera por cobrar</span><b class="num">${FIN.f(G.cxc.v+G.cartera.v)}</b><small>Llévatelo ${esc(usd(G.cxc.v))} · Vegas ${esc(usd(G.cartera.v))}</small></div>
   <div class="fkc"><span class="l">Inventario de vehículos</span><b class="num">${FIN.f(inv)}</b><small>${pctT(inv,B.A)} de los activos</small></div>
   <div class="fkc ${B.RA<0?'bad':'ok'}"><span class="l">Resultado acumulado</span><b class="num">${FIN.f(B.RA)}</b><small>${liq!=null?'Liquidez corriente '+liq.toFixed(1).replace('.',',')+' veces':''}</small></div></div>
  <div class="fg fgw"><section class="card"><div class="fsc"><table class="fst"><thead><tr><th scope="col">Cuenta</th><th scope="col" class="r">Al ${esc(dmy(fe))}</th></tr></thead><tbody>${finRows(rows)}</tbody></table></div>
   <p class="meta" style="margin-top:10px;font-size:12px">Presentación según NIIF para las PYMES con las cifras de contabilidad. Toca una cuenta para ver su detalle. Los aportes de los socios y la compra de cartera a Vegas Cars se presentan como patrimonio, como en el registro contable. La cartera de Vegas no separa la porción que vence a más de un año.</p></section></div>`}

function finResView(){const L=finLibro();if(!L)return finSinDatos('Estado de resultados');
  const ms=L.meses,cols=[...ms.map(m=>FIN.MES[+m.slice(5,7)-1].slice(0,3)+' '+m.slice(2,4)),'Acumulado'],val=k=>[...ms.map(m=>L.M[m][k]),L.T[k]];
  const R=(l,k,c)=>({l,vs:val(k),c}),span=cols.length+1;
  const rows=[{h:'Ingresos de actividades ordinarias',span},...Object.keys(FIN_ING_L).map(k=>R(FIN_ING_L[k],'i_'+k)).filter(r=>r.vs.some(v=>Math.abs(v)>0.004)),R('Total ingresos','ingresos','st'),
    {h:'Costo de ventas',span},R('Costo de los vehículos vendidos','c_veh'),R('GPS y asistencia instalados en los vehículos vendidos','c_gps'),R('Total costo de ventas','costo','st'),R('GANANCIA BRUTA','bruta','tt'),
    {h:'Gastos de operación',span},...Object.keys(FIN_GAS_L).map(k=>R(FIN_GAS_L[k],'g_'+k)).filter(r=>r.vs.some(v=>Math.abs(v)>0.004)),R('Total gastos de operación','gop','st'),R('RESULTADO DE OPERACIÓN','operacion','tt'),
    R('Comisiones bancarias (gastos financieros)','g_financieros'),R('Diferencial cambiario','g_cambiario'),R('RESULTADO ANTES DE IMPUESTOS','antes','tt'),R('Impuestos (ISLR)','g_impuestos'),R('RESULTADO DEL PERÍODO','resultado','tt')].filter(r=>r.h||r.c||r.vs.some(v=>Math.abs(v)>0.004));
  const B=finBalance(),T=L.T,m0=ms[ms.length-1],Mm=m0?L.M[m0]:null;
  const chk=[L.tot.utilidad!=null?finChk(Math.abs(L.tot.utilidad-(T.bruta))<1,`Ganancia bruta igual al total de contabilidad: ${FIN.f(L.tot.utilidad)}`):'',
    L.tot.gastos!=null?finChk(Math.abs(L.tot.gastos-(T.gop+T.g_financieros+T.g_cambiario+T.g_impuestos))<1,`Gastos igual al total por pagar de contabilidad: ${FIN.f(L.tot.gastos)}`):'',
    B?finChk(Math.abs(B.RA-T.resultado)<1,`Resultado acumulado igual al del balance general: ${FIN.f(B.RA)}`):''].join('');
  const mg=T.ingresos?T.bruta/T.ingresos:0;
  return finHead('Estado de resultados',`<p class="meta" style="margin:4px 0 0">Ingresos y gastos de Llévatelo por mes, desde ${esc(FIN.MES[+ms[0].slice(5,7)-1].toLowerCase())} ${ms[0].slice(0,4)}. En dólares.</p>`+finFuente())+`
  <div class="fk"><div class="fkc"><span class="l">Ingresos acumulados</span><b class="num">${FIN.f(T.ingresos)}</b><small>${esc(usd(T.i_ventas))} en venta de vehículos</small></div>
   <div class="fkc"><span class="l">Ganancia bruta</span><b class="num">${FIN.f(T.bruta)}</b><small>margen ${(mg*100).toFixed(1).replace('.',',')} % sobre ingresos</small></div>
   <div class="fkc"><span class="l">Gastos de operación</span><b class="num">${FIN.f(T.gop)}</b><small>${esc(usd(T.g_sueldos+T.g_aportes))} en personal</small></div>
   <div class="fkc ${T.resultado<0?'bad':'ok'}"><span class="l">Resultado ${m0?'de '+FIN.MES[+m0.slice(5,7)-1].toLowerCase():''}</span><b class="num">${FIN.f(Mm?Mm.resultado:0)}</b><small>acumulado ${esc(FIN.f(T.resultado))}</small></div></div>
  <div class="fg fgw"><section class="card"><div class="fsc"><table class="fst wide"><thead><tr><th scope="col">Cuenta</th>${cols.map(c=>`<th scope="col" class="r">${esc(c)}</th>`).join('')}</tr></thead><tbody>${finRows(rows)}</tbody></table></div>
   <p class="meta" style="margin-top:10px;font-size:12px">Sale del libro de ingresos y gastos, con las cuentas agrupadas según NIIF para las PYMES. Los seguros, el GPS y la asistencia que se le cobran al cliente se muestran como ingreso, igual que en contabilidad. ${m0?'El mes de '+FIN.MES[+m0.slice(5,7)-1].toLowerCase()+' está en curso.':''}</p></section></div>`}

function finComp(){const B=finBalance(),L=finLibro();if(!B||!L)return null;const T=L.T,G=B.grupos,rows=[];
  const add=(cod,l,v,lado)=>{if(Math.abs(v)<0.005)return;const d=lado==='D'?(v>=0?v:0):(v<0?-v:0),h=lado==='H'?(v>=0?v:0):(v<0?-v:0);rows.push({cod,l,d,h})};
  let n=0;const cod=p=>p+'.'+String(++n).padStart(2,'0');
  n=0;G.efectivo.items.forEach(x=>add(cod('1.1.01'),x.n,x.v,'D'));
  add('1.1.02','Cuentas por cobrar · ventas a crédito Llévatelo',G.cxc.v,'D');add('1.1.03','Cartera adquirida a Vegas Cars',G.cartera.v,'D');add('1.1.04',G.otras.l,G.otras.v,'D');add('1.1.05',G.anticipos.l,G.anticipos.v,'D');
  n=0;[['reac','Vehículos en reacondicionamiento'],['listo','Vehículos listos para la venta'],['trans','Vehículos en tránsito'],['rev','Vehículo en revisión para la compra']].forEach(([k,l])=>add(cod('1.1.06'),l,(B.it[k]||[]).reduce((s,x)=>s+x.v,0),'D'));
  add('1.1.07','Inventario de mercancía (retail)',G.retail.v,'D');
  n=0;G.ppe.items.forEach(x=>add(cod('1.2.01'),x.n,x.v,'D'));n=0;G.intang.items.forEach(x=>add(cod('1.2.02'),x.n,x.v,'D'));
  n=0;G.cxp.items.forEach(x=>add(cod('2.1.01'),x.n,x.v,'H'));
  n=0;G.aportes.items.forEach(x=>add(cod('3.1.01'),x.n,x.v,'H'));
  n=0;Object.keys(FIN_ING_L).forEach(k=>add(cod('4.1'),FIN_ING_L[k],T['i_'+k],'H'));
  add('5.1.01','Costo de los vehículos vendidos',T.c_veh,'D');add('5.1.02','GPS y asistencia instalados',T.c_gps,'D');
  n=0;Object.keys(FIN_GAS_L).forEach(k=>add(cod('6.1'),FIN_GAS_L[k],T['g_'+k],'D'));
  add('6.2.01','Comisiones bancarias',T.g_financieros,'D');add('6.2.02','Diferencial cambiario',T.g_cambiario,'D');add('6.3.01','Impuestos (ISLR)',T.g_impuestos,'D');
  const D=rows.reduce((s,r)=>s+r.d,0),H=rows.reduce((s,r)=>s+r.h,0);return {rows,D,H,dif:D-H,fecha:B.fecha}}
function finCompView(){const C=finComp();if(!C)return finSinDatos('Balance de comprobación');
  const grp={'1':'Activo','2':'Pasivo','3':'Patrimonio','4':'Ingresos','5':'Costo de ventas','6':'Gastos'};let cur='';
  const body=C.rows.map(r=>{const g=r.cod[0];let h='';if(g!==cur){cur=g;h=`<tr class="fh"><th colspan="4" scope="rowgroup">${grp[g]}</th></tr>`}return h+`<tr><td class="num meta">${esc(r.cod)}</td><td>${esc(r.l)}</td><td class="r num">${r.d?FIN.f(r.d):''}</td><td class="r num">${r.h?FIN.f(r.h):''}</td></tr>`}).join('');
  return finHead('Balance de comprobación',`<p class="meta" style="margin:4px 0 0">Saldos de todas las cuentas al ${esc(dmy(C.fecha||today()))}: las de balance al día y las de resultados acumuladas desde el inicio. En dólares.</p>`+finFuente())+`
  <div class="fg fgw"><section class="card"><div class="fsc"><table class="fst"><thead><tr><th scope="col">Código</th><th scope="col">Cuenta</th><th scope="col" class="r">Saldo deudor</th><th scope="col" class="r">Saldo acreedor</th></tr></thead><tbody>${body}
   <tr class="tt"><td></td><td>SUMAS IGUALES</td><td class="r num">${FIN.f(C.D)}</td><td class="r num">${FIN.f(C.H)}</td></tr></tbody></table></div>
   <p class="meta" style="margin-top:10px;font-size:12px">Los códigos son de referencia para esta vista. Los saldos de las cuentas de balance salen del estado de situación financiera y los de resultados, del libro de ingresos y gastos.</p></section></div>`}

function finCajaView(){const C=finCaja();if(!C||!C.meses.length)return finSinDatos('Flujo de caja');
  const m=S.fcm&&C.meses.includes(S.fcm)?S.fcm:C.meses[C.meses.length-1],F=finFlujoMes(C,m),B=finBalance();
  const cats=Object.keys(FIN_FLU_L),op=['clientes','devoluciones','vehiculos','nomina','mercadeo','servicios','otros_op'],net=k=>F.cat[k]?F.cat[k].i-F.cat[k].e:0;
  const opN=op.reduce((s,k)=>s+net(k),0),fiN=net('aportes'),trN=net('transfer');
  const lines=k=>{const c=F.cat[k];if(!c)return [];const out=[];if(c.i>0.004)out.push({l:(k==='clientes'?'Cobros a clientes':FIN_FLU_L[k]+' · entradas'),v:c.i});if(c.e>0.004)out.push({l:(k==='clientes'?'Pagos varios':FIN_FLU_L[k]),v:-c.e});return out};
  const det=k=>{const L=F.mov.filter(x=>x.cat===k);if(!L.length)return '';return '<table class="ftd">'+L.sort((a,b)=>(a.f||'').localeCompare(b.f||'')).map(x=>`<tr><td><span class="meta">${esc(dmy(x.f))} · ${esc(C.cuentas[x.ci].nombre)}</span><br>${esc(x.d)}</td><td class="r num">${FIN.f(x.i-x.e)}</td></tr>`).join('')+'</table>'};
  const rows=[{h:'Efectivo al inicio del mes'},{l:'Saldo inicial en cajas y bancos (dólares)',v:F.ini},
    {h:'Actividades de operación'},...op.flatMap(k=>lines(k).map((x,i)=>({...x,det:i===0?det(k):''}))),{l:'Flujo neto de operación',v:opN,c:'st'},
    {h:'Actividades de financiamiento'},...lines('aportes').map(x=>({...x,det:det('aportes')})),{l:'Flujo neto de financiamiento',v:fiN,c:'st'},
    {h:'Movimientos entre cuentas propias'},{l:'Transferencias, fondeos y pagos de tarjeta (neto)',v:trN,det:det('transfer')},
    {l:'VARIACIÓN NETA DEL EFECTIVO',v:opN+fiN+trN,c:'tt'},{l:'EFECTIVO AL FINAL DEL MES',v:F.fin,c:'tt'}].filter(r=>r.h||r.c||Math.abs(r.v)>0.004);
  const ctas=F.porCta.filter(x=>Math.abs(x.ini)+x.ent+x.sal>0.004);
  const ult=C.meses[C.meses.length-1];const cuad=C.cuentas.filter(c=>c.tipo==='usd'&&c.saldo!=null).map(c=>finChk(Math.abs(c.saldo-c.calc)<1,`${esc(c.nombre)}: movimientos ${FIN.f(c.calc)} · saldo contable ${FIN.f(c.saldo)}`)).join('');
  const series=C.meses.slice(-8).map(mm=>{const x=finFlujoMes(C,mm);return {mm,ent:x.mov.filter(y=>y.cat!=='transfer').reduce((s,y)=>s+y.i,0),sal:x.mov.filter(y=>y.cat!=='transfer').reduce((s,y)=>s+y.e,0)}});
  return finHead('Flujo de caja',`<p class="meta" style="margin:4px 0 0">Estado de flujos de efectivo por el método directo, con los movimientos de caja y bancos. Cuentas en dólares; la tarjeta de crédito cuenta como deuda.</p>`+finFuente())+`
  <div class="fnav fnav2" role="radiogroup" aria-label="Mes">${C.meses.slice(-8).map(mm=>`<button role="radio" data-fcm="${mm}" aria-checked="${mm===m}">${FIN.MES[+mm.slice(5,7)-1].slice(0,3)} ${mm.slice(2,4)}</button>`).join('')}</div>
  <div class="fk"><div class="fkc"><span class="l">Efectivo al inicio</span><b class="num">${FIN.f(F.ini)}</b><small>${esc(FIN.MES[+m.slice(5,7)-1])} ${m.slice(0,4)}</small></div>
   <div class="fkc ${opN<0?'bad':'ok'}"><span class="l">Flujo de operación</span><b class="num">${FIN.f(opN)}</b><small>${esc(usd(F.cat.clientes?F.cat.clientes.i:0))} cobrados a clientes</small></div>
   <div class="fkc"><span class="l">Financiamiento</span><b class="num">${FIN.f(fiN)}</b><small>aportes y préstamos de socios</small></div>
   <div class="fkc"><span class="l">Efectivo al final</span><b class="num">${FIN.f(F.fin)}</b><small>${m===ult?'al día de hoy':'al cierre del mes'}</small></div></div>
  <div class="fg fgw"><section class="card"><div class="fsc"><table class="fst"><thead><tr><th scope="col">Concepto</th><th scope="col" class="r">${esc(FIN.MES[+m.slice(5,7)-1])}</th></tr></thead><tbody>${finRows(rows)}</tbody></table></div>
    <p class="meta" style="margin-top:10px;font-size:12px">Cada movimiento se clasifica por su descripción en el registro contable; toca una línea para ver los movimientos. Las compras de vehículos van en operación porque los vehículos son inventario. ${B&&B.grupos.efectivo.items.some(x=>/INVERSION INICIAL/.test(FIN.norm(x.n)))?'La "Disponibilidad de inversión inicial" del balance no tiene movimientos en caja y bancos y no entra en este flujo.':''}</p></section>
   </div><div class="fg" style="margin-top:14px"><section class="card"><h3>Por cuenta</h3><div class="fsc"><table class="fst"><thead><tr><th scope="col">Cuenta</th><th scope="col" class="r">Inicial</th><th scope="col" class="r">Entradas</th><th scope="col" class="r">Salidas</th><th scope="col" class="r">Final</th></tr></thead><tbody>
    ${ctas.map(x=>`<tr><td>${esc(x.c.nombre)}</td><td class="r num">${FIN.f(x.ini)}</td><td class="r num">${FIN.f(x.ent)}</td><td class="r num">${FIN.f(-x.sal)}</td><td class="r num"><b>${FIN.f(x.fin)}</b></td></tr>`).join('')}
    <tr class="tt"><td>Total</td><td class="r num">${FIN.f(F.ini)}</td><td class="r num">${FIN.f(ctas.reduce((s,x)=>s+x.ent,0))}</td><td class="r num">${FIN.f(-ctas.reduce((s,x)=>s+x.sal,0))}</td><td class="r num">${FIN.f(F.fin)}</td></tr></tbody></table></div>
    <p class="meta" style="margin-top:8px;font-size:12px">Las entradas y salidas por cuenta incluyen las transferencias entre cuentas propias.</p></section>
   <section class="card"><h3>Entradas y salidas por mes</h3><p class="meta">Sin transferencias entre cuentas propias.</p><div class="fsc"><table class="fst"><thead><tr><th scope="col">Mes</th><th scope="col" class="r">Entradas</th><th scope="col" class="r">Salidas</th><th scope="col" class="r">Neto</th></tr></thead><tbody>
    ${series.map(x=>`<tr${x.mm===m?' class="st"':''}><td>${esc(FIN.MES[+x.mm.slice(5,7)-1])} ${x.mm.slice(0,4)}</td><td class="r num">${FIN.f(x.ent)}</td><td class="r num">${FIN.f(-x.sal)}</td><td class="r num">${FIN.f(x.ent-x.sal)}</td></tr>`).join('')}</tbody></table></div></section></div>`}

function finEstados(v){return v==='bal'?finBalView():v==='res'?finResView():v==='comp'?finCompView():v==='caja'?finCajaView():''}

async function finEstExcel(){
  if(!window.XLSX||!downloads){toast('La descarga no está disponible en esta vista.');return}
  const B=finBalance(),L=finLibro(),C=finCaja(),K=finComp();if(!B&&!L&&!C){toast('Todavía no hay datos contables.');return}
  const wb=XLSX.utils.book_new(),add=(n,rows)=>{const ws=XLSX.utils.aoa_to_sheet(rows);ws['!cols']=rows.reduce((w,r)=>{r.forEach((c,i)=>w[i]=Math.max(w[i]||10,Math.min(60,String(c??'').length+2)));return w},[]).map(w=>({wch:w}));XLSX.utils.book_append_sheet(wb,ws,n)};
  if(B){const G=B.grupos,r=[['Llévatelo · Balance general al '+dmy(B.fecha||today())],['Cuenta','Detalle','US$']],grp=(k)=>{r.push([G[k].l,'',G[k].v]);G[k].items.forEach(x=>r.push(['   '+x.n,x.d||'',x.v]))};
    r.push(['ACTIVOS CORRIENTES']);['efectivo','cxc','cartera','otras','anticipos','inventario','retail'].forEach(grp);r.push(['Total activos corrientes','',B.AC]);r.push(['ACTIVOS NO CORRIENTES']);grp('ppe');grp('intang');r.push(['TOTAL ACTIVOS','',B.A]);
    r.push(['PASIVOS']);grp('cxp');r.push(['TOTAL PASIVOS','',B.P]);r.push(['PATRIMONIO']);grp('aportes');r.push(['Resultados acumulados','',B.RA]);r.push(['TOTAL PATRIMONIO','',B.K+B.RA]);r.push(['TOTAL PASIVOS Y PATRIMONIO','',B.P+B.K+B.RA]);add('Balance general',r)}
  if(L){const ms=L.meses,h=['Cuenta',...ms.map(m=>FIN.MES[+m.slice(5,7)-1]+' '+m.slice(0,4)),'Acumulado'],row=(l,k)=>[l,...ms.map(m=>L.M[m][k]),L.T[k]];
    const r=[['Llévatelo · Estado de resultados'],h,['INGRESOS'],...Object.keys(FIN_ING_L).map(k=>row(FIN_ING_L[k],'i_'+k)),row('Total ingresos','ingresos'),['COSTO DE VENTAS'],row('Costo de los vehículos vendidos','c_veh'),row('GPS y asistencia instalados','c_gps'),row('Total costo de ventas','costo'),row('GANANCIA BRUTA','bruta'),
      ['GASTOS DE OPERACIÓN'],...Object.keys(FIN_GAS_L).map(k=>row(FIN_GAS_L[k],'g_'+k)),row('Total gastos de operación','gop'),row('RESULTADO DE OPERACIÓN','operacion'),row('Comisiones bancarias','g_financieros'),row('Diferencial cambiario','g_cambiario'),row('RESULTADO ANTES DE IMPUESTOS','antes'),row('Impuestos (ISLR)','g_impuestos'),row('RESULTADO DEL PERÍODO','resultado')];
    add('Estado de resultados',r);
    add('Libro de ingresos',[['Fecha','Tipo','Referencia','Descripción','Precio de venta','Costo','GPS/asistencia','Monto / utilidad'],...L.ing.map(x=>[dmy(x.f),x.tipo==='venta'?'Venta de vehículo':FIN_ING_L[x.tipo]||x.tipo,x.ref||'',x.d||'',x.pv||'',x.co||'',x.tipo==='venta'?(x.gps+x.gr):'',x.v])]);
    add('Libro de gastos',[['Fecha','Código','Categoría','Descripción','US$'],...L.egr.map(x=>[dmy(x.f),x.code,FIN_GAS_L[x.cat]||({financieros:'Comisiones bancarias',impuestos:'Impuestos',cambiario:'Diferencial cambiario'})[x.cat]||x.cat,x.d,x.v])])}
  if(K)add('Balance de comprobación',[['Código','Cuenta','Saldo deudor','Saldo acreedor'],...K.rows.map(r=>[r.cod,r.l,r.d||'',r.h||'']),['','SUMAS',K.D,K.H]]);
  if(C){const r=[['Mes','Cuenta','Inicial','Entradas','Salidas','Final']];C.meses.forEach(m=>finFlujoMes(C,m).porCta.forEach(x=>{if(Math.abs(x.ini)+x.ent+x.sal>0.004)r.push([m,x.c.nombre,x.ini,x.ent,x.sal,x.fin])}));add('Flujo por cuenta',r);
    add('Movimientos de caja',[['Fecha','Cuenta','Descripción','Clasificación','Entrada','Salida'],...C.all.slice().sort((a,b)=>(a.f||'').localeCompare(b.f||'')).map(x=>[dmy(x.f),C.cuentas[x.ci].nombre,x.d,FIN_FLU_L[x.cat]||x.cat,x.i||'',x.e||''])])}
  const buf=XLSX.write(wb,{type:'array',bookType:'xlsx'});
  try{await downloads.save({filename:'Estados_financieros_Llevatelo_'+today()+'.xlsx',data:new Blob([buf])});toast('Estados financieros descargados.')}catch(er){if(er.code!=='declined')toast('No se pudo descargar.')}
}

/* ===== Inteligencia de cartera ===== */
const IV_TABS=[['res','Resumen'],['geo','Geografía'],['edad','Perfil etario'],['gen','Género'],['cos','Cosechas'],['veh','Vehículos'],['car','Cartera']];
const IV_EDAD=[['m21','Menor de 21',0,20],['e1','21–25',21,25],['e2','26–35',26,35],['e3','36–45',36,45],['e4','46–55',46,55],['e5','56–65',56,65],['e6','66 o más',66,200],['sd','Sin dato',-1,-1]];
const IV_SIT=['Al día','Vencido','Sin plan de cuotas','Liquidado','Castigado'];
const IV_TIPOS=['Sedán','Hatchback','SUV','Pickup','Minivan','Van','Coupé','Otro'];
const IV_GEN=['Femenino','Masculino'];
const ivEstados=()=>Object.keys(window.VE_CAT||{}).sort((a,b)=>a.localeCompare(b,'es'));
const ivNorm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ').trim();
const ivAmb=new Set(['bolivar','sucre','miranda','falcon','monagas','zamora','libertador','urdaneta','andres bello']);
function ivDir(dir){const n=' '+ivNorm(dir).replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ')+' ';if(n.trim().length<3||!window.VE_CAT)return null;
  const C=window.VE_CAT;let hit=null;
  for(const e of Object.keys(C)){for(const c of (C[e].c.length?C[e].c:[C[e].k])){const k=ivNorm(c);if(k.length<4||ivAmb.has(k))continue;if(n.includes(' '+k+' ')&&(!hit||k.length>hit.l))hit={e,c,l:k.length}}}
  if(hit)return {estado:hit.e,ciudad:hit.c};
  for(const e of Object.keys(C)){const k=ivNorm(e);if(n.includes(' estado '+k+' ')||n.includes(' edo '+k+' ')||(!ivAmb.has(k)&&n.includes(' '+k+' ')))return {estado:e,ciudad:''}}
  return null}
function ivMarca(c){if(c.marca)return String(c.marca).trim();const w=String(c.vehiculo||'').trim().split(/\s+/)[0]||'';return w?w[0].toUpperCase()+w.slice(1):'Sin dato'}
function ivModelo(c){if(c.modelo)return String(c.modelo).trim();const v=String(c.vehiculo||'').replace(/\(.*?\)/g,'').trim().split(/\s+/);v.shift();return v.join(' ')||'Sin dato'}
function ivEdad(nac,al){if(!nac||!/^\d{4}-\d\d-\d\d$/.test(nac))return null;let a=+al.slice(0,4)-+nac.slice(0,4);if(al.slice(5)<nac.slice(5))a--;return a>=0&&a<120?a:null}
function ivTramo(a){if(a==null)return 'sd';return (IV_EDAD.find(t=>t[2]>=0&&a>=t[2]&&a<=t[3])||IV_EDAD[7])[0]}
function ivSit(c,k){if(c.castigado)return 'Castigado';if(k.grp==='venc')return 'Vencido';if(k.grp==='pagado')return 'Liquidado';if(k.grp==='sin')return 'Sin plan de cuotas';return 'Al día'}
function ivOrig(c){return c.fechaVenta||c.corte||''}
let IVC={k:''};
function ivCorte(){const t=iso(new Date()),v=S.ivCorte;return v&&v<=t?v:t}
function ivBase(){const corte=ivCorte(),key=S.ver+'|'+corte+'|'+iso(new Date());if(IVC.k===key)return IVC.v;
  const rows=enFecha(corte,()=>S.cred.filter(c=>{const o=ivOrig(c);return !o||o<=corte}).map(c=>{const k=calc(c),R=resumenFin(c,k);
    const venc=c.castigado?0:R.deudaVenc,saldo=Math.max(R.saldoAct,venc),loc=(c.estado?{estado:c.estado,ciudad:c.ciudad||''}:ivDir(c.direccion))||{estado:'',ciudad:''};
    const fin=+c.financiado||0,pre=+c.precio||0,edad=ivEdad(c.nacimiento,corte);
    return {c,k,R,id:c.id,cliente:c.cliente||'',cartera:c.origen||'Llévatelo',orig:ivOrig(c),cos:ivOrig(c).slice(0,7),fin,pre,ini:pre>0&&fin>0&&fin<pre?(pre-fin)/pre:null,plazo:+c.plazo||0,
      saldo,venc,dias:diasMora(k),sit:ivSit(c,k),edad,tramo:ivTramo(edad),gen:IV_GEN.includes(c.genero)?c.genero:'Sin dato',
      estado:loc.estado||'Sin dato',ciudad:c.ciudad||loc.ciudad||'',municipio:c.municipio||'',parroquia:c.parroquia||'',sector:c.sector||'',locDir:!c.estado&&!!loc.estado,
      marca:ivMarca(c),modelo:ivModelo(c),anio:c.anio?String(c.anio):'Sin dato',tipo:c.tipo||'Sin dato',cond:c.condicion||'Sin dato',asesor:c.asesor||'Sin asignar'}}));
  IVC={k:key,v:{rows,corte}};return IVC.v}
function ivF(){return S.ivf||(S.ivf={per:'',est:'',edad:'',gen:'',marca:'',sit:'',ases:'',cart:''})}
function ivPass(r,f,skip){return (skip==='per'||!f.per||r.cos.startsWith(f.per))&&(skip==='est'||!f.est||r.estado===f.est)&&(skip==='edad'||!f.edad||r.tramo===f.edad)&&(skip==='gen'||!f.gen||r.gen===f.gen)
  &&(skip==='marca'||!f.marca||r.marca===f.marca)&&(skip==='sit'||!f.sit||r.sit===f.sit)&&(skip==='ases'||!f.ases||r.asesor===f.ases)&&(skip==='cart'||!f.cart||r.cartera===f.cart)}
function ivRows(sinGeo){const B=ivBase(),f=ivF();let rows=B.rows.filter(r=>ivPass(r,f));const g=sinGeo?[]:S.ivGeo||[];
  if(g[0])rows=rows.filter(r=>r.estado===g[0]);if(g[1])rows=rows.filter(r=>(r.municipio||r.ciudad||'Sin dato')===g[1]);if(g[2])rows=rows.filter(r=>(r.parroquia||'Sin dato')===g[2]);return rows}
function ivAgg(rows){const s=(f)=>rows.reduce((a,r)=>a+f(r),0),viv=rows.filter(r=>r.sit!=='Castigado'&&r.sit!=='Liquidado'),pl=rows.filter(r=>r.plazo>0),ini=rows.filter(r=>r.ini!=null);
  const cap=s(r=>r.fin),sal=viv.reduce((a,r)=>a+r.saldo,0),ven=viv.reduce((a,r)=>a+r.venc,0),p30=viv.filter(r=>r.dias>30).reduce((a,r)=>a+r.saldo,0);
  return {n:rows.length,cap,sal,ven,p30,tk:rows.length?cap/rows.length:0,plazo:pl.length?pl.reduce((a,r)=>a+r.plazo,0)/pl.length:null,ini:ini.length?ini.reduce((a,r)=>a+r.ini,0)/ini.length:null,
    mor:sal>0?ven/sal:null,nv:viv.filter(r=>r.venc>0.005).length,nViv:viv.length,cast:rows.filter(r=>r.sit==='Castigado').length,liq:rows.filter(r=>r.sit==='Liquidado').length}}
const ivU=v=>usd(v).replace(/,\d\d$/,''),ivP=(x)=>x==null?'—':(x*100).toLocaleString('es-VE',{maximumFractionDigits:1})+'%';
const ivMesL=m=>m?MES[+m.slice(5,7)-1].slice(0,3)+' '+m.slice(0,4):'Sin fecha';
function ivOpts(vals,cur,todos){return `<option value="">${todos}</option>`+vals.map(([v,l])=>`<option value="${esc(v)}" ${cur===v?'selected':''}>${esc(l)}</option>`).join('')}
function ivFiltros(){const B=ivBase(),f=ivF(),u=(key,fn)=>[...new Set(B.rows.filter(r=>ivPass(r,f,key)).map(fn))].filter(Boolean);
  const meses=u('per',r=>r.cos).sort().reverse(),anios=[...new Set(meses.map(m=>m.slice(0,4)))];
  const per=[...anios.map(a=>[a,'Año '+a]),...meses.map(m=>[m,ivMesL(m)])];
  const srt=a=>a.sort((x,y)=>x==='Sin dato'||x==='Sin asignar'?1:y==='Sin dato'||y==='Sin asignar'?-1:x.localeCompare(y,'es')).map(v=>[v,v]);
  const D=[['per','Originación','Todo el período',per],['est','Estado','Todos',srt(u('est',r=>r.estado))],['edad','Edad','Todas',IV_EDAD.filter(t=>B.rows.some(r=>r.tramo===t[0]&&ivPass(r,f,'edad'))).map(t=>[t[0],t[1]])],
    ['gen','Género','Todos',srt(u('gen',r=>r.gen))],['marca','Marca','Todas',srt(u('marca',r=>r.marca))],['sit','Situación','Todas',IV_SIT.filter(x=>B.rows.some(r=>r.sit===x&&ivPass(r,f,'sit'))).map(x=>[x,x])],
    ['ases','Asesor','Todos',srt(u('ases',r=>r.asesor))],['cart','Cartera','Todas',[['Llévatelo','Llévatelo'],['Vegas','Cartera Vegas']].filter(x=>B.rows.some(r=>r.cartera===x[0]))]];
  const hoy=iso(new Date()),hist=ivCorte()!==hoy;
  const ctl=([k,l,todos,vals])=>{const cur=f[k]||'',ok=cur&&!vals.some(v=>v[0]===cur)?[[cur,cur],...vals]:vals;return `<div class="ivc${cur?' on':''}"><label for="iv_${k}">${l}</label><select id="iv_${k}" data-ivf="${k}">${ivOpts(ok,cur,todos)}</select></div>`};
  const chips=D.filter(d=>f[d[0]]).map(([k,l,,vals])=>{const v=(vals.find(x=>x[0]===f[k])||[0,f[k]])[1];return `<button class="ivchip" data-ivrm="${k}" aria-label="Quitar filtro ${esc(l)}: ${esc(v)}"><span>${esc(l)}:</span> ${esc(v)}<i aria-hidden="true">×</i></button>`});
  if(hist)chips.unshift(`<button class="ivchip" data-ivrm="corte" aria-label="Volver al corte de hoy"><span>Corte:</span> ${esc(dmy(ivCorte()))}<i aria-hidden="true">×</i></button>`);
  if((S.ivGeo||[]).length)chips.push(`<button class="ivchip" data-ivrm="geo" aria-label="Quitar territorio"><span>Territorio:</span> ${esc(S.ivGeo.join(' / '))}<i aria-hidden="true">×</i></button>`);
  const n=chips.length;
  return `<section class="ivflt${S.ivFOpen?' open':''}" aria-label="Filtros">
   <div class="ivfh"><button class="ivtog" id="iv_ftog" aria-expanded="${!!S.ivFOpen}" aria-controls="ivgrid"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4"/></svg>Filtros${n?` <span class="ivn">${n}</span>`:''}</button>
    ${n?`<div class="ivchips">${chips.join('')}<button class="ivclr" id="iv_clr">Limpiar todo</button></div>`:'<span class="ivhint">Combina filtros para analizar un segmento de la cartera</span>'}</div>
   <div class="ivgrid" id="ivgrid">${D.map(ctl).join('')}<div class="ivc${hist?' on':''}"><label for="iv_corte">Fecha de corte</label><input type="date" id="iv_corte" value="${esc(ivCorte())}" max="${hoy}"></div></div></section>`}
function ivKpis(A){const kc=(l,v,sm,cls)=>`<div class="fkc${cls?' '+cls:''}"><span class="l">${l}</span><b class="num">${v}</b>${sm?`<small>${sm}</small>`:''}</div>`;
  const tone=A.mor==null?'':A.mor<=.05?'ok':A.mor>=.15?'bad':'mid',k2=(l,v,sm,cls)=>`<div class="ivk2${cls?' '+cls:''}"><span>${l}</span><b class="num">${v}</b>${sm?`<small>${sm}</small>`:''}</div>`;
  return `<div class="fk">${kc('Financiamientos',A.n,`${A.nViv} vivos · ${A.liq} liquidados${A.cast?' · '+A.cast+' castigados':''}`)}${kc('Capital otorgado',esc(ivU(A.cap)),'monto financiado')}${kc('Saldo activo',esc(ivU(A.sal)),'deuda viva a la fecha de corte')}${kc('Vencido activo',esc(ivU(A.ven)),A.nv+(A.nv===1?' financiamiento':' financiamientos')+' con atraso',A.ven>0.005?'bad':'')}</div>
   <div class="ivk2s">${k2('Ticket promedio',esc(ivU(A.tk)),'por financiamiento')}${k2('Plazo promedio',A.plazo==null?'—':A.plazo.toLocaleString('es-VE',{maximumFractionDigits:1})+' meses','según el plan')}${k2('Inicial promedio',ivP(A.ini),'sobre el precio')}${k2('Morosidad activa',ivP(A.mor),'vencido / saldo activo',tone)}${k2('PAR 30',ivP(A.sal>0?A.p30/A.sal:null),'saldo con +30 días',A.p30>0?'bad':'')}</div>`}
function ivCols(items){if(!items.length)return '<p class="meta">Sin colocaciones con estos filtros.</p>';const mx=Math.max(1,...items.map(x=>x.v)),f=ivF();
  return `<ul class="ivcols" style="grid-template-columns:repeat(${items.length},minmax(0,1fr))">${items.map(x=>`<li><button data-ivset="per" data-v="${esc(x.k)}" class="${f.per===x.k?'on':''}" aria-pressed="${f.per===x.k}" aria-label="${esc(ivMesL(x.k))}: ${x.n} financiamientos, ${esc(ivU(x.v))}"><span class="ivcv num"><b>${x.n}</b>${esc(ivU(x.v).replace(/\.\d{3}$/,'k'))}</span><span class="ivcbar"><i style="height:${Math.max(3,x.v/mx*100).toFixed(1)}%"></i></span><span class="ivcm">${esc(x.l)}<small>${esc(x.y)}</small></span></button></li>`).join('')}</ul>`}
function ivBars(items,fmt,max){max=max||Math.max(1,...items.map(x=>x.v));return `<ul class="bars">${items.map(x=>`<li${x.sel?' class="on"':''}><span class="bl">${x.btn?`<button class="lnk" ${x.btn}>${esc(x.l)}</button>`:esc(x.l)}</span><span class="bt"><i class="${x.cls||''}" style="width:${max>0?Math.max(x.v>0?2:0,x.v/max*100).toFixed(1):0}%"></i></span><span class="bv num">${esc(fmt(x.v))}${x.sub?`<small>${esc(x.sub)}</small>`:''}</span></li>`).join('')}</ul>`}
function ivGroup(rows,keyFn,order){const m=new Map();rows.forEach(r=>{const k=keyFn(r);if(!m.has(k))m.set(k,[]);m.get(k).push(r)});
  let ks=[...m.keys()];if(order)ks=order.filter(k=>m.has(k)).concat(ks.filter(k=>!order.includes(k)));else ks.sort((a,b)=>(a==='Sin dato')-(b==='Sin dato')||ivAgg(m.get(b)).cap-ivAgg(m.get(a)).cap);
  return ks.map(k=>({k,rows:m.get(k),A:ivAgg(m.get(k))}))}
function ivTabla(groups,tot,lab,drill){return `<div class="tbl ivt"><table><thead><tr><th scope="col">${esc(lab)}</th><th scope="col" class="r">Operaciones</th><th scope="col" class="r">Participación</th><th scope="col" class="r">Capital otorgado</th><th scope="col" class="r">Saldo activo</th><th scope="col" class="r">Vencido</th><th scope="col" class="r">Morosidad</th></tr></thead><tbody>
  ${groups.map(g=>`<tr><th scope="row">${drill&&g.k!=='Sin dato'?`<button class="lnk" ${drill(g.k)}>${esc(g.l||g.k)} ›</button>`:esc(g.l||g.k)}</th><td class="r num">${g.A.n}</td><td class="r num">${ivP(tot?g.A.n/tot:null)}</td><td class="r num">${esc(ivU(g.A.cap))}</td><td class="r num">${esc(ivU(g.A.sal))}</td><td class="r num">${esc(ivU(g.A.ven))}</td><td class="r num">${ivP(g.A.mor)}</td></tr>`).join('')||'<tr><td colspan="7" class="meta">Sin financiamientos con estos filtros.</td></tr>'}
  </tbody></table></div>`}
function ivCobertura(rows){const n=rows.length||1,it=(l,c,hint)=>`<li><span>${l}</span><span class="bt"><i style="width:${(c/n*100).toFixed(1)}%" class="${c/n<.5?'a3':''}"></i></span><b class="num">${c} de ${rows.length}</b>${hint?`<small>${hint}</small>`:''}</li>`;
  const loc=rows.filter(r=>r.estado!=='Sin dato').length,dir=rows.filter(r=>r.locDir).length;
  return `<section class="card"><h3>Datos disponibles para el análisis</h3><p class="meta">Cuántos financiamientos tienen cargado cada dato. Se completan desde la ficha de cada cliente ("Completar datos del cliente" o "Editar crédito") o en la hoja de datos de clientes del equipo; lo que falta aparece como "Sin dato".</p>
   <ul class="ivcov">${it('Fecha de nacimiento',rows.filter(r=>r.edad!=null).length)}${it('Género',rows.filter(r=>r.gen!=='Sin dato').length)}${it('Estado de residencia',loc,dir?dir+' tomado de la dirección':'')}${it('Municipio o ciudad',rows.filter(r=>r.municipio||r.ciudad).length)}${it('Tipo de vehículo',rows.filter(r=>r.tipo!=='Sin dato').length)}${it('Condición (nuevo o usado)',rows.filter(r=>r.cond!=='Sin dato').length)}${it('Asesor comercial',rows.filter(r=>r.asesor!=='Sin asignar').length)}</ul></section>`}
function ivHead(t,sub){const B=ivBase(),hist=B.corte!==iso(new Date());return `<div class="ivhead"><div><p class="ivcr">Inteligencia de cartera · ${esc(t)}</p><h2>${esc(sub)}</h2><p class="meta">Cifras de la plataforma, conciliadas con contabilidad.</p></div>
   <div class="ivha"><span class="ivpill${hist?' hist':''}" title="${hist?'Estás viendo la cartera a una fecha pasada':'Datos al día de hoy'}"><i aria-hidden="true"></i>${hist?'Corte histórico':'Corte'} · ${esc(dmy(B.corte))}</span>${ivPuedeExportar()?'<button class="btn sm" id="iv_xl"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 4v11m0 0-4-4m4 4 4-4M5 20h14"/></svg>Exportar</button>':''}</div></div>`}
function intel(){if(!S.loaded)return '';const v=S.iv||'res';
  const nav=`<div class="fnav" role="tablist" aria-label="Vistas de inteligencia de cartera">${IV_TABS.map(([k,l])=>`<button role="tab" data-iv="${k}" aria-selected="${v===k}" aria-checked="${v===k}">${l}</button>`).join('')}</div>`;
  const body=v==='geo'?ivGeo():v==='edad'?ivEdadV():v==='gen'?ivGenV():v==='cos'?ivCos():v==='veh'?ivVeh():v==='car'?ivCar():ivRes();
  return nav+body.replace('<!--F-->',ivFiltros())}
function ivRes(){const rows=ivRows(),A=ivAgg(rows);
  const meses=ivGroup(rows,r=>r.cos,null).sort((a,b)=>a.k.localeCompare(b.k)).slice(-12);
  const sit=IV_SIT.map(s=>({l:s,v:rows.filter(r=>r.sit===s).length,sub:ivU(rows.filter(r=>r.sit===s).reduce((a,r)=>a+r.saldo,0))+' de saldo',cls:s==='Vencido'?'a4':s==='Castigado'?'cn':s==='Sin plan de cuotas'?'a1':'',btn:`data-ivset="sit" data-v="${esc(s)}"`})).filter(x=>x.v);
  const mar=ivGroup(rows,r=>r.marca).slice(0,8);
  return ivHead('Resumen','Dashboard general')+'<!--F-->'+ivKpis(A)+`<div class="fg">
   <section class="card"><h3>Colocaciones por mes de originación</h3><p class="meta">Capital otorgado por mes${meses.length===12?' (últimos 12 meses con colocaciones)':''}; el número es la cantidad de financiamientos. Toca un mes para filtrar.</p>${ivCols(meses.map(g=>({k:g.k,l:MES[+g.k.slice(5,7)-1].slice(0,3),y:g.k.slice(2,4),v:g.A.cap,n:g.A.n})))}</section>
   <section class="card"><h3>Situación de los financiamientos</h3><p class="meta">Cantidad y saldo por situación a la fecha de corte. Toca una para filtrar.</p>${ivBars(sit,x=>String(x))}
    ${A.sal>0?`<div class="ivstk" role="img" aria-label="Saldo activo: ${esc(ivP((A.sal-A.ven)/A.sal))} al corriente, ${esc(ivP(A.ven/A.sal))} vencido"><i style="width:${((A.sal-A.ven)/A.sal*100).toFixed(1)}%"></i><i class="v" style="width:${(A.ven/A.sal*100).toFixed(1)}%"></i></div><div class="leg"><span><i class="cl"></i>Saldo al corriente ${esc(ivU(A.sal-A.ven))}</span><span><i style="background:var(--red)"></i>Vencido ${esc(ivU(A.ven))}</span></div>`:''}</section>
   <section class="card"><h3>Capital otorgado por marca</h3><p class="meta">Las marcas con más capital colocado.</p>${ivBars(mar.map(g=>({l:g.k,v:g.A.cap,sub:g.A.n+(g.A.n===1?' unidad':' unidades'),btn:`data-ivset="marca" data-v="${esc(g.k)}"`})),ivU)}</section>
   ${ivCobertura(rows)}</div>`}
/* mapa */
function ivMapa(rows){const G=window.VE_GEO;if(!G)return '<p class="meta">No se pudo cargar el mapa.</p>';
  const by=new Map();ivGroup(rows,r=>r.estado).forEach(g=>by.set(g.k,g));const mx=Math.max(1,...[...by.values()].filter(g=>g.k!=='Sin dato').map(g=>g.A.cap));const sel=(S.ivGeo||[])[0]||ivF().est;
  const fill=g=>{if(!g)return '#eef0f6';const t=Math.sqrt(g.A.cap/mx);return `rgb(${Math.round(222-200*t)},${Math.round(232-170*t)},${Math.round(255-0*t)})`};
  const shapes=G.e.map(([n,d])=>{const g=by.get(n);return `<path d="${d}" fill="${fill(g)}" stroke="${n===sel?'#19195B':'#fff'}" stroke-width="${n===sel?2.2:0.8}" ${g?`data-ivgeo="${esc(n)}" tabindex="0" role="button" aria-label="${esc(n)}: ${g.A.n} financiamientos, ${esc(ivU(g.A.cap))}" class="ivst"`:''}><title>${esc(n)}${g?` · ${g.A.n} financiamientos · ${ivU(g.A.cap)}`:' · sin financiamientos'}</title></path>`}).join('');
  const pins=G.e.filter(([n])=>by.get(n)).map(([n,,c])=>{const g=by.get(n);const r=Math.min(26,11+Math.sqrt(g.A.n)*3);return `<g class="ivpin" aria-hidden="true"><circle cx="${c[0]}" cy="${c[1]}" r="${r.toFixed(1)}" fill="${n===sel?'#19195B':'#0047FF'}" stroke="#fff" stroke-width="2"/><text x="${c[0]}" y="${(c[1]+4.5).toFixed(1)}" text-anchor="middle" font-size="13" font-weight="700" fill="#fff">${g.A.n}</text></g>`}).join('');
  const sd=by.get('Sin dato');
  return `<svg class="ivmap" viewBox="0 0 ${G.w} ${G.h}" role="group" aria-label="Mapa de Venezuela por estado">${shapes}${pins}</svg>
   <div class="leg"><span><i style="background:rgb(222,232,255)"></i>Menos capital</span><span><i style="background:rgb(22,62,255)"></i>Más capital</span><span><i style="background:#eef0f6"></i>Sin financiamientos</span></div>
   ${sd?`<p class="meta" style="margin-top:8px">${sd.A.n} ${sd.A.n===1?'financiamiento no tiene':'financiamientos no tienen'} estado de residencia cargado y no aparecen en el mapa.</p>`:''}`}
function ivGeo(){const g=S.ivGeo||[],all=ivRows(),A=ivAgg(all);
  const crumbs=[['Venezuela',0],...g.map((x,i)=>[x,i+1])].map(([l,i],j,a)=>j===a.length-1?`<span class="ivcb on" aria-current="page">${esc(l)}</span>`:`<button class="ivcb" data-ivlvl="${i}">${esc(l)}</button>`).join('<span aria-hidden="true">/</span>');
  let groups,lab,drill;
  if(!g[0]){lab='Estado';groups=ivGroup(all,r=>r.estado);drill=k=>`data-ivgeo="${esc(k)}"`}
  else if(!g[1]){lab='Municipio o ciudad';groups=ivGroup(all,r=>r.municipio||r.ciudad||'Sin dato');drill=k=>`data-ivgeo1="${esc(k)}"`}
  else if(!g[2]){lab='Parroquia';groups=ivGroup(all,r=>r.parroquia||'Sin dato');drill=k=>`data-ivgeo2="${esc(k)}"`}
  else{lab='Sector';groups=ivGroup(all,r=>r.sector||'Sin dato');drill=null}
  const ed=IV_EDAD.map(t=>({l:t[1],v:all.filter(r=>r.tramo===t[0]).length})).filter(x=>x.v),ve=ivGroup(all,r=>r.marca).slice(0,6);
  return ivHead('Geografía','Distribución geográfica')+'<!--F-->'+ivKpis(A)+`<div class="fg ivgeo">
   <section class="card"><h3>Mapa de colocaciones</h3><p class="meta">Color según el capital otorgado; el número es la cantidad de financiamientos. Toca un estado para ver su detalle.</p>${ivMapa(ivRows(true))}</section>
   <section class="card"><h3>Explorar territorio</h3><nav class="ivcrumb" aria-label="Nivel territorial">${crumbs}</nav>${ivTabla(groups,all.length,lab,drill)}</section>
   <section class="card"><h3>Edades del territorio</h3>${ed.length?ivBars(ed,x=>String(x)):'<p class="meta">Sin datos.</p>'}</section>
   <section class="card"><h3>Vehículos del territorio</h3>${ve.length?ivBars(ve.map(x=>({l:x.k,v:x.A.n,sub:ivU(x.A.cap)})),x=>String(x)):'<p class="meta">Sin datos.</p>'}</section></div>`}
function ivEdadV(){const rows=ivRows(),A=ivAgg(rows),gs=ivGroup(rows,r=>r.tramo,IV_EDAD.map(t=>t[0])).map(g=>({...g,l:IV_EDAD.find(t=>t[0]===g.k)[1]}));
  const sd=gs.find(g=>g.k==='sd'),con=gs.filter(g=>g.k!=='sd'),m21=gs.find(g=>g.k==='m21');
  const prom=rows.filter(r=>r.edad!=null);
  return ivHead('Perfil etario','Perfil de los financiados')+'<!--F-->'+ivKpis(A)+`<section class="card" style="margin-bottom:14px"><h3>Distribución por edad</h3><p class="meta">Edad a la fecha de corte, calculada con la fecha de nacimiento.${prom.length?' Edad promedio: '+(prom.reduce((s,r)=>s+r.edad,0)/prom.length).toLocaleString('es-VE',{maximumFractionDigits:1})+' años.':''}${m21?' Hay '+m21.A.n+' '+(m21.A.n===1?'excepción menor':'excepciones menores')+' de 21 años.':''}</p>
    ${con.length?ivBars(con.map(g=>({l:g.l,v:g.A.n,sub:ivU(g.A.cap),cls:g.k==='m21'?'a2':'',btn:`data-ivset="edad" data-v="${g.k}"`})),x=>String(x)):'<p class="meta">Ningún financiamiento de esta selección tiene fecha de nacimiento cargada.</p>'}
    ${sd?`<p class="meta" style="margin-top:10px">${sd.A.n} ${sd.A.n===1?'financiamiento sin':'financiamientos sin'} fecha de nacimiento (${ivP(rows.length?sd.A.n/rows.length:null)} de la selección).</p>`:''}</section>
   <h3 class="sec">Indicadores por tramo</h3>${ivTabla(gs,rows.length,'Edad',null)}`}
function ivGenV(){const rows=ivRows(),A=ivAgg(rows),gs=ivGroup(rows,r=>r.gen,[...IV_GEN,'Sin dato']);const con=gs.filter(g=>g.k!=='Sin dato'),sd=gs.find(g=>g.k==='Sin dato');
  const tot=con.reduce((s,g)=>s+g.A.n,0);
  return ivHead('Género','Distribución por género')+'<!--F-->'+ivKpis(A)+`<div class="fg"><section class="card"><h3>Participación</h3><p class="meta">Financiamientos con el género cargado.</p>
    ${tot?`<div class="stk" role="img" aria-label="${con.map(g=>g.k+' '+ivP(g.A.n/tot)).join(', ')}">${con.map((g,i)=>`<i class="${i?'cvg':'cl'}" style="width:${(g.A.n/tot*100).toFixed(1)}%"></i>`).join('')}</div><div class="leg">${con.map((g,i)=>`<span><i class="${i?'cvg':'cl'}"></i>${esc(g.k)} ${g.A.n} · ${ivP(g.A.n/tot)}</span>`).join('')}</div>`:'<p class="meta">Ningún financiamiento de esta selección tiene el género cargado.</p>'}
    ${sd?`<p class="meta" style="margin-top:10px">${sd.A.n} ${sd.A.n===1?'financiamiento sin':'financiamientos sin'} género cargado.</p>`:''}</section>
   <section class="card"><h3>Comportamiento de pago</h3><p class="meta">Morosidad (vencido sobre saldo activo) y financiamientos con atraso.</p>${con.length?ivBars(con.map(g=>({l:g.k,v:(g.A.mor||0)*100,sub:g.A.nv+' de '+g.A.nViv+' con atraso',cls:'a3'})),x=>x.toLocaleString('es-VE',{maximumFractionDigits:1})+'%',Math.max(10,...con.map(g=>(g.A.mor||0)*100))):'<p class="meta">Sin datos.</p>'}</section></div>
   <h3 class="sec">Indicadores por género</h3>${ivTabla(gs,rows.length,'Género',null)}`}
/* cosechas */
const ivFinMes=m=>{const y=+m.slice(0,4),mo=+m.slice(5,7);return iso(new Date(y,mo,0))};
const ivSumMes=(m,i)=>{const d=new Date(+m.slice(0,4),+m.slice(5,7)-1+i,1);return d.getFullYear()+'-'+pad(d.getMonth()+1)};
let IVK={k:''};
function ivCosData(rows){const B=ivBase(),key=IVC.k+'|'+rows.map(r=>r.id).join(',');if(IVK.k===key)return IVK.v;const corte=B.corte,cm=corte.slice(0,7);
  const cos=ivGroup(rows.filter(r=>r.cos),r=>r.cos,null).sort((a,b)=>a.k.localeCompare(b.k));let maxM=0;
  const out=cos.map(g=>{const cells=[];for(let i=0;;i++){const m=ivSumMes(g.k,i);if(m>cm)break;const D=m===cm?corte:ivFinMes(m);
      const con=g.rows.filter(r=>(r.c.corte||'2026-12-01')<=D);if(!con.length){cells.push(null);continue}
      let cap=0,par=0;enFecha(D,()=>con.forEach(r=>{if(r.c.castigado)return;const k=calc(r.c),R=resumenFin(r.c,k);const s=Math.max(R.saldoAct,R.deudaVenc);if(s<=0.005)return;cap+=s;if(diasMora(k)>30)par+=s}));
      cells.push({v:cap>0?par/cap:0,par,cap,n:con.length,of:g.rows.length})}
    maxM=Math.max(maxM,cells.length);
    const el=g.rows.filter(r=>{const c=r.c;if(!c.proximo||!(+c.cuotasRest>0)||!r.orig)return false;return (c.corte||'')<=addDays(r.orig,35)&&addDays(due(c.proximo,0,c.dia),30)<=corte});
    const fpd=el.filter(r=>{const d0=due(r.c.proximo,0,r.c.dia),D=addDays(d0,30);return enFecha(D,()=>{const k=calc(r.c);return k.venc>0.005&&k.desde&&k.desde<=d0})}).length;
    const rec=g.A.cap>0?Math.max(0,g.A.cap-g.rows.reduce((s,r)=>s+r.saldo,0))/g.A.cap:null;
    return {k:g.k,A:g.A,cells,fpd,el:el.length,rec}});
  IVK={k:key,v:{out,maxM}};return IVK.v}
function ivCos(){const rows=ivRows(),A=ivAgg(rows),{out,maxM}=ivCosData(rows);const cols=Math.min(maxM,24),cl=v=>v==null?'':v<=.03?'c-ok':v<=.08?'c-mid':'c-bad';
  return ivHead('Cosechas','Cosechas crediticias')+'<!--F-->'+ivKpis(A)+`<section class="card" style="margin-bottom:14px"><h3>PAR 30 por cosecha y mes de vida</h3>
   <p class="meta">La plataforma tiene saldos y pagos desde el ${esc(dmy(S.cred.map(c=>c.corte||'2026-12-01').sort()[0]||''))}; la matriz se completa sola mes a mes. Cada fila agrupa los financiamientos originados en el mes; M0 es el mes de originación. Cada celda es el saldo de los financiamientos con más de 30 días de atraso sobre el saldo activo de la cosecha al cierre de ese mes. "s/h" significa que la plataforma no tiene histórico para esa fecha: los saldos y pagos se registran desde la fecha de corte de cada crédito.</p>
   <div class="tbl ivt" style="box-shadow:none;border:1px solid var(--line)"><table class="ivcos"><thead><tr><th scope="col">Originación</th><th scope="col" class="r">Operaciones</th><th scope="col" class="r">Capital</th>${Array.from({length:cols},(_,i)=>`<th scope="col" class="r">M${i}</th>`).join('')}</tr></thead><tbody>
   ${out.map(o=>`<tr><th scope="row"><button class="lnk" data-ivset="per" data-v="${o.k}">${esc(ivMesL(o.k))}</button></th><td class="r num">${o.A.n}</td><td class="r num">${esc(ivU(o.A.cap))}</td>${Array.from({length:cols},(_,i)=>{const c=o.cells[i];if(i>=o.cells.length)return '<td class="r meta">—</td>';if(!c)return '<td class="r meta" title="Sin histórico en la plataforma para esa fecha">s/h</td>';return `<td class="r num ${cl(c.v)}" title="${esc(ivU(c.par))} de ${esc(ivU(c.cap))}${c.n<c.of?' · con histórico: '+c.n+' de '+c.of:''}">${ivP(c.v)}${c.n<c.of?'*':''}</td>`}).join('')}</tr>`).join('')||`<tr><td colspan="${3+cols}" class="meta">Sin financiamientos con estos filtros.</td></tr>`}
   </tbody></table></div><p class="meta" style="margin-top:8px">* La celda incluye solo los financiamientos de la cosecha que ya tenían histórico en la plataforma a esa fecha.</p></section>
   <h3 class="sec">Seguimiento por cosecha</h3><div class="tbl ivt"><table><thead><tr><th scope="col">Originación</th><th scope="col" class="r">Operaciones</th><th scope="col" class="r">Capital otorgado</th><th scope="col" class="r">Saldo activo</th><th scope="col" class="r">Capital recuperado</th><th scope="col" class="r">Primera cuota impaga</th><th scope="col" class="r">Liquidados</th><th scope="col" class="r">Morosidad</th></tr></thead><tbody>
   ${out.map(o=>`<tr><th scope="row">${esc(ivMesL(o.k))}</th><td class="r num">${o.A.n}</td><td class="r num">${esc(ivU(o.A.cap))}</td><td class="r num">${esc(ivU(o.A.sal))}</td><td class="r num">${ivP(o.rec)}</td><td class="r num">${o.el?o.fpd+' de '+o.el:'—'}</td><td class="r num">${o.A.liq}</td><td class="r num">${ivP(o.A.mor)}</td></tr>`).join('')}
   </tbody></table></div>
   <section class="card" style="margin-top:14px"><h3>Cómo se calcula</h3><p class="meta" style="margin:0">PAR 30 = saldo activo de los financiamientos con más de 30 días de atraso / saldo activo de la cosecha al mismo corte (sin castigados ni liquidados). Capital recuperado = capital otorgado menos saldo activo, sobre el capital otorgado. Primera cuota impaga = financiamientos cuya primera cuota seguía sin pagarse 30 días después de vencer; solo se mide en los créditos cuyo plan de cuotas arranca en la originación.</p></section>`}
function ivVeh(){const rows=ivRows(),A=ivAgg(rows),mar=ivGroup(rows,r=>r.marca),sm=(S.ivMarcaAb&&mar.some(g=>g.k===S.ivMarcaAb)?S.ivMarcaAb:'')||(mar[0]&&mar[0].k)||'';
  const mod=sm?ivGroup(rows.filter(r=>r.marca===sm),r=>r.modelo):[];
  const dist=(fn,order)=>ivGroup(rows,fn,order).map(g=>({l:g.k,v:g.A.n,sub:ivU(g.A.cap)}));
  return ivHead('Vehículos','Vehículos financiados')+'<!--F-->'+ivKpis(A)+`<div class="fg">
   <section class="card"><h3>Unidades y capital por marca</h3><p class="meta">Toca una marca para ver sus modelos.</p>${ivBars(mar.map(g=>({l:g.k,v:g.A.cap,sub:g.A.n+(g.A.n===1?' unidad':' unidades'),btn:`data-ivmab="${esc(g.k)}"`,sel:g.k===sm})),ivU)}</section>
   <section class="card"><h3>${sm?'Modelos de '+esc(sm):'Modelos'}</h3>${sm?ivBars(mod.map(g=>({l:g.k,v:g.A.cap,sub:g.A.n+(g.A.n===1?' unidad':' unidades')})),ivU):'<p class="meta">Selecciona una marca.</p>'}</section>
   <section class="card"><h3>Año del vehículo</h3>${ivBars(dist(r=>r.anio).sort((a,b)=>(a.l==='Sin dato')-(b.l==='Sin dato')||b.l.localeCompare(a.l)),x=>String(x))}</section>
   <section class="card"><h3>Tipo de vehículo</h3>${ivBars(dist(r=>r.tipo),x=>String(x))}<h3 style="margin-top:18px">Condición</h3>${ivBars(dist(r=>r.cond,['Nuevo','Usado','Sin dato']),x=>String(x))}</section></div>
   <h3 class="sec">Indicadores por marca</h3>${ivTabla(mar,rows.length,'Marca',k=>`data-ivset="marca" data-v="${esc(k)}"`)}`}
function ivCar(){const rows=[...ivRows()].sort((a,b)=>b.saldo-a.saldo),A=ivAgg(rows);const lim=S.ivLim||100;
  return ivHead('Cartera','Detalle de operaciones')+'<!--F-->'+ivKpis(A)+`<p class="count">${rows.length} ${rows.length===1?'financiamiento':'financiamientos'} con los filtros aplicados${rows.length>lim?' · se muestran los '+lim+' de mayor saldo':''}.</p>
   <div class="tbl ivt"><table><thead><tr><th scope="col">Cliente</th><th scope="col">Originación</th><th scope="col">Ubicación</th><th scope="col" class="r">Edad</th><th scope="col">Género</th><th scope="col">Vehículo</th><th scope="col" class="r">Capital otorgado</th><th scope="col" class="r">Saldo activo</th><th scope="col" class="r">Vencido</th><th scope="col" class="r">Días de atraso</th><th scope="col">Situación</th><th scope="col">Asesor</th></tr></thead><tbody>
   ${rows.slice(0,lim).map(r=>`<tr><th scope="row"><button class="lnk" data-c="${esc(r.id)}">${esc(r.cliente)}</button><br><span class="meta">${esc(r.id)} · ${esc(r.cartera==='Vegas'?'Cartera Vegas':'Llévatelo')}</span></th><td>${esc(dmy(r.orig))}</td><td>${esc(r.estado)}${r.municipio||r.ciudad?'<br><span class="meta">'+esc(r.municipio||r.ciudad)+'</span>':''}</td><td class="r num">${r.edad??'—'}</td><td>${esc(r.gen)}</td><td>${esc(r.marca+' '+(r.modelo==='Sin dato'?'':r.modelo))}<br><span class="meta">${esc(r.anio)}${r.cond!=='Sin dato'?' · '+esc(r.cond):''}</span></td><td class="r num">${esc(ivU(r.fin))}</td><td class="r num">${esc(ivU(r.saldo))}</td><td class="r num">${esc(ivU(r.venc))}</td><td class="r num">${r.dias||'—'}</td><td><span class="tag ${r.sit==='Vencido'?'t-v':r.sit==='Al día'||r.sit==='Liquidado'?'t-ok':r.sit==='Castigado'?'t-v':'t-n'}">${esc(r.sit)}</span></td><td>${esc(r.asesor)}</td></tr>`).join('')||'<tr><td colspan="12" class="meta">Sin financiamientos con estos filtros.</td></tr>'}
   </tbody></table></div>${rows.length>lim?'<p style="text-align:center;margin-top:12px"><button class="btn o" id="iv_mas">Ver más</button></p>':''}`}
/* exportación */
function ivPuedeExportar(){return !!(S.super||(S.me&&S.me.exportar===true))}
function ivFiltrosTxt(){const f=ivF(),g=S.ivGeo||[],o=[];if(f.per)o.push('Originación: '+(f.per.length===4?'año '+f.per:ivMesL(f.per)));o.push('Corte: '+dmy(ivCorte()));
  if(f.est)o.push('Estado: '+f.est);if(g.length)o.push('Territorio: '+g.join(' / '));if(f.edad)o.push('Edad: '+IV_EDAD.find(t=>t[0]===f.edad)[1]);if(f.gen)o.push('Género: '+f.gen);if(f.marca)o.push('Marca: '+f.marca);if(f.sit)o.push('Situación: '+f.sit);if(f.ases)o.push('Asesor: '+f.ases);if(f.cart)o.push('Cartera: '+f.cart);return o}
function ivExportar(){if(!ivPuedeExportar()){toast('Tu perfil no tiene permiso para exportar.');return}const n=ivRows().length;
  open('Exportar información',`<p class="meta" style="margin:0 0 12px">Se exportan ${n} ${n===1?'financiamiento':'financiamientos'} con los filtros aplicados. La exportación queda registrada con tu usuario, la fecha y los filtros.</p><ul class="meta" style="margin:0 0 14px;padding-left:18px">${ivFiltrosTxt().map(x=>`<li>${esc(x)}</li>`).join('')}</ul>
   <div class="qa" style="margin:0"><button class="btn" data-ivx="xlsx">Excel</button><button class="btn o" data-ivx="csv">CSV</button></div>`,'')}
async function ivDescargar(fmt){const rows=[...ivRows()].sort((a,b)=>b.saldo-a.saldo),B=ivBase();
  const H=['ID','Cliente','Cartera','Fecha de originación','Cosecha','Estado','Municipio','Ciudad','Parroquia','Sector','Ubicación tomada de la dirección','Edad','Tramo de edad','Género','Marca','Modelo','Año','Tipo','Condición','Precio de venta','Capital otorgado','Inicial (%)','Plazo (cuotas)','Saldo activo','Vencido','Días de atraso','Situación','Asesor'];
  const D=rows.map(r=>[r.id,r.cliente,r.cartera==='Vegas'?'Cartera Vegas':'Llévatelo',r.orig,r.cos,r.estado,r.municipio,r.ciudad,r.parroquia,r.sector,r.locDir?'Sí':'',r.edad??'',IV_EDAD.find(t=>t[0]===r.tramo)[1],r.gen,r.marca,r.modelo,r.anio,r.tipo,r.cond,+r.pre.toFixed(2),+r.fin.toFixed(2),r.ini==null?'':+(r.ini*100).toFixed(1),r.plazo||'',+r.saldo.toFixed(2),+r.venc.toFixed(2),r.dias||0,r.sit,r.asesor]);
  const name='Inteligencia de cartera '+B.corte;let blob;
  if(fmt==='csv'){const q=v=>{const s=String(v??'');return /[",;\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s};blob=new Blob(['\ufeff'+[H,...D].map(r=>r.map(q).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'})}
  else{if(!window.XLSX){toast('No se pudo preparar el Excel.');return}const wb=XLSX.utils.book_new();
    const info=[['Llévatelo · Centro de Gestión'],['Inteligencia de cartera'],['Exportado por',S.uid],['Fecha de exportación',new Date().toLocaleString('es-VE',{timeZone:'America/Caracas'})],[],['Filtros'],...ivFiltrosTxt().map(x=>[x])];
    const ws=XLSX.utils.aoa_to_sheet([H,...D]);ws['!cols']=H.map((h,i)=>({wch:Math.max(10,Math.min(32,h.length+2,...D.slice(0,50).map(r=>String(r[i]??'').length+2)))}));
    XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(info),'Información');XLSX.utils.book_append_sheet(wb,ws,'Operaciones');
    blob=new Blob([XLSX.write(wb,{type:'array',bookType:'xlsx'})],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})}
  try{await fs.collection(PFX+'exportes').add({por:S.uid,en:nowIso(),vista:'inteligencia/'+(S.iv||'res'),formato:fmt,filas:rows.length,filtros:ivFiltrosTxt().join(' · ').slice(0,900)})}
  catch(x){toast('No se pudo registrar la exportación; no se descargó el archivo.');return}
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name+'.'+fmt;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1500);close();toast('Archivo descargado.')}
document.addEventListener('keydown',e=>{const p=e.target&&e.target.closest&&e.target.closest('path[data-ivgeo]');if(p&&(e.key==='Enter'||e.key===' ')){e.preventDefault();p.dispatchEvent(new MouseEvent('click',{bubbles:true}))}});
function ivClick(t){
  if(t.dataset.iv){S.iv=t.dataset.iv;S.ivLim=100;render();window.scrollTo(0,0);return true}
  if(t.dataset.ivset){const f=ivF(),k=t.dataset.ivset;f[k]=f[k]===t.dataset.v?'':t.dataset.v;if(k==='est')S.ivGeo=[];render();return true}
  if(t.dataset.ivgeo){S.ivGeo=[t.dataset.ivgeo];if(S.iv!=='geo')S.iv='geo';render();return true}
  if(t.dataset.ivgeo1){S.ivGeo=[(S.ivGeo||[])[0],t.dataset.ivgeo1];render();return true}
  if(t.dataset.ivgeo2){S.ivGeo=[(S.ivGeo||[])[0],(S.ivGeo||[])[1],t.dataset.ivgeo2];render();return true}
  if(t.dataset.ivlvl!=null){S.ivGeo=(S.ivGeo||[]).slice(0,+t.dataset.ivlvl);render();return true}
  if(t.dataset.ivmab){S.ivMarcaAb=S.ivMarcaAb===t.dataset.ivmab?'':t.dataset.ivmab;render();return true}
  if(t.id==='iv_ftog'){S.ivFOpen=!S.ivFOpen;render();const n=$('iv_ftog');n&&n.focus();return true}
  if(t.dataset.ivrm){const k=t.dataset.ivrm;if(k==='corte')S.ivCorte='';else if(k==='geo')S.ivGeo=[];else{ivF()[k]='';if(k==='est')S.ivGeo=[]}render();const n=$('iv_ftog');n&&n.focus();return true}
  if(t.id==='iv_clr'){S.ivf=null;S.ivGeo=[];S.ivCorte='';S.ivMarcaAb='';render();return true}
  if(t.id==='iv_xl'){ivExportar();return true}
  if(t.dataset.ivx){ivDescargar(t.dataset.ivx);return true}
  if(t.id==='iv_mas'){S.ivLim=(S.ivLim||100)+100;render();return true}
  return false}
function ivChange(t){if(t.dataset&&t.dataset.ivf){const k=t.dataset.ivf;ivF()[k]=t.value;if(k==='est')S.ivGeo=t.value?[t.value]:[];render();const n=$(t.id);n&&n.focus();return true}
  if(t.id==='iv_corte'){const v=t.value,h=iso(new Date());S.ivCorte=v&&v<h?v:'';render();const n=$('iv_corte');n&&n.focus();return true}
  if(t.id==='c_estado'){ivLlenarListas();return true}if(t.id==='c_municipio'){ivLlenarListas();return true}return false}
/* catálogo territorial en el formulario del crédito */
function ivLlenarListas(){const C=window.VE_CAT||{},e=$('c_estado')&&$('c_estado').value,m=$('c_municipio')&&$('c_municipio').value;
  const dl=(id,arr)=>{const n=$(id);if(n)n.innerHTML=[...new Set(arr)].sort((a,b)=>a.localeCompare(b,'es')).map(x=>`<option value="${esc(x)}"></option>`).join('')};
  const E=C[e];dl('dl_mun',E?Object.keys(E.m):[]);dl('dl_ciu',E?(E.c.length?E.c:[E.k]):[]);dl('dl_par',E?(E.m[m]||Object.values(E.m).flat()):[]);
  const vals=k=>S.cred.map(c=>c[k]).filter(Boolean);dl('dl_sec',vals('sector'));dl('dl_mar',vals('marca').concat(S.cred.map(ivMarca)).filter(x=>x!=='Sin dato'));dl('dl_mod',vals('modelo'))}

/* ===== Plataforma: Firebase, acceso y perfiles ===== */
const APP_V=(((document.currentScript||{}).src||'').match(/[?&]v=([\w-]+)/)||[])[1]||''; /* sale de la etiqueta <script> de index.html: un solo lugar que cambiar */
/* Actualización: al abrir, cada 5 minutos y al volver a la pestaña, si hay versión nueva se recarga sola (sin interrumpir un formulario abierto). */
async function chkVer(force){try{const h=await (await fetch('./?_='+Date.now(),{cache:'no-store'})).text();const v=(h.match(/app\.js\?v=([\w-]+)/)||[])[1];if(!v||!APP_V||v===APP_V)return;
  const busy=!!$('sheet')&&$('sheet').classList.contains('on');if(busy&&!force){chkVer.pend=v;return}
  if(sessionStorage.getItem('cyc_up')===v)return;sessionStorage.setItem('cyc_up',v);location.replace(location.pathname+'?v='+v)}catch(e){}}
chkVer(true);setInterval(()=>chkVer(false),300000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)chkVer(false)});
const FB={apiKey:"AIzaSyB5lHsxjTgIhekIHUm0TBPs7zyLzvWbclM",authDomain:"llevatelo-aliados.firebaseapp.com",projectId:"llevatelo-aliados",storageBucket:"llevatelo-aliados.firebasestorage.app",appId:"1:923491901984:web:9c7fbfd99043f66961d245"};
const RECAPTCHA_KEY='6LdawzIuAAAAAGfCZKudFdvDKSEngW-L7DWaUQIL';
const DOMINIO='@llevatelo.com.ve',SUPER='luis@llevatelo.com.ve',PFX='cyc_';
/* Correos fuera del dominio autorizados como caso excepcional, con los únicos módulos que pueden tener. */
const EXCEP={'jaregon5@gmail.com':['cumplimiento'],'samuelalejandrosapf@gmail.com':['alquiler']};
const MODS=[['cobranza','Cobranza','Cartera, registro de pagos y gestiones, reporte diario'],['credito','Crédito','Análisis de solicitudes, score y comportamiento de pago'],['admin','Administración','Validar pagos, emitir recibos, editar créditos y conciliar alquileres'],['finanzas','Finanzas','Indicadores, flujo esperado e informes (solo lectura)'],['cumplimiento','Cumplimiento','Veredicto de cumplimiento (Agile Check y PEP) antes de enviar Acredita'],['comercial','Comercial','Ventas: cotizaciones de seguros y tabla definitiva'],['legal','Legal','Ventas: revisión de documentos, contrato, notaría y firma'],['mercadeo','Mercadeo','Ventas: publicación de vehículos, material POP y entrega'],['operaciones','Operaciones','Ventas: seguros, GPS, INTT y servicios con proveedores'],['aliados','Aliados','Concesionarios aliados: aprobación, cuentas y asesores, propuestas del simulador'],['alquiler','Alquiler','Reservas, entregas y devoluciones de los vehículos en alquiler'],['tecnologia','Tecnología','Procesos automáticos del servidor: revisión contable (solo lectura)']];
let fs=null,auth=null,started=false,unsubs=[];
firebase.initializeApp(FB);
try{if(firebase.appCheck)firebase.appCheck().activate(new firebase.appCheck.ReCaptchaEnterpriseProvider(RECAPTCHA_KEY),true)}catch(e){}
auth=firebase.auth();fs=firebase.firestore();
auth.languageCode='es';
const wrapQ=qs=>({docs:qs.docs.map(d=>({id:d.id,data:()=>d.data()}))});
db={collection:n=>{const ref=fs.collection(PFX+n);return {onSnapshot:(ok,err)=>{const u=ref.onSnapshot(qs=>ok(wrapQ(qs)),err);unsubs.push(u);return u},add:d=>ref.add(d),doc:id=>db.doc(n+'/'+id)}},
  doc:p=>{const [c,i]=p.split('/');const r=fs.collection(PFX+c).doc(i);return {set:d=>r.set(d),update:d=>r.update(d),delete:()=>r.delete(),get:()=>r.get()}}};
downloads={save:async({filename,data})=>{const blob=data instanceof Blob?data:new Blob([data]);const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),5000);return {status:'saved'}}};
function fileToData(f){return new Promise((res,rej)=>{
  if(f.type==='application/pdf'){if(f.size>700*1024)return rej({code:'too_large',message:'El PDF pesa más de 700 KB.'});const r=new FileReader();r.onload=()=>res(r.result);r.onerror=()=>rej({code:'read'});r.readAsDataURL(f);return}
  const img=new Image(),url=URL.createObjectURL(f);img.onload=()=>{let w=img.naturalWidth,h=img.naturalHeight,m=1600;if(Math.max(w,h)>m){const k=m/Math.max(w,h);w=Math.round(w*k);h=Math.round(h*k)}
    const cv=document.createElement('canvas');let q=.78,out='';for(let i=0;i<6;i++){cv.width=w;cv.height=h;const cx=cv.getContext('2d');cx.fillStyle='#fff';cx.fillRect(0,0,w,h);cx.drawImage(img,0,0,w,h);out=cv.toDataURL('image/jpeg',q);if(out.length<850000)break;q-=.12;w=Math.round(w*.82);h=Math.round(h*.82)}
    URL.revokeObjectURL(url);out.length<1000000?res(out):rej({code:'too_large'})};img.onerror=()=>{URL.revokeObjectURL(url);rej({code:'unsupported_type'})};img.src=url})}
assets={upload:async(f,o)=>{const data=await fileToData(f);const r=await fs.collection(PFX+'capturas').add({data,tipo:f.type==='application/pdf'?'pdf':'img',por:S.uid,en:nowIso()});S.caps[r.id]=data;return {id:r.id}}};
function capSrc(id){if(S.caps[id])return S.caps[id];if(!S.capLoading[id]){S.capLoading[id]=1;fs.collection(PFX+'capturas').doc(id).get().then(d=>{if(d.exists){S.caps[id]=d.data().data;render()}}).catch(()=>{})}return ''}
function abrirPdf(id){const d=S.caps[id];if(!d){capSrc(id);toast('Cargando el PDF…');return}const b64=d.split(',')[1],bin=atob(b64),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);const url=URL.createObjectURL(new Blob([u],{type:'application/pdf'}));window.open(url,'_blank','noopener');setTimeout(()=>URL.revokeObjectURL(url),60000)}
async function guardarValidacion(pid,vdoc){
  const cref=fs.collection(PFX+'config').doc('recibos'),vref=fs.collection(PFX+'validaciones').doc(pid);
  return fs.runTransaction(async tx=>{const cs=await tx.get(cref);let m=RECIBO_BASE;Object.values(S.val).forEach(v=>{const n=v.recibo&&+v.recibo.numero;if(n>m)m=n});const n=Math.max(m,cs.exists?(+cs.data().ultimo||0):0)+1;
    vdoc.recibo.numero=n;tx.set(cref,{ultimo:n,en:nowIso(),por:S.uid});tx.set(vref,vdoc);return n})}
/* ---- pantallas de acceso ---- */
const corp=e=>{const x=String(e||'').toLowerCase().trim();return x.endsWith(DOMINIO)||!!EXCEP[x]};
const authErr=c=>({'auth/email-already-in-use':'Ese correo ya tiene una cuenta. Inicia sesión.','auth/invalid-credential':'Correo o contraseña incorrectos.','auth/wrong-password':'Correo o contraseña incorrectos.','auth/user-not-found':'No hay una cuenta con ese correo. Crea una.','auth/weak-password':'La contraseña debe tener al menos 8 caracteres.','auth/invalid-email':'Escribe un correo válido.','auth/too-many-requests':'Demasiados intentos. Espera unos minutos.','auth/network-request-failed':'Sin conexión. Revisa tu internet.'}[c]||'No se pudo completar. Inténtalo de nuevo.');
function gate(view,extra){
  document.body.classList.add('gated');const g=$('gate');g.hidden=false;
  const u=auth.currentUser;
  const card={
   login:`<h2 id="gt">Iniciar sesión</h2><p class="meta">Usa tu correo corporativo de Llévatelo.</p>
    <form class="form" id="fl" novalidate><div class="f"><label for="l_e">Correo corporativo</label><input id="l_e" type="email" autocomplete="username" placeholder="nombre${DOMINIO}" required></div>
    <div class="f"><label for="l_p">Contraseña</label><input id="l_p" type="password" autocomplete="current-password" required></div><p class="er" id="l_er" role="alert" hidden></p>
    <button class="btn wide" id="l_s">Entrar</button></form>
    <div class="gl"><button class="lnk" data-gv="reset">¿Olvidaste tu contraseña?</button><span>¿Primera vez? <button class="lnk" data-gv="signup">Crea tu cuenta</button></span></div>`,
   signup:`<h2 id="gt">Crear cuenta</h2><p class="meta">Solo para correos ${DOMINIO}. Después de verificar tu correo, un superadministrador te asigna los módulos.</p>
    <form class="form" id="fr2" novalidate><div class="f"><label for="r_n">Nombre y apellido</label><input id="r_n" autocomplete="name" required></div>
    <div class="f"><label for="r_e">Correo corporativo</label><input id="r_e" type="email" autocomplete="username" placeholder="nombre${DOMINIO}" required></div>
    <div class="two"><div class="f"><label for="r_p">Contraseña</label><input id="r_p" type="password" autocomplete="new-password" minlength="8" required aria-describedby="r_h"><span class="hint" id="r_h">Mínimo 8 caracteres.</span></div>
    <div class="f"><label for="r_p2">Repite la contraseña</label><input id="r_p2" type="password" autocomplete="new-password" required></div></div>
    <p class="er" id="r_er" role="alert" hidden></p><button class="btn wide" id="r_s">Crear cuenta</button></form>
    <div class="gl"><span>¿Ya tienes cuenta? <button class="lnk" data-gv="login">Inicia sesión</button></span></div>`,
   reset:`<h2 id="gt">Recuperar contraseña</h2><p class="meta">Te enviamos un enlace para crear una nueva.</p>
    <form class="form" id="fp2" novalidate><div class="f"><label for="p_e2">Correo corporativo</label><input id="p_e2" type="email" autocomplete="username" required></div><p class="er" id="p_er" role="alert" hidden></p><button class="btn wide" id="p_s2">Enviar enlace</button></form>
    <div class="gl"><button class="lnk" data-gv="login">Volver a iniciar sesión</button></div>`,
   verify:`<h2 id="gt">Verifica tu correo</h2><p>Te enviamos un enlace a <b>${esc(u&&u.email)}</b>. Ábrelo desde tu correo y vuelve aquí. Si no lo ves, revisa la carpeta de spam.</p>
    <div class="qa" style="margin-top:14px"><button class="btn" id="v_ok">Ya lo verifiqué</button><button class="btn o" id="v_re">Reenviar correo</button></div><div class="gl"><button class="lnk" id="g_out">Usar otra cuenta</button></div>`,
   wait:`<h2 id="gt">Tu cuenta está lista</h2><p>Todavía no tienes módulos asignados. Ya le avisamos a los superadministradores; apenas te den acceso, esta pantalla se abre sola.</p><div class="note info" style="margin-top:12px">Conectado como ${esc(u&&u.email)}</div><div class="gl"><button class="lnk" id="g_out">Cerrar sesión</button></div>`,
   off:`<h2 id="gt">Acceso desactivado</h2><p>Tu perfil está desactivado. Si crees que es un error, escríbele a un superadministrador.</p><div class="gl"><button class="lnk" id="g_out">Cerrar sesión</button></div>`,
   device:`<h2 id="gt">Este equipo no está autorizado</h2><p>Tu cuenta solo se puede abrir desde los equipos que aprobó un superadministrador. Ya le enviamos la solicitud para este equipo (${esc(devName())}); apenas la apruebe, esta pantalla se abre sola.</p><div class="note info" style="margin-top:12px">Conectado como ${esc(u&&u.email)}</div><div class="gl"><button class="lnk" id="g_out">Cerrar sesión</button></div>`,
   devoff:`<h2 id="gt">Equipo sin acceso</h2><p>Un superadministrador retiró el acceso de este equipo. Si necesitas usarlo, pídele que lo vuelva a autorizar.</p><div class="gl"><button class="lnk" id="g_out">Cerrar sesión</button></div>`,
   blocked:`<h2 id="gt">Solo correos corporativos</h2><p>Esta plataforma es solo para cuentas ${DOMINIO}. Entraste con ${esc(u&&u.email)}.</p><div class="gl"><button class="lnk" id="g_out">Cerrar sesión</button></div>`,
   error:`<h2 id="gt">No se pudo conectar</h2><p>${esc(extra||'Revisa tu conexión y recarga la página.')}</p><div class="gl"><button class="lnk" id="g_out">Cerrar sesión</button></div>`,
   loading:`<div class="sk" style="width:60%"></div><div class="sk"></div><div class="sk" style="width:80%"></div>`
  }[view];
  $('gcard').innerHTML=card;$('gcard').setAttribute('aria-busy',view==='loading');
  const f=$('gcard').querySelector('input');if(f)setTimeout(()=>f.focus(),30);
  const fl=$('fl');if(fl)fl.onsubmit=async e=>{e.preventDefault();const em=$('l_e').value.trim().toLowerCase(),pw=$('l_p').value,er=$('l_er');er.hidden=true;
    if(!corp(em)){er.hidden=false;er.textContent='Usa tu correo '+DOMINIO+'.';return}$('l_s').disabled=true;
    try{await auth.signInWithEmailAndPassword(em,pw)}catch(x){er.hidden=false;er.textContent=authErr(x.code);$('l_s').disabled=false}};
  const fr=$('fr2');if(fr)fr.onsubmit=async e=>{e.preventDefault();const n=$('r_n').value.trim(),em=$('r_e').value.trim().toLowerCase(),p1=$('r_p').value,p2=$('r_p2').value,er=$('r_er');er.hidden=true;
    const bad=!n?'Escribe tu nombre.':!corp(em)?'Solo se aceptan correos '+DOMINIO+'.':p1.length<8?'La contraseña debe tener al menos 8 caracteres.':p1!==p2?'Las contraseñas no coinciden.':'';
    if(bad){er.hidden=false;er.textContent=bad;return}$('r_s').disabled=true;
    try{const c=await auth.createUserWithEmailAndPassword(em,p1);await c.user.updateProfile({displayName:n});await c.user.sendEmailVerification();gate('verify')}catch(x){er.hidden=false;er.textContent=authErr(x.code);$('r_s').disabled=false}};
  const fp=$('fp2');if(fp)fp.onsubmit=async e=>{e.preventDefault();const em=$('p_e2').value.trim().toLowerCase(),er=$('p_er');if(!corp(em)){er.hidden=false;er.textContent='Usa tu correo '+DOMINIO+'.';return}
    try{await auth.sendPasswordResetEmail(em)}catch(x){}er.hidden=false;er.style.color='var(--okt)';er.textContent='Si el correo tiene cuenta, te llegará el enlace en unos minutos.'};
  if($('v_ok'))$('v_ok').onclick=async()=>{await auth.currentUser.reload();if(auth.currentUser.emailVerified){await auth.currentUser.getIdToken(true);onUser(auth.currentUser)}else toast('Todavía no aparece verificado. Abre el enlace del correo.')};
  if($('v_re'))$('v_re').onclick=async()=>{try{await auth.currentUser.sendEmailVerification();toast('Te reenviamos el correo.')}catch(x){toast(authErr(x.code))}};
  if($('g_out'))$('g_out').onclick=salir;
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-gv]');if(b){e.preventDefault();gate(b.dataset.gv)}});
async function salir(){if(devUnsub){devUnsub();devUnsub=null}S.devOk=false;unsubs.forEach(u=>{try{u()}catch{}});unsubs=[];if(window.ALQ)ALQ.parar();started=false;S.loaded=false;await auth.signOut();location.reload()}
let perfilUnsub=null,devUnsub=null;
function entrar(){let r=null;try{r=localStorage.getItem('cob_role')}catch{}
  if(!S.mods.includes(S.role)||!started)S.role=S.mods.includes(r)?r:S.mods[0];
  if(!started){S.tab=INICIO[S.role];document.body.classList.remove('gated');$('gate').hidden=true;$('app').hidden=false;startData()}else render()}
function devId(){let d=null;try{d=localStorage.getItem('cyc_dev')}catch{}if(!d){d=(crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+Math.random().toString(36).slice(2)).replace(/[^A-Za-z0-9-]/g,'');try{localStorage.setItem('cyc_dev',d)}catch{}}return d}
function devName(){const u=navigator.userAgent;const b=/Edg\//.test(u)?'Edge':/OPR\//.test(u)?'Opera':/Chrome\//.test(u)?'Chrome':/Firefox\//.test(u)?'Firefox':/Safari\//.test(u)?'Safari':'Navegador';const o=/Windows/.test(u)?'Windows':/Android/.test(u)?'Android':/iPhone|iPad/.test(u)?'iPhone o iPad':/Mac OS X/.test(u)?'Mac':/Linux/.test(u)?'Linux':'otro sistema';return b+' en '+o}
async function vigilarEquipo(em){
  if(devUnsub)return;const id=em+'__'+devId(),ref=fs.collection(PFX+'dispositivos').doc(id),idx=fs.collection(PFX+'dispositivos_idx').doc(em);
  try{const d=await ref.get();if(!d.exists){const ix=await idx.get();const first=!ix.exists,auto=first||em===SUPER;const b=fs.batch();
      b.set(ref,{email:em,dev:devId(),nombre:devName(),estado:auto?'aprobado':'pendiente',creado:nowIso(),ultimo:nowIso()});if(first)b.set(idx,{email:em,creado:nowIso()});await b.commit()}
    else if(d.data().estado==='aprobado')ref.update({ultimo:nowIso()}).catch(()=>{})}
  catch(x){return gate('error','No se pudo verificar este equipo. Recarga la página.')}
  devUnsub=ref.onSnapshot(d=>{const e=d.exists?d.data().estado:'eliminado';
    if(e==='aprobado'){S.devOk=true;entrar()}else{S.devOk=false;if(started){unsubs.forEach(u=>{try{u()}catch{}});unsubs=[];started=false;S.loaded=false;$('app').hidden=true}gate(e==='pendiente'?'device':'devoff')}},()=>gate('error','No se pudo verificar este equipo.'));
}
/* El simulador de aliados (mismo dominio) cierra la sesión tras 2 h sin actividad; marcamos actividad aquí también. */
function llvTouch(){try{localStorage.setItem('llv-act',String(Date.now()))}catch(e){}}
llvTouch();{let l=0;['pointerdown','keydown','scroll','touchstart'].forEach(ev=>addEventListener(ev,()=>{const n=Date.now();if(n-l>30000){l=n;llvTouch()}},{passive:true}))}
async function onUser(u){
  if(u)llvTouch();
  if(perfilUnsub){perfilUnsub();perfilUnsub=null}
  if(!u)return gate('login');
  const em=(u.email||'').toLowerCase();
  if(!corp(em))return gate('blocked');
  if(!u.emailVerified)return gate('verify');
  gate('loading');
  const pref=fs.collection(PFX+'perfiles').doc(em);
  if(em===SUPER){try{const d=await pref.get();if(!d.exists)await pref.set({email:em,nombre:u.displayName||'Luis Arráez',modulos:MODS.map(m=>m[0]),superadmin:true,activo:true,actualizadoPor:em,actualizado:nowIso()})}catch(x){return gate('error','No se pudo preparar tu perfil. Revisa que las reglas de seguridad estén publicadas en Firebase.')}}
  perfilUnsub=pref.onSnapshot(async d=>{
    if(!d.exists){try{await fs.collection(PFX+'solicitudes').doc(em).set({email:em,nombre:u.displayName||em,creado:nowIso()})}catch(x){}return gate('wait')}
    onUser._re=0;const p=d.data();if(!p.activo)return gate('off');
    S.me=p;S.uid=em;S.super=!EXCEP[em]&&(em===SUPER||!!p.superadmin);
    S.mods=S.super?MODS.map(m=>m[0]):MODS.map(m=>m[0]).filter(m=>(p.modulos||[]).includes(m)&&(!EXCEP[em]||EXCEP[em].includes(m)));
    if(!S.mods.length)return gate('wait');
    S.canEdit=S.mods.includes('admin');S.canWrite=S.mods.includes('cobranza')||S.mods.includes('admin');
    if(!S.devOk){vigilarEquipo(em);return}
    entrar();
  },async err=>{
    // Permiso negado al leer el propio perfil: casi siempre es una credencial vieja (correo recién verificado) o la
    // verificación de seguridad del navegador (App Check). Se renueva todo y se reintenta una vez antes de mostrar el error.
    if(perfilUnsub){perfilUnsub();perfilUnsub=null}
    if(err&&err.code==='permission-denied'&&!onUser._re){onUser._re=1;
      try{await u.reload()}catch(x){}try{await u.getIdToken(true)}catch(x){}
      try{if(firebase.appCheck)await firebase.appCheck().getToken(true)}catch(x){}
      return onUser(auth.currentUser||u)}
    let ac=true;try{if(firebase.appCheck)await firebase.appCheck().getToken(false)}catch(x){ac=false}
    gate('error',!ac?'La verificación de seguridad de este navegador no respondió. Recarga la página; si sigue igual, entra desde Chrome o desactiva el bloqueador de contenido para este sitio.'
      :err&&err.code==='permission-denied'?'No se pudo leer tu perfil. Cierra sesión y vuelve a entrar; si sigue igual, avísale a un superadministrador.'
      :'No se pudo conectar con la base de datos. Revisa tu conexión y recarga la página.')});
}
auth.onAuthStateChanged(onUser);
/* ---- módulo Equipo (superadministradores) ---- */
function equipo(){
  const sol=S.solicitudes.filter(s=>!S.perfiles.some(p=>p.id===s.id));
  const perf=[...S.perfiles].sort((a,b)=>(b.id===SUPER)-(a.id===SUPER)||(a.nombre||'').localeCompare(b.nombre||''));
  return `<div class="fhead"><div><h2 style="font-size:28px">Equipo</h2><p class="meta" style="margin:4px 0 0">Quién entra a la plataforma y a qué módulos. Solo lo ven los superadministradores.</p></div><button class="btn" data-perf="">Nuevo perfil</button></div>
  ${sol.length?`<section class="card" style="margin-bottom:14px"><h3 style="font-size:17px">Solicitudes de acceso <span class="badge">${sol.length}</span></h3><p class="meta" style="margin:2px 0 10px">Personas que crearon su cuenta y esperan módulos.</p>
   <ul class="tl">${sol.map(s=>`<li><span class="ic t-p" aria-hidden="true">?</span><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center"><div><b>${esc(s.nombre||s.id)}</b><div class="meta">${esc(s.id)} · ${esc(dmy(localDay(s.creado)))}</div></div><div class="qa" style="margin:0"><button class="btn sm" data-perf="${esc(s.id)}" data-pn="${esc(s.nombre||'')}">Dar acceso</button><button class="btn o sm" data-soldel="${esc(s.id)}">Descartar</button></div></div></li>`).join('')}</ul></section>`:''}
  <div class="tbl"><table><caption>Perfiles (${perf.length})</caption><thead><tr><th scope="col">Persona</th><th scope="col">Módulos</th><th scope="col">Rol</th><th scope="col">Estado</th><th scope="col"><span class="vh">Acción</span></th></tr></thead><tbody>
   ${perf.map(p=>`<tr><td><b>${esc(p.nombre||'—')}</b><br><span class="meta">${esc(p.id)}</span></td><td>${(p.superadmin||p.id===SUPER)?'<span class="tag t-b">Todos</span>':(p.modulos||[]).map(m=>`<span class="tag t-n">${esc((MODS.find(x=>x[0]===m)||[0,m])[1])}</span>`).join(' ')||'<span class="meta">Ninguno</span>'}</td>
    <td>${p.id===SUPER?'<span class="tag t-ok">Superadministrador principal</span>':p.superadmin?'<span class="tag t-ok">Superadministrador</span>':'<span class="meta">Colaborador</span>'}</td><td>${p.activo?'<span class="tag t-ok">Activo</span>':'<span class="tag t-v">Desactivado</span>'}</td>
    <td><button class="btn o sm" data-perf="${esc(p.id)}">Editar</button></td></tr>`).join('')}
  </tbody></table></div>
  ${seccionGestores()}
  ${seccionEquipos()}
  <section class="card" style="margin-top:14px"><h3 style="font-size:17px">Cartera</h3><p class="meta" style="margin:2px 0 12px">${S.cred.length} créditos cargados. Para la carga inicial, sube el archivo de cartera inicial (JSON).</p>
   <label class="btn o" for="imp">Importar cartera</label><input id="imp" class="vh" type="file" accept="application/json,.json"></section>`;
}
function seccionGestores(){const g=S.gestores||{};
  return `<section class="card" style="margin-top:14px"><h3 style="font-size:17px">Cobro especial</h3><p class="meta" style="margin:2px 0 12px">Teléfono de cada responsable. En la cartera, los clientes en cobro especial muestran este número en lugar del suyo.</p>
   <form id="fgs" class="form" novalidate><div class="two">${Object.keys(g).map(n=>`<div class="f"><label for="gs_${esc(n)}">${esc(n)}</label><input id="gs_${esc(n)}" data-gs="${esc(n)}" type="tel" value="${esc(g[n]||'')}" placeholder="0414-1234567"></div>`).join('')}</div>
   <div><button class="btn sm" type="submit">Guardar teléfonos</button></div></form></section>`}
function seccionEquipos(){
  const devs=[...S.devs].sort((a,b)=>(a.estado!=='pendiente')-(b.estado!=='pendiente')||(a.email||'').localeCompare(b.email||'')||(b.ultimo||'').localeCompare(a.ultimo||''));
  const pend=devs.filter(d=>d.estado==='pendiente').length,nom=e=>(S.perfiles.find(p=>p.id===e)||{}).nombre||e,yo=S.uid+'__'+devId();
  return `<section class="card" style="margin-top:14px"><h3 style="font-size:17px">Equipos autorizados ${pend?`<span class="badge">${pend}</span>`:''}</h3>
   <p class="meta" style="margin:2px 0 12px">Cada persona queda atada al primer navegador y computadora donde entra. Para abrir la plataforma desde otro equipo, un superadministrador tiene que aprobarlo aquí.</p>
   ${devs.length?`<div class="tbl" style="box-shadow:none;border:1px solid var(--line)"><table><thead><tr><th scope="col">Persona</th><th scope="col">Equipo</th><th scope="col">Último acceso</th><th scope="col">Estado</th><th scope="col"><span class="vh">Acciones</span></th></tr></thead><tbody>
    ${devs.map(d=>`<tr><td><b>${esc(nom(d.email))}</b><br><span class="meta">${esc(d.email)}</span></td><td>${esc(d.nombre||'Navegador')}${d.id===yo?' <span class="tag t-b">Este equipo</span>':''}<br><span class="meta">desde ${esc(dmy(localDay(d.creado)))}</span></td>
     <td class="meta">${esc(dmy(localDay(d.ultimo)))} ${esc(localTime(d.ultimo))}</td><td>${d.estado==='aprobado'?'<span class="tag t-ok">Autorizado</span>':d.estado==='pendiente'?'<span class="tag t-p">Esperando aprobación</span>':'<span class="tag t-v">Sin acceso</span>'}</td>
     <td><div class="qa" style="margin:0;flex-wrap:nowrap">${d.estado!=='aprobado'?`<button class="btn sm" data-dv="${esc(d.id)}" data-st="aprobado">Autorizar</button>`:''}${d.estado==='aprobado'&&d.id!==yo?`<button class="btn red sm" data-dv="${esc(d.id)}" data-st="revocado">Quitar acceso</button>`:''}${d.id!==yo?`<button class="btn o sm" data-dvdel="${esc(d.id)}">Eliminar</button>`:''}</div></td></tr>`).join('')}
   </tbody></table></div>`:'<p class="meta">Todavía nadie ha entrado.</p>'}</section>`;
}
function formPerfil(id,nombre){
  const p=id?S.perfiles.find(x=>x.id===id)||{id,nombre,modulos:[],activo:true}:{modulos:[],activo:true};const esLuis=id===SUPER;
  const body=`<form class="form" id="fpf" novalidate>
   <div class="f"><label for="pf_e">Correo corporativo</label><input id="pf_e" type="email" value="${esc(p.id||'')}" ${id?'readonly':''} placeholder="nombre${DOMINIO}" aria-describedby="pf_er"><span class="er" id="pf_er" hidden></span></div>
   <div class="f"><label for="pf_n">Nombre y apellido</label><input id="pf_n" value="${esc(p.nombre||nombre||'')}"></div>
   <fieldset class="f" style="border:0;padding:0;margin:0"><legend class="lb" style="padding:0;margin-bottom:6px;font-weight:700;font-size:14px">Módulos</legend><div class="mods">${MODS.map(([k,l,d])=>`<label class="modc"><input type="checkbox" name="pf_m" value="${k}" ${(p.modulos||[]).includes(k)||esLuis?'checked':''} ${esLuis?'disabled':''}><span><b>${l}</b><small>${d}</small></span></label>`).join('')}</div></fieldset>
   <label class="modc"><input type="checkbox" id="pf_x" ${p.exportar||p.superadmin||esLuis?'checked':''} ${esLuis?'disabled':''}><span><b>Puede exportar información de cartera</b><small>Descarga en Excel o CSV desde Inteligencia de cartera. Cada exportación queda registrada.</small></span></label>
   <label class="modc"><input type="checkbox" id="pf_s" ${p.superadmin||esLuis?'checked':''} ${esLuis?'disabled':''}><span><b>Superadministrador</b><small>Ve todos los módulos, crea perfiles y asigna otros superadministradores.</small></span></label>
   <label class="modc"><input type="checkbox" id="pf_a" ${p.activo!==false?'checked':''} ${esLuis?'disabled':''}><span><b>Activo</b><small>Si lo desactivas, no puede entrar aunque tenga cuenta.</small></span></label></form>`;
  open(id?'Editar perfil':'Nuevo perfil',body,`${id&&!esLuis&&S.perfiles.some(x=>x.id===id)?'<button class="btn red" type="button" id="pf_del" style="margin-right:auto">Eliminar perfil</button>':''}<button class="btn o" type="button" data-close>Cancelar</button><button class="btn" type="submit" form="fpf" id="pf_ok">Guardar perfil</button>`);
  $('fpf').onsubmit=async e=>{e.preventDefault();const em=$('pf_e').value.trim().toLowerCase(),er=$('pf_er');
    if(!corp(em)||!/^[^@\s]+@/.test(em)){er.hidden=false;er.textContent='Debe ser un correo '+DOMINIO+'.';$('pf_e').setAttribute('aria-invalid','true');$('pf_e').focus();return}
    const mods=[...document.querySelectorAll('input[name=pf_m]:checked')].map(x=>x.value),sup=esLuis||$('pf_s').checked,act=esLuis||$('pf_a').checked;
    if(EXCEP[em]&&(sup||mods.some(m=>!EXCEP[em].includes(m)))){er.hidden=false;er.textContent='Este correo es una excepción fuera del dominio: solo puede tener el módulo '+EXCEP[em].map(m=>(MODS.find(x=>x[0]===m)||[0,m])[1]).join(', ')+' y no puede ser superadministrador.';return}
    if(!mods.length&&!sup){er.hidden=false;er.textContent='Asigna al menos un módulo.';return}
    $('pf_ok').disabled=true;
    try{await fs.collection(PFX+'perfiles').doc(em).set({email:em,nombre:$('pf_n').value.trim()||em,modulos:esLuis?MODS.map(m=>m[0]):mods,superadmin:sup,activo:act,exportar:esLuis||sup||$('pf_x').checked,actualizadoPor:S.uid,actualizado:nowIso()});
      fs.collection(PFX+'solicitudes').doc(em).delete().catch(()=>{});close();toast('Perfil de '+em+' guardado.')}
    catch(x){$('pf_ok').disabled=false;toast('No se pudo guardar el perfil.')}};
  if($('pf_del'))$('pf_del').onclick=async()=>{const b=$('pf_del');if(!b.dataset.sure){b.dataset.sure=1;b.textContent='¿Seguro? Toca otra vez';return}try{await fs.collection(PFX+'perfiles').doc(id).delete();close();toast('Perfil eliminado.')}catch(x){toast('No se pudo eliminar.')}};
}
async function importar(file,silent){
  try{const arr=JSON.parse(await file.text());if(!Array.isArray(arr)||!arr.length)throw 0;
    let n=0;for(let i=0;i<arr.length;i+=8){const b=fs.batch();arr.slice(i,i+8).forEach(o=>{const id=String(o.id||'').trim();if(!/^[A-Za-z0-9_-]{1,40}$/.test(id)||!o.data)return;const col=o.col==='pagos'?'pagos':o.col==='config'&&!/^(seed|patch)/.test(id)?'config':'creditos';const d=col==='pagos'?{...o.data,por:S.uid,en:o.data.en||nowIso()}:o.data;b.set(fs.collection(PFX+col).doc(id),d,{merge:true});n++});await b.commit()}
    if(!silent)toast(n+' créditos importados.')}catch(x){if(!silent)toast('El archivo no tiene el formato esperado.')}
}
document.addEventListener('submit',async e=>{if(e.target.id!=='fgs')return;e.preventDefault();const l={};document.querySelectorAll('[data-gs]').forEach(i=>l[i.dataset.gs]=i.value.trim());try{await fs.collection(PFX+'config').doc('gestores').set({lista:l,por:S.uid,en:nowIso()});toast('Teléfonos de cobro especial guardados.')}catch(x){toast('No se pudo guardar.')}});
document.addEventListener('change',e=>{if(e.target.id==='imp'&&e.target.files[0]){importar(e.target.files[0]);e.target.value=''}});
document.addEventListener('click',async e=>{const t=e.target.closest('button');if(!t)return;
  if(t.dataset.perf!==undefined){formPerfil(t.dataset.perf||null,t.dataset.pn||'');return}
  if(t.dataset.soldel){try{await fs.collection(PFX+'solicitudes').doc(t.dataset.soldel).delete();toast('Solicitud descartada.')}catch(x){toast('No se pudo descartar.')}return}
  if(t.dataset.pdf){abrirPdf(t.dataset.pdf);return}
  if(t.dataset.dv){try{await fs.collection(PFX+'dispositivos').doc(t.dataset.dv).update({estado:t.dataset.st,revisadoPor:S.uid,revisado:nowIso()});toast(t.dataset.st==='aprobado'?'Equipo autorizado.':'Se quitó el acceso a ese equipo.')}catch(x){toast('No se pudo actualizar el equipo.')}return}
  if(t.dataset.dvdel){if(!t.dataset.sure){t.dataset.sure=1;t.textContent='¿Seguro?';return}try{await fs.collection(PFX+'dispositivos').doc(t.dataset.dvdel).delete();toast('Equipo eliminado.')}catch(x){toast('No se pudo eliminar.')}return}
  if(t.id==='salir'){salir();return}
});

}
