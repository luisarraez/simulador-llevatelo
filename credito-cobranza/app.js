{
const S={an:[],anf:'por_aprobar',cuf:'documentos_aprobados',ct:'sol',acredLink:'',devs:[],devOk:false,caps:{},capLoading:{},perfiles:[],solicitudes:[],mods:[],super:false,me:null,scores:{},wk:0,tab:'cartera',f:'todos',q:'',pf:'pendiente',rep:null,role:'cobranza',canEdit:false,canWrite:true,uid:null,cred:[],pagos:[],val:{},gest:[],reps:{},names:{},loaded:false,files:[]};
let db=null,user=null,assets=null,downloads=null,lastFocus=null;
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const usd=n=>'$'+(Number(n)||0).toLocaleString('es-VE',{minimumFractionDigits:2,maximumFractionDigits:2});
const pad=n=>String(n).padStart(2,'0');
const iso=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const today=()=>iso(new Date());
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
function parseNum(v){v=String(v||'').replace(/[^\d.,-]/g,'');if(v.includes(',')&&v.includes('.'))v=v.replace(/\./g,'').replace(',','.');else if(v.includes(','))v=v.replace(',','.');const n=parseFloat(v);return isFinite(n)?n:NaN}
function estadoPago(p){if(p.historico)return 'validado';const v=S.val[p.id];return v?v.estado:'pendiente'}
const cn=id=>S.cred.find(c=>c.id===id)||{cliente:'Crédito eliminado',placa:'—',origen:''};
const isVal=()=>S.role==='admin'&&S.mods.includes('admin');
const isCob=()=>S.role==='cobranza'&&S.mods.includes('cobranza');

function toast(t,label,fn){const e=$('toast'),b=$('tact');$('ttx').textContent=t;if(label){b.hidden=false;b.textContent=label;b.onclick=()=>{e.classList.remove('on');fn()}}else b.hidden=true;e.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove('on'),label?6500:3500)}

function calc(c){
  const corte=c.corte||'2026-12-01',t=today(),n=c.cuotasRest||0,cu=+c.cuota||0,base=+c.vencido||0,adj=+c.ajuste||0;
  const mine=S.pagos.filter(p=>p.creditoId===c.id&&(p.fecha||'')>=corte);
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
  else{est='Al día';cls='t-ok';av='ok';grp=prox?'luego':'pagC'}
  const total=venc+(prox&&daysTo(prox)<=31?mprox:0);
  return {me:ME,pagC,exMes:cum(lastM),pagado,porVal,venc,prox,mprox:Math.max(0,mprox),mes,est,cls,av,grp,prom,dues,cum,desde,sinPlan,total,past};
}

function kpis(){
  let v=0,nv=0,m=0;S.cred.forEach(c=>{const k=calc(c);v+=k.venc;if(k.venc>0.005)nv++;m+=k.mes});
  const fm=today().slice(0,7),mn=MES[+fm.slice(5,7)-1];
  const cobL=S.pagos.filter(p=>estadoPago(p)==='validado'&&(p.fecha||'').slice(0,7)===fm);
  const cob=cobL.reduce((s,p)=>s+(+p.monto||0),0);
  const pend=S.pagos.filter(p=>estadoPago(p)==='pendiente');
  const pm=pend.reduce((s,p)=>s+(+p.monto||0),0);
  $('kpis').innerHTML=`
   <button class="kpi bad" data-go="venc"><b class="num">${esc(usd(v))}</b><span class="l">Vencido por cobrar</span><small>${nv} ${nv===1?'cliente':'clientes'} con atraso</small></button>
   <div class="kpi"><b class="num">${esc(usd(m))}</b><span class="l">Falta por cobrar en ${mn}</span><small>incluye lo vencido</small></div>
   <div class="kpi ok"><b class="num">${esc(usd(cob))}</b><span class="l">Cobrado en ${mn}</span><small>${cobL.length} ${cobL.length===1?'pago validado':'pagos validados'}</small></div>
   <button class="kpi" data-go="pend"><b class="num">${esc(usd(pm))}</b><span class="l">Por validar</span><small>${pend.length} ${pend.length===1?'pago':'pagos'} esperando a Administración</small></button>`;
  const np=$('npend');np.hidden=!pend.length;np.textContent=pend.length;np.setAttribute('aria-label',pend.length+' por validar');
  const d=new Date();$('sub').textContent=DIA[d.getDay()][0].toUpperCase()+DIA[d.getDay()].slice(1)+' '+d.getDate()+' de '+MES[d.getMonth()]+' · '+S.cred.length+' créditos en cartera';
}

function who(){
  const w=$('who'),me=S.me||{};
  const seg=S.mods.length>1?`<div class="seg" role="radiogroup" aria-label="Módulo">${S.mods.map(k=>`<button role="radio" data-r="${k}" aria-checked="${S.role===k}">${(MODS.find(x=>x[0]===k)||[0,k])[1]}</button>`).join('')}</div>`:`<span class="rolepill">${(MODS.find(x=>x[0]===S.role)||[0,''])[1]}${S.role==='finanzas'?' · solo lectura':''}</span>`;
  w.innerHTML=seg+`<button class="usr" id="salir" title="${esc(S.uid||'')}"><span class="uav" aria-hidden="true">${esc(initials(me.nombre||S.uid||'?'))}</span><span class="un">${esc((me.nombre||'').split(' ')[0]||'Salir')}</span><span class="vh">· cerrar sesión</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M15 17l5-5-5-5M20 12H9M12 4H5v16h7"/></svg></button>`;
  const vis=(VIS[S.role]||VIS.cobranza).concat(S.super?['equipo']:[]);document.querySelectorAll('.tab').forEach(b=>b.hidden=!vis.includes(b.dataset.t));if(!vis.includes(S.tab))S.tab=vis[0];
  $('fab').hidden=!(isCob()&&S.loaded&&(S.tab==='cartera'||S.tab==='pagos'));
}

const VIS={cobranza:['cartera','pagos','reporte'],credito:['credito','cartera'],admin:['cartera','pagos','credito','reporte','finanzas'],finanzas:['finanzas','cartera','pagos','reporte'],cumplimiento:['cumplimiento']};
const INICIO={cobranza:'cartera',credito:'credito',admin:'cartera',finanzas:'finanzas',cumplimiento:'cumplimiento'};
const canScore=()=>(S.role==='credito'&&S.mods.includes('credito'))||(S.role==='admin'&&S.mods.includes('admin'));
const GRUPOS=[['venc','Vencidos','var(--red)'],['semana','Vencen en los próximos 7 días','#e0a100'],['luego','Al día','var(--green)'],['pagado','Sin cuotas pendientes','var(--green)'],['sin','Sin plan de cuotas','#9aa0b8']];
const FILTROS=[['todos','Todos',()=>true],['venc','Vencidos',r=>r.k.grp==='venc'],['singes','Vencidos sin gestión',r=>!!(r.sg&&r.sg.alerta)],['prev','Cobranza preventiva',r=>!!r.pv],['legal','Para Legal',r=>!!(r.lg&&!r.lg.ref)],['semana','Esta semana',r=>r.k.grp==='semana'],['prom','Con promesa',r=>!!r.k.prom],['val','Con pago por validar',r=>r.k.porVal>0],['ce','Cobro especial',r=>r.c.ce],['vegas','Cartera Vegas',r=>r.c.origen==='Vegas'],['llev','Llévatelo',r=>r.c.origen==='Llévatelo']];
const ICM='<svg class="ci" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>';
const ICT='<svg class="ci" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/></svg>';
function contacto(c){if(!c.ce&&c.cobraLlv){return {gestor:'Cobranza Llévatelo',llv:true,tel:(S.gestores||{})['Cobranza Llévatelo']||'',correo:c.correo||''}}if(c.ce&&c.ceGestor){const g=c.ceGestor;return {gestor:g,tel:(S.gestores||{})[g]||'',correo:''}}return {gestor:'',tel:c.telefono||'',correo:c.correo||''}}
function lineaContacto(c){const k=contacto(c);if(k.llv)return `<span class="ct">${ICT}<span>Cobra Llévatelo · contactar a <b>Cobranza</b>: ${k.tel?esc(k.tel):'teléfono por cargar'}</span></span>`+(k.correo?`<span class="ct"><span>${esc(k.correo)}</span></span>`:'');if(k.gestor)return `<span class="ct">${ICT}<span>Cobro especial · contactar a <b>${esc(k.gestor)}</b>: ${k.tel?esc(k.tel):'teléfono por cargar'}</span></span>`;
  const p=[];if(k.correo)p.push(`<span class="ct">${ICM}<span>${esc(k.correo)}</span></span>`);if(k.tel)p.push(`<span class="ct">${ICT}<span>${esc(k.tel)}</span></span>`);return p.length?p.join(''):'<span class="ct meta">Sin correo ni teléfono cargados</span>'}
