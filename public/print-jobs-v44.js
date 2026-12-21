/* Local G-code history. Stores original bytes; reopening is virtual only. */
(function(){'use strict';
const $=id=>document.getElementById(id),DB='printlab-gcode-jobs-v1',MAX_BYTES=80*1024*1024,MAX_FILES=40;
let dbPromise=null,catalog=[];
function db(){if(!dbPromise)dbPromise=new Promise((resolve,reject)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore('jobs',{keyPath:'id'});r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error('Historial bloquejat.'));}).catch(e=>{dbPromise=null;throw e;});return dbPromise;}
async function transaction(mode,action){const connection=await db();return new Promise((resolve,reject)=>{const tx=connection.transaction('jobs',mode),store=tx.objectStore('jobs');let result,error;tx.oncomplete=()=>resolve(result);tx.onerror=()=>reject(error||tx.error);tx.onabort=()=>reject(error||tx.error||Error('Canvi cancel·lat.'));try{action(store,x=>result=x,e=>{error=e;tx.abort();});}catch(e){error=e;tx.abort();}});}
function status(s){$('jobStatus').textContent=s;}
function clock(seconds){if(!Number.isFinite(seconds)||seconds<0)return '—';const m=Math.round(seconds/60);return Math.floor(m/60)+' h '+(m%60)+' min';}
async function refresh(){catalog=await transaction('readonly',(s,ok)=>{const r=s.getAll();r.onsuccess=()=>ok(r.result);});catalog.sort((a,b)=>b.updated-a.updated);render();}
async function thumbnail(r){
 const w=480,h=360,c=document.createElement('canvas');c.width=w;c.height=h;const ctx=c.getContext('2d');
 const view={az:-1.05,el:.42,zoom:1,panX:0,panY:0,part:true,aux:'hidden',tight:true},pos=PrintLabSim.positionAt(r,r.seconds),color=[220,223,227];
 let worker;
 try{
  const pixels=await new Promise((resolve,reject)=>{worker=new Worker(new URL('sim-studio-worker.js',document.baseURI));const timeout=setTimeout(()=>reject(Error('Vista 3D no disponible')),45000);worker.onerror=e=>{clearTimeout(timeout);reject(e);};worker.onmessage=({data})=>{clearTimeout(timeout);if(data.pixels)resolve(data.pixels);else reject(Error(data.error||'Vista 3D no disponible'));};worker.postMessage({type:'data',result:{data:r.data,roles:r.roles,count:r.count,min:r.min,max:r.max,partMin:r.partMin,partMax:r.partMax}});worker.postMessage({type:'render',id:1,epoch:1,pos,view,width:w,height:h,color});});
  ctx.putImageData(new ImageData(pixels,w,h),0,0);return c.toDataURL('image/png');
 }catch(e){return null;}finally{worker?.terminate();}
}
let rebuilding=false;
async function rebuildThumbnails(){
 if(rebuilding)return;rebuilding=true;
 try{for(const j of catalog.filter(j=>!j.archived&&j.thumbnailVersion!==2)){
  let worker;try{
   const r=await new Promise((resolve,reject)=>{worker=new Worker(new URL('gcode-sim-worker-v44.js',document.baseURI));const timeout=setTimeout(()=>reject(Error('Temps esgotat')),60000);worker.onmessage=({data})=>{clearTimeout(timeout);data.result?resolve(data.result):reject(Error(data.error));};worker.onerror=e=>{clearTimeout(timeout);reject(e);};worker.postMessage({file:j.file});});
   const image=await thumbnail(r);if(image){await change(j.id,old=>({...old,thumbnail:image,thumbnailVersion:2}));await refresh();}
  }catch(e){console.warn('Miniatura 3D:',e);}finally{worker?.terminate();}
 }}finally{rebuilding=false;}
}
function openJob(j){const file=new File([j.file],j.name,{type:'text/plain'});document.dispatchEvent(new CustomEvent('printlab:simulate-gcode',{detail:file}));document.dispatchEvent(new CustomEvent('printlab:review-gcode',{detail:file}));window.PrintLabScreens?.open('home','printerDashboard');}
function renderHomeJobs(){const recent=$('homeRecent');if(!recent)return;let host=$('homeGcodePieces');if(!host){host=document.createElement('div');host.id='homeGcodePieces';host.className='home-recent';recent.after(host);}host.replaceChildren();for(const j of catalog.filter(j=>!j.archived)){const b=document.createElement('button');b.type='button';b.className='recent-piece';b.onclick=()=>{const dialog=document.createElement('dialog');dialog.style.cssText='max-width:min(90vw,420px);width:100%;padding:20px;border:1px solid #56788a;border-radius:16px;background:#102733;color:#fff';const title=document.createElement('h3');title.textContent=j.name;const actions=document.createElement('div');actions.style.cssText='display:grid;gap:10px';const button=(label,fn)=>{const el=document.createElement('button');el.type='button';el.textContent=label;el.style.cssText='padding:12px;border-radius:8px';el.onclick=fn;actions.append(el);return el;};button('Obrir simulació',()=>{dialog.close();openJob(j);});const del=button('Eliminar peça',async()=>{if(!confirm('Eliminar definitivament '+j.name+' de l’historial local?'))return;del.disabled=true;try{await transaction('readwrite',(store,ok)=>{store.delete(j.id);ok(true);});await refresh();status('Fitxer eliminat. Les peces STL i CAD no s’han modificat.');dialog.close();}catch(e){del.disabled=false;alert(e.message);}});del.style.color='#b42318';button('Cancel·lar',()=>dialog.close());dialog.append(title,actions);dialog.addEventListener('close',()=>dialog.remove(),{once:true});document.body.append(dialog);dialog.showModal();};if(j.thumbnail&&j.thumbnailVersion===2){const img=document.createElement('img');img.src=j.thumbnail;img.alt='Vista de '+j.name;img.style.cssText='width:100%;max-width:240px;display:block;border-radius:8px';b.append(img);}const name=document.createElement('strong');name.textContent=j.name.replace(/\.gcode$/i,'');b.append(name);host.append(b);}}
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
 if(!file?.size||file.size>50*1024*1024)return;
 const image=await thumbnail(r);const hash=await crypto.subtle.digest('SHA-256',await PrintLabFiles.read(file)),id=Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');
 await transaction('readwrite',(s,ok,fail)=>{const req=s.getAll();req.onsuccess=()=>{const all=req.result,old=all.find(j=>j.id===id);if(!old&&(all.length>=MAX_FILES||all.reduce((n,j)=>n+j.bytes,0)+file.size>MAX_BYTES))return fail(Error('Historial ple: descarrega els fitxers i elimina els que ja no necessitis. La simulació segueix disponible.'));s.put({id,name:file.name,file,thumbnail:image||old?.thumbnail,thumbnailVersion:image?2:old?.thumbnailVersion,bytes:file.size,updated:Date.now(),seconds:r.seconds,layers:r.layers,material:r.material,archived:old?.archived||false});ok(true);};});
 await refresh();status('G-code desat al dispositiu. Conserva una còpia externa dels fitxers importants.');
}
$('jobSearch').addEventListener('input',render);$('jobArchived').addEventListener('change',render);
window.PrintLabJobs={save:(file,r)=>save(file,r).catch(e=>status('No s’ha desat l’historial: '+e.message))};
refresh().then(rebuildThumbnails).catch(e=>status('Historial local no disponible: '+e.message));
})();
