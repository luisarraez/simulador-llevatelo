import {clasificarHistorial,siguienteEvaluacion,interpretarPsicometrico} from './evaluacion.mjs';

// Escenarios UAT: estructura de informe y puntuaciones de ejemplo aportadas
// por dirección. Sin nombres, documentos, fechas personales ni PDF original.
// No se guardan en expedientes ni se envían al proveedor o a destinatarios.
export function simularEvaluacion(){
  const historial=clasificarHistorial('13'),sinHistorial=clasificarHistorial('14');
  const p={tipo:'V',id:'00000001'};
  const pendiente=interpretarPsicometrico({message:'Not enough data'},p);
  const resultado=interpretarPsicometrico({Success:[{Cedula:'V00000001',score:749,version:'9.3.1',isTooFast:'0'}]},p);
  return {modo:'simulacion',conHistorial:[
    {estado:'consulta_historial',titulo:'Consulta de historial',detalle:'La documentación está aprobada. Se simula la consulta al proveedor.'},
    {estado:siguienteEvaluacion(historial),titulo:'Informe crediticio recibido',detalle:'Ejemplo de informe, separado del dictamen de Llévatelo.',
      informe:{modelo:'ACIERTA BI',evaluacion:'A',score:70,veredictoProveedor:'APROBADO',tarjetasVigentes:2,
        tarjetasCanceladas:5,creditosVigentes:1,moraAbiertaDias:0,moraCerradaDias:60,consultas18Meses:0}}
  ],sinHistorial:[
    {estado:'consulta_historial',titulo:'Consulta de historial',detalle:'Se simula la consulta al proveedor.'},
    {estado:siguienteEvaluacion(sinHistorial),titulo:'Sin historial crediticio',detalle:'Se requiere generar un enlace de evaluación psicométrica.'},
    {estado:'test_enviado',titulo:'Enlace de evaluación',detalle:'Se simula el envío al cliente. No se ha enviado ningún correo ni creado un enlace real.',
      correo:{asunto:'[Llévatelo] Completa tu evaluación crediticia',cuerpo:'Tu solicitud está en marcha y la documentación ya fue aprobada. Para continuar con el análisis, completa una breve evaluación en línea. Te avisaremos cuando haya novedades.',accion:'Completar evaluación'}},
    {estado:pendiente.estado,titulo:'Esperando al cliente',detalle:'El test aún no tiene suficientes respuestas.'},
    {estado:resultado.estado,titulo:'Resultado psicométrico recibido',detalle:'Puntuación de ejemplo: no constituye una aprobación del financiamiento.',psicometrico:{score:resultado.score}}
  ]};
}
