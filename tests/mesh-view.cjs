const assert=require('node:assert/strict'),M=require('../public/mesh-view-core.js'),S=require('../public/slice-core.js'),B=require('../public/model-builder.js'),CAD=require('../public/cad-core.js'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const mesh=M.prepare(S.parse(B.binarySTL(B.makeMesh('ring',60,40,5,12))));
assert.deepEqual(mesh.dims,[60,40,5]);assert.equal(mesh.normalized[0],1);assert.equal(mesh.count,64*8*3);assert.equal(mesh.vertices.length,mesh.count*6);
for(let i=0;i<mesh.vertices.length;i+=6){assert.ok(Math.abs(mesh.vertices[i])<=.500001);assert.ok(Math.abs(Math.hypot(...mesh.vertices.subarray(i+3,i+6))-1)<1e-5);}
const cam=M.camera(-.86,.72,1,1.4);assert.ok(cam.matrix.every(Number.isFinite));const transform=(v,m)=>Array.from({length:4},(_,r)=>v.reduce((sum,n,c)=>sum+n*m[c*4+r],0));const origin=transform([0,0,0,1],cam.matrix);assert.ok(Math.abs(origin[0])<1e-6&&Math.abs(origin[1])<1e-6&&origin[3]>0);
for(const [az,el,aspect] of [[0,0,.7],[-Math.PI/2,1.553,2],[1,-.8,1]]){const c=M.camera(az,el,1,aspect);assert.ok(c.matrix.every(Number.isFinite));}
assert.throws(()=>M.prepare(new Float32Array(9)));
const messages=[],ctx=vm.createContext({ArrayBuffer,Float32Array,Uint8Array,DataView,TextDecoder,console,postMessage:x=>messages.push(x)});ctx.self=ctx;ctx.importScripts=(...names)=>names.forEach(n=>vm.runInContext(fs.readFileSync(path.join(__dirname,'../public',n),'utf8'),ctx));
vm.runInContext(fs.readFileSync(path.join(__dirname,'../public/mesh-view-worker.js'),'utf8'),ctx);
ctx.self.onmessage({data:{grid:{grid:new Float32Array([1,0,1,2]),nx:2,ny:2,dx:1,dy:1}}});assert.ok(messages.at(-1).mesh,JSON.stringify(messages.at(-1)));assert.deepEqual(Array.from(messages.at(-1).mesh.dims),[2,2,2]);
ctx.self.onmessage({data:{params:['cylinder',20,15,2,8]}});assert.deepEqual(Array.from(messages.at(-1).mesh.dims),[20,15,2]);
console.log('PASS full geometry, unit normals, perspective camera, CAD and STL worker mesh preparation.');
const Soft=require('../public/mesh-software.js');
const top=M.camera(-Math.PI/2,1.553,1,1);
const result=Soft.render(mesh,top,280,280,[.87,.91,.94]);
assert.ok(result.fragments>3000);assert.equal(result.pixels[(140*280+140)*4+3],0,'central hole is preserved');
const box=M.prepare(S.parse(B.binarySTL(B.makeMesh('box',40,40,5))));
const solid=Soft.render(box,top,280,280,[.87,.91,.94]);assert.equal(solid.pixels[(140*280+140)*4+3],255,'solid top is visible');
const grid=new Float32Array(240*160).fill(4),big=CAD.mesh(grid,240,160,.25,.25),bigMesh=M.prepare(S.parse(big.buffer));const t=Date.now();const bigRaster=Soft.render(bigMesh,M.camera(-.86,.72,1,1.4),650,450,[.87,.91,.94]);assert.ok(bigRaster.fragments>10000);console.log('PASS software rendering with depth buffer and hole; '+big.triangles+' triangles in '+(Date.now()-t)+'ms.');

const black=Soft.render(box,M.camera(-.86,.72,1,1),280,280,[28/255,30/255,32/255],true);let lit=0,sum=0;for(let i=0;i<black.pixels.length;i+=4){if(black.pixels[i+3]){lit++;sum+=black.pixels[i]+black.pixels[i+1]+black.pixels[i+2];}}assert.ok(lit>1000&&sum/lit>90,'black PLA is lifted off the backdrop, mean RGB sum '+(sum/lit).toFixed(1));console.log('PASS black PLA fill/rim lift in software renderer.');
