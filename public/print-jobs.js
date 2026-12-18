/* Local G-code history. Stores original bytes; reopening is virtual only. */
(function(){'use strict';
const $=id=>document.getElementById(id),DB='printlab-gcode-jobs-v1',MAX_BYTES=80*1024*1024,MAX_FILES=40;
let dbPromise=null,catalog=[];
function db(){if(!dbPromise)dbPromise=new Promise((resolve,reject)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore('jobs',{keyPath:'id'});r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error('Historial bloquejat.'));}).catch(e=>{dbPromise=null;throw e;});return dbPromise;}
async function transaction(mode,action){const connection=await db();return new Promise((resolve,reject)=>{const tx=connection.transaction('jobs',mode),store=tx.objectStore('jobs');let result,error;tx.oncomplete=()=>resolve(result);tx.onerror=()=>reject(error||tx.error);tx.onabort=()=>reject(error||tx.error||Error('Canvi cancel·lat.'));try{action(store,x=>result=x,e=>{error=e;tx.abort();});}catch(e){error=e;tx.abort();}});}
function status(s){$('jobStatus').textContent=s;}
function clock(seconds){if(!Number.isFinite(seconds)||seconds<0)return '—';const m=Math.round(seconds/60);return Math.floor(m/60)+' h '+(m%60)+' min';}
async function refresh(){catalog=await transaction('readonly',(s,ok)=>{const r=s.getAll();r.onsuccess=()=>ok(r.result);});catalog.sort((a,b)=>b.updated-a.updated);render();}
function thumbnail(r){
 const c=document.createElement('canvas');c.width=240;c.height=180;const ctx=c.getContext('2d');ctx.fillStyle='#081727';ctx.fillRect(0,0,240,180);
 const {data,count,partMin:min,partMax:max}=r;if(!data||!min||!max)return null;
 const center=min.map((v,i)=>(v+max[i])/2),scale=135/Math.max(1,Math.hypot(...max.map((v,i)=>v-min[i])));
 const project=(x,y,z)=>[120+((x-center[0])-(y-center[1]))*.707*scale,90+((x-center[0]+y-center[1])*.35-(z-center[2]))*scale];
 const stride=PrintLabSim.STRIDE,step=Math.max(1,Math.ceil(count/40000));ctx.strokeStyle='#70d9ee';ctx.lineWidth=.65;ctx.beginPath();
 for(let i=0;i<count;i+=step){const o=i*stride;if(!data[o+7]||r.roles?.[i]===PrintLabSim.ROLE.AUXILIARY)continue;ctx.moveTo(...project(data[o],data[o+1],data[o+2]));ctx.lineTo(...project(data[o+3],data[o+4],data[o+5]));}ctx.stroke();return c.toDataURL('image/png');
}
function openJob(j){const file=new File([j.file],j.name,{type:'text/plain'});document.dispatchEvent(new CustomEvent('printlab:simulate-gcode',{detail:file}));document.dispatchEvent(new CustomEvent('printlab:review-gcode',{detail:file}));window.PrintLabScreens?.open('home','printerDashboard');}
function renderHomeJobs(){const recent=$('homeRecent');if(!recent)return;let host=$('homeGcodePieces');if(!host){host=document.createElement('div');host.id='homeGcodePieces';host.className='home-recent';recent.after(host);}host.replaceChildren();for(const j of catalog.filter(j=>!j.archived)){const b=document.createElement('button');b.type='button';b.className='recent-piece';b.onclick=()=>openJob(j);if(j.thumbnail){const img=document.createElement('img');img.src=j.thumbnail;img.alt='Vista de '+j.name;img.style.cssText='width:100%;max-width:240px;display:block;border-radius:8px';b.append(img);}const name=document.createElement('strong');name.textContent=j.name.replace(/\\.gcode$/i,'');b.append(name);host.append(b);}}
function render(){renderHomeJobs();
 const list=$('jobList'),q=$('jobSearch').value.toLocaleLowerCase('ca').trim(),archive=$('jobArchived').checked;list.replaceChildren();
 if(catalog.length){const clear=document.createElement('button');clear.type='button';clear.textContent='Eliminar tot l’historial de G-code';clear.onclick=async()=>{if(!confirm('Eliminar definitivament tots els G-code desats?'))return;try{await transaction('readwrite',(s,ok)=>{s.clear();ok(true);});await refresh();status('Historial eliminat.');}catch(e){status(e.message);}};list.append(clear);}
 const rows=catalog.filter(j=>Boolean(j.archived)===archive&&j.name.toLocaleLowerCase('ca').includes(q));
 $('jobCount').textContent=catalog.length+' fitxers · '+(catalog.reduce((n,j)=>n+j.bytes,0)/1048576).toFixed(1)+' / 80 MB';
 if(!rows.length){const p=document.createElement('p');p.className='muted';p.textContent=archive?'No hi ha fitxers arxivats.':'No hi ha G-code desat en aquesta vista.';list.append(p);}
 for(const j of rows){const row=document.createElement('article');row.className='job-row';const title=document.createElement('strong');title.textContent=j.name;const meta=document.createElement('small');meta.textContent=clock(j.seconds)+' · '+j.layers+' capes · '+(j.material||'Filament no indicat')+' · '+new Date(j.updated).toLocaleDateString('ca-ES');const actions=document.createElement('div');actions.className='job-actions';
  const btn=(name,action)=>{const b=document.createElement('button');b.type='button';b.textContent=name;b.onclick=async()=>{try{await action();}catch(e){status(e.message);}};actions.append(b);};
  btn('Obrir simulació',()=>{const file=new File([j.file],j.name,{type:'text/plain'});document.dispatchEvent(new CustomEvent('printlab:simulate-gcode',{detail:file}));document.dispatchEvent(new CustomEvent('printlab:review-gcode',{detail:file}));window.PrintLabScreens?.open('home','printerDashboard');$('printerDashboard').scrollIntoView({behavior:'smooth'});});
  btn('Descarregar',()=>{const a=document.createElement('a'),u=URL.createObjectURL(j.file);a.href=u;a.download=j.name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000);});
  btn(archive?'Recuperar':'Arxivar',async()=>{await change(j.id,old=>({...old,archived:!archive}));await refresh();status(archive?'Fitxer recuperat.':'Fitxer arxivat. No s’ha eliminat.');});
  // Explicit deletion is available only in the archive; no silent eviction.
  if(archive)btn('Eliminar',async()=>{if(!confirm('Eliminar definitivament '+j.name+' de l’historial local?'))return;await transaction('readwrite',(s,ok)=>{s.delete(j.id);ok(true);});await refresh();status('Fitxer eliminat. Les peces STL i CAD no s’han modificat.');});
  row.append(title,meta,actions);list.append(row);
 }
}
function change(id,fn){return transaction('readwrite',(s,ok,fail)=>{const r=s.get(id);r.onsuccess=()=>{if(!r.result)return fail(Error('Fitxer no disponible.'));s.put(fn(r.result));ok(true);};});}
async function save(file,r){
 if(!file?.size||file.size>30*1024*1024)return;
 const image=thumbnail(r);const hash=await crypto.subtle.digest('SHA-256',await PrintLabFiles.read(file)),id=Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');
 await transaction('readwrite',(s,ok,fail)=>{const req=s.getAll();req.onsuccess=()=>{const all=req.result,old=all.find(j=>j.id===id);if(!old&&(all.length>=MAX_FILES||all.reduce((n,j)=>n+j.bytes,0)+file.size>MAX_BYTES))return fail(Error('Historial ple: descarrega els fitxers i elimina els que ja no necessitis. La simulació segueix disponible.'));s.put({id,name:file.name,file,thumbnail:image||old?.thumbnail,bytes:file.size,updated:Date.now(),seconds:r.seconds,layers:r.layers,material:r.material,archived:old?.archived||false});ok(true);};});
 await refresh();status('G-code desat al dispositiu. Conserva una còpia externa dels fitxers importants.');
}
$('jobSearch').addEventListener('input',render);$('jobArchived').addEventListener('change',render);
window.PrintLabJobs={save:(file,r)=>save(file,r).catch(e=>status('No s’ha desat l’historial: '+e.message))};
refresh().catch(e=>status('Historial local no disponible: '+e.message));
})();
