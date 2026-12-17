/* K2 SE-inspired digital twin. Physical dimensions are illustrative; G-code positions remain in mm.
 * Orthographic camera, solid shaded machine, shared depth buffer and deposited toolpath. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.PrintLabStudio=api;})(typeof self!=='undefined'?self:globalThis,function(){
'use strict';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),TAU=Math.PI*2,NOZZLE=285;
/* Reference proportions: Creality K2 SE official 355×355×482 mm exterior,
 * 220×215×245 mm build volume. This is a locally rendered approximation,
 * not a factory CAD model. The interpreted G-code remains in millimetres. */
const C={base:[52,55,59],frame:[77,80,85],edge:[113,118,125],trim:[35,37,40],dark:[18,19,21],panel:[35,37,40],metal:[111,116,122],silver:[177,184,190],bed:[40,42,44],rubber:[16,17,19],screen:[10,13,16],gold:[207,166,83],white:[220,225,230],cyan:[78,184,218],warning:[237,194,44]};
const corners=(lo,hi)=>{const a=[];for(const x of [lo[0],hi[0]])for(const y of [lo[1],hi[1]])for(const z of [lo[2],hi[2]])a.push([x,y,z]);return a;};
// Stable fit envelope covers the frame, screen and movable filament guide.
// Keeping the view independent of the current head/bed position avoids zoom jumps.
const FIT_POINTS=[...corners([-64,-65,-82],[284,277,380]),...corners([150,-91,-58],[267,-38,18]),...corners([-3,-3,333],[223,244,401])];
function camera(view,w,h,result){
 const part=!!view.part,points=part&&result?corners(result.min,result.max):FIT_POINTS,target=part&&result?result.min.map((x,i)=>(x+result.max[i])/2):[110,107.5,145];
 const az=view.az||0,el=clamp(view.el??.24,-1.553,1.553),sa=Math.sin(az),ca=Math.cos(az),se=Math.sin(el),ce=Math.cos(el),right=[-sa,ca,0],up=[-se*ca,-se*sa,ce],toward=[ce*ca,ce*sa,se];
 const raw=p=>{const [x,y,z]=p.map((v,i)=>v-target[i]);return[right[0]*x+right[1]*y,-(up[0]*x+up[1]*y+up[2]*z),-toward[0]*x-toward[1]*y-toward[2]*z];};
 const projected=points.map(raw),xs=projected.map(p=>p[0]),ys=projected.map(p=>p[1]),minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);
 const margin=part?1.18:view.tight?1.025:1.10,scale=Math.min(w/(Math.max(1,maxX-minX)*margin),h/(Math.max(1,maxY-minY)*margin))*clamp(view.zoom||1,.35,8);
 const tx=w*.5+(view.panX||0)*w-(minX+maxX)*scale/2,ty=h*.5+(view.panY||0)*h-(minY+maxY)*scale/2;
 function project(x,y,z){x-=target[0];y-=target[1];z-=target[2];return[tx+(right[0]*x+right[1]*y)*scale,ty-(up[0]*x+up[1]*y+up[2]*z)*scale,-toward[0]*x-toward[1]*y-toward[2]*z];}
 return{project,scale,toward,part};
}
function machine(pos){
 const faces=[],lines=[],decals=[];let group=0;const position=pos||{x:110,y:55,z:180},x=clamp(position.x,0,220),y=clamp(position.y,0,215),z=clamp(position.z,0,245),bedZ=NOZZLE-z;
 function tri(a,b,c,color,normals){faces.push([a,b,c,color,normals,group]);}
 function quad(a,b,c,d,color){tri(a,b,c,color);tri(a,c,d,color);}
 function box(x,y,z,w,d,h,color){if(w<=0||d<=0||h<=0)return;const a=[x,y,z],b=[x+w,y,z],c=[x+w,y+d,z],e=[x,y+d,z],A=[x,y,z+h],B=[x+w,y,z+h],D=[x,y+d,z+h],E=[x+w,y+d,z+h];quad(a,e,c,b,color);quad(A,B,E,D,color);quad(a,b,B,A,color);quad(b,c,E,B,color);quad(c,e,D,E,color);quad(e,a,A,D,color);}
 // True chamfer geometry: six main faces, twelve bevel faces, eight corner faces.
 function bevel(x,y,z,w,d,h,r,color){
  if(w<=0||d<=0||h<=0)return;r=Math.min(r,w/3,d/3,h/3);if(r<.05){box(x,y,z,w,d,h,color);return;}
  const lo=[x,y,z],hi=[x+w,y+d,z+h],p=(sign,axis)=>sign?hi[axis]:lo[axis],inset=(sign,axis)=>p(sign,axis)+(sign?-r:r);
  const point=(signs,axis)=>signs.map((s,i)=>i===axis?p(s,i):inset(s,i));
  const normal=(axis,sign)=>[0,1,2].map(i=>axis===i?(sign?1:-1):0);
  const nq=(a,b,c,d,na,nb,nc,nd)=>{tri(a,b,c,color,[na,nb,nc]);tri(a,c,d,color,[na,nc,nd]);};
  for(let axis=0;axis<3;axis++){const u=(axis+1)%3,v=(axis+2)%3;for(const sign of [0,1]){const signs=[0,0,0];signs[axis]=sign;const vs=[];for(const [a,b] of [[0,0],[1,0],[1,1],[0,1]]){signs[u]=a;signs[v]=b;vs.push(point(signs,axis));}const n=normal(axis,sign);nq(...vs,n,n,n,n);}}
  for(let axis=0;axis<3;axis++){const u=(axis+1)%3,v=(axis+2)%3;for(const su of [0,1])for(const sv of [0,1])for(let j=0;j<3;j++){
   const at=(side,step)=>{const a=step*Math.PI/6,n=[0,0,0],q=[0,0,0];q[axis]=inset(side,axis);n[u]=(su?1:-1)*Math.cos(a);n[v]=(sv?1:-1)*Math.sin(a);q[u]=inset(su,u)+r*n[u];q[v]=inset(sv,v)+r*n[v];return[q,n];};
   const [a,na]=at(0,j),[b,nb]=at(0,j+1),[c,nc]=at(1,j+1),[d,nd]=at(1,j);nq(a,b,c,d,na,nb,nc,nd);
  }}
  // Spherical corner patches. Barycentric subdivision projects to the radius.
  for(const a of [0,1])for(const b of [0,1])for(const c of [0,1]){
   const signs=[a,b,c],center=signs.map((s,i)=>inset(s,i)),pointAt=(i,j)=>{const v=[i,j,3-i-j].map((n,k)=>Math.sin(n*Math.PI/6)*(signs[k]?1:-1)),len=Math.hypot(...v),n=v.map(v=>v/len);return[center.map((p,k)=>p+r*n[k]),n];};
   for(let i=0;i<3;i++)for(let j=0;j<3-i;j++){const [a,na]=pointAt(i,j),[b,nb]=pointAt(i+1,j),[c,nc]=pointAt(i,j+1);tri(a,b,c,color,[na,nb,nc]);if(i+j<2){const [d,nd]=pointAt(i+1,j+1);tri(b,d,c,color,[nb,nd,nc]);}}
  }
 }
 function tube(a,b,r,color,n=16,r2=r){const delta=b.map((v,i)=>v-a[i]),len=Math.hypot(...delta);if(len<.0001)return;const u=delta.map(v=>v/len),v=Math.abs(u[2])<.9?[-u[1],u[0],0]:[u[2],0,-u[0]],vl=Math.hypot(...v),q=v.map(t=>t/vl),s=[u[1]*q[2]-u[2]*q[1],u[2]*q[0]-u[0]*q[2],u[0]*q[1]-u[1]*q[0]];
 for(let i=0;i<n;i++){const t=TAU*i/n,k=TAU*(i+1)/n,normal=t=>q.map((v,j)=>v*Math.cos(t)+s[j]*Math.sin(t)),at=(p,rad,t)=>p.map((m,j)=>m+rad*normal(t)[j]);const a0=at(a,r,t),a1=at(a,r,k),b0=at(b,r2,t),b1=at(b,r2,k),n0=normal(t),n1=normal(k);tri(a0,a1,b1,color,[n0,n1,n1]);tri(a0,b1,b0,color,[n0,n1,n0]);const nu=u.map(v=>-v);tri(a,a1,a0,color,[nu,nu,nu]);tri(b,b0,b1,color,[u,u,u]);}}
 const line=(a,b,c,r=.5,decal=false)=>lines.push([a,b,c,r,group,decal]);
 // Fine machined detailing on faces. Circles are visible at all camera angles.
 function ringY(cx,yy,cz,r,color,width=.5,n=28){for(let i=0;i<n;i++){const a=i*TAU/n,b=(i+1)*TAU/n;line([cx+r*Math.cos(a),yy,cz+r*Math.sin(a)],[cx+r*Math.cos(b),yy,cz+r*Math.sin(b)],color,width);}}
 function boltY(cx,yy,cz,r=2.2){tube([cx,yy,cz],[cx,yy-.7,cz],r,C.metal,12);ringY(cx,yy-.85,cz,r*.46,C.rubber,.36,12);line([cx-r*.42,yy-.95,cz],[cx+r*.42,yy-.95,cz],C.trim,.32);}
 function boltZ(cx,cy,zz,r=2.1){tube([cx,cy,zz],[cx,cy,zz+.65],r,C.metal,12);line([cx-r*.48,cy,zz+.75],[cx+r*.48,cy,zz+.75],C.rubber,.3);}
 // Thin vector strokes instead of pixel block lettering.
 const glyph={C:[[[.9,.92],[.7,1],[.22,1],[0,.78],[0,.22],[.22,0],[.7,0],[.9,.08]]],R:[[[0,0],[0,1],[.65,1],[.95,.78],[.95,.55],[.65,.43],[0,.43]],[[.48,.43],[1,0]]],E:[[[1,1],[0,1],[0,0],[1,0]],[[0,.5],[.8,.5]]],A:[[[0,0],[.5,1],[1,0]],[[.2,.38],[.8,.38]]],L:[[[0,1],[0,0],[1,0]]],I:[[[.15,1],[.85,1]],[[.5,1],[.5,0]],[[.15,0],[.85,0]]],T:[[[0,1],[1,1]],[[.5,1],[.5,0]]],Y:[[[0,1],[.5,.48],[1,1]],[[.5,.48],[.5,0]]],K:[[[0,1],[0,0]],[[1,1],[0,.45],[1,0]]],'2':[[[0,.82],[.2,1],[.8,1],[1,.8],[.9,.6],[0,0],[1,0]]],S:[[[1,.9],[.8,1],[.2,1],[0,.8],[.2,.55],[.8,.45],[1,.2],[.8,0],[.15,0],[0,.1]]],V:[[[0,1],[.5,0],[1,1]]],O:[[[.18,0],[.82,0],[1,.18],[1,.82],[.82,1],[.18,1],[0,.82],[0,.18],[.18,0]]],M:[[[0,0],[0,1],[.5,.45],[1,1],[1,0]]]};
 function letters(word,xx,yy,zz,height,color){for(const ch of word){const paths=glyph[ch];if(paths)for(const path of paths)for(let k=1;k<path.length;k++){const a=path[k-1],b=path[k];line([xx+a[0]*height*.69,yy,zz+a[1]*height],[xx+b[0]*height*.69,yy,zz+b[1]*height],color,height*.065,true);}xx+=height*(ch===' '?.44:.87);}}
 // Rounded die-cast base, brushed lip, dark front sill and rubber feet.
 bevel(-64,-60,-66,348,337,42,5,C.base);bevel(-61,-57,-24,342,331,9,2,C.frame);
 bevel(-57,-64,-53,334,7,23,2,C.trim);bevel(-54,-64,-31,328,4,4,1,C.edge);
 for(const xx of [-51,258])for(const yy of [-47,247]){tube([xx,yy,-82],[xx,yy,-68],11,C.rubber,16,14);bevel(xx-13,yy-13,-70,26,26,7,2,C.trim);boltZ(xx,yy,-14,2);}
 // Four thick chamfered upright castings and side braces; recessed channels.
 for(const xx of [-56,252])for(const yy of [-53,242]){
  bevel(xx-3,yy-3,-23,31,31,379,5,C.frame);
  box(xx+5,yy+5,-15,3,3,359,C.dark);
  const front=yy<0;if(front){box(xx+8,yy-3.1,-10,8,.5,345,C.trim);box(xx+7,yy-3.38,-9,1.2,.5,345,C.edge);for(const h of [-2,340])boltY(xx+12.5,yy-3.8,h,2.8);}
  else {box(xx+8,yy+24.9,-8,8,1,337,C.trim);}
 }
 for(const yy of [-53,242]){bevel(-59,yy-3,350,339,31,28,5.2,C.frame);bevel(-51,yy+3,373,323,19,3,1,C.edge);}
 for(const xx of [-56,252]){bevel(xx-3,-30,350,31,273,28,5,C.frame);bevel(xx+4,-28,373,17,266,3,1,C.edge);
  bevel(xx+2,-30,108,21,273,23,2.2,C.base);bevel(xx+3,-29,131.1,19,270,1.3,.7,C.edge);
  bevel(xx+2,-30,-16,21,273,12,2,C.trim);}
 // Brand lettering, corner fasteners and illumination strip under top beam.
 letters('CREALITY',51,-56.75,359,10.8,C.white);decals.push({kind:'brand',points:[[44,-56.9,354],[176,-56.9,354],[176,-56.9,374],[44,-56.9,374]]});
 for(const xx of [-42,263]){boltY(xx,-57,364,3.1);boltZ(xx,-40,378,2.1);}
 bevel(-27,-35,347,273,5,3,.6,[200,220,224]);line([-25,-35.6,346.8],[245,-35.6,346.8],[196,235,245],.75);
 // Rear electronics and circular exhaust fan grille.
 bevel(-24,247,-15,269,10,361,3,C.panel);bevel(-13,235,-14,245,13,83,2.5,C.base);
 for(let i=0;i<15;i++)bevel(25+i*12,232,4,5,3,27,.7,C.rubber);
 const fx=108,fz=142,fy=235; tube([fx,fy+4,fz],[fx,fy,fz],29,C.trim,32);tube([fx,fy,fz],[fx,fy-.8,fz],25,C.rubber,32);
 for(let i=0;i<7;i++){const a=i*TAU/7,b=a+.55,pt=(r,t)=>[fx+r*Math.cos(t),fy-1.0,fz+r*Math.sin(t)];quad(pt(7,a),pt(23,a+.45),pt(22,b+.7),pt(7,b),[53,60,65]);}
 tube([fx,fy-.9,fz],[fx,fy-1.7,fz],7,C.metal,20);ringY(fx,fy-1.95,fz,27,C.edge,.75,36);ringY(fx,fy-1.95,fz,18,C.trim,.8,28);
 for(const a of [Math.PI/4,Math.PI*3/4,Math.PI*5/4,Math.PI*7/4])boltY(fx+34*Math.cos(a),fy+.5,fz+34*Math.sin(a),1.7);
 // Vertical guide rods and helical screws with bearings and bed carriage.
 for(const xx of [-23,243]){
  tube([xx,218,-20],[xx,218,320],3.7,C.silver,14);tube([xx,235,-20],[xx,235,322],4.6,C.metal,16);
  let prev=null;for(let j=0;j<=194;j++){const h=-8+j*1.65,a=j*TAU/9,q=[xx+4.8*Math.cos(a),235+4.8*Math.sin(a),h];if(prev)line(prev,q,[177,188,195],.47);prev=q;}
  group=1;bevel(xx-13,206,bedZ-24,26,32,20,2,C.base);bevel(xx-11,207,bedZ-25,22,10,3,1,C.edge);
  group=0;bevel(xx-10,209,309,20,32,12,2,C.trim);bevel(xx-9,207,-20,18,30,10,2,C.trim);
 }
 // Moving heated platform with realistic layered build plate and front grip.
 group=1; bevel(-28,198,bedZ-20,276,19,11,2,C.base);bevel(-9,-9,bedZ-10,238,233,10,2,C.frame);
 bevel(-4,-4,bedZ-1.15,228,223,1.15,.3,C.bed);bevel(-6,-13,bedZ-13,232,7,11,1.4,C.trim);bevel(-1,-18,bedZ-10,44,12,6,1,C.base);
 letters('K2 SE',3,-18.2,bedZ-8.8,4.5,C.white);decals.push({kind:'bed',group:1,points:[[0,-18.3,bedZ-10],[44,-18.3,bedZ-10],[44,-18.3,bedZ-4],[0,-18.3,bedZ-4]]});decals.push({kind:'volume',group:1,points:[[106,-13.3,bedZ-12],[222,-13.3,bedZ-12],[222,-13.3,bedZ-4],[106,-13.3,bedZ-4]]});
 letters('VOLUME',151,-13.3,bedZ-8,3.4,[185,192,196]);
 // Muted millimetre reference grid; no heavy stripes obscure printed geometry.
 // Build plate has a fine epoxy texture in the GPU shader instead of artificial stripes.
 for(const xx of [7,213])for(const yy of [6,209])boltZ(xx,yy,bedZ+.05,1.35);
 group=0;
 // 4-inch angled display: proper wedge housing, bezel and illustrated screen.
 const a=[153,-90,-53],b=[265,-90,-53],c=[265,-52,17],d=[153,-52,17],A=[153,-75,-56],B=[265,-75,-56],D=[153,-38,10],E=[265,-38,10];
 quad(a,b,B,A,C.trim);quad(a,A,D,d,C.base);quad(b,c,E,B,C.base);quad(d,D,E,c,C.edge);quad(A,B,E,D,C.dark);quad(a,b,c,d,C.trim);
 let displayLayer=0;
 const screen=(u,v)=>[153+112*u,-90+38*v-.7-displayLayer*.12,-53+70*v+.38+displayLayer*.065];
 const scr=(u,v,w,h,col)=>{displayLayer++;quad(screen(u,v),screen(u+w,v),screen(u+w,v+h),screen(u,v+h),col);};
 scr(.035,.045,.93,.91,C.edge);scr(.055,.075,.89,.85,C.screen);
 decals.push({kind:'screen',points:[screen(.20,.18),screen(.80,.18),screen(.80,.81),screen(.20,.81)].map(p=>[p[0],p[1]-.25,p[2]+.2])});
 // Kinematics: metal Y rails, belt assemblies and sliding X gantry.
 for(const xx of [-29,249]){
  tube([xx,-26,NOZZLE+28],[xx,245,NOZZLE+28],3.8,C.silver,14);
  group=2;bevel(xx-8,y-15,NOZZLE+17,16,30,24,2.3,C.trim);
  group=0;bevel(xx-10,-30,NOZZLE+17,20,24,24,2,C.base);bevel(xx-10,227,NOZZLE+17,20,24,24,2,C.base);
  box(xx-1,-23,NOZZLE+35,2,263,1.2,C.rubber);
 }
 group=2;bevel(-28,y-7,NOZZLE+20,276,16,17,1.8,C.metal);tube([-27,y-10,NOZZLE+18],[247,y-10,NOZZLE+18],3,C.silver,24);bevel(-27,y-11,NOZZLE+38,274,6,4,.65,C.silver);for(let i=-16;i<=235;i+=17)boltY(i,y-11.2,NOZZLE+40,1.05);
 box(-26,y+1,NOZZLE+34,272,4,2,C.rubber);for(let i=-20;i<246;i+=12)line([i,y+1.1,NOZZLE+36.2],[i,y+4.8,NOZZLE+36.2],C.edge,.18);
 // Realistic side motor housings; yellow hot-surface style identifiers.
 for(const xx of [-26,229]){bevel(xx,y-1,NOZZLE+1,21,19,25,2.2,C.base);const wx=xx+10.5,wy=y-1.2,wz=NOZZLE+13;tri([wx-3.1,wy,wz-2.4],[wx+3.1,wy,wz-2.4],[wx,wy,wz+3.4],C.warning);line([wx,wy-.1,wz-1],[wx,wy-.1,wz+1],C.dark,.36);}
 // Extruder carriage, contoured dark front cover, metal fan bezel and real vent slots.
 group=3;const headFaceStart=faces.length,headLineStart=lines.length;
 bevel(x-20,y-16,NOZZLE+6,40,33,45,5.8,C.frame);bevel(x-17,y-18,NOZZLE+12,34,8,34,3,C.trim);
 bevel(x-13,y-19,NOZZLE+15,26,3.2,29,2.2,C.base);
 tube([x,y-19.8,NOZZLE+29],[x,y-20.8,NOZZLE+29],11.3,C.edge,32);
 tube([x,y-21,NOZZLE+29],[x,y-21.7,NOZZLE+29],9.5,C.rubber,32);
 for(let i=0;i<7;i++){const a=i*TAU/7,b=a+.65,pt=(r,t)=>[x+r*Math.cos(t),y-21.85,NOZZLE+29+r*Math.sin(t)];quad(pt(2.6,a),pt(8.7,a+.55),pt(8.4,b+.75),pt(2.7,b),[63,69,75]);}
 tube([x,y-21.8,NOZZLE+29],[x,y-22.45,NOZZLE+29],3.0,C.metal,16);ringY(x,y-22.5,NOZZLE+29,10.2,C.trim,.55,32);
 for(const ox of [-15,15])for(const oz of [15,43])boltY(x+ox,y-18.2,NOZZLE+oz,1.05);
 tri([x-3.4,y-19.3,NOZZLE+46],[x+3.4,y-19.3,NOZZLE+46],[x,y-19.3,NOZZLE+51],C.white);
 tri([x-1.3,y-19.4,NOZZLE+47],[x+1.3,y-19.4,NOZZLE+47],[x,y-19.4,NOZZLE+49.4],C.trim);
 for(let i=0;i<5;i++){box(x+19.2,y-8,NOZZLE+15+i*5,1.1,13,1.6,C.dark);box(x-20.3,y-8,NOZZLE+15+i*5,1.1,13,1.6,C.dark);}
 bevel(x-10,y-9,NOZZLE+5,20,18,8,2,C.rubber);bevel(x-7,y-6,NOZZLE+3,14,12,4,.8,C.gold);tube([x,y,NOZZLE],[x,y,NOZZLE+5],.42,C.gold,16,3.1);
 // Increase head housing to match the reference silhouette without moving the nozzle.
 const transform=p=>[x+(p[0]-x)*1.37,y+(p[1]-y)*1.28,NOZZLE+(p[2]-NOZZLE)*1.20],tn=n=>{const a=[n[0]/1.37,n[1]/1.28,n[2]/1.20],l=Math.hypot(...a)||1;return a.map(v=>v/l);};
 for(let i=headFaceStart;i<faces.length;i++){const f=faces[i];for(let j=0;j<3;j++)f[j]=transform(f[j]);if(f[4])f[4]=f[4].map(tn);}
 for(let i=headLineStart;i<lines.length;i++){const l=lines[i];l[0]=transform(l[0]);l[1]=transform(l[1]);}
 // Flexible filament / harness arc with darker protective tubing and reflective edge.
 group=4;let last=[x,y,NOZZLE+60];for(let i=1;i<=24;i++){const t=i/24,q=[x+(110-x)*t,y+(230-y)*t,NOZZLE+60+53*Math.sin(t*Math.PI)-6*t];tube(last,q,3.1,C.trim,16);line([last[0]-.9,last[1],last[2]+1.6],[q[0]-.9,q[1],q[2]+1.6],C.edge,.45);last=q;}
 return{faces,lines,decals,bedZ,head:[x,y,NOZZLE]};
}
function render(result,pos,view,w,h,filament=[67,195,220]){
 const pixels=new Uint8ClampedArray(w*h*4),depth=new Float32Array(w*h);depth.fill(Infinity);const cam=camera(view,w,h,result),P=cam.project,scale=cam.scale;
 const shade=(color,l)=>color.map(v=>clamp(Math.round(v*l),0,255));
 function dot(ix,iy,z,color){if(ix<0||ix>=w||iy<0||iy>=h)return;const k=iy*w+ix;if(z>=depth[k])return;depth[k]=z;const o=k*4;pixels[o]=color[0];pixels[o+1]=color[1];pixels[o+2]=color[2];pixels[o+3]=255;}
 function triangle(a,b,c,col){
  const u=P(...a),v=P(...b),q=P(...c),ax=v[0]-u[0],ay=v[1]-u[1],bx=q[0]-u[0],by=q[1]-u[1],ar=ax*by-ay*bx;if(Math.abs(ar)<1e-7)return;
  const x0=Math.max(0,Math.ceil(Math.min(u[0],v[0],q[0])-.5)),x1=Math.min(w-1,Math.floor(Math.max(u[0],v[0],q[0])-.5)),y0=Math.max(0,Math.ceil(Math.min(u[1],v[1],q[1])-.5)),y1=Math.min(h-1,Math.floor(Math.max(u[1],v[1],q[1])-.5));if(x0>x1||y0>y1)return;
  const m=b.map((x,i)=>x-a[i]),n=c.map((x,i)=>x-a[i]),normal=[m[1]*n[2]-m[2]*n[1],m[2]*n[0]-m[0]*n[2],m[0]*n[1]-m[1]*n[0]],l=Math.hypot(...normal)||1;for(let i=0;i<3;i++)normal[i]/=l;
  if(normal.reduce((s,n,i)=>s+n*cam.toward[i],0)<0)for(let i=0;i<3;i++)normal[i]*=-1;
  const key=[-.48,-.64,.6],fill=[.55,.47,.69],diff=Math.max(0,key.reduce((t,v,i)=>t+v*normal[i],0)),rim=Math.max(0,fill.reduce((t,v,i)=>t+v*normal[i],0));
  const half=key.map((v,i)=>v+cam.toward[i]),hl=Math.hypot(...half)||1,ndh=Math.max(0,half.reduce((t,v,i)=>t+v/hl*normal[i],0)),metal=[C.frame,C.edge,C.metal,C.silver,C.gold,C.base].includes(col),spec=Math.pow(ndh,metal?18:32)*(metal?42:9),lit=.58+.71*diff+.27*rim;
  const color=col.map((v,i)=>clamp(Math.round(v*lit+spec*(i===2?1.02:1)),0,255)),inv=1/ar;
  for(let y=y0;y<=y1;y++){let s=((x0+.5-u[0])*by-(y+.5-u[1])*bx)*inv,t=(ax*(y+.5-u[1])-ay*(x0+.5-u[0]))*inv;for(let x=x0;x<=x1;x++,s+=by*inv,t-=ay*inv){if(s<-.00001||t<-.00001||s+t>1.00001)continue;dot(x,y,u[2]+s*(v[2]-u[2])+t*(q[2]-u[2]),color);}}
 }
 function segment(a,b,col,r,bead=false){
  const p=P(a[0],a[1],a[2]),q=P(b[0],b[1],b[2]),dx=q[0]-p[0],dy=q[1]-p[1],dz=q[2]-p[2],rad=clamp(r*scale,bead?.67:.4,bead?6:9);
  if(Math.max(p[0],q[0])+rad<0||Math.min(p[0],q[0])-rad>=w||Math.max(p[1],q[1])+rad<0||Math.min(p[1],q[1])-rad>=h)return;
  // Clip extremely long out-of-range moves to avoid unbounded loops.
  let lo=0,hi=1;for(const [v,d,min,max] of [[p[0],dx,-rad,w+rad],[p[1],dy,-rad,h+rad]]){if(!d){if(v<min||v>max)return;}else{const t0=(min-v)/d,t1=(max-v)/d;lo=Math.max(lo,Math.min(t0,t1));hi=Math.min(hi,Math.max(t0,t1));}}if(lo>hi)return;
  const n=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))*(hi-lo))),rr=rad*rad,light=bead?shade(col,1.12):col,dark=bead?shade(col,.76):col;
  if(rad<1){for(let j=0;j<=n;j++){const t=lo+(hi-lo)*j/n;dot(Math.round(p[0]+dx*t),Math.round(p[1]+dy*t),p[2]+dz*t-r*.15,light);}return;}
  for(let j=0;j<=n;j++){const t=lo+(hi-lo)*j/n,xx=p[0]+dx*t,yy=p[1]+dy*t,z=p[2]+dz*t;for(let iy=Math.floor(yy-rad);iy<=yy+rad;iy++)for(let ix=Math.floor(xx-rad);ix<=xx+rad;ix++){const d=(ix-xx)**2+(iy-yy)**2;if(d<=rr)dot(ix,iy,z-Math.sqrt(rr-d)/scale,bead&&iy>yy+.2?dark:light);}}
 }
 let offset=0,machineModel=null;
 if(!view.part){
  const [sx,sy]=P(110,107.5,-81),rx=Math.max(12,scale*202),ry=Math.max(5,scale*(35+Math.abs(Math.sin(view.el||0))*85));
  for(let yy=Math.max(0,Math.floor(sy-ry));yy<Math.min(h,sy+ry);yy++)for(let xx=Math.max(0,Math.floor(sx-rx));xx<Math.min(w,sx+rx);xx++){const rr=((xx-sx)/rx)**2+((yy-sy)/ry)**2;if(rr<1){const off=(yy*w+xx)*4;pixels[off]=2;pixels[off+1]=6;pixels[off+2]=10;pixels[off+3]=Math.round(115*(1-rr)**2);}}
  machineModel=machine(pos);offset=machineModel.bedZ;for(const [a,b,c,col] of machineModel.faces)triangle(a,b,c,col);for(const [a,b,col,r] of machineModel.lines)segment(a,b,col,r);}
 else if(result){const z=result.min[2]-.5,ext=Math.max(1,...result.max.map((x,i)=>x-result.min[i])),step=ext/10;for(let i=-1;i<=11;i++){const x=result.min[0]+i*step,y=result.min[1]+i*step;segment([x,result.min[1]-step,z],[x,result.min[1]+11*step,z],[65,82,92],.02);segment([result.min[0]-step,y,z],[result.min[0]+11*step,y,z],[65,82,92],.02);}}
 let deposited=0;
 if(result&&pos){const data=result.data,S=14;let lastLayer=-1,lastZ=0,layerH=.2;for(let i=0;i<=pos.index&&i<result.count;i++){const o=i*S;if(!data[o+7])continue;const f=i===pos.index?pos.f:1;if(f<=0)continue;const x=data[o],y=data[o+1],z=data[o+2],x1=x+(data[o+3]-x)*f,y1=y+(data[o+4]-y)*f,z1=z+(data[o+5]-z)*f;const layer=data[o+8],height=data[o+5]-lastZ;if(layer!==lastLayer){if(height>=.06&&height<=.9)layerH=height;lastLayer=layer;lastZ=data[o+5];}
 // Bead width estimate from interpreted extrusion, 1.75 mm filament and observed layer spacing.
 const length=Math.hypot(data[o+3]-x,data[o+4]-y,data[o+5]-z),feed=data[o+11]-(i?data[o-S+11]:0),radius=feed>0&&length>.0001?clamp(feed*Math.PI*.875*.875/length/layerH/2,.08,.8):.235;
 segment([x,y,z+offset],[x1,y1,z1+offset],filament,radius,true);deposited++;}}
 return{pixels,deposited,bedZ:machineModel?.bedZ??null};
}
return{camera,machine,render,NOZZLE,materials:C};
});
