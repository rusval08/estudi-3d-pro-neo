/* Virtual K2 SE front panel. Local playback only; no printer communication. */
(()=>{'use strict';
const $=id=>document.getElementById(id),{FIELD:F,STRIDE:S,BED,positionAt,parse}=PrintLabSim;
const canvas=$('simCanvas'),ctx=canvas.getContext('2d'),controls=['simPlay','simReset','simSpeed','simSeek','simView','simFinish'];
let photoMode=false,photoAvailable=true,glStudio=null;
let result=null,elapsed=0,playing=false,worker=null,loadId=0,last=0,frame=0,filename='',demoMode=false,loadedFile=null;
const view={az:-1.25,el:.10,zoom:1,panX:0,panY:0,part:false,aux:'ghost'},colors={cyan:[67,195,220],white:[220,223,227],graphite:[99,108,119],orange:[227,137,68],green:[94,186,133]};
let studio=null,busy=false,pending=null,epoch=0,serial=0,color=colors.cyan,pan=false,immersive=false,previousScroll=0,fullPlaceholder=null,fullFallback=false;const pointers=new Map();
function makeStudio(){try{const w=new Worker(new URL('sim-studio-worker.js',document.baseURI));w.onmessage=({data})=>{busy=false;if(data.epoch===epoch){if(data.pixels){const size=lastSize;ctx.putImageData(new ImageData(data.pixels,size[0],size[1]),0,0);}else if(data.error)$('simViewStatus').textContent=data.error;}if(pending){const p=pending;pending=null;renderFrame(p);}};w.onerror=()=>{w.terminate();studio=null;busy=false;const p=pending;pending=null;if(p)renderFrame(p);};studio=w;}catch{studio=null;}}
let lastSize=[canvas.width,canvas.height];
try{const gpuCanvas=document.createElement('canvas');glStudio=new PrintLabStudioGL.Studio(gpuCanvas,PrintLabStudio);}catch(e){console.info("Motor gràfic local de reserva:",e.message);glStudio=null;}
if(!glStudio)makeStudio();
function resetPaths(){/* Geometry and its rendered frames are derived from the source G-code. */}
function setStudioData(){epoch++;pending=null;if(studio)studio.postMessage({type:'data',result:result?{data:result.data,roles:result.roles,count:result.count,min:result.min,max:result.max,partMin:result.partMin,partMax:result.partMax}:null});}
function resetCamera(part=view.part){Object.assign(view,{az:-1.25,el:.10,zoom:1,panX:0,panY:0,part});$('simOrientation').value='perspective';}
function renderFrame(p){const w=p.width,h=p.height;if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}lastSize=[w,h];if(glStudio){try{glStudio.render(result,p.pos,p.view,w,h,p.color);ctx.clearRect(0,0,w,h);ctx.drawImage(glStudio.canvas,0,0);return;}catch(e){console.warn('Visor WebGL: motor local de reserva',e.message);glStudio=null;makeStudio();if(studio)studio.postMessage({type:'data',result:result?{data:result.data,roles:result.roles,count:result.count,min:result.min,max:result.max,partMin:result.partMin,partMax:result.partMax}:null});$('simRepresentationLabel').textContent='MODEL 3D VIRTUAL';}}if(studio){busy=true;studio.postMessage(p);}else{try{const r=PrintLabStudio.render(result,p.pos,p.view,w,h,p.color);ctx.putImageData(new ImageData(r.pixels,w,h),0,0);}catch(e){$('simViewStatus').textContent=e.message;}}}
function scene(pos){if(photoMode||!canvas.clientWidth)return;let w,h;if(immersive){const cw=canvas.clientWidth,ch=canvas.clientHeight;if(!cw||!ch)return;const dpr=Math.min(devicePixelRatio||1,playing?(glStudio?1.5:1.15):2.1,(playing?(glStudio?1300:1000):1800)/Math.max(cw,ch),Math.sqrt((playing?(glStudio?850000:600000):1550000)/(cw*ch)));w=Math.max(1,Math.round(cw*dpr));h=Math.max(1,Math.round(ch*dpr));}else{w=Math.max(300,Math.min(680,Math.round(canvas.clientWidth*Math.min(devicePixelRatio||1,1.5))));h=Math.round(w*1.04);}const req={type:'render',id:++serial,epoch,pos,view:{...view,tight:immersive},width:w,height:h,color};if(studio&&busy){pending=req;return;}renderFrame(req);}
function redraw(){scene(result?positionAt(result,elapsed):null);}
function time(v){if(!Number.isFinite(v))return '—';v=Math.max(0,Math.round(v));const h=Math.floor(v/3600),m=Math.floor(v%3600/60),s=v%60;return h?h+' h '+String(m).padStart(2,'0')+' min':m+' min '+String(s).padStart(2,'0')+' s';}
function num(v,dec=0,suffix=''){return Number.isFinite(v)?v.toLocaleString('ca-ES',{maximumFractionDigits:dec})+suffix:'—';}
function metrics(pos){const running=Boolean(result),pct=running?Math.min(100,elapsed/result.seconds*100):0;$('simProgress').value=pct;$('simPercent').textContent=running?num(pct,1,'%'):'—';$('simElapsed').textContent=running?time(elapsed):'—';$('simRemaining').textContent=running?time(result.seconds-elapsed):'—';$('simTotal').textContent=running?time(result.seconds):'—';$('simLayer').textContent=running?`${pos.layer} / ${result.layers}`:'—';$('simNozzle').textContent=pos?num(pos.nozzle,0,' °C'):'—';$('simBed').textContent=pos?num(pos.bed,0,' °C'):'—';$('simMaterial').textContent=result?.material||'No indicat';$('simFilament').textContent=pos?`${num(pos.filament/1000,2,' m')} / ${num(result.filament/1000,2,' m')}`:'—';$('simXYZ').textContent=pos?`${num(pos.x,1)} · ${num(pos.y,1)} · ${num(pos.z,2)} mm`:'—';$('simSpeedRead').textContent=pos?num(pos.speed,0,' mm/s'):'—';$('simFan').textContent=pos?num(pos.fan,0,'%'):'—';$('simSeek').value=running?elapsed/result.seconds*1000:0;$('simState').textContent=!running?'Sense G-code':elapsed>=result.seconds?'Simulació acabada':playing?'Simulant':'Pausa';$('simPlay').textContent=!running?'Iniciar simulació':playing?'Pausa':elapsed>=result?.seconds?'Repetir':'Reproduir';$('simFullPercent').textContent=$('simPercent').textContent;$('simFullRemaining').textContent=$('simRemaining').textContent;$('simFullLayer').textContent=$('simLayer').textContent;$('simFullSeek').value=$('simSeek').value;$('simFullPlay').textContent=!running?'Iniciar':$('simPlay').textContent;$('simFullPlay').disabled=!running;$('simFullFinish').disabled=!running;$('simFullSeek').disabled=!running;$('simFullSpeed').disabled=!running;$('simFullSpeed').value=$('simSpeed').value;$('simFullDemo').hidden=running;$('simFullDialog').classList.toggle('has-job',running);$('simAux').disabled=!running;}
function paint(){const pos=result?positionAt(result,elapsed):null;scene(pos);metrics(pos);}
function tick(now){frame=0;if(!result)return;if(playing){if(last)elapsed=Math.min(result.seconds,elapsed+Math.min(.2,(now-last)/1000)*Number($('simSpeed').value));last=now;if(elapsed>=result.seconds)playing=false;}paint();if(playing&&!frame)frame=requestAnimationFrame(tick);}
function schedule(){if(frame)cancelAnimationFrame(frame);frame=requestAnimationFrame(tick);}
function pause(){playing=false;last=0;if(frame)cancelAnimationFrame(frame);frame=0;}
function setResult(r,name,isDemo){setPhoto(false);$('simTools').open=true;pause();result=r;filename=name;demoMode=isDemo;elapsed=0;resetCamera(false);setAux('ghost',false);$('simView').textContent='Veure peça';$('simView').setAttribute('aria-pressed','false');setStudioData();$('simExportGcode').disabled=isDemo||!loadedFile;controls.forEach(id=>$(id).disabled=false);$('simFilename').textContent=name;$('simNotice').textContent=`${isDemo?'Demostració de trajectòria. ':''}${r.timeSource==='laminador'?'Temps total declarat pel laminador; distribució orientativa per moviment.':'Temps calculat a partir de longituds i velocitats; no inclou acceleració, escalfament ni altres esperes.'}${r.waits?' Hi ha ordres d’espera o homing no reproduïdes.':''}${r.unsupported.length?' Ordres no simulades: '+r.unsupported.join(', ')+'.':''}${r.outside?' Hi ha deposició fora del volum del perfil. Revisa el fitxer.':''}${r.auxiliaryCount?' Suports i material auxiliar identificats per les etiquetes del laminador.':!r.featureTags&&!isDemo?' Sense etiquetes de tipus: no es poden separar els suports amb certesa.':''} No és una validació per imprimir.`;$('simNotice').classList.toggle('warn',Boolean(r.outside||r.unsupported.length));paint();}
function fail(err){pause();result=null;loadedFile=null;setStudioData();$('simExportGcode').disabled=true;controls.forEach(id=>$(id).disabled=true);$('simFilename').textContent='No s’ha carregat cap G-code';$('simNotice').textContent=err;$('simNotice').classList.add('warn');scene(null);metrics(null);}
async function load(file){if(!file)return;setPhoto(false);const id=++loadId;loadedFile=file;$('simExportGcode').disabled=true;pause();if(worker){worker.terminate();worker=null;}result=null;setStudioData();controls.forEach(id=>$(id).disabled=true);scene(null);metrics(null);$('simFilename').textContent=file.name;$('simNotice').textContent='Llegint moviments del G-code…';try{if(file.size>30*1024*1024)throw Error('Màxim 30 MB de G-code.');const source=await PrintLabFiles.read(file,'text');if(id!==loadId)return;worker=new Worker(new URL('gcode-sim-worker.js',document.baseURI));const w=worker;w.onmessage=({data})=>{w.terminate();if(id!==loadId)return;worker=null;if(data.error)fail(data.error);else{setResult(data.result,file.name,false);window.PrintLabJobs?.save(file,data.result);playing=true;last=0;schedule();}};w.onerror=()=>{w.terminate();if(id===loadId){worker=null;fail('No s’ha pogut obrir el simulador local. Torna a obrir l’aplicació.');}};w.postMessage({source});}catch(e){if(id===loadId)fail('No s’ha pogut obrir '+file.name+': '+e.message);}}
function demo(){loadId++;loadedFile=null;if(worker){worker.terminate();worker=null;}const lines=['; Demo virtual, no executar en una impressora','; filament_type = PLA','G90','M83','M104 S205','M140 S60','G1 X92 Y88 Z0.2 F3600'];for(let l=0;l<25;l++){const z=.2+l*.24,w=36-l*.65,x=110-w/2,y=107.5-w/2;lines.push(`G1 Z${z.toFixed(2)} F600`,`G1 X${x.toFixed(3)} Y${y.toFixed(3)} F3600`);for(let p=0;p<2;p++){const xx=x+p*.5,yy=y+p*.5,ww=w-p;lines.push(`G1 X${xx.toFixed(3)} Y${yy.toFixed(3)} F3600`,`G1 X${(xx+ww).toFixed(3)} E${(ww*.04).toFixed(4)} F1800`,`G1 Y${(yy+ww).toFixed(3)} E${(ww*.04).toFixed(4)}`,`G1 X${xx.toFixed(3)} E${(ww*.04).toFixed(4)}`,`G1 Y${yy.toFixed(3)} E${(ww*.04).toFixed(4)}`);}}setResult(parse(lines.join('\n')),'Demostració · peça de prova',true);$('simSpeed').value='30';playing=true;schedule();}
let pickId=0;
$('simFile').addEventListener('change',async e=>{let file=e.target.files[0];e.target.value='';if(!file)return;const pick=++pickId;$('simNotice').classList.remove('warn');$('simNotice').textContent='Obrint '+file.name+'…';try{let type=await PrintLabFiles.classify(file);if(pick!==pickId)return;if(type==='archive'){file=await PrintLabZip.choose(file,['gcode','stl','backup']);if(pick!==pickId)return;if(!file){$('simNotice').textContent='Obertura cancel·lada.';return;}type=await PrintLabFiles.classify(file);}if(type==='gcode'){load(file);document.dispatchEvent(new CustomEvent('printlab:review-gcode',{detail:file}));}else if(type==='stl'){pause();paint();await window.PrintLabLibrary.saveSTL(file);if(pick!==pickId)return;$('simNotice').textContent='STL desat. Revisa la geometria i genera el G-code amb Creality Print.';await window.PrintLabSlicer.loadSTL(file);}else if(type==='backup'){await window.PrintLabLibrary.importFiles([file]);window.PrintLabScreens?.open('pieces');}else if(type==='archive')throw Error('Descomprimeix el ZIP a Fitxers i selecciona el G-code o STL que conté.');else if(type==='image')throw Error('És una imatge. Obre Disseny → Carregar imatge o plànol.');else throw Error('Format no reconegut. Selecciona un fitxer .gcode o .stl.');}catch(error){if(pick===pickId){$('simNotice').textContent=error.message;$('simNotice').classList.add('warn');}}});

document.addEventListener('printlab:simulate-gcode',e=>{load(e.detail);});
$('simDemo').addEventListener('click',demo);$('simPlay').addEventListener('click',()=>{if(!result)return;setPhoto(false);if(playing){pause();paint();return;}if(elapsed>=result.seconds){elapsed=0;resetPaths();setAux("ghost",false);}playing=true;last=0;schedule();});$('simReset').addEventListener('click',()=>{pause();elapsed=0;resetPaths();paint();});$('simSeek').addEventListener('input',()=>{if(!result)return;setPhoto(false);pause();elapsed=Number($('simSeek').value)/1000*result.seconds;paint();});$('simView').addEventListener('click',()=>{if(!result)return;resetCamera(!view.part);$('simView').textContent=view.part?'Veure màquina':'Veure peça';$('simView').setAttribute('aria-pressed',String(view.part));redraw();});
$('simFinish').addEventListener('click',()=>{if(!result)return;setPhoto(false);pause();elapsed=result.seconds;resetCamera(true);setAux('hidden',false);$('simView').textContent='Veure màquina';$('simView').setAttribute('aria-pressed','true');paint();});
$('simOrientation').addEventListener('change',()=>{const v=$('simOrientation').value;const angles={perspective:[-1.25,.10],front:[-Math.PI/2,0],back:[Math.PI/2,0],right:[0,0],left:[Math.PI,0],top:[-Math.PI/2,1.553],bottom:[-Math.PI/2,-1.553]};[view.az,view.el]=angles[v];view.panX=view.panY=0;redraw();});
const zoomBy=f=>{view.zoom=Math.max(.35,Math.min(8,view.zoom*f));redraw();};
$('simZoomIn').addEventListener('click',()=>zoomBy(1.3));$('simZoomOut').addEventListener('click',()=>zoomBy(1/1.3));$('simCenter').addEventListener('click',()=>{resetCamera();redraw();});
$('simRotateLeft').addEventListener('click',()=>{view.az-=Math.PI/6;redraw();});$('simRotateRight').addEventListener('click',()=>{view.az+=Math.PI/6;redraw();});
$('simPan').addEventListener('click',()=>{pan=!pan;$('simPan').setAttribute('aria-pressed',String(pan));$('simPan').textContent=pan?'Girar':'Desplaçar';});
// Immersive mode uses the SAME canvas, parser, playback and camera state.
// Native modal top layer works on modern iOS; legacy Safari has a fixed overlay fallback.
function cameraTools(show){if(show){setPhoto(false);redraw();}$('simFullDialog').classList.toggle('show-camera',show);$('simFullCameras').setAttribute('aria-expanded',String(show));$('simFullCameras').textContent=show?'Amagar càmera':'Càmera';}
function cleanView(on){$('simFullDialog').classList.toggle('clean-view',on);$('simFullClean').setAttribute('aria-pressed',String(on));$('simFullClean').textContent=on?'Mostrar controls':'Només màquina';if(on)cameraTools(false);requestAnimationFrame(redraw);}
function openFull(){
 if(immersive)return;
 const dialog=$('simFullDialog'),visual=$('simVisual');
 previousScroll=window.scrollY;fullPlaceholder=document.createComment('simVisual home');visual.before(fullPlaceholder);$('simFullHost').append(visual);
 immersive=true;cameraTools(false);cleanView(true);document.documentElement.classList.add('sim-fullscreen-open');document.body.classList.add('sim-fullscreen-open');$('simFull').setAttribute('aria-expanded','true');
 fullFallback=false;try{dialog.showModal();}catch{fullFallback=true;dialog.setAttribute('open','');dialog.setAttribute('aria-modal','true');document.querySelector('main').inert=true;}
 $('simExitFull').focus({preventScroll:true});paint();requestAnimationFrame(redraw);
}
function closeFull(){
 if(!immersive)return;
 immersive=false;const dialog=$('simFullDialog'),visual=$('simVisual');
 cameraTools(false);cleanView(false);if(fullPlaceholder){fullPlaceholder.replaceWith(visual);fullPlaceholder=null;}
 if(fullFallback){dialog.removeAttribute('open');dialog.removeAttribute('aria-modal');document.querySelector('main').inert=false;fullFallback=false;}
 else if(dialog.open)dialog.close();
 document.documentElement.classList.remove('sim-fullscreen-open');document.body.classList.remove('sim-fullscreen-open');$('simFull').setAttribute('aria-expanded','false');
 window.scrollTo(0,previousScroll);if($('simFull').getClientRects().length)$('simFull').focus({preventScroll:true});requestAnimationFrame(redraw);
}
$('simFullClean').addEventListener('click',()=>cleanView(!$('simFullDialog').classList.contains('clean-view')));
$('simFull').addEventListener('click',openFull);$('simExitFull').addEventListener('click',closeFull);
$('simFullDialog').addEventListener('cancel',e=>{e.preventDefault();closeFull();});
$('simFullDialog').addEventListener('close',()=>{if(!$('simFullDialog').open)closeFull();});
document.addEventListener('keydown',e=>{if(immersive&&e.key==='Escape'){e.preventDefault();closeFull();}});
$('simFullCameras').addEventListener('click',()=>cameraTools(!$('simFullDialog').classList.contains('show-camera')));
$('simFullDemo').addEventListener('click',()=>{$('simDemo').click();});
$('simFullPlay').addEventListener('click',()=>{$('simPlay').click();});
$('simFullFinish').addEventListener('click',()=>{$('simFinish').click();});
$('simFullSeek').addEventListener('input',()=>{$('simSeek').value=$('simFullSeek').value;$('simSeek').dispatchEvent(new Event('input'));});
$('simFullSpeed').addEventListener('change',()=>{$('simSpeed').value=$('simFullSpeed').value;});
// Photorealistic illustration and moving G-code model are deliberately distinct.
function setPhoto(on){
 photoMode=Boolean(on&&photoAvailable);
 if(photoMode){pause();cameraTools(false);}
 $('simVisual').classList.toggle('photo-view',photoMode);
 $('simPhotoToggle').textContent=photoMode?'Girar en 3D':'Maqueta';
 $('simPhotoToggle').setAttribute('aria-pressed',String(photoMode));
 $('simRepresentationLabel').textContent=photoMode?'MAQUETA · PEÇA D’EXEMPLE':glStudio?'MODEL 3D · MATERIALS REALISTES':'MODEL 3D · MOTOR LOCAL';
 $('simViewStatus').textContent=photoMode?'Maqueta il·lustrativa · no és la impressió actual':'Arrossega per girar · pessiga per ampliar';
}
$('simPhotoToggle').addEventListener('click',()=>{setPhoto(!photoMode);paint();});
function unavailablePhoto(){photoAvailable=false;$('simPhotoToggle').hidden=true;setPhoto(false);redraw();}
$('simPhoto').addEventListener('error',unavailablePhoto);
if($('simPhoto').complete&&$('simPhoto').naturalWidth===0)unavailablePhoto();
setPhoto(photoMode);
window.PrintLabSimView={exit:closeFull,open:openFull};
$('simColor').addEventListener('change',()=>{color=colors[$('simColor').value]||colors.cyan;redraw();});
function setAux(mode,draw=true){view.aux=['ghost','hidden','solid'].includes(mode)?mode:'ghost';$('simAux').value=view.aux;if(draw){setPhoto(false);redraw();}}
$('simAux').addEventListener('change',()=>setAux($('simAux').value));
function gesture(){const a=[...pointers.values()];if(a.length===1)return{x:a[0].x,y:a[0].y,d:0};if(a.length>1)return{x:(a[0].x+a[1].x)/2,y:(a[0].y+a[1].y)/2,d:Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y)};return null;}
canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});});
canvas.addEventListener('pointermove',e=>{if(!pointers.has(e.pointerId))return;const before=gesture();pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});const after=gesture(),dx=after.x-before.x,dy=after.y-before.y;if(after.d&&before.d){view.zoom=Math.max(.35,Math.min(8,view.zoom*after.d/before.d));view.panX+=dx/canvas.clientWidth;view.panY+=dy/canvas.clientHeight;}else if(pan||e.shiftKey){view.panX+=dx/canvas.clientWidth;view.panY+=dy/canvas.clientHeight;}else{view.az-=dx*.012;view.el=Math.max(-1.553,Math.min(1.553,view.el+dy*.012));}view.panX=Math.max(-2,Math.min(2,view.panX));view.panY=Math.max(-2,Math.min(2,view.panY));redraw();});
for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,e=>pointers.delete(e.pointerId));
canvas.addEventListener('wheel',e=>{e.preventDefault();zoomBy(Math.exp(-e.deltaY*.0015));},{passive:false});
canvas.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','-'].includes(e.key)){e.preventDefault();if(e.key==='+')zoomBy(1.3);else if(e.key==='-')zoomBy(1/1.3);else{if(e.key==='ArrowLeft')view.az-=.2;else if(e.key==='ArrowRight')view.az+=.2;else view.el=Math.max(-1.553,Math.min(1.553,view.el+(e.key==='ArrowUp'?.2:-.2)));redraw();}}});
$('simExportGcode').addEventListener('click',()=>{if(!loadedFile||!result||demoMode)return;const a=document.createElement('a'),u=URL.createObjectURL(loadedFile);a.href=u;a.download=loadedFile.name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000);});
if(typeof ResizeObserver!=='undefined'){const resize=new ResizeObserver(()=>redraw());resize.observe($('simVisual'));resize.observe(canvas.parentElement);}window.addEventListener('resize',redraw);
// Stop advancing while the app is backgrounded; resume only on user action.
document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing){pause();paint();}});scene(null);metrics(null);
})();
