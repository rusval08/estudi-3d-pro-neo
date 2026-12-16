importScripts('./slice-core.js','./cad-core.js','./model-builder.js');
let points=null,meta=null;
self.onmessage=({data})=>{try{
 if(data.type==='load'){
  let buffer=data.buffer,notes=[];
  if(data.grid){const g=data.grid,r=PrintLabCAD.mesh(g.grid,g.nx,g.ny,g.dx,g.dy);buffer=r.buffer;if(r.parts>1)notes.push(r.parts+' cossos separats: comprova que siguin intencionats.');if(r.repaired)notes.push('Malla CAD: '+r.repaired+' contactes diagonals ajustats.');}
  if(data.params)buffer=binarySTL(makeMesh(...data.params));
  points=PrintLabSlice.parse(buffer);meta=PrintLabSlice.inspect(points);self.postMessage({type:'loaded',meta,notes,buffer},[buffer]);
 }else if(data.type==='section'&&points){const result=PrintLabSlice.section(points,meta,data.index,data.height);self.postMessage({type:'section',request:data.request,result},[result.lines.buffer]);}
}catch(e){self.postMessage({type:'error',message:e.message||'Error del laminador geomètric.'});}};
