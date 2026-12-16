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
