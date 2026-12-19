import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH||'playwright');
const root=resolve(process.argv[2]||'.'),out=resolve(process.argv[3]||'build/bokul-browser'),types={'.html':'text/html','.css':'text/css','.mjs':'text/javascript','.js':'text/javascript','.glb':'model/gltf-binary','.json':'application/json','.webp':'image/webp'};
let browser;
const s=createServer(async(req,res)=>{try{
 const url=new URL(req.url,'http://localhost').pathname;
 const file=resolve(root,'.'+(url==='/'?'/index.html':url));
 if(!file.startsWith(root+'/'))throw Error();
 const data=await readFile(file);
 res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream'}).end(data);
}catch(e){res.writeHead(404).end(String(e));}});
await mkdir(out,{recursive:true});await new Promise(r=>s.listen(0,'127.0.0.1',r));
try{
 browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||undefined,args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist']});
 const p=await browser.newPage({viewport:{width:320,height:208},deviceScaleFactor:1});
 const warnings=[],errors=[],network=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.on('console',e=>{if(e.type()==='error'||e.type()==='warning')warnings.push(e.text());});
 p.on('response',r=>{if(r.url().includes('/bokul-school/'))network.push({file:r.url().split('/').pop(),status:r.status()});});
 const wait=(f,arg)=>p.waitForFunction(f,arg,{timeout:120000});
 await p.goto('http://127.0.0.1:'+s.address().port,{waitUntil:'domcontentloaded'});
 await wait(()=>globalThis.villageStatus?.().ready&&villageStatus().queued===0);
 await p.keyboard.press('m');await p.getByRole('button',{name:'Bokul school (preview)',exact:true}).click();
 await wait(()=>villageStatus().districts.find(d=>d.id==='district-bokul-school-preview')?.visible&&villageStatus().queued===0);
 const records=[];
 async function shot(n){
   const f=await p.evaluate(()=>villageStatus().frame);
   await wait(f=>villageStatus().frame>f+6,f);
   await p.screenshot({path:out+'/'+n+'.png',timeout:90000});
   const d=await p.evaluate(()=>villageStatus());
   records.push({n,x:d.x,z:d.z,y:d.y,yaw:d.yaw,pitch:d.pitch,overview:d.overview,draws:d.calls,triangles:d.triangles,detail:d.detail,missing:d.missingKits});
   console.log(JSON.stringify(records.at(-1)));
 }
 const loc={x:3295.299321,z:7057.453837};
 async function steer(x,z){
   const q=await p.evaluate(()=>villageStatus());
   const yaw=Math.atan2(q.x-x,q.z-z);
   let dx=Math.atan2(Math.sin(q.yaw-yaw),Math.cos(q.yaw-yaw))/.0022;
   while(Math.abs(dx)>1){
      const u=Math.round(Math.max(-98,Math.min(98,dx)));
      await p.mouse.move(158,103);await p.mouse.down();await p.mouse.move(158+u,103);await p.mouse.up();dx-=u;
   }
 }
 async function walk(x,z,n){
   await steer(x,z);await p.keyboard.down('ShiftLeft');await p.keyboard.down('KeyW');
   try{await wait(([x,z])=>{const a=villageStatus();return Math.hypot(a.x-x,a.z-z)<.55;},[x,z]);}
   finally{await p.keyboard.up('KeyW');await p.keyboard.up('ShiftLeft');}
   const d=await p.evaluate(()=>villageStatus());records.push({n,x:d.x,z:d.z,floor:d.floorHeight,tile:[Math.floor(d.x/250),Math.floor(d.z/250)],onDistrict:d.onDistrict});
   console.log(JSON.stringify(records.at(-1)));
 }
 const start=await p.evaluate(()=>villageStatus());
 assert(Math.hypot(start.x-3338.021562,start.z-6990.927201)<.55);assert(Math.floor(start.z/250)===27);
 await walk(3317.82,6995.93,'existing union road');
 await walk(3301.199702,7000.21,'true north/owner seam');
 await walk(loc.x,7001.453837,'north spur turn');
 await walk(loc.x,7028.76,'through actual north gate');
 await walk(loc.x,7035.96,'inside at level court');
 const arrived=await p.evaluate(()=>villageStatus());
 assert.equal(Math.floor(arrived.z/250),28);assert(arrived.onDistrict);
 assert(Math.abs(arrived.floorHeight-2.58)<.002);
 await p.setViewportSize({width:980,height:585});
 await shot('walked-court');
 assert.deepEqual(errors,[]);
 assert(warnings.every(x=>!x.includes('WebGLProgram')&&!x.includes('unavailable')));
 for(const a of ['shell','hardware','interiors'])assert(network.some(n=>n.file==='bokul-campus-'+a+'.glb'&&n.status===200));
 await writeFile(out+'/observed.json',JSON.stringify({browser:await browser.version(),records,warnings,errors,network},null,2));
}finally{await browser?.close();s.close();}
