
// ECLIPSI LUX: continuous curved shell, prototype for visual review.
function eclipsiMesh(x=70,y=120,z=80){
 const faces=[],N=128,M=64, rings=[];
 // Closed elliptical cross sections swept along a crescent centreline.
 const pts=[[ -48,3],[ -5,3],[48,3],[55,24],[56,56],[39,76],[18,77],[3,52],[-17,18],[-34,8]];
 const bez=(a,b,c,d,t)=> (1-t)**3*a+3*(1-t)**2*t*b+3*(1-t)*t*t*c+t**3*d;
 function center(t){let k=Math.min(2,Math.floor(t*3)),u=t*3-k;return [0,1].map(j=>bez(pts[k*3][j],pts[k*3+1][j],pts[k*3+2][j],pts[k*3+3][j],u));}
 for(let i=0;i<=N;i++){let t=i/N,c=center(t),a=center(Math.max(0,t-.00001)),b=center(Math.min(1,t+.00001)),dy=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dy,dz),w=35*(.55+.45*Math.sin(Math.PI*t)),h=2.5;
 rings.push(Array.from({length:M},(_,j)=>{let q=2*Math.PI*j/M;return [w*Math.cos(q)*x/70,(c[0]-dz/l*h*Math.sin(q))*y/120,(c[1]+dy/l*h*Math.sin(q))*z/80];}));}
 for(let i=0;i<N;i++)for(let j=0;j<M;j++){let k=(j+1)%M;faces.push([rings[i][j],rings[i+1][j],rings[i+1][k]],[rings[i][j],rings[i+1][k],rings[i][k]]);}
 for(let j=1;j<M-1;j++){faces.push([rings[0][0],rings[0][j],rings[0][j+1]],[rings[N][0],rings[N][j+1],rings[N][j]]);}
 let min=Math.min(...rings.flat().map(p=>p[2]));for(const ring of rings)for(const p of ring)p[2]-=min;
 if(meshStats(faces).volume<0)for(const f of faces)[f[1],f[2]]=[f[2],f[1]];
 return faces;
}

function makeMesh(shape,x,y,z,hole=10,segments=64){
  if(![x,y,z].every(v=>Number.isFinite(v)&&v>=1&&v<=200))throw Error("Dimensions entre 1 i 200 mm");
  if(shape==="eclipsi")return eclipsiMesh(x,y,z);
  if(!["box","cylinder","ring"].includes(shape))throw Error("Forma desconeguda");
  if(shape==="ring"&&(!Number.isFinite(hole)||hole<1||hole>=x-2||hole>=y-2))throw Error("El forat ha de deixar almenys 1 mm de paret");
  if(!Number.isInteger(segments)||segments<12||segments>128)throw Error("Segments no vàlids");
  const faces=[],tri=(a,b,c)=>faces.push([a,b,c]),quad=(a,b,c,d)=>{tri(a,b,c);tri(a,c,d);};
  if(shape==="box"){
    const a=[-x/2,-y/2,0],b=[x/2,-y/2,0],c=[x/2,y/2,0],d=[-x/2,y/2,0],e=[-x/2,-y/2,z],f=[x/2,-y/2,z],g=[x/2,y/2,z],h=[-x/2,y/2,z];
    quad(a,d,c,b);quad(e,f,g,h);quad(a,b,f,e);quad(b,c,g,f);quad(c,d,h,g);quad(d,a,e,h);
  }else{
    const circle=(rx,ry,height)=>Array.from({length:segments},(_,i)=>{const a=2*Math.PI*i/segments;return [rx*Math.cos(a),ry*Math.sin(a),height];});
    const o0=circle(x/2,y/2,0),o1=circle(x/2,y/2,z),i0=shape==="ring"?circle(hole/2,hole/2,0):null,i1=shape==="ring"?circle(hole/2,hole/2,z):null;
    const c0=[0,0,0],c1=[0,0,z];
    for(let i=0;i<segments;i++){const j=(i+1)%segments;quad(o0[i],o0[j],o1[j],o1[i]);if(i0){quad(i0[j],i0[i],i1[i],i1[j]);quad(o0[j],o0[i],i0[i],i0[j]);quad(o1[i],o1[j],i1[j],i1[i]);}else{tri(c0,o0[j],o0[i]);tri(c1,o1[i],o1[j]);}}
  }
  return faces;
}

