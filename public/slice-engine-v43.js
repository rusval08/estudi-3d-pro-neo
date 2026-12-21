/* PrintLab Pro: client for the independent K2 SE slicing service. Never sends commands to a printer. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.PrintLabRemote=api;})(typeof self!=='undefined'?self:globalThis,function(){
'use strict';
const BASE='https://printlab-pro-creality-engine.onrender.com',MB=1024*1024,MAX_OUTPUT=50*MB;
const jobId=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
function binarySTL(buffer,parse){
 const dv=new DataView(buffer);
 if(buffer.byteLength>=84&&dv.getUint32(80,true)>0&&84+50*dv.getUint32(80,true)===buffer.byteLength)return buffer;
 const p=parse(buffer),out=new ArrayBuffer(84+p.length/9*50),v=new DataView(out);v.setUint32(80,p.length/9,true);
 for(let i=0;i<p.length;i+=9){const o=84+i/9*50,ux=p[i+3]-p[i],uy=p[i+4]-p[i+1],uz=p[i+5]-p[i+2],vx=p[i+6]-p[i],vy=p[i+7]-p[i+1],vz=p[i+8]-p[i+2],n=[uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx],l=Math.hypot(...n)||1;for(let j=0;j<3;j++)v.setFloat32(o+4*j,n[j]/l,true);for(let j=0;j<9;j++)v.setFloat32(o+12+4*j,p[i+j],true);}
 return out;
}
function eligibility(meta,settings){
 if(!meta)return 'Selecciona i analitza una peça STL.';
 if(!settings.confirmed)return 'Confirma les cotes, el broquet i el material reals.';
 if(Number(settings.nozzle)!==0.4)return 'El motor actual només admet el broquet de 0,4 mm.';
 if(!['PLA','PETG','PLA_SOLID','PETG_SOLID'].includes(settings.material))return 'El motor actual admet PLA, PETG i els perfils SOLID.';
 if(meta.dims.some((n,i)=>n>[220,215,245][i]+1e-5))return 'La peça supera el volum K2 SE en aquesta orientació.';
 if(meta.degenerate||!(meta.signedVolume>0))return 'Repara la malla i comprova les normals abans de laminar.';
 return '';
}
const sleep=(ms,signal)=>new Promise((resolve,reject)=>{if(signal?.aborted)return reject(new Error('Seguiment aturat.'));const timer=setTimeout(()=>{signal?.removeEventListener('abort',abort);resolve();},ms);function abort(){clearTimeout(timer);reject(new Error('Seguiment aturat.'));}signal?.addEventListener('abort',abort,{once:true});});
async function fetchBound(url,opts={},ms=95000,signal){
 if(signal?.aborted)throw Error('Seguiment aturat.');
 const ctrl=new AbortController(),abort=()=>ctrl.abort(),timer=setTimeout(abort,ms);signal?.addEventListener('abort',abort,{once:true});
 try{return await fetch(url,{cache:'no-store',...opts,signal:ctrl.signal});}
 catch(e){if(signal?.aborted)throw Error('Seguiment aturat.');throw Error('No hi ha connexió amb el laminador o el servidor ha trigat massa.');}
 finally{clearTimeout(timer);signal?.removeEventListener('abort',abort);}
}
async function json(response){const j=await response.json().catch(()=>({}));if(!response.ok)throw Error(j.error||'Error HTTP '+response.status);return j;}
function checkedRaw(raw){if(!(raw instanceof ArrayBuffer)||raw.byteLength<1000||raw.byteLength>MAX_OUTPUT)throw Error('G-code buit, incomplet o superior a 50 MB.');return raw;}
async function generate(bytes,{material,support,signal,notify=()=>{}}={}){
 if(!['PLA','PETG','PLA_SOLID','PETG_SOLID'].includes(material)||!(bytes instanceof ArrayBuffer))throw Error('Configuració de laminació no vàlida.');
 notify('Connectant al motor Creality Print K2 SE (el servidor pot estar adormit)…');
 let h;for(let attempt=0;attempt<45;attempt++){try{h=await json(await fetchBound(BASE+'/health',{},170000,signal));}catch(e){if(signal?.aborted||attempt===44)throw e;notify('El motor s’està iniciant. Reintentant…');await sleep(3000,signal);continue;}if(h.ready)break;if(String(h.state).startsWith('Motor no disponible'))throw Error(h.state);if(attempt===44)throw Error(h.state||'El motor encara s’està iniciant.');notify(h.state||'El motor s’està iniciant…');await sleep(3000,signal);}
 if(!h.ready||!h.materials?.includes(material)||!String(h.profile).includes('Creality Print')||!String(h.profile).includes('K2 SE 0.4 nozzle'))throw Error('El perfil K2 SE de 0,4 mm no està disponible.');
 if(bytes.byteLength>(h.maxStlBytes||17500084))throw Error('L’STL supera el límit del motor. Redueix-ne la complexitat.');
 const q='?'+new URLSearchParams({material,support:support?'1':'0'}),post={method:'POST',headers:{'Content-Type':'application/octet-stream'}};
 // Prefer asynchronous verified jobs when the independent engine advertises them.
 if(!h.jobs){
  notify('Laminant amb el perfil K2 SE · '+material+'…');
  const r=await fetchBound(BASE+'/slice'+q,{...post,body:bytes},150000,signal);
  if(!r.ok)await json(r);return checkedRaw(await r.arrayBuffer());
 }
 let job;
 if(h.chunkUpload&&globalThis.crypto?.subtle){
  const chunk=h.chunkSize;if(!Number.isInteger(chunk)||chunk<65536||chunk>MB)throw Error('Mida de transferència no compatible.');
  const hex=a=>Array.from(new Uint8Array(a),x=>x.toString(16).padStart(2,'0')).join(''),sha=hex(await crypto.subtle.digest('SHA-256',bytes)),token=hex(crypto.getRandomValues(new Uint8Array(32))),base=BASE+'/uploads/'+token;
  const init=await json(await fetchBound(base+'/init?'+new URLSearchParams({size:String(bytes.byteLength),sha,material,support:support?'1':'0'}),{...post,body:new ArrayBuffer(0)},120000,signal));
  if(jobId(init.job))job=init.job;
  else{
   const total=Math.ceil(bytes.byteLength/chunk),received=new Set(init.received||[]);
   for(let i=0;i<total;i++){if(!received.has(i))await json(await fetchBound(base+'/'+i,{...post,body:bytes.slice(i*chunk,Math.min(bytes.byteLength,(i+1)*chunk))},120000,signal));notify('Enviant STL · '+Math.round((i+1)*100/total)+'%');}
   job=(await json(await fetchBound(base+'/commit',{...post,body:new ArrayBuffer(0)},120000,signal))).job;
  }
 }else job=(await json(await fetchBound(BASE+'/jobs'+q,{...post,body:bytes},240000,signal))).job;
 if(!jobId(job))throw Error('No s’ha rebut un treball de laminació vàlid.');
 const url=BASE+'/jobs/'+job,started=Date.now(),end=started+30*60*1000;
 while(Date.now()<end){
  if(signal?.aborted)throw Error('Seguiment aturat.');
  let j;try{const response=await fetchBound(url,{},60000,signal);if(response.status===404)throw Error('El servidor ha perdut el treball de laminació (reinici o caducitat). No s’ha generat cap G-code verificat.');j=await json(response);}catch(e){if(signal?.aborted||!e.message.startsWith('No hi ha connexió'))throw e;notify('Connexió temporalment interrompuda. Recuperant el mateix treball…');await sleep(5000,signal);continue;}if(j.state==='error')throw Error(j.error||'Error del laminador.');
  if(j.state==='ready'){
   let raw;for(let attempt=0;attempt<4;attempt++){try{const r=await fetchBound(url+'/file',{},180000,signal);if(!r.ok)await json(r);raw=checkedRaw(await r.arrayBuffer());break;}catch(e){if(signal?.aborted||attempt===3)throw e;notify('Recuperant la descàrrega del G-code…');await sleep(3000,signal);}}
   if(raw.byteLength!==j.size)throw Error('Descàrrega incompleta.');
   if(globalThis.crypto?.subtle&&j.sha256){const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',raw)),x=>x.toString(16).padStart(2,'0')).join('');if(hash!==j.sha256)throw Error('La integritat de la descàrrega no coincideix.');}
   return raw;
  }
  const elapsed=Math.floor((Date.now()-started)/1000),clock=Math.floor(elapsed/60)+':'+String(elapsed%60).padStart(2,'0');notify((j.state==='queued'?'Treball en cua':'Laminant al servidor')+' · '+clock+' transcorreguts.');await sleep(2500,signal);
 }
 throw Error('S’ha esgotat el temps de seguiment. El treball del servidor pot continuar.');
}
function checkText(raw){
 checkedRaw(raw);const text=new TextDecoder('utf-8',{fatal:true}).decode(raw);
 if(/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(text)||!/Creality K2 SE/i.test(text))throw Error('No s’ha identificat un G-code de text del perfil K2 SE.');
 let start=null,ended=false,moves=0;
 for(const rawLine of text.split(/\r\n|\n|\r/)){
  const line=rawLine.split(';',1)[0].trim();if(!line)continue;
  if(/^(?:START_PRINT|END_PRINT|[GMT]\d+)\b/i.test(line)&&/[\[\]{}]/.test(line))throw Error('Hi ha variables de laminació sense resoldre.');
  if(/^START_PRINT\b/i.test(line)){
   if(start||ended)throw Error('Seqüència d’inici repetida o incorrecta.');
   const n=line.match(/\bEXTRUDER_TEMP\s*=\s*(\d+(?:\.\d+)?)\b/i),b=line.match(/\bBED_TEMP\s*=\s*(\d+(?:\.\d+)?)\b/i);
   // Same broad bounds as the existing K2 SE digital preflight, not printer recommendations.
   if(!n||!b||+n[1]<190||+n[1]>270||+b[1]<0||+b[1]>100)throw Error('Consignes inicials absents o fora dels límits del comprovador existent.');
   start={nozzle:+n[1],bed:+b[1]};
  }else if(/^END_PRINT\b/i.test(line)){if(!start||ended)throw Error('Seqüència final incorrecta.');ended=true;}
  else if(/^(?:G0?[0123]|G92)\b/i.test(line)){if(ended)throw Error('Hi ha moviments després del final.');if(start)moves++;if(/(?:^|\s)[XYZEFIJKR]\s*(?:NaN|Infinity|Inf)\b/i.test(line))throw Error('Coordenades no numèriques.');}
  if(/^(?:G20|M302|M143|M303|M500|M501|M502|M999|M112)\b/i.test(line))throw Error('Ordre incompatible amb el flux de laminació revisat.');
  if(/^M(?:104|109|140|190)\b/i.test(line)){const t=line.match(/\b[SR]\s*(-?\d+(?:\.\d+)?)/i);if(!t||+t[1]<0||+t[1]>(/^M(?:140|190)\b/i.test(line)?100:270))throw Error('Consigna tèrmica no verificada.');}
 }
 if(!start||!ended||!moves)throw Error('Falten l’inici, el final o els moviments del perfil K2 SE.');
 return {text,start};
}
function verifySimulation(result){
 if(!result||!result.layers||!result.count||!Number.isFinite(result.seconds)||!(result.filament>0))throw Error('No hi ha trajectòries d’extrusió verificables.');
 if(result.outside)throw Error('El simulador detecta deposició fora del volum.');
 const movement=(result.unsupported||[]).filter(s=>/^G\d|ordres múltiples|velocitat inicial desconeguda/i.test(s));
 if(movement.length)throw Error('Moviments no representats: '+movement.join(', '));
 return result;
}
return{binarySTL,eligibility,generate,checkText,verifySimulation};
});