function rowHtml({c,k,sg,pv,lg,tr}){
  const right=k.venc>0.005?`<div class="amt v"><b class="num">${esc(usd(k.venc))}</b><span>${k.desde?'vencido '+esc(rel(k.desde)):'vencido'}</span></div>`
    :k.prox?`<div class="amt"><b class="num">${esc(usd(k.mprox))}</b><span>${esc(dm(k.prox))} · ${esc(rel(k.prox))}</span></div>`
    :`<div class="amt"><b class="num" style="color:var(--mute)">${esc(usd(c.saldo))}</b><span>saldo</span></div>`;
  const tags=[lg?(lg.ref?`<span class="tag t-b">En Legal · día ${lg.d} de mora</span>`:`<span class="tag t-sg">Remitir a Legal · día ${lg.d} de mora</span>`):(tr?`<span class="tag t-n">Día ${tr.d} de mora</span>`:''),sg?(sg.alerta?`<span class="tag t-sg">${sg.nunca?'Sin gestión registrada':'Sin gestión hace '+sg.dias+' días'}</span>`:`<span class="tag t-n">Gestión hace ${sg.dias===0?'hoy':sg.dias===1?'1 día':sg.dias+' días'}</span>`):'',pv?`<span class="tag t-pv${pv.hecha?' ok':''}">${esc(pv.l)} · ${pv.hecha?'gestionada':'gestión pendiente'}</span>`:'',k.venc>0.005&&k.prox?`<span class="tag t-n">Próxima ${esc(usd(k.mprox))} el ${esc(dm(k.prox))}</span>`:'',k.prom?`<span class="tag t-b">Promete ${k.prom.promesaMonto?esc(usd(k.prom.promesaMonto))+' ':''}el ${esc(dm(k.prom.promesaFecha))}</span>`:'',k.porVal>0?`<span class="tag t-p">${esc(usd(k.porVal))} por validar</span>`:''].join('');
  return `<li><button class="row" data-c="${esc(c.id)}" aria-label="${esc(c.cliente)}, ${esc(k.est)}">
   <span class="av ${k.av}" aria-hidden="true">${esc(initials(c.cliente))}</span>
   <span class="info"><span class="nm">${esc(c.cliente)}${c.ce?` <span class="tag ce" title="Cobro especial">C.E${c.ceGestor?' · '+esc(c.ceGestor):''}</span>`:''}</span><span class="meta">${esc(c.vehiculo)} ${esc(c.anio||'')} · ${esc(c.placa||'sin placa')}${c.cedula?' · CI '+esc(c.cedula):''}<span class="dd">${c.dia?' · día '+esc(c.dia):''}</span></span><span class="cts">${lineaContacto(c)}</span></span>
   ${right}<span class="tags">${tags}</span></button></li>`;
}
function cartera(){
  let rows=S.cred.map(filaCartera);
  const q=S.q.trim().toLowerCase();
  const base=q?rows.filter(({c})=>((c.cliente||'')+' '+(c.placa||'')+' '+c.vehiculo+' '+(c.cedula||'')+' '+(c.correo||'')+' '+(c.telefono||'')+' '+(c.ceGestor||'')).toLowerCase().includes(q)):rows;
  const F=FILTROS.find(f=>f[0]===S.f)||FILTROS[0];
  const shown=base.filter(F[2]);
  shown.sort((a,b)=>((b.sg&&b.sg.alerta)?1:0)-((a.sg&&a.sg.alerta)?1:0)||b.k.venc-a.k.venc||(a.k.prox||'9').localeCompare(b.k.prox||'9')||(a.c.cliente||'').localeCompare(b.c.cliente||''));
  const groups=GRUPOS.map(([g,t,col])=>{const l=shown.filter(r=>r.k.grp===g);if(!l.length)return '';const tot=g==='venc'?l.reduce((s,r)=>s+r.k.venc,0):g==='sin'?0:l.reduce((s,r)=>s+r.k.mprox,0);
    return `<section class="grp" aria-labelledby="g-${g}"><div class="gh"><h2 id="g-${g}"><i style="background:${col}" aria-hidden="true"></i>${t}</h2><span>${l.length} · ${g==='sin'?'por definir':esc(usd(tot))}</span></div><ul class="list">${l.map(rowHtml).join('')}</ul></section>`}).join('');
  return `<div class="tool"><div class="sbox"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><label class="vh" for="q">Buscar cliente o placa</label><input id="q" type="search" placeholder="Buscar cliente, placa o vehículo" value="${esc(S.q)}" autocomplete="off">${S.q?'<button class="clr" id="qclr" aria-label="Borrar búsqueda">×</button>':''}</div>
   ${isCob()?'<button class="btn dk" data-np=""><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>Registrar pago</button>':''}
   <button class="btn o" id="xopen"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 4v11m0 0-4-4m4 4 4-4M5 20h14"/></svg>Descargar cartera</button>
   ${isVal()?'<button class="btn o" id="nuevo">Nuevo crédito</button>':''}</div>
   ${(()=>{const nsg=base.filter(r=>r.sg&&r.sg.alerta).length,npv=base.filter(r=>r.pv&&!r.pv.hecha).length,nlg=base.filter(r=>r.lg&&!r.lg.ref).length;return nsg||npv||nlg?`<div class="alb" role="status">${nlg?`<button class="alb-i bad" data-f="legal"><b>${nlg}</b> ${nlg===1?'cliente cumple':'clientes cumplen'} 15 días o más de mora: remitir a Legal</button>`:''}${nsg?`<button class="alb-i bad" data-f="singes"><b>${nsg}</b> ${nsg===1?'cliente vencido lleva':'clientes vencidos llevan'} más de 3 días sin gestión</button>`:''}${npv?`<button class="alb-i" data-f="prev"><b>${npv}</b> ${npv===1?'alerta preventiva pendiente':'alertas preventivas pendientes'}</button>`:''}</div>`:''})()}
   <div class="chips" role="group" aria-label="Filtrar cartera">${FILTROS.map(([k,l,fn])=>`<button class="chip" data-f="${k}" aria-pressed="${S.f===k}">${l} <span class="c">${base.filter(fn).length}</span></button>`).join('')}</div>
   <p class="count" aria-live="polite">${shown.length===S.cred.length?'Mostrando los '+shown.length+' créditos':'Mostrando '+shown.length+' de '+S.cred.length+' créditos'}</p>
   ${groups||`<div class="empty"><b>No hay resultados</b>${q?'Prueba con otro nombre o placa.':'Ningún crédito cumple este filtro.'}</div>`}`;
}

function payCard(p){
  const c=cn(p.creditoId),v=S.val[p.id],e=estadoPago(p),caps=p.capturas||[];
  const first=caps.find(id=>/^[A-Za-z0-9_-]{8,64}$/.test(id));if(first)capSrc(first);
  const pdf=first&&p.capTipos&&p.capTipos[first]==='pdf';
  const shot=first?(pdf?`<button class="noimg" data-pdf="${esc(first)}" style="border:0">Ver PDF</button>`:`<button class="shotb" data-z="${esc(p.id)}" aria-label="Ver captura de ${esc(c.cliente)}"><img class="shot" src="${capSrc(first)}" alt="">${caps.length>1?`<span class="shotn">+${caps.length-1}</span>`:''}</button>`):'<div class="noimg">Sin captura</div>';
  const tag=e==='validado'?'<span class="tag t-ok">Validado</span>':e==='rechazado'?'<span class="tag t-v">Rechazado</span>':'<span class="tag t-p">Por validar</span>';
  const k=S.cred.find(x=>x.id===p.creditoId)?calc(c):null;
  let acts='';
  if(e==='pendiente'&&isVal())acts=`<button class="btn" data-ok="${esc(p.id)}">Validar</button><button class="btn red" data-no="${esc(p.id)}">Rechazar</button>`;
  if(e==='validado'&&v&&v.recibo)acts+=`<button class="btn sm" data-rec="${esc(p.id)}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 4v11m0 0-4-4m4 4 4-4M5 20h14"/></svg>Recibo N° ${fmtN(v.recibo.numero)}</button>`;
  if(e!=='pendiente'&&isVal())acts+=`<button class="btn o sm" data-undo="${esc(p.id)}">Volver a por validar</button>`;
  else if(e==='pendiente'&&isCob())acts=`<button class="btn o sm" data-del="${esc(p.id)}">Eliminar</button>`;
  return `<article class="pay">${shot}<div>
   <div class="nm">${esc(c.cliente)} ${tag}</div><div class="meta">${esc(c.placa)} · ${esc(c.vehiculo||'')}</div>
   <div class="big num">${esc(usd(p.monto))}</div>
   <div class="meta">${esc(p.metodo)}${p.referencia?' · Ref. <b>'+esc(p.referencia)+'</b>':''} · pagó el ${esc(dmy(p.fecha))}</div>
   <div class="meta">Registró ${esc(nameOf(p.por))} el ${esc(dmy(localDay(p.en)))} a las ${esc(localTime(p.en))}</div>
   ${p.nota?`<div class="meta">“${esc(p.nota)}”</div>`:''}
   ${e==='pendiente'&&isVal()&&k?`<div class="ctx">Antes de este pago debía ${esc(usd(k.venc))} vencido${k.prox?' y '+esc(usd(k.mprox))+' el '+esc(dm(k.prox)):''}.</div>`:''}
   ${v&&e==='rechazado'?`<div class="why">Rechazado por ${esc(nameOf(v.por))}: ${esc(v.motivo||'sin motivo')}</div>`:''}
   ${v&&e==='validado'?`<div class="meta">Validó ${esc(nameOf(v.por))} el ${esc(dmy(localDay(v.en)))} a las ${esc(localTime(v.en))}</div>`:''}
   </div>${acts?`<div class="acts">${acts}</div>`:''}</article>`;
}
function pagos(){
  const ch=[['pendiente','Por validar'],['validado','Validados'],['rechazado','Rechazados'],['todos','Todos']];
  const cnt=k=>S.pagos.filter(p=>!p.historico&&(k==='todos'||estadoPago(p)===k)).length;
  const l=S.pagos.filter(p=>!p.historico&&(S.pf==='todos'||estadoPago(p)===S.pf)).sort((a,b)=>S.pf==='pendiente'?(a.en||'').localeCompare(b.en||''):(b.en||'').localeCompare(a.en||''));
  const emptyTxt={pendiente:isVal()?['Todo validado','No hay pagos esperando revisión.']:['Nada pendiente','Los pagos que registres aparecerán aquí hasta que Administración los valide.'],validado:['Aún no hay pagos validados',''],rechazado:['Ningún pago rechazado',''],todos:['Todavía no hay pagos','Registra el primero desde la cartera.']}[S.pf];
  return `<div class="tool"><div class="chips" role="group" aria-label="Filtrar pagos" style="margin:0;flex:1">${ch.map(([k,t])=>`<button class="chip" data-pf="${k}" aria-pressed="${S.pf===k}">${t} <span class="c">${cnt(k)}</span></button>`).join('')}</div>
  ${isCob()?'<button class="btn dk" data-np=""><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>Registrar pago</button>':''}</div>
  ${isVal()&&S.pf==='pendiente'&&l.length?'<div class="note info">Compara cada captura con el banco o la wallet antes de validar. Al validar se emite el recibo en PDF con el siguiente número correlativo, y el pago entra al reporte de Víctor.</div>':''}
  ${l.length?`<div class="pays">${l.map(payCard).join('')}</div>`:`<div class="empty"><b>${emptyTxt[0]}</b>${emptyTxt[1]}</div>`}`;
}

function repData(d){
  const val=S.pagos.filter(p=>{const v=S.val[p.id];return v&&v.estado==='validado'&&localDay(v.en)===d});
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
  const s1=!r.pend.length,s3=!!env;
  const dt=new Date(d+'T12:00');
  return bloqueCartera()+`<div class="grid2" style="margin-top:18px"><div>
   <h2 style="font-size:28px">Reporte del ${isT?'día':esc(DIA[dt.getDay()])} ${esc(dmy(d))}</h2>
   <div class="dnav"><button class="ibtn" data-dd="-1" aria-label="Día anterior"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="m15 6-6 6 6 6"/></svg></button><label class="vh" for="repd">Fecha del reporte</label><input type="date" id="repd" value="${esc(d)}" max="${today()}"><button class="ibtn" data-dd="1" aria-label="Día siguiente" ${isT?'disabled':''}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></button>${isT?'':'<button class="btn o sm" data-dd="0">Hoy</button>'}</div>
   <ol class="steps">
    <li class="${s1?'done':'now'}"><span class="n">${s1?'✓':'1'}</span><div><b>Validar los pagos pendientes</b><div class="meta">${s1?'No queda nada por validar.':r.pend.length+' '+(r.pend.length===1?'pago espera':'pagos esperan')+' a Administración ('+esc(usd(sum(r.pend)))+').'}</div>${s1?'':'<button class="btn o sm" data-go="pend">Ver pagos por validar</button>'}</div></li>
    <li class="${s1&&!s3?'now':s3?'done':''}"><span class="n">${s3?'✓':'2'}</span><div><b>Descargar el Excel y mandárselo a Víctor Lares</b><div class="meta">Trae los pagos validados del día con su número de recibo, los pendientes, los rechazados, las gestiones y la cartera completa.</div><div class="qa" style="margin:0"><button class="btn sm" id="dl"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 4v11m0 0-4-4m4 4 4-4M5 20h14"/></svg>Descargar Excel</button><button class="btn o sm" id="cp">Copiar mensaje</button></div></div></li>
    <li class="${s3?'done':''}"><span class="n">${s3?'✓':'3'}</span><div><b>${s3?'Enviado a Víctor':'Marcar como enviado'}</b><div class="meta">${s3?'Marcado por '+esc(nameOf(env.por))+' a las '+esc(localTime(env.en))+'.':'Así Administración sabe que el Drive se va a actualizar.'}</div>${S.canWrite&&S.role!=='finanzas'?`<button class="btn ${s3?'o':''} sm" id="env">${s3?'Desmarcar':'Ya se lo mandé'}</button>`:''}</div></li>
   </ol></div>
   <div><div class="stats"><div><b class="num">${esc(usd(sum(r.val)))}</b><span>${r.val.length} ${r.val.length===1?'validado':'validados'}</span></div><div><b class="num">${esc(usd(sum(r.pend)))}</b><span>${r.pend.length} por validar</span></div><div><b>${r.ges.length}</b><span>${r.ges.length===1?'gestión':'gestiones'}</span></div><div><b>${r.rech.length}</b><span>${r.rech.length===1?'rechazado':'rechazados'}</span></div></div>
   <div class="tbl"><table><caption>Pagos validados ese día</caption><thead><tr><th scope="col">Recibo</th><th scope="col">Cliente</th><th scope="col" class="r">Monto</th><th scope="col">Método · Ref.</th></tr></thead><tbody>
   ${r.val.length?r.val.map(p=>{const c=cn(p.creditoId);const rv=S.val[p.id];return `<tr><td class="num">${rv&&rv.recibo?'<button class="btn o sm" data-rec="'+esc(p.id)+'">'+fmtN(rv.recibo.numero)+'</button>':'—'}</td><td>${esc(c.cliente)}<br><span class="meta">${esc(c.placa)}</span></td><td class="r num">${esc(usd(p.monto))}</td><td>${esc(p.metodo)}${p.referencia?' · '+esc(p.referencia):''}</td></tr>`}).join(''):'<tr><td colspan="4" class="meta">Ningún pago validado en esta fecha.</td></tr>'}
   </tbody></table></div>
   ${r.ges.length?`<div class="tbl" style="margin-top:14px"><table><caption>Gestiones de cobro</caption><thead><tr><th scope="col">Cliente</th><th scope="col">Resultado</th><th scope="col">Promesa</th></tr></thead><tbody>${r.ges.map(g=>`<tr><td>${esc(cn(g.creditoId).cliente)}</td><td>${esc(g.tipo)}: ${esc(g.resultado)}${g.nota?'<br><span class="meta">'+esc(g.nota)+'</span>':''}</td><td class="num">${g.promesaFecha?esc(usd(g.promesaMonto))+' · '+esc(dm(g.promesaFecha)):'—'}</td></tr>`).join('')}</tbody></table></div>`:''}
  </div></div>`+seccionReportes();
}

