// node --test servidor/interfaz.test.mjs
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const fuente=archivo=>readFileSync(new URL('../'+archivo,import.meta.url),'utf8');
function centro(fetch){
  const auth={currentUser:{uid:'demo',getIdToken:async()=>'demo'}};
  const window={};
  runInNewContext(fuente('centro-gestion/didit.js'),{
    window,document:{addEventListener(){}},firebase:{auth:()=>auth},localStorage:{getItem:()=>'demo'},
    fetch,setTimeout,clearTimeout,AbortController
  });
  return {auth,api:window.CentroDidit};
}
test('La política del Centro permite el destino exacto de la bandeja',async()=>{
  const permitidos=fuente('centro-gestion/index.html').match(/connect-src ([^;]+)/)[1].split(/\s+/);
  const {api}=centro(async(url,op)=>{
    assert.ok(permitidos.includes(url));
    assert.equal(op.method,'POST');
    assert.equal(JSON.parse(op.body).accion,'ventas');
    return {ok:true,json:async()=>({lista:[{id:'LV-1'},{id:'WEB-2'}]})};
  });
  assert.deepEqual([...await api.ids()],['LV-1','WEB-2']);
});
test('Se descarta una lista que termina de cargar después de cambiar de sesión',async()=>{
  const {auth,api}=centro(async()=>({ok:true,json:async()=>{
    auth.currentUser=null;
    return {lista:[{id:'WEB-2'}]};
  }}));
  await assert.rejects(api.ids(),/sesión ha cambiado/);
});
test('Cambiar entre Calculadora y Propuestas conserva las dos vistas originales',()=>{
  const home=new Set(), main=new Set();
  const nodes={};
  for(const id of ['v-sim','v-mis'])home.add(nodes[id]={id,hidden:true});
  const contenedor=(destino,otro)=>({
    contains:v=>destino.has(v),querySelector:()=>null,focus(){},
    appendChild(v){otro.delete(v);destino.add(v)},
    set innerHTML(_){destino.clear()}
  });
  const wrap=contenedor(home,main);
  nodes.ptmain=contenedor(main,home);
  nodes.pt={remove(){}};
  const document={
    addEventListener(){},body:{classList:{add(){},remove(){}}},
    querySelector:s=>s==='main.wrap'?wrap:null,
    getElementById:id=>id==='ptmain'||id==='pt'||home.has(nodes[id])||main.has(nodes[id])?nodes[id]:null
  };
  const window={VT:{esc:String,conectar(){},cargarConfig(){}},scrollTo(){},addEventListener(){},removeEventListener(){}};
  const location={hash:'#calculadora',search:''};
  const db={collection(){return this},doc(){return this},where(){return this},onSnapshot(){return ()=>{}}};
  runInNewContext(fuente('ventas/portal.js'),{window,document,location,URLSearchParams,history:{pushState(){}}});
  window.PT.montar({user:{uid:'demo'},rol:'asesor',firebase:{firestore:()=>db},
    go:id=>{document.getElementById(id).hidden=false}});
  for (const sec of ['calculadora','propuestas','calculadora','calculadora','propuestas']) {
    window.PT.ir(sec);
    const activa=nodes[sec==='calculadora'?'v-sim':'v-mis'];
    assert.deepEqual([...main],[activa]);
    assert.equal(activa.hidden,false);
    for(const id of ['v-sim','v-mis'])assert.equal(document.getElementById(id),nodes[id]);
  }
  window.PT.desmontar();
  assert.equal(home.size,2);
});

import {extraer} from './didit/informes.mjs';

