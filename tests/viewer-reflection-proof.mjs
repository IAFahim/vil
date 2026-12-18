import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
const roots=process.argv.slice(2).map(a=>path.resolve(a));assert.equal(roots.length,2);
const output=process.env.VIL_SCREEN_DIR;assert(output);const frameCount=Number(process.env.VIL_BENCH_FRAMES)||24;
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH||'playwright');
let current;const ext={'.mjs':'text/javascript','.js':'text/javascript','.html':'text/html','.css':'text/css','.glb':'model/gltf-binary'};
const srv=createServer(async(req,res)=>{try{const rel=new URL(req.url,'http://localhost').pathname,file=path.resolve(current,'.'+(rel==='/'?'/index.html':rel));if(!file.startsWith(current+'/'))throw Error();
 let bytes=await fs.readFile(file);if(rel==='/src/bank-water.mjs'){
  let src=String(bytes);for(const sub of ['renderer.render(scene,cam);','uniforms.tide.value=time;'])assert(src.includes(sub));
  src=src.replace('renderer.render(scene,cam);','renderer.render(scene,cam);globalThis.__mirrorAudit.push({frame,draws:renderer.info.render.calls,triangles:renderer.info.render.triangles});').replace('uniforms.tide.value=time;', 'uniforms.tide.value=Number.isFinite(globalThis.__stillTide)?globalThis.__stillTide:time;');bytes=Buffer.from(src);
 }
 res.writeHead(200,{'Content-Type':ext[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});res.end(bytes);}catch{res.writeHead(404);res.end();}});
await new Promise(r=>srv.listen(0,'127.0.0.1',r));await fs.mkdir(output,{recursive:true});
const rows=[],shots=[],poses=[],quant=(xs,q)=>+xs.slice().sort((a,b)=>a-b)[Math.floor((xs.length-1)*q)].toFixed(1);
try{for(const [trial,i] of [0,1,1,0].entries()){
 current=roots[i];console.error('start',trial,i);const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||undefined,args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist']});
 try{
  const p=await browser.newPage({viewport:{width:760,height:480},deviceScaleFactor:1});await p.addInitScript(()=>{globalThis.__mirrorAudit=[]});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto('http://127.0.0.1:'+srv.address().port,{waitUntil:'domcontentloaded'});
  const ready=()=>p.waitForFunction(()=>globalThis.villageStatus?.().ready&&villageStatus().queued===0&&!document.querySelector('#status').textContent,null,{timeout:180000,polling:'raf'});
  const waitFrames=n=>p.evaluate(n=>new Promise(r=>{let f=0;function go(){if(++f===n)r();else requestAnimationFrame(go)}requestAnimationFrame(go)}),n);
  await ready();const cold=await p.evaluate(()=>({detail:villageStatus().detail,passes:__mirrorAudit.length}));assert.deepEqual(cold,{detail:'balanced',passes:0});
  await p.keyboard.press('b');await p.keyboard.press('q');await ready();await waitFrames(17);
  const data=await p.evaluate(n=>new Promise(resolve=>{let prev=null;const ms=[],state=villageStatus(),head=__mirrorAudit.length;function step(t){
   if(prev!==null)ms.push(t-prev);prev=t;
   if(ms.length<n)return requestAnimationFrame(step);
   const passes=__mirrorAudit.slice(head),s=villageStatus(),gl=document.querySelector('#view').getContext('webgl2'),info=gl.getExtension('WEBGL_debug_renderer_info');
   resolve({ms,passes,mainDraws:s.calls,mainTriangles:s.triangles,tiles:s.loaded,eye:[s.x,s.y,s.z,s.yaw,s.pitch],
     startFrame:state.frame,endFrame:s.frame,budget:villageBudget(),software:gl.getParameter(info?.UNMASKED_RENDERER_WEBGL||gl.RENDERER),cache:s.reflection||null});
  }requestAnimationFrame(step)}),frameCount);
  await fs.writeFile(path.join(output,'trial-'+trial+'.json'),JSON.stringify({variant:i,trial,...data},null,2));
  assert.equal(data.tiles,25);assert.equal(data.ms.length,frameCount);assert(data.mainDraws>0&&data.mainTriangles>1000);if(rows.length){assert.equal(data.mainDraws,rows[0].mainDraws);assert.equal(data.mainTriangles,rows[0].mainTriangles);assert(data.eye.every((v,j)=>Math.abs(v-rows[0].eye[j])<.00001));}if(i===0)assert(data.passes.length>=Math.floor(frameCount/8));else assert.equal(data.passes.length,0);
  const row={variant:i,trial,browser:await browser.version(),balancedAtStartup:cold,...data,p50:quant(data.ms,.5),p95:quant(data.ms,.95)};rows.push(row);console.error('timed',trial,i,row.p50,row.p95,row.passes.length,row.cache);
  if(!shots.includes(i)){
   shots.push(i);await fs.mkdir(path.join(output,String(i)),{recursive:true});
   const shot=async label=>{await ready();await waitFrames(18);const s=await p.evaluate(()=>villageStatus());poses.push({variant:i,label,view:[s.x,s.y,s.z,s.yaw,s.pitch],mainDraws:s.calls,mainTriangles:s.triangles});
    await p.screenshot({path:path.join(output,String(i),label+'.png'),timeout:120000});console.error('frame',trial,label);};
   await p.evaluate(()=>{globalThis.__stillTide=12.75});await shot('bank-still');
   await p.mouse.move(395,245);await p.mouse.down();await p.mouse.move(429,251);await p.mouse.up();await shot('bank-turned');
   await p.keyboard.press('l');await shot('changed-light');
   await p.keyboard.press('g');await shot('ghat-moved');
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
}}finally{await new Promise(r=>srv.close(r));}
for(const a of poses.filter(d=>d.variant===0)){const b=poses.find(d=>d.variant===1&&d.label===a.label);assert(b&&b.view.every((v,j)=>Math.abs(v-a.view[j])<.0001));}
const merged=[0,1].map(i=>{const t=rows.filter(r=>r.variant===i),v=t.flatMap(r=>r.ms);return {variant:i,p50:quant(v,.5),p95:quant(v,.95),mean:+(v.reduce((a,b)=>a+b,0)/v.length).toFixed(1),mirrorSubmissions:t.flatMap(r=>r.passes).reduce((a,p)=>a+p.draws,0),mirrorTriangles:t.flatMap(r=>r.passes).reduce((a,p)=>a+p.triangles,0)};});
await fs.writeFile(path.join(output,'result.json'),JSON.stringify({scope:'Single-process-at-a-time High waterfront ABBA. Native Three offscreen render counters after real draws. Real continuous water clock during display timing; override only for subsequent source-image equality checks. Shared CPU software renderer, not a GPU device or Unity target.',frameCount,size:[760,480],rows,poses,merged},null,2));console.log(JSON.stringify(merged));