function render(){
  who();
  document.querySelectorAll('.tab').forEach(b=>{const on=b.dataset.t===S.tab;b.setAttribute('aria-selected',on);b.tabIndex=on?0:-1});
  $('main').setAttribute('aria-labelledby','tab-'+S.tab);
  if(!S.loaded)return;kpis();
  const ro='';
  const a=document.activeElement,aid=a&&a.id,pos=a&&a.selectionStart;
  $('main').innerHTML=ro+(S.tab==='cartera'?cartera():S.tab==='pagos'?pagos():S.tab==='finanzas'?finanzas():S.tab==='credito'?credito():S.tab==='cumplimiento'?cumplimiento():S.tab==='equipo'?equipo():reporte());
  if(aid==='q'){const n=$('q');if(n){n.focus();try{n.setSelectionRange(pos,pos)}catch{}}}
}

/* diálogo accesible */
function open(title,body,foot){lastFocus=document.activeElement;$('panel').innerHTML=`<div class="ph"><div><h2 id="dlgt">${title}</h2></div><button class="x" data-close aria-label="Cerrar">×</button></div><div class="pb">${body}</div>${foot?`<div class="pf">${foot}</div>`:''}`;$('sheet').classList.add('on');document.body.classList.add('lock');setTimeout(()=>{const f=$('panel').querySelector('[autofocus]')||$('panel').querySelector('input,select,textarea,button:not([data-close])')||$('panel').querySelector('button');f&&f.focus()},30)}
function close(){if(!$('sheet').classList.contains('on'))return;$('sheet').classList.remove('on');document.body.classList.remove('lock');S.files=[];if(lastFocus&&document.contains(lastFocus))lastFocus.focus()}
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

function detalle(id){
  const c=S.cred.find(x=>x.id===id);if(!c)return;const k=calc(c);
  const items=S.gest.filter(g=>g.creditoId===id).map(g=>({t:'g',d:g.en||g.fecha,g})).sort((a,b)=>(b.d||'').localeCompare(a.d||''));
  const sched=[];if(k.venc>0.005)sched.push(`<li class="v"><span>Vencido${k.desde?' desde '+esc(dm(k.desde)):''}</span><b class="num">${esc(usd(k.venc))}</b></li>`);
  k.dues.forEach((d,i)=>{if(d<=today())return;if(sched.length>=6)return;const owe=k.cum(i)-Math.max(k.pagado,k.cum(i-1));const paid=k.cum(i)<=k.pagado+0.005;sched.push(`<li class="${paid?'ok':''}"><span>${esc(dmy(d))}</span><b class="num">${paid?'Pagada':esc(usd(Math.max(0,owe)))}</b></li>`)});
  const ctc=contacto(c),tel=(ctc.tel||'').replace(/[^\d+]/g,''),wa=tel.replace(/\D/g,'').replace(/^0/,'58');
  const body=`<div class="meta" style="margin:-6px 0 12px">${esc(c.vehiculo)} ${esc(c.anio||'')} · ${esc(c.placa||'sin placa')} · Cartera ${esc(c.origen)} <span class="tag ${k.cls}">${esc(k.est)}</span></div>
   <div class="sum"><div class="${k.venc>0.005?'v':''}"><span>Vencido hoy</span><b class="num">${esc(usd(k.venc))}</b></div><div><span>Próxima cuota</span><b class="num">${k.prox?esc(usd(k.mprox)):'—'}</b>${k.prox?`<div class="meta">${esc(dmy(k.prox))} · ${esc(rel(k.prox))}</div>`:''}</div></div>
   <div class="qa">${S.canWrite&&(S.role==='cobranza'||S.role==='admin')?`<button class="btn" data-np="${esc(id)}">Registrar pago</button><button class="btn o" data-ng="${esc(id)}">Anotar gestión</button>`:''}
   ${tel?`<a class="btn o" href="https://wa.me/${esc(wa)}" target="_blank" rel="noopener">WhatsApp${ctc.gestor?' a '+esc(ctc.gestor):''}</a>`:''}${c.correo&&(!ctc.gestor||ctc.llv)?`<a class="btn o" href="mailto:${esc(c.correo)}">Correo</a>`:''}</div>
   ${c.obs?`<div class="note">${esc(c.obs)}</div>`:''}
   <div class="kv"><div><span>Cuota mensual</span><b>${esc(usd(c.cuota))}</b></div><div><span>Día de cobro</span><b>${esc(c.dia||'—')}</b></div><div><span>Cuotas por pagar</span><b>${esc(c.cuotasRest||0)}</b></div>
   <div><span>Saldo al ${esc(dm(c.corte))}</span><b>${esc(usd(c.saldo))}</b></div><div><span>Cobrado desde entonces</span><b>${esc(usd(k.pagado))}</b></div><div><span>Por validar</span><b>${esc(usd(k.porVal))}</b></div>
   <div><span>${ctc.llv?'Cobranza Llévatelo':ctc.gestor?'Contactar a '+esc(ctc.gestor)+' (cobro especial)':'Teléfono'}</span><b>${ctc.tel?esc(ctc.tel):'—'}</b></div><div><span>Correo</span><b style="overflow-wrap:anywhere">${c.correo?esc(c.correo):'—'}</b></div><div><span>CI / RIF</span><b>${esc(c.cedula||'—')}</b></div><div><span>Score crediticio</span><b>${S.scores[id]&&S.scores[id].score!=null?esc(S.scores[id].score)+' · '+esc(banda(+S.scores[id].score)[0]):'Sin score'}</b></div></div>
   ${sched.length?`<h3 class="sec">Próximos cobros</h3><ul class="sched">${sched.join('')}</ul>`:''}
   ${seccionFinanciera(c,k)}
   <h3 class="sec">Historial de gestiones</h3>${items.length?`<ul class="tl">${items.map(x=>x.t==='p'?(()=>{const e=estadoPago(x.p);return `<li><span class="ic ${e==='validado'?'t-ok':e==='rechazado'?'t-v':'t-p'}" aria-hidden="true">$</span><div><b class="num">${esc(usd(x.p.monto))}</b> · ${esc(x.p.metodo)} · pagó el ${esc(dmy(x.p.fecha))} <span class="tag ${e==='validado'?'t-ok':e==='rechazado'?'t-v':'t-p'}">${e==='pendiente'?'Por validar':e==='validado'?'Validado':'Rechazado'}</span><div class="meta">Registró ${esc(nameOf(x.p.por))}${x.p.referencia?' · Ref. '+esc(x.p.referencia):''}</div>${e==='validado'&&S.val[x.p.id]&&S.val[x.p.id].recibo?`<button class="btn o sm" style="margin-top:6px" data-rec="${esc(x.p.id)}">Recibo N° ${fmtN(S.val[x.p.id].recibo.numero)}</button>`:''}</div></li>`})():`<li><span class="ic t-b" aria-hidden="true">✆</span><div><b>${esc(x.g.tipo)}</b>: ${esc(x.g.resultado)}${x.g.promesaFecha?' · promete '+(x.g.promesaMonto?esc(usd(x.g.promesaMonto))+' ':'')+'el '+esc(dmy(x.g.promesaFecha)):''}${x.g.nota?`<div class="meta">${esc(x.g.nota)}</div>`:''}${x.g.proxGestion?`<div class="meta">Próxima gestión: ${esc(dmy(x.g.proxGestion))}</div>`:''}<div class="meta">${esc(nameOf(x.g.por))} · ${esc(dmy(x.g.fecha))}${x.g.en?' '+esc(localTime(x.g.en)):''}${x.g.diasMora?' · '+esc(x.g.diasMora)+' días de mora':''}${x.g.alerta?' · alerta '+esc(x.g.alerta.toLowerCase()):''}</div></div></li>`).join('')}</ul>`:'<p class="meta">Todavía no hay gestiones registradas.</p>'}`;
  open(`${esc(c.cliente)}${c.ce?' <span class="tag ce">C.E</span>':''}`,body,isVal()?`<button class="btn o" data-ed="${esc(id)}">Editar crédito</button>`:'');
}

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
      await db.collection('pagos').add({creditoId:cid,monto:m,fecha:$('p_f').value||today(),metodo:met,referencia:ref,nota:$('p_n').value.trim(),capturas:caps,capTipos:tipos,por:S.uid,en:nowIso()});
      close();toast('Pago de '+usd(m)+' registrado. Queda por validar.');
    }catch(er){b.disabled=false;b.textContent='Guardar pago';toast(er.code==='too_large'?'Un archivo es muy pesado. Los PDF pueden pesar hasta 700 KB; las fotos se comprimen solas.':er.code==='unsupported_type'?'Ese tipo de archivo no se puede adjuntar. Usa una imagen o un PDF.':'No se pudo guardar el pago. Revisa tu conexión e inténtalo de nuevo.')}};
}
function addFiles(fs){for(const f of fs){if(!/^image\/|application\/pdf/.test(f.type)){toast('Solo imágenes o PDF.');continue}if(f.size>20*1024*1024){toast(f.name+' pesa más de 20 MB.');continue}S.files.push(f)}drawPv()}
function drawPv(){const box=$('pvs');if(!box)return;box.innerHTML='';S.files.forEach((f,i)=>{const d=document.createElement('div');d.className='pv';if(f.type==='application/pdf'){const p=document.createElement('div');p.className='pdf';p.textContent='PDF';d.appendChild(p)}else{const im=document.createElement('img');im.alt=f.name;im.src=URL.createObjectURL(f);d.appendChild(im)}const b=document.createElement('button');b.type='button';b.textContent='×';b.setAttribute('aria-label','Quitar '+f.name);b.onclick=()=>{S.files.splice(i,1);drawPv()};d.appendChild(b);box.appendChild(d)})}