async function mostrarInforme(decision,aml) {
  const datos={...extraer(decision),aml};
  let click;
  const panel={},error={},pdf={};
  const box={dataset:{kid:'WEB-1'},querySelector:s=>({'.kpanel':panel,'.kerr':error,'[data-kdo="pdf"]':pdf})[s]};
  const boton={dataset:{kdo:'detalle'},closest:()=>box,getAttribute(){},setAttribute(){}};
  runInNewContext(fuente('centro-gestion/didit.js'),{
    document:{addEventListener:(tipo,fn)=>{if(tipo==='click')click=fn}},window:{},
    firebase:{auth:()=>({currentUser:{uid:'demo',getIdToken:async()=>''}})},localStorage:{getItem:()=>''},
    fetch:async()=>({ok:true,json:async()=>datos})
  });
  await click({target:{closest:()=>boton}});
  assert.equal(error.textContent,'');
  return panel.innerHTML;
}

test('Los seis avisos se leen en español y el contador no añade una séptima alerta',async()=>{
  const alerta=(risk,log_type='warning')=>({risk,log_type,short_description:'Original',long_description:'Details'});
  const html=await mostrarInforme({status:'Declined',decision_trace:{warning_counts:{warning:3,error:2,information:1,total:6}},
    id_verifications:[{status:'Declined',warnings:[alerta('DOCUMENT_SIDES_MISMATCH'),alerta('PORTRAIT_IMAGE_NOT_DETECTED','error'),
      alerta('COULD_NOT_DETECT_DOCUMENT_TYPE'),alerta('IMAGE_TOO_BLURRY','information')]}],
    face_matches:[{score:0,warnings:[alerta('NO_REFERENCE_IMAGE','error')]}],
    aml_screenings:[{warnings:[alerta('COULD_NOT_PERFORM_AML_SCREENING')]}]});
  const visible=html.replace(/<details>.*?<\/details>/gs,'');
  for(const texto of ['Advertencias (6)','Las caras del documento','foto del titular','identificar el tipo de documento',
    'demasiado borrosa','Falta una imagen','consulta en listas','Documento · #1 · Información','Coincidencia facial · #1 · Error','0 %'])
    assert.ok(visible.includes(texto),texto);
  assert.doesNotMatch(visible,/Original|Details|warning|information|DOCUMENT_SIDES|decision trace/);
  assert.match(html,/DOCUMENT_SIDES_MISMATCH/);
});

