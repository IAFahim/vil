import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {pathToFileURL} from 'node:url';
const [base,site,out]=process.argv.slice(2).map(p=>resolve(p));
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH||'playwright');
const library='/assets/districts/char-hamlet/',glb=library+'kashbank-river-court.glb',layoutPath=library+'design/layout-site.json',id='district-kashbank-hamlet';
const layout=JSON.parse(await readFile(site+layoutPath)),{makeNav}=await import(pathToFileURL(site+library+'navigation.mjs').href),nav=makeNav(layout),{sampleAt}=await import(pathToFileURL(site+'/src/world.mjs').href);
const sourceSha256={},read=async p=>{const b=await readFile(site+p);sourceSha256[p]=createHash('sha256').update(b).digest('hex');};
for(const p of ['/src/main.mjs','/src/district-view.mjs','/src/kashbank-site.mjs','/src/kashbank-view.mjs','/src/districts.mjs',glb,layoutPath])await read(p);
await mkdir(out,{recursive:true});
const types={'.html':'text/html','.css':'text/css','.mjs':'text/javascript','.js':'text/javascript','.glb':'model/gltf-binary','.json':'application/json','.png':'image/png','.webp':'image/webp'};
const view=[520,340],captures=[],errors=[],network=[],external=[];
let served=null,tab='',held=null,mode='held',page,browser;
const report={scope:'Original assets and unmodified runtime served over localhost. Atlas, keyboard, drag and GUI survey only, no test teleports or source rewriting. Headless software rendering; no hardware or Unity claim.',viewport:view,sourceSha256,captures,errors,network,external};
const svc=createServer(async(req,res)=>{
 try{
  const n=new URL(req.url,'http://local').pathname,p=resolve(served,'.'+(n==='/'?'/index.html':n));
  if(!p.startsWith(served+'/'))throw Error();
  if(n===glb){
   let code=200;if(mode==='held')code=await new Promise(r=>{assert(!held);held=r;});else if(mode==='bad')code=404;
   if(code!==200){res.writeHead(code,{'Cache-Control':'no-store'}).end();return;}
  }
  const b=await readFile(p);if(served===site&&sourceSha256[n])assert.equal(createHash('sha256').update(b).digest('hex'),sourceSha256[n]);
  res.writeHead(200,{'Content-Type':types[extname(p)]||'application/octet-stream','Cache-Control':'no-store'}).end(b);
 }catch{res.writeHead(404).end();}
});
await new Promise(r=>svc.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+svc.address().port;
const checkpoint=async(label,photo=false)=>{
 const q=await page.evaluate(id=>{const s=villageStatus();return {frame:s.frame,cam:[s.x,s.y,s.z,s.yaw,s.pitch],calls:s.calls,
  triangles:s.triangles,floor:s.floorHeight,on:s.onDistrict,profile:s.detail,evicted:s.evicted,tiles:s.loaded,queued:s.queued,overview:s.overview,reflection:s.reflection,missing:s.missingKits,site:s.districts.find(d=>d.id===id),visible:villageBudget()};},id);
 const point=nav.toLocal(q.cam[0],q.cam[2]),record={label,...q,local:point};
 if(photo){record.photo=label+'.png';await page.screenshot({path:out+'/'+record.photo,timeout:45000});}
 captures.push(record);console.error(label,JSON.stringify({local:point.map(v=>+v.toFixed(3)),floor:+q.floor.toFixed(4),lod:q.site?.lod,reflection:q.reflection,n:q.calls,tri:q.triangles}));
 await writeFile(out+'/progress.json',JSON.stringify(report,null,2)+'\n');return record;
};
const go=(fn,arg=null,timeout=60000)=>page.waitForFunction(fn,arg,{timeout,polling:'raf'});
const onsite=()=>go(id=>{const a=villageStatus();return a.queued===0&&a.districts.find(d=>d.id===id)?.visible;},id);
const info=()=>page.evaluate(()=>villageStatus());
const stable=()=>go(()=>{const q=villageStatus();return q.queued===0&&Math.abs(q.y-q.floorHeight-1.67)<.001&&document.querySelector('#mapPanel').hidden;});
const fetched=(which,ending)=>network.filter(x=>x.tab===which&&x.p.endsWith(ending));
const embedded=which=>network.filter(x=>x.tab===which&&(x.p.includes('/char-hamlet/')||x.p.endsWith('kashbank-view.mjs')));
async function open(stage,dir){
 served=dir;tab=stage;page=await browser.newPage({viewport:{width:view[0],height:view[1]},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push({tab,message:e.message}));
 page.on('console',e=>{if(e.type()==='error'&&!/favicon/.test(e.text())&&!(tab==='fallback'&&/404/.test(e.text())))errors.push({tab,message:e.text()});});
 page.on('request',e=>{const u=e.url();if(u.startsWith(url+'/'))network.push({tab,p:new URL(u).pathname});else if(!/^(blob|data):/.test(u))external.push(u);});
 await page.goto(url,{waitUntil:'domcontentloaded',timeout:35000});
 await go(()=>!document.querySelector('#fault').hidden||globalThis.villageStatus?.().ready&&villageStatus().queued===0&&villageStatus().frame>=25);
 assert.equal(await page.locator('#fault').textContent(),'');
}
async function atRoad(){
 await page.keyboard.press('m');await page.locator('[data-district="'+id+'"]').click({timeout:12000});
 await go(()=>{const q=villageStatus();return document.querySelector('#mapPanel').hidden&&!q.overview&&Math.abs(q.x-1909.097)<.003&&Math.abs(q.z-6282)<.003&&q.queued===0;});
}
async function aim(yaw,pitch=null){
 const s=await info();let dx=Math.atan2(Math.sin(s.yaw-yaw),Math.cos(s.yaw-yaw))/.0022,dy=pitch===null?0:(s.pitch-pitch)/.0022;
 while(Math.abs(dx)>1||Math.abs(dy)>1){
  const u=Math.round(Math.max(-158,Math.min(158,dx))),v=Math.round(Math.max(-58,Math.min(58,dy)));
  await page.mouse.move(263,173);await page.mouse.down();await page.mouse.move(263+u,173+v);await page.mouse.up();dx-=u;dy-=v;
 }
 const q=await info();assert(Math.abs(Math.atan2(Math.sin(q.yaw-yaw),Math.cos(q.yaw-yaw)))<.008);
}
async function walk(lx,lz,margin=.20,fast=true){
 const a=await info(),[x,z]=nav.toWorld(lx,lz);
 if(Math.hypot(a.x-x,a.z-z)<=margin)return;
 await aim(Math.atan2(a.x-x,a.z-z));
 await page.evaluate(()=>{const s=villageStatus();window.routeLedger={x:s.x,z:s.z,frame:s.frame,stalled:0,distance:0};});
 if(fast)await page.keyboard.down('ShiftLeft');await page.keyboard.down('KeyW');
 try{
  let done=await (await go(({x,z,margin})=>{const s=villageStatus(),a=window.routeLedger;
   if(Math.hypot(s.x-x,s.z-z)<margin)return 'reached';
   if(a.frame!==s.frame){const d=Math.hypot(s.x-a.x,s.z-a.z);a.stalled=d<.0001?a.stalled+1:0;a.frame=s.frame;a.x=s.x;a.z=s.z;a.distance+=d;}
   return a.stalled>11?'blocked':false;
  },{x,z,margin},110000)).jsonValue();
  assert.equal(done,'reached');
 }catch(e){const s=await info();throw Error('Could not walk to '+[lx,lz]+' from '+nav.toLocal(a.x,a.z)+'; stopped '+nav.toLocal(s.x,s.z)+' '+JSON.stringify(await page.evaluate(()=>window.routeLedger)),{cause:e});}
 finally{await page.keyboard.up('KeyW');if(fast)await page.keyboard.up('ShiftLeft');}
}
const room=(h,u,v)=>[h.x+u*Math.cos(h.yaw)+v*Math.sin(h.yaw),h.z-u*Math.sin(h.yaw)+v*Math.cos(h.yaw)];
async function surveyAway(distance){
 if(!(await info()).overview)await page.keyboard.press('f');
 await aim(Math.PI/2,-.27);
 await page.keyboard.down('ShiftLeft');await page.keyboard.down('KeyS');
 try{await go(d=>villageStatus().x>=1868.797+d,distance,42000);}
 finally{await page.keyboard.up('KeyS');await page.keyboard.up('ShiftLeft');}
}
try {
 browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||undefined,args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist']});
 report.browser=await browser.version();
 await open('base',base);const b=await checkpoint('base-default',true);await page.close();
 await open('normal',site);const c=await checkpoint('candidate-default',true);
 assert.deepEqual(c.cam,b.cam);assert.deepEqual([c.calls,c.triangles,c.tiles,c.visible],[b.calls,b.triangles,b.tiles,b.visible]);
 assert.deepEqual(embedded('normal'),[]);assert.equal(c.site.loaded,false);assert.deepEqual(c.reflection,{captures:0,reused:0});
 await atRoad();
 await go(id=>villageStatus().districts.find(x=>x.id===id).loading,id);
 for(let i=0;i<120&&!held;i++)await new Promise(r=>setTimeout(r,20));assert(held);
 await page.keyboard.press('q');await go(()=>villageStatus().reflection.reused>=1);
 const pending=await checkpoint('west-levee-before-mount');assert(!pending.on&&!pending.site.loaded);
 mode='ok';const release=held;held=null;release(200);await onsite();
 await go(c=>{const q=villageStatus().reflection;return q.captures>c.captures&&q.reused>c.reused;},pending.reflection);
 const visible=await checkpoint('west-levee-after-mount',true);
 assert.deepEqual(visible.cam,pending.cam);assert.equal(visible.site.lod,'near');assert.equal(visible.site.triangles,34456);
 assert(!visible.on&&visible.calls>pending.calls&&visible.triangles>pending.triangles);
 await page.keyboard.press('q');
 await walk(0,34,.22);const rise=await checkpoint('levee-approach');
 assert(rise.on&&rise.floor>sampleAt(rise.cam[0],rise.cam[2]).surfaceHeight+.018);
 await walk(0,0,.24);const court=await checkpoint('kashbank-court',true);
 assert(court.on&&Math.abs(court.floor-3.370)<.005);
 for(const h of layout.houses){
  if(h.id==='h3-net-family')await walk(4.1,5.72,.19);
  const v=h.d/2+h.porch,u=room(h,.20,v+.68);
  await walk(...u,.155);await walk(...room(h,.20,.04),.14,false);await stable();
  const pose=await info(),target=nav.toWorld(...(h.id==='h3-net-family'?room(h,-h.w/2+.98,-.48):room(h,h.w/2-1.52,-h.d/2+.18)));
  await aim(Math.atan2(pose.x-target[0],pose.z-target[1]),h.id==='h3-net-family'?-.30:-.14);
  const inside=await checkpoint(h.id,true);
  const [a,z]=inside.local.map((p,i)=>p-[h.x,h.z][i]),s=Math.sin(h.yaw),c=Math.cos(h.yaw);
  assert(Math.abs(a*c-z*s)<h.w/2-.35&&Math.abs(a*s+z*c)<h.d/2-.35);
  assert(inside.on&&Math.abs(inside.floor-3.37-h.floor)<.006);
  await walk(...u,.14,false);if(h.id==='h3-net-family')await walk(4.1,5.72,.19);
  await walk(0,0,.22);
 }
 const w=layout.work;
 await walk(-6.9,4.7,.19);await walk(...room(w,0,1.7),.15);await walk(...room(w,0,.30),.12,false);await stable();
 const shed=await checkpoint('net-mending-shed',true);
 assert(shed.on&&Math.abs(shed.floor-3.37)<.016);
 const [bx,bz]=nav.toWorld(...room(w,0,-1));await aim(Math.atan2(shed.cam[0]-bx,shed.cam[2]-bz));
 let seen=(await info()).frame;await page.keyboard.down('KeyW');
 try {await go(f=>villageStatus().frame>=f+9,seen,22000);}finally{await page.keyboard.up('KeyW');}
 const blocked=await checkpoint('shed-bench-blocks-walker');
 assert(Math.hypot(blocked.cam[0]-shed.cam[0],blocked.cam[2]-shed.cam[2])<.50&&nav.blocked(...room(w,0,-.41)));
 await walk(...room(w,0,1.7),.15,false);await walk(-6.9,4.7,.19);await walk(0,0,.20);
 await page.evaluate(()=>{const m=window.kashbankSteps={active:true,levels:[]};function measure(){if(!m.active)return;const q=villageStatus();if(q.onDistrict){const y=+q.floorHeight.toFixed(4);if(!m.levels.includes(y))m.levels.push(y);}requestAnimationFrame(measure);}requestAnimationFrame(measure);});
 await walk(0,-21.6,.19,true);
 const rear=await checkpoint('dry-river-track',true),steps=await page.evaluate(()=>{window.kashbankSteps.active=false;return window.kashbankSteps.levels;});
 assert(rear.on&&sampleAt(rear.cam[0],rear.cam[2]).waterDistance>11);
 for(const st of layout.model.steps)assert(steps.some(y=>Math.abs(y-layout.origin.y-st.height)<.002));
 report.riverRiserFloors=steps.filter(y=>layout.model.steps.some(s=>Math.abs(y-layout.origin.y-s.height)<.002));
 await atRoad();await surveyAway(95);
 const far=await checkpoint('survey-far-detail');assert.equal(far.site.lod,'far');assert.equal(far.site.triangles,32260);
 await surveyAway(225);await go(id=>{const k=villageStatus().districts.find(x=>x.id===id);return k.evictions>=1&&!k.loaded&&!k.loading;},id);
 const away=await checkpoint('outside-eviction-range');assert(!away.on&&!away.site.visible&&away.site.triangles===0);
 await atRoad();await onsite();const revisited=await checkpoint('revisited-and-remounted');
 assert.equal(revisited.site.loads,2);assert.equal(fetched('normal','kashbank-river-court.glb').length,2);
 await page.close();
 mode='bad';
 await open('fallback',site);await atRoad();
 await go(id=>villageStatus().districts.find(x=>x.id===id).error,id);const bad=await checkpoint('404-keeps-west-levee',true);
 assert.equal(bad.site.errorText,'HTTP 404');assert(!bad.on&&!bad.site.loaded&&!bad.site.visible&&bad.site.loads===1);
 await page.keyboard.press('f');await aim(Math.PI/2,-.30);await page.keyboard.down('ShiftLeft');await page.keyboard.down('KeyW');
 try{await go(()=>villageStatus().x<=1873.0);}finally{await page.keyboard.up('KeyW');await page.keyboard.up('ShiftLeft');}
 await page.keyboard.press('f');await stable();
 const empty=await checkpoint('404-no-invisible-courtyard');
 assert(!empty.on&&!empty.overview&&!empty.site.visible&&Math.abs(empty.floor-sampleAt(empty.cam[0],empty.cam[2]).surfaceHeight)<.002);
 assert.equal(fetched('fallback','kashbank-river-court.glb').length,1);
 mode='held';await atRoad();
 await go(id=>{const q=villageStatus().districts.find(d=>d.id===id);return q.loading&&q.loads===2;},id);
 for(let i=0;i<120&&!held;i++)await new Promise(r=>setTimeout(r,20));assert(held);
 await page.keyboard.press('f');await aim(Math.PI/2,-.30);await page.keyboard.down('ShiftLeft');await page.keyboard.down('KeyW');
 try{await go(()=>villageStatus().x<=1873.0);}finally{await page.keyboard.up('KeyW');await page.keyboard.up('ShiftLeft');}
 await page.keyboard.press('f');await stable();
 const hiddenBefore=await checkpoint('pending-while-under-court');
 assert(!hiddenBefore.on&&!hiddenBefore.site.visible);
 mode='ok';const unblock=held;held=null;unblock(200);
 await go(id=>{const q=villageStatus().districts.find(d=>d.id===id);return q.loaded&&q.deferred&&!q.visible&&!q.loading;},id);
 const deferred=await checkpoint('ready-but-no-invisible-court-or-walls');
 assert.deepEqual(deferred.cam,hiddenBefore.cam);
 assert(!deferred.on&&!deferred.site.visible&&deferred.site.triangles===0);
 await atRoad();await onsite();const retry=await checkpoint('safe-return-applies-retry');
 assert(retry.site.loaded&&!retry.site.deferred&&retry.site.loads===2);assert.equal(fetched('fallback','kashbank-river-court.glb').length,2);
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
 await writeFile(out+'/result.json',JSON.stringify(report,null,2)+'\n');
}catch(e){
 report.failure=String(e.stack||e);report.cause=String(e.cause?.stack??'');
 if(page){try{report.last=await info();await page.screenshot({path:out+'/failure.png',timeout:5000});}catch{}}
 await writeFile(out+'/result.red.json',JSON.stringify(report,null,2)+'\n');throw e;
}finally{if(held)held(503);await browser?.close();svc.closeAllConnections();await new Promise(r=>svc.close(r));}
