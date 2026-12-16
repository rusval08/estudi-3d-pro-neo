importScripts('./slice-core.js','./cad-core.js','./mesh-view-core.js','./model-builder.js');
self.onmessage=({data})=>{try{
 let buffer=data.buffer,notes=[];
 if(data.grid){const g=data.grid,r=PrintLabCAD.mesh(g.grid,g.nx,g.ny,g.dx,g.dy);buffer=r.buffer;if(r.parts>1)notes.push(r.parts+' cossos');if(r.repaired)notes.push('Malla ajustada');}
 if(data.params)buffer=binarySTL(makeMesh(...data.params));
 const mesh=PrintLabMesh.prepare(PrintLabSlice.parse(buffer));
 self.postMessage({mesh,notes},[mesh.vertices.buffer]);
}catch(e){self.postMessage({error:e.message||'No s’ha pogut generar la vista 3D.'});}};
