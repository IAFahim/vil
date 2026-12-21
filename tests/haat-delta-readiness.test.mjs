import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createDeltaReadiness,DELTA_RANGE as R,DELTA_CENTER as C,DELTA_WAIT_MS,DELTA_FETCH_MS,deltaBodyOverlaps,deltaFootprint} from '../src/haat-delta-readiness.mjs';
import {DISTRICTS,districtToWorld} from '../src/districts.mjs';

const settle=()=>new Promise(r=>setImmediate(r));
const at=(d=0,overview=false)=>({x:C[0]+d,z:C[1],overview});
function fixture(safe=()=>true){
 let time=0,tag=0,active=0,max=0;
 const timers=new Map(),requests=[],calls=[],visible=new Set(),solid=new Set();
 const controller=createDeltaReadiness({safe,
  setTimer(fn,dt){const id=++tag;timers.set(id,{at:time+dt,fn});return id;},
  clearTimer(id){timers.delete(id);},
  load(signal){active++;max=Math.max(max,active);return new Promise((resolve,reject)=>requests.push({signal,resolve(v){active--;resolve(v);},reject(v){active--;reject(v);}}));},
  attach(a){assert.equal(visible.size,0);assert.equal(solid.size,0);
   calls.push(['attach',a.id]);visible.add(a);solid.add(a);
   return ()=>{calls.push(['detach',a.id]);solid.delete(a);visible.delete(a);};},
  drop(a){assert.ok(!visible.has(a)&&!solid.has(a),'never free live asset or leave its collision behind');calls.push(['drop',a.id]);}
 });
 return {...controller,calls,requests,visible,solid,max:()=>max,advance(dt){
  const end=time+dt;
  for(;;){
   const next=[...timers].filter(([,x])=>x.at<=end).sort((x,y)=>x[1].at-y[1].at)[0];if(!next)break;
   const [id,x]=next;time=x.at;timers.delete(id);x.fn();
  }
  time=end;
 }};
}
test('Home, overview, or one metre short of approach never request, unlike old eager loader; first crossing starts just one',async()=>{
 const x=fixture();x.step(at(3000));x.step(at(R.fetch+1));x.step(at(10,true));await settle();assert.equal(x.requests.length,0);
 x.step(at(R.fetch));await settle();assert.equal(x.requests.length,1);
 for(let i=0;i<100;i++)x.step(at(R.fetch-i));await settle();
 assert.equal(x.requests.length,1);assert.equal(x.max(),1);x.dispose();
});
test('earlier decode mounts safely on actual approach, then Home clears navigation and disposes view',async()=>{
 const x=fixture();x.step(at(R.fetch));await settle();
 x.requests[0].resolve({id:'a'});await settle();assert.equal(x.status().ready,true);assert.equal(x.status().visible,false);
 x.step(at(R.mount+1));assert.equal(x.status().visible,false);
 x.step(at(R.mount));assert.deepEqual(x.calls,[['attach','a']]);assert.equal(x.visible.size,x.solid.size);
 x.step(at(R.hide+1));assert.deepEqual(x.calls,[['attach','a'],['detach','a']]);assert.equal(x.solid.size,0);assert.equal(x.status().ready,true);
 x.step(at(R.mount));x.step(at(3000));assert.deepEqual(x.calls.slice(-3),[['attach','a'],['detach','a'],['drop','a']]);
 assert.equal(x.status().visible,false);assert.equal(x.status().ready,false);assert.equal(x.status().evictions,1);assert.equal(x.solid.size,0);
 x.step(at(R.fetch));await settle();assert.equal(x.requests.length,2);assert.equal(x.max(),1);x.dispose();
});
test('late return in the target sightline keeps stock; mount only on leaving and re-entering readiness ring',async()=>{
 const x=fixture();x.step(at(320));await settle();x.step(at(R.late));
 assert.equal(x.status().fallback,true);
 x.requests[0].resolve({id:'slow'});await settle();x.step(at(70));
 assert.equal(x.status().ready,true);assert.equal(x.visible.size,0);assert.equal(x.solid.size,0);
 x.step(at(R.rearm-1));assert.equal(x.visible.size,0);
 x.step(at(R.rearm));assert.equal(x.visible.size,1);assert.equal(x.solid.size,1);
 x.dispose();assert.equal(x.solid.size,0);
});
test('named Atlas preload is not activation; only committed terrain destination can install collision',async()=>{
 const x=fixture();x.step(at(3000));const a=new AbortController();const t=x.prepare(a.signal);await settle();
 assert.equal(x.requests.length,1);assert.equal(x.solid.size,0);assert.equal(x.status().pendingAtlas,true);
 x.requests[0].resolve({id:'atlas'});await t.wait;assert.equal(x.solid.size,0);
 assert.equal(t.commit(...C),true);assert.deepEqual(x.calls,[['attach','atlas']]);assert.equal(x.solid.size,1);
 assert.equal(t.commit(...C),false,'commit cannot repeat');
 x.step(at(3000));assert.equal(x.solid.size,0);assert.equal(x.status().pendingAtlas,false);
});
test('Atlas timeout allows original travel without a solid or late popup; failure and explicit retry are bounded',async()=>{
 const x=fixture();x.step(at(2000));
 let a=new AbortController(),t=x.prepare(a.signal);await settle();x.advance(DELTA_WAIT_MS);
 await t.wait;assert.equal(t.commit(...C),false);assert.equal(x.status().fallback,true);assert.equal(x.solid.size,0);
 x.requests[0].reject(Error('503'));await settle();x.step(at(0));assert.equal(x.status().failed,true);assert.equal(x.requests.length,1);
 a=new AbortController();t=x.prepare(a.signal);await settle();assert.equal(x.requests.length,2);
 x.requests[1].resolve({id:'retry'});await t.wait;assert.equal(t.commit(...C),true);assert.equal(x.max(),1);assert.equal(x.solid.size,1);x.dispose();
});
test('cancelled parsing never attaches and a superseding job waits before one replacement starts',async()=>{
 const x=fixture();x.step(at(2000));
 const a=new AbortController(),t=x.prepare(a.signal);await settle();assert.equal(x.requests.length,1);
 a.abort('second destination');await t.wait;assert.equal(x.requests[0].signal.aborted,true);
 const b=new AbortController(),u=x.prepare(b.signal);await settle();assert.equal(x.requests.length,1);
 assert.equal(t.commit(...C),false);
 x.requests[0].resolve({id:'obsolete parser result'});await settle();assert.equal(x.requests.length,2);
 assert.deepEqual(x.calls,[['drop','obsolete parser result']]);
 x.requests[1].resolve({id:'fresh'});await u.wait;
 assert.equal(u.commit(...C),true);assert.equal(x.max(),1);x.dispose();
});
test('timeout cancels actual transport; delayed resolutions are disposed and cannot create a stale collider',async()=>{
 const x=fixture();x.step(at(300));await settle();
 x.advance(DELTA_FETCH_MS);
 assert.equal(x.requests[0].signal.aborted,true);assert.equal(x.status().failed,true);
 x.requests[0].resolve({id:'timed-out'});await settle();x.step(at(10));assert.equal(x.status().visible,false);
 assert.deepEqual(x.calls,[['drop','timed-out']]);assert.equal(x.solid.size,0);
 x.step(at(3000));x.step(at(300));await settle();assert.equal(x.requests.length,2);assert.equal(x.max(),1);x.dispose();
});
test('occupied shell will not become visible (no trapping); disabling and late target are stock-safe',async()=>{
 const x=fixture((a,b)=>a!==C[0]||b!==C[1]);x.step(at(300));await settle();
 x.requests[0].resolve({id:'unsafe'});await settle();x.step(at(0));
 assert.equal(x.status().fallback,true);assert.equal(x.solid.size,0);assert.equal(x.visible.size,0);
 x.step(at(140));assert.equal(x.visible.size,0);x.step(at(151));assert.equal(x.visible.size,1);x.dispose();
});
test('static collider covers all transformed model corners but neither named arrival nor a sampled existing route',()=>{
 const h={x:6862.1,z:1945.7,yaw:-.25},p=deltaFootprint(h.x,h.z,h.yaw),c=Math.cos(h.yaw),s=Math.sin(h.yaw);
 const interp=(x,z)=>[h.x+x*c+z*s,h.z-x*s+z*c];
 for(const dx of [-4.009,4.009])for(const dz of [-2.99,5.25])assert.equal(deltaBodyOverlaps(p,...interp(dx,dz),0),true);
 const polylines=[
  [DISTRICTS[1].spawn,[9.65,-5.54],[8.68,-5.52],[5.55,-5.52],[1.17,-5.52],[1.05,-3.42],[0,.3],[11.83,.08],[11.83,4.94],[11.83,6.18]].map(([x,z])=>districtToWorld(DISTRICTS[1],x,z)),
  [[6893.1,1957.5],[6890.6,1957.67],[6888.15,1958.41],[6886.76,1959.72],[6886.6,1961.77]]];
 let total=0,min=Infinity;
 for(const path of polylines)for(let i=1;i<path.length;i++)for(let j=0;j<=100;j++){
  const [x,z]=path[i].map((b,k)=>path[i-1][k]+(b-path[i-1][k])*j/100);total++;
  assert.equal(deltaBodyOverlaps(p,x,z,.30),false);min=Math.min(min,Math.hypot(x-p.x,z-p.z));
 }
 assert.equal(total,1313);assert.ok(min>20);
});
test('glue limits the new module import to the private approach, keeps old opt-in and mount after prepared terrain',()=>{
 const read=(n)=>readFileSync(new URL('../src/'+n,import.meta.url),'utf8');
 const main=read('main.mjs'),view=read('district-view.mjs');
 assert.match(main,/deltaRouteEnabled=options.get\('haat-delta-route'\)==='1'&&options.get\('haat-north-grove'\)!=='1'/);
 assert.match(main,/const groveModel=options.get\('haat-north-grove'\)==='1'\?/);
 assert.match(main,/else if\(!overview&&Math.hypot\(x-6873,z-1973\)<=330\)void wantDeltaRoute\(\)/);
 assert.equal(main.match(/import\('\.\/haat-delta-runtime\.mjs'\)/g).length,1);
 assert.match(view,/commitTerrain\(\);\s*delta\?\.commit\(x,z\);/);
 assert.match(view,/id==='district-canal-haat'\?ui\.prepareDeltaAtlas\?\.\(signal\):null/);
});
