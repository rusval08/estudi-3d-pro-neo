const assert=require('node:assert/strict');
const {makeMesh,meshStats,binarySTL}=require('../public/model-builder.js');
for(const shape of ['box','cylinder','ring']){const f=makeMesh(shape,30,40,5,10),s=meshStats(f),b=binarySTL(f);assert.ok(s.closed&&s.volume>0);assert.equal(new DataView(b).getUint32(80,true),f.length);assert.equal(b.byteLength,84+50*f.length);}
assert.throws(()=>makeMesh('ring',10,10,5,9));assert.throws(()=>makeMesh('box',0,10,5));
console.log('Mesh tests passed');
