/**
 * Extracción determinista para expedientes de Aliados. No es una verificación
 * registral ni toma decisiones de crédito. Ejecutar únicamente en servidor
 * con páginas obtenidas de un lector PDF nativo, nunca texto/OCR del navegador.
 */
const norm = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/\s+/g,' ').trim();
const lines = s => String(s ?? '').split(/\r?\n/).map(s=>s.trim().replace(/[ \t]+/g,' ')).filter(Boolean);
const cleanId = s => norm(s).replace(/[\s.-]/g,'');
const fail = (...motivos) => ({estado:'REVISION',motivos});
const positive = n=>typeof n==='number'&&Number.isFinite(n)&&n>0;
const r2=n=>Math.round((n+Number.EPSILON)*100)/100;
export function identificarRegistro(condicion,tipoRegistro){
  const c=norm(condicion), t=norm(tipoRegistro);
  if(c==='USADO'&&(t==='TITULO'||!t))return 'TITULO';
  if(c==='NUEVO'&&t==='TITULO')return 'TITULO';
  if(c==='NUEVO'&&t==='CERTIFICADO_BLANCO')return 'CERTIFICADO_BLANCO';
  throw Error('Indica si el vehículo tiene título o certificado en blanco.');
}
/**
 * Estructura INTT TR1 observada: bloque de datos, renglón consolidado
 * y talón repetido. Si cambia el formato, requiere revisión, no adivinación.
 * pages: [{text, nativeText, scanSuspected}], originChecked representa
 * una comprobación del lector (no una certificación de autenticidad).
 */
