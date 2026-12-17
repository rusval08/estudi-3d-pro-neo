// Requires Playwright/Chromium. Set GCODE_PATH to a real larger job for an optional stress test.
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'../public'),types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.webp':'image/webp'};
const server=http.createServer((req,res)=>{const p=path.join(root,decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname));if(!p.startsWith(root+path.sep)||!fs.existsSync(p)||fs.statSync(p).isDirectory()){res.writeHead(404);res.end();return;}res.setHeader('content-type',types[path.extname(p)]||'application/octet-stream');fs.createReadStream(p).pipe(res);});
(async()=>{let browser;try{
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true}),errors=[];page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='warning'||m.type()==='error')console.log(m.type()+': '+m.text());});
await page.goto(base+'/index.html');await page.locator('#simCanvas').waitFor();
const test=await page.evaluate(()=>{
const G=PrintLabSim,S=PrintLabStudio,P=PrintLabStudioGL,r=G.parse('G90\nM83\nG1 X50 Y50 Z.2 F600\n;TYPE:Outer wall\nG1 X100 E3\nG1 Y100 E3\nG1 X50 E3\n;TYPE:Support\nG1 X130 Y70\nG1 X135 E1\nG1 X130 E1\nG1 X135 E1\nG1 X130 E1\nG1 X135 E1'),pos=G.positionAt(r,r.seconds),canvas=document.createElement('canvas'),studio=new P.Studio(canvas,S),gl=studio.gl,view={part:true,az:-1.25,el:.55,zoom:1},out={};
for(const mode of ['hidden','ghost','solid']){studio.render(r,pos,{...view,aux:mode},400,400,[55,185,225]);const px=new Uint8Array(400*400*4);gl.readPixels(0,0,400,400,gl.RGBA,gl.UNSIGNED_BYTE,px);const a={opaque:0,ghost:0,nonzero:0,alphaMax:0,colors:new Set()};for(let k=0;k<px.length;k+=4){if(px[k+3])a.nonzero++;if(px[k+3]===255){a.opaque++;a.colors.add(px[k]+','+px[k+1]+','+px[k+2]);}if(px[k+3]>0&&px[k+3]<255){a.ghost++;a.alphaMax=Math.max(a.alphaMax,px[k+3]);}}out[mode]={...a,colors:a.colors.size,error:gl.getError()};}return out;
});console.log('GPU pixel stats:',test);for(const v of Object.values(test))assert.equal(v.error,0);assert.ok(test.hidden.opaque>0&&test.hidden.colors>4);assert.ok(test.ghost.nonzero>test.hidden.nonzero);assert.ok(test.solid.opaque>test.ghost.opaque);
const file=process.env.GCODE_PATH;if(file){
await page.locator('#simFile').setInputFiles(file);await page.locator('#simPlay:not([disabled])').waitFor({timeout:30000});assert.equal(await page.locator('#simAux').inputValue(),'ghost');await page.locator('#simFinish').click();assert.equal(await page.locator('#simAux').inputValue(),'hidden');await page.locator('#simCanvas').scrollIntoViewIfNeeded();
const cap=async mode=>{await page.locator('#simAux').selectOption(mode);await page.waitForTimeout(1000);const label=await page.locator('#simRepresentationLabel').innerText();assert.match(label,/MATERIALS REALISTES/);if(process.env.SCREENSHOT_DIR)await page.locator('#simCanvas').screenshot({path:path.join(process.env.SCREENSHOT_DIR,mode+'.png')});console.log('rendered',mode,label);};
for(const mode of ['hidden','ghost','solid'])await cap(mode);
}
assert.deepEqual(errors,[]);console.log('PASS transparent supports WebGL rendering, shading, independent finished view.');
}catch(e){console.error(e);process.exitCode=1;}finally{await browser?.close();server.close();}})();