function meshStats(faces){
  const edges=new Map();let volume=0;const key=p=>p.map(v=>v.toFixed(7)).join(",");
  for(const [a,b,c] of faces){
    const u=b.map((v,i)=>v-a[i]),v=c.map((n,i)=>n-a[i]);const cross=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
    if(Math.hypot(...cross)<1e-10)throw Error("Triangle degenerat");
    volume+=(a[0]*(b[1]*c[2]-b[2]*c[1])+a[1]*(b[2]*c[0]-b[0]*c[2])+a[2]*(b[0]*c[1]-b[1]*c[0]))/6;
    for(const [p,q] of [[a,b],[b,c],[c,a]]){const s=key(p),t=key(q),k=s<t?s+"|"+t:t+"|"+s;const old=edges.get(k)||[0,0];old[0]++;old[1]+=s<t?1:-1;edges.set(k,old);}
  }
  return {triangles:faces.length,volume,closed:[...edges.values()].every(([n,d])=>n===2&&d===0)};
}

function binarySTL(faces){
  const buffer=new ArrayBuffer(84+50*faces.length),view=new DataView(buffer);view.setUint32(80,faces.length,true);
  faces.forEach(([a,b,c],i)=>{const u=b.map((v,k)=>v-a[k]),v=c.map((n,k)=>n-a[k]),normal=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],length=Math.hypot(...normal);[...normal.map(v=>v/length),...a,...b,...c].forEach((n,j)=>view.setFloat32(84+i*50+j*4,n,true));});return buffer;
}
if(typeof module!=="undefined"&&module.exports)module.exports={makeMesh,meshStats,binarySTL};
if(typeof document!=="undefined")(()=>{
const $=id=>document.getElementById(id);
let mesh=null,viewTimer=null;
function refresh(){
  mesh=null;clearTimeout(viewTimer);window.PrintLabViewers?.param?.invalidate();$('exportModel').disabled=true;$('modelInfo').textContent='';
  const shape=$('shape').value;$('holeLabel').hidden=shape!=='ring';
  try{
    const x=$('modelX').valueAsNumber,y=$('modelY').valueAsNumber,z=$('modelZ').valueAsNumber,hole=$('modelHole').valueAsNumber;
    const f=makeMesh(shape,x,y,z,hole),s=meshStats(f);
    if(!s.closed||s.volume<=0)throw Error('Malla no vàlida');
    mesh=f;$('exportModel').disabled=false;if(!$('paramMeshViewer').hidden)viewTimer=setTimeout(showParam,180);
    $('modelInfo').textContent=s.triangles+' triangles · volum geomètric '+s.volume.toFixed(1)+' mm³ · malla tancada. No és una estimació de material ni garanteix la imprimibilitat.';
  }catch(e){$('modelInfo').textContent=e.message;}
}
function showParam(){if(!mesh)return;$('paramMeshViewer').hidden=false;const viewer=window.PrintLabViewers?.param;viewer?.load({params:[$('shape').value,...['modelX','modelY','modelZ','modelHole'].map(id=>$(id).valueAsNumber)]},$('projectName').value||'model simple');}
$('paramMeshPreview').onclick=showParam;
for(const id of ['shape','modelX','modelY','modelZ','modelHole'])$(id).addEventListener('input',refresh);
$('exportModel').addEventListener('click',()=>{if(!mesh)return;const url=URL.createObjectURL(new Blob([binarySTL(mesh)],{type:'model/stl'}));const a=document.createElement('a');a.href=url;a.download='printlab-'+$('shape').value+'.stl';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);});
const opt=document.createElement('option');opt.value='eclipsi';opt.textContent='ECLIPSI LUX · prototip lunar';$('shape').appendChild(opt);
$('shape').addEventListener('change',()=>{if($('shape').value==='eclipsi'){for(const [id,v] of [['modelX',70],['modelY',120],['modelZ',80]])$(id).value=v;$('projectName').value='ECLIPSI LUX';$('paramMeshMaterial').value='copper';$('paramMeshMaterial').dispatchEvent(new Event('change'));refresh();showParam();}});
refresh();
})();