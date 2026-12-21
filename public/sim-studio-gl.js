/* Local WebGL 2 studio: rounded geometry, material-specific illumination, soft shadow map,
 * epoxy grain and continuous G-code deposition. Deposited filament (any chosen colour)
 * is shaded as printed PLA: volumetric bead, layer grooves, specular sheen and rim light,
 * so dark colours such as black PLA stay readable against the dark bed.
 * No image projection or remote dependencies. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.PrintLabStudioGL=api;})(typeof self!=='undefined'?self:globalThis,function(){
'use strict';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const unit=v=>{const l=Math.hypot(...v)||1;return v.map(n=>n/l);};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const minus=(a,b)=>a.map((v,i)=>v-b[i]);
// Matrix derived directly from the tested fit/orbit camera so GPU and worker agree.
function matrix(cam,w,h,depth=850){
 const p=cam.project(0,0,0),x=cam.project(1,0,0),y=cam.project(0,1,0),z=cam.project(0,0,1);
 const col=q=>[(q[0]-p[0])*2/w,-(q[1]-p[1])*2/h,(q[2]-p[2])/depth,0];
 return new Float32Array([...col(x),...col(y),...col(z),p[0]*2/w-1,1-p[1]*2/h,p[2]/depth,1]);
}
const vhead='#version 300 es\nprecision highp float;\n';
const mainVS=vhead+`
layout(location=0)in vec3 aPosition;layout(location=1)in vec3 aNormal;layout(location=2)in vec3 aColor;layout(location=3)in float aKind;layout(location=7)in float aGroup;
uniform mat4 uMatrix,uLight;uniform vec3 uMotion;out vec3 vPos,vNormal,vColor;out vec4 vShadow;flat out float vKind;out float vAcross;flat out vec3 vSide,vFacing;
void main(){vAcross=0.;vSide=vec3(0.);vFacing=vec3(0.,0.,1.);vPos=aPosition;if(aGroup>.5&&aGroup<1.5)vPos.z+=uMotion.z;else if(aGroup>1.5&&aGroup<2.5)vPos.y+=uMotion.y;else if(aGroup>2.5&&aGroup<3.5)vPos.xy+=uMotion.xy;else if(aGroup>3.5)vPos.xy+=uMotion.xy*(1.-clamp((aPosition.y-25.)/205.,0.,1.));vNormal=aNormal;vColor=aColor;vKind=aKind;vShadow=uLight*vec4(vPos,1.);gl_Position=uMatrix*vec4(vPos,1.);}`;
// A camera-facing bead ribbon uses six vertices per deposited move; the fragment
// shader reconstructs the cylindrical normal. Even large jobs keep curved
// lighting rather than degenerating into flat, solid-colour GL_LINES.
const pathVS=vhead+`
layout(location=0)in vec3 aRing;layout(location=4)in vec3 aA;layout(location=5)in vec3 aB;layout(location=6)in float aR;
uniform mat4 uMatrix,uLight;uniform vec3 uFilament,uEye;uniform float uOffset,uFraction,uPixelRadius,uOpacity;uniform int uLast;
out vec3 vPos,vNormal,vColor;out vec4 vShadow;flat out float vKind;out float vAcross;flat out vec3 vSide,vFacing;
void main(){vec3 b=mix(aA,aB,gl_InstanceID==uLast?uFraction:1.);vec3 delta=b-aA;vec3 d=length(delta)>0.00001?normalize(delta):vec3(1.,0.,0.);
vec3 f=uEye-d*dot(uEye,d);if(length(f)<.0001)f=cross(d,abs(d.z)>.9?vec3(0.,1.,0.):vec3(0.,0.,1.));f=normalize(f);vec3 side=normalize(cross(d,f));
float r=max(aR*1.12,uPixelRadius);vAcross=aRing.x;vSide=side;vFacing=f;vNormal=f;
vPos=mix(aA,b,aRing.z)+side*aRing.x*r+d*(aRing.z*2.-1.)*r*.36+vec3(0.,0.,uOffset);
vColor=uFilament;vKind=uOpacity<.999?8.:6.;vShadow=uLight*vec4(vPos,1.);gl_Position=uMatrix*vec4(vPos,1.);}`;
const fs=vhead+`
in vec3 vPos,vNormal,vColor;in vec4 vShadow;flat in float vKind;in float vAcross;flat in vec3 vSide,vFacing;out vec4 outColor;
uniform vec3 uEye;uniform sampler2D uShadow;uniform float uTexel,uHasShadow,uOpacity,uLayerH,uZOffset;
float hash(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
float shadow(vec3 n,vec3 key){
 if(uHasShadow<.5)return 1.;
 vec3 p=vShadow.xyz/vShadow.w*.5+.5;
 if(any(lessThan(p,vec3(0.)))||any(greaterThan(p,vec3(1.))))return 1.;
 float bias=.00050+.0011*(1.-max(0.,dot(n,key)));float lit=0.;
 for(int i=-2;i<=2;i++){for(int j=-2;j<=2;j++){float depth=texture(uShadow,p.xy+vec2(float(i),float(j))*uTexel*1.35).r;lit+=step(p.z-bias,depth);}}
 return mix(.22,1.,lit/25.);
}
float highlight(vec3 r,vec3 l,float power){return pow(max(dot(r,l),0.),power);}
void main(){
 vec3 n=normalize(vNormal);if(vKind>5.5&&vKind<6.5){float a=clamp(vAcross,-.98,.98);n=normalize(vSide*a+vFacing*sqrt(max(.02,1.-a*a)));}
 if(dot(n,uEye)<0.)n=-n;
 if(vKind>7.5){outColor=vec4(vec3(.72,.83,.88),uOpacity);return;}
 vec3 key=normalize(vec3(-.43,-.56,.74)),fill=normalize(vec3(.82,-.26,.51)),rim=normalize(vec3(.24,.83,.5));
 float sh=shadow(n,key);
 if(vKind>6.5&&vKind<7.5){
  vec2 q=(vPos.xy-vec2(110.,107.5))/vec2(260.,242.);float r=length(q);
  float nearContact=exp(-r*r*5.5);float a=(1.-smoothstep(.72,1.22,r))*.76;
  vec3 c=mix(vec3(.075,.105,.139),vec3(.18,.22,.27),.7*sh)*(1.-nearContact*.38);
  outColor=vec4(c,a);return;
 }
 vec3 r=reflect(-uEye,n);
 float metal=vKind<.5?.7:vKind<1.5?.93:0.;
 bool bead=vKind>5.5&&vKind<6.5;
 float rough=vKind<.5?.33:vKind<1.5?.19:vKind<2.5?.64:vKind<3.5?.84:vKind<4.5?.12:bead?.42:.49;
 vec3 base=pow(vColor,vec3(2.2));
 float grain=hash(floor(vPos*(vKind>2.5&&vKind<3.5?5.8:3.3)));
 float noise=(grain-.5)*(vKind>2.5&&vKind<3.5?.27:vKind<.5?.095:.035);
 base*=1.+noise;
 // Printed-PLA relief for every filament colour: a groove at each layer
 // boundary (spacing = real layer height) and darker bead edges where
 // neighbouring lines meet, so the part reads as stacked extrusions.
 float darkBoost=0.;
 if(bead){
  float phase=fract((vPos.z-uZOffset)/max(uLayerH,.05));
  float groove=.86+.14*(.5-.5*cos(phase*6.28318));
  float across=abs(clamp(vAcross,-1.,1.));
  float edgeShade=mix(1.,.70,smoothstep(.55,1.,across));
  base*=groove*edgeShade;
  float lum=dot(base,vec3(.2126,.7152,.0722));
  darkBoost=clamp(1.-lum*6.,0.,1.);
 }
 float sky=.26+.20*max(n.z,0.)+.06*max(n.x,0.);
 // Softboxes are extended highlights, not single point-light plastic shine.
 float broad=highlight(r,key,mix(4.,24.,1.-rough));
 float side=highlight(r,fill,mix(4.,30.,1.-rough));
 float edge=highlight(r,rim,mix(7.,45.,1.-rough));
 float stripl=highlight(r,normalize(vec3(-.45,-.75,.48)),mix(8.,65.,1.-rough));
 float f=pow(1.-clamp(dot(n,uEye),0.,1.),4.);
 float nl=max(dot(n,key),0.),nf=max(dot(n,fill),0.),nr=max(dot(n,rim),0.);
 vec3 f0=mix(vec3(.035),base,metal)+vec3(.045)*darkBoost;
 vec3 ambient=base*sky*(1.-metal*.35)+darkBoost*vec3(.012,.013,.016)*(.35+.65*max(n.z,0.));
 vec3 diffuse=base*(1.-metal*.48)*(1.26*nl*sh+.40*nf+.25*nr);
 vec3 gloss=(f0+(1.-f0)*f*.25)*(1.22*broad*sh+.75*side+.58*edge+1.15*stripl*sh)*(1.+.9*darkBoost);
 // Warm studio main light, cool large rim, metallic creases and subtle grazing reflection.
 vec3 c=ambient+diffuse*vec3(1.05,1.01,.97)+gloss+vec3(.035,.045,.06)*f;
 // Cool rim so dark filament separates from the dark bed and frame.
 if(bead)c+=darkBoost*vec3(.045,.058,.078)*pow(1.-clamp(dot(n,uEye),0.,1.),3.)*(.35+.65*nr);
 if(vKind>3.5&&vKind<4.5)c=base*.42+vec3(.10,.12,.15)*(side*.33+broad*.46+f*.42);
 if(vKind>4.5&&vKind<5.5)c=base*(.65+.55*nl)+.012;
 c=c/(1.+c*.36);
 outColor=vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),1.);
}`;
const shadowFS=vhead+`void main(){}`;
const decalVS=vhead+`layout(location=0)in vec3 aPosition;layout(location=1)in vec2 aUV;uniform mat4 uMatrix;out vec2 vUV;void main(){vUV=aUV;gl_Position=uMatrix*vec4(aPosition,1.);}`;
const decalFS=vhead+`in vec2 vUV;uniform sampler2D uDecal;out vec4 outColor;void main(){vec4 c=texture(uDecal,vUV);if(c.a<.05)discard;outColor=c;}`;
function program(gl,vs,fs){const p=gl.createProgram();for(const [kind,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){const s=gl.createShader(kind);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const e=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error(e);}gl.attachShader(p,s);gl.deleteShader(s);}gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));const u={};for(const k of ['uMatrix','uLight','uEye','uShadow','uTexel','uHasShadow','uFilament','uOffset','uFraction','uPixelRadius','uOpacity','uLast','uDecal','uMotion','uLayerH','uZOffset'])u[k]=gl.getUniformLocation(p,k);return {p,u};}
function material(col,C){
 if(col===C.screen)return 4;if(col===C.bed)return 3;if(col===C.white||col===C.warning||col===C.cyan)return 5;
 if(col===C.silver||col===C.gold||col===C.metal||col[0]>165&&col[0]<200&&col[1]>165)return 1;
 return col===C.frame||col===C.base||col===C.edge?0:2;
}
function geometry(model,C){
 const verts=[],emit=(p,n,c,k,group=0)=>verts.push(...p,...n,c[0]/255,c[1]/255,c[2]/255,k,group);
 for(const face of model.faces){const [a,b,c,col,ns]=face,flat=unit(cross(minus(b,a),minus(c,a))),kind=material(col,C);for(let i=0;i<3;i++)emit(face[i],ns?.[i]||flat,col,kind,face[5]);}
 // Small bolts, helical thread traces, fan rings and lettering are actual 3D strokes.
 for(const [a,b,col,r,group,decal] of model.lines){if(decal)continue;
  const axis=unit(minus(b,a));if(Math.hypot(...axis)<.01)continue;
  const u=unit(cross(axis,Math.abs(axis[2])>.9?[0,1,0]:[0,0,1])),v=cross(axis,u),at=(p,t)=>p.map((x,i)=>x+r*(u[i]*Math.cos(t)+v[i]*Math.sin(t))),n=t=>u.map((x,i)=>x*Math.cos(t)+v[i]*Math.sin(t)),k=material(col,C);
  for(let j=0;j<4;j++){const t=j*Math.PI/2,q=(j+1)*Math.PI/2;const a0=at(a,t),a1=at(a,q),b0=at(b,t),b1=at(b,q),n0=n(t),n1=n(q);for(const [p,n] of [[a0,n0],[a1,n1],[b1,n1],[a0,n0],[b1,n1],[b0,n0]])emit(p,n,col,k,group);}
 }
 return new Float32Array(verts);
}
function deposited(result,auxiliary=false){
 if(!result)return {data:new Float32Array(0),indices:new Int32Array(0),layerH:.2};
 const d=result.data,s=14,capacity=(auxiliary?result.auxiliaryCount:result.partCount)??result.count,instances=new Float32Array(capacity*7),indices=new Int32Array(capacity);let count=0,lastLayer=-1,lastZ=0,layerH=.2;
 for(let i=0;i<result.count;i++){const o=i*s;if(!d[o+7])continue;const layer=d[o+8],height=d[o+5]-lastZ;if(layer!==lastLayer){if(height>=.06&&height<=.9)layerH=height;lastLayer=layer;lastZ=d[o+5];}
  if(Boolean(result.roles?.[i])!==auxiliary)continue;
  const dist=Math.hypot(d[o+3]-d[o],d[o+4]-d[o+1],d[o+5]-d[o+2]),feed=d[o+11]-(i?d[o-s+11]:0),r=feed>0&&dist>.0001?clamp(feed*Math.PI*.875*.875/dist/layerH/2,.08,.8):.235;
  instances.set(d.subarray(o,o+6),count*7);instances[count*7+6]=r;indices[count++]=i;
 }
 return {data:instances.subarray(0,count*7),indices:indices.subarray(0,count),layerH};
}
function progress(indices,pos){if(!pos)return{count:0,fraction:1};let l=0,r=indices.length;while(l<r){const m=(l+r)>>>1;if(indices[m]<=pos.index)l=m+1;else r=m;}return{count:l,fraction:l&&indices[l-1]===pos.index?pos.f:1};}
function ribbons(){return new Float32Array([-1,0,0,1,0,0,1,0,1,-1,0,0,1,0,1,-1,0,1]);}
function floorData(){const a=[];for(const p of [[-185,-160,-83],[405,-160,-83],[405,375,-83],[-185,-160,-83],[405,375,-83],[-185,375,-83]])a.push(...p,0,0,1,.1,.12,.14,7,0);return new Float32Array(a);}
class Studio{
 constructor(canvas,S){this.canvas=canvas;this.S=S;const g=this.gl=canvas.getContext('webgl2',{alpha:true,antialias:true,stencil:true,premultipliedAlpha:true,preserveDrawingBuffer:true,powerPreference:'high-performance'});if(!g)throw Error('WebGL 2 no disponible');
 this.surface=program(g,mainVS,fs);this.path=program(g,pathVS,fs);this.depth=program(g,mainVS,shadowFS);this.pathDepth=program(g,pathVS,shadowFS);this.decals=program(g,decalVS,decalFS);
 this.model=g.createBuffer();this.sceneVAO=this.meshVAO(this.model);this.floor=g.createBuffer();this.floorVAO=this.meshVAO(this.floor);g.bindBuffer(g.ARRAY_BUFFER,this.floor);g.bufferData(g.ARRAY_BUFFER,floorData(),g.STATIC_DRAW);
 this.instanceBuffer=g.createBuffer();this.auxBuffer=g.createBuffer();this.ring=g.createBuffer();g.bindBuffer(g.ARRAY_BUFFER,this.ring);g.bufferData(g.ARRAY_BUFFER,ribbons(),g.STATIC_DRAW);
 this.pathVAO=this.instanceVAO(this.ring,this.instanceBuffer);this.auxVAO=this.instanceVAO(this.ring,this.auxBuffer);this.hasStencil=g.getParameter(g.STENCIL_BITS)>0;if(!this.hasStencil)throw Error("Transparència sense stencil: motor local de reserva");
 this.decalBuffer=g.createBuffer();this.decalVAO=g.createVertexArray();g.bindVertexArray(this.decalVAO);g.bindBuffer(g.ARRAY_BUFFER,this.decalBuffer);g.enableVertexAttribArray(0);g.vertexAttribPointer(0,3,g.FLOAT,false,20,0);g.enableVertexAttribArray(1);g.vertexAttribPointer(1,2,g.FLOAT,false,20,12);g.bindVertexArray(null);
 this.textures={};this.initDecals();this.size=Math.min(1536,g.getParameter(g.MAX_TEXTURE_SIZE));this.shadow=g.createTexture();g.bindTexture(g.TEXTURE_2D,this.shadow);g.texImage2D(g.TEXTURE_2D,0,g.DEPTH_COMPONENT24,this.size,this.size,0,g.DEPTH_COMPONENT,g.UNSIGNED_INT,null);
 g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.NEAREST);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.NEAREST);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);
 this.fbo=g.createFramebuffer();g.bindFramebuffer(g.FRAMEBUFFER,this.fbo);g.framebufferTexture2D(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.TEXTURE_2D,this.shadow,0);g.drawBuffers([g.NONE]);g.readBuffer(g.NONE);this.hasShadow=g.checkFramebufferStatus(g.FRAMEBUFFER)===g.FRAMEBUFFER_COMPLETE;g.bindFramebuffer(g.FRAMEBUFFER,null);
 g.enable(g.DEPTH_TEST);g.depthFunc(g.LEQUAL);g.disable(g.CULL_FACE);g.clearColor(0,0,0,0);this.previous=null;this.pathInfo=deposited(null);this.auxInfo=deposited(null,true);this.modelKey='';this.currentModel=null;
 }
 meshVAO(buffer){const g=this.gl,v=g.createVertexArray();g.bindVertexArray(v);g.bindBuffer(g.ARRAY_BUFFER,buffer);for(const [i,n,off] of [[0,3,0],[1,3,12],[2,3,24],[3,1,36],[7,1,40]]){g.enableVertexAttribArray(i);g.vertexAttribPointer(i,n,g.FLOAT,false,44,off);}g.bindVertexArray(null);return v;}
 instanceVAO(base,buffer){const g=this.gl,v=g.createVertexArray();g.bindVertexArray(v);g.bindBuffer(g.ARRAY_BUFFER,base);g.enableVertexAttribArray(0);g.vertexAttribPointer(0,3,g.FLOAT,false,12,0);g.bindBuffer(g.ARRAY_BUFFER,buffer);for(const [i,n,o] of [[4,3,0],[5,3,12],[6,1,24]]){g.enableVertexAttribArray(i);g.vertexAttribPointer(i,n,g.FLOAT,false,28,o);g.vertexAttribDivisor(i,1);}g.bindVertexArray(null);return v;}
 initDecals(){const g=this.gl;
 for(const [name,w,h] of [['brand',1024,180],['bed',512,140],['volume',1024,100],['screen',512,512]]){const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');x.textAlign='center';x.textBaseline='middle';
  if(name==='brand'){x.fillStyle='#eeeef0';x.font='italic 750 126px Arial,sans-serif';x.fillText('CREALITY',w/2,h/2,w*.94);}
  if(name==='bed'){x.fillStyle='#dedfe0';x.fillRect(2,2,w-4,h-4);x.fillStyle='#1f2022';x.font='bold 110px Arial';x.fillText('K2 SE',w/2,h/2,w*.93);}
  if(name==='volume'){x.fillStyle='#cfced0';x.font='500 65px Arial';x.fillText('220 × 215 × 245 mm',w/2,h/2,w*.96);}
  if(name==='screen'){x.strokeStyle='#8cce59';x.lineWidth=20;x.lineJoin='round';x.beginPath();x.moveTo(256,72);x.lineTo(152,252);x.lineTo(255,211);x.lineTo(355,252);x.closePath();x.stroke();x.fillStyle='#d9dbdc';x.font='italic bold 73px Arial';x.fillText('CREALITY',256,329,460);}
  const tex=g.createTexture();g.bindTexture(g.TEXTURE_2D,tex);g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL,true);g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,c);g.generateMipmap(g.TEXTURE_2D);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);this.textures[name]=tex;
 }g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL,false);}
 update(result,pos,part){const g=this.gl;if(result!==this.previous){this.previous=result;this.pathInfo=deposited(result);this.auxInfo=deposited(result,true);this.layerH=this.pathInfo.layerH||.2;g.bindBuffer(g.ARRAY_BUFFER,this.instanceBuffer);g.bufferData(g.ARRAY_BUFFER,this.pathInfo.data,g.STATIC_DRAW);g.bindBuffer(g.ARRAY_BUFFER,this.auxBuffer);g.bufferData(g.ARRAY_BUFFER,this.auxInfo.data,g.STATIC_DRAW);}
 if(part)return;this.motion=pos?[clamp(pos.x,0,220)-110,clamp(pos.y,0,215)-25,180-clamp(pos.z,0,245)]:[0,0,0];
 if(!this.currentModel){this.currentModel=this.S.machine();const a=geometry(this.currentModel,this.S.materials);this.modelCount=a.length/11;g.bindBuffer(g.ARRAY_BUFFER,this.model);g.bufferData(g.ARRAY_BUFFER,a,g.STATIC_DRAW);}

 }
 use(obj,mat,lm,eye){const g=this.gl;g.useProgram(obj.p);g.uniformMatrix4fv(obj.u.uMatrix,false,mat);g.uniformMatrix4fv(obj.u.uLight,false,lm);g.uniform3fv(obj.u.uEye,eye);g.uniform1i(obj.u.uShadow,0);g.uniform1f(obj.u.uTexel,1/this.size);g.uniform1f(obj.u.uHasShadow,this.hasShadow?1:0);g.uniform3fv(obj.u.uMotion,this.motion||[0,0,0]);g.uniform1f(obj.u.uLayerH,this.layerH||.2);}
 drawPath(obj,mat,lm,eye,prog,offset,filament,pixelRadius,auxiliary=false,opacity=1){if(!prog.count)return;const g=this.gl;this.use(obj,mat,lm,eye);g.uniform3fv(obj.u.uFilament,filament.map(n=>n/255));g.uniform1f(obj.u.uOffset,offset);g.uniform1f(obj.u.uFraction,prog.fraction);g.uniform1f(obj.u.uPixelRadius,pixelRadius);g.uniform1f(obj.u.uOpacity,opacity);g.uniform1f(obj.u.uZOffset,offset);g.uniform1i(obj.u.uLast,prog.count-1);g.bindVertexArray(auxiliary?this.auxVAO:this.pathVAO);g.drawArraysInstanced(g.TRIANGLES,0,6,prog.count);}
 drawDecals(mat){const g=this.gl,p=this.decals;g.useProgram(p.p);g.uniformMatrix4fv(p.u.uMatrix,false,mat);g.uniform1i(p.u.uDecal,1);g.activeTexture(g.TEXTURE1);g.bindVertexArray(this.decalVAO);g.enable(g.BLEND);g.blendFunc(g.SRC_ALPHA,g.ONE_MINUS_SRC_ALPHA);g.depthMask(false);for(const d of this.currentModel?.decals||[]){const ps=d.points,uv=[[0,0],[1,0],[1,1],[0,1]],a=[];for(const i of [0,1,2,0,2,3])a.push(ps[i][0],ps[i][1],ps[i][2]+(d.group===1?this.motion[2]:0),...uv[i]);g.bindBuffer(g.ARRAY_BUFFER,this.decalBuffer);g.bufferData(g.ARRAY_BUFFER,new Float32Array(a),g.DYNAMIC_DRAW);g.bindTexture(g.TEXTURE_2D,this.textures[d.kind]);g.drawArrays(g.TRIANGLES,0,6);}g.depthMask(true);g.disable(g.BLEND);g.activeTexture(g.TEXTURE0);}
 render(result,pos,view,w,h,filament){const g=this.gl;if(g.isContextLost())throw Error('Context WebGL interromput');if(this.canvas.width!==w)this.canvas.width=w;if(this.canvas.height!==h)this.canvas.height=h;
 const part=Boolean(view.part&&result),cam=this.S.camera(view,w,h,result),extent=part?Math.hypot(...(result.partMax||result.max).map((x,i)=>x-(result.partMin||result.min)[i])):0,depth=Math.max(850,extent*2),mat=matrix(cam,w,h,depth);
 const lightCam=this.S.camera({az:-2.23,el:.92,zoom:.96,part},this.size,this.size,result),lightMat=matrix(lightCam,this.size,this.size,depth),eye=cam.toward;
 this.update(result,pos,part);const prog=progress(this.pathInfo.indices,pos),aux=progress(this.auxInfo.indices,pos),mode=view.aux||'ghost',offset=part?0:(this.currentModel?.bedZ??0)+(this.motion?.[2]??0);
 if(this.hasShadow){g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,null);g.bindFramebuffer(g.FRAMEBUFFER,this.fbo);g.viewport(0,0,this.size,this.size);g.clear(g.DEPTH_BUFFER_BIT);g.enable(g.POLYGON_OFFSET_FILL);g.polygonOffset(1.4,1.8);
 if(!part){this.use(this.depth,lightMat,lightMat,eye);g.bindVertexArray(this.sceneVAO);g.drawArrays(g.TRIANGLES,0,this.modelCount);}
 this.drawPath(this.pathDepth,lightMat,lightMat,lightCam.toward,prog,offset,filament,.55/lightCam.scale);
 if(mode==='solid')this.drawPath(this.pathDepth,lightMat,lightMat,lightCam.toward,aux,offset,[184,198,207],.55/lightCam.scale,true);
 g.disable(g.POLYGON_OFFSET_FILL);g.bindFramebuffer(g.FRAMEBUFFER,null);}
 g.viewport(0,0,w,h);g.clearStencil(0);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT|g.STENCIL_BUFFER_BIT);g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,this.shadow);
 if(!part){this.use(this.surface,mat,lightMat,eye);if(view.el>0){g.enable(g.BLEND);g.blendFunc(g.SRC_ALPHA,g.ONE_MINUS_SRC_ALPHA);g.depthMask(false);g.bindVertexArray(this.floorVAO);g.drawArrays(g.TRIANGLES,0,6);g.depthMask(true);g.disable(g.BLEND);}g.bindVertexArray(this.sceneVAO);g.drawArrays(g.TRIANGLES,0,this.modelCount);}
 this.drawPath(this.path,mat,lightMat,eye,prog,offset,filament,.58/cam.scale);
 if(mode==='solid')this.drawPath(this.path,mat,lightMat,eye,aux,offset,[184,198,207],.58/cam.scale,true);
 // Draw ghosted auxiliaries only once per pixel. Hundreds of overlapping
 // strands cannot accumulate into a solid block, and opaque geometry occludes them.
 if(mode==='ghost'&&aux.count&&this.hasStencil){g.enable(g.STENCIL_TEST);g.stencilMask(0xff);g.stencilFunc(g.EQUAL,0,0xff);g.stencilOp(g.KEEP,g.KEEP,g.INCR);g.enable(g.BLEND);g.blendFuncSeparate(g.SRC_ALPHA,g.ONE_MINUS_SRC_ALPHA,g.ONE,g.ONE_MINUS_SRC_ALPHA);g.depthMask(false);this.drawPath(this.path,mat,lightMat,eye,aux,offset,[184,198,207],.38/cam.scale,true,.22);g.depthMask(true);g.disable(g.BLEND);g.disable(g.STENCIL_TEST);}

 if(!part)this.drawDecals(mat);g.bindVertexArray(null);
 }
}
return {Studio,matrix,geometry,deposited,progress};
});
