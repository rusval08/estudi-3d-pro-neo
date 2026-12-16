/* Full mesh geometry for the offline viewer; normalized coordinates preserve proportions. */
(function(root,factory){const api=factory();if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.PrintLabMesh=api;})(typeof self!=='undefined'?self:globalThis,function(){
'use strict';
const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>{const n=Math.hypot(...a);return n>1e-12?a.map(v=>v/n):[0,0,1];};
function prepare(points){
 if(!(points instanceof Float32Array)||points.length<9||points.length%9)throw Error('Malla sense triangles.');
 const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];for(let i=0;i<points.length;i++){const v=points[i],k=i%3;if(!Number.isFinite(v))throw Error('Coordenades no vàlides.');min[k]=Math.min(min[k],v);max[k]=Math.max(max[k],v);}
 const dims=max.map((v,i)=>v-min[i]),scale=Math.max(...dims);if(!(scale>0))throw Error('La malla no té dimensions vàlides.');
 const center=max.map((v,i)=>(min[i]+v)/2),vertices=new Float32Array(points.length*2);let w=0;
 for(let i=0;i<points.length;i+=9){const ax=points[i],ay=points[i+1],az=points[i+2],ux=points[i+3]-ax,uy=points[i+4]-ay,uz=points[i+5]-az,vx=points[i+6]-ax,vy=points[i+7]-ay,vz=points[i+8]-az;const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,len=Math.hypot(nx,ny,nz);if(len<1e-14)continue;for(let j=0;j<9;j+=3){vertices[w++]=(points[i+j]-center[0])/scale;vertices[w++]=(points[i+j+1]-center[1])/scale;vertices[w++]=(points[i+j+2]-center[2])/scale;vertices[w++]=nx/len;vertices[w++]=ny/len;vertices[w++]=nz/len;}}
 if(!w)throw Error('La malla no conté superfícies vàlides.');
 return {vertices:w===vertices.length?vertices:vertices.slice(0,w),count:w/6,dims,scale,normalized:dims.map(x=>x/scale)};
}
function multiply(a,b){const out=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)for(let k=0;k<4;k++)out[c*4+r]+=a[k*4+r]*b[c*4+k];return out;}
function perspective(fov,aspect,near,far){const f=1/Math.tan(fov/2),nf=1/(near-far);return new Float32Array([f/aspect,0,0,0,0,f,0,0,0,0,(far+near)*nf,-1,0,0,2*far*near*nf,0]);}
function lookAt(eye,target,up=[0,0,1]){const z=unit(sub(eye,target)),x=unit(cross(up,z)),y=cross(z,x);return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1]);}
function camera(az,el,zoom,aspect,target=[0,0,0]){const dist=2.20/Math.min(1,aspect),eye=[target[0]+dist*Math.cos(el)*Math.cos(az),target[1]+dist*Math.cos(el)*Math.sin(az),target[2]+dist*Math.sin(el)];return{eye,matrix:multiply(perspective(2*Math.atan(Math.tan(Math.PI/8)/zoom),aspect,.012,60),lookAt(eye,target))};}
return{prepare,multiply,perspective,lookAt,camera};
});
