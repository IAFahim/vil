import fs from 'node:fs';
import assert from 'node:assert/strict';
import {makeNav} from '../navigation.mjs';

const S=JSON.parse(fs.readFileSync(new URL('../design/layout-site.json',import.meta.url)));
const nav=makeNav(S),D=S.model;
const point=(H,x,z)=>[H.x+x*Math.cos(H.yaw)+z*Math.sin(H.yaw),H.z-x*Math.sin(H.yaw)+z*Math.cos(H.yaw)];
let sweep=0,largestRise=0,largestCoordDelta=0;
function route(id,positions){
 let previous=null;
 for(let i=1;i<positions.length;i++){
  const [a,b]=positions[i-1],[c,d]=positions[i],n=Math.ceil(Math.hypot(a-c,b-d)/.035);
  for(let j=0;j<=n;j++){
   const t=j/n,x=a+(c-a)*t,z=b+(d-b)*t,f=nav.tileFloor(x,z),w=nav.toWorld(x,z),[q,r]=nav.toLocal(...w);
   assert.ok(f!==null,`${id}: floor at ${[x,z]}`);
   assert.ok(!nav.blocked(x,z,S.player.radius),`${id}: obstruction at ${[x,z]}`);
   assert.ok(Math.abs(nav.worldFloor(...w)-S.origin.y-f)<1e-8,`${id}: world floor`);
   largestCoordDelta=Math.max(largestCoordDelta,Math.hypot(x-q,z-r));
   if(previous!==null){const step=Math.abs(previous-f);assert.ok(step<.163,`${id}: discontinuity ${step} at ${[x,z]}`);largestRise=Math.max(largestRise,step);}
   previous=f;sweep++;
  }
 }
}
for(const x of [-.61,0,.61])route('connected circulation',[[x,D.mainEnd-.09],[x,12.985],[x,0],[x,-12.74],[x,-14.63],[x,D.rearRouteEnd+.05]]);
for(const H of S.houses){
 const b=H.d/2,v=b+H.porch;
 route(H.id,[[0,0],...(H.id==='h3-net-family'?[[4.1,5.72]]:[]),point(H,.20,v+.64),point(H,.20,.02),point(H,.20,-b+.41)]);
 assert.ok(nav.blocked(...point(H,-.998,b)),`${H.id}: facade control`);
 assert.ok(nav.blocked(...point(H,0,-b)),`${H.id}: back wall control`);
 assert.ok(nav.blocked(...point(H,-H.w/2+.98,-.48)),`${H.id}: furniture control`);
}
const W=S.work;
route('work veranda',[[0,0],[-6.9,4.7],point(W,0,1.70),point(W,0,.24)]);
assert.ok(nav.blocked(...point(W,-.27,-.51)),'work bench control');
for(const [x,z] of [[0,D.rearRouteEnd-.26],[0,D.mainEnd+.26],[20,0],[-39,20],[0,-34.5]]){
 assert.equal(nav.tileFloor(x,z),null,'outside floor control');
 assert.equal(nav.worldFloor(...nav.toWorld(x,z)),null,'outside world floor control');
}
assert.ok(largestCoordDelta<1e-8);
console.log('KASHBANK WALK CONTRACT PASS',JSON.stringify({sweep,largestRise:+largestRise.toFixed(6),largestCoordDelta,worldSolids:nav.getSolids().length,negativeControls:15}));
