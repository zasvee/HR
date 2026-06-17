// ---- Helpers ----
export const RM = n => 'RM' + (Number(n)||0).toLocaleString('en-MY',{minimumFractionDigits:2,maximumFractionDigits:2});
export const uid = () => Date.now().toString(36)+Math.random().toString(36).slice(2,6);
export const daysBetween = (a,b)=>Math.floor((new Date(b)-new Date(a))/86400000)+1;
const MONTHS=['Jan','Feb','Mac','Apr','Mei','Jun','Jul','Ogo','Sep','Okt','Nov','Dis'];
export function formatMonth(m){ if(!m) return '-'; const [y,mo]=m.split('-'); return MONTHS[+mo-1]+' '+y; }

// ---- Enjin statutori 2026 (KWSP/SOCSO/EIS) ----
export function calcStatutory(epfWage, age){
  age = Number(age)||30; const under60 = age < 60;
  let epfEeRate, epfErRate;
  if(under60){ epfEeRate=0.11; epfErRate=epfWage<=5000?0.13:0.12; }
  else { epfEeRate=0.055; epfErRate=epfWage<=5000?0.065:0.06; }
  const epfEe=Math.ceil(epfWage*epfEeRate), epfEr=Math.ceil(epfWage*epfErRate);
  const sw=Math.min(epfWage,6000);
  let socsoEe,socsoEr;
  if(under60){socsoEe=sw*0.005;socsoEr=sw*0.0175;} else {socsoEe=0;socsoEr=sw*0.0125;}
  let eisEe=0,eisEr=0; if(under60){eisEe=sw*0.002;eisEr=sw*0.002;}
  return { under60, epfEe, epfEr, epfEeRate, epfErRate,
    socsoEe:+socsoEe.toFixed(2), socsoEr:+socsoEr.toFixed(2),
    eisEe:+eisEe.toFixed(2), eisEr:+eisEr.toFixed(2) };
}
export const employerCost = p => p.gross + p.epfEr + p.socsoEr + p.eisEr;
