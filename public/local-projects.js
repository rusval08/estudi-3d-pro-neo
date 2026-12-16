'use strict';
(()=>{
  const $=id=>document.getElementById(id);if(!$('savedProject'))return;
  const KEY='printlab-local-pieces-v1';const ids=['shape','modelX','modelY','modelZ','modelHole'];let projects=[];
  const notify=msg=>$('projectStatus').textContent=msg;
  const valid=p=>{try{if(!p||typeof p.id!=='string'||typeof p.name!=='string'||!p.name.trim()||p.name.length>80||!Array.isArray(p.values)||p.values.length!==5)return false;const [shape,x,y,z,hole]=p.values;const stats=meshStats(makeMesh(shape,x,y,z,hole));return stats.closed&&stats.volume>0;}catch{return false;}};
  function read(){try{const data=JSON.parse(localStorage.getItem(KEY)||'[]');if(!Array.isArray(data))throw Error();projects=data.filter(valid).slice(0,100);return true;}catch{notify('No es pot llegir el magatzem local. Conserva els STL exportats.');return false;}}
  function refresh(selected=''){const sel=$('savedProject');sel.replaceChildren(new Option('Cap peça seleccionada',''));for(const p of projects)sel.add(new Option(p.name,p.id));sel.value=selected;$('loadProject').disabled=!sel.value;}
  $('savedProject').addEventListener('change',()=>{$('loadProject').disabled=!$('savedProject').value;});
  $('saveProject').addEventListener('click',()=>{if(!read())return;if(projects.length>=100){notify('Límit de 100 peces locals. Exporta els STL per conservar-los.');return;}const values=ids.map((id,i)=>i===0?$(id).value:$(id).valueAsNumber);const name=$('projectName').value.trim().slice(0,80)||'Peça '+(projects.length+1);const id=globalThis.crypto?.randomUUID?.()||Date.now()+'-'+Math.random().toString(36).slice(2);const p={id,name,values};if(!valid(p)||$('exportModel').disabled){notify('No es pot desar una geometria no vàlida.');return;}const next=[p,...projects];try{localStorage.setItem(KEY,JSON.stringify(next));projects=next;refresh(id);notify('Peça desada al dispositiu: '+name+'.');}catch{notify('No s’ha pogut desar. Exporta l’STL per no perdre la peça.');}});
  $('loadProject').addEventListener('click',()=>{const p=projects.find(x=>x.id===$('savedProject').value);if(!p||!valid(p)){notify('Peça local no disponible.');return;}ids.forEach((id,i)=>{$(id).value=p.values[i];$(id).dispatchEvent(new Event('input',{bubbles:true}));});$('projectName').value=p.name;notify('Peça oberta: '+p.name+'.');});
  read();refresh();
})();
