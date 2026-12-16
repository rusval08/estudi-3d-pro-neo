/* Virtual K2 SE front panel. Local playback only; no printer communication. */
(()=>{'use strict';
const $=id=>document.getElementById(id),{FIELD:F,STRIDE:S,BED,positionAt,parse}=PrintLabSim;
const canvas=$('simCanvas'),ctx=canvas.getContext('2d'),paths=document.createElement('canvas'),pctx=paths.getContext('2d');paths.width=canvas.width;paths.height=canvas.height;
const W=canvas.width,H=canvas.height,controls=['simPlay','simReset','simSpeed','simSeek','simView'];
let result=null,elapsed=0,playing=false,worker=null,loadId=0,last=0,frame=0,drawn=0,zoom=false,filename='',demoMode=false,paintedTime=-1;
function time(v){if(!Number.isFinite(v))return '—';v=Math.max(0,Math.round(v));const h=Math.floor(v/3600),m=Math.floor(v%3600/60),s=v%60;return h?h+' h '+String(m).padStart(2,'0')+' min':m+' min '+String(s).padStart(2,'0')+' s';}
function num(v,dec=0,suffix=''){return Number.isFinite(v)?v.toLocaleString('ca-ES',{maximumFractionDigits:dec})+suffix:'—';}
function proj(x,y,z){
  if(zoom&&result){const middle=result.min.map((v,i)=>(v+result.max[i])/2),extent=result.max.map((v,i)=>Math.max(1,v-result.min[i]));const scale=Math.min(440/(extent[0]+extent[1]*.45),385/(extent[2]+extent[1]*.43+extent[0]*.15),6.5);x-=middle[0];y-=middle[1];z-=middle[2];return[W*.5+(x-y*.45)*scale,H*.52+(.16*x+.42*y-z)*scale];}
  const scale=1.38;return[W*.50+(x-110-(y-107.5)*.49)*scale,H*.75+(.15*(x-110)+.39*(y-107.5)-z)*scale];
}
function stroke3(context,a,b,color,width=1){const p=proj(...a),q=proj(...b);context.strokeStyle=color;context.lineWidth=width;context.beginPath();context.moveTo(...p);context.lineTo(...q);context.stroke();}
function face(points,color,border){ctx.beginPath();points.map(p=>proj(...p)).forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));ctx.closePath();ctx.fillStyle=color;ctx.fill();if(border){ctx.lineWidth=1.5;ctx.strokeStyle=border;ctx.stroke();}}
function prism(x,y,z,w,d,h,colors){const a=[x,y,z],b=[x+w,y,z],c=[x+w,y+d,z],d0=[x,y+d,z],A=[x,y,z+h],B=[x+w,y,z+h],C=[x+w,y+d,z+h],D=[x,y+d,z+h];face([d0,c,C,D],colors[1],'#193245');face([a,d0,D,A],colors[0],'#193245');face([a,b,B,A],colors[1],'#193245');face([A,B,C,D],colors[2],'#355268');}
function resetPaths(){pctx.clearRect(0,0,W,H);drawn=0;paintedTime=-1;}
function pathSegment(context,i,f=1){const a=i*S,data=result.data;if(!data[a+F.deposit]||f<=0)return;const x=data[a],y=data[a+1],z=data[a+2],x1=x+(data[a+3]-x)*f,y1=y+(data[a+4]-y)*f,z1=z+(data[a+5]-z)*f;const shade=Math.min(1,Math.max(0,data[a+5]/BED[2]));context.lineCap='round';stroke3(context,[x,y,z],[x1,y1,z1],zoom?'#164e6b':'#173e58',zoom?3.5:2.0);stroke3(context,[x,y,z],[x1,y1,z1],`rgb(${75+Math.round(shade*105)},${175+Math.round(shade*48)},235)`,zoom?2.5:1.35);}
function scene(pos){
  const bg=ctx.createLinearGradient(0,0,W,H);bg.addColorStop(0,'#1d3b51');bg.addColorStop(.55,'#0a1c2a');bg.addColorStop(1,'#07131d');ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
  if(!zoom){
    const top=263,lo=-13,x1=233,y1=-14,y2=230;
    prism(-19,-20,-24,258,255,15,['#1d2630','#293948','#435260']);
    const posts=[[-13,y1],[-13,y2],[x1,y1],[x1,y2]];
    for(const [x,y] of posts.slice(0,3))prism(x-3,y-3,lo,7,7,top-lo,['#243844','#101c26','#607383']);
    for(const [a,b] of [[[x1,y1,top],[-13,y1,top]],[[-13,y1,top],[-13,y2,top]],[[x1,y1,top],[x1,y2,top]],[[-13,y2,top],[x1,y2,top]]]){stroke3(ctx,a,b,'#657889',7);stroke3(ctx,a,b,'#293b49',3);}
    prism(-3,-3,-5,226,221,5,['#314551','#172731','#354b59']);
    face([[0,0,0],[220,0,0],[220,215,0],[0,215,0]],'#263e4d','#82929d');
    for(let i=0;i<=220;i+=20)stroke3(ctx,[i,0,0],[i,215,0],'#718a9a44',.8);
    for(let i=0;i<=215;i+=20)stroke3(ctx,[0,i,0],[220,i,0],'#718a9a44',.8);
    prism(152,217,-18,65,21,17,['#12232d','#192c39','#3c5a6e']);
    const screen=proj(185,228,-.5);ctx.fillStyle='#63ccf5';ctx.font='bold 11px system-ui';ctx.textAlign='center';ctx.fillText('K2 SE',...screen);
  }
  ctx.drawImage(paths,0,0);
  if(result&&pos&&elapsed>0)pathSegment(ctx,pos.index,pos.f);
  if(!zoom){
    const p=pos||{x:110,y:107,z:210};const y=Math.max(0,Math.min(215,p.y)),x=Math.max(0,Math.min(220,p.x)),z=Math.max(0,Math.min(245,p.z));
    // Rail, carriage and nozzle follow the interpreted XYZ coordinates.
    stroke3(ctx,[-10,y,z+22],[230,y,z+22],'#617384',8);stroke3(ctx,[-10,y,z+22],[230,y,z+22],'#253a4a',4);
    prism(x-8,y-7,z+5,16,14,24,['#1c2d39','#101b24','#637888']);
    const head=proj(x,y,z);ctx.beginPath();ctx.arc(...head,3.8,0,Math.PI*2);ctx.fillStyle=playing?'#58e9ff':'#9cd4e8';ctx.shadowColor='#24baff';ctx.shadowBlur=10;ctx.fill();ctx.shadowBlur=0;
    prism(230,227,-13,7,7,276,['#283b48','#15252f','#687b8a']);
  }else if(pos){const p=proj(pos.x,pos.y,pos.z);ctx.beginPath();ctx.arc(...p,4,0,Math.PI*2);ctx.fillStyle='#fff0b0';ctx.fill();}
  ctx.fillStyle='#9dc4d8';ctx.font='600 15px system-ui';ctx.textAlign='left';ctx.fillText(zoom?'VISTA DE PEÇA':'CREALITY K2 SE · VIRTUAL',18,29);ctx.font='12px system-ui';ctx.fillText('Visualització del G-code · no és vídeo real',18,H-18);
}
function metrics(pos){const running=Boolean(result),pct=running?Math.min(100,elapsed/result.seconds*100):0;$('simProgress').value=pct;$('simPercent').textContent=running?num(pct,1,'%'):'—';$('simElapsed').textContent=running?time(elapsed):'—';$('simRemaining').textContent=running?time(result.seconds-elapsed):'—';$('simTotal').textContent=running?time(result.seconds):'—';$('simLayer').textContent=running?`${pos.layer} / ${result.layers}`:'—';$('simNozzle').textContent=pos?num(pos.nozzle,0,' °C'):'—';$('simBed').textContent=pos?num(pos.bed,0,' °C'):'—';$('simMaterial').textContent=result?.material||'No indicat';$('simFilament').textContent=pos?`${num(pos.filament/1000,2,' m')} / ${num(result.filament/1000,2,' m')}`:'—';$('simXYZ').textContent=pos?`${num(pos.x,1)} · ${num(pos.y,1)} · ${num(pos.z,2)} mm`:'—';$('simSpeedRead').textContent=pos?num(pos.speed,0,' mm/s'):'—';$('simFan').textContent=pos?num(pos.fan,0,'%'):'—';$('simSeek').value=running?elapsed/result.seconds*1000:0;$('simState').textContent=!running?'Sense G-code':elapsed>=result.seconds?'Simulació acabada':playing?'Simulant':'Pausa';$('simPlay').textContent=playing?'Pausa':elapsed>=result?.seconds?'Repetir':'Reproduir';}
function paint(){let pos=result?positionAt(result,elapsed):null;if(pos){if(pos.index<drawn)resetPaths();let done=0;while(drawn<pos.index&&done++<14000){pathSegment(pctx,drawn);drawn++;}if(drawn<pos.index){frame=requestAnimationFrame(tick);scene(null);return;}paintedTime=elapsed;}scene(pos);metrics(pos);}
function tick(now){frame=0;if(!result)return;if(playing){if(last)elapsed=Math.min(result.seconds,elapsed+Math.min(.2,(now-last)/1000)*Number($('simSpeed').value));last=now;if(elapsed>=result.seconds)playing=false;}paint();if(playing&&!frame)frame=requestAnimationFrame(tick);}
function schedule(){if(frame)cancelAnimationFrame(frame);frame=requestAnimationFrame(tick);}
function pause(){playing=false;last=0;if(frame)cancelAnimationFrame(frame);frame=0;}
function setResult(r,name,isDemo){$('simTools').open=true;pause();result=r;filename=name;demoMode=isDemo;elapsed=0;zoom=false;$('simView').textContent='Veure peça';resetPaths();controls.forEach(id=>$(id).disabled=false);$('simFilename').textContent=name;$('simNotice').textContent=`${isDemo?'Demostració de trajectòria. ':''}${r.timeSource==='laminador'?'Temps total declarat pel laminador; distribució orientativa per moviment.':'Temps calculat a partir de longituds i velocitats; no inclou acceleració, escalfament ni altres esperes.'}${r.waits?' Hi ha ordres d’espera o homing no reproduïdes.':''}${r.unsupported.length?' Ordres no simulades: '+r.unsupported.join(', ')+'.':''}${r.outside?' Hi ha deposició fora del volum del perfil. Revisa el fitxer.':''} No és una validació per imprimir.`;$('simNotice').classList.toggle('warn',Boolean(r.outside||r.unsupported.length));paint();}
function fail(err){pause();result=null;resetPaths();controls.forEach(id=>$(id).disabled=true);$('simFilename').textContent='No s’ha carregat cap G-code';$('simNotice').textContent=err;$('simNotice').classList.add('warn');scene(null);metrics(null);}
function load(file){if(!file)return;const id=++loadId;pause();if(worker){worker.terminate();worker=null;}result=null;resetPaths();controls.forEach(id=>$(id).disabled=true);scene(null);metrics(null);$('simFilename').textContent=file.name;$('simNotice').textContent='Llegint moviments del G-code…';try{worker=new Worker(new URL('gcode-sim-worker.js',document.baseURI));const w=worker;w.onmessage=({data})=>{w.terminate();if(id!==loadId)return;worker=null;if(data.error)fail(data.error);else setResult(data.result,file.name,false);};w.onerror=()=>{w.terminate();if(id===loadId){worker=null;fail('No s’ha pogut obrir el simulador local. Torna a obrir l’aplicació.');}};w.postMessage({file});}catch(e){fail(e.message);}}
function demo(){loadId++;if(worker){worker.terminate();worker=null;}const lines=['; Demo virtual, no executar en una impressora','; filament_type = PLA','G90','M83','M104 S205','M140 S60','G1 X92 Y88 Z0.2 F3600'];for(let l=0;l<25;l++){const z=.2+l*.24,w=36-l*.65,x=110-w/2,y=107.5-w/2;lines.push(`G1 Z${z.toFixed(2)} F600`,`G1 X${x.toFixed(3)} Y${y.toFixed(3)} F3600`);for(let p=0;p<2;p++){const xx=x+p*.5,yy=y+p*.5,ww=w-p;lines.push(`G1 X${xx.toFixed(3)} Y${yy.toFixed(3)} F3600`,`G1 X${(xx+ww).toFixed(3)} E${(ww*.04).toFixed(4)} F1800`,`G1 Y${(yy+ww).toFixed(3)} E${(ww*.04).toFixed(4)}`,`G1 X${xx.toFixed(3)} E${(ww*.04).toFixed(4)}`,`G1 Y${yy.toFixed(3)} E${(ww*.04).toFixed(4)}`);}}setResult(parse(lines.join('\n')),'Demostració · peça de prova',true);$('simSpeed').value='30';playing=true;schedule();}
$('simFile').addEventListener('change',e=>{const file=e.target.files[0];if(file){load(file);document.dispatchEvent(new CustomEvent('printlab:review-gcode',{detail:file}));}e.target.value='';});
document.addEventListener('printlab:simulate-gcode',e=>{load(e.detail);});
$('simDemo').addEventListener('click',demo);$('simPlay').addEventListener('click',()=>{if(!result)return;if(playing){pause();paint();return;}if(elapsed>=result.seconds){elapsed=0;resetPaths();}playing=true;last=0;schedule();});$('simReset').addEventListener('click',()=>{pause();elapsed=0;resetPaths();paint();});$('simSeek').addEventListener('input',()=>{if(!result)return;pause();elapsed=Number($('simSeek').value)/1000*result.seconds;paint();});$('simView').addEventListener('click',()=>{if(!result)return;zoom=!zoom;$('simView').textContent=zoom?'Veure màquina':'Veure peça';resetPaths();paint();});
// Stop advancing while the app is backgrounded; resume only on user action.
document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing){pause();paint();}});scene(null);metrics(null);
})();
