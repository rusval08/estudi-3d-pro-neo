'use strict';
const ORIGINAL='https://estudi-3d-pro-neo.onrender.com/print-lab/';
const OFFLINE_VERSION='printlab-access-v8-library';
const statusNode=document.getElementById('offlineStatus');
const localLink=document.getElementById('openLocal');
const originalLink=document.getElementById('openOriginal');
const installed=navigator.standalone===true||matchMedia('(display-mode: standalone)').matches||new URLSearchParams(location.search).get('launch')==='1';
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function askWorker(){return new Promise(resolve=>{const worker=navigator.serviceWorker?.controller;if(!worker){resolve(false);return;}const channel=new MessageChannel();let settled=false;const finish=value=>{if(settled)return;settled=true;clearTimeout(timer);channel.port1.close();resolve(value);};const timer=setTimeout(()=>finish(false),750);channel.port1.onmessage=e=>finish(e.data?.version===OFFLINE_VERSION&&e.data?.ready===true);try{worker.postMessage({type:'PRINTLAB_OFFLINE_STATUS'},[channel.port2]);}catch{finish(false);}});}
async function prepare(){if(!('serviceWorker' in navigator)||!isSecureContext)return false;if(await askWorker())return true;try{navigator.serviceWorker.register('../sw.js',{scope:'../',updateViaCache:'none'}).catch(()=>{});}catch{}const until=Date.now()+14000;while(Date.now()<until){if(await askWorker())return true;await sleep(250);}return false;}
async function hasInternet(){if(navigator.onLine===false)return false;const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),3000);try{const response=await fetch('../online-check.json?time='+Date.now(),{cache:'no-store',signal:controller.signal});return response.ok&&(await response.json()).service==='printlab-pro';}catch{return false;}finally{clearTimeout(timer);}}
(async()=>{const [ready,online]=await Promise.all([prepare(),hasInternet()]);
  if(ready){statusNode.textContent='Mode sense connexió preparat.';statusNode.dataset.ready='true';}
  else{statusNode.textContent='No s’ha pogut preparar el mode sense connexió. Obre aquest accés amb Internet i torna-ho a provar.';statusNode.dataset.ready='false';}
  if(!online){originalLink.hidden=true;localLink.textContent='Obrir les eines locals';}
  if(installed&&ready){location.replace(online?ORIGINAL:'./local.html');}
  else if(installed&&!ready&&online){statusNode.textContent+=' Pots obrir l’estudi original manualment, però l’accés offline encara no està preparat.';}
})().catch(()=>{statusNode.textContent='No s’ha pogut verificar el mode offline.';});
