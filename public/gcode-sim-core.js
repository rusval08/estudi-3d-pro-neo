/* Offline toolpath preview; never emits or executes printer commands. */
(function(root){'use strict';
const STRIDE=14, MAX_SEGMENTS=600000, BED=[220,215,245];
// Roles affect visualisation only. Unknown/untagged extrusion stays part-coloured.
const ROLE={PART:0,AUXILIARY:1};
function featureRole(value){
  const name=String(value).trim().toLowerCase().replace(/[_-]+/g," ").replace(/\s+/g," ");
  return /^(?:support(?:\b|material)|brim\b|skirt\b|raft\b|prime(?:\s+tower|\s+line)?\b|purge\b|wipe\s+tower\b|ooze\s+shield\b|draft\s+shield\b)/.test(name)?ROLE.AUXILIARY:ROLE.PART;
}
const FIELD={x0:0,y0:1,z0:2,x1:3,y1:4,z1:5,end:6,deposit:7,layer:8,nozzle:9,bed:10,filament:11,speed:12,fan:13};
function estimateComment(comment){
  const simple=comment.match(/^\s*TIME\s*:\s*(\d+(?:\.\d+)?)\s*$/i);if(simple)return Number(simple[1]);
  const human=comment.match(/^\s*(?:estimated printing time(?:\s*\(normal mode\))?|total estimated time|estimated total printing time)\s*[:=]\s*(.+)$/i);if(!human)return null;
  let value=0,found=false;for(const m of human[1].matchAll(/(\d+(?:\.\d+)?)\s*([dhms])\b/gi)){found=true;value+=Number(m[1])*({d:86400,h:3600,m:60,s:1})[m[2].toLowerCase()];}return found?value:null;
}
function parse(source){
  if(typeof source!=='string'||!source.trim()||source.includes('\0'))throw Error('El fitxer no és G-code de text.');
  let x=0,y=0,z=0,e=0,ox=0,oy=0,oz=0,absolute=true,extrusionMode=null,unit=1,feed=0,nozzle=NaN,bed=NaN,fan=NaN,plane=17,seconds=0,filament=0,debt=0,layer=0,lastLayerZ=null,total=0,deposits=0,estimated=null,material=null,waits=0,unbounded=0;
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],partMin=[Infinity,Infinity,Infinity],partMax=[-Infinity,-Infinity,-Infinity],unsupported=new Set(),roles=new Uint8Array(MAX_SEGMENTS),preview=new Float32Array(MAX_SEGMENTS*STRIDE);let stored=0,stride=1,last=null,lastRole=0,role=ROLE.PART,auxiliaryCount=0,partCount=0,featureTags=0;
  function put(a,b,dt,extrusion,velocity){
    if(!Number.isFinite(dt)||dt<0||dt>86400)throw Error('Durada de moviment no vàlida.');
    const landed=extrusion>1e-8&&Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2])>1e-7;
    if(landed){if(lastLayerZ===null||Math.abs(b[2]-lastLayerZ)>.015){layer++;lastLayerZ=b[2];}deposits++;if(role===ROLE.AUXILIARY)auxiliaryCount++;else partCount++;for(let k=0;k<3;k++){min[k]=Math.min(min[k],a[k],b[k]);max[k]=Math.max(max[k],a[k],b[k]);if(role===ROLE.PART){partMin[k]=Math.min(partMin[k],a[k],b[k]);partMax[k]=Math.max(partMax[k],a[k],b[k]);}}if(a.some((v,i)=>v<-.05||v>BED[i]+.05)||b.some((v,i)=>v<-.05||v>BED[i]+.05))unbounded++;}
    seconds+=dt;filament+=extrusion;
    last=[...a,...b,seconds,landed?1:0,layer,nozzle,bed,filament,velocity,fan];lastRole=landed?role:ROLE.PART;
    if(total%stride===0){
      if(stored>=MAX_SEGMENTS-1){let n=0;for(let i=0;i<stored;i+=2){preview.copyWithin(n*STRIDE,i*STRIDE,(i+1)*STRIDE);roles[n++]=roles[i];}stored=n;stride*=2;}
      if(total%stride===0){preview.set(last,stored*STRIDE);roles[stored++]=lastRole;}
    }
    total++;
  }
  function arcPoints(start,end,p,clockwise){
    if(plane!==17)return null;const [ax,ay]=start,[bx,by]=end;let cx,cy;
    if(Number.isFinite(p.I)||Number.isFinite(p.J)){cx=ax+(p.I||0)*unit;cy=ay+(p.J||0)*unit;}
    else if(Number.isFinite(p.R)){const dx=bx-ax,dy=by-ay,d=Math.hypot(dx,dy),r=Math.abs(p.R*unit);if(d<1e-7||d>2*r+.0001)return null;const h=Math.sqrt(Math.max(0,r*r-d*d/4));const sign=(clockwise?-1:1)*(p.R<0?-1:1);cx=(ax+bx)/2-dy/d*h*sign;cy=(ay+by)/2+dx/d*h*sign;}
    else return null;
    const r=Math.hypot(ax-cx,ay-cy),rEnd=Math.hypot(bx-cx,by-cy);if(r<1e-7||Math.abs(r-rEnd)>Math.max(.15,r*.02))return null;
    const a=Math.atan2(ay-cy,ax-cx),b=Math.atan2(by-cy,bx-cx);let delta=b-a;if(clockwise){while(delta>=-1e-8)delta-=Math.PI*2;}else{while(delta<=1e-8)delta+=Math.PI*2;}
    const length=Math.hypot(r*delta,end[2]-start[2]),n=Math.max(2,Math.min(4096,Math.ceil(Math.abs(delta)*r/.7),Math.ceil(Math.abs(delta)/(.025))+Math.ceil(length/2)));
    const points=[];for(let i=1;i<=n;i++){const f=i/n;points.push(i===n?end:[cx+r*Math.cos(a+delta*f),cy+r*Math.sin(a+delta*f),start[2]+(end[2]-start[2])*f]);}return{points,length};
  }
  let lineNo=0;
  for(const raw of source.split(/\r\n|\n|\r/)){
    lineNo++;const semi=raw.indexOf(';');if(semi>=0){const comment=raw.slice(semi+1);const tag=comment.match(/^\s*(?:TYPE|FEATURE|LINE_TYPE)\s*:\s*(.+?)\s*$/i);if(tag){role=partCount===0&&tag[1].trim().toLowerCase()==='custom'?ROLE.AUXILIARY:featureRole(tag[1]);featureTags++;}const t=estimateComment(comment);if(t!==null&&t>0&&t<1e8)estimated=t;const mat=comment.match(/^\s*(?:filament_type|filament type|material)\s*[:=]\s*([\w+ -]{2,30})\s*$/i);if(mat&&!material)material=mat[1].trim();}
    const l=(semi<0?raw:raw.slice(0,semi)).replace(/\([^()]*\)/g,'').trim().toUpperCase().replace(/^N\d+\s*/,'').replace(/\*\d+\s*$/,'').trim();if(!l)continue;
    const m=l.match(/^([GMT])\s*(\d+)(?![\d.])/);if(!m){unsupported.add(l.match(/^[A-Z_][A-Z_0-9]*/)?.[0]||'format');continue;}
    const c=m[1]+Number(m[2]),rest=l.slice(m[0].length),p={};for(const token of rest.matchAll(/([A-Z])\s*([+-]?(?:\d+(?:\.\d*)?|\.\d+))/g))p[token[1]]=Number(token[2]);
    if(Object.values(p).some(v=>!Number.isFinite(v)||Math.abs(v)>1e12))throw Error('Paràmetre no vàlid a la línia '+lineNo);
    if(/(?:G|M|T)\s*\d+/.test(rest)&&!['M104','M109','M106'].includes(c)){unsupported.add('ordres múltiples');continue;}
    if(c==='G90'||c==='G91'){absolute=c==='G90';extrusionMode=null;continue;}
    if(c==='M82'||c==='M83'){extrusionMode=c==='M82';continue;}
    if(c==='G20'||c==='G21'){unit=c==='G20'?25.4:1;continue;}
    if(c==='G17'||c==='G18'||c==='G19'){plane=Number(c.slice(1));continue;}
    if(c==='G92'){if(p.X!==undefined)ox=x-p.X*unit;if(p.Y!==undefined)oy=y-p.Y*unit;if(p.Z!==undefined)oz=z-p.Z*unit;if(p.E!==undefined)e=p.E*unit;continue;}
    if(c==='G28'){const hasAxis=/[XYZ]/.test(rest);if(!hasAxis||rest.includes('X')){x=0;ox=0;}if(!hasAxis||rest.includes('Y')){y=0;oy=0;}if(!hasAxis||rest.includes('Z')){z=0;oz=0;}waits++;continue;}
    if(c==='M104'||c==='M109'||c==='M140'||c==='M190'){const v=p.S??p.R;if(Number.isFinite(v)){if(c==='M104'||c==='M109')nozzle=v;else bed=v;}if(c==='M109'||c==='M190')waits++;continue;}
    if(c==='M106'){fan=Math.max(0,Math.min(100,(p.S??255)/255*100));continue;}if(c==='M107'){fan=0;continue;}
    if(c==='G4'){const dwell=Math.max(0,(p.S??(p.P??0)/1000));if(dwell)put([x,y,z],[x,y,z],dwell,0,0);continue;}
    if(['M73','M84','M117','M118','M400','M114','M115','T0'].includes(c))continue;
    if(!['G0','G1','G2','G3'].includes(c)){unsupported.add(c);continue;}
    if(p.F!==undefined){if(p.F<=0)throw Error('Velocitat no vàlida a la línia '+lineNo);feed=p.F*unit/60;}
    const start=[x,y,z],end=[p.X===undefined?x:absolute?p.X*unit+ox:x+p.X*unit,p.Y===undefined?y:absolute?p.Y*unit+oy:y+p.Y*unit,p.Z===undefined?z:absolute?p.Z*unit+oz:z+p.Z*unit];
    if(end.some(v=>!Number.isFinite(v)||Math.abs(v)>100000))throw Error('Coordenades no vàlides a la línia '+lineNo);
    let deltaE=0;if(p.E!==undefined){const next=(extrusionMode??absolute)?p.E*unit:e+p.E*unit;deltaE=next-e;e=next;}
    let ex=0;if(deltaE<0)debt-=deltaE;else{const used=Math.min(debt,deltaE);debt-=used;ex=deltaE-used;}
    let points=[end],length=Math.hypot(...end.map((v,i)=>v-start[i]));
    if(c==='G2'||c==='G3'){const arc=arcPoints(start,end,p,c==='G2');if(!arc){unsupported.add(c+' (arc no resolt)');[x,y,z]=end;continue;}points=arc.points;length=arc.length;}
    const distance=length||Math.abs(deltaE);if(distance>0){if(!feed)unsupported.add('velocitat inicial desconeguda');const speed=feed||30;const time=distance/speed;let prev=start;for(const point of points){put(prev,point,time/points.length,ex/points.length,speed);prev=point;}}
    [x,y,z]=end;
  }
  if(!deposits)throw Error('No s’han trobat trajectòries amb deposició de filament.');
  if(!seconds||!Number.isFinite(seconds))throw Error('No es pot calcular la durada.');
  if(last&&preview[(stored-1)*STRIDE+FIELD.end]!==Math.fround(seconds)){preview.set(last,stored*STRIDE);roles[stored++]=lastRole;}
  const data=preview.slice(0,stored*STRIDE);
  const duration=estimated||seconds,scale=duration/seconds;
  for(let i=0;i<stored;i++)data[i*STRIDE+FIELD.end]*=scale;
  return {data,roles:roles.slice(0,stored),totalSegments:total,previewSampled:stride>1,auxiliaryCount,partCount,featureTags,partMin:partCount?partMin:min,partMax:partCount?partMax:max,count:stored,seconds:duration,motionSeconds:seconds,final:{nozzle,bed,fan},timeSource:estimated?'laminador':'moviments',layers:layer,filament,material,unsupported:[...unsupported].slice(0,20),waits,outside:unbounded,min,max};
}
function positionAt(result,t){const {data,count}=result;let left=0,right=count-1;while(left<right){const mid=(left+right)>>1;if(data[mid*STRIDE+FIELD.end]<t)left=mid+1;else right=mid;}const i=left,o=i*STRIDE,start=i?data[(i-1)*STRIDE+FIELD.end]:0,end=data[o+FIELD.end],f=end>start?Math.max(0,Math.min(1,(t-start)/(end-start))):1;return{index:i,f,x:data[o]+(data[o+3]-data[o])*f,y:data[o+1]+(data[o+4]-data[o+1])*f,z:data[o+2]+(data[o+5]-data[o+2])*f,layer:t>0?data[o+8]:0,nozzle:t>=result.seconds?result.final.nozzle:data[o+9],bed:t>=result.seconds?result.final.bed:data[o+10],filament:(i?data[o-STRIDE+11]:0)+(data[o+11]-(i?data[o-STRIDE+11]:0))*f,speed:data[o+12],fan:t>=result.seconds?result.final.fan:data[o+13]};}
const api={parse,positionAt,FIELD,STRIDE,BED,ROLE,featureRole,estimateComment};if(typeof module==='object'&&module.exports)module.exports=api;else root.PrintLabSim=api;
})(typeof self!=='undefined'?self:globalThis);
