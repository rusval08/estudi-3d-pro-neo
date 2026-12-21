(()=>{'use strict';
const $=id=>document.getElementById(id),S=PrintLabSlice,canvas=$('sliceCanvas'),ctx=canvas.getContext('2d');
let worker=null,loadToken=0,request=0,meta=null,notes=[],buffer=null,name='',source='',detail=0,rec=null,layerTimer=null,stale=false;
const fmt=v=>Number(v.toFixed(2)).toLocaleString('ca-ES');
function status(msg,warn=false){$('sliceStatus').textContent=msg;$('sliceStatus').classList.toggle('warn',warn);}
function clear(){worker?.terminate();worker=null;meta=null;buffer=null;rec=null;stale=false;resetRemote();clearTimeout(layerTimer);request++;$('sliceResults').hidden=true;$('sliceReport').disabled=true;$('sliceLayer').disabled=true;}
function focusPanel(){window.PrintLabView?.exit();if(window.PrintLabScreens)window.PrintLabScreens.open('print','slicePanel');else $('slicePanel').scrollIntoView({behavior:'smooth',block:'start'});}
function getSettings(){return{nozzle:Number($('sliceNozzle').value),purpose:$('slicePurpose').value,material:$('sliceMaterial').value,detail};}
function fitLabel(){const [x,y,z]=meta.dims;return x<=220.00001&&y<=215.00001&&z<=245.00001?'Dins del volum':y<=220.00001&&x<=215.00001&&z<=245.00001?'Cal girar XY':'Fora del volum';}
function draw(result){const w=canvas.width,h=canvas.height;ctx.fillStyle='#071827';ctx.fillRect(0,0,w,h);if(!meta)return;const [dx,dy]=meta.dims,scale=Math.min((w-70)/dx,(h-70)/dy),ox=(w-dx*scale)/2,oy=(h-dy*scale)/2;
 ctx.strokeStyle='#234459';ctx.lineWidth=1;const step=Math.max(1,Math.ceil(Math.max(dx,dy)/12/5)*5);
 for(let x=0;x<=dx;x+=step){ctx.beginPath();ctx.moveTo(ox+x*scale,oy);ctx.lineTo(ox+x*scale,oy+dy*scale);ctx.stroke();}
 for(let y=0;y<=dy;y+=step){ctx.beginPath();ctx.moveTo(ox,oy+y*scale);ctx.lineTo(ox+dx*scale,oy+y*scale);ctx.stroke();}
 ctx.strokeStyle='#54758b';ctx.strokeRect(ox,oy,dx*scale,dy*scale);
 ctx.fillStyle='#c2dfed';ctx.font='14px system-ui';ctx.textAlign='center';ctx.fillText(fmt(dx)+' mm',w/2,oy-9);
 ctx.save();ctx.translate(ox-10,h/2);ctx.rotate(-Math.PI/2);ctx.fillText(fmt(dy)+' mm',0,0);ctx.restore();
 if(!result){ctx.fillStyle='#a9bfce';ctx.fillText('Selecciona el broquet instal·lat',w/2,h/2);return;}
 const a=result.lines;ctx.strokeStyle='#60dbf9';ctx.lineWidth=1.8;ctx.lineCap='round';ctx.beginPath();for(let i=0;i<a.length;i+=4){ctx.moveTo(ox+a[i]*scale,oy+a[i+1]*scale);ctx.lineTo(ox+a[i+2]*scale,oy+a[i+3]*scale);}ctx.stroke();ctx.fillStyle='#a9bfce';ctx.textAlign='left';ctx.fillText('X →  Y ↓  · Z '+fmt(result.z)+' mm',12,h-10);
 $('sliceSectionInfo').textContent='Tall geomètric a Z '+fmt(result.z)+' mm · '+result.total.toLocaleString('ca-ES')+' segments'+(result.truncated?' · vista parcial (malla densa)':'')+'. No és una trajectòria d’extrusió.';
}
function setLayer(index){if(!rec||stale)return;index=Math.max(1,Math.min(rec.layers,Math.round(index)));$('sliceLayer').value=index;$('sliceLayerRead').textContent=index+' / '+rec.layers;clearTimeout(layerTimer);const id=++request;layerTimer=setTimeout(()=>worker?.postMessage({type:'section',request:id,index,height:rec.height}),70);}
function render(){
 if(!meta||stale)return;resetRemote();$('sliceResults').hidden=false;$('sliceName').textContent=name;$('sliceFit').textContent=fitLabel();$('sliceFit').classList.toggle('warn',fitLabel()!=='Dins del volum');$('sliceDims').textContent=meta.dims.map(fmt).join(' × ')+' mm · '+meta.triangles.toLocaleString('ca-ES')+' triangles · captura de la geometria';
 const advice=$('sliceAdvice'),warnings=$('sliceWarnings');advice.replaceChildren();warnings.replaceChildren();rec=null;clearTimeout(layerTimer);request++;
 const ready=!!$('sliceNozzle').value;
 for(const id of ['sliceLayer','sliceFirst','slicePrev','sliceNext','sliceLast','sliceReport'])$(id).disabled=!ready;
 $('sliceSTL').disabled=false;
 if(!ready){$('sliceLayerRead').textContent='—';sectionWait();status('Geometria analitzada. Confirma el diàmetre del broquet instal·lat.');draw();return;}
 function sectionWait(){$('sliceSectionInfo').textContent='Contorns geomètrics, no trajectòries ni farciment.';}
 try{rec=S.recommend(meta,getSettings());}catch(e){status(e.message,true);return;}
 const labels={balanced:'Equilibrat',detail:'Detall fi',functional:'Funcional',draft:'Prototip ràpid'};
 const rows=[['Impressora','Creality K2 SE · 220 × 215 × 245 mm'],['Procés',labels[rec.profile]],['Alçada de capa',fmt(rec.height)+' mm'],['Capes estimades',rec.layers.toLocaleString('ca-ES')],['Perímetres suggerits',String(rec.wall)],['Farciment suggerit',rec.infill+' %'],['Material / broquet',rec.material+' · '+fmt(rec.nozzle)+' mm'],['Suports',meta.down>Math.max(.05,meta.area*.0001)?'Revisar voladissos i ponts':'Sense senyal geomètric evident; verificar'],['Adhesió',meta.base<Math.max(1,meta.dims[0]*meta.dims[1]*.15)||meta.dims[2]>Math.min(meta.dims[0],meta.dims[1])*2?'Revisar brim i orientació':'Revisar primera capa']];
 for(const [k,v] of rows){const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=k;dd.textContent=v;advice.append(dt,dd);}
 for(const note of [...notes,...rec.warnings]){const li=document.createElement('li');li.textContent=note;warnings.append(li);}
 $('sliceLayer').max=rec.layers;setLayer(1);status('Perfil orientatiu calculat per a aquesta peça. Confirma la configuració de laminació real.',!rec.fit);
}
function load(input,label,type,d=0){
 focusPanel();clear();name=label||'Peça';source=type;detail=d;status('Analitzant la geometria de '+name+'…');
 const token=++loadToken;
 try{const w=new Worker(new URL('slice-worker.js',document.baseURI));worker=w;
 w.onmessage=({data})=>{if(token!==loadToken||stale)return;if(data.type==='error'){status(data.message,true);if(!meta)clear();return;}if(data.type==='loaded'){meta=data.meta;notes=data.notes;buffer=data.buffer;render();}else if(data.type==='section'&&data.request===request)draw(data.result);};
 w.onerror=()=>{if(token===loadToken){status('Error del motor geomètric local.',true);clear();}};
 w.postMessage({type:'load',...input},input.grid?[input.grid.grid.buffer]:input.buffer?[input.buffer]:[]);
 }catch(e){status(e.message,true);clear();}
}
function invalidate(type){if(source!==type||!worker)return;stale=true;resetRemote('La peça ha canviat. Torna-la a analitzar.');worker.terminate();worker=null;loadToken++;request++;clearTimeout(layerTimer);$('sliceResults').hidden=true;status('La peça activa ha canviat. Torna-la a analitzar per preparar les noves capes.',true);}
function loadCAD(){try{const snapshot=window.PrintLabCADUI.sliceSnapshot();load({grid:snapshot.grid,draft:snapshot.draft},snapshot.name,'cad',snapshot.detail);}catch(e){focusPanel();clear();status(e.message,true);}}
function loadParam(){try{const params=[$('shape').value,...['modelX','modelY','modelZ','modelHole'].map(id=>$(id).valueAsNumber)];if($('exportModel').disabled)throw Error('Corregeix el model simple abans de laminar.');load({params},$('projectName').value.trim()||'Model simple','param',params[0]==='ring'?params[4]:0);}catch(e){focusPanel();clear();status(e.message,true);}}
async function loadSTL(file){if(!file)return;focusPanel();clear();const token=++loadToken;status('Llegint STL…');try{if(file.size>30*1024*1024)throw Error('Màxim 30 MB.');const data=await PrintLabFiles.read(file);if(token!==loadToken)return;load({buffer:data},file.name.replace(/\.stl$/i,''),'stl');}catch(e){if(token===loadToken)status(e.message,true);}}
function download(blob,extension){const safe=name.replace(/[^\p{L}\p{N}._-]+/gu,'-').replace(/^\.+/,'').slice(0,80)||'peca';const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=safe+extension;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
$('sliceCAD').onclick=loadCAD;$('cadSlice').onclick=loadCAD;$('sliceParam').onclick=loadParam;$('paramSlice').onclick=loadParam;$('sliceFile').onchange=e=>{loadSTL(e.target.files[0]);e.target.value='';};
for(const id of ['sliceNozzle','sliceMaterial','slicePurpose'])$(id).onchange=render;
$('sliceLayer').oninput=e=>setLayer(Number(e.target.value));$('sliceFirst').onclick=()=>setLayer(1);$('sliceLast').onclick=()=>setLayer(rec.layers);$('slicePrev').onclick=()=>setLayer(Number($('sliceLayer').value)-1);$('sliceNext').onclick=()=>setLayer(Number($('sliceLayer').value)+1);
$('sliceSTL').onclick=()=>{if(buffer&&!stale)download(new Blob([buffer],{type:'model/stl'}),'.stl');};
$('sliceReport').onclick=()=>{if(!rec||stale)return;const content=['PRINTLAB PRO — Recomanació orientativa, no és un perfil importable ni G-code',name,'Dimensions: '+meta.dims.map(fmt).join(' × ')+' mm',...Array.from($('sliceAdvice').children).reduce((a,e,i)=>{if(i%2===0)a.push(e.textContent);else a[a.length-1]+=': '+e.textContent;return a;},[]),...notes,...rec.warnings,'Verifica el perfil oficial i les trajectòries a Creality Print.'].join('\n');download(new Blob([content],{type:'text/plain;charset=utf-8'}),'-laminacio.txt');};
for(const id of ['shape','modelX','modelY','modelZ','modelHole','projectName'])$(id).addEventListener('input',()=>invalidate('param'));

let remoteController=null,remoteVersion=0,remoteFile=null;
function realSettings(){return{nozzle:Number($('sliceNozzle').value),material:$('sliceMaterial').value+($('realSliceDensity').value==='solid'&&['PLA','PETG'].includes($('sliceMaterial').value)?'_SOLID':''),support:$('realSliceSupports').value==='1',confirmed:$('realSliceConfirm').checked};}
function remoteStatus(message,warn=false){$('realSliceStatus').textContent=message;$('realSliceStatus').style.color=warn?'#ffd39e':'';}
function resetRemote(message){remoteVersion++;remoteController?.abort();remoteController=null;remoteFile=null;$('realSliceResult').hidden=true;$('realSliceConfirm').checked=false;$('realSliceReviewed').checked=false;$('realSliceDownload').disabled=true;$('realSliceStop').hidden=true;refreshRemote(message);}
function refreshRemote(message){const s=realSettings(),reason=PrintLabRemote.eligibility(stale?null:meta,s);$('realSliceGenerate').disabled=!!reason||!!remoteController||!buffer;if(message||(!remoteController&&!remoteFile))remoteStatus(message||reason||'Preparat per generar G-code amb el perfil de la K2 SE.');}
function parseRemote(text,signal){return new Promise((resolve,reject)=>{let w;const abort=()=>{w?.terminate();reject(Error('Seguiment aturat.'));};if(signal.aborted)return abort();signal.addEventListener('abort',abort,{once:true});try{w=new Worker(new URL('gcode-sim-worker.js',document.baseURI));const end=(fn,v)=>{w.terminate();signal.removeEventListener('abort',abort);fn(v);};w.onmessage=({data})=>data.error?end(reject,Error(data.error)):end(resolve,data.result);w.onerror=()=>end(reject,Error('Error del comprovador de trajectòries.'));w.postMessage({source:text});}catch(e){signal.removeEventListener('abort',abort);reject(e);}});}
function showRemote(info,parsed,settings){const metrics=$('realSliceMetrics');metrics.replaceChildren();let minutes=Math.ceil(parsed.seconds/60),time=(minutes>=60?Math.floor(minutes/60)+' h ':'')+(minutes%60)+' min';for(const [k,v] of [['Perfil','K2 SE · '+settings.material+' · 0,4 mm'],['Capes de la trajectòria',String(parsed.layers)],['Temps estimat',time+' ('+parsed.timeSource+')'],['Filament estimat',fmt(parsed.filament/1000)+' m'],['Mida del fitxer',fmt(remoteFile.size/1024)+' KB']]){const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=k;dd.textContent=v;metrics.append(dt,dd);}$('realSliceWarnings').textContent='G-code rebut sense modificar. Seqüència d’inici/final i deposició comprovades. '+(parsed.previewSampled?'Vista simplificada per al mòbil; '+parsed.totalSegments.toLocaleString('ca-ES')+' trajectòries analitzades. ':'')+(parsed.unsupported.length?'El simulador no representa totes les macros/ordres: '+parsed.unsupported.join(', ')+'. ':'')+'Revisa el perfil i les trajectòries; les estimacions no garanteixen el resultat físic.';$('realSliceResult').hidden=false;}
async function generateRemote(){
 const settings=realSettings(),reason=PrintLabRemote.eligibility(stale?null:meta,settings);if(reason||!buffer){remoteStatus(reason||'Carrega un STL.',true);return;}if(remoteController)return;
 const token=++remoteVersion,controller=new AbortController();remoteController=controller;remoteFile=null;$('realSliceResult').hidden=true;$('realSliceReviewed').checked=false;$('realSliceDownload').disabled=true;$('realSliceStop').hidden=false;refreshRemote();
 try{
  const bytes=PrintLabRemote.binarySTL(buffer,PrintLabSlice.parse);
  const raw=await PrintLabRemote.generate(bytes,{...settings,signal:controller.signal,notify:t=>{if(token===remoteVersion)remoteStatus(t);}});
  if(token!==remoteVersion)return;remoteStatus('G-code rebut. Comprovant el perfil i les trajectòries…');
  const checked=PrintLabRemote.checkText(raw),parsed=PrintLabRemote.verifySimulation(await parseRemote(checked.text,controller.signal));if(token!==remoteVersion)return;
  const safe=name.replace(/[^\p{L}\p{N}._-]+/gu,'-').replace(/^\.+/,'').slice(0,70)||'peca';
  remoteFile=new File([raw],safe+'-K2-SE-'+settings.material+'.gcode',{type:'application/octet-stream'});showRemote(checked,parsed,settings);remoteStatus('G-code generat. Obre el simulador i revisa’l abans de descarregar.');
 }catch(e){if(token===remoteVersion)remoteStatus('No s’ha generat G-code: '+e.message,true);}
 finally{if(token===remoteVersion){remoteController=null;$('realSliceStop').hidden=true;$('realSliceGenerate').disabled=!!PrintLabRemote.eligibility(stale?null:meta,realSettings())||!buffer;}}
}
$('realSliceConfirm').onchange=()=>{if(!$('realSliceConfirm').checked&&remoteFile)resetRemote('Confirma novament la peça abans de generar.');else refreshRemote();};$('realSliceSupports').onchange=()=>resetRemote('Configuració de suports modificada. Confirma la peça de nou.');$('realSliceDensity').onchange=()=>resetRemote('Perfil de procés modificat. Confirma la peça de nou.');
$('realSliceGenerate').onclick=generateRemote;
$('realSliceStop').onclick=()=>{resetRemote('Seguiment aturat. Si s’havia iniciat la laminació, el treball del servidor pot continuar.');};
$('realSliceTest').onclick=()=>{if(remoteController)return;$('sliceNozzle').value='0.4';$('sliceMaterial').value='PLA';$('realSliceSupports').value='0';$('realSliceDensity').value='standard';load({params:['box',10,10,10,0]},'PROVA-CUB10','test');};
$('realSliceReviewed').onchange=()=>{$('realSliceDownload').disabled=!remoteFile||!$('realSliceReviewed').checked||remoteController!==null;};
$('realSliceDownload').onclick=()=>{if(remoteFile&&$('realSliceReviewed').checked)download(remoteFile,'-K2-SE-'+realSettings().material+'.gcode');};
$('realSliceSim').onclick=()=>{if(!remoteFile)return;window.PrintLabScreens?.open('home','printerDashboard');document.dispatchEvent(new CustomEvent('printlab:simulate-gcode',{detail:remoteFile}));document.dispatchEvent(new CustomEvent('printlab:review-gcode',{detail:remoteFile}));};
refreshRemote();

window.PrintLabSlicer={loadCAD,loadParam,loadSTL,invalidate};
})();
