/* Local bounded ZIP reader. No paths are extracted to disk and no archive code is executed. */
(function(root){'use strict';
const LIMIT=30*1024*1024,ARCHIVE_LIMIT=60*1024*1024,MAX_ENTRIES=200;
const kind=name=>/\.(gcode|gco|gc|g)$/i.test(name)?'gcode':/\.stl$/i.test(name)?'stl':/\.json$/i.test(name)?'backup':null;
function readEntries(bytes,allowed=['gcode','stl','backup']){
 const b=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes),v=new DataView(b.buffer,b.byteOffset,b.byteLength),u16=n=>v.getUint16(n,true),u32=n=>v.getUint32(n,true);
 if(b.length<22||b.length>ARCHIVE_LIMIT)throw Error('ZIP buit o superior a 60 MB.');
 let end=-1;for(let i=b.length-22;i>=Math.max(0,b.length-65557);i--)if(u32(i)===0x06054b50&&i+22+u16(i+20)===b.length){end=i;break;}
 if(end<0)throw Error('No s’ha trobat el directori ZIP.');
 if(u16(end+4)||u16(end+6)||u16(end+8)!==u16(end+10))throw Error('ZIP dividit no compatible.');
 const count=u16(end+10),size=u32(end+12),start=u32(end+16);if(count>MAX_ENTRIES||start+size>end)throw Error('ZIP64 o arxiu massa gran/no vàlid.');
 const entries=[];let p=start;
 for(let i=0;i<count;i++){
  if(p+46>start+size||u32(p)!==0x02014b50)throw Error('Directori ZIP incorrecte.');
  const flags=u16(p+8),method=u16(p+10),crc=u32(p+16),compressed=u32(p+20),length=u32(p+24),nl=u16(p+28),extra=u16(p+30),comment=u16(p+32),offset=u32(p+42),next=p+46+nl+extra+comment;
  if(next>start+size)throw Error('Entrada ZIP truncada.');
  const name=new TextDecoder().decode(b.subarray(p+46,p+46+nl)).replace(/\\/g,'/'),type=kind(name);
  if(type&&allowed.includes(type)&&!name.startsWith('/')&&!name.includes('\0')&&!name.split('/').includes('..')&&!name.includes(':')&&!(flags&1)&&[0,8].includes(method)&&length>0&&length<=(type==='gcode'?50*1024*1024:LIMIT)&&compressed<=ARCHIVE_LIMIT&&offset+30<=start){
    if(u32(offset)!==0x04034b50||u16(offset+8)!==method||(u16(offset+6)&1))throw Error('Capçalera ZIP incorrecta.');
    const data=offset+30+u16(offset+26)+u16(offset+28);
    if(data+compressed>start)throw Error('Dades ZIP truncades.');
    entries.push({name,type,length,method,crc,data,compressed});
  }
  p=next;
 }
 return {bytes:b,entries};
}
const crcTable=Uint32Array.from({length:256},(_,i)=>{let n=i;for(let j=0;j<8;j++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0;});
function crc32(bytes){let n=0xffffffff;for(const byte of bytes)n=crcTable[(n^byte)&255]^(n>>>8);return(n^0xffffffff)>>>0;}
async function extract(archive,entry){
 if(!archive.entries.includes(entry))throw Error('Entrada ZIP no vàlida.');
 const src=archive.bytes.subarray(entry.data,entry.data+entry.compressed);let out;
 if(entry.method===0){if(src.length!==entry.length)throw Error('Mida ZIP incorrecta.');out=src.slice();}
 else {
  let reader;try{reader=new Blob([src]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();}catch{throw Error('Aquest navegador no descomprimeix ZIP. Extreu-lo amb Fitxers i obre la peça.');}
  out=new Uint8Array(entry.length);let pos=0;
  try{while(true){const {done,value}=await reader.read();if(done)break;if(pos+value.length>out.length){await reader.cancel();throw Error('ZIP supera la mida declarada.');}out.set(value,pos);pos+=value.length;}if(pos!==out.length)throw Error('Mida ZIP incorrecta.');}finally{reader.releaseLock();}
 }
 if(crc32(out)!==entry.crc)throw Error('Fitxer ZIP malmès (CRC incorrecte).');
 return out;
}
async function choose(file,allowed){
 if(file.size>ARCHIVE_LIMIT)throw Error('El ZIP supera els 60 MB.');
 const archive=readEntries(await root.PrintLabFiles.read(file),allowed);
 if(!archive.entries.length)throw Error('No hi ha G-code, STL o còpia compatible al ZIP. Els models 3MF natius no es converteixen.');
 const dialog=document.getElementById('zipDialog'),select=document.getElementById('zipEntry');select.replaceChildren();
 for(const [i,e] of archive.entries.entries()){const o=document.createElement('option');o.value=String(i);o.textContent=e.name+' · '+Math.ceil(e.length/1024)+' KB';select.append(o);}
 if(dialog.open)throw Error('Ja hi ha un ZIP obert.');
 dialog.returnValue='';dialog.showModal();
 const chosen=await new Promise(resolve=>dialog.addEventListener('close',()=>resolve(dialog.returnValue==='open'?archive.entries[Number(select.value)]:null),{once:true}));
 if(!chosen)return null;
 return new File([await extract(archive,chosen)],chosen.name.split('/').pop(),{type:chosen.type==='stl'?'model/stl':chosen.type==='backup'?'application/json':'text/plain'});
}
const api={readEntries,extract,crc32,choose};if(typeof module==='object'&&module.exports)module.exports=api;else root.PrintLabZip=api;
})(typeof self!=='undefined'?self:globalThis);