test('Un código futuro conserva el texto original sin ejecutar HTML ni inventar el motivo',async()=>{
  const html=await mostrarInforme({status:'Approved',warnings:[{risk:'NUEVO_X',long_description:'<img src=x>'},
    {short_description:'Document image is too blurry'}]});
  assert.match(html,/pendiente de traducción/);
  assert.match(html,/&lt;img src=x&gt;/);
  assert.doesNotMatch(html,/<img/);
  assert.match(html,/demasiado borrosa/);
});
test('Cumplimiento abre en Tareas y conserva la bandeja AML para cotejar, guardar y filtrar',async()=>{
  assert.match(fuente('centro-gestion/app.js'),/INICIO=.*cumplimiento:'tareas-credito'/);
  assert.match(fuente('centro-gestion/index.html'),/id="tab-aml"[^>]*data-t="aml"/);
  const nodes={},el={dataset:{},querySelector:k=>nodes[k]??={value:''}};
  const root={replaceChildren(n){this.firstElementChild=n}},window={};
  const registro={nombre:'Persona <b>',fechas:[],paises:[],fuentes:[],cargos:[],estado:'False Positive'};
  const peticiones=[];
  const respuestas={
    coincidencias:{lista:[{id:'WEB-2',nombre:'Demo',aml:{total:2,abiertas:1}},{id:'WEB-3',nombre:'Otro',aml:{total:1,abiertas:0}}]},
    cotejarAml:{estado:'Approved',version:'v1',persona:{nombre:'Demo'},registros:[registro,{...registro,estado:'Unreviewed'}]},
    revisarAml:{revision:{por:'demo',estado:'escalar',nota:'Revisar fecha'}}
  };
  runInNewContext(fuente('centro-gestion/didit.js'),{window,document:{createElement:()=>el,addEventListener(){}},
    localStorage:{getItem:()=>'equipo'},firebase:{auth:()=>({currentUser:{uid:'demo',getIdToken:async()=>''}})},
    setTimeout,clearTimeout,AbortController,fetch:async(url,o)=>{
      const p=JSON.parse(o.body);peticiones.push(p);return {ok:true,json:async()=>respuestas[p.accion]};
    }});
  window.CentroDidit.montarAml(root);
  await new Promise(r=>setImmediate(r));
  const lista=nodes['[data-lista]'];
  assert.match(lista.innerHTML,/1 de 2 sin descartar/);
  assert.match(lista.innerHTML,/falsos positivos/);
  nodes.select.value='abiertas';nodes.select.onchange();
  assert.doesNotMatch(lista.innerHTML,/WEB-3/);
  const form={elements:{estado:{value:'escalar'},nota:{value:'Revisar fecha'}},querySelector:()=>({})};
  const box={querySelector:()=>form},row={isConnected:true,dataset:{exp:'WEB-2'},querySelector:()=>box};
  const btn={dataset:{},hasAttribute:()=>true,closest:()=>row,getAttribute:()=>null,setAttribute(){}};
  await el.onclick({target:{closest:()=>btn}});
  assert.match(box.innerHTML,/Persona &lt;b&gt;/);
  assert.ok(box.innerHTML.indexOf('Sin revisar')<box.innerHTML.indexOf('Falso positivo'));
  await form.onsubmit({preventDefault(){}});
  assert.deepEqual(peticiones[2],{accion:'revisarAml',id:'WEB-2',equipo:'equipo',paso:{version:'v1',estado:'escalar',nota:'Revisar fecha'}});
  assert.doesNotMatch(lista.innerHTML,/WEB-2/);
  await el.onclick({target:{closest:()=>({dataset:{filtro:'escalar'}})}});
  assert.match(lista.innerHTML,/Revisar fecha/);
});

test('La lista y el detalle muestran el mismo resumen AML para ambos orígenes',async()=>{
  const base={estado:'Approved',total:0,riesgo:0,en:'2027-01-01T20:00:00Z'};
  const pantalla=async complementario=>mostrarInforme({status:'Approved'},{...base,complementario});
  const html=await pantalla(true);
  assert.equal(html,await pantalla(false));
  assert.match(html,/AML · Aprobada · Sin coincidencias · Riesgo 0\/100/);
  assert.doesNotMatch(html,/complementario|del registro|después del registro/i);
  const el={dataset:{}},nodos={};
  el.querySelector=k=>nodos[k]??={value:''};
  const lista=[true,false].map((complementario,i)=>({id:'WEB-'+i,aml:{...base,complementario},motivos:[],segmento:'aprobado'}));
  const window={};
  runInNewContext(fuente('centro-gestion/didit.js'),{window,document:{createElement:()=>el,addEventListener(){}},
    firebase:{auth:()=>({currentUser:{uid:'demo',getIdToken:async()=>''}})},localStorage:{getItem:()=>''},
    setTimeout,clearTimeout,AbortController,fetch:async()=>({ok:true,json:async()=>({lista})})});
  window.CentroDidit.montar({replaceChildren(){}},'credito',()=>{});
  await new Promise(r=>setImmediate(r));
  const tarjetas=nodos['[data-kl]'].innerHTML;
  assert.equal(tarjetas.match(/AML · Aprobada · Sin coincidencias · Riesgo 0\/100/g)?.length,2);
  assert.doesNotMatch(tarjetas,/complementario|del registro/i);
  const revision=await mostrarInforme({status:'Approved'},{estado:'In Review',total:2,riesgo:null,sinNacimiento:true});
  assert.match(revision,/AML · En revisión · 2 posibles coincidencias · Sin fecha de nacimiento/);
  assert.doesNotMatch(revision,/Riesgo 0/);
  assert.doesNotMatch(await mostrarInforme({status:'Approved'},null),/Sin coincidencias/);
});