export function extraerTitulo({pages,originChecked}={}){
  if(!originChecked||!Array.isArray(pages)||pages.length<1||pages.some(p=>!p.nativeText||p.scanSuspected))return fail('Se requiere PDF digital original, no escaneo ni OCR.');
  if(!pages.some(p=>/CERTIFICADO DE REGISTRO DE VEH[IÍ]CULO/i.test(p.text)))return fail('El archivo no contiene el encabezado de un certificado de registro.');
  let found=[];
  for(const p of pages){
    const a=lines(p.text);
    for(let i=0;i<a.length-27;i++){
      if(a[i]!=='TR1'||!/^\d{8,18}$/.test(a[i+1]))continue;
      const title=a[i+1], link=a[i+3]?.match(/^([A-HJ-NPR-Z0-9]{17})-\d+-\d+$/i);
      const idplate=a[i+7]?.match(/^([JVEGP][\s-]?\d{5,12})\s+([A-Z0-9]{5,9})$/i);
      const vins=a[i+9]?.match(/^([A-HJ-NPR-Z0-9]{17})(?:\s+.*)?$/i);
      const motor=a[i+10]?.match(/^([A-Z0-9-]{5,32})(?:\s+TC:\s*(.+))?$/i);
      const ym=a[i+13]?.match(/^((?:19|20)\d{2})\s+((?:19|20)\d{2})\s+(.+)$/);
      const detail=a[i+16]?.match(/^(\d{1,2})\s+(\d)\s+(\d+(?:[.,]\d+)?)\s+(\d+(?:[.,]\d+)?)\s+KGS?\s+(.+)$/i);
      const date=a[i+17]?.match(/^(\d{1,2})\s+([A-ZÁÉÍÓÚ]+)\s+((?:19|20)\d{2})$/i);
      if(!link||!idplate||!vins||!motor||!ym||!detail||!date||norm(link[1])!==norm(vins[1]))continue;
      const vin=norm(vins[1]), owner=a[i+6], id=cleanId(idplate[1]), plate=norm(idplate[2]), brand=a[i+12];
      const [model,...rest]=a[i+11].split(/\s*\/\s*/);
      if(!owner||!brand||!model)continue;
      const consolidated=norm(a[i+18]), consolidatedVeh=norm(a[i+19]);
      if(!consolidated.includes(norm(owner))||!consolidated.includes(id)||!consolidated.includes(plate)||!consolidated.includes(vin)||!consolidatedVeh.includes(vin)||!consolidatedVeh.includes(norm(motor[1]))||!consolidatedVeh.includes(norm(brand))||!consolidatedVeh.includes(norm(model)))continue;
      const j=a.indexOf('TR1',i+20);
      if(j<0||norm(a[j+1])!==title+' '+plate||norm(a[j+2])!==norm(owner)||!norm(a[j+3]).startsWith(id+' ')||!norm(a[j+4]).includes(ym[1]+'/'+ym[2])||norm(a[j+7])!==vin)continue;
      const tipo=/^[JG]/.test(id)?'juridica':/^[VEP]/.test(id)?'natural':null;
      const campos=a[i+14].match(/^(\S+)\s+(\S+)\s+(.+)$/);
      if(!tipo||!campos)continue;
      const combustible=motor[2]&&/^GAS(?:\s+\d+)?$/i.test(motor[2])?'Gasolina':null;
      found.push({numeroTitulo:title,vin,placa:plate,serialMotor:motor[1],marca:brand,modelo:model,version:rest.join(' / '),anioFabricacion:Number(ym[1]),anio:Number(ym[2]),color:ym[3],clase:campos[1],carroceria:campos[2],tipoServicio:campos[3],uso:detail[5],asientos:Number(detail[1]),ejes:Number(detail[2]),taraKg:Number(detail[3].replace(',','.')),capacidadCargaKg:Number(detail[4].replace(',','.')),combustible,fechaRegistro:date.slice(1).join(' '),titular:{tipo,nombre:owner,doc:id}});
    }
  }
  if(found.length!==1)return fail('No se pudo identificar un bloque registral INTT único y coherente.');
  return {estado:'EXTRAIDO',verificacionRegistral:'PENDIENTE',datos:found[0]};
}
export function cotejarInventario(inventario,titulo){
  const diferencias=[];
  for(const [k,label] of [['vin','serial de carrocería'],['placa','placa'],['marca','marca'],['modelo','modelo'],['anio','año'],['color','color']]){
    if(inventario?.[k]!=null&&String(inventario[k]).trim()&&titulo?.[k]!=null&&norm(inventario[k])!==norm(titulo[k]))diferencias.push(label);
  }
  return diferencias;
}
export function pendientesTitular(titular,firmante){
  const faltan=[];
  if(!titular?.nombre||!titular?.doc||!['natural','juridica'].includes(titular.tipo))faltan.push('Identificación registral del titular');
  if(!titular?.telefono)faltan.push('Teléfono del titular');
  if(!titular?.email)faltan.push('Correo del titular');
  if(titular?.tipo==='juridica'){
    if(!firmante?.nombre)faltan.push('Nombre del representante firmante');
    if(!firmante?.doc)faltan.push('Cédula del representante firmante');
    if(!firmante?.cargo)faltan.push('Cargo o carácter del firmante');
    if(!['representante','apoderado'].includes(firmante?.facultad))faltan.push('Facultad de firma');
  }
  return faltan;
}
// Campos de cotización; se reutilizan los datos existentes del expediente.
// No se utilizan sexo, dirección u otros campos de seguro en la decisión de crédito.
export const camposSeguroCliente=Object.freeze(['nombres','apellidos','cedula','nacimiento','sexo','estadoResidencia','ciudad','direccion','telefono','email','ocupacion']);
export const camposSeguroVehiculo=Object.freeze(['marca','modelo','version','anio','condicion','precio','placa','vin','serialMotor','color','clase','carroceria','uso','asientos','capacidadCargaKg','transmision','traccion','combustible']);
// Acepta formatos monetarios locales explícitos, no números sin centavos.
function monto(s){
  s=String(s).trim().replace(/^\$\s*/,'').replace(/\s/g,'');
  if(/^\d{1,3}(?:\.\d{3})+,\d{2}$/.test(s)||/^\d+,\d{2}$/.test(s))return Number(s.replace(/\./g,'').replace(',','.'));
  if(/^\d{1,3}(?:,\d{3})+\.\d{2}$/.test(s)||/^\d+\.\d{2}$/.test(s))return Number(s.replace(/,/g,''));
  return null;
}
const importeRE='(?:\\$\\s*)?(?:\\d{1,3}(?:[.,]\\d{3})+|\\d+)[.,]\\d{2}(?!\\d)';
// MAPFRE vida riesgo: exige correspondencia entre cuadro póliza y recibo.
// El IGTF indicado como condicional se aplica únicamente con modalidad confirmada.
function extraerVidaMapfre(pages,pagoDivisa){
  const a=pages.map(p=>lines(typeof p==='string'?p:p.text).map(norm));
  if(!a.some(p=>p.some(l=>l.includes('MAPFRE LA SEGURIDAD')))||!a.some(p=>p.includes('PRIMAS ANUALES'))||!a.some(p=>p.some(l=>l.includes('VIDA RIESGOS'))))return null;
  const polizas=new Set(),recibos=new Set(),primas=new Set(),netos=new Set();
  let anualUSD=false,ig=false,otrosImpuestos=false,reciboUSD=false,idCaratula=false,idCuadro=false,idRecibo=false;
  for(const p of a){
    const t=p.join(' ');
    if(p.some(l=>l.includes('FRECUENCIA DE PAGO')&&l.includes('TIPO DE MONEDA'))){
      if(p.some(l=>/^ANUAL(?: PRORROGABLE)? USD$/.test(l)))anualUSD=true;
      else return fail('Frecuencia o moneda de la póliza de vida no confirmada.');
      for(let i=0;i<p.length-1;i++)if(/^POLIZA CAPITAL MUERTE$/.test(p[i])){
        const m=p[i+1].match(/^(\d{8,24})\s+/);if(m){polizas.add(m[1]);idCaratula=true;}
      }
    }
    if(p.includes('PRIMAS ANUALES')){
      for(let i=0;i<p.length-1;i++)if(/^POLIZA SUMA ASEGURADA MUERTE$/.test(p[i])){
        const m=p[i+1].match(/^(\d{8,24})\s+/);if(m){polizas.add(m[1]);idCuadro=true;}
      }
      for(const l of p){const m=l.match(new RegExp('^TOTAL PRIMA\\s*('+importeRE+')$'));if(m)primas.add(monto(m[1]));}
    }
    if(!t.includes('RECIBO DE PAGO')||!t.includes('VIDA RIESGOS')||!t.includes('DE PRIMA'))continue;
    for(let i=0;i<p.length;i++){
      const row=p[i];
      const receipt=row.match(/^RECIBO DE PAGO\s+(\d{5,24})\s+\d{2}\/\d{2}\/\d{4}$/);
      if(receipt)recibos.add(receipt[1]);
      if(/^N[°ºO] POLIZA\b.*\bMONEDA\b/.test(row)){
        const id=(p[i+1]||'').match(/^(\d{8,24})\s+/);if(id){polizas.add(id[1]);idRecibo=true;}
        if(/\bUSD\b/.test(p[i+1]||''))reciboUSD=true;
        else return fail('El recibo de prima no confirma moneda USD.');
      }
      if(row.includes('NOTA: SI PAGA EL RECIBO EN DIVISA CONVERTIBLE')&&row.includes('ADICIONAR EL 3% POR IGTF'))ig=true;
      else if(/\bIGTF\b/.test(row))otrosImpuestos=true;
      const net=row.match(new RegExp('MONTO NETO A PAGAR\\s*('+importeRE+')$'));
      if(net)netos.add(monto(net[1]));
    }
  }
  if(!anualUSD||!reciboUSD||!idCaratula||!idCuadro||!idRecibo||polizas.size!==1||recibos.size!==1||primas.size!==1||netos.size!==1||![...primas,...netos].every(positive)||[...primas][0]!==[...netos][0]||otrosImpuestos)return fail('Cuadro y recibo de vida no coinciden o el impuesto no es inequívoco.');
  const base=[...netos][0],impuesto=ig?r2(base*0.03):0;
  const extra={moneda:'USD',periodicidad:'ANUAL',primaBase:base,igtfCondicional:ig,importeConIGTF:r2(base+impuesto),etiqueta:'MONTO NETO A PAGAR',identidadCotizacion:'PENDIENTE'};
  if(ig&&typeof pagoDivisa!=='boolean')return {...fail('Confirmar modalidad de pago para aplicar IGTF condicional.'),...extra};
  const aplicado=ig&&pagoDivisa===true?impuesto:0;
  return {estado:'EXTRAIDO',...extra,igtfAplicado:aplicado,importe:r2(base+aplicado)};
}
export function extraerPrima({pages,tipo,pagoDivisa}={}){
  if(!['vida','vehiculo'].includes(tipo)||!Array.isArray(pages)||!pages.length)return fail('Faltan páginas o tipo de póliza.');
  if(tipo==='vida'){const mapfre=extraerVidaMapfre(pages,pagoDivisa);if(mapfre)return mapfre;}
  const candidates=[];
  for(const pg of pages){
    const ls=lines(typeof pg==='string'?pg:pg.text);
    const t=norm(ls.join(' '));
    // Ignorar páginas sin encabezado del seguro esperado.
    if(tipo==='vehiculo'&&!/SEGURO DE AUTOMOVIL|SEGURO DE VEHICULO|COTIZACION DE AUTOMOVIL/.test(t))continue;
    if(tipo==='vida'&&!/COTIZACION VIDA|SEGURO DE VIDA/.test(t))continue;
    if(!/DOLARES|USD|US\$|PRIMA A PAGAR EN \$/.test(t))return fail('Moneda no confirmada como USD.');
    if(/FRECUENCIA DE PAGO\s*:\s*(MENSUAL|TRIMESTRAL|SEMESTRAL)|PAGO\s+(MENSUAL|TRIMESTRAL|SEMESTRAL)/.test(t))return fail('Periodicidad distinta de anual.');
    if(!/ANUAL|FORMA DE PAGO\s*:\s*ANUAL|PAGO ANUAL/.test(t))return fail('Periodicidad anual no confirmada.');
    const a=[];
    for(const row of ls){
      const m=norm(row).match(new RegExp('^(TOTAL A COBRAR|TOTAL A PAGAR|PRIMA A PAGAR EN \\$)\\s*:?\\s*('+importeRE+')\\s*(?:USD|DOLARES|US\\$)?$'));
      if(m&&positive(monto(m[2])))a.push({valor:monto(m[2]),etiqueta:m[1]});
    }
    if(a.length){
      const distinct=new Set(a.map(x=>x.valor));if(distinct.size!==1)return fail('Varios importes exigibles distintos.');
      const recibo=t.match(/(?:RECIBO|P[OÓ]LIZA)\s+N[°ºO]?\s*:\s*([A-Z0-9-]+)/)?.[1]||null;
      candidates.push({...a[0],recibo});
    }
  }
  if(!candidates.length)return fail('No se identificó un importe anual definitivo a pagar; revisar prima, impuestos y forma de pago.');
  const distinct=new Set(candidates.map(x=>x.valor));const ids=new Set(candidates.map(x=>x.recibo).filter(Boolean));
  if(distinct.size!==1||ids.size>1)return fail('Hay más de una cotización o importe exigible.');
  return {estado:'EXTRAIDO',moneda:'USD',periodicidad:'ANUAL',importe:candidates[0].valor,etiqueta:candidates[0].etiqueta,copias:candidates.length,identidadCotizacion:'PENDIENTE'};
}
/**
 * Recalcula solo seguros, sobre tabla ya construida por el motor autorizado.
 * No cambia capital, plazo, tasa, amortización, comisiones ni otros gastos.
 * No publica por sí solo: el servidor debe verificar identidad de cotizaciones,
 * autorización, versión de tabla, capacidad de pago y persistencia atómica.
 */