/* ===== Propuesta de optimización (Rafael): gestiones, preventiva, ficha financiera, reportes ===== */
const CANALES=['Llamada','WhatsApp','Visita','Correo electrónico'];
const RESULTADOS=['Primer intento de contacto','Segundo intento de contacto','No contesta','Pago parcial','Pagó completo','Solicitó prórroga','Sin fecha de pago','Se niega a pagar','Referido a Legal','Promesa de pago','Otro'];
const NOTAS={'Primer intento de contacto':'Se realiza primer intento de contacto para informar sobre la obligación pendiente.','Segundo intento de contacto':'Se realiza segundo intento de contacto para dar continuidad a la gestión de cobranza.','No contesta':'Se intenta establecer comunicación con el cliente sin obtener respuesta.','Pago parcial':'El cliente informa haber realizado un abono parcial. Se mantiene seguimiento del saldo pendiente.','Pagó completo':'El cliente informa haber realizado el pago completo de la obligación gestionada, sujeto a validación.','Solicitó prórroga':'El cliente solicita una extensión del plazo de pago, pendiente de evaluación.','Sin fecha de pago':'El cliente no establece una fecha concreta para el cumplimiento de su obligación.','Se niega a pagar':'El cliente manifiesta su negativa a efectuar el pago correspondiente.','Referido a Legal':'El expediente ha sido remitido al área legal para la gestión correspondiente.','Promesa de pago':'El cliente establece un compromiso de pago por el monto y fecha registrados.','Otro':''};
const addDays=(s,n)=>{const d=new Date(s+'T12:00');d.setDate(d.getDate()+n);return iso(d)};
const gDay=g=>g.fecha||localDay(g.en)||'';
function gestDe(id){return S.gest.filter(g=>g.creditoId===id).sort((a,b)=>(b.en||gDay(b)).localeCompare(a.en||gDay(a)))}
function sinGestion(c,k){if(!(k.venc>0.005))return null;const g=gestDe(c.id)[0];
  const d=g?-daysTo(gDay(g)):(k.desde?-daysTo(k.desde):null);return {dias:d,nunca:!g,alerta:d==null||d>3}}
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
  const ps=S.pagos.filter(p=>p.creditoId===c.id&&(p.fecha||'')>=corte&&estadoPago(p)==='validado').sort((a,b)=>(a.fecha||'').localeCompare(b.fecha||'')||(a.en||'').localeCompare(b.en||''));
  const activo=lle&&M.tasa>0&&r!=null,ev=[];
  if(activo)ob.forEach(o=>{if(o.fecha>=t)return;o.ult=o.fecha<corte?corte:o.fecha;for(let k=1;k<240;k++){const f=addMonths(o.ult,k);if(f>t)break;ev.push({fecha:f,t:0,o})}});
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
const estLbl=e=>e==='pendiente'?'Por validar':e==='validado'?'Validado':'Rechazado',estCls=e=>e==='validado'?'t-ok':e==='rechazado'?'t-v':'t-p';
function cuotaDePago(B,p){if(p.historico)return p.detalle||'Antes del corte';const a=B.asig[p.id];if(!a||!a.length)return estadoPago(p)==='validado'?'—':'Se asigna al validar';return a.map(x=>x.label+(x.n===null?'':(x.completa?'':' (parcial)'))).join(', ')}
function seccionFinanciera(c,k){const R=resumenFin(c,k),B=R.B,id=esc(c.id),corte=dm(c.corte||'2026-12-01');const tr=tramo(k),lg=legal(c,k),pv=preventiva(c,k),ctc=contacto(c),wa=String(ctc.tel||'').replace(/\D/g,'').replace(/^0/,'58');
  const etapa=tr?`<div class="etapa ${lg&&!lg.ref?'bad':''}"><span class="lbl">Etapa de cobro</span><b>${esc(tr.l)} · día ${tr.d} de mora</b><span class="meta">${lg?(lg.ref?'Ya fue referido a Legal. ':'Corresponde remitir a Legal. '):''}${esc(tr.t)}</span>${wa?`<a class="btn o sm" href="https://wa.me/${esc(wa)}?text=${encodeURIComponent(msgAtraso(c,k))}" target="_blank" rel="noopener">Enviar aviso de atraso</a>`:''}</div>`
    :(pv&&k.prox?`<div class="etapa"><span class="lbl">Etapa de cobro</span><b>Cobranza preventiva · ${esc(pv.l.toLowerCase())}</b><span class="meta">La cuota del ${esc(dmy(k.prox))} todavía no está en mora. ${pv.hecha?'Ya se gestionó esta alerta.':'Falta registrar la gestión de esta alerta.'}</span>${wa?`<a class="btn o sm" href="https://wa.me/${esc(wa)}?text=${encodeURIComponent(msgPreventivo(c,k))}" target="_blank" rel="noopener">Enviar recordatorio</a>`:''}</div>`:'');
  const pays=S.pagos.filter(p=>p.creditoId===c.id).sort((a,b)=>(a.fecha||'').localeCompare(b.fecha||'')||(a.en||'').localeCompare(b.en||''));
  const tv=pays.filter(p=>estadoPago(p)==='validado').reduce((s,p)=>s+(+p.monto||0),0),tp=R.pendM,tt=pays.filter(p=>estadoPago(p)!=='rechazado').reduce((s,p)=>s+(+p.monto||0),0);
  const fila=f=>`<tr class="${f.tipo==='pago'?'bp':f.tipo==='mora'?'bm':''}"><td class="num">${esc(dmy(f.fecha))}</td><td>${f.tipo==='cuota'?esc(f.n):f.tipo==='pago'?'Pago'+(f.n?' · '+esc(f.n):''):'Mora · '+esc(f.n)+' (base '+esc(usd(f.base))+(f.dias&&f.dias!==30?', '+f.dias+' días'+(f.curso?', mes en curso':''):'')+')'}</td><td class="r num">${f.cuota?esc(usd(f.cuota)):'—'}</td><td class="r num">${f.tipo==='mora'?esc(String(f.pct).replace('.',','))+'%':'—'}</td><td class="r num">${f.interes?esc(usd(f.interes)):'—'}</td><td class="r num">${esc(usd(f.acum))}</td><td class="r num">${f.pago?esc(usd(f.pago)):'—'}</td><td class="r num"><b>${esc(usd(f.pend))}</b></td><td class="r num">${esc(usd(f.saldo))}</td></tr>`;
  return etapa+`<h3 class="sec">Resumen financiero</h3>
   <div class="kv fin"><div><span>Monto financiado</span><b>${esc(usd(R.financiado))}</b></div><div><span>Pagado desde el ${esc(corte)}</span><b>${esc(usd(R.pagado))}</b></div><div><span>Capital pendiente</span><b>${esc(usd(R.cap))}</b></div><div class="${R.venc>0.005?'v':''}"><span>Cuotas vencidas</span><b>${esc(usd(R.venc))}</b></div>
   <div class="${R.moraPend>0.005?'v':''}"><span>Interés moratorio generado</span><b>${esc(usd(R.mora))}</b><small class="meta">${B.ME.exenta?'cartera asumida: no genera mora':B.ME.sinDesglose?'falta el desglose de la cuota':R.mora>0.005?'pendiente '+esc(usd(R.moraPend)):'1 % mensual'}</small></div><div class="${R.deudaVenc>0.005?'v':''}"><span>Deuda vencida total</span><b>${esc(usd(R.deudaVenc))}</b></div><div><span>Saldo deudor actualizado</span><b>${esc(usd(R.saldoAct))}</b></div><div><span>Último pago</span><b>${R.ult?esc(usd(R.ult.monto))+' · '+esc(dm(R.ult.fecha)):'—'}</b></div>
   <div><span>Por validar</span><b>${R.pend.length?esc(usd(R.pendM))+' · '+R.pend.length:'—'}</b></div></div>
   <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-top:18px"><h3 class="sec" style="margin:0">Historial de pagos</h3><button class="btn o sm" data-fxl="${id}">Descargar Excel</button></div>
   ${pays.length?`<div class="tbl" style="margin-top:8px"><table class="hp"><thead><tr><th scope="col">Fecha de pago</th><th scope="col">N.º de cuota</th><th scope="col">Referencia</th><th scope="col">Método</th><th scope="col" class="r">Monto</th><th scope="col">Estado</th><th scope="col"><span class="vh">Comprobante</span></th></tr></thead><tbody>
   ${pays.map(p=>{const e=estadoPago(p),cap=(p.capturas||[]).length;return `<tr><td class="num">${esc(dmy(p.fecha))}</td><td>${esc(cuotaDePago(B,p))}</td><td class="num">${esc(p.referencia||'—')}</td><td>${esc(p.metodo||'')}</td><td class="r num">${esc(usd(p.monto))}</td><td><span class="tag ${estCls(e)}">${p.historico?'Registrado en Drive':estLbl(e)}</span></td><td>${cap?`<button class="btn o sm" data-z="${esc(p.id)}">Ver</button>`:''}</td></tr>`}).join('')}
   </tbody></table></div>
   ${pays.some(p=>p.historico)?`<p class="meta" style="margin:8px 0 0">Los pagos anteriores al ${esc(corte)} vienen de Caja y Banco y Cuentas por cobrar del Drive. Ya están descontados del capital pendiente, así que no se vuelven a aplicar.</p>`:''}<p class="meta" style="margin:8px 0 0">Validado ${esc(usd(tv))} · por validar ${esc(usd(tp))} · total registrado ${esc(usd(tt))} · ${pays.length} ${pays.length===1?'operación':'operaciones'}</p>`:'<p class="meta">Todavía no hay pagos registrados.</p>'}
   <details class="bal"><summary><h3 class="sec" style="margin:0">Balance financiero</h3><span class="meta">Evolución de la deuda desde el ${esc(corte)}</span></summary>
    ${B.filas.length?`<div class="tbl" style="margin-top:8px"><table class="bt2"><thead><tr><th scope="col">Fecha</th><th scope="col">Movimiento</th><th scope="col" class="r">Monto de cuota</th><th scope="col" class="r">Interés (%)</th><th scope="col" class="r">Monto del interés</th><th scope="col" class="r">Deuda acumulada</th><th scope="col" class="r">Pago o abono</th><th scope="col" class="r">Deuda pendiente</th><th scope="col" class="r">Saldo deudor total</th></tr></thead><tbody>${B.filas.map(fila).join('')}</tbody></table></div>`:'<p class="meta">Aún no hay cuotas vencidas ni pagos que mostrar.</p>'}
    <p class="meta" style="margin:8px 0 0">${B.ME.exenta?'Cartera asumida de Vegas: por decisión de Dirección no genera mora. Los pagos se aplican a la cuota más antigua.':`Política de cobro: mora del ${esc(String(B.M.tasa).replace('.',','))} % mensual desde el día de cobro, sin período de gracia, sobre capital y otros gastos vencidos (sin intereses, sin mora anterior y sin capital futuro)${B.ME.plan?', con el desglose de la tabla de amortización':''}. Cada mes completo genera la tasa entera y las fracciones de mes se prorratean por días con mes comercial de 30 días (base 30/360, igual que las tablas de amortización). Los pagos cubren primero la mora y luego la cuota más antigua.${B.ME.sinDesglose?' <b>Para calcular la mora falta cargar la tabla de amortización de este crédito.</b>':''}`}</p>
    ${S.super||isVal()?`<button class="btn o sm" style="margin-top:8px" data-mora="1">Configurar mora</button>`:''}</details>`}
async function excelFicha(id){const c=S.cred.find(x=>x.id===id);if(!c||!window.XLSX){toast('No se pudo preparar el Excel.');return}const k=calc(c),B=balance(c,k);
  const pays=S.pagos.filter(p=>p.creditoId===id).sort((a,b)=>(a.fecha||'').localeCompare(b.fecha||''));
  const wb=XLSX.utils.book_new(),add=(n,rows)=>{const ws=XLSX.utils.aoa_to_sheet(rows);ws['!cols']=rows[0].map((h,i)=>({wch:Math.min(40,Math.max(10,...rows.map(r=>String(r[i]??'').length+2)))}));XLSX.utils.book_append_sheet(wb,ws,n)};
  add('Historial de pagos',[['Fecha de pago','N.º de cuota','Referencia','Método','Monto US$','Estado','Recibo','Registró','Fecha de registro'],...pays.map(p=>{const v=S.val[p.id]||{};return [dmy(p.fecha),cuotaDePago(B,p),p.referencia||'',p.metodo||'',+p.monto||0,estLbl(estadoPago(p)),v.recibo?fmtN(v.recibo.numero):'',nameOf(p.por),p.en?dmy(localDay(p.en))+' '+localTime(p.en):'']})]);
  add('Balance financiero',[['Fecha','Movimiento','Monto de cuota','Interés (%)','Monto del interés','Deuda acumulada','Pago o abono','Deuda pendiente','Saldo deudor total'],...B.filas.map(f=>[dmy(f.fecha),f.tipo==='cuota'?f.n:f.tipo==='pago'?'Pago '+f.n:'Mora · '+f.n+' (base '+f.base+')',f.cuota||'',f.tipo==='mora'?f.pct/100:'',f.interes||'',f.acum,f.pago||'',f.pend,f.saldo])]);
  try{await downloads.save({filename:'Historial_'+(c.cliente||'cliente').replace(/\s+/g,'_')+'_'+today()+'.xlsx',data:new Blob([XLSX.write(wb,{type:'array',bookType:'xlsx'})])});toast('Excel descargado.')}catch(er){if(er.code!=='declined')toast('No se pudo descargar.')}}
