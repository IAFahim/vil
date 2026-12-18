// Optional real-browser smoke: npm i --no-save playwright && npx playwright install chromium.
// CHROME_BIN and PLAYWRIGHT_PATH can point at an existing installation.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),{chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const root=fileURLToPath(new URL('../',import.meta.url)),types={'.js':'text/javascript','.mjs':'text/javascript','.html':'text/html','.css':'text/css','.glb':'model/gltf-binary','.webp':'image/webp','.png':'image/png'};
const server=createServer(async(req,res)=>{try{const rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname),file=path.resolve(root,'.'+(rel==='/'?'/index.html':rel));if(!file.startsWith(root))throw Error();const bytes=await fs.readFile(file);res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'});res.end(bytes);}catch{res.writeHead(404);res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
let browser;
try{
 browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||undefined,args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist']});
 const p=await browser.newPage({viewport:{width:1000,height:650},deviceScaleFactor:1}),errors=[],external=[],writes=[];let stairRoute=null;
 p.on('console',c=>{if(c.type()==='error'&&!c.text().includes('favicon'))errors.push(c.text().slice(0,400))});p.on('pageerror',e=>errors.push(e.message));
 p.on('request',r=>{if(!r.url().startsWith(url+'/')&&!r.url().startsWith('blob:')&&!r.url().startsWith('data:'))external.push(r.url())});
 p.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('favicon.ico'))errors.push(r.status()+' '+r.url())});
 const gate=async f=>p.waitForFunction(f,null,{timeout:120000,polling:150}),stats=()=>p.evaluate(()=>window.villageStatus());
 const capture=async name=>{if(!process.env.VIL_SCREEN_DIR)return;await fs.mkdir(process.env.VIL_SCREEN_DIR,{recursive:true});await p.screenshot({path:path.join(process.env.VIL_SCREEN_DIR,name+'.png')});writes.push(name)};
 const at=Date.now();await p.goto(url,{waitUntil:'domcontentloaded'});await gate(()=>window.villageStatus?.().ready);const firstMs=Date.now()-at;
 await gate(()=>window.villageStatus().queued===0);const warmMs=Date.now()-at,home=await stats();
 assert.equal(home.loaded,25);assert.equal(home.kits.length,3);assert.equal(home.missingKits.length,0);assert.ok(home.heroModels>=3);
 const adapter=await p.evaluate(()=>{const gl=document.getElementById('view').getContext('webgl2');const d=gl.getExtension('WEBGL_debug_renderer_info');return d?gl.getParameter(d.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);});
 await capture('hero-lane');await p.locator('#start').click();await p.keyboard.down('KeyW');
 await gate(()=>{let s=villageStatus();return Math.hypot(s.x-7000,s.z-5000)>.49});
 await p.keyboard.up('KeyW');const moved=await stats();assert.ok(Math.hypot(moved.x-home.x,moved.z-home.z)>.48);
 if(await p.evaluate(()=>!!document.pointerLockElement)){await p.keyboard.press('m');await gate(()=>!document.pointerLockElement);await p.keyboard.press('Escape');}
 await p.locator('#home').click();await p.locator('#flight').click();await gate(()=>villageStatus().overview&&villageStatus().y>40);await capture('hero-overview');
 await p.locator('#atlas').click();assert.ok(await p.locator('#mapPanel').isVisible());let rect=await p.locator('#map').boundingBox();
 await p.mouse.click(rect.x+rect.width*.12,rect.y+rect.height*.81);await gate(()=>{let s=villageStatus();return s.evicted>10&&s.queued===0;});
 let far=await stats();assert.ok(Math.hypot(far.x-home.x,far.z-home.z)>5000);assert.ok(far.loaded<=25);assert.ok(far.created>=50);assert.ok(far.evicted>=25);
 await p.locator('#home').click();await gate(()=>{let s=villageStatus();return !s.overview&&s.x===7000&&s.z===5000&&s.queued===0;});
 if(await p.locator('#landing').count()){
  await p.locator('#atlas').click();await p.locator('#landing').click();
  await gate(()=>{let s=villageStatus();return !s.overview&&s.x>7002&&s.z>4900&&s.queued===0;});await p.waitForTimeout(2350);await capture('canal-landing');
  if(await p.locator('#bank').count()){await p.keyboard.press('b');await gate(()=>{let s=villageStatus();return s.x>7013&&s.z>5004&&s.queued===0;});await p.waitForTimeout(2350);await capture('bank-overlook');await p.keyboard.press('q');await gate(()=>villageStatus().detail==='high');await p.waitForTimeout(2300);await capture('bank-overlook-high');await p.keyboard.press('q');await gate(()=>villageStatus().detail==='balanced');}
 }
 await p.locator('#light').click();
 if(process.env.VIL_STAIR_ROUTE){
  await p.setViewportSize({width:580,height:380});await p.keyboard.press('g');await gate(()=>!villageStatus().overview&&villageStatus().x>7007&&villageStatus().z<5002);
  const from=await stats(),cx=290,cy=165,target=-Math.PI/2,drag=(from.yaw-target)/.0022;
  await p.mouse.move(cx,cy);await p.mouse.down();await p.mouse.move(cx+drag,cy,{steps:4});await p.mouse.up();
  await p.evaluate(async()=>{window.vilStairSamples={levels:[],waterOutsideDeck:0,record:true};const mod=await import('./src/world.mjs');function tick(){
   const log=window.vilStairSamples;if(!log.record)return;const a=window.villageStatus(),s=mod.sampleAt(a.x,a.z);
   if(s.ghat){const mm=Math.round(s.surfaceHeight*1000);if(!log.levels.includes(mm))log.levels.push(mm);}
   if(s.waterDistance<0&&!s.ghat&&!s.bridge)log.waterOutsideDeck++;requestAnimationFrame(tick);}requestAnimationFrame(tick);});
  await p.keyboard.down('ShiftLeft');await p.keyboard.down('KeyW');
  await gate(()=>villageStatus().x>7025.65);await p.waitForFunction(()=>window.villageStatus().x>7027.9,null,{timeout:30000,polling:120});
  const enter=await stats(),enterFrame=enter.frame;await p.waitForFunction(f=>window.villageStatus().frame>=f+18,enterFrame,{timeout:60000,polling:130});
  const stop=await stats();await p.waitForFunction(f=>window.villageStatus().frame>=f+10,stop.frame,{timeout:60000,polling:150});const stayed=await stats();
  await p.keyboard.up('KeyW');await p.keyboard.up('ShiftLeft');
  const ground=await p.evaluate(async({x,z})=>{const s=(await import('./src/world.mjs')).sampleAt(x,z);return {ghat:!!s.ghat,kind:s.kind,water:s.waterDistance,height:s.surfaceHeight}},stayed);
  const log=await p.evaluate(()=>{window.vilStairSamples.record=false;return window.vilStairSamples;});
  assert.deepEqual(log.levels,[2140,1975,1810,1645,1480,1315,1150,985,820,655]);assert.equal(log.waterOutsideDeck,0);
  assert.ok(stayed.y<from.y-1.15);assert.ok(Math.hypot(stop.x-stayed.x,stop.z-stayed.z)<.20);assert.ok(stayed.x<7030.5);
  stairRoute={stepSupportMm:log.levels,unbridgedWaterCrossings:log.waterOutsideDeck,from:[from.x,from.z],lastWalkable:[+stayed.x.toFixed(2),+stayed.z.toFixed(2)],eyeDrop:+(from.y-stayed.y).toFixed(2),stopDrift:+Math.hypot(stop.x-stayed.x,stop.z-stayed.z).toFixed(3),ground};}
 const after=await stats();assert.equal(after.loaded,25);assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
 console.log(JSON.stringify({browser:await browser.version(),adapter,viewport:[1000,650],firstRenderedMs:firstMs,nearTilesReadyMs:warmMs,
  home:{detail:home.detail,drawCalls:home.calls,visibleTriangles:home.triangles,heroInstances:home.heroModels,activeTiles:home.loaded,kit:home.kits},walkDeltaMetres:+Math.hypot(moved.x-home.x,moved.z-home.z).toFixed(2),
  atlasJumpMetres:+Math.hypot(far.x-home.x,far.z-home.z).toFixed(1),evicted:far.evicted,stairRoute,files:writes,consoleErrors:errors,externalRequests:external},null,2));
}finally{await browser?.close();await new Promise(r=>server.close(r));}
