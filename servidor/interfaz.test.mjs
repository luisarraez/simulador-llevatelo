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
