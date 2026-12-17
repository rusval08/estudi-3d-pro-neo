const assert=require('node:assert/strict'),F=require('../public/file-import.js'),S=require('../public/gcode-sim-core.js'),B=require('../public/model-builder.js'),fs=require('node:fs'),vm=require('node:vm');
const file=(name,body,type='')=>{const b=new Blob([body],{type});Object.defineProperty(b,'name',{value:name});return b;};
(async()=>{
const gcode='; exemple virtual\nG90\nM83\nG1 X10 Y10 Z0.2 F3000\nG1 X50 Y10 E1.6 F1800\nG1 Y50 E1.6\n';
for(const name of ['Logo empresa.gcode','peca-k2-se.gcode','PEÇA.GCODE','treball.gco','treball']){const f=file(name,gcode,'application/octet-stream');assert.equal(await F.classify(f),'gcode');assert.ok(S.parse(await F.read(f,'text')).count>1);}
const stl=B.binarySTL(B.makeMesh('box',30,20,5));for(const name of ['Logo--c-pia-de-conflicte-.stl','MODEL.STL','model-sense-extensio'])assert.equal(await F.classify(file(name,stl,'application/octet-stream')),'stl');
assert.equal(await F.classify(file('Peça suport.zip',new Uint8Array([0x50,0x4b,3,4]))),'archive');
assert.equal(await F.classify(file('projecte.printlab-local.json','{"format":"printlab-local-library"}')),'backup');
assert.equal(await F.classify(file('planol.png','abc','image/png')),'image');
assert.equal(await F.classify(file('altre.bin',new Uint8Array([0,1,2]))),'unknown');
await assert.rejects(()=>F.classify(file('buit.gcode','')));
const html=fs.readFileSync('public/index.html','utf8');for(const id of ['simFile','libraryImport','gcodeFile','sliceFile','stl']){const tag=html.match(new RegExp('<input[^>]*id="'+id+'"[^>]*>'))?.[0];assert.ok(tag,id);assert.ok(!/\baccept\s*=/.test(tag),id+' must not filter iOS file types');}
assert.ok(html.indexOf('file-import.js')<html.indexOf('gcode-sim-ui.js'));
const messages=[],c=vm.createContext({ArrayBuffer,Float32Array,Uint8Array,console,postMessage:x=>messages.push(x)});c.self=c;c.importScripts=(...names)=>names.forEach(n=>vm.runInContext(fs.readFileSync('public/'+n.replace(/^\.\//,''),'utf8'),c));vm.runInContext(fs.readFileSync('public/gcode-sim-worker.js','utf8'),c);await c.onmessage({data:{source:gcode}});assert.ok(messages[0].result.count>1);
console.log('PASS iOS unrestricted picker, generic-MIME and extensionless G-code/STL, backup/archive detection, worker accepts text.');
})().catch(e=>{console.error(e);process.exit(1);});