test('Un error de un expediente anterior no oculta otro expediente válido',async()=>{
  let rechazar;
  const VT={evaluar:c=>({id:c.id}),cargar:async id=>{
    if(id==='borrado') throw new Error('No existe');
    if(id==='lento') return new Promise((_,reject)=>{rechazar=reject;});
    return {id,exp:{}};
  }};
  const window={VT};
  runInNewContext(fuente('ventas/vt-ui.js').replace('U.estado = () => S;',
    'U.estado = () => S; U.qa=()=>{S={modo:"aliado",actor:{}};};'),{window,document:{addEventListener(){}}});
  const ui=window.VTUI;
  ui.qa();
  await ui.abrir('borrado');
  assert.equal(ui.estado().errExp,'No existe');
  await ui.abrir('valido');
  assert.equal(ui.estado().errExp,null);
  assert.equal(ui.estado().c.id,'valido');
  const tarde=ui.abrir('lento');
  await ui.abrir('otro');
  rechazar(new Error('Tardío'));
  await tarde;
  assert.equal(ui.estado().errExp,null);
  assert.equal(ui.estado().c.id,'otro');
});

test('Crédito solo presenta Solicitudes/Tareas y Equipo está fuera de las pestañas',()=>{
  const js=fuente('centro-gestion/app.js'),html=fuente('centro-gestion/index.html');
  assert.match(js,/credito:\['solicitudes','tareas-credito'\]/);
  assert.match(js,/S\.super\?\x60<button[^>]*id="equipo-admin"/);
  assert.doesNotMatch(html,/id="tab-equipo"/);
  assert.match(html,/id="tab-tareas-credito"/);
  assert.match(js,/CentroDidit\.montarCredito\(/);
});
test('Tablero y detalle de Crédito distinguen dictamen de identidad sin controles de revisión manual',()=>{
  const window={};
  runInNewContext(fuente('centro-gestion/didit.js').replace('window.CentroDidit={montarAml','window.qa={tarjetaCredito,tablaCredito,detalleCredito}; window.CentroDidit={montarAml'),
    {window,document:{addEventListener(){}},Intl,Date});
  const x={id:'WEB-1',nombre:'Prueba',segmento:'aprobado',motivos:['Identidad verificada'],dictamen:null,sesion:true};
  for(const html of [window.qa.tarjetaCredito(x),window.qa.tablaCredito([x]),window.qa.detalleCredito(x)]){
    assert.match(html,/Sin dictamen de crédito/);
    assert.match(html,/Identidad verificada/);
    assert.doesNotMatch(html,/data-comparar|data-kdo="revisarAml"|Aprobar crédito/);
  }
  const doc=window.qa.detalleCredito(x);
  assert.match(doc,/Descargar PDF de Didit/);
  assert.match(doc,/Puntuaciones y advertencias/);
  assert.match(doc,/datos de financiamiento todavía no están integrados/);
});

test('Aliados agrupa el expediente y presenta cada decisión documental una sola vez; conserva acciones y versiones',()=>{
  const location={origin:'https://example.test'};
  const sandbox={location,document:{addEventListener(){}},window:{}};
  runInNewContext(fuente('ventas/vt-core.js'),sandbox);
  const VT=sandbox.window.VT=sandbox.VT;VT.config=VT.CONFIG_DEF;
  runInNewContext(fuente('ventas/vt-ui.js').replace('U.estado = () => S;',
    'U.estado = () => S; U.qa=(modo,c)=>{S={modo,c,actor:{}};const Rr=VT.evaluar(c);return {sol:expSolicitud(c,Rr),docs:expDocs(c),proc:expProceso(c,Rr),tareas:expTareas(c,Rr)};};'),sandbox);
  const id='LV-2027-999999',c={id,exp:{tipo:'natural',comprador:{nombres:'Cliente',apellidos:'Ficticio',cedula:'00000000',nacimiento:'1990-01-01',email:'cliente@example.test',telefono:'000000000',ciudad:'Prueba',ingreso:2000,egreso:500,tipoIngreso:'empleado',rif:'PRUEBA',mismaDir:true,estadoCivil:'soltero',civilCoincide:true,dependientes:false,ref:{nombre:'Prueba',telefono:'0000000',relacion:'Ficticia',tiempo:'1 año'}},
    financiamiento:{cuota:200,precio:10000,plazo:48},didit:{proveedor:'Didit',estado:'VERIFICADA',revision:'r1'},acceso:{estado:'EXISTENTE'}},d:{kyc:{estado:'COMPLETADO',revision:'r1'},envio:{estado:'ENVIADA',revision:'r1',auto:true}},docs:{},firmas:{},config:VT.CONFIG_DEF,pagos:[],tablas:[],cotiz:{}};
  for(const d of VT.reqs(c,d=>d.credito))c.docs[d.tipo]={estado:'CARGADO',versiones:[{v:1,archivos:[{nombre:d.tipo+'-prueba.pdf',path:'ventas/'+c.id+'/'+d.tipo+'/v1-prueba.pdf',bytes:100}]}]};
  c.docs.EDO_CTA.versiones[0].archivos.push({nombre:'Otro.pdf',path:'ventas/'+c.id+'/EDO_CTA/v1-otro.pdf',bytes:100});
  const docs={},cantidades={};
  for(const d of VT.revisionDocumental(c).docs){docs[d.tipo]=d.archivos.map(a=>({clave:a.clave,estado:'aprobado'}));cantidades[d.tipo]=d.archivos.length;}
  c.d.revisionDocumental={docs,cantidades};
  const aprobar=VT.revisionDocumental(c);
  assert.equal(aprobar.estado,'aprobada');
  let vista=sandbox.window.VTUI.qa('aliado',c);
  assert.match(vista.sol,/vtux-overview/);
  assert.match(vista.sol,/Información del cliente/);
  assert.match(vista.sol,/Pendiente de evaluación crediticia/);
  assert.match(vista.proc,/Evaluación crediticia/);
  assert.match(vista.tareas,/Resultado de la evaluación crediticia/);
  for(const html of Object.values(vista))assert.doesNotMatch(html,/acredita/i);
  assert.match(fuente('centro-gestion/didit.js'),/Pendiente de Acredita/);
  assert.match(vista.sol,/Archivos aprobados por Crédito/);
  for(const s of VT.secciones(c))assert.equal(vista.sol.split('data-sec="'+s.id+'"').length,2);
  for(const html of [vista.sol,vista.docs]){
    assert.match(html,/data-vtdl="EDO_CTA" data-vti="1"/);
    assert.equal(html.match(/Aprobado por Crédito/g)?.length,aprobar.total);
    assert.doesNotMatch(html,/data-vtreplace/);
    assert.doesNotMatch(html,/>Validado</);
  }
  docs.EDO_CTA[1].estado='rechazado';docs.EDO_CTA[1].nota='Adjunta el mes completo';
  vista=sandbox.window.VTUI.qa('aliado',c);
  for(const html of [vista.sol,vista.docs]){
    assert.match(html,/Motivo del rechazo/);
    assert.match(html,/Adjunta el mes completo/);
    assert.match(html,/data-vtreplace="EDO_CTA" data-vti="1"/);
    assert.doesNotMatch(html,/data-vtreplace="EDO_CTA" data-vti="0"/);
  }
  const cliente=sandbox.window.VTUI.qa('cliente',c);
  assert.doesNotMatch(cliente.sol,/vtux-overview|vtux-file/);
  for(const html of Object.values(cliente))assert.doesNotMatch(html,/acredita/i);
});