function formMora(){const m=moraCfg();
  open('Tasa de mora',`<p class="meta" style="margin:-6px 0 14px">Según el manual de políticas confirmado por Dirección el 02/12/2026: 1 % mensual, sin período de gracia, desde el día de cobro.</p><form class="form" id="fm" novalidate><div class="f"><label for="m_t">Tasa mensual (%)</label><input id="m_t" inputmode="decimal" value="${esc(String(m.tasa).replace('.',','))}"><span class="hint">Cámbiala solo si Dirección modifica la política.</span></div></form>`,
   `<button class="btn o" type="button" data-close>Cancelar</button><button class="btn" type="submit" form="fm" id="m_s">Guardar</button>`);
  $('fm').onsubmit=async e=>{e.preventDefault();const t=parseNum($('m_t').value);if(!(t>=0)){$('m_t').setAttribute('aria-invalid','true');return}$('m_s').disabled=true;
    try{await db.doc('config/mora').set({tasa:t,tipo:'mensual',gracia:0,por:S.uid,en:nowIso()});close();toast('Tasa de mora guardada.')}catch(er){$('m_s').disabled=false;toast('No se pudo guardar. Solo Administración puede cambiarla.')}}}
/* ---- gestiones ---- */
function formGestion(id){const c=S.cred.find(x=>x.id===id)||cn(id);const k=c.id?calc(c):null;const pv=c.id&&k?preventiva(c,k):null,sg=c.id&&k?sinGestion(c,k):null;let auto='';
  const body=`<p class="meta" style="margin:-6px 0 14px">${esc(c.cliente)}${k&&k.venc>0.005?' · vencido '+esc(usd(k.venc))+(k.desde?', '+(-daysTo(k.desde))+' días de atraso':''):''}${pv?' · alerta '+esc(pv.l.toLowerCase()):''}</p><form class="form" id="fg" novalidate>
   <fieldset class="f" style="border:0;padding:0;margin:0"><legend class="lb" style="padding:0;margin-bottom:6px;font-weight:700;font-size:14px">Canal de contacto</legend><div class="radios">${CANALES.map((m,i)=>`<label><input type="radio" name="g_t" value="${m}" ${i===0?'checked':''}><span>${m}</span></label>`).join('')}</div></fieldset>
   <fieldset class="f" style="border:0;padding:0;margin:0"><legend class="lb" style="padding:0;margin-bottom:6px;font-weight:700;font-size:14px">Resultado</legend><div class="radios">${RESULTADOS.map(m=>`<label><input type="radio" name="g_r" value="${m}"><span>${m}</span></label>`).join('')}</div><span class="er" id="e_r" hidden>Elige el resultado de la gestión.</span></fieldset>
   <div class="two" id="promBox" hidden><div class="f"><label for="g_f">Fecha prometida</label><input id="g_f" type="date" min="${today()}" aria-describedby="e_f"><span class="er" id="e_f" hidden></span></div><div class="f"><label for="g_m">Monto comprometido</label><div class="money"><input id="g_m" type="text" inputmode="decimal" placeholder="0,00" aria-describedby="e_m"></div><span class="er" id="e_m" hidden>Indica el monto comprometido.</span></div><fieldset class="f" style="border:0;padding:0;margin:0;grid-column:1/-1"><legend style="padding:0;margin-bottom:6px;font-weight:700;font-size:14px">Conceptos que cubrirá</legend><div class="radios">${['Mora','Cuota vencida','Cuota próxima','Otros gastos'].map(m=>`<label><input type="checkbox" name="g_c" value="${m}"><span>${m}</span></label>`).join('')}</div><span class="er" id="e_c" hidden>Marca al menos un concepto.</span></fieldset></div>
   <div class="f"><label for="g_n">Observaciones</label><textarea id="g_n" rows="3" placeholder="Elige un resultado para ver la nota sugerida"></textarea><span class="hint">La nota sugerida se puede editar.</span></div>
   <div class="f"><label for="g_p">Próxima gestión</label><input id="g_p" type="date" min="${today()}" aria-describedby="e_p"><span class="er" id="e_p" hidden>Indica la fecha de la próxima gestión.</span></div>
   <p class="hint" style="margin:0">Registrar "Pago parcial" o "Pagó completo" no cambia el saldo: el pago se registra aparte y lo confirma otra persona. La promesa no cambia la fecha de cobro, la tasa ni los saldos. Cobranza no puede conceder gracia, descuentos ni cambios de tasa sin autorización documentada.</p></form>`;
  open('Anotar gestión',body,`<button class="btn o" type="button" data-close>Cancelar</button><button class="btn" type="submit" form="fg" id="g_s">Guardar gestión</button>`);
  const sync=()=>{const r=document.querySelector('input[name=g_r]:checked');const v=r?r.value:'';$('promBox').hidden=v!=='Promesa de pago';if(r)$('e_r').hidden=true;const n=$('g_n');if(v&&(n.value.trim()===''||n.value===auto)){auto=NOTAS[v]||'';n.value=auto}};
  document.querySelectorAll('input[name=g_r]').forEach(r=>r.onchange=sync);
  $('fg').onsubmit=async e=>{e.preventDefault();const r=document.querySelector('input[name=g_r]:checked');if(!r){$('e_r').hidden=false;document.querySelector('input[name=g_r]').focus();return}
    const res=r.value,pf=$('g_f').value,pm=parseMonto($('g_m').value);
    if(res==='Promesa de pago'){if(!pf){$('e_f').hidden=false;$('e_f').textContent='Indica para cuándo se comprometió a pagar.';$('g_f').setAttribute('aria-invalid','true');$('g_f').focus();return}if(!(pm>0)){$('e_m').hidden=false;$('g_m').setAttribute('aria-invalid','true');$('g_m').focus();return}if(!document.querySelector('input[name=g_c]:checked')){$('e_c').hidden=false;return}}
    if(res!=='Pagó completo'&&!$('g_p').value){$('e_p').hidden=false;$('g_p').setAttribute('aria-invalid','true');$('g_p').focus();return}
    $('g_s').disabled=true;
    const o={creditoId:id,tipo:document.querySelector('input[name=g_t]:checked').value,resultado:res,promesaFecha:res==='Promesa de pago'?pf:'',promesaMonto:res==='Promesa de pago'?pm:0,promesaConceptos:res==='Promesa de pago'?[...document.querySelectorAll('input[name=g_c]:checked')].map(x=>x.value):[],nota:$('g_n').value.trim(),proxGestion:$('g_p').value||'',vencido:k?Math.round(k.venc*100)/100:0,diasMora:k&&k.venc>0.005&&k.desde?-daysTo(k.desde):0,alerta:pv?pv.l:'',fecha:today(),por:S.uid,en:nowIso()};
    try{await db.collection('gestiones').add(o);close();toast('Gestión guardada.')}catch(er){$('g_s').disabled=false;toast('No se pudo guardar la gestión. Inténtalo de nuevo.')}};
}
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
  const {filas,I}=concRep(d,h);return {I:[['Indicador','Valor'],['Pagos registrados',I.total],['Monto registrado US$',I.totalM],['Monto validado US$',I.val],['Monto por validar US$',I.pend],['Monto rechazado US$',I.rech],['Operaciones validadas',I.nVal],['Operaciones por validar',I.nPend],['Operaciones rechazadas',I.nRech]],
   D:[['Fecha del pago','Fecha de registro','Cliente','CI / RIF','N.º de cuota','N.º de recibo','Método','Referencia','Moneda','Monto recibido','Tasa de cambio','Equivalente US$','Estado','Fecha de validación','Validó','Observaciones'],...filas.map(f=>[dmy(f.p.fecha),f.p.en?dmy(localDay(f.p.en))+' '+localTime(f.p.en):'',f.c.cliente,f.c.cedula||'',f.cuota,f.v.recibo?fmtN(f.v.recibo.numero):'',f.p.metodo||'',f.p.referencia||'',monedaDe(f.p),+f.p.monto||0,f.p.tasa||'',f.p.montoUsd!=null?+f.p.montoUsd:(monedaDe(f.p)==='USD'?+f.p.monto||0:''),estLbl(f.e),f.v.en?dmy(localDay(f.v.en))+' '+localTime(f.v.en):'',f.v.por?nameOf(f.v.por):'',f.v.motivo||f.p.nota||''])]}}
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

