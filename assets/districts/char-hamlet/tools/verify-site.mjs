import assert from 'node:assert/strict';
import fs from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {makeNav} from '../navigation.mjs';

const [oldPath,newPath]=process.argv.slice(2);
assert.ok(oldPath&&newPath,'Pass two pinned VIL checkout roots.');
const R=await Promise.all([oldPath,newPath].map(p=>import(pathToFileURL(resolve(p,'src/world.mjs')).href)));
const S=JSON.parse(fs.readFileSync(new URL('../design/layout-site.json',import.meta.url))),D=S.model,nav=makeNav(S);
const tile=250,grid=32;
function paintM(M){
 const cache=new Map();
 return (x,z)=>{
  const i=Math.floor(x/tile),j=Math.floor(z/tile),k=`${i},${j}`;
  let g=cache.get(k);
  if(!g){const p=M.terrainGridAt(i,j,grid);g={...p,y:p.zs.map(v=>p.xs.map(u=>p.refined?p.heightAt(u,v):M.sampleAt(u,v).height))};cache.set(k,g);}
  const a=g.xs.findIndex((u,i)=>i>0&&x<=u)-1,b=g.zs.findIndex((v,j)=>j>0&&z<=v)-1;
  const t=(x-g.xs[a])/(g.xs[a+1]-g.xs[a]),s=(z-g.zs[b])/(g.zs[b+1]-g.zs[b]);
  const p=g.y[b][a],q=g.y[b][a+1],r=g.y[b+1][a],u=g.y[b+1][a+1];
  return t+s<=1?p+(q-p)*t+(r-p)*s:u+(r-u)*(1-t)+(q-u)*(1-s);
 };
}
const [A,B]=R.map(paintM);
let checked=0,analyticGap=0,minPlatform=Infinity,maxPlatform=-Infinity;
function compare(x,z,s){
 const [wx,wz]=nav.toWorld(x,z),a=R[0].sampleAt(wx,wz),b=R[1].sampleAt(wx,wz),q=A(wx,wz),r=B(wx,wz);
 assert.equal(a.height,b.height);assert.equal(a.waterDistance,b.waterDistance);assert.equal(q,r);assert.ok(Number.isFinite(q));
 assert.deepEqual([Math.floor(wx/tile),Math.floor(wz/tile)],S.origin.tile);
 if(s){assert.ok(Math.abs(s.h+S.origin.y-r)<=.000006);assert.ok(Math.abs(s.anal+S.origin.y-b.height)<=.000006);}
 checked++;analyticGap=Math.max(analyticGap,Math.abs(r-b.height));return r;
}
for(let x=-19;x<=19;x+=.72)for(let z=-14;z<=14;z+=.72){const y=compare(x,z);minPlatform=Math.min(minPlatform,y);maxPlatform=Math.max(maxPlatform,y);}
for(const row of [...D.main,...D.rear,D.toe,...D.steps.map(o=>o.landProbe),D.main.at(-1),D.rear[0]])for(const q of row)compare(q.x,q.z,q);
const checks={};
for(const [tag,track] of [['levee',D.main],['riverBank',D.rear]]){
 let lo=Infinity,hi=-Infinity;
 for(const q of track.at(-1)){const y=q.y-q.h;lo=Math.min(lo,y);hi=Math.max(hi,y);}
 assert.ok(lo>.007&&hi<.17);checks[tag]=[lo,hi].map(n=>+n.toFixed(5));
}
const allFeatures=R.map(M=>{
 const seen=new Set();let closest=Infinity,blocks=0;
 for(let i=S.origin.tile[0]-1;i<=S.origin.tile[0]+1;i++)for(let j=S.origin.tile[1]-1;j<=S.origin.tile[1]+1;j++)for(const f of M.tileAt(i,j).features){
  if(seen.has(f.id))continue;seen.add(f.id);
  const [x,z]=nav.toLocal(f.x,f.z),r=Math.hypot(f.width??4,f.depth??4)/2+.5;
  closest=Math.min(closest,Math.hypot(x,z));
  if((Math.abs(x)<20.4+r&&z>-15.6-r&&z<15.6+r)||(Math.abs(x)<1.36+r&&z>12.65-r&&z<D.mainEnd+r)||(Math.abs(x)<1.37+r&&z>D.rearRouteEnd-r&&z<-12.55+r))blocks++;
 }
 assert.equal(blocks,0,'Existing seeded object behind or in footprint');return {checked:seen.size,closestM:+closest.toFixed(4),blocks};
});
assert.ok(maxPlatform<3);assert.ok(S.referenceHeights.courtWorldY>maxPlatform+.61);
assert.equal(checked,S.comparators.selectedGradeProbeCount);
console.log('KASHBANK SITE TWO-PIN PASS',JSON.stringify({checked,tile:S.origin.tile,index:S.origin.index,maxDeltaM:0,analyticVsRenderedM:+analyticGap.toFixed(5),meshGradeM:[+minPlatform.toFixed(5),+maxPlatform.toFixed(5)],endStepAboveTerrainM:checks,allFeatures}));
