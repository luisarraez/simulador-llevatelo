import assert from 'node:assert/strict';
import {extraerTitulo,extraerPrima,cotejarInventario,identificarRegistro,pendientesTitular,recalcularSeguros} from './lectura-vehiculo-seguros.mjs';
// Ficticios: no identificadores, nombres ni datos del documento aportado.
const vin='TESTAA1A2B3456789', id='J000000001', placa='ZZ000ZZ', numero='000000000001';
const titular='EMPRESA FICTICIA DE PRUEBAS C.A.';
const tr1=[
  'TR1',numero,'*'+numero+'*',vin+'-2-1','*'+vin+'-2-1*','CODIGO-FICTICIO',titular,id+' '+placa,'*'+id+'*',
  vin+' N/A N/A','MOTOR00001 TC: GAS 95','MODELO FICTICIO / BASE','MARCA FICTICIA','2024 2024 AZUL',
  'AUTOMOVIL SEDAN PARTICULAR','*2026*','5 2 1200 350 KGS PRIVADO','01 ENERO 2026',
  vin+'-2-1 '+titular+' '+id+' '+placa,vin+' MOTOR00001 MARCA FICTICIA MODELO FICTICIO 2024 AZUL AUTOMOVIL SEDAN PARTICULAR',
  'REFERENCIA A','REFERENCIA B','REFERENCIA C','N° de Autorización: FICTICIA INTT N°: FICTICIO','TR1',numero+' '+placa,titular,id+' MARCA FICTICIA','MODELO FICTICIO / BASE 2024/2024','AUTOMOVIL PARTICULAR','SEDAN',vin,'FICTICIO','350 KGS 2 EJES AZUL','5 PTOS.'
].join('\n');
const doc={originChecked:true,pages:[{nativeText:true,text:'Certificado de Registro de Vehículo'},{nativeText:true,text:tr1}]};
const title=extraerTitulo(doc);
assert.equal(title.estado,'EXTRAIDO');assert.equal(title.datos.vin,vin);assert.equal(title.datos.titular.tipo,'juridica');
assert.equal(title.verificacionRegistral,'PENDIENTE');
assert.equal(extraerTitulo({...doc,originChecked:false}).estado,'REVISION');
assert.equal(extraerTitulo({...doc,pages:[doc.pages[0],{...doc.pages[1],scanSuspected:true}]}).estado,'REVISION');
assert.equal(extraerTitulo({...doc,pages:[doc.pages[0],{...doc.pages[1],text:tr1.replace(numero+' '+placa,numero+' ZZ111ZZ')}]}).estado,'REVISION');
assert.deepEqual(cotejarInventario({vin:'OTRO',marca:'MARCA FICTICIA'},title.datos),['serial de carrocería']);
assert.equal(identificarRegistro('USADO','TITULO'),'TITULO');assert.equal(identificarRegistro('NUEVO','TITULO'),'TITULO');assert.equal(identificarRegistro('NUEVO','CERTIFICADO_BLANCO'),'CERTIFICADO_BLANCO');assert.throws(()=>identificarRegistro('NUEVO',''));
assert.ok(pendientesTitular({...title.datos.titular,telefono:'prueba',email:'prueba@example.invalid'},{}).includes('Cédula del representante firmante'));
const p='SEGURO DE AUTOMOVIL INDIVIDUAL\nMoneda: DOLARES\nFrecuencia de Pago: ANUAL\nPóliza N°: QA-001\nPRIMA ANUAL: 600,00\nIGTF: 18,00\nTOTAL A COBRAR: 618,00';
const v=extraerPrima({tipo:'vehiculo',pages:[p,p,p,p]});assert.equal(v.importe,618);assert.equal(v.copias,4);
assert.equal(extraerPrima({tipo:'vehiculo',pages:[p,p.replace('QA-001','QA-002')]}).estado,'REVISION');
assert.equal(extraerPrima({tipo:'vehiculo',pages:[p.replace('TOTAL A COBRAR: 618,00','PRIMA TOTAL COTIZACION: 600,00\nNo incluye IGTF')]}).estado,'REVISION');
assert.equal(extraerPrima({tipo:'vehiculo',pages:[p.replace('DOLARES','BOLIVARES')]}).estado,'REVISION');
assert.equal(extraerPrima({tipo:'vehiculo',pages:[p.replace('Pago: ANUAL','Pago: MENSUAL')]}).estado,'REVISION');
const l=extraerPrima({tipo:'vida',pages:['COTIZACION VIDA DOLARES\nFORMA DE PAGO: ANUAL\nPRIMA A PAGAR EN $ 25,00']});assert.equal(l.importe,25);
const fin={plazo:24,financiado:5000,pagoInicial:1500,cuota:320,tasa:0.24,montos:{vida:30,vehiculo:450}};
const rows=Array.from({length:24},(_,i)=>({k:i+1,cf:270,gps:20,admin:10,seguro:20,total:320}));
const input={fin,rows,vida:l,vehiculo:v,identidadesVerificadas:true,capacidadMensual:400};
const out=recalcularSeguros(input);assert.equal(out.estado,'CALCULADO');assert.equal(out.financiamiento.pagoInicial,1663);assert.equal(out.financiamiento.cuota,326.79);assert.equal(out.financiamiento.financiado,5000);assert.equal(out.financiamiento.tasa,0.24);assert.equal(out.rows[0].total,326.79);assert.equal(fin.montos.vehiculo,450);
assert.equal(recalcularSeguros({...input,identidadesVerificadas:false}).estado,'REVISION');assert.equal(recalcularSeguros({...input,capacidadMensual:320}).estado,'REVISION');
assert.equal(recalcularSeguros({...input,rows:rows.slice(0,2)}).estado,'REVISION');
console.log('Pruebas de título, seguro y tabla: OK');

