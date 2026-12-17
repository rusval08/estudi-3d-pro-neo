importScripts('./sim-studio-core.js');
let result=null;
self.onmessage=({data})=>{try{if(data.type==='data'){result=data.result;return;}if(data.type==='render'){const frame=PrintLabStudio.render(result,data.pos,data.view,data.width,data.height,data.color);self.postMessage({id:data.id,epoch:data.epoch,pixels:frame.pixels,deposited:frame.deposited,bedZ:frame.bedZ},[frame.pixels.buffer]);}}catch(e){self.postMessage({id:data.id,epoch:data.epoch,error:e.message||'Error del visor'});}};
