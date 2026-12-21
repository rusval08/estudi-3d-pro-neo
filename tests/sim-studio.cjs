const assert=require('node:assert/strict'),S=require('../public/sim-studio-core.js'),G=require('../public/gcode-sim-core.js'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const view={az:-1.06,el:.34,zoom:1,part:false};
const a=S.machine({x:20,y:30,z:0}),b=S.machine({x:90,y:100,z:245});
assert.equal(a.bedZ-b.bedZ,245);assert.deepEqual(a.head,[20,30,S.NOZZLE]);assert.deepEqual(b.head,[90,100,S.NOZZLE]);assert.ok(a.faces.length>1000);
const src=['G90','M83','G1 X80 Y85 Z.2 F3000','G1 X140 E2.4 F1800','G1 Y130 E1.8','G1 X80 E2.4','G1 Y85 E1.8','G1 Z.4 F600','G1 X140 E2.4 F1800','G1 Y130 E1.8','G1 X80 E2.4','G1 Y85 E1.8'].join('\n');
const r=G.parse(src),start=G.positionAt(r,0),end=G.positionAt(r,r.seconds),mid=G.positionAt(r,r.seconds/2);
const blank=S.render(null,null,view,300,310);assert.ok(blank.pixels.some((v,i)=>i%4===3&&v));assert.equal(blank.deposited,0);
const initial=S.render(r,start,{...view,part:true},320,320),half=S.render(r,mid,{...view,part:true},320,320),final=S.render(r,end,{...view,part:true},320,320);
assert.equal(initial.deposited,0);assert.ok(half.deposited>0&&half.deposited<final.deposited);assert.equal(final.deposited,8);
const top=S.render(r,end,{...view,part:true,el:1.553},320,320);assert.notDeepEqual(top.pixels,final.pixels);const center=(160*320+160)*4;assert.notEqual(top.pixels[center],67,'centre void must not be filled with filament');
const side=S.render(r,end,{...view,az:Math.PI*.5,el:.12},320,320);assert.notDeepEqual(side.pixels,blank.pixels);
const projections=S.camera({...view,part:true},320,320,r);for(const x of [r.min[0],r.max[0]])for(const y of [r.min[1],r.max[1]])for(const z of [r.min[2],r.max[2]]){const [u,v]=projections.project(x,y,z);assert.ok(u>=0&&u<=320&&v>=0&&v<=320,'part should auto-fit');}
const messages=[],c=vm.createContext({ArrayBuffer,Float32Array,Uint8ClampedArray,console,postMessage:x=>messages.push(x)});c.self=c;c.importScripts=(...names)=>names.forEach(n=>vm.runInContext(fs.readFileSync(path.join(__dirname,'../public',n),'utf8'),c));vm.runInContext(fs.readFileSync(path.join(__dirname,'../public/sim-studio-worker.js'),'utf8'),c);
c.onmessage({data:{type:'data',result:r}});c.onmessage({data:{type:'render',id:1,epoch:1,pos:end,width:320,height:320,view:{...view,part:true},color:[67,195,220]}});assert.equal(messages.at(-1).deposited,8);assert.equal(messages.at(-1).pixels.length,320*320*4);
console.log('PASS 3D virtual machine: XY head, Z bed, incremental extrusion, hollow part, camera orbit and fit, and offline worker rendering.');
const portrait={az:-1.25,el:.17,zoom:1,tight:true};
assert.ok(S.machine().faces.length>6000,'detailed frame, monitor, motors and gantry geometry');
const solid=S.render(null,null,portrait,390,844).pixels;let xmin=390,xmax=-1,ymin=844,ymax=-1;
for(let y=0;y<844;y++)for(let x=0;x<390;x++){if(solid[(y*390+x)*4+3]>200){xmin=Math.min(xmin,x);xmax=Math.max(xmax,x);ymin=Math.min(ymin,y);ymax=Math.max(ymax,y);}}
assert.ok(xmax-xmin>=390*.94&&xmin>0&&xmax<389&&ymin>0&&ymax<843,'phone model nearly full width, no clipping');
for(const [w,h] of [[390,844],[844,390]])for(const az of [-Math.PI,-Math.PI/2,-1.25,0,Math.PI/2,Math.PI])for(const el of [-1.4,-.3,.17,1.4])for(const pos of [{x:0,y:0,z:0},{x:220,y:215,z:245}]){
 const cam=S.camera({az,el,zoom:1,tight:true},w,h),model=S.machine(pos);
 for(const face of model.faces)for(const p of face.slice(0,3)){const [x,y]=cam.project(...p);assert.ok(x>=-1&&x<=w+1&&y>=-1&&y<=h+1,`fit: ${w}×${h} ${az}/${el}: ${x},${y}`);}
}
console.log('PASS detailed machine occupies at least 94% of portrait width and fits all tested angles and travel extremes.');
const tagged=G.parse('G90\nM83\nG1 X50 Y50 Z.2 F600\n;TYPE:Outer wall\nG1 X100 E3\nG1 Y100 E3\nG1 X50 E3\n;TYPE:Support\nG1 X105 Y70\nG1 X110 E1\nG1 X105 E1\nG1 X110 E1\nG1 X105 E1\nG1 X110 E1');
const pose=G.positionAt(tagged,tagged.seconds),cfg={part:true,az:-1.25,el:.55,zoom:1};
const hidden=S.render(tagged,pose,{...cfg,aux:'hidden'},400,400),ghost=S.render(tagged,pose,{...cfg,aux:'ghost'},400,400),visible=S.render(tagged,pose,{...cfg,aux:'solid'},400,400);
assert.equal(hidden.auxiliary,0);assert.equal(ghost.auxiliary,5);assert.equal(visible.auxiliary,5);assert.equal(hidden.deposited,3);assert.equal(ghost.deposited,hidden.deposited);
let newGhostPixels=0;for(let i=3;i<hidden.pixels.length;i+=4){if(hidden.pixels[i]===0&&ghost.pixels[i]>0){assert.ok(ghost.pixels[i]<=57,'overlapping support strokes never accumulate opacity');newGhostPixels++;}}
assert.ok(newGhostPixels>0);assert.notDeepEqual(ghost.pixels,hidden.pixels);assert.notDeepEqual(visible.pixels,ghost.pixels);
console.log('PASS model shading, role separation, hidden supports, and overlapping translucent pixels bounded at 22%.');
// Realistic printed PLA in every selectable colour (software fallback):
// default is black PLA, yet specular crown pixels must read well above the
// base colour, and other colours render differently with the same shading.
const blackDefault=S.render(r,end,{...view,part:true},320,320);
let specPixels=0,partPixels=0;
for(let i=0;i<blackDefault.pixels.length;i+=4){if(blackDefault.pixels[i+3]>200){partPixels++;if(blackDefault.pixels[i]>90&&blackDefault.pixels[i+1]>90)specPixels++;}}
assert.ok(partPixels>0&&specPixels>20,'black PLA bead highlight visible against dark background: '+specPixels);
const orange=S.render(r,end,{...view,part:true},320,320,[227,137,68]);
const cyan=S.render(r,end,{...view,part:true},320,320,[67,195,220]);
assert.notDeepEqual(orange.pixels,blackDefault.pixels,'colour remains selectable (orange)');
assert.notDeepEqual(cyan.pixels,blackDefault.pixels,'colour remains selectable (blue)');
console.log('PASS realistic PLA shading: black default with visible bead highlight, other colours selectable.');
