// La recepción en Crédito no es ni un dictamen ni una aprobación financiera.
// Solo el servidor puede registrar el paso automático; la fuente es la decisión
// de Didit vinculada al expediente, no el resumen editable del navegador.
import {contextoAliado} from './solicitud.mjs';

const lv=/^LV-\d{4}-\d{6}$/;
const mail=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function ingresarCredito(db,id) {
  if(!lv.test(id))return false;
  const VT=globalThis.VT, ref=db.collection('vta_exp').doc(id);
  return db.runTransaction(async t=>{
    const ctx=await contextoAliado(db,id,{get:async r=>(await t.get(r)).data(),getRows:r=>t.get(r)});
    if(!ctx||ctx.ruta?.segmento!=='aprobado')return false;
    const {c,priv}=ctx,b=c.exp.didit, d=c.d;
    if(b?.estado!=='VERIFICADA'||priv?.avisos!==false||!priv.sid||!priv.vendor?.startsWith('aliados:'+id+':'))return false;
    if(VT.dec(c,'credito'))return false;
    const yaEnviada=VT.enviado(c);
    if(yaEnviada&&d.envio?.auto!==true)return false;
    const [evidencia,vinculo]=await Promise.all([
      t.get(db.collection('vta_didit').doc(id)),t.get(db.collection('didit_indice').doc(priv.sid))
    ]);
    const v=evidencia.data();
    if(vinculo.data()?.exp!==id||v?.revision!==b.revision||v.resultado!=='Approved'||
      v.estado!=='VERIFICADA'||v.controles!==true||v.documento!==true||v.coincidencias!==0||
      !v.incidencias||Object.values(v.incidencias).some(x=>!Array.isArray(x)||x.length))return false;
    // Se conserva toda otra decisión existente; nunca se sustituye un dictamen.
    const en=new Date().toISOString(), por='sistema/didit';
    const kyc={estado:'COMPLETADO',revision:b.revision,auto:true,por,en,
      ref:'Didit',nota:'Controles completos, identidad verificada sin advertencias ni coincidencias AML.'};
    const envio={estado:'ENVIADA',revision:b.revision,auto:true,por,en,
      nota:'Ingreso automático por solicitud completa e identidad verificada.'};
    const cf=Object.assign({},VT.CONFIG_DEF,c.config);
    // La cola conserva las rutas y el modo de prueba ya configurados.
    const avisos=[
      {rol:'CREDITO',clave:'B08_1',plantilla:'CREDITO_NUEVA_SOLICITUD',url:'https://aliadosllevatelo.com/centro-gestion/?exp='+id},
      {rol:'CLIENTE',clave:'CLIENTE_CREDITO_1',plantilla:'CLIENTE_SOLICITUD_EN_CREDITO',url:'https://aliadosllevatelo.com/cliente/?exp='+id}
    ];
    for(const a of avisos){
      a.ref=db.collection('vta_outbox').doc(id+'_'+a.clave+'_'+a.rol);
      a.prev=await t.get(a.ref);
    }
    // Completar el contexto derivado sin tocar datos de otros procesos.
    for(const n of ['pagos','tablas','cotiz']){
      const q=await t.get(ref.collection(n));
      c[n]=n==='cotiz'?Object.fromEntries(q.docs.map(x=>[x.id,x.data()])):q.docs.map(x=>({id:x.id,...x.data()}));
    }
    if(yaEnviada){
      // Una sincronización antigua del navegador puede sobrescribir el resumen.
      // Reparar solo si se desvió, sin cambiar la constancia ni generar avisos.
      const est=VT.estadoGeneral(c);
      if(c.exp.resumen?.estado===est)return false;
      t.update(ref,{resumen:{...c.exp.resumen,...VT.resumen(c)},actualizado:en});
      return true;
    }
    c.d={...d,kyc,envio};
    const resumen={...c.exp.resumen,...VT.resumen(c),ciclos:{...c.exp.resumen?.ciclos,B08:Math.max(1,c.exp.resumen?.ciclos?.B08||0)}};
    // Riesgo de carrera: todas las lecturas están dentro de la transacción; si
    // cambian los recaudos, identidad o decisiones, Firestore reevalúa.
    t.set(ref.collection('d').doc('kyc'),kyc);
    t.set(ref.collection('d').doc('envio'),envio);
    t.update(ref,{resumen,actualizado:en});
    t.set(ref.collection('ev').doc('INGRESO_CREDITO_'+b.revision),{en,por,rol:'SISTEMA',tipo:'sistema',
      accion:'SOLICITUD_EN_CREDITO',detalle:'Solicitud completa e identidad Didit verificada; pendiente de análisis de crédito.',ent:b.revision});
    for(const a of avisos){
      if(a.prev.exists)continue;
      let para=[...new Set(VT.destinatarios(c,a.rol).filter(x=>typeof x==='string'&&mail.test(x)))];
      if(a.rol==='CREDITO'&&!para.length&&cf.sandbox===true&&mail.test(cf.sandboxEmail||''))para=[cf.sandboxEmail];
      const texto=VT.PLANTILLAS[a.plantilla](c,{rol:a.rol,nombre:'Solicitud completa'},a.url);
      t.create(a.ref,{exp:id,plantilla:a.plantilla,rol:a.rol,clave:a.clave,para,asunto:texto.asunto,cuerpo:texto.cuerpo,
        estado:para.length?'PENDIENTE':'SIN_DESTINATARIO',intentos:0,error:para.length?'':'No hay correo configurado para '+a.rol,
        creado:en,creadoPor:por});
    }
    return true;
  });
}
export async function conciliarIngresos(db){
  const q=await db.collection('vta_exp').where('didit.estado','==','VERIFICADA').get();
  let fallos=0;
  for(const s of q.docs)try{await ingresarCredito(db,s.id)}catch{fallos++}
  if(fallos)throw new Error('Ingresos pendientes de conciliación: '+fallos);
}
