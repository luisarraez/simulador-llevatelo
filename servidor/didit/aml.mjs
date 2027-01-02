// Solo lecturas en el servicio del Centro. Las consultas con costo son externas a estas funciones.
import {createHash} from 'node:crypto';

const iso={VEN:'VE',COL:'CO',ECU:'EC',PER:'PE',PAN:'PA',ARG:'AR',CHL:'CL',BRA:'BR',ESP:'ES',ITA:'IT',USA:'US',PRT:'PT',DOM:'DO',CUB:'CU',MEX:'MX',URY:'UY',BOL:'BO'};
const text=v=>typeof v==='string'?v.trim():'';
export function identidad(d){
  const f=d.id_verifications?.[0]||{};
  const code=text(f.nationality).toUpperCase();
  const nationality=/^[A-Z]{2}$/.test(code)?code:iso[code];
  const full_name=text(f.full_name)||[text(f.first_name),text(f.last_name)].filter(Boolean).join(' ');
  const document_number=text(f.document_number)||text(f.personal_number);
  const date_of_birth=text(f.date_of_birth);
  return {full_name,document_number,...(date_of_birth?{date_of_birth}:{}),...(nationality?{nationality}:{})};
}
export const huella=d=>createHash('sha256').update(JSON.stringify([d.session_id,d.vendor_data,identidad(d)])).digest('hex');
export const referencia=sid=>'aml-centro:'+sid;
export const tieneAML=d=>Boolean(d.aml_screenings?.length||d.aml);
export function complemento(d,registro){
  if(!registro||tieneAML(d)||registro.sid!==d.session_id||registro.huella!==huella(d)||
     !registro.requestId||registro.origen!==referencia(d.session_id))return null;
  return registro;
}
export function combinar(d,registro){
  const extra=complemento(d,registro);
  if(!extra)return d;
  return {...d,aml_screenings:[extra.aml]};
}
export function conteoAml(a){
  if(!a)return null;
  const total=Math.max(a.total_hits||0,a.hits?.length||0);
  if(!total)return null;
  if(!Array.isArray(a.hits)||a.hits.length!==total||a.hits.some(h=>!h.review_status))
    return Number.isInteger(a.abiertas)&&a.abiertas>=0&&a.abiertas<=total?a.abiertas:null;
  return a.hits.filter(h=>h.review_status!=='False Positive').length;
}
export function resumenAML(d,registro){
  const extra=complemento(d,registro),a=extra?.aml||d.aml_screenings?.[0];
  if(!a)return null;
  return {complementario:!!extra,en:extra?.fecha||a.created_at||d.created_at||'',
    estado:a.status||'Pending',total:a.hits?.length?Math.max(a.total_hits||0,a.hits.length):a.total_hits??null,riesgo:a.score??null,
    abiertas:conteoAml(a),sinNacimiento:!!extra?.sinNacimiento};
}
