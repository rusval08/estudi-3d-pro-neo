(()=>{'use strict';
const $=id=>document.getElementById(id),body=document.body,scroll=$('cadCanvasScroll'),canvas=$('cadCanvas');let zoom=100,focus=false,previousScroll=0,pan=false;
function setZoom(next){const old=zoom;zoom=Math.min(300,Math.max(50,next));const cx=(scroll.scrollLeft+scroll.clientWidth/2)/old,cy=(scroll.scrollTop+scroll.clientHeight/2)/old;canvas.style.width=zoom+'%';canvas.style.maxWidth='none';$('cadZoomReset').textContent=zoom+'%';$('cadZoomOut').disabled=zoom===50;$('cadZoomIn').disabled=zoom===300;if(zoom!==old){scroll.scrollLeft=cx*zoom-scroll.clientWidth/2;scroll.scrollTop=cy*zoom-scroll.clientHeight/2;}}
function togglePan(value){pan=value;$('cadPan').setAttribute('aria-pressed',String(pan));$('cadPan').textContent=pan?'Tornar a editar':'Moure vista';scroll.classList.toggle('panning',pan);canvas.style.cursor=pan?'grab':'crosshair';}
function toggleFocus(force){const desired=typeof force==='boolean'?force:!focus;if(desired===focus)return;if(desired)previousScroll=window.scrollY;focus=desired;body.classList.toggle('cad-focused',focus);$('cadFocus').setAttribute('aria-pressed',String(focus));$('cadFocus').textContent=focus?'Tancar pantalla gran':'Pantalla gran';if(focus)window.scrollTo(0,0);else window.scrollTo(0,previousScroll);}
$('appExpand').onclick=()=>{const wide=body.classList.toggle('app-wide');$('appExpand').setAttribute('aria-pressed',String(wide));$('appExpand').textContent=wide?'Vista normal':'Ampliar app';};
$('cadFocus').onclick=()=>toggleFocus();$('cadZoomOut').onclick=()=>setZoom(zoom-25);$('cadZoomIn').onclick=()=>setZoom(zoom+25);$('cadZoomReset').onclick=()=>setZoom(100);$('cadPan').onclick=()=>togglePan(!pan);
let drag=null;
canvas.addEventListener('pointerdown',e=>{if(!pan)return;e.preventDefault();drag={id:e.pointerId,x:e.clientX,y:e.clientY,left:scroll.scrollLeft,top:scroll.scrollTop};canvas.setPointerCapture(e.pointerId);},true);
canvas.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;scroll.scrollLeft=drag.left+drag.x-e.clientX;scroll.scrollTop=drag.top+drag.y-e.clientY;},true);
for(const event of ['pointerup','pointercancel'])canvas.addEventListener(event,e=>{if(!pan)return;e.stopImmediatePropagation();drag=null;},true);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&focus)toggleFocus(false);});
// Leave expanded mode before using links to other modules.
$('cadEditor').addEventListener('click',e=>{if(focus&&e.target.closest('a[href]'))toggleFocus(false);});
window.PrintLabView={exit:()=>toggleFocus(false)};setZoom(100);
})();
