import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import '../ventas/vt-core.js';
import {personaEvaluacion,elegibilidadEvaluacion,vistaEvaluacion,prepararHistorial,clasificarHistorial,siguienteEvaluacion,
  interpretarPsicometrico,consultarPsicometrico} from './didit/evaluacion.mjs';
import {simularEvaluacion} from './didit/evaluacion-simulacion.mjs';
import {gestion} from './didit/informes.mjs';
const VT=globalThis.VT,id='LV-2027-999991',ruta={segmento:'aprobado'},priv={sid:'test-uuid',avisos:false,vendor:'aliados:'+id+':test'};
const persona={tipo:'V',id:'00000001',email:'demo@example.test',apellido:'Ficticio'};
function caso(){
  const exp={id,tipo:'natural',comprador:{nombres:'Persona',apellidos:'Ficticio',tipoDoc:'V',cedula:'00000001',email:persona.email,
    nacimiento:'1990-01-01',telefono:'0000000',ciudad:'Prueba',ingreso:2000,egreso:500,tipoIngreso:'empleado',rif:'PRUEBA',mismaDir:true,
    estadoCivil:'soltero',civilCoincide:true,dependientes:false,ref:{nombre:'Prueba',telefono:'0000000',relacion:'Ficticia',tiempo:'1 año'}},
    financiamiento:{cuota:200,precio:10000,plazo:48},didit:{estado:'VERIFICADA',revision:'r1',proveedor:'Didit'}};
  const c={id,exp,config:{...VT.CONFIG_DEF,sandbox:true},d:{kyc:{estado:'COMPLETADO',revision:'r1'},envio:{estado:'ENVIADA',revision:'r1',auto:true}},docs:{},firmas:{}};
  for(const d of VT.reqs(c,x=>x.credito))c.docs[d.tipo]={estado:'CARGADO',versiones:[{v:1,archivos:[{nombre:d.tipo+'.pdf',path:'ventas/'+id+'/'+d.tipo+'/prueba.pdf',bytes:100}]}]};
  const revision=VT.revisionDocumental(c);
  c.d.revisionDocumental={docs:Object.fromEntries(revision.docs.map(d=>[d.tipo,d.archivos.map(a=>({clave:a.clave,estado:'aprobado'}))])),
    cantidades:Object.fromEntries(revision.docs.map(d=>[d.tipo,d.archivos.length]))};
  return c;
}
test('La evaluación solo se habilita con solicitud completa, enviada, identidad verificada y todos los archivos aprobados',()=>{
  const c=caso(),r=elegibilidadEvaluacion(c,ruta,priv);assert.equal(r.estado,'pendiente_conexion');assert.deepEqual(r.persona,persona);
  assert.deepEqual(vistaEvaluacion(c,ruta,priv,{simulacion:true}),{estado:'pendiente_conexion',simulacion:true});
  assert.equal(elegibilidadEvaluacion(c,{segmento:'adicional'},priv),null);
  assert.equal(elegibilidadEvaluacion(c,ruta,{...priv,vendor:'otro'}),null);
  for(const mutar of [
    x=>delete x.d.envio,
    x=>x.d.envio.revision='anterior',
    x=>x.d.credito={estado:'APROBADO'},
    x=>delete x.docs.CED_COMP,
    x=>x.d.revisionDocumental.docs.CED_COMP[0].estado='rechazado',
    x=>x.docs.CED_COMP.versiones[0].archivos[0].bytes++,
    x=>x.exp.didit.estado='RECHAZADA'
  ]){const z=caso();mutar(z);assert.equal(elegibilidadEvaluacion(z,ruta,priv),null);}
  const z=caso();z.docs.CED_COMP.versiones[0].v=2;
  assert.notEqual(elegibilidadEvaluacion(z,ruta,priv).huella,r.huella);
  assert.doesNotMatch(JSON.stringify(vistaEvaluacion(c,ruta,priv)),/demo@example|00000001|huella/);
});
test('No inventa tipo de documento incompatible ni arroja un puntaje sobre identidad distinta',()=>{
  assert.deepEqual(personaEvaluacion({tipoDoc:'E',cedula:'E-12345678',email:persona.email,apellidos:'Prueba'}),{tipo:'E',id:'12345678',email:persona.email,apellido:'Prueba'});
  assert.equal(personaEvaluacion({tipoDoc:'X',cedula:'12345678',email:persona.email,apellidos:'Prueba'}),null);
  assert.equal(personaEvaluacion({tipoDoc:'V',cedula:'E-12345678',email:persona.email,apellidos:'Prueba'}),null);
  assert.equal(interpretarPsicometrico({Success:[{Cedula:'V12345678',score:749,version:'9.3.1'}]},persona).estado,'revision_datos');
});
test('Solo los códigos documentados de ausencia de historial permiten cambiar de ruta',()=>{
  assert.equal(siguienteEvaluacion(clasificarHistorial('13')),'resultado_historial');
  assert.equal(siguienteEvaluacion(clasificarHistorial('14')),'enlace_pendiente');
  assert.equal(siguienteEvaluacion(clasificarHistorial('24')),'consulta_psicometrica');
  for(const k of ['01','02','03','07','08','09','10','11','12','15','17','18','19','20','23','29','99',null]){
    const r=siguienteEvaluacion(clasificarHistorial(k));
    assert.notEqual(r,'enlace_pendiente');assert.notEqual(r,'resultado_historial');assert.notEqual(r,'consulta_psicometrica');
  }
  assert.equal(prepararHistorial(persona,{idsus:'prueba',clasus:'prueba'}),null);
  assert.deepEqual(prepararHistorial(persona,{habilitada:true,idsus:'prueba',clasus:'prueba'}),
    {idsus:'prueba',clasus:'prueba',tipoid:'1',id:persona.id,papellido:persona.apellido});
});
test('Score psicométrico: textos numéricos, cero, métricas permitidas, controles y errores',()=>{
  const d={Cedula:'V00000001',score:'749',version:'9.3.1',bill_management:'-0.3',fraud_risk:0,isTooFast:'1',secret:'no mostrar'};
  const r=interpretarPsicometrico({Success:[d]},persona);
  assert.deepEqual(r,{estado:'resultado_disponible',origen:'psicometrico',score:749,version:'9.3.1',metricas:{bill_management:-0.3,fraud_risk:0},respuestasRapidas:true});
  for(const score of [null,'',false,-1,'NaN','749x',Infinity,7.49])assert.equal(interpretarPsicometrico({Success:[{...d,score}]},persona).estado,'respuesta_no_confirmada');
  assert.equal(interpretarPsicometrico({Success:[{...d,score:0}]},persona).score,0);
  assert.equal(interpretarPsicometrico({message:'Not enough data'},persona).estado,'test_pendiente');
  assert.equal(interpretarPsicometrico({message:'Cliente no identificado'},persona).estado,'error_configuracion');
  assert.equal(interpretarPsicometrico({Success:[d,d]},persona).estado,'respuesta_no_confirmada');
});
test('El adaptador HTTP está cerrado sin configuración habilitada y nunca sigue redirecciones',async()=>{
  let n=0;
  const fetchImpl=async(url,o)=>{n++;assert.equal(url,'https://www.acredita.com.ve:8860/psicometrico/psico_p_scoreX.php');
    assert.equal(o.method,'POST');assert.equal(o.redirect,'error');assert.deepEqual(JSON.parse(o.body),{DocID:persona.id,TypeID:'V',Email:persona.email,ClieID:'prueba',IP:'192.0.2.10'});
    return {ok:true,headers:{get:()=> 'application/json'},json:async()=>({Success:[{Cedula:'V00000001',score:749,version:'9.3.1'}]})};
  };
  const cfg={habilitada:true,urlPsicometrico:'https://www.acredita.com.ve:8860/psicometrico/psico_p_scoreX.php',clieId:'prueba',ip:'192.0.2.10'};
  assert.equal((await consultarPsicometrico(persona,{}, {fetchImpl})).estado,'pendiente_conexion');
  for(const cambio of [{urlPsicometrico:'https://example.test'},{ip:'x'},{clieId:''}])
    assert.equal((await consultarPsicometrico(persona,{...cfg,...cambio},{fetchImpl})).estado,'error_configuracion');
  assert.equal(n,0);
  assert.equal((await consultarPsicometrico(persona,cfg,{fetchImpl})).score,749);assert.equal(n,1);
  assert.equal((await consultarPsicometrico(persona,cfg,{fetchImpl:async()=>{throw Error('red')}})).estado,'error_temporal');
});
test('Dos rutas de demostración independientes: informe de 70 puntos y evaluación de 749',()=>{
  const demo=simularEvaluacion();
  assert.equal(demo.modo,'simulacion');
  assert.equal(demo.conHistorial.at(-1).informe.score,70);
  assert.equal(demo.conHistorial.at(-1).informe.moraCerradaDias,60);
  assert.deepEqual(demo.sinHistorial.map(p=>p.estado),['consulta_historial','enlace_pendiente','test_enviado','test_pendiente','resultado_disponible']);
  assert.equal(demo.sinHistorial.at(-1).psicometrico.score,749);
  assert.doesNotMatch(JSON.stringify(demo),/Cedula|00000001|@|https:|"dictamen":/i);
});
test('API de detalle: solo superadministrador con sandbox activo recibe la simulación; no hay escritura ni consulta externa',async()=>{
  const c=caso(),email='demo@llevatelo.com.ve',equipo='demo';
  const data={['vta_exp/'+id]:c.exp,'vta_config/general':c.config,['didit_privado/'+id]:priv,
    ['cyc_perfiles/'+email]:{email,activo:true,modulos:['credito'],superadmin:true},
    ['cyc_dispositivos/'+email+'__'+equipo]:{email,estado:'aprobado'}};
  for(const [k,v] of Object.entries(c.docs))data['vta_exp/'+id+'/docs/'+k]=v;
  for(const [k,v] of Object.entries(c.d))data['vta_exp/'+id+'/d/'+k]=v;
  const snap=k=>({id:k.split('/').at(-1),data:()=>data[k],exists:k in data});
  const ref=k=>({collection:n=>col(k+'/'+n),get:async()=>snap(k)});
  const col=k=>({doc:n=>ref(k+'/'+n),get:async()=>({docs:Object.keys(data).filter(x=>x.startsWith(k+'/')&&x.split('/').length===k.split('/').length+1).map(snap)})});
  const db={collection:col}; const u={email,uid:'demo',email_verified:true};
  const get=()=>gestion(db,'',u,{accion:'creditoExpediente',id,equipo},async()=>{throw Error('no debe consultar al proveedor')});
  let r=await get();assert.equal(r.evaluacion.simulacion,true);assert.equal(r.simulacionEvaluacion.sinHistorial.at(-1).psicometrico.score,749);assert.equal(r.dictamen,null);
  data['cyc_perfiles/'+email].superadmin=false;r=await get();assert.equal(r.evaluacion.simulacion,false);assert.equal(r.simulacionEvaluacion,undefined);
  data['cyc_perfiles/'+email].superadmin=true;data['vta_config/general'].sandbox=false;r=await get();assert.equal(r.simulacionEvaluacion,undefined);
  data['cyc_perfiles/'+email].superadmin=false;data['cyc_perfiles/'+email].modulos=['comercial'];await assert.rejects(get(),/perfil/);
});
test('Interfaz separa el resultado simulado del expediente y muestra ambos ejemplos',()=>{
  const window={};
  const src=readFileSync(new URL('../centro-gestion/didit.js',import.meta.url),'utf8').replace('window.CentroDidit={montarAml','window.qa={panelEvaluacion,panelPasoEvaluacion};window.CentroDidit={montarAml');
  runInNewContext(src,{window,document:{addEventListener(){}},Intl,Date});
  const sim=simularEvaluacion();
  const html=window.qa.panelEvaluacion({evaluacion:{estado:'pendiente_conexion',simulacion:true},simulacionEvaluacion:sim});
  assert.match(html,/No modifican este expediente/);assert.match(html,/Sin historial/);assert.match(html,/Con historial/);
  assert.doesNotMatch(window.qa.panelEvaluacion({evaluacion:{estado:'pendiente_conexion',simulacion:false},simulacionEvaluacion:sim}),/data-eval-route/);
  assert.match(window.qa.panelPasoEvaluacion(sim.conHistorial,1),/70/);
  assert.match(window.qa.panelPasoEvaluacion(sim.sinHistorial,4),/749/);
  const correo=window.qa.panelPasoEvaluacion(sim.sinHistorial,2);
  assert.match(correo,/Completa tu evaluación crediticia/);assert.match(correo,/sin enlace real/);
  assert.doesNotMatch(JSON.stringify(sim.sinHistorial[2].correo),/acredita/i);
  assert.match(window.qa.panelPasoEvaluacion(sim.sinHistorial,4),/Resultado simulado/);
});
