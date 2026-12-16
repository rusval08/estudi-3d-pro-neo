importScripts('./gcode-sim-core.js');
self.onmessage=async({data})=>{try{const file=data.file;if(file.size>30*1024*1024)throw Error('Màxim 30 MB de G-code.');const result=PrintLabSim.parse(await file.text());self.postMessage({result},[result.data.buffer]);}catch(error){self.postMessage({error:error.message||'No s’ha pogut llegir el G-code.'});}};
