const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),Sim=require('../public/gcode-sim-core');
const events={},nodes=new Map(),rendered=[];let viewport=[390,844],scroll=135,frame=0;
function node(id){
 if(nodes.has(id))return nodes.get(id);
 const handlers={},flags=new Set();
 const n={id,handlers,hidden:false,disabled:false,open:false,value:id.includes('Speed')?'30':'0',textContent:'',attrs:{},classList:{add:k=>flags.add(k),remove:k=>flags.delete(k),contains:k=>flags.has(k),toggle(k,v){const b=v===undefined?!flags.has(k):v;b?flags.add(k):flags.delete(k);return b;}},addEventListener(k,f){handlers[k]=f;},setAttribute(k,v){this.attrs[k]=v;},removeAttribute(k){delete this.attrs[k];},getClientRects(){return [1];},focus(){},click(){handlers.click?.({});},dispatchEvent(e){handlers[e.type]?.(e);},append(x){this.child=x;},before(){},showModal(){this.open=true;},close(){this.open=false;handlers.close?.();},getContext(){return {putImageData(){}};},parentElement:{},width:600,height:610};
 Object.defineProperties(n,{clientWidth:{get:()=>id==='simCanvas'?(node('simFullDialog').open?viewport[0]:220):220},clientHeight:{get:()=>id==='simCanvas'?(node('simFullDialog').open?viewport[1]-160:230):230}});
 nodes.set(id,n);return n;
}
const body=node('body'),html=node('html'),main=node('main'),window={get scrollY(){return scroll},scrollTo(x,y){scroll=y},addEventListener(k,f){events[k]=f;}};
const ctx={PrintLabSim:Sim,PrintLabStudio:{render(r,pos,v,w,h){rendered.push({r,pos,v,w,h});return{pixels:new Uint8ClampedArray(0)};}},document:{getElementById:node,createComment:()=>({replaceWith(){}}),body,documentElement:html,querySelector:()=>main,addEventListener(k,f){events[k]=f;}},window,Event:class{constructor(type){this.type=type;}},ImageData:class{},devicePixelRatio:3,requestAnimationFrame:()=>++frame,cancelAnimationFrame(){},console,Uint8ClampedArray,URL};
vm.runInNewContext(fs.readFileSync('public/gcode-sim-ui.js','utf8'),ctx);
assert.equal(rendered.at(-1).h,Math.round(rendered.at(-1).w*1.04));
node('simFull').click();assert.equal(node('simFullDialog').open,true);assert.equal(html.classList.contains('sim-fullscreen-open'),true);assert.equal(node('simFullHost').child.id,'simVisual');let r=rendered.at(-1);assert.ok(Math.abs(r.w/r.h-390/684)<.01);assert.ok(r.w*r.h<=1550000);
viewport=[844,390];events.resize();r=rendered.at(-1);assert.ok(Math.abs(r.w/r.h-844/230)<.02);
assert.equal(node('simFullDialog').classList.contains('clean-view'),true);assert.equal(r.v.tight,true);node('simFullClean').click();node('simFullCameras').click();assert.equal(node('simFullDialog').classList.contains('show-camera'),true);node('simFullClean').click();assert.equal(node('simFullDialog').classList.contains('clean-view'),true);assert.equal(node('simFullDialog').classList.contains('show-camera'),false);node('simFullClean').click();assert.equal(node('simFullDialog').classList.contains('clean-view'),false);
node('simFullDemo').click();assert.equal(node('simFullPlay').disabled,false);assert.equal(node('simFullDemo').hidden,true);node('simFullFinish').click();assert.equal(node('simFullPercent').textContent,'100%');assert.ok(rendered.at(-1).v.part);
node('simExitFull').click();assert.equal(node('simFullDialog').open,false);assert.equal(html.classList.contains('sim-fullscreen-open'),false);assert.equal(scroll,135);assert.equal(node('simPercent').textContent,'100%');
node('simFull').click();assert.equal(node('simFullPercent').textContent,'100%');assert.ok(rendered.at(-1).v.part);window.PrintLabSimView.exit();assert.equal(node('simFullDialog').open,false);
console.log('PASS immersive portrait/landscape renderer, same canvas and playback state, camera controls, closing and reopening.');
