// Optional real-browser smoke: npm i --no-save playwright && npx playwright install chromium.
// CHROME_BIN and PLAYWRIGHT_PATH can point at an existing installation.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createHash} from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),{chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const root=process.env.VIL_TEST_ROOT||fileURLToPath(new URL('../',import.meta.url)),types={'.js':'text/javascript','.mjs':'text/javascript','.html':'text/html','.css':'text/css','.glb':'model/gltf-binary','.webp':'image/webp','.png':'image/png'};
const servedGLBs={};
const server=createServer(async(req,res)=>{try{const rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname),file=path.resolve(root,'.'+(rel==='/'?'/index.html':rel));if(!file.startsWith(root))throw Error();const bytes=await fs.readFile(file);if(/riverside-school\.glb|kadamtala-canal-haat\.glb/.test(file))servedGLBs[path.basename(file)]=createHash('sha256').update(bytes).digest('hex');res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'});res.end(bytes);}catch{res.writeHead(404);res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
let browser;
try{
 browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||undefined,args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist']});
 const p=await browser.newPage({viewport:{width:760,height:480},deviceScaleFactor:1});
 const errors=[],fetched=[],ids=['district-riverside-school','district-canal-haat'];
 p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!m.text().includes('favicon'))errors.push(m.text())});
 p.on('request',r=>{if(/riverside-school\.glb|kadamtala-canal-haat\.glb/.test(r.url()))fetched.push(r.url().split('/').pop())});
 const gate=(fn,arg=null,ms=90000)=>p.waitForFunction(fn,arg,{timeout:ms,polling:'raf'}),state=()=>p.evaluate(()=>villageStatus());
 const progress=(name,info='')=>console.error(new Date().toISOString(),name,info);
 const photo=async name=>{if(!process.env.VIL_SCREEN_DIR)return;progress('photo',name);await fs.mkdir(process.env.VIL_SCREEN_DIR,{recursive:true});await p.screenshot({timeout:120000,path:path.join(process.env.VIL_SCREEN_DIR,name+'.png')});progress('photo done',name);};
 await p.goto(url,{waitUntil:'domcontentloaded'});await gate(()=>window.villageStatus?.().ready);
 let start=await state();assert.deepEqual(start.districts.map(d=>d.id),[...ids,'district-kashbank-hamlet']);assert.ok(start.districts.every(d=>!d.loaded));assert.equal(fetched.length,0);
 const traces=[],hRecords=[];
 async function visit(id){
  await p.keyboard.press('m');const btn=p.locator('[data-district="'+id+'"]');assert.ok(await btn.isVisible());await btn.click();
  await gate(id=>{const a=villageStatus();return a.districts.some(d=>d.id===id&&d.visible&&d.loaded)&&a.queued===0;},id);
  const a=await state(),d=a.districts.find(d=>d.id===id);assert.ok(!await p.locator('#mapPanel').isVisible());return d;
 }
 const local=(d,x,z)=>{let dx=x-d.position[0],dz=z-d.position[2],c=Math.cos(d.rotation),s=Math.sin(d.rotation);return [dx*c-dz*s,dx*s+dz*c]};
 const world=(d,lx,lz)=>{const c=Math.cos(d.rotation),s=Math.sin(d.rotation);return [d.position[0]+lx*c+lz*s,d.position[2]-lx*s+lz*c]};
 async function aim(yaw){
  const a=await state();let diff=Math.atan2(Math.sin(a.yaw-yaw),Math.cos(a.yaw-yaw))/.0022;
  while(Math.abs(diff)>.5){let n=Math.max(-147,Math.min(147,Math.round(diff)));await p.mouse.move(205,146);await p.mouse.down();await p.mouse.move(205+n,146,{steps:2});await p.mouse.up();diff-=n;}
  const end=await state();assert.ok(Math.abs(Math.atan2(Math.sin(end.yaw-yaw),Math.cos(end.yaw-yaw)))<.012);
 }
 async function go(d,lx,lz,r=.42){
  const [tx,tz]=world(d,lx,lz),a=await state(),target=Math.atan2(a.x-tx,a.z-tz),startTime=Date.now();await aim(target);
  progress('walking '+d.id,[lx,lz]);await p.evaluate(()=>{const s=villageStatus();window.vilMovementProbe={lastX:s.x,lastZ:s.z,frame:s.frame,stationary:0,steps:0,distance:0}});
  await p.keyboard.down('ShiftLeft');await p.keyboard.down('KeyW');
  try{const result=await (await gate(({tx,tz,r})=>{const s=villageStatus(),v=window.vilMovementProbe;
   if(Math.hypot(s.x-tx,s.z-tz)<r)return 'reached';
   if(v.frame!==s.frame){const dm=Math.hypot(s.x-v.lastX,s.z-v.lastZ);v.stationary=dm<.001?v.stationary+1:0;v.distance+=dm;v.steps++;v.lastX=s.x;v.lastZ=s.z;v.frame=s.frame}
   return v.stationary>=36?'stationary':false;
  },{tx,tz,r},180000)).jsonValue();assert.equal(result,'reached');}
  catch(e){let seen=await state();throw Error('Walk blocked approaching '+d.id+' '+[lx,lz]+' from '+local(d,a.x,a.z)+' at '+local(d,seen.x,seen.z)+' ('+(Date.now()-startTime)+' ms) '+JSON.stringify(await p.evaluate(()=>window.vilMovementProbe))+' '+e);}
  finally{await p.keyboard.up('KeyW');await p.keyboard.up('ShiftLeft');}
  const end=await state(),q=local(d,end.x,end.z);progress('arrived',q);traces.push({id:d.id,target:[lx,lz],actual:q.map(v=>+v.toFixed(2)),floorAbovePlacement:+(end.floorHeight-d.position[1]).toFixed(3)});return end;
 }
 const school=await visit(ids[0]);assert.deepEqual(fetched,['riverside-school.glb']);
 if(process.env.VIL_SCHOOL_RAMP_ONLY==='1'){
  await go(school,11.70,15.25,.32);await go(school,11.64,12.45,.32);await go(school,11.70,9.15,.30);
  const middle=await go(school,11.66,5.45,.28),top=await go(school,11.66,.30,.28);
  assert(middle.onDistrict&&middle.floorHeight-school.position[1]>.20&&middle.floorHeight-school.position[1]<.40);
  assert(top.onDistrict&&Math.abs(top.floorHeight-school.position[1]-.604)<.009);await photo('school-ramp-landing');
  assert.deepEqual(errors,[]);console.log(JSON.stringify({scope:'Actual signed-off secondary school ramp approach with W and mouse-look.',browser:await browser.version(),viewport:[760,480],servedGLBs,route:traces,consoleErrors:errors},null,2));
 } else {
 await photo('riverside-school');
 await p.evaluate(d=>{window.districtTrace={on:true,levels:[]};function sample(){if(!window.districtTrace.on)return;const v=villageStatus();if(v.onDistrict){let mm=Math.round((v.floorHeight-d.position[1])*1000);if(!window.districtTrace.levels.includes(mm))window.districtTrace.levels.push(mm);}requestAnimationFrame(sample);}requestAnimationFrame(sample);},school);
 const classroom=await go(school,0,-2.65,.45);const sf=await p.evaluate(()=>{window.districtTrace.on=false;return window.districtTrace.levels});
 assert.ok(classroom.onDistrict);assert.ok(Math.abs(classroom.floorHeight-school.position[1]-.60)<.02);
 for(const mm of [150,300,450,600])assert.ok(sf.some(h=>Math.abs(h-mm)<=5),'missing school tread '+mm+' in '+sf);
 hRecords.push({id:school.id,stairLevelsMm:sf.filter(v=>[150,300,450,600].some(t=>Math.abs(t-v)<=5))});await photo('classroom-door');
 const market=await visit(ids[1]);assert.deepEqual(fetched,['riverside-school.glb','kadamtala-canal-haat.glb']);await photo('canal-market');
 await go(market,9.65,-5.54);await go(market,8.68,-5.52,.27);
 await go(market,5.55,-5.52,.32);const upper=await go(market,1.17,-5.52,.32);
 assert.equal(upper.onDistrict,true);assert.ok(Math.abs(upper.floorHeight-market.position[1]-.48)<.03);
 const deck=await go(market,1.05,-3.42,.28);assert.ok(deck.onDistrict);
 await go(market,0,.3);await photo('market-floor');
 const aisle=world(market,11.2,1.2),m=await state();await aim(Math.atan2(m.x-aisle[0],m.z-aisle[1]));await photo('market-interior');
 await go(market,11.83,.08,.2);
 await p.evaluate(d=>{window.haatTrace={on:true,levels:[]};function sample(){if(!window.haatTrace.on)return;const v=villageStatus();if(v.onDistrict){const mm=Math.round((v.floorHeight-d.position[1])*1000);if(!window.haatTrace.levels.includes(mm))window.haatTrace.levels.push(mm);}requestAnimationFrame(sample);}requestAnimationFrame(sample);},market);
 await go(market,11.83,6.18,.24);
 const hf=await p.evaluate(()=>{window.haatTrace.on=false;return window.haatTrace.levels});
 for(const mm of [480,360,240,120])assert.ok(hf.some(h=>Math.abs(h-mm)<=5),'missing market east stair '+mm+' in '+hf);
 hRecords.push({id:market.id,canalStairLevelsMm:hf.filter(v=>[120,240,360,480].some(t=>Math.abs(t-v)<=5))});
 let fin=await state();assert.ok(fin.districts.find(d=>d.id===ids[0]).loaded&&!fin.districts.find(d=>d.id===ids[0]).visible);
 assert.ok(fin.districts.find(d=>d.id===ids[1]).visible);assert.deepEqual(errors,[]);
 console.log(JSON.stringify({browser:await browser.version(),walkViewport:[760,480],captureViewport:[760,480],initialDistrictFetches:0,lazyFiles:fetched,servedGLBs,route:traces,observedSupport:hRecords,consoleErrors:errors},null,2));
 }
}finally{await browser?.close();await new Promise(r=>server.close(r));}
