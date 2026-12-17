importScripts('./gcode-sim-core.js');
self.onmessage=async({data})=>{try{const source=typeof data.source==='string'?data.source:await data.file.text();if(source.length>30*1024*1024)throw Error('Màxim 30 MB de G-code.');const result=PrintLabSim.parse(source);self.postMessage({result},[result.data.buffer]);}catch(error){self.postMessage({error:error.message||'No s’ha pogut llegir el G-code.'});}};
