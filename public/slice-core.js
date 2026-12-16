/* Local geometric slicing and conservative process suggestions. NOT a toolpath or G-code generator. */
(function(root,factory){const api=factory();if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.PrintLabSlice=api;})(typeof self!=='undefined'?self:globalThis,function(){
'use strict';
const BED=[220,215,245],MAX_TRI=600000,MAX_BYTES=30*1024*1024;
function parse(buffer){
 if(!(buffer instanceof ArrayBuffer)||buffer.byteLength<15||buffer.byteLength>MAX_BYTES)throw Error('STL buit o superior a 30 MB.');
 const dv=new DataView(buffer),n=buffer.byteLength>=84?dv.getUint32(80,true):0;let points;
 if(n&&84+n*50===buffer.byteLength){if(n>MAX_TRI)throw Error('Màxim 600.000 triangles.');points=new Float32Array(n*9);for(let i=0;i<n;i++)for(let j=0;j<9;j++)points[i*9+j]=dv.getFloat32(96+i*50+j*4,true);}
 else{
  const s=new TextDecoder().decode(buffer);if(!/^\s*solid\b/i.test(s))throw Error('Format STL no reconegut.');
  const vertices=[];const re=/\bvertex\s+([^\s]+)\s+([^\s]+)\s+([^\s]+)/gi;let m;
  while((m=re.exec(s))){vertices.push(Number(m[1]),Number(m[2]),Number(m[3]));if(vertices.length>MAX_TRI*9)throw Error('Màxim 600.000 triangles.');}
  if(!vertices.length||vertices.length%9)throw Error('STL incomplet.');points=new Float32Array(vertices);
 }
 if(!points.every(v=>Number.isFinite(v)&&Math.abs(v)<1e7))throw Error('Coordenades STL no vàlides.');
 return points;
}
function inspect(p){
 const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
 for(let i=0;i<p.length;i++){const k=i%3;min[k]=Math.min(min[k],p[i]);max[k]=Math.max(max[k],p[i]);}
 const dims=max.map((v,k)=>v-min[k]);if(dims.some(v=>!Number.isFinite(v)||v<1e-5))throw Error('La malla no té volum tridimensional.');
 let down=0,base=0,area=0,degenerate=0,signed=0;
 for(let i=0;i<p.length;i+=9){
  const ax=p[i]-min[0],ay=p[i+1]-min[1],az=p[i+2]-min[2];
  const bx=p[i+3]-min[0],by=p[i+4]-min[1],bz=p[i+5]-min[2],cx=p[i+6]-min[0],cy=p[i+7]-min[1],cz=p[i+8]-min[2];
  const ux=bx-ax,uy=by-ay,uz=bz-az,vx=cx-ax,vy=cy-ay,vz=cz-az,nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
  const len=Math.hypot(nx,ny,nz),a=len/2;if(len<1e-10){degenerate++;continue;}
  area+=a;signed+=(ax*(by*cz-bz*cy)+ay*(bz*cx-bx*cz)+az*(bx*cy-by*cx))/6;
  if(Math.max(az,bz,cz)<.001)base+=a;
  else if(nz/len<-.70710678)down+=a;
 }
 return {min,max,dims,triangles:p.length/9,area,base,down,degenerate,signedVolume:signed};
}
function recommend(meta,settings={}){
 const nozzle=Number(settings.nozzle),purpose=settings.purpose||'auto',material=settings.material||'PLA';
 if(![.2,.4,.6,.8].includes(nozzle)||!['auto','detail','functional','draft'].includes(purpose)||!['PLA','PETG','TPU','other'].includes(material))throw Error('Selecciona el broquet, material i ús.');
 const [x,y,z]=meta.dims,detail=Number(settings.detail)||0;
 const fit=x<=BED[0]+1e-5&&y<=BED[1]+1e-5&&z<=BED[2]+1e-5,rotated=y<=BED[0]+1e-5&&x<=BED[1]+1e-5&&z<=BED[2]+1e-5;
 const profile=purpose==='auto'?(z<3||(detail>0&&detail<=nozzle*6)?'detail':'balanced'):purpose;
 const height=Number((nozzle*({detail:.3,balanced:.5,functional:.5,draft:.65}[profile])).toFixed(2));
 const warnings=[];
 if(!fit)warnings.push(rotated?'No cap en l’orientació actual; prova un gir XY de 90° al laminador.':'Supera el volum de la K2 SE en aquesta orientació. No imprimeixis sense corregir-ho.');
 else if(x>BED[0]-5||y>BED[1]-5||z>BED[2]-5)warnings.push('Molt a prop del límit. Revisa marges, faldó i suports al laminador.');
 if(meta.degenerate||meta.signedVolume<=0)warnings.push('Possible problema de malla o normals invertides. Repara i verifica abans de laminar.');
 if(detail>0&&detail<nozzle*2)warnings.push('Alguns detalls són propers al diàmetre del broquet. Revisa toleràncies i la vista de trajectòries.');
 if(meta.down>Math.max(.05,meta.area*.0001))warnings.push('Hi ha superfícies orientades cap avall fora de la base. Revisa ponts i suports automàtics.');
 if(meta.base<Math.max(1,x*y*.15)||z>Math.min(x,y)*2)warnings.push('Contacte amb el llit reduït o peça alta. Revisa orientació i vora d’adhesió (brim).');
 if(material==='TPU'||material==='other')warnings.push('Verifica que el material és compatible i selecciona el perfil del fabricant.');
 return {fit,rotated,profile,height,layers:Math.ceil(z/height-1e-9),material,nozzle,detail,warnings,wall:profile==='functional'?4:profile==='draft'?2:3,infill:profile==='functional'?30:profile==='draft'?10:15};
}
// Cross section at the midpoint of the requested layer. Half-open edge rule
// excludes coincident horizontal faces; sample at a non-vertex Z if necessary.
function section(p,meta,index,height){
 if(!Number.isInteger(index)||index<1||!Number.isFinite(height)||height<=0)throw Error('Capa no vàlida.');
 const depth=meta.dims[2],bottom=(index-1)*height;if(bottom>=depth)throw Error('Capa fora del model.');
 const z=meta.min[2]+(bottom+Math.min(index*height,depth))/2;
 const lines=[];let total=0;
 for(let i=0;i<p.length;i+=9){
  const a=p[i+2],b=p[i+5],c=p[i+8];if(z<Math.min(a,b,c)||z>=Math.max(a,b,c))continue;
  const pts=[];
  for(const [u,v] of [[i,i+3],[i+3,i+6],[i+6,i]]){
   const za=p[u+2],zb=p[v+2];if((za<=z&&zb>z)||(zb<=z&&za>z)){const t=(z-za)/(zb-za);pts.push(p[u]+(p[v]-p[u])*t-meta.min[0],p[u+1]+(p[v+1]-p[u+1])*t-meta.min[1]);}
  }
  if(pts.length===4&&Math.hypot(pts[2]-pts[0],pts[3]-pts[1])>1e-8){total++;if(lines.length<400000)lines.push(...pts);}
 }
 return {lines:new Float32Array(lines),total,z:z-meta.min[2],truncated:total*4>lines.length};
}
return {BED,parse,inspect,recommend,section};
});
