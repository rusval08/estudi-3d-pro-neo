function inspectGcode(source,maxNozzle=230,maxBed=65){
  const issues=[],unknown=new Set();let nozzle=0,bed=0,seen=0,count=0;
  const note=(line,msg)=>{count++;if(issues.length<40)issues.push({line,msg});};
  function check(kind,v,line){if(!Number.isFinite(v)||v<0){note(line,"Temperatura no vàlida");return;}if(kind==="nozzle"){nozzle=Math.max(nozzle,v);if(v>0)seen++;if(v>maxNozzle)note(line,`Broquet ${v} °C supera ${maxNozzle} °C`);}else{bed=Math.max(bed,v);if(v>maxBed)note(line,`Llit ${v} °C supera ${maxBed} °C`);}}
  const lines=source.split(/\r\n|\n|\r/);
  for(let i=0;i<lines.length;i++){
    const l=lines[i].split(";")[0].replace(/\([^()]*\)/g,"").trim().toUpperCase().replace(/^N\d+\s*/,"").replace(/\*\d+\s*$/,"").trim();
    if(!l)continue;
    const c=l.match(/^([GMT]\d+)(?!\d)/);
    if(c){
      const command=c[1].replace(/^([GMT])0+(?=\d)/,"$1"),rest=l.slice(c[1].length);
      if(/[GM]\d+/.test(rest)){note(i+1,"Múltiples ordres: revisió manual");continue;}
      if(["M104","M109","M140","M190"].includes(command)){
        const params=[...rest.matchAll(/([SRT])\s*([+-]?(?:\d+(?:\.\d*)?|\.\d+))/g)];
        const thermal=params.filter(m=>m[1]!=="T");
        const leftovers=rest.replace(/([SRT])\s*([+-]?(?:\d+(?:\.\d*)?|\.\d+))/g,"").trim();
        if(!thermal.length||leftovers||new Set(params.map(m=>m[1])).size!==params.length||thermal.length>1)note(i+1,"Temperatura o paràmetres ambigus: revisió obligatòria");
        for(const m of thermal)check(["M104","M109"].includes(command)?"nozzle":"bed",Number(m[2]),i+1);
        for(const m of params.filter(m=>m[1]==="T"))if(Number(m[2])!==0)note(i+1,"Extrusor no verificat");
      }else if(["G20","M302","M143","M303","M141","M191","M500","M501","M502","M999","M112"].includes(command)){note(i+1,`Ordre ${command}: revisió manual obligatòria`);}
      else if(!/^(?:G(?:0|1|2|3|4|17|18|19|20|21|28|29|90|91|92)|M(?:73|82|83|84|106|107|114|115|117|118|220|221|400)|T0)$/.test(command))unknown.add(command);
    }else{
      const macro=l.match(/^[A-Z_][A-Z_0-9]*/)?.[0]||"FORMAT DESCONEGUT";unknown.add(macro);
      for(const m of l.matchAll(/\b(NOZZLE_TEMP|EXTRUDER_TEMP|HOTEND_TEMP|BED_TEMP|BED_TEMPERATURE|EXTRUDER_TEMPERATURE|NOZZLE_TEMPERATURE)\s*=\s*([+-]?(?:\d+(?:\.\d*)?|\.\d+))/g))check(m[1].startsWith("BED")?"bed":"nozzle",Number(m[2]),i+1);
      if(macro==="SET_HEATER_TEMPERATURE"){const h=l.match(/\bHEATER\s*=\s*(EXTRUDER|HEATER_BED)\b/);const t=l.match(/\bTARGET\s*=\s*([+-]?(?:\d+(?:\.\d*)?|\.\d+))/);if(h&&t)check(h[1]==="EXTRUDER"?"nozzle":"bed",Number(t[1]),i+1);else note(i+1,"Escalfador o temperatura no resolts");}
    }
  }
  return {issues,count,nozzle,bed,seen,unknown:[...unknown].slice(0,30),lines:lines.length};
}
(()=>{
const $=id=>document.getElementById(id);
let run=0,selected=null;
async function review(){
const id=++run,f=selected,status=$('gcodeStatus'),details=$('gcodeDetails');
details.textContent='';status.textContent='Cap fitxer comprovat.';status.style.color='';
if(!f)return;const n=$('maxNozzle').valueAsNumber,b=$('maxBed').valueAsNumber;
if(!Number.isFinite(n)||n<190||n>240||!Number.isFinite(b)||b<40||b>70){status.textContent='Límits fora del perfil PLA admès.';return;}
status.textContent='Analitzant…';
try{if(f.size>50*1024*1024)throw Error('Màxim 50 MB');const source=await PrintLabFiles.read(f,'text');if(id!==run)return;if(!source.trim()||source.includes('\0'))throw Error('Fitxer buit o binari');const r=inspectGcode(source,n,b);
status.textContent=r.count?'ATURA: temperatura o ordre incompatible. No imprimeixis.':r.unknown.length||!r.seen?'REVISIÓ NECESSÀRIA: no es pot verificar tot el G-code.':'No s’han detectat excessos en les ordres analitzades. No és una certificació de seguretat.';
status.style.color=r.count?'#ff9b9b':'#f6d79a';
details.textContent=f.name+'\nBroquet màxim detectat: '+r.nozzle+' °C · Llit: '+r.bed+' °C\n'+r.issues.map(x=>'Línia '+x.line+': '+x.msg).join('\n')+(r.count>r.issues.length?'\nAltres incidències: '+(r.count-r.issues.length):'')+(r.unknown.length?'\nOrdres/macros pendents de revisar: '+r.unknown.join(', '):'')+(!r.seen?'\nNo s’ha detectat cap temperatura positiva del broquet.':'');
}catch(e){if(id===run)status.textContent='No s’ha pogut verificar: '+e.message;}}
$('gcodeFile').addEventListener('change',e=>{selected=e.target.files[0]||null;e.target.value='';review();if(selected)document.dispatchEvent(new CustomEvent('printlab:simulate-gcode',{detail:selected}));});
document.addEventListener('printlab:review-gcode',e=>{selected=e.detail;review();});
for(const k of ['maxNozzle','maxBed'])$(k).addEventListener('change',review);
})();