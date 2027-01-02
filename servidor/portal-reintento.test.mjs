import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const fuente=readFileSync(new URL('../ventas/portal.js',import.meta.url),'utf8').replace('function pintar() {','PT.pruebaMontaje=(el,o)=>{S={sec:"solicitudes"};montarSolicitudes(el,o);return ()=>limpiarSolicitudes()};\nfunction pintar() {');
function caso(){
  let callback,timer,click,html='',montajes=[],cierres=0;
  const root={isConnected:true,get innerHTML(){return html},set innerHTML(x){html=x},querySelector(s){if(s==='.vtempty > b'&&html.includes('Ventas no está disponible'))return {textContent:'Ventas no está disponible'};if(s==='[data-pt-reintentar]'&&html.includes('data-pt-reintentar'))return {addEventListener(_,f){click=f}};return null;}};
  const v={montar(el,op){montajes.push(op);el.innerHTML='cargando'},desmontar(){cierres++}};
  const window={VT:{esc:String}};
  runInNewContext(fuente,{window,VTUI:v,document:{addEventListener(){}},MutationObserver:class{constructor(f){callback=f}observe(){}disconnect(){}},setTimeout(f){timer=f;return 1},clearTimeout(){timer=null}});
  const opciones={modo:'aliado',actor:{uid:'demo',yo:'asesor',asesor:true}};
  const cerrar=window.PT.pruebaMontaje(root,opciones);
  return {root,montajes,opciones,cerrar,get cierres(){return cierres},error(){root.innerHTML='<div class="vtempty"><b>Ventas no está disponible</b></div>';callback()},avanzar(){const f=timer;timer=null;f?.()},pulsar(){click?.()}};
}
test('Error inicial: un reintento con el mismo actor, sin permisos ni consultas adicionales por fuera',()=>{const x=caso();x.error();assert.match(x.root.innerHTML,/Reconectando/);x.avanzar();assert.equal(x.montajes.length,2);assert.ok(x.montajes.every(o=>o===x.opciones));x.root.innerHTML='lista cargada';assert.equal(x.cierres,1);x.cerrar()});
test('Si falla otra vez, muestra recuperación manual y no reintenta indefinidamente',()=>{const x=caso();x.error();x.avanzar();x.error();assert.match(x.root.innerHTML,/Reintentar/);x.avanzar();assert.equal(x.montajes.length,2);x.pulsar();assert.equal(x.montajes.length,3);x.cerrar()});
test('Salir de Solicitudes cancela el reintento pendiente',()=>{const x=caso();x.error();x.cerrar();x.avanzar();assert.equal(x.montajes.length,1)});
