/* Complete depth-buffered software triangle renderer for devices without WebGL. */
(function(root,factory){const api=factory();if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.PrintLabSoft=api;})(typeof self!=='undefined'?self:globalThis,function(){
'use strict';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function project(x,y,z,m,w,h){const cw=m[3]*x+m[7]*y+m[11]*z+m[15];if(cw<=.001)return null;return[(m[0]*x+m[4]*y+m[8]*z+m[12])/cw*w*.5+w*.5, h*.5-(m[1]*x+m[5]*y+m[9]*z+m[13])/cw*h*.5,(m[2]*x+m[6]*y+m[10]*z+m[14])/cw];}
function render(mesh,camera,w,h,color,layerLines=false){
 const pix=new Uint8ClampedArray(w*h*4),depth=new Float32Array(w*h);depth.fill(Infinity);const a=mesh.vertices,m=camera.matrix,eye=camera.eye;
 const kl=Math.hypot(-.6,-.65,1.25),fl=Math.hypot(.95,.5,.75),kx=-.6/kl,ky=-.65/kl,kz=1.25/kl,fx=.95/fl,fy=.5/fl,fz=.75/fl;let count=0;
 for(let i=0;i<a.length;i+=18){
  const u=project(a[i],a[i+1],a[i+2],m,w,h),v=project(a[i+6],a[i+7],a[i+8],m,w,h),q=project(a[i+12],a[i+13],a[i+14],m,w,h);if(!u||!v||!q)continue;
  const x0=u[0],y0=u[1],x1=v[0],y1=v[1],x2=q[0],y2=q[1],area=(x1-x0)*(y2-y0)-(y1-y0)*(x2-x0);if(Math.abs(area)<1e-8)continue;
  const minx=Math.max(0,Math.ceil(Math.min(x0,x1,x2)-.5)),maxx=Math.min(w-1,Math.floor(Math.max(x0,x1,x2)-.5)),miny=Math.max(0,Math.ceil(Math.min(y0,y1,y2)-.5)),maxy=Math.min(h-1,Math.floor(Math.max(y0,y1,y2)-.5));if(minx>maxx||miny>maxy)continue;
  let nx=a[i+3],ny=a[i+4],nz=a[i+5];const cx=(a[i]+a[i+6]+a[i+12])/3,cy=(a[i+1]+a[i+7]+a[i+13])/3,cz=(a[i+2]+a[i+8]+a[i+14])/3;let dx=eye[0]-cx,dy=eye[1]-cy,dz=eye[2]-cz;const dl=Math.hypot(dx,dy,dz)||1;dx/=dl;dy/=dl;dz/=dl;
  if(nx*dx+ny*dy+nz*dz<0){nx=-nx;ny=-ny;nz=-nz;}
  const diff=Math.max(0,nx*kx+ny*ky+nz*kz),fill=Math.max(0,nx*fx+ny*fy+nz*fz),hh=Math.hypot(kx+dx,ky+dy,kz+dz)||1,spec=Math.pow(Math.max(0,(nx*(kx+dx)+ny*(ky+dy)+nz*(kz+dz))/hh),48)*(.17+.22*Math.max(0,Math.min(1,1-((color[0]*.2126+color[1]*.7152+color[2]*.0722)-.02)/.26)));
  const lum=color[0]*.2126+color[1]*.7152+color[2]*.0722,dark=Math.max(0,Math.min(1,1-(lum-.02)/.26)),light=.40+.58*diff+.18*fill,lift=.30+.70*diff+.45*fill,edge=Math.pow(1-Math.max(0,nx*dx+ny*dy+nz*dz),3)*(.10+.16*dark),inv=1/area;
  // barycentric coordinates are incremented across the scanline.
  const du=(y2-y0)*inv,dv=-(y1-y0)*inv,z0=u[2],z1=v[2],z2=q[2];
  const baseR=color[0]*light+.085*dark*lift,baseG=color[1]*light+.10*dark*lift,baseB=color[2]*light+.12*dark*lift,rz0=a[i+2],rz1=a[i+8],rz2=a[i+14];
  for(let y=miny;y<=maxy;y++){let b=((minx+.5-x0)*(y2-y0)-(y+.5-y0)*(x2-x0))*inv,c=((x1-x0)*(y+.5-y0)-(y1-y0)*(minx+.5-x0))*inv;
   for(let x=minx;x<=maxx;x++,b+=du,c+=dv){const aa=1-b-c;if(aa<-.00001||b<-.00001||c<-.00001)continue;const z=aa*z0+b*z1+c*z2,j=y*w+x;if(z>=depth[j])continue;depth[j]=z;let stripe=1;if(layerLines&&Math.abs(nz)<.95){const worldZ=(aa*rz0+b*rz1+c*rz2)*mesh.scale;stripe=.95+.05*Math.sin(worldZ*31.416);}const off=j*4;pix[off]=clamp((baseR*stripe+spec+edge)*255,0,255);pix[off+1]=clamp((baseG*stripe+spec+edge*1.3)*255,0,255);pix[off+2]=clamp((baseB*stripe+spec+edge*1.7)*255,0,255);pix[off+3]=255;count++;}
  }
 }
 return{pixels:pix,fragments:count};
}
return{project,render};
});
