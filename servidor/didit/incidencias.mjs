// Resumen técnico de incidencias: valores cerrados y etiquetas, sin documentos ni datos biométricos.
const grupos={id_verifications:['KYC','Documento de identidad'],liveness_checks:['BIO','Prueba de vida'],face_matches:['BIO','Coincidencia facial'],
  phone_verifications:['KYC','Teléfono'],ip_analyses:['KYC','Análisis de IP'],aml_screenings:['AML','Listas AML']};
export function controlAprobado(d,k){
  const xs=d[k];
  return Array.isArray(xs)&&(k==='ip_analyses'?xs.length>0:xs.length===1)&&xs.every(x=>x?.status==='Approved');
}
export function incidenciasDidit(d,{documento,sinNacimiento=false}={}){
  if(['Not Started','In Progress','Expired','Abandoned','Resubmitted'].includes(d.status))return {};
  const r={KYC:new Set(),BIO:new Set(),AML:new Set()},add=(tipo,texto)=>r[tipo].add(texto);
  for(const [k,[tipo,label]] of Object.entries(grupos)){
    if(!controlAprobado(d,k))add(tipo,label+(!d[k]?.length?': sin resultado':': requiere revisión'));
  }
  if(documento===false)add('KYC','Los datos del documento no coinciden con la solicitud');
  const aml=d.aml_screenings?.[0];
  if(aml){
    if(!Number.isSafeInteger(aml.total_hits)||aml.total_hits<0)add('AML','Resultado AML sin conteo confirmado');
    if(Math.max(aml.total_hits||0,aml.hits?.length||0)>0)add('AML','Posibles coincidencias en listas AML');
  }
  if(sinNacimiento)add('AML','AML sin fecha de nacimiento');
  function recorrer(x,grupo=null){
    if(!x||typeof x!=='object')return;
    if(Array.isArray(x)){for(const v of x)recorrer(v,grupo);return}
    for(const [k,v] of Object.entries(x)){
      if(['metadata','vendor_data','user_data','expected_details','additional_data'].includes(k))continue;
      const g=grupos[k]||grupo;
      if(/^(?:top_)?warnings?$|^alerts?$|^risk_flags$/.test(k)&&v){
        for(const a of [].concat(v).filter(Boolean)){
          const codigo=String(a?.risk||a?.code||a?.type||'');
          const categoria=g||(/FACE|LIVENESS|BIOMETRIC|SELFIE|REFERENCE_IMAGE/i.test(codigo)?['BIO','Biometría']:/AML|SANCTION|PEP|WATCHLIST/i.test(codigo)?['AML','Listas AML']:['KYC','Identidad']);
          add(categoria[0],categoria[1]+': advertencias de Didit');
        }
      }
      recorrer(v,g);
    }
  }
  recorrer(d);
  if(d.status!=='Approved'&&d.status!=='Declined'&&!Object.values(r).some(x=>x.size))add('KYC','Resultado de identidad pendiente de revisión');
  return Object.fromEntries(Object.entries(r).filter(([,s])=>s.size).map(([k,s])=>[k,[...s]]));
}
