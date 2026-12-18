import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import os from 'node:os';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(import.meta.url);
const mib = 1024**2;
const defaults = {runs:5, segments:30, radius:2, all:false, json:false, trace:false, controlsOnly:false, worker:false};
const routes = [
  { name:'market-loop', mode:'path', origin:[7000,5000], strideM:10, offsets:[[-35,-38],[0,0],[23,0],[0,0],[-28,39],[-35,-38]] },
  { name:'western-floodplain', mode:'path', origin:[2460,4950], strideM:60, offsets:[[-315,-1650],[-110,-880],[250,-230],[510,190],[70,690],[-95,1670]] },
  { name:'eastern-fields', mode:'path', origin:[11505,4150], strideM:60, offsets:[[1245,-1050],[460,-570],[-500,-295],[-950,168],[-510,680],[660,1110]] },
  { name:'atlas-hops', mode:'seek', origin:[7000,5000], offsets:[[0,0],[-6920,-4920],[6330,-3760],[6720,4700],[-5750,3680],[25,-31],[0,0]] },
];
const mask = {land:1, field:2, road:3, water:4};
const buildings = new Set(['house','shop','teaStall','workshop']);
const key = (x,z) => x+','+z;
const sha = () => createHash('sha256');
const q = (xs,p=.5) => { const s=[...xs].sort((a,b)=>a-b); return s.length ? s[Math.max(0,Math.ceil(s.length*p)-1)] : null; };
const max = xs => xs.length ? Math.max(...xs) : null;
const round = (n,d=3) => n===null?null:Number(n.toFixed(d));
const rss = () => process.memoryUsage().rss/mib;
const sources = () => ['../src/world.mjs','../src/world-network.mjs'].map(path=>({path:path.slice(3),sha256:sha().update(readFileSync(new URL(path,import.meta.url))).digest('hex')}));
const read = path => { try { return readFileSync(path,'utf8').trim(); } catch { return null; } };

