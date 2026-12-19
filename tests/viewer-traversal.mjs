import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {extname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=resolve(process.argv[2]||fileURLToPath(new URL('../',import.meta.url)));
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH||'playwright');
const types={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css',
 '.glb':'model/gltf-binary','.webp':'image/webp','.png':'image/png','.json':'application/json'};
const ids=['district-riverside-school','district-canal-haat','district-kashbank-hamlet','district-kalabari-guava','district-bokul-school-preview'];
const [school,market,kashbank,guava,bokul]=ids;
const route=['home',...ids,guava,kashbank,market,school,bokul,'home'];
const requireScoped=process.env.VIL_ALLOW_RETAINED!=='1';
const edge=250,grid=[56,40],radius=2;
const server=createServer(async(req,res)=>{try{
 const rel=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
 const file=resolve(root,'.'+(rel==='/'?'/index.html':rel));
 if(!file.startsWith(root+'/'))throw Error('Outside fixture');
 const data=await readFile(file);
 res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream','Cache-Control':'no-store','Content-Length':data.length}).end(data);
}catch{res.writeHead(404).end();}});
await new Promise((done,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',done);});
const origin='http://127.0.0.1:'+server.address().port;
let browser;
try{
 browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||undefined,args:[
  '--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist']});
 const page=await browser.newPage({viewport:{width:340,height:240},deviceScaleFactor:1});
 const problems=[],transfers=[],records=[],first=new Map();
 page.on('pageerror',e=>problems.push(e.message));
 page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('favicon')||m.type()==='warning'&&/unavailable|WebGLProgram/i.test(m.text()))problems.push(m.text());});
 page.on('request',r=>{if(!r.url().startsWith(origin+'/')&&!r.url().startsWith('blob:'+origin+'/')&&!r.url().startsWith('data:'))problems.push('Nonlocal request: '+r.url());});
 page.on('requestfailed',r=>{if(!r.failure()?.errorText.includes('ERR_ABORTED'))problems.push('Failed request: '+r.url());});
 page.on('response',r=>{
  const pathname=new URL(r.url()).pathname;
  if(pathname.endsWith('.glb'))transfers.push({path:pathname,status:r.status(),length:+(r.headers()['content-length']||0)});
  if(r.status()>=400&&!pathname.endsWith('/favicon.ico'))problems.push('HTTP '+r.status()+': '+pathname);
 });
 const wait=(fn,arg)=>page.waitForFunction(fn,arg,{timeout:120000});
 const sample=()=>page.evaluate(()=>villageStatus());
 const tileSet=({x,z})=>{
  const [tx,tz]=[x,z].map((n,i)=>Math.max(0,Math.min(grid[i]-1,Math.floor(n/edge))));
  return new Set(Array.from({length:(2*radius+1)**2},(_,j)=>[tx+j%5-radius,tz+Math.floor(j/5)-radius])
   .filter(p=>p.every((v,i)=>v>=0&&v<grid[i])).map(p=>p.join(',')));
 };
 function pose(a){return [a.x,a.z,a.floorHeight,a.y,a.yaw,a.pitch];}
 const samePose=(a,b)=>assert.ok(pose(a).every((v,i)=>Math.abs(v-pose(b)[i])<.001),'Return pose/support changed for '+b.id);
 async function visit(id){
  if(id==='home'){
   if(records.length)await page.keyboard.press('h');
  }else{
   await page.keyboard.press('m');
   await page.locator('[data-district="'+id+'"]').click();
  }
  await wait(id=>{
   const a=globalThis.villageStatus?.();
   return a?.ready&&a.queued===0&&!a.overview&&document.querySelector('#mapPanel').hidden
    &&(id==='home'?a.x===7000&&a.z===5000:a.districts.find(d=>d.id===id)?.visible);
  },id);
  const {frame}=await sample();
  await wait(f=>villageStatus().frame>=f+3,frame);
  const a=await sample(),tiles=tileSet(a),previous=records.at(-1),visible=a.districts.filter(d=>d.visible).map(d=>d.id);
  assert.deepEqual(a.districts.map(d=>d.id),ids);
  assert.deepEqual(visible,id==='home'?[]:[id],id+' visible districts');
  assert.equal(a.loaded,tiles.size,id+' resident terrain tiles');
  assert.equal(a.created-a.evicted,a.loaded,id+' tile accounting');
  assert.equal(a.detail,'balanced');
  assert.ok(!a.districts.some(d=>d.error||d.loading),id+' unsettled district load');
  assert.deepEqual(a.missingKits,[]);
  const loaded=a.districts.filter(d=>d.loaded);
  if(requireScoped)assert.deepEqual(loaded.map(d=>d.id),visible,id+' distant district still resident');
  if(previous){
   const old=new Set(previous.tiles);
   const left=[...old].filter(k=>!tiles.has(k)).length,entered=[...tiles].filter(k=>!old.has(k)).length;
   assert.equal(a.evicted-previous.evicted,left,id+' previous window must be evicted exactly once');
   assert.equal(a.created-previous.created,entered,id+' new window must load exactly once');
  }
  const scoped=a.districts.find(d=>d.id===kashbank);
  assert.equal(scoped.loaded,id===kashbank,id+' scoped district retained outside its range');
  if(id===kashbank)assert.equal(scoped.loads,(previous?.scoped.loads??0)+1,'Kashbank did not load again on return');
  if(previous?.id===kashbank)assert.equal(scoped.evictions,previous.scoped.evictions+1,'Kashbank resources were not released on leave');
  const r={id,tiles:[...tiles],x:a.x,z:a.z,y:a.y,yaw:a.yaw,pitch:a.pitch,floorHeight:a.floorHeight,
   loaded:a.loaded,created:a.created,evicted:a.evicted,visible,
   districtAssets:loaded.map(d=>d.id),scoped:{loads:scoped.loads,evictions:scoped.evictions},
   districts:a.districts.map(d=>({id:d.id,loads:d.loads??null,evictions:d.evictions??null,resources:d.resources??null})),
   districtTriangles:(await page.evaluate(()=>villageBudget())).districts??0,
   groundContact:a.onDistrict};
  if(first.has(id)){
   const before=first.get(id);
   assert.deepEqual(r.tiles,before.tiles,id+' return terrain window');
   assert.equal(r.groundContact,before.groundContact,id+' return support classification');
   samePose(r,before);
   assert.equal(r.districtTriangles,before.districtTriangles,id+' same-camera district triangle parity');
   if(id!=='home'&&id!==kashbank){
    const prior=before.districts.find(d=>d.id===id),now=r.districts.find(d=>d.id===id);
    if(requireScoped){assert.equal(now.loads,prior.loads+1,id+' reload');assert.equal(now.evictions,prior.evictions+1,id+' eviction');}
    assert.deepEqual(now.resources,prior.resources,id+' same district scene resources on return');
   }
  }else first.set(id,r);
  records.push(r);
 }
 await page.goto(origin,{waitUntil:'domcontentloaded'});
 for(const id of route){
  await visit(id);
  console.error(id+' '+records.at(-1).loaded+' terrain, '+records.at(-1).districtAssets.length+' resident districts');
 }
 assert.deepEqual(first.get('home').districtAssets,[],'Districts were fetched at initial home');
 const final=records.at(-1);
 assert.equal(final.scoped.loads,2);
 assert.equal(final.scoped.evictions,2);
 if(requireScoped){
  assert.deepEqual(final.districtAssets,[]);
  assert.ok(final.districts.every(d=>d.loads===2&&d.evictions===2&&d.resources===null),'Every visited district was loaded and disposed twice');
 }
 const paths=transfers.map(r=>r.path);
 for(const tail of ['riverside-school.glb','kadamtala-canal-haat.glb','kalabari-guava-landing.glb',
  'bokul-campus-shell.glb','bokul-campus-hardware.glb','bokul-campus-interiors.glb'])
  assert.ok(paths.some(p=>p.endsWith('/'+tail)),'Missing actual GLB transfer '+tail);
 assert.ok(transfers.every(r=>r.status===200));
 assert.deepEqual(problems,[]);
 console.log(JSON.stringify({scope:'Atlas out-and-back route; terrain/scoped district residency and return support, not a timing or Unity test.',
  browser:await browser.version(),requireScoped,route:records,transfers,problems},null,2));
}finally{
 await browser?.close();
 await new Promise(done=>server.close(done));
}
