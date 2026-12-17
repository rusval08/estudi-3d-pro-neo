/* Vector extrusion of simple planar regions, preserving true XY dimensions.
 * Unsupported / overlapping / touching contours deliberately fall back to the existing audited heightfield.
 */
(function(root,factory){const common=typeof module==='object'&&module.exports,api=factory(common?require('./cad-core.js'):root.PrintLabCAD,common?require('./vendor/earcut.js'):root.PrintLabEarcut);if(common)module.exports=api;else root.PrintLabPrecision=api;})(typeof self!=='undefined'?self:globalThis,function(CAD,E){
'use strict';
const TOL=.012,EPS=1e-6,TAU=Math.PI*2;
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
const area=p=>p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+a[0]*b[1]-b[0]*a[1];},0)/2;
function normalize(p,ccw=true){
 p=p.map(a=>[Math.fround(a[0]),Math.fround(a[1])]).filter((a,i,p)=>i===0||Math.hypot(a[0]-p[i-1][0],a[1]-p[i-1][1])>EPS);
 if(p.length>2&&Math.hypot(p[0][0]-p.at(-1)[0],p[0][1]-p.at(-1)[1])<EPS)p.pop();
 let changed=true;
 while(changed&&p.length>3){changed=false;for(let i=0;i<p.length;i++){const a=p[(i+p.length-1)%p.length],b=p[i],c=p[(i+1)%p.length];if(Math.abs(cross(a,b,c))<EPS*EPS && (b[0]-a[0])*(c[0]-b[0])+(b[1]-a[1])*(c[1]-b[1])>=0){p.splice(i,1);changed=true;break;}}}
 // Reject 180 degree reversals and extremely small rings instead of producing invalid facets.
 if(p.length<3||Math.abs(area(p))<EPS||p.some((b,i)=>Math.hypot(b[0]-p[(i+1)%p.length][0],b[1]-p[(i+1)%p.length][1])<EPS))throw Error('Contorn degenerat');
 if((area(p)>0)!==ccw)p.reverse();return p;
}
function segments(r){return Math.max(48,Math.min(384,Math.ceil(Math.PI/Math.acos(Math.max(-1,1-TOL/Math.max(r,TOL)))/4)*4));}
function ellipse(rx,ry,cx=0,cy=0){const n=segments(Math.max(rx,ry));return Array.from({length:n},(_,i)=>{const a=i*TAU/n;return[cx+rx*Math.cos(a),cy+ry*Math.sin(a)];});}
function arc(cx,cy,r,start,end,n){return Array.from({length:n+1},(_,i)=>{const a=start+(end-start)*i/n;return[cx+r*Math.cos(a),cy+r*Math.sin(a)];});}
function scaledPolygon(n,w,h){const p=Array.from({length:n},(_,i)=>{const t=-Math.PI/2+i*TAU/n;return[Math.cos(t),Math.sin(t)];}),xx=p.map(a=>a[0]),yy=p.map(a=>a[1]),a=Math.min(...xx),b=Math.min(...yy),dx=Math.max(...xx)-a,dy=Math.max(...yy)-b;return p.map(([x,y])=>[(x-a)/dx*w-w/2,(y-b)/dy*h-h/2]);}
function shape(d){if(d.mode==='rect')return [[0,0],[d.width,0],[d.width,d.depth],[0,d.depth]];if(d.mode==='ellipse')return ellipse(d.width/2,d.depth/2,d.width/2,d.depth/2);if(d.mode==='trace'&&d.points.length>=3)return d.points.map(([x,y])=>[x*d.width,y*d.depth]);throw Error('Contorn d’imatge o traçat incomplet');}
function feature(f){
 let p,w=f.w,h=f.h;
 if(f.type==='hole')p=ellipse(w/2,w/2);
 else if(f.type==='ellipse')p=ellipse(w/2,h/2);
 else if(f.type==='rect')p=[[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]];
 else if(f.type==='triangle'||f.type==='hexagon')p=scaledPolygon(f.type==='triangle'?3:6,w,h);
 else if(f.type==='slot'){
  const long=Math.max(w,h),r=Math.min(w,h)/2,x=long/2-r,n=segments(r)/2;
  p=x<EPS?ellipse(r,r):[...arc(x,0,r,-Math.PI/2,Math.PI/2,n),...arc(-x,0,r,Math.PI/2,Math.PI*1.5,n)];
  if(h>w)p=p.map(([x,y])=>[-y,x]);
 }else if(f.type==='rounded'){
  const r=Math.min(w,h)*.2,n=Math.max(8,segments(r)/4);
  p=[...arc(w/2-r,-h/2+r,r,-Math.PI/2,0,n),...arc(w/2-r,h/2-r,r,0,Math.PI/2,n),...arc(-w/2+r,h/2-r,r,Math.PI/2,Math.PI,n),...arc(-w/2+r,-h/2+r,r,Math.PI,1.5*Math.PI,n)];
 }else if(f.type==='keyhole'){
  const r=Math.min(w/2,h/2),cy=-h/2+r,theta=Math.acos(.43),n=segments(r);if(h/2<=cy+r*Math.sin(theta)+EPS)throw Error('Ranura de clau sense tija');
  p=arc(0,cy,r,theta,-Math.PI-theta,n);p.push([-r*.43,h/2],[r*.43,h/2]);
 }else throw Error('Detall no vectorial');
 const a=f.angle*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
 return p.map(([x,y])=>{if(f.flipX)x=-x;if(f.flipY)y=-y;return[f.x+x*c-y*s,f.y+x*s+y*c];});
}
const box=p=>p.reduce((b,v)=>[Math.min(b[0],v[0]),Math.min(b[1],v[1]),Math.max(b[2],v[0]),Math.max(b[3],v[1])],[Infinity,Infinity,-Infinity,-Infinity]);
const overlaps=(a,b)=>a[0]<b[2]+EPS&&a[2]+EPS>b[0]&&a[1]<b[3]+EPS&&a[3]+EPS>b[1];
function on(a,b,p){return Math.abs(cross(a,b,p))<=EPS*Math.max(EPS,Math.hypot(b[0]-a[0],b[1]-a[1]))&&p[0]>=Math.min(a[0],b[0])-EPS&&p[0]<=Math.max(a[0],b[0])+EPS&&p[1]>=Math.min(a[1],b[1])-EPS&&p[1]<=Math.max(a[1],b[1])+EPS;}
function hit(a,b,c,d){if(!overlaps(box([a,b]),box([c,d])))return false;const ab1=cross(a,b,c),ab2=cross(a,b,d),cd1=cross(c,d,a),cd2=cross(c,d,b);return (ab1*ab2<0&&cd1*cd2<0)||on(a,b,c)||on(a,b,d)||on(c,d,a)||on(c,d,b);}
function simple(p){for(let i=0;i<p.length;i++)for(let j=i+2;j<p.length;j++){if(i===0&&j===p.length-1)continue;if(hit(p[i],p[(i+1)%p.length],p[j],p[(j+1)%p.length]))return false;}return true;}
function inside(p,ring){let res=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if(on(a,b,p))return false;if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])res=!res;}return res;}
function ringsIntersect(a,b){if(!overlaps(box(a),box(b)))return false;for(let i=0;i<a.length;i++){const p=a[i],q=a[(i+1)%a.length],bb=box([p,q]);for(let j=0;j<b.length;j++){const r=b[j],s=b[(j+1)%b.length];if(overlaps(bb,box([r,s]))&&hit(p,q,r,s))return true;}}return false;}
function eligible(d){return d&&d.mode!=='image'&&d.features.every(f=>f.type!=='text'||f.style==='label'||!f.text.trim());}
function build(d){
 CAD.validate(d);if(!eligible(d))return{reason:'Imatge o text amb volum'};
 try{
 const world=p=>p.map(([x,y])=>[x,d.depth-y]),outer=normalize(world(shape(d)),true);if(!simple(outer))throw Error('Contorn exterior creuat');
 const rings=[];
 for(const f of d.features){if(f.type==='text')continue;const p=normalize(world(feature(f)),false);if(!simple(p)||ringsIntersect(p,outer)||!p.every(x=>inside(x,outer)))throw Error('Detall travessa o toca el contorn');for(const r of rings)if(ringsIntersect(p,r.p)||inside(p[0],r.p)||inside(r.p[0],p))throw Error('Detalls superposats');rings.push({p,op:f.op||'cut'});}
 const h=Math.fround(d.thickness),lo=Math.fround(Math.max(.15,d.thickness-Math.min(d.relief,d.thickness*.8))),hi=Math.fround(d.thickness+d.relief);
 const faces=[],edges=new Map();
 const point=(p,z)=>[p[0],p[1],z],key=p=>p.join(',');
 function tri(a,b,c){const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2],nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,len=Math.hypot(nx,ny,nz);if(len<1e-12)throw Error('Triangle degenerat');faces.push({a,b,c,n:[nx/len,ny/len,nz/len]});for(const [u,v] of [[a,b],[b,c],[c,a]]){const x=key(u),y=key(v),k=x<y?x+'|'+y:y+'|'+x,old=edges.get(k)||[0,0];old[0]++;old[1]+=x<y?1:-1;edges.set(k,old);}}
 function cap(bound,holes,z,up){const all=[bound,...holes],flat=E.flatten(all),t=E.earcut(flat.vertices,flat.holes,2);if(!t.length||E.deviation(flat.vertices,flat.holes,2,t)>1e-7)throw Error('Triangulació no verificable');const vs=all.flat();for(let i=0;i<t.length;i+=3){let [a,b,c]=t.slice(i,i+3).map(x=>vs[x]);if((cross(a,b,c)>0)!==up)[b,c]=[c,b];tri(point(a,z),point(b,z),point(c,z));}}
 function wall(p,z0,z1){if(!(z1>z0))throw Error('Gruix de detall nul');for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length],a0=point(a,z0),b0=point(b,z0),a1=point(a,z1),b1=point(b,z1);tri(a0,b0,b1);tri(a0,b1,a1);}}
 cap(outer,rings.filter(r=>r.op==='cut').map(r=>r.p),0,false);
 cap(outer,rings.map(r=>r.p),h,true);wall(outer,0,h);
 for(const r of rings){if(r.op==='cut')wall(r.p,0,h);else if(r.op==='pocket'){cap(r.p,[],lo,true);wall(r.p,lo,h);}else{cap(r.p,[],hi,true);wall([...r.p].reverse(),h,hi);}}
 if([...edges.values()].some(e=>e[0]!==2||e[1]!==0))throw Error('Malla no tancada');
 const footprint=area(outer)+rings.filter(r=>r.op==='cut').reduce((a,r)=>a+area(r.p),0),volume=footprint*h+rings.reduce((a,r)=>a+(r.op==='pocket'?area(r.p)*(h-lo):r.op==='raise'?-area(r.p)*(hi-h):0),0);
 if(!(volume>0&&footprint>0)||faces.length>590000)throw Error('Volum no vàlid');
 // Positive signed volume must agree with the planar calculation.
 const signed=faces.reduce((sum,{a,b,c})=>sum+(a[0]*(b[1]*c[2]-b[2]*c[1])+a[1]*(b[2]*c[0]-b[0]*c[2])+a[2]*(b[0]*c[1]-b[1]*c[0]))/6,0);
 if(Math.abs(signed-volume)>Math.max(.00002,volume*1e-6))throw Error('Volum de malla inconsistent');
 const buffer=new ArrayBuffer(84+50*faces.length),dv=new DataView(buffer);dv.setUint32(80,faces.length,true);faces.forEach(({a,b,c,n},i)=>[...n,...a,...b,...c].forEach((v,j)=>dv.setFloat32(84+50*i+4*j,v,true)));
 return{buffer,triangles:faces.length,volume,area:footprint,repaired:0,parts:1,method:'vector',tolerance:TOL};
 }catch(e){return{reason:e.message||'Contorns no compatibles'};}
}
function buildOrGrid(draft,g){let r;if(draft){r=build(draft);if(r.buffer)return r;}if(!g)throw Error(r?.reason||'No hi ha geometria');return{...CAD.mesh(g.grid,g.nx,g.ny,g.dx,g.dy),method:'grid',reason:r?.reason||'Imatge o geometria rasteritzada',resolution:Math.max(g.dx,g.dy)};}
return{build,buildOrGrid,eligible,segments,area,TOL};
});
