// Usage: node tests/viewer-compare.mjs /path/to/baseline /path/to/candidate.
// npm i --no-save playwright; optional CHROME_BIN/PLAYWRIGHT_PATH.
// Compares steady displayed frame intervals. It does not certify GPU time, Play Mode or other hardware.
import {createServer} from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createRequire} from 'node:module';
const bases=process.argv.slice(2).map(p=>path.resolve(p));if(bases.length!==2)throw Error('Supply two local checkout paths.');
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH||'playwright');
const times=['base','candidate','candidate','base'],runs=[];
const types={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.glb':'model/gltf-binary'};
const width=Number(process.env.VIL_BENCH_W)||1000,height=Number(process.env.VIL_BENCH_H)||650,count=Number(process.env.VIL_BENCH_FRAMES)||32;
let root=bases[0];
const server=createServer(async(req,res)=>{try{let rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname);let file=path.resolve(root,'.'+(rel==='/'?'/index.html':rel));if(!file.startsWith(root+'/'))throw Error();
 const d=await fs.readFile(file);res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});res.end(d);
 }catch{res.writeHead(404);res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
try{for(const version of times){
 root=bases[version==='base'?0:1];const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||undefined,args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist']});
 try{
  const p=await browser.newPage({viewport:{width,height},deviceScaleFactor:1});
  await p.goto(url,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.villageStatus?.().ready&&villageStatus().queued===0,null,{timeout:120000,polling:120});
  const state=await p.evaluate(async count=>{
   const gl=document.getElementById('view').getContext('webgl2');const info=gl.getExtension('WEBGL_debug_renderer_info');
   const hardware=info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
   await new Promise(resolve=>{let f=0;function warm(){if(f++<8)requestAnimationFrame(warm);else resolve()}requestAnimationFrame(warm)});
   const ms=await new Promise(resolve=>{const ms=[];let last;function next(t){if(last!==undefined)ms.push(t-last);last=t;if(ms.length===count)resolve(ms);else requestAnimationFrame(next)}requestAnimationFrame(next)});
   const s=villageStatus();return {ms,hardware,drawCalls:s.calls,triangles:s.triangles,tiles:s.loaded,view:[s.x,s.y,s.z,s.pitch,s.yaw],flora:s.floraKits||[]};
  },count);
  const r=state.ms.slice().sort((a,b)=>a-b),quant=p=>Number(r[Math.floor((r.length-1)*p)].toFixed(1));
  const row={version,browser:await browser.version(),...state,p50:quant(.5),p95:quant(.95)};runs.push(row);console.error(version,row.p50,row.p95,row.drawCalls,row.triangles);
 }finally{await browser.close();}
}
const merge=k=>{let ms=runs.filter(r=>r.version===k).flatMap(r=>r.ms).sort((a,b)=>a-b);return {p50:+ms[Math.floor((ms.length-1)*.50)].toFixed(1),p95:+ms[Math.floor((ms.length-1)*.95)].toFixed(1)};};
console.log(JSON.stringify({scope:'Headless Chromium display-frame intervals; two fresh browser processes per variant, ABBA, 8 warm frames after 25 chunks loaded. OS caches uncontrolled; no GPU-device claim.',resolution:[width,height],dpr:1,msaa:true,warm:8,framesPerProcess:count,runs,combined:{base:merge('base'),candidate:merge('candidate')}},null,2));
}finally{await new Promise(r=>server.close(r));}
