/* Browsers may assign unknown iOS document UTIs / empty MIME types to G-code and STL.
 * Choose files without an OS accept filter; classify by file name and small signature,
 * then let each dedicated parser validate the entire file. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.PrintLabFiles=api;})(typeof self!=='undefined'?self:globalThis,function(){
'use strict';
const ext=name=>String(name||'').trim().toLowerCase().split('.').pop();
function read(file,format='arrayBuffer'){
 if(typeof file?.[format]==='function')return file[format]();
 if(typeof FileReader==='undefined')return Promise.reject(Error('No s’ha pogut llegir el fitxer.'));
 return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(reader.error||Error('No es pot llegir el fitxer.'));reader.onabort=()=>reject(Error('Lectura cancel·lada.'));if(format==='text')reader.readAsText(file);else reader.readAsArrayBuffer(file);});
}
async function classify(file){
 if(!file||!file.size)throw Error('El fitxer és buit. Si és a iCloud, descarrega’l abans d’obrir-lo.');
 const name=ext(file.name),mime=String(file.type||'').toLowerCase();
 if(['gcode','gco','gc','g'].includes(name))return 'gcode';
 if(name==='stl')return 'stl';
 if(name==='json'||mime==='application/json')return 'backup';
 if(['zip','3mf'].includes(name))return 'archive';
 if(['png','jpg','jpeg','webp','heic','heif','gif','bmp'].includes(name)||mime.startsWith('image/'))return 'image';
 const head=await read(file.slice(0,Math.min(file.size,4096))),b=new Uint8Array(head);
 if(b[0]===0x50&&b[1]===0x4b&&[3,5,7].includes(b[2]))return 'archive';
 if(b.length>=84){const n=new DataView(head).getUint32(80,true);if(n>0&&84+n*50===file.size)return 'stl';}
 const text=new TextDecoder().decode(b);if(/^\s*solid\b/i.test(text)&&/\bfacet\b|\bvertex\b/i.test(text))return 'stl';
 if(/^\s*\{/i.test(text)&&/printlab|print-lab-pro/i.test(text))return 'backup';
 if(!text.includes('\0')&&(/^[ \t]*(?:N\d+\s*)?[GMT]\s*\d+(?=[ \tA-Z]|$)/im.test(text)||name==='txt'||mime==='text/plain'||/^\s*;/m.test(text)))return 'gcode';
 return 'unknown';
}
return{read,classify};
});