const mapfrePages=[
 'MAPFRE LA SEGURIDAD\nPOLIZA CAPITAL MUERTE\n000000000001 9.000,00\nFRECUENCIA DE PAGO VENCIMIENTO POLIZA TIPO DE MONEDA\nANUAL PRORROGABLE USD',
 'POLIZA SUMA ASEGURADA MUERTE\n000000000001 9.000,00\nPRIMAS ANUALES\nPRIMA 101,20\nTOTAL PRIMA 101,20',
 'RECIBO DE PAGO 0000001 01/01/2026\nDE PRIMA\nN° POLIZA MONEDA TOMADOR\n000000000001 USD FICTICIO\nNOTA: SI PAGA EL RECIBO EN DIVISA CONVERTIBLE, DEBE ADICIONAR EL 3% POR IGTF\nVIDA RIESGOS PRIMA 101,20\nFIRMA AUTORIZADA MONTO NETO A PAGAR 101,20\nCONTROL PAGO\nVIDA RIESGOS PRIMA 30,36\nFIRMA AUTORIZADA MONTO NETO A PAGAR 101,20'
];
const mapfre=pagoDivisa=>extraerPrima({tipo:'vida',pages:mapfrePages,pagoDivisa});
assert.equal(mapfre(undefined).estado,'REVISION');
assert.equal(mapfre(undefined).primaBase,101.2);
assert.equal(mapfre(false).importe,101.2);
assert.equal(mapfre(true).importe,104.24);
assert.equal(mapfre(true).igtfAplicado,3.04);
assert.equal(extraerPrima({tipo:'vida',pages:mapfrePages.map((p,i)=>i===2?p.replace('000000000001','000000000002'):p),pagoDivisa:true}).estado,'REVISION');
assert.equal(extraerPrima({tipo:'vida',pages:mapfrePages.map((p,i)=>i===1?p.replace('TOTAL PRIMA 101,20','TOTAL PRIMA 102,20'):p),pagoDivisa:true}).estado,'REVISION');
console.log('Pruebas de póliza anual con IGTF condicional: OK');