function options(argv) {
  const o={...defaults}, flags={'--all':'all','--json':'json','--trace':'trace','--controls-only':'controlsOnly','--worker':'worker','--help':'help'};
  for(let i=0;i<argv.length;i++){
    const a=argv[i]; if(Object.hasOwn(flags,a)){o[flags[a]]=true;continue;}
    const bounds={'--runs':['runs',1,25],'--segments':['segments',8,96],'--radius':['radius',1,3]}[a];
    if(!bounds)throw Error('Unknown option '+a);
    const text=argv[++i]; const n=Number(text);
    if(!/^\d+$/.test(text??'')||!Number.isSafeInteger(n)||n<bounds[1]||n>bounds[2])throw Error(a+' must be a whole number from '+bounds[1]+' to '+bounds[2]);
    o[bounds[0]]=n;
  }
  return o;
}
function traceOf(spec) {
  const waypoints=spec.offsets.map(([dx,dz])=>[spec.origin[0]+dx,spec.origin[1]+dz]);
  let distanceM=0;
  const points=[{x:waypoints[0][0],z:waypoints[0][1],distanceM:0}];
  for(let i=1;i<waypoints.length;i++){
    const [x,z]=waypoints[i-1],[a,b]=waypoints[i],length=Math.hypot(a-x,b-z);
    const n=spec.mode==='seek'?1:Math.max(1,Math.ceil(length/spec.strideM));
    for(let j=1;j<=n;j++){const t=j/n;points.push({x:x+t*(a-x),z:z+t*(b-z),distanceM:distanceM+t*length});}
    distanceM+=length;
  }
  return {...spec,waypoints,points,distanceM};
}
function serpentine(W) {
  const points=[];
  for(let z=0;z<W.tilesZ;z++)for(let x=0;x<W.tilesX;x++)
    points.push({x:((z%2?W.tilesX-1-x:x)+.5)*W.tileSize,z:(z+.5)*W.tileSize});
  return {name:'all-tiles',mode:'raster',points,distanceM:(points.length-1)*W.tileSize};
}
function build(api,tx,tz,n) {
  const start=performance.now(),t=api.tileAt(tx,tz),U=api.WORLD.tileSize,d=n+1;
  const heights=new Float32Array(d*d),kinds=new Uint8Array(d*d);
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
    const s=api.sampleAt(t.origin.x+U*i/n,t.origin.z+U*j/n),at=j*d+i;
    if(!Number.isFinite(s.height)||!mask[s.kind])throw Error('Invalid terrain sample at '+tx+','+tz);
    heights[at]=s.height;kinds[at]=mask[s.kind];
  }
  return {tx,tz,features:t.features,heights,kinds,ms:performance.now()-start};
}
function describe({tx,tz,heights,kinds,features},W) {
  const digest=sha().update(key(tx,tz)).update(Buffer.from(heights.buffer)).update(kinds).update(JSON.stringify(features)).digest('hex');
  let lo=Infinity,hi=-Infinity,hist=[0,0,0,0,0],count=0;
  for(let i=0;i<heights.length;i++) {
    const h=heights[i],v=kinds[i];
    assert(Number.isFinite(h)&&v>=1&&v<=4,'invalid packed grid');lo=Math.min(lo,h);hi=Math.max(hi,h);hist[v]++;
  }
  for(const f of features) {
    assert(Math.floor(f.x/W.tileSize)===tx&&Math.floor(f.z/W.tileSize)===tz,'feature in wrong tile '+f.id);
    assert(Number.isFinite(f.x+f.y+f.z)&&f.id,'invalid feature '+f.id);
    if(buildings.has(f.kind))count++;
  }
  return {digest,lo,hi,hist,count};
}
function wanted(W,x,z,r) {
  assert(x>=0&&x<W.width&&z>=0&&z<W.depth,'trace left world bounds');
  const tx=Math.floor(x/W.tileSize),tz=Math.floor(z/W.tileSize),inside=[];
  for(let j=Math.max(tz-r,0);j<=Math.min(tz+r,W.tilesZ-1);j++)for(let i=Math.max(tx-r,0);i<=Math.min(tx+r,W.tilesX-1);i++)inside.push([i,j]);
  inside.sort((a,b)=>(a[0]-tx)**2+(a[1]-tz)**2-(b[0]-tx)**2-(b[1]-tz)**2||a[1]-b[1]||a[0]-b[0]);
  return {centre:key(tx,tz),keys:new Set(inside.map(([a,b])=>key(a,b))),inside};
}
function checkWindow(resident,plan,n) {
  assert(resident.size===plan.keys.size&&[...plan.keys].every(k=>resident.has(k)),'residency does not equal requested window');
  assert(resident.has(plan.centre),'centre tile missing');
  let seams=0,d=n+1;
  for(const t of resident.values()){
    const east=resident.get(key(t.tx+1,t.tz)),south=resident.get(key(t.tx,t.tz+1));
    if(east)for(let j=0;j<=n;j++){
      assert(Math.abs(t.heights[j*d+n]-east.heights[j*d])<.001&&t.kinds[j*d+n]===east.kinds[j*d],'east edge discontinuity');seams++;
    }
    if(south)for(let i=0;i<=n;i++){
      assert(Math.abs(t.heights[n*d+i]-south.heights[i])<.001&&t.kinds[n*d+i]===south.kinds[i],'south edge discontinuity');seams++;
    }
  }
  return seams;
}
function richness(info,W) {
  assert(info.features>0&&info.buildings>0,'missing settlement features');
  assert(info.classes.slice(1).every(v=>v>0),'missing terrain class');
  assert(info.range[0]<W.waterLevel&&info.range[1]>W.waterLevel+.6,'terrain relief missing');
}
function evaluate(api,spec,o) {
  const {WORLD:W}=api,n=o.segments,resident=new Map(),seen=new Set(),digest=sha(),tileTimes=[],windowTimes=[];
  const info={name:spec.name,lengthKm:round(spec.distanceM/1000),steps:spec.points.length,noops:0,builds:0,evictions:0,peakResident:0,peakTerrainBytes:0,peakRSSMiB:rss(),seamProbes:0,
    features:0,buildings:0,classes:[0,0,0,0,0],range:[Infinity,-Infinity]};
  let latest=null,previous=null;
  for(const {x,z} of spec.points){
    const centre=key(Math.floor(x/W.tileSize),Math.floor(z/W.tileSize));
    if(centre===previous){info.noops++;continue;}
    previous=centre;
    const plan=wanted(W,x,z,o.radius),fresh=[];
    const start=performance.now();
    for(const k of resident.keys())if(!plan.keys.has(k)){resident.delete(k);info.evictions++;}
    for(const [i,j] of plan.inside){
      const k=key(i,j);if(resident.has(k))continue;
      const data=build(api,i,j,n);resident.set(k,data);fresh.push(data);
    }
    windowTimes.push(performance.now()-start);
    info.seamProbes+=checkWindow(resident,plan,n);
    digest.update(centre+'\n');latest=plan;
    for(const t of fresh){
      const data=describe(t,W);tileTimes.push(t.ms);seen.add(key(t.tx,t.tz));digest.update(data.digest);
      info.builds++;info.features+=t.features.length;info.buildings+=data.count;
      info.range[0]=Math.min(info.range[0],data.lo);info.range[1]=Math.max(info.range[1],data.hi);
      for(let c=1;c<5;c++)info.classes[c]+=data.hist[c];
    }
    info.peakResident=Math.max(info.peakResident,resident.size);
    info.peakTerrainBytes=Math.max(info.peakTerrainBytes,resident.size*(n+1)**2*5);
    info.peakRSSMiB=Math.max(info.peakRSSMiB,rss());
  }
  assert.equal(info.builds-info.evictions,resident.size,'chunk accounting drift');
  assert(info.peakResident<=(2*o.radius+1)**2,'unbounded resident set');
  assert.equal(info.classes.reduce((a,b)=>a+b,0),info.builds*(n+1)**2,'missing terrain samples');
  if(spec.mode==='raster')assert.equal(seen.size,W.tilesX*W.tilesZ,'incomplete world coverage');
  return {info:{...info,uniqueTiles:seen.size,newSamples:info.builds*(n+1)**2,fingerprint:digest.digest('hex'),
    firstTileMs:tileTimes[0],firstWindowMs:windowTimes[0],tileP50Ms:q(tileTimes),tileP95Ms:q(tileTimes,.95),tileMaxMs:max(tileTimes),
    windowP95Ms:q(windowTimes,.95),windowMaxMs:max(windowTimes),buildTotalMs:windowTimes.reduce((a,b)=>a+b,0)},
    resident,latest};
}
function rejectControls(res,api,o) {
  const W=api.WORLD,n=o.segments,d=n+1,{resident,latest,info}=res,names=[];
  const rejection=(label,pattern,test)=>{assert.throws(test,pattern,label+' did not fail');names.push(label);};
  const missing=new Map(resident);missing.delete(latest.centre);
  rejection('missing required tile',/residency/,()=>checkWindow(missing,latest,n));
  const retained=new Map(resident);retained.set('out-of-window',resident.values().next().value);
  rejection('retained stale tile',/residency/,()=>checkWindow(retained,latest,n));
  const broken=new Map(resident);
  const t=[...broken.values()].find(t=>broken.has(key(t.tx+1,t.tz)));
  const g=t.heights.slice();g[n+Math.floor(n/2)*d]+=.25;broken.set(key(t.tx,t.tz),{...t,heights:g});
  rejection('quarter-metre seam',/east edge/,()=>checkWindow(broken,latest,n));
  rejection('empty settlement output',/settlement/,()=>richness({...info,features:0,buildings:0},W));
  rejection('missing water pass',/terrain class/,()=>richness({...info,classes:info.classes.map((v,i)=>i===4?0:v)},W));
  rejection('flat placeholder terrain',/relief/,()=>richness({...info,range:[1,1]},W));
  return names;
}
async function trial(o) {
  global.gc?.();
  const start=performance.now(), api=await import('../src/world.mjs'), importMs=performance.now()-start;
  const {WORLD:W}=api;
  const startScene={name:'cold-spawn',mode:'seek',distanceM:0,points:[W.spawn]};
  const cold=evaluate(api,startScene,o);richness(cold.info,W);
  if(o.controlsOnly)return {controls:rejectControls(cold,api,o)};
  const preflightCount=2;
  for(let i=0;i<preflightCount;i++)evaluate(api,startScene,o);
  const warm=evaluate(api,{...startScene,name:'warm-spawn-rebuild'},o);
  assert.equal(cold.info.fingerprint,warm.info.fingerprint,'warm data differs from cold data');
  const traces=routes.map(traceOf);
  if(o.all)traces.push(serpentine(W));
  const cases=[cold.info,warm.info];
  global.gc?.();
  const heapStart=process.memoryUsage().heapUsed/mib;
  for(const spec of traces){
    global.gc?.();
    const out=evaluate(api,spec,o);richness(out.info,W);cases.push(out.info);
    if(spec.mode==='seek')assert(out.info.evictions>0,'no streaming churn in hop sequence');
  }
  global.gc?.();
  return {importMs,heapStartMiB:heapStart,heapEndMiB:process.memoryUsage().heapUsed/mib,rssEndMiB:rss(),cases,controls:rejectControls(cold,api,o)};
}
function subprocess(o) {
  const args=[...(global.gc?['--expose-gc']:[]),script,'--worker','--segments',String(o.segments),'--radius',String(o.radius)];
  if(o.all)args.push('--all');if(o.controlsOnly)args.push('--controls-only');
  const p=spawnSync(process.execPath,args,{encoding:'utf8',maxBuffer:1024**2});
  if(p.error||p.status!==0)throw Error(p.error?.message||p.stderr.trim()||'Worker failed: '+p.signal);
  return JSON.parse(p.stdout);
}
function report(o,trials,sourceFiles) {
  const result={schema:'vil.terrain-bench.1',metric:'CPU terrain samples and feature placements only',versions:{node:process.version,v8:process.versions.v8},
    host:{os:os.platform(),release:os.release(),arch:os.arch(),cpu:os.cpus()[0]?.model,availableParallelism:os.availableParallelism(),linuxCpuLimit:read('/sys/fs/cgroup/cpu.max')},
    segments:o.segments,radius:o.radius,explicitGcBetweenScenarios:Boolean(global.gc),sourceFiles,benchmarkSha256:sha().update(readFileSync(script)).digest('hex'),controls:trials[0].controls};
  if(o.controlsOnly)return result;
  const stats=['firstTileMs','firstWindowMs','tileP50Ms','tileP95Ms','tileMaxMs','windowP95Ms','windowMaxMs','buildTotalMs','peakRSSMiB'];
  result.cases=trials[0].cases.map((item,i)=>{
    assert(trials.every(r=>r.cases[i].fingerprint===item.fingerprint),'non-deterministic trace: '+item.name);
    const {firstTileMs,firstWindowMs,tileP50Ms,tileP95Ms,tileMaxMs,windowP95Ms,windowMaxMs,buildTotalMs,peakRSSMiB,...stable}=item;
    return {...stable,...Object.fromEntries(stats.map(k=>[k,round(q(trials.map(t=>t.cases[i][k])))]))};
  });
  result.moduleInitMs=round(q(trials.map(t=>t.importMs)));
  result.runs=trials;
  return result;
}
function print(result) {
  const {host}=result;
  console.log(result.metric+' · '+result.versions.node+' · '+host.os+'/'+host.arch+' · '+host.cpu);
  if(result.cases){
    console.log(result.runs.length+' isolated Node processes · '+result.segments+' segments · radius '+result.radius+' · world module import '+result.moduleInitMs+' ms median');
    console.table(result.cases.map(c=>({case:c.name,km:c.lengthKm,builds:c.builds,unique:c.uniqueTiles,evicted:c.evictions,active:c.peakResident,samples:c.newSamples,firstTileMs:c.firstTileMs,firstWindowMs:c.firstWindowMs,p95TileMs:c.tileP95Ms,p95WindowMs:c.windowP95Ms,totalMs:c.buildTotalMs,rssMiB:c.peakRSSMiB})));
  }
  console.log('Expected failures caught: '+result.controls.join('; '));
}
try {
  const o=options(process.argv.slice(2));
  if(o.help)console.log('node [--expose-gc] tools/bench-terrain.mjs [--runs 5] [--segments 30] [--radius 2] [--all] [--json | --trace | --controls-only]');
  else if(o.trace)console.log(JSON.stringify({schema:'vil.world-trace.1',unit:'m',axes:'X east, Z south',segments:o.segments,radius:o.radius,routes:routes.map(traceOf)},null,2));
  else if(o.worker)console.log(JSON.stringify(await trial(o)));
  else {
    const checked=sources(),trials=Array.from({length:o.controlsOnly?1:o.runs},()=>subprocess(o));
    assert.deepEqual(sources(),checked,'world source changed during benchmark');
    const result=report(o,trials,checked);
    if(o.json)console.log(JSON.stringify(result,null,2));else print(result);
  }
} catch(error) {console.error(error.stack||error.message);process.exitCode=1;}
