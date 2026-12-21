const assert=require('node:assert/strict'),P=require('../public/sim-studio-gl'),S=require('../public/sim-studio-core'),G=require('../public/gcode-sim-core');
const m=S.machine(),geo=P.geometry(m,S.materials);assert.ok(geo.length/11>50000);assert.ok(geo.every(Number.isFinite));
const groups=new Set();for(let i=10;i<geo.length;i+=11)groups.add(geo[i]);assert.deepEqual([...groups].sort(),[0,1,2,3,4]);
const c=S.camera({az:-1.25,el:.12,tight:true},390,844),mat=P.matrix(c,390,844);for(const p of [[0,0,0],[220,215,245],[110,107.5,145]]){const [x,y,z]=c.project(...p),q=[0,1,2].map(i=>mat[i]*p[0]+mat[i+4]*p[1]+mat[i+8]*p[2]+mat[i+12]);assert.ok(Math.abs(q[0]-(x*2/390-1))<.00001);assert.ok(Math.abs(q[1]-(1-y*2/844))<.00001);assert.ok(Math.abs(q[2]-z/850)<.00001);}
const result=G.parse('G90\nM83\nG1 X80 Y90 Z.2 F3000\nG1 X100 E1 F1600\nG1 Y110 E1\nG1 Z.4\nG1 X80 E1');
const path=P.deposited(result);assert.equal(path.data.length,path.indices.length*7);assert.equal(path.indices.length,3);const index=path.indices[1];assert.deepEqual(P.progress(path.indices,{index,f:.25}),{count:2,fraction:.25});assert.equal(P.progress(path.indices,G.positionAt(result,result.seconds)).count,3);assert.equal(P.progress(path.indices,null).count,0);
for(const [x,y,z] of [[0,0,0],[220,215,245],[120,150,50]]){const q=S.machine({x,y,z});assert.equal(q.bedZ,S.NOZZLE-z);assert.deepEqual(q.head,[x,y,S.NOZZLE]);}
console.log('PASS GPU geometry and 5 independent motion groups, camera matrix, complete G-code instance counts and partial deposited movement.');
// Printed-PLA realism: deposited paths expose the real layer height for groove shading.
assert.ok(Math.abs(path.layerH-.2)<1e-6,'layer height exposed for layer-groove shading');
assert.equal(P.deposited(null).layerH,.2);
console.log('PASS deposited layer height exposed for realistic layer grooves.');
