importScripts('./slice-core.js','./cad-core.js','./mesh-view-core.js','./model-builder.js','./vendor/earcut.js','./cad-precision.js');
self.onmessage=({data})=>{try{
 let buffer=data.buffer,notes=[];
 if(data.grid){const g=data.grid,r=PrintLabPrecision.buildOrGrid(data.draft,g);buffer=r.buffer;notes.push(r.method==='vector'?'Contorn vectorial':('Quadrícula '+r.resolution.toFixed(2)+' mm · '+r.reason));if(r.parts>1)notes.push(r.parts+' cossos');if(r.repaired)notes.push('Malla ajustada');}
 if(data.params)buffer=binarySTL(makeMesh(...data.params));
 const mesh=PrintLabMesh.prepare(PrintLabSlice.parse(buffer));
 self.postMessage({mesh,notes},[mesh.vertices.buffer]);
}catch(e){self.postMessage({error:e.message||'No s’ha pogut generar la vista 3D.'});}};