const FIELDS=[['cliente','Cliente','text',1],['cedula','CI / RIF','text'],['correo','Correo','email'],['telefono','Teléfono','tel'],['direccion','Dirección','text'],['fechaVenta','Fecha de venta','date'],['precio','Precio de venta (US$)','number'],['financiado','Monto financiado (US$)','number'],['vehiculo','Vehículo','text'],['anio','Año','number'],['placa','Placa','text'],['origen','Cartera','sel'],['cuota','Cuota mensual (US$)','number'],['baseMora','Capital + otros gastos por cuota (base de mora, US$)','number'],['dia','Día de cobro','number'],['proximo','Fecha de la próxima cuota','date'],['cuotasRest','Cuotas que faltan','number'],['vencido','Vencido al corte (US$)','number'],['vencidoDesde','Vencido desde','date'],['ajuste','Ajuste a la próxima cuota (US$)','number'],['saldo','Saldo al corte (US$)','number'],['corte','Fecha de corte','date']];
function formCredito(id){
  const c=id?S.cred.find(x=>x.id===id):{origen:'Llévatelo',corte:today(),proximo:today(),cuotasRest:0,vencido:0,ajuste:0};
  const body=`<p class="meta" style="margin:-6px 0 14px">Los pagos validados desde la fecha de corte se descuentan solos. Un ajuste negativo es un adelanto; uno positivo, un faltante que se suma a la próxima cuota.</p><form class="form" id="fc" novalidate><div class="two">${FIELDS.map(([k,l,t,req])=>`<div class="f"><label for="c_${k}">${l}</label>${t==='sel'?`<select id="c_${k}"><option ${c[k]==='Llévatelo'?'selected':''}>Llévatelo</option><option ${c[k]==='Vegas'?'selected':''}>Vegas</option></select>`:`<input id="c_${k}" type="${t}" ${t==='number'?'step="0.01" inputmode="decimal"':''} ${req?'required':''} value="${esc(c[k]??'')}">`}</div>`).join('')}
   <div class="f"><label for="c_ce">Cobro especial (C.E)</label><select id="c_ce"><option value="0">No</option><option value="1" ${c.ce?'selected':''}>Sí</option></select></div>
   <div class="f"><label for="c_g">Responsable del cobro especial</label><select id="c_g"><option value="">—</option>${Object.keys(S.gestores||{}).map(g=>`<option ${c.ceGestor===g?'selected':''}>${esc(g)}</option>`).join('')}</select></div></div>
   <div class="f"><label for="c_obs">Observación</label><textarea id="c_obs">${esc(c.obs||'')}</textarea></div></form>`;
  open(id?'Editar crédito':'Nuevo crédito',body,`<button class="btn o" type="button" data-close>Cancelar</button><button class="btn" type="submit" form="fc" id="c_s">Guardar</button>`);
  $('fc').onsubmit=async e=>{e.preventDefault();if(!$('c_cliente').value.trim()){$('c_cliente').setAttribute('aria-invalid','true');$('c_cliente').focus();return}$('c_s').disabled=true;const o={};
    FIELDS.forEach(([k,,t])=>{const v=$('c_'+k).value;o[k]=t==='number'?(parseFloat(v)||0):v.trim()});o.ce=$('c_ce').value==='1';o.ceGestor=o.ce?$('c_g').value:'';o.obs=$('c_obs').value.trim();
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
  const pdf=await PDFDocument.create();pdf.setTitle('Recibo de pago N° '+fmtN(R.numero));pdf.setAuthor(EMPRESA.nombre);pdf.setCreator('Crédito y Cobranza Llévatelo');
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
  const y1=sec(M,'DETALLE DEL PAGO',[['Forma de pago',p.metodo],['Referencia',p.referencia||'—'],['Fecha del pago',dmy(p.fecha)],['Validado por',R.validadoPor||'Administración'],['Fecha de validación',dmy(R.fecha)+' '+(R.hora||'')]]);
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
  const p=S.pagos.find(x=>x.id===pid);if(!p)return;if(p.por&&p.por===S.uid){toast('Tú registraste este pago: según la política, lo debe confirmar otra persona.');return}const c=S.cred.find(x=>x.id===p.creditoId)||cn(p.creditoId);
  const L=alloc(c,+p.monto||0),num=nextRecibo();let tasa='';try{tasa=localStorage.getItem('cob_tasa')||''}catch{}
  const obs='Pago recibido por '+p.metodo+(p.referencia?', referencia '+p.referencia:'')+', el '+dmy(p.fecha)+'.'+(p.nota?' '+p.nota:'');
  const falta=!c.cedula||!c.direccion;
  const body=`<p class="meta" style="margin:-6px 0 14px">${esc(c.cliente)} · ${esc(usd(p.monto))} por ${esc(p.metodo)}${p.referencia?' · Ref. '+esc(p.referencia):''}</p>
   <div class="card" style="box-shadow:none;background:var(--soft);margin-bottom:16px"><div style="display:flex;justify-content:space-between;gap:12px;align-items:baseline;flex-wrap:wrap"><b>Recibo N° ${fmtN(num)}</b><span class="meta">se descarga en PDF al validar</span></div>
   <table style="margin-top:8px"><tbody>${L.map(([d,m])=>`<tr><td>${esc(d)}</td><td class="r num"><b>${esc(usd(m))}</b></td></tr>`).join('')}</tbody></table></div>
   ${falta?'<div class="note">Completa los datos del cliente para que el recibo salga completo. Se guardan en su crédito.</div>':''}
   <form class="form" id="fv" novalidate><div class="two">
    <div class="f"><label for="v_ci">CI / RIF del cliente</label><input id="v_ci" value="${esc(c.cedula||'')}" placeholder="V-12.345.678" autocomplete="off"></div>
    <div class="f"><label for="v_tel">Teléfono</label><input id="v_tel" type="tel" value="${esc(c.telefono||'')}" placeholder="0414-1234567"></div></div>
    <div class="f"><label for="v_dir">Dirección</label><input id="v_dir" value="${esc(c.direccion||'')}" placeholder="Ciudad, urbanización, calle"></div>
    <div class="f"><label for="v_tasa">Tasa BCV del día <span class="hint">(opcional, para el equivalente en bolívares)</span></label><input id="v_tasa" inputmode="decimal" value="${esc(tasa)}" placeholder="Ej.: 917,7751"></div>
    <div class="f"><label for="v_obs">Observaciones del recibo</label><textarea id="v_obs">${esc(obs)}</textarea></div></form>`;
  open('Validar pago',body,`<button class="btn o" type="button" data-close>Cancelar</button><button class="btn" type="submit" form="fv" id="v_s"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M5 12l5 5L20 7"/></svg>Validar y descargar recibo</button>`);
  $('fv').onsubmit=async e=>{e.preventDefault();const b=$('v_s');b.disabled=true;b.lastChild.textContent='Validando…';
    const cl={cedula:$('v_ci').value.trim(),telefono:$('v_tel').value.trim(),direccion:$('v_dir').value.trim()};
    const t=parseNum($('v_tasa').value);if(t>0){try{localStorage.setItem('cob_tasa',$('v_tasa').value.trim())}catch{}}
    const now=new Date(),vdoc={estado:'validado',por:S.uid,en:now.toISOString(),recibo:{numero:0,fecha:today(),hora:localTime(now.toISOString()),lineas:alloc(c,+p.monto||0),tasa:t>0?t:0,obs:$('v_obs').value.trim(),cliente:cl,validadoPor:(S.me&&S.me.nombre)||S.uid,despues:despues(c,pid)}};
    try{await guardarValidacion(pid,vdoc);S.val[pid]={id:pid,...vdoc};
      if(S.canEdit&&c.id&&(cl.cedula!==(c.cedula||'')||cl.telefono!==(c.telefono||'')||cl.direccion!==(c.direccion||'')))db.doc('creditos/'+c.id).update(cl).catch(()=>{});
      close();const ok=await bajarRecibo(pid);
      toast('Pago validado · recibo N° '+fmtN(vdoc.recibo.numero)+(ok?' descargado':''),'Deshacer',()=>db.doc('validaciones/'+pid).delete());
    }catch(er){b.disabled=false;b.lastChild.textContent='Validar y descargar recibo';toast('No se pudo validar el pago. Inténtalo de nuevo.')}};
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
const anList=()=>S.an.filter(a=>a.id!=='_sync');
const anGet=id=>S.an.find(x=>x.id===id);
function waNum(t){let d=String(t||'').replace(/\D/g,'');if(d.startsWith('00'))d=d.slice(2);if(d.startsWith('0'))d='58'+d.slice(1);else if(d.length===10&&d.startsWith('4'))d='58'+d;return d}
function acredMsg(a,link){const n=String(a.nombre||'').trim().split(/\s+/)[0]||'';return `Hola${n?' '+n:''}, te saluda el equipo de Llévatelo. Tus documentos fueron aprobados. El siguiente paso de tu solicitud es una evaluación de perfil con Acredita, que toma pocos minutos. Hazla desde este enlace: ${link||'[enlace de Acredita]'}\n\nCualquier duda nos escribes por aquí.`}
function credito(){
  if(!seeAnalisis())return creditoScore();
  const n=anList().filter(AN_FN.por_aprobar).length;
  const seg=`<div class="chips" role="group" aria-label="Secciones de Crédito" style="margin-bottom:14px;flex-wrap:wrap"><button class="chip" data-ct="sol" aria-pressed="${S.ct!=='score'}">Análisis de solicitudes <span class="c">${n}</span></button><button class="chip" data-ct="score" aria-pressed="${S.ct==='score'}">Score de cartera</button></div>`;
  return seg+(S.ct==='score'?creditoScore():analisis(false));
}
function cumplimiento(){return analisis(true)}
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
   <div><span class="lbl">Estado</span>${badge}${by}${next?`<div class="next">${next}</div>`:''}</div>
   <div class="act">${act}</div>
   ${al.length||a.resumenIA?`<div class="alrt">${al.length?`<ul aria-label="Alertas">${al.map(x=>`<li class="${alertHi(x)?'hi':''}"><i aria-hidden="true"></i><span><span class="vh">${alertHi(x)?'Alerta importante: ':'Revisar: '}</span>${esc(x)}</span></li>`).join('')}</ul>`:'<span class="meta" style="flex:1">Sin alertas</span>'}${a.resumenIA?`<button class="ia" data-ia="${id}">${IC.ia}Ver análisis IA</button>`:''}</div>`:''}
  </li>`;
}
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
  return head+how+nav+search+body;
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
  const snap=await col.get(),cur={};snap.forEach(d=>{if(d.id!=='_sync')cur[d.id]=d.data()});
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
   <div class="prog" role="progressbar" aria-label="Avance de la semana" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${prog.toFixed(0)}"><i style="width:${prog.toFixed(1)}%"></i></div><p class="meta" style="margin:6px 0 16px">${prog.toFixed(0)}% de lo esperado ya está cobrado y validado.</p>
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
  const met={};valMes.forEach(p=>met[p.metodo]=(met[p.metodo]||0)+(+p.monto||0));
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
  return {R,cartera,venc,par30:par(30),par90:par(90),B,exig,cob,met,flujo,top,veg:by(r=>r.c.origen==='Vegas'),lle:by(r=>r.c.origen==='Llévatelo'),ce:by(r=>r.c.ce),est,pend,edadPend,tVal:tVal.length?tVal.reduce((a,b)=>a+b,0)/tVal.length:null,decid,rech,vig,venci,cumpl,recMes,ultimo,diasMes,valMes};
}
const pct=(a,b)=>b>0?(a/b*100):0;
const pctT=(a,b)=>b>0?(a/b*100).toLocaleString('es-VE',{maximumFractionDigits:1})+'%':'—';
const hrs=h=>h===null?'—':h<1?Math.round(h*60)+' min':h<48?h.toLocaleString('es-VE',{maximumFractionDigits:1})+' h':(h/24).toLocaleString('es-VE',{maximumFractionDigits:1})+' días';
function bars(rows,max,cls){return `<ul class="bars">${rows.map(([l,v,sub,c2])=>`<li><span class="bl">${esc(l)}</span><span class="bt"><i class="${c2||cls||''}" style="width:${max>0?Math.max(v>0?2:0,v/max*100).toFixed(1):0}%"></i></span><span class="bv num">${esc(usd(v))}${sub?`<small>${esc(sub)}</small>`:''}</span></li>`).join('')}</ul>`}
function finanzas(){
  const F=finData(),mn=MES[+today().slice(5,7)-1];
  const mor=pct(F.venc,F.cartera),efe=pct(F.cob,F.exig),conc=pct(F.top[0]?F.top[0].vivo:0,F.cartera);
  const tone=(v,good,bad,inv)=>{const x=inv?-v:v,g=inv?-good:good,b=inv?-bad:bad;return x>=g?'ok':x<=b?'bad':'mid'};
  const maxF=Math.max(...F.flujo.map(f=>f.v+f.l),1),maxB=Math.max(...F.B.map(b=>b.m),1),maxD=Math.max(...F.diasMes.map(d=>d.m),1);
  const insights=[];
  if(conc>20)insights.push(`El cliente más grande (${F.top[0].c.cliente}) concentra el ${pctT(F.top[0].vivo,F.cartera)} de la cartera. Un atraso suyo mueve todos los indicadores.`);
  if(F.B[3].m>0)insights.push(`Hay ${usd(F.B[3].m)} con más de 90 días de atraso (${F.B[3].n} ${F.B[3].n===1?'cliente':'clientes'}). Es la deuda con menor probabilidad de recuperación.`);
  if(F.pend.length)insights.push(`${F.pend.length} ${F.pend.length===1?'pago espera':'pagos esperan'} validación desde hace ${hrs(F.edadPend)} en promedio (${usd(F.pend.reduce((s,p)=>s+(+p.monto||0),0))}).`);
  if(pct(F.ce,F.cartera)>10)insights.push(`El ${pctT(F.ce,F.cartera)} de la cartera está en cobro especial.`);
  return `<div class="fhead"><div><h2 style="font-size:28px">Finanzas</h2><p class="meta" style="margin:4px 0 0">Indicadores de la cartera al ${esc(dmy(today()))}. Se calculan solos con los pagos que valida Administración.</p></div><button class="btn o" id="finxl"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 4v11m0 0-4-4m4 4 4-4M5 20h14"/></svg>Informe en Excel</button></div>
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
   <section class="card"><h3>Cobranza de ${mn}</h3><p class="meta">${F.valMes.length} ${F.valMes.length===1?'pago validado':'pagos validados'} · ${F.recMes.length} ${F.recMes.length===1?'recibo emitido':'recibos emitidos'} · último N° ${fmtN(F.ultimo)}</p>
    <ul class="days" aria-label="Cobrado por día">${F.diasMes.map(d=>`<li title="${d.d}: ${esc(usd(d.m))}"><i style="height:${d.m>0?Math.max(4,d.m/maxD*100).toFixed(1):0}%"></i><span>${d.d%5===0||d.d===1?d.d:''}</span></li>`).join('')}</ul>
    ${Object.keys(F.met).length?bars(Object.entries(F.met).sort((a,b)=>b[1]-a[1]).map(([m,v])=>[m,v,pctT(v,F.cob)]),Math.max(...Object.values(F.met)),'cn'):'<p class="meta">Todavía no hay cobros validados este mes.</p>'}</section>
   <section class="card"><h3>Calidad del proceso</h3><p class="meta">Qué tan rápido y limpio fluye cobranza → validación.</p>
    <div class="mini m3"><div><b>${F.pend.length}</b><span>pagos por validar</span></div><div><b>${hrs(F.pend.length?F.edadPend:null)}</b><span>espera promedio</span></div><div><b>${hrs(F.tVal)}</b><span>tiempo promedio en validar</span></div>
    <div><b>${pctT(F.rech,F.decid)}</b><span>pagos rechazados</span></div><div><b>${F.vig.length}</b><span>promesas vigentes · ${esc(usd(F.vig.reduce((s,g)=>s+(+g.promesaMonto||0),0)))}</span></div><div><b>${pctT(F.cumpl.length,F.venci.length)}</b><span>promesas cumplidas</span></div></div></section>
  </div>`;
}
async function finExcel(){
  if(!window.XLSX||!downloads){toast('La descarga no está disponible en esta vista.');return}
  const F=finData(),wb=XLSX.utils.book_new(),add=(n,rows)=>{const ws=XLSX.utils.aoa_to_sheet(rows);ws['!cols']=rows[0].map((h,i)=>({wch:Math.min(46,Math.max(12,...rows.map(r=>String(r[i]??'').length+2)))}));XLSX.utils.book_append_sheet(wb,ws,n)};
  add('Indicadores',[['Indicador','Valor','Detalle'],['Cartera viva',F.cartera,F.R.length+' créditos'],['Monto vencido',F.venc,''],['Índice de morosidad',pct(F.venc,F.cartera)/100,'vencido / cartera'],['PAR 30',pct(F.par30,F.cartera)/100,F.par30],['PAR 90',pct(F.par90,F.cartera)/100,F.par90],['Exigible del mes',F.exig,''],['Cobrado validado del mes',F.cob,F.valMes.length+' pagos'],['Efectividad de cobranza',pct(F.cob,F.exig)/100,''],['Cartera Llévatelo',F.lle,''],['Cartera Vegas',F.veg,''],['Cartera en cobro especial',F.ce,''],['Pagos por validar',F.pend.length,F.pend.reduce((s,p)=>s+(+p.monto||0),0)],['Tasa de rechazo',pct(F.rech,F.decid)/100,''],['Promesas vigentes',F.vig.length,''],['Cumplimiento de promesas',pct(F.cumpl.length,F.venci.length)/100,F.cumpl.length+' de '+F.venci.length],['Último recibo emitido',fmtN(F.ultimo),'']]);
  {const W=semana(S.wk||0);add('Semana',[['Ingresos esperados del '+dmy(W.a)+' al '+dmy(W.b)],['Debemos recibir',W.esperado],['Cobrado y validado',W.cob],['Falta por cobrar',W.pend],['Vencido por recuperar',W.venc],[],['Fecha','Cliente','Placa','Cartera','Cuota','Falta'],...W.items.map(x=>[dmy(x.d),x.c.cliente,x.c.placa,x.c.origen,x.total,x.owe])])}
  add('Antigüedad',[['Tramo','Clientes','Monto vencido'],...F.B.map(b=>[b.l,b.n,b.m])]);
  add('Flujo esperado',[['Mes','Llévatelo','Cartera Vegas','Total'],...F.flujo.map(f=>[f.label,f.l,f.v,f.l+f.v])]);
  add('Por crédito',[['Cliente','Placa','Cartera','C.E','Saldo al corte','Cobrado validado','Cartera viva','Vencido','Días de atraso','Próximo cobro','Monto próximo','Estado'],...F.R.map(r=>[r.c.cliente,r.c.placa,r.c.origen,r.c.ce?'Sí':'No',+r.c.saldo||0,r.k.pagado,r.vivo,r.k.venc,r.dias,r.k.prox?dmy(r.k.prox):'',r.k.mprox,r.k.est])]);
  const buf=XLSX.write(wb,{type:'array',bookType:'xlsx'});
  try{await downloads.save({filename:'Finanzas_Llevatelo_'+today()+'.xlsx',data:new Blob([buf])});toast('Informe de finanzas descargado.')}catch(er){if(er.code!=='declined')toast('No se pudo descargar el informe.')}
}

function aoa(){
  const d=S.rep,r=repData(d);const row=p=>{const c=cn(p.creditoId),v=S.val[p.id]||{};return [v.recibo?fmtN(v.recibo.numero):'',c.cliente,c.placa,c.origen,p.fecha,+p.monto||0,p.metodo,p.referencia||'',p.nota||'',nameOf(p.por),v.estado||'pendiente',v.por?nameOf(v.por):'',v.en?dmy(localDay(v.en))+' '+localTime(v.en):'',v.motivo||'']};
  const H=['Recibo N°','Cliente','Placa','Cartera','Fecha del pago','Monto US$','Método','Referencia','Nota','Registró','Estado','Validó','Validado el','Motivo'];
  const cart=S.cred.map(c=>{const k=calc(c);return [c.cliente+(c.ce?' (C.E)':''),c.vehiculo,c.anio||'',c.placa,c.origen,c.dia||'',+c.cuota||0,+c.saldo||0,k.pagado,k.venc,k.prox?dmy(k.prox):'',k.mprox,k.est]});
  return {'Pagos validados':[H,...r.val.map(row)],'Por validar':[H,...r.pend.map(row)],'Rechazados':[H,...r.rech.map(row)],
   'Gestiones':[['Cliente','Placa','Contacto','Resultado','Fecha prometida','Monto prometido','Nota','Registró'],...r.ges.map(g=>{const c=cn(g.creditoId);return [c.cliente,c.placa,g.tipo,g.resultado,g.promesaFecha?dmy(g.promesaFecha):'',g.promesaMonto||'',g.nota||'',nameOf(g.por)]})],
   'Cartera':[['Cliente','Vehículo','Año','Placa','Cartera','Día de cobro','Cuota','Saldo al corte','Cobrado validado desde el corte','Vencido hoy','Próximo cobro','Monto próximo cobro','Estado'],...cart]};
}
async function descargar(btn){
  if(!window.XLSX){toast('No cargó el generador de Excel. Recarga la página.');return}
  if(!downloads){toast('No se pudo preparar la descarga.');return}
  const wb=XLSX.utils.book_new(),A=aoa();
  for(const [n,rows] of Object.entries(A)){const ws=XLSX.utils.aoa_to_sheet(rows);ws['!cols']=rows[0].map((h,i)=>({wch:Math.min(40,Math.max(10,...rows.map(r=>String(r[i]??'').length+2)))}));XLSX.utils.book_append_sheet(wb,ws,n)}
  const buf=XLSX.write(wb,{type:'array',bookType:'xlsx'});
  try{await downloads.save({filename:'Reporte_Cobranzas_'+S.rep+'.xlsx',data:new Blob([buf])});toast('Excel descargado. Mándaselo a Víctor Lares.')}
  catch(er){if(er.code!=='declined')toast('No se pudo descargar el Excel. Inténtalo de nuevo.')}
}
function mensaje(){const r=repData(S.rep),s=a=>a.reduce((x,p)=>x+(+p.monto||0),0);
  return `Buenas Víctor, te paso el reporte de cobranzas del ${dmy(S.rep)}.\n\nPagos validados: ${r.val.length} por ${usd(s(r.val))}\n`+r.val.map(p=>{const c=cn(p.creditoId);return `- ${c.cliente} (${c.placa}): ${usd(p.monto)} por ${p.metodo}${p.referencia?', ref. '+p.referencia:''}, pagó el ${dmy(p.fecha)}`}).join('\n')+`\n\nPor validar: ${r.pend.length} por ${usd(s(r.pend))}\nGestiones: ${r.ges.length}\n\nTe mando el Excel para que actualices el Drive.`}
async function copiar(){const t=mensaje();try{await navigator.clipboard.writeText(t);toast('Mensaje copiado. Pégalo en WhatsApp.')}catch{open('Mensaje para Víctor',`<div class="f"><label for="msg">Copia este texto</label><textarea id="msg" style="min-height:280px">${esc(t)}</textarea></div>`,`<button class="btn" data-close>Listo</button>`);setTimeout(()=>{$('msg').select()},60)}}

document.addEventListener('click',async e=>{
  const t=e.target.closest('button,a');if(!t)return;
  if(t.hasAttribute('data-close')){close();return}
  if(t.dataset.t){S.tab=t.dataset.t;render();window.scrollTo({top:0});return}
  if(t.dataset.ct){S.ct=t.dataset.ct;render();return}
  if(t.dataset.anf){S.anf=t.dataset.anf;render();return}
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
  if(t.dataset.r){S.role=t.dataset.r;try{localStorage.setItem('cob_role',S.role)}catch{}S.tab=INICIO[S.role];render();window.scrollTo({top:0});return}
  if(t.dataset.f){S.f=t.dataset.f;render();return}
  if(t.dataset.pf){S.pf=t.dataset.pf;render();return}
  if(t.dataset.z){openZoom(t.dataset.z);return}
  if(t.id==='zx'){closeZoom();return}
  if(t.dataset.c){detalle(t.dataset.c);return}
  if('np' in t.dataset){formPago(t.dataset.np||null);return}
  if(t.id==='fab'){formPago(null);return}
  if(t.dataset.ng){formGestion(t.dataset.ng);return}
  if(t.dataset.ed){formCredito(t.dataset.ed);return}
  if(t.dataset.fill){$('p_m').value=Number(t.dataset.fill).toLocaleString('es-VE',{minimumFractionDigits:2,maximumFractionDigits:2});$('p_m').focus();return}
  if(t.dataset.mot){$('r_m').value=t.dataset.mot;$('r_m').focus();return}
  if(t.dataset.dd!==undefined){const v=+t.dataset.dd;if(v===0)S.rep=today();else{const d=new Date(S.rep+'T12:00');d.setDate(d.getDate()+v);const n=iso(d);if(n<=today())S.rep=n}render();return}
  if(t.id==='qclr'){S.q='';render();$('q').focus();return}
  if(t.id==='nuevo'){formCredito(null);return}
  if(t.id==='dl'){descargar(t);return}
  if(t.id==='cp'){copiar();return}
  if(t.id==='finxl'){finExcel();return}
  if(t.dataset.xp){const pr=PRESETS.find(p=>p[0]===t.dataset.xp);S.xc=pr?[...pr[2]]:[];try{localStorage.setItem('cyc_xc',JSON.stringify(S.xc))}catch{}xcRefresh();return}
  if(t.id==='xopen'){openXc();return}
  if(t.id==='xdl'){descargarCartera();return}
  if(t.dataset.sc){fichaCredito(t.dataset.sc);return}
  if(t.dataset.scf){formScore(t.dataset.scf);return}
  if(t.dataset.wk!==undefined){const v=+t.dataset.wk;S.wk=v===0?0:(S.wk||0)+v;render();return}
  if(t.id==='env'){const d=S.rep;t.disabled=true;try{if(S.reps[d])await db.doc('reportes/'+d).delete();else{await db.doc('reportes/'+d).set({por:S.uid,en:nowIso()});toast('Reporte marcado como enviado a Víctor.')}}catch(er){t.disabled=false;toast('No se pudo guardar. Inténtalo de nuevo.')}return}
  if(t.dataset.ok){formValidar(t.dataset.ok);return}
  if(t.dataset.rec){t.disabled=true;await bajarRecibo(t.dataset.rec);t.disabled=false;return}
  if(t.dataset.no){formRechazo(t.dataset.no);return}
  if(t.dataset.undo){try{await db.doc('validaciones/'+t.dataset.undo).delete();toast('El pago volvió a "por validar".')}catch(er){toast('No se pudo deshacer.')}return}
  if(t.dataset.del){const id=t.dataset.del,p=S.pagos.find(x=>x.id===id);if(!p)return;const {id:_,...data}=p;try{await db.doc('pagos/'+id).delete();toast('Pago eliminado.','Deshacer',()=>db.doc('pagos/'+id).set(data))}catch(er){toast('No se pudo eliminar el pago.')}return}
});
document.addEventListener('input',e=>{if(e.target.id==='q'){S.q=e.target.value;render()}});
document.addEventListener('change',e=>{if(e.target.dataset&&e.target.dataset.xk){const k=e.target.dataset.xk,sel=selCols();S.xc=e.target.checked?[...new Set([...sel,k])]:sel.filter(x=>x!==k);try{localStorage.setItem('cyc_xc',JSON.stringify(S.xc))}catch{}xcRefresh(e.target.dataset.xk);return}if(e.target.id==='xf'){S.xf=e.target.value;xcRefresh();return}if(e.target.id==='r_d'||e.target.id==='r_h'){const v=e.target.value&&e.target.value<=today()?e.target.value:today();if(e.target.id==='r_d')S.rDesde=v;else S.rHasta=v;render();return}if(e.target.id==='repd'){const v=e.target.value;S.rep=v&&v<=today()?v:today();render()}});

function names(){S.names={};S.perfiles.forEach(p=>S.names[p.id]=p.nombre||p.id);}
async function autoSeed(){if(!S.super||!S.loaded||S.importing||!S.seedJson)return;S.importing=true;try{const sid=S.seedId;await importar(new Blob([S.seedJson]),true);await fs.collection(PFX+'config').doc(sid).delete();S.importing=false}catch(e){S.importing=false}}
function startData(){
  started=true;
  const timer=setTimeout(()=>{if(!S.loaded)$('main').innerHTML='<div class="empty"><b>Sin conexión todavía</b>No se pudo conectar con la base de datos. La app sigue intentando; revisa tu internet.</div>'},10000);
  let got=0;const N=S.super?10:8;const done=()=>{if(++got>=N&&!S.loaded){S.loaded=true;clearTimeout(timer)}};
  let rt=0;const sched=()=>{cancelAnimationFrame(rt);rt=requestAnimationFrame(()=>{names();render();autoSeed()})};
  const sub=(col,fn)=>{let first=true;db.collection(col).onSnapshot(s=>{fn(s.docs.map(d=>({id:d.id,...d.data()})));if(first){first=false;done()}sched()},err=>{if(first){first=false;done()}console.error(col,err);toast('Sin permiso para leer '+col+'.')})};
  sub('creditos',a=>S.cred=a);sub('pagos',a=>S.pagos=a);sub('validaciones',a=>{S.val={};a.forEach(v=>S.val[v.id]=v)});sub('gestiones',a=>S.gest=a);sub('reportes',a=>{S.reps={};a.forEach(v=>S.reps[v.id]=v)});sub('scores',a=>{S.scores={};a.forEach(v=>S.scores[v.id]=v)});if(seeAnalisis())sub('analisis',a=>S.an=a);
  sub('perfiles',a=>S.perfiles=a);sub('config',a=>{S.mora=(a.find(x=>x.id==='mora')||{});S.repDest=(a.find(x=>x.id==='reportes')||{});S.acredLink=((a.find(x=>x.id==='acredita')||{}).link)||'';S.cfgRec=+((a.find(x=>x.id==='recibos')||{}).ultimo||0);const sd=a.filter(x=>/^(seed|patch)/.test(x.id)&&x.json).sort((x,y)=>((x.id==='seed'?'0':'1')+x.id).localeCompare((y.id==='seed'?'0':'1')+y.id))[0];S.seedJson=sd&&sd.json||null;S.seedId=sd&&sd.id;const gs=a.find(x=>x.id==='gestores');let gl=gs&&gs.lista;if(!gl&&gs&&gs.json){try{gl=JSON.parse(gs.json)}catch(e){}}S.gestores=Object.assign({Mariel:'',Jorge:'',Juan:'','Cobranza Llévatelo':''},gl||S.gestores||{})});if(S.super){sub('solicitudes',a=>S.solicitudes=a);sub('dispositivos',a=>S.devs=a)}
  render();
}

/* ===== Plataforma: Firebase, acceso y perfiles ===== */
const APP_V='20261207a';
(async()=>{try{const h=await (await fetch('./?_='+Date.now(),{cache:'no-store'})).text();const v=(h.match(/app\.js\?v=([\w-]+)/)||[])[1];if(v&&v!==APP_V&&sessionStorage.getItem('cyc_up')!==v){sessionStorage.setItem('cyc_up',v);location.replace(location.pathname+'?v='+v)}}catch(e){}})();
const FB={apiKey:"AIzaSyB5lHsxjTgIhekIHUm0TBPs7zyLzvWbclM",authDomain:"llevatelo-aliados.firebaseapp.com",projectId:"llevatelo-aliados",appId:"1:923491901984:web:9c7fbfd99043f66961d245"};
const RECAPTCHA_KEY='6LdawzIuAAAAAGfCZKudFdvDKSEngW-L7DWaUQIL';
const DOMINIO='@llevatelo.com.ve',SUPER='luis@llevatelo.com.ve',PFX='cyc_';
const MODS=[['cobranza','Cobranza','Cartera, registro de pagos y gestiones, reporte diario'],['credito','Crédito','Análisis de solicitudes, score y comportamiento de pago'],['admin','Administración','Validar pagos, emitir recibos y editar créditos'],['finanzas','Finanzas','Indicadores, flujo esperado e informes (solo lectura)'],['cumplimiento','Cumplimiento','Veredicto de cumplimiento (Agile Check y PEP) antes de enviar Acredita']];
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
const corp=e=>String(e||'').toLowerCase().trim().endsWith(DOMINIO);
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
async function salir(){if(devUnsub){devUnsub();devUnsub=null}S.devOk=false;unsubs.forEach(u=>{try{u()}catch{}});unsubs=[];started=false;S.loaded=false;await auth.signOut();location.reload()}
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
    const p=d.data();if(!p.activo)return gate('off');
    S.me=p;S.uid=em;S.super=em===SUPER||!!p.superadmin;
    S.mods=S.super?MODS.map(m=>m[0]):MODS.map(m=>m[0]).filter(m=>(p.modulos||[]).includes(m));
    if(!S.mods.length)return gate('wait');
    S.canEdit=S.mods.includes('admin');S.canWrite=S.mods.includes('cobranza')||S.mods.includes('admin');
    if(!S.devOk){vigilarEquipo(em);return}
    entrar();
  },err=>gate('error','No tienes permiso para leer tu perfil. Revisa las reglas de seguridad de Firebase.'));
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
  return `<section class="card" style="margin-top:14px"><h3 style="font-size:17px">Teléfonos de cobranza</h3><p class="meta" style="margin:2px 0 12px">Teléfono de cada responsable de cobro especial y el de Cobranza Llévatelo. En la cartera, cada cliente muestra el número de quien le cobra.</p>
   <form id="fgs" class="form" novalidate><div class="two">${Object.keys(g).map(n=>`<div class="f"><label for="gs_${esc(n.replace(/\W/g,''))}">${esc(n)}</label><input id="gs_${esc(n.replace(/\W/g,''))}" data-gs="${esc(n)}" type="tel" value="${esc(g[n]||'')}" placeholder="0414-1234567"></div>`).join('')}</div>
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
   <label class="modc"><input type="checkbox" id="pf_s" ${p.superadmin||esLuis?'checked':''} ${esLuis?'disabled':''}><span><b>Superadministrador</b><small>Ve todos los módulos, crea perfiles y asigna otros superadministradores.</small></span></label>
   <label class="modc"><input type="checkbox" id="pf_a" ${p.activo!==false?'checked':''} ${esLuis?'disabled':''}><span><b>Activo</b><small>Si lo desactivas, no puede entrar aunque tenga cuenta.</small></span></label></form>`;
  open(id?'Editar perfil':'Nuevo perfil',body,`${id&&!esLuis&&S.perfiles.some(x=>x.id===id)?'<button class="btn red" type="button" id="pf_del" style="margin-right:auto">Eliminar perfil</button>':''}<button class="btn o" type="button" data-close>Cancelar</button><button class="btn" type="submit" form="fpf" id="pf_ok">Guardar perfil</button>`);
  $('fpf').onsubmit=async e=>{e.preventDefault();const em=$('pf_e').value.trim().toLowerCase(),er=$('pf_er');
    if(!corp(em)||!/^[^@\s]+@/.test(em)){er.hidden=false;er.textContent='Debe ser un correo '+DOMINIO+'.';$('pf_e').setAttribute('aria-invalid','true');$('pf_e').focus();return}
    const mods=[...document.querySelectorAll('input[name=pf_m]:checked')].map(x=>x.value),sup=esLuis||$('pf_s').checked,act=esLuis||$('pf_a').checked;
    if(!mods.length&&!sup){er.hidden=false;er.textContent='Asigna al menos un módulo.';return}
    $('pf_ok').disabled=true;
    try{await fs.collection(PFX+'perfiles').doc(em).set({email:em,nombre:$('pf_n').value.trim()||em,modulos:esLuis?MODS.map(m=>m[0]):mods,superadmin:sup,activo:act,actualizadoPor:S.uid,actualizado:nowIso()});
      fs.collection(PFX+'solicitudes').doc(em).delete().catch(()=>{});close();toast('Perfil de '+em+' guardado.')}
    catch(x){$('pf_ok').disabled=false;toast('No se pudo guardar el perfil.')}};
  if($('pf_del'))$('pf_del').onclick=async()=>{const b=$('pf_del');if(!b.dataset.sure){b.dataset.sure=1;b.textContent='¿Seguro? Toca otra vez';return}try{await fs.collection(PFX+'perfiles').doc(id).delete();close();toast('Perfil eliminado.')}catch(x){toast('No se pudo eliminar.')}};
}
async function importar(file,silent){
  try{const arr=JSON.parse(await file.text());if(!Array.isArray(arr)||!arr.length)throw 0;
    let n=0;for(let i=0;i<arr.length;i+=8){const b=fs.batch();arr.slice(i,i+8).forEach(o=>{const id=String(o.id||'').trim();if(!/^[A-Za-z0-9_-]{1,40}$/.test(id)||!o.data)return;b.set(fs.collection(PFX+'creditos').doc(id),o.data,{merge:true});n++});await b.commit()}
    if(!silent)toast(n+' créditos importados.')}catch(x){if(!silent)toast('El archivo no tiene el formato esperado.')}
}
document.addEventListener('submit',async e=>{if(e.target.id!=='fgs')return;e.preventDefault();const l={};document.querySelectorAll('[data-gs]').forEach(i=>l[i.dataset.gs]=i.value.trim());try{await fs.collection(PFX+'config').doc('gestores').set({lista:l,por:S.uid,en:nowIso()});toast('Teléfonos de cobranza guardados.')}catch(x){toast('No se pudo guardar.')}});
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
