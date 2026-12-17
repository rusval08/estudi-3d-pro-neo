/* K2 SE-inspired digital twin. Physical dimensions are illustrative; G-code positions remain in mm.
 * Orthographic camera, solid shaded machine, shared depth buffer and deposited toolpath. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.PrintLabStudio=api;})(typeof self!=='undefined'?self:globalThis,function(){
'use strict';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),TAU=Math.PI*2,NOZZLE=285;
const C={base:[41,48,57],dark:[25,31,38],edge:[77,87,96],metal:[95,107,117],silver:[146,158,168],bed:[53,59,61],rubber:[17,21,26],screen:[32,85,112],gold:[194,156,78],white:[211,223,227],cyan:[46,179,211]};
function camera(view,w,h,result){
 const part=!!view.part,ext=part&&result?result.max.map((x,i)=>Math.max(1,x-result.min[i])):[355,355,482],target=part&&result?result.min.map((x,i)=>(x+result.max[i])/2):[110,107.5,145];
 const az=view.az||0,el=clamp(view.el??.37,-1.553,1.553),sa=Math.sin(az),ca=Math.cos(az),se=Math.sin(el),ce=Math.cos(el),right=[-sa,ca,0],up=[-se*ca,-se*sa,ce],toward=[ce*ca,ce*sa,se];
 const pw=Math.max(1,ext.reduce((s,v,i)=>s+v*Math.abs(right[i]),0)),ph=Math.max(1,ext.reduce((s,v,i)=>s+v*Math.abs(up[i]),0));const scale=Math.min(w/(pw*(part?1.18:1.04)),h/(ph*(part?1.18:1.04)))*clamp(view.zoom||1,.35,8);
 const tx=w*.5+(view.panX||0)*w,ty=h*.50+(view.panY||0)*h;
 function project(x,y,z){x-=target[0];y-=target[1];z-=target[2];return[tx+(right[0]*x+right[1]*y)*scale,ty-(up[0]*x+up[1]*y+up[2]*z)*scale,-toward[0]*x-toward[1]*y-toward[2]*z];}
 return{project,scale,toward,part};
}
function machine(pos){
 const faces=[],lines=[];const position=pos||{x:110,y:107.5,z:100},x=clamp(position.x,0,220),y=clamp(position.y,0,215),z=clamp(position.z,0,245),bedZ=NOZZLE-z;
 function tri(a,b,c,color){faces.push([a,b,c,color]);}
 function quad(a,b,c,d,color){tri(a,b,c,color);tri(a,c,d,color);}
 function box(x,y,z,w,d,h,color){if(w<=0||d<=0||h<=0)return;const a=[x,y,z],b=[x+w,y,z],c=[x+w,y+d,z],e=[x,y+d,z],A=[x,y,z+h],B=[x+w,y,z+h],D=[x,y+d,z+h],E=[x+w,y+d,z+h];quad(a,e,c,b,color);quad(A,B,E,D,color);quad(a,b,B,A,color);quad(b,c,E,B,color);quad(c,e,D,E,color);quad(e,a,A,D,color);}
 function tube(a,b,r,color,n=12,r2=r){const delta=b.map((v,i)=>v-a[i]),len=Math.hypot(...delta);if(len<.0001)return;const u=delta.map(v=>v/len),v=Math.abs(u[2])<.9?[-u[1],u[0],0]:[u[2],0,-u[0]],vl=Math.hypot(...v),q=v.map(t=>t/vl),s=[u[1]*q[2]-u[2]*q[1],u[2]*q[0]-u[0]*q[2],u[0]*q[1]-u[1]*q[0]];for(let i=0;i<n;i++){const t=TAU*i/n,k=TAU*(i+1)/n,at=(p,rad,t)=>p.map((m,j)=>m+rad*(q[j]*Math.cos(t)+s[j]*Math.sin(t)));const a0=at(a,r,t),a1=at(a,r,k),b0=at(b,r2,t),b1=at(b,r2,k);quad(a0,a1,b1,b0,color);tri(a,a1,a0,color);tri(b,b0,b1,color);}}
 const line=(a,b,c,r=.5)=>lines.push([a,b,c,r]);
 const glyph={C:['01110','10001','10000','10000','10000','10001','01110'],R:['11110','10001','10001','11110','10100','10010','10001'],E:['11111','10000','10000','11110','10000','10000','11111'],A:['01110','10001','10001','11111','10001','10001','10001'],L:['10000','10000','10000','10000','10000','10000','11111'],I:['111','010','010','010','010','010','111'],T:['11111','00100','00100','00100','00100','00100','00100'],Y:['10001','10001','01010','00100','00100','00100','00100'],K:['10001','10010','10100','11000','10100','10010','10001'],'2':['01110','10001','00001','00010','00100','01000','11111'],S:['01111','10000','10000','01110','00001','00001','11110']};
 function letters(word,x,y,z,unit,color){for(const ch of word){const rows=glyph[ch];if(!rows){x+=unit*3;continue;}rows.forEach((row,i)=>[...row].forEach((v,j)=>{if(v==='1'){const a=x+j*unit,b=z+(6-i)*unit;quad([a,y,b],[a+unit,y,b],[a+unit,y,b+unit],[a,y,b+unit],color);}}));x+=(rows[0].length+1)*unit;}}

 // Open frame, two-tone structural beams and feet.
 box(-51,-50,-67,322,315,38,C.base);box(-49,-48,-29,318,311,5,C.edge);box(-48,-53,-54,316,5,21,C.dark);
 for(const xx of [-45,253])for(const yy of [-45,247]){box(xx,yy,-78,16,16,11,C.rubber);box(xx,yy,-24,18,18,355,C.base);box(xx+3,yy+3,-22,4,4,350,C.edge);box(xx+5,yy+5,320,8,8,10,C.metal);}
 for(const yy of [-45,247]){box(-45,yy,322,316,18,24,C.base);box(-41,yy+3,341,308,12,4,C.edge);}
 for(const xx of [-45,253]){box(xx,-27,322,18,274,24,C.base);box(xx+3,-23,341,12,266,4,C.edge);}letters('CREALITY',67,-45.1,330,1.9,[194,201,206]);
 // Rear panel, air slots, dual vertical lead screws and side guides.
 box(-20,244,-21,260,8,337,C.dark);box(-5,234,-13,230,10,78,C.base);
 for(let i=0;i<14;i++)box(34+i*11,232,18,5,2,26,C.rubber);
 for(const xx of [-21,241]){tube([xx,222,-22],[xx,222,320],3,C.silver,10);tube([xx,235,-20],[xx,235,319],4,C.metal,10);for(let z=-5;z<320;z+=13)line([xx-3,235,z],[xx+3,235,z+3.5],C.edge,.5);box(xx-11,212,bedZ-24,22,27,19,C.base);}
 // Z-lift supports and print platform move together; nozzle follows only X/Y.
 box(-26,199,bedZ-19,272,18,10,C.edge);box(-8,-8,bedZ-8,236,231,8,C.base);box(-2,-2,bedZ-.6,224,219,.6,C.bed);box(0,-8,bedZ-4,38,7,3,C.base);letters('K2 SE',2,-8.1,bedZ-5,.72,[187,198,202]);
 for(let i=0;i<=220;i+=20)line([i,0,bedZ+.04],[i,215,bedZ+.04],[65,72,74],.19);
 for(let i=0;i<=215;i+=20)line([0,i,bedZ+.04],[220,i,bedZ+.04],[65,72,74],.19);
 // Front touchscreen, black bezel and actual display on its angled face.
 const a=[154,-57,-38],b=[246,-57,-38],c=[246,-38,3],d=[154,-38,3];quad(a,b,c,d,C.rubber);
 const screen=(u,v)=>[154+92*u,-57+19*v-.7,-38+41*v];quad(screen(.06,.08),screen(.94,.08),screen(.94,.91),screen(.06,.91),C.screen);
 for(let j=0;j<3;j++){const v=.23+j*.20;quad(screen(.16,v),screen(.38,v),screen(.38,v+.11),screen(.16,v+.11),[36+j*9,150+j*7,194]);quad(screen(.44,v),screen(.86,v),screen(.86,v+.11),screen(.44,v+.11),[63,107,127]);}
 // XY gantry remains fixed at upper Z; its carriage tracks each interpreted movement.
 for(const xx of [-28,248]){tube([xx,-20,NOZZLE+28],[xx,240,NOZZLE+28],3.7,C.silver,10);box(xx-5,y-11,NOZZLE+22,10,22,14,C.dark);}
 box(-27,y-5,NOZZLE+23,274,10,13,C.metal);tube([-27,y-9,NOZZLE+19],[247,y-9,NOZZLE+19],2.7,C.silver,10);
 box(x-18,y-15,NOZZLE+7,36,29,44,C.dark);box(x-15,y-16.5,NOZZLE+11,30,3,33,C.base);box(x-18,y-14,NOZZLE+45,36,27,7,C.edge);
 tube([x,y-18,NOZZLE+29],[x,y-16.2,NOZZLE+29],10,C.rubber,24);tube([x,y-18.7,NOZZLE+29],[x,y-18,NOZZLE+29],3.3,C.metal,16);
 for(let i=0;i<7;i++){const t=i*TAU/7;line([x+3*Math.cos(t),y-19,NOZZLE+29+3*Math.sin(t)],[x+8*Math.cos(t+.45),y-19,NOZZLE+29+8*Math.sin(t+.45)],C.edge,.8);}
 box(x-10,y-9,NOZZLE+3,20,18,8,C.rubber);tube([x,y,NOZZLE],[x,y,NOZZLE+6],.42,C.gold,12,3);
 // Flexible filament guide, following the carriage, with a neutral loop above the rear.
 let last=[x,y,NOZZLE+50];for(let i=1;i<=16;i++){const t=i/16,q=[x+(110-x)*t,y+(230-y)*t,NOZZLE+50+38*Math.sin(t*Math.PI)-6*t];tube(last,q,1.6,C.white,7);last=q;}
 return{faces,lines,bedZ,head:[x,y,NOZZLE]};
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
  const lit=.46+.64*Math.max(0,-.43*normal[0]-.48*normal[1]+.76*normal[2])+.16*Math.max(0,.84*normal[0]+.37*normal[1]+.40*normal[2]),color=shade(col,lit),inv=1/ar;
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
 if(!view.part){machineModel=machine(pos);offset=machineModel.bedZ;for(const [a,b,c,col] of machineModel.faces)triangle(a,b,c,col);for(const [a,b,col,r] of machineModel.lines)segment(a,b,col,r);}
 else if(result){const z=result.min[2]-.5,ext=Math.max(1,...result.max.map((x,i)=>x-result.min[i])),step=ext/10;for(let i=-1;i<=11;i++){const x=result.min[0]+i*step,y=result.min[1]+i*step;segment([x,result.min[1]-step,z],[x,result.min[1]+11*step,z],[65,82,92],.02);segment([result.min[0]-step,y,z],[result.min[0]+11*step,y,z],[65,82,92],.02);}}
 let deposited=0;
 if(result&&pos){const data=result.data,S=14;let lastLayer=-1,lastZ=0,layerH=.2;for(let i=0;i<=pos.index&&i<result.count;i++){const o=i*S;if(!data[o+7])continue;const f=i===pos.index?pos.f:1;if(f<=0)continue;const x=data[o],y=data[o+1],z=data[o+2],x1=x+(data[o+3]-x)*f,y1=y+(data[o+4]-y)*f,z1=z+(data[o+5]-z)*f;const layer=data[o+8],height=data[o+5]-lastZ;if(layer!==lastLayer){if(height>=.06&&height<=.9)layerH=height;lastLayer=layer;lastZ=data[o+5];}
 // Bead width estimate from interpreted extrusion, 1.75 mm filament and observed layer spacing.
 const length=Math.hypot(data[o+3]-x,data[o+4]-y,data[o+5]-z),feed=data[o+11]-(i?data[o-S+11]:0),radius=feed>0&&length>.0001?clamp(feed*Math.PI*.875*.875/length/layerH/2,.08,.8):.235;
 segment([x,y,z+offset],[x1,y1,z1+offset],filament,radius,true);deposited++;}}
 return{pixels,deposited,bedZ:machineModel?.bedZ??null};
}
return{camera,machine,render,NOZZLE};
});