export function recalcularSeguros({fin,rows,vida,vehiculo,identidadesVerificadas,capacidadMensual}={}){
  if(!identidadesVerificadas||vida?.estado!=='EXTRAIDO'||vehiculo?.estado!=='EXTRAIDO'||vida.moneda!=='USD'||vehiculo.moneda!=='USD'||vida.periodicidad!=='ANUAL'||vehiculo.periodicidad!=='ANUAL'||!positive(vida.importe)||!positive(vehiculo.importe))return fail('Requiere cotizaciones anuales en USD correspondientes al cliente y al vehículo.');
  const n=fin?.plazo,m=fin?.montos;
  if(!Number.isInteger(n)||n<1||!positive(fin?.financiado)||!positive(fin?.pagoInicial)||!positive(fin?.cuota)||!positive(m?.vida)||!positive(m?.vehiculo)||!Array.isArray(rows)||rows.length!==n)return fail('Falta la tabla base de financiamiento autorizada.');
  const oldTotal=r2(m.vida+m.vehiculo), newTotal=r2(vida.importe+vehiculo.importe);
  const prorata=x=>Math.floor(x*Math.max(0,n-12)/12/n*100+1e-7)/100;
  const old=prorata(oldTotal), nuevo=prorata(newTotal);
  if(rows.some((r,i)=>r.k!==i+1||!Number.isFinite(r.total)||!Number.isFinite(r.seguro)||Math.abs(r.seguro-old)>0.005||!['cf','gps','admin'].every(k=>Number.isFinite(r[k]))||Math.abs(r.total-r2(r.cf+r.gps+r.admin+r.seguro))>0.005))return fail('La tabla base no coincide con el cálculo vigente.');
  const nueva=rows.map(r=>({...r,seguro:nuevo,total:r2(r.cf+r.gps+r.admin+nuevo)}));
  const cuota=r2(fin.cuota-old+nuevo);
  const inicial=r2(fin.pagoInicial-oldTotal+newTotal);
  const resultado={...fin,montos:{...m,vida:vida.importe,vehiculo:vehiculo.importe,segDef:true},cuota,pagoInicial:inicial};
  if(!positive(capacidadMensual)||Math.max(cuota,...nueva.map(x=>x.total))>capacidadMensual+0.005)return {...fail('La cuota definitiva requiere revisión de Crédito.'),financiamiento:resultado,rows:nueva};
  return {estado:'CALCULADO',financiamiento:resultado,rows:nueva};
}
