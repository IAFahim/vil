import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {resolve,extname} from 'node:path';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH||'playwright');
const root=resolve(process.argv[2]),out=resolve(process.argv[3]);await mkdir(out,{recursive:true});
const bin='/assets/tea-counter/tea-counter-detail.glb',mod='/src/tea-counter-lod.mjs',manifest='/assets/tea-counter/manifest.json';
const assetSpec=JSON.parse(await readFile(resolve(root,'.'+manifest),'utf8'));
const reqs=[],stages=[],errors=[];let reply=null,tab='unknown';
const ext={'.mjs':'text/javascript','.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary'};
const svc=createServer(async(req,res)=>{
 const route=new URL(req.url,'http://local').pathname, file=resolve(root,'.'+(route==='/'?'/index.html':route));
 if(!file.startsWith(root+'/')){res.writeHead(404).end();return;}
 reqs.push({tab,path:route});try{
  let code=200;if(route===bin)code=await new Promise(r=>{if(reply)throw Error('Unexpected overlapping tea request');reply=r;});
  if(code!==200){res.writeHead(code,{'cache-control':'no-store'}).end();return;}
  const buf=await readFile(file);res.writeHead(200,{'content-type':ext[extname(file)]||'application/octet-stream','cache-control':'no-store'}).end(buf);
 }catch{res.writeHead(404).end();}
});
await new Promise(r=>svc.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+svc.address().port;
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||undefined,args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist']});
const report={scope:'High-water cache on rebased ordinary village client: genuine browser navigation and network-level held responses; no hooks in application source.',size:[640,420],stages,errors};
try{
 let p;
 const open=async(label,enable)=>{
  tab=label;p=await browser.newPage({viewport:{width:640,height:420},deviceScaleFactor:1});p.on('pageerror',e=>errors.push(e.message));
  await p.goto(url+(enable?'/?tea-detail=1':'/'),{waitUntil:'domcontentloaded'});await gate(()=>globalThis.villageStatus?.().ready&&villageStatus().queued===0&&villageStatus().frame>=20);
  const st=await snap(label+'-cold');assert.equal(st.detail,'balanced');assert.equal(st.mirror.captures,0);
 };
 const gate=(fn,arg)=>p.waitForFunction(fn,arg??null,{polling:'raf',timeout:120000});
 const s=()=>p.evaluate(()=>villageStatus());
 const snap=async(label)=>{
  const q=await s(),a={label,frame:q.frame,eye:[q.x,q.y,q.z,q.yaw,q.pitch],detail:q.detail,mirror:q.reflection,tea:q.tea??null,mainDraws:q.calls,mainTriangles:q.triangles};
  if(a.tea){assert.notEqual(a.tea.oldVisible,a.tea.newVisible);assert.equal(a.tea.gapFrames||0,0);assert.equal(a.tea.overlapFrames||0,0);}
  stages.push(a);console.error(label,a.frame,a.mirror,a.tea?.phase,a.tea?.loads,a.mainDraws,a.mainTriangles);
  await writeFile(out+'/progress.json',JSON.stringify(report,null,2));return a;
 };
 const bank=async()=>{await p.keyboard.press('b');await gate(()=>{const q=villageStatus();return q.queued===0&&Math.abs(q.x-7015.7)<.001&&Math.abs(q.z-5006.2)<.001});};
 const north=async()=>{
  for(let i=0;i<6;i++){let q=await s(),delta=q.yaw/.0022;if(Math.abs(delta)<1)break;delta=Math.max(-150,Math.min(150,delta));await p.mouse.move(330,250);await p.mouse.down();await p.mouse.move(330+delta,250,{steps:2});await p.mouse.up();}
  assert(Math.abs((await s()).yaw)<.01);
 };
 const step=async(key,bound)=>{
  await north();await p.keyboard.down('ShiftLeft');await p.keyboard.down(key);
  try{await gate(({key,bound})=>{let q=villageStatus(),d=Math.hypot(q.x-7015.5,q.z-4994);return key==='KeyW'?d<=bound:d>=bound;},{key,bound});}
  finally{await p.keyboard.up(key);await p.keyboard.up('ShiftLeft');}
 };
 const still=async()=>{const q=await s();await gate(prior=>villageStatus().reflection.reused>=prior+2,q.reflection.reused);};
 const waitReq=async()=>{await gate(()=>villageStatus().tea?.phase==='pending'&&villageStatus().tea?.loads>0);for(let j=0;j<100&&!reply;j++)await new Promise(r=>setTimeout(r,20));assert(reply,'Missing held request');};
 const send=code=>{assert(reply);const r=reply;reply=null;r(code);};
 const onlyTea=lab=>reqs.filter(r=>r.tab===lab&&[bin,mod,manifest].includes(r.path)).map(r=>r.path);
 await open('off',false);await bank();await p.keyboard.press('q');await step('KeyW',9.25);await still();const off=await snap('default-no-tea-even-near');assert.equal(off.tea,null);assert.deepEqual(onlyTea('off'),[]);await p.close();
 const before=async()=>{await bank();await p.keyboard.press('q');await step('KeyW',9.25);await waitReq();await still();};
 const sameEye=(a,b)=>assert.deepEqual(a.eye,b.eye);
 const allowAfter=async(prefix)=>{
  const a=await snap(prefix+'-before-200');assert.equal(a.tea.phase,'pending');assert(a.tea.oldVisible);
  send(200);await gate(()=>villageStatus().tea?.phase==='visible');await still();const b=await snap(prefix+'-after-visible');
  sameEye(a,b);assert(b.mirror.captures>a.mirror.captures,'Mirror did not redraw after tea swap');assert(b.tea.newVisible&&!b.tea.oldVisible);
  assert(b.mainTriangles>a.mainTriangles,'No additional tea geometry submitted at the unchanged camera');assert.equal(b.mainTriangles-a.mainTriangles,assetSpec.combinedTriangles-assetSpec.baselineTriangles);return b;
 };
 await open('normal',true);await before();await allowAfter('late-geometry');
 await bank();await step('KeyS',14.3);await gate(()=>villageStatus().tea?.phase==='cached');await still();const c=await snap('exit-restores-original');assert(c.tea.oldVisible&&!c.tea.newVisible);
 await bank();await step('KeyW',9.3);await gate(()=>villageStatus().tea?.phase==='visible');await still();const d=await snap('revisit-cached-detail');assert.equal(d.tea.loads,1);assert.equal(onlyTea('normal').filter(p=>p===bin).length,1);assert(d.mirror.captures>c.mirror.captures);await p.close();
 await open('failed',true);await before();const a=await snap('held-404-still');send(404);await gate(()=>villageStatus().tea?.phase==='fallback');await still();const b=await snap('404-no-gap');sameEye(a,b);
 assert.equal(b.tea.error,'HTTP 404');assert(b.tea.oldVisible&&!b.tea.newVisible);assert.equal(b.tea.switches,0);assert.equal(b.mainDraws,a.mainDraws);assert.equal(b.mainTriangles,a.mainTriangles);assert.equal(a.mirror.captures,b.mirror.captures,'Failure did not change visible scene');
 await bank();await step('KeyS',14.25);await gate(()=>villageStatus().tea?.error==='');await bank();await step('KeyW',9.25);await waitReq();await still();const recovered=await allowAfter('404-recovery');
 assert.equal(recovered.tea.loads,2);assert.equal(onlyTea('failed').filter(p=>p===bin).length,2);await p.close();
 report.teaRequests=Object.fromEntries(['off','normal','failed'].map(label=>[label,onlyTea(label)]));assert.deepEqual(errors,[]);await writeFile(out+'/result.json',JSON.stringify(report,null,2)+'\n');
}finally{if(reply)reply(503);await browser.close();svc.closeAllConnections();await new Promise(r=>svc.close(r));}
