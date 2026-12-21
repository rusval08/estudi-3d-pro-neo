/* Solid product presentation: exact local STL, never a reconstructed or fabricated print. */
(()=>{'use strict';
const $=id=>document.getElementById(id),visual=$('simVisual'),stage=visual.querySelector('.sim-stage');
let shown=false,viewer=null,current=null,expected=[],ticket=0,source=null,manual=false;
let canvas=document.createElement('canvas');canvas.id='simProductCanvas';canvas.width=700;canvas.height=700;canvas.tabIndex=0;canvas.setAttribute('aria-label','Model sòlid de la peça; arrossega per girar i pessiga per ampliar');
const overlay=document.createElement('div');overlay.className='product-overlay';overlay.hidden=true;
const caption=document.createElement('div');caption.className='product-caption';caption.textContent='VISTA DE PRODUCTE';
const notice=document.createElement('div');notice.className='product-notice';notice.setAttribute('role','status');
const status=document.createElement('div');status.className='product-status';status.setAttribute('aria-live','polite');
overlay.append(canvas,caption,notice,status);stage.append(overlay);
const bar=document.createElement('div');bar.className='product-bar';bar.hidden=true;
const heading=document.createElement('div');heading.className='product-bar-heading';heading.textContent='Color del material · vista virtual';
const palette=document.createElement('div');palette.className='product-palette';palette.setAttribute('role','group');palette.setAttribute('aria-label','Color de la peça');
const options=[['Negre PLA','#1c1e20'],['Grafit','#555a61'],['Blanc','#ece9df'],['Plata','#a6adb5'],['Blau nit','#233e78'],['Vermell','#c12c36'],['Verd','#2f8059'],['Taronja','#ed7937']];
let selected='#1c1e20';try{const old=localStorage.getItem('printlab-product-color');if(/^#[0-9a-f]{6}$/i.test(old||''))selected=old;}catch{}
const picker=document.createElement('input');picker.type='color';picker.value=selected;picker.setAttribute('aria-label','Tria qualsevol color');
const colorLabel=document.createElement('label');colorLabel.className='product-custom';colorLabel.textContent='Personalitzat';colorLabel.append(picker);
const actions=document.createElement('div');actions.className='product-actions';
function button(label,fn){const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;return b;}
function applyColor(hex){selected=hex.toLowerCase();picker.value=selected;try{localStorage.setItem('printlab-product-color',selected);}catch{}for(const b of palette.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.color===selected));viewer?.setRGB([1,3,5].map(i=>parseInt(selected.slice(i,i+2),16)/255));}
for(const [name,hex] of options){const b=button('',()=>applyColor(hex));b.dataset.color=hex;b.style.setProperty('--swatch',hex);b.title=name;b.setAttribute('aria-label',name);b.setAttribute('aria-pressed',String(hex===selected));palette.append(b);}
picker.addEventListener('input',()=>applyColor(picker.value));
const input=document.createElement('input');input.type='file';input.accept='.stl';input.hidden=true;
const select=button('Vincular STL',()=>input.click()),back=button('Trajectòries',()=>hide()),reset=button('Centrar',()=>viewer?.reset()),turn=button('Girar 90°',()=>viewer?.orientProduct()),minus=button('−',()=>viewer?.magnify(1/1.2)),plus=button('+',()=>viewer?.magnify(1.2));minus.setAttribute('aria-label','Allunyar');plus.setAttribute('aria-label','Apropar');
actions.append(back,reset,turn,minus,plus,select);bar.append(heading,palette,colorLabel,actions,input);stage.after(bar);
function state(msg,loading=false){notice.textContent=msg;notice.hidden=!msg;canvas.style.visibility=msg?'hidden':'visible';reset.disabled=turn.disabled=plus.disabled=minus.disabled=Boolean(msg);overlay.classList.toggle('loading',loading);}
function hide(clear=false){if(clear){ticket++;current=null;source=null;expected=[];viewer?.clear();}else ticket++;shown=false;overlay.hidden=true;bar.hidden=true;visual.classList.remove('product-mode');if(!clear&&window.PrintLabSimView)window.dispatchEvent(new Event('resize'));}
function hash(buffer){return crypto.subtle.digest('SHA-256',buffer).then(v=>Array.from(new Uint8Array(v),b=>b.toString(16).padStart(2,'0')).join(''));}
async function display(file,id){const buffer=await file.arrayBuffer();if(id!==ticket||!shown)return;
 if(expected.length&&(!crypto.subtle||!expected.includes(await hash(buffer))))throw Error('Aquest STL no coincideix amb el G-code. Tria el fitxer original.');
 if(id!==ticket||!shown)return;
 if(!viewer){viewer=new window.PrintLabMeshViewer(canvas,status);canvas=viewer.canvas;viewer.product=true;}
 viewer.reset();viewer.setLayers(true); // printed layer texture in the chosen colourapplyColor(selected);state('Preparant la superfície 3D…',true);
 const ok=await viewer.load({buffer},file.name);if(id!==ticket||!shown)return;if(!ok)throw Error('No s’ha pogut mostrar l’STL.');
 if(/^ECLER_175_V7_CAGE/i.test(file.name))viewer.orientProduct();source=file;manual=!expected.length;caption.textContent=manual?'STL SELECCIONAT · NO VINCULAT':'MODEL CAD · STL VERIFICAT';state('');viewer.requestDraw();}
async function show(file,hashes=[]){if(!file)return;const id=++ticket;if(current!==file){current=file;source=null;viewer?.clear();}expected=Array.isArray(hashes)?hashes.slice():[];shown=true;visual.classList.remove('photo-view');visual.classList.add('product-mode');overlay.hidden=false;bar.hidden=false;caption.textContent='VISTA DE PRODUCTE';state('Buscant el model STL original…',true);try{const found=source||await window.PrintLabLibrary?.findSTLByHashes(expected);if(id!==ticket||!shown)return;if(!found){state('Vincula el fitxer STL original per veure les superfícies llises. Les trajectòries no són una maqueta de l’acabat.');return;}await display(found,id);}catch(e){if(id===ticket&&shown)state(e.message||'No s’ha pogut obrir el model.');}}
input.addEventListener('change',async()=>{const file=input.files[0];input.value='';if(!file||!shown)return;const id=++ticket;state('Preparant el model…',true);try{if(file.size>30*1024*1024)throw Error('L’STL supera 30 MB.');await display(file,id);}catch(e){if(id===ticket&&shown)state(e.message);}});
window.PrintLabProduct={show,hide,active:()=>shown};
})();