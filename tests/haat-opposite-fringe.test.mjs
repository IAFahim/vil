import test from 'node:test';
import assert from 'node:assert/strict';
import * as W from '../src/world.mjs';
import {terrainTriangleSampler} from '../src/haat-south-terrain.mjs';
import {oppositeFringeData,oppositeFringeMesh,HAAT_FRINGE_TILE} from '../src/haat-opposite-fringe.mjs';
import * as T from '../vendor/three-0.180.0/build/three.module.min.js';
import {buildTile} from '../tools/export-world.mjs';
const tx=27,tz=7,ox=tx*250,oz=tz*250,features=W.tileAt(tx,tz).features;
function terrain(n){
 const grid=W.terrainGridAt(tx,tz,n);
 return terrainTriangleSampler(Float32Array.from(grid.zs.flatMap(z=>grid.xs.flatMap(x=>[x-ox,grid.heightAt(x,z),z-oz]))),grid.xs.length,ox,oz);
}
const ground=terrain(32),d=oppositeFringeData(ground,W.sampleAt,features);
test('each opposite-bank root penetrates the exact float32 land and remains dry, clear of infrastructure and paths',()=>{
 assert.equal(HAAT_FRINGE_TILE,'27,7');assert.deepEqual(d,oppositeFringeData(ground,W.sampleAt,features));
 assert(d.roots.filter(r=>r.type==='bamboo').length>=27);
 assert(d.roots.filter(r=>r.type==='sedge').length>=72);
 assert.equal(d.positions.length,d.colors.length);
 assert(d.indices.length/3<=12800);
 const losses=[];
 for(const p of d.roots){
  const h=ground(p.x,p.z),q=W.sampleAt(p.x,p.z);
  assert(Math.abs(h-p.y-.055)<1e-8);assert(p.y>=W.WORLD.waterLevel+.069);
  assert(q.waterDistance>.379&&q.roadDistance>1.15&&!q.bridge);assert(p.x<6883);
  losses.push(h-p.y);
 }
 for(let i=0;i<d.positions.length;i+=3){
  const [x,y,z]=d.positions.slice(i,i+3);
  assert(x>0&&x<250&&z>0&&z<250&&Number.isFinite(y));
  assert(y>.6);
 }
 for(let i=0;i<d.indices.length;i+=3){
  const p=d.indices.slice(i,i+3).map(j=>d.positions.slice(j*3,j*3+3)),a=p[1].map((n,k)=>n-p[0][k]),b=p[2].map((n,k)=>n-p[0][k]);
  assert(Math.hypot(a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0])>1e-8);
 }
 const t=oppositeFringeMesh(T,d);assert.deepEqual(t.solids,[]);assert(!Array.isArray(t.mesh.material));assert(t.mesh.geometry.index.count===d.indices.length);t.dispose();
});
test('the native plant clusters leave open gaps and do not encroach on the existing overlook or bridge corridor',()=>{
 const routes=[[[6893.1,1957.5],[6890.6,1957.67],[6888.15,1958.41],[6886.76,1959.72],[6886.6,1961.77],[6886.6,1969.92]],[[6886.47,1984.52],[6888.86,1978.74]],[[6897,1962],[6898,1973],[6899,1982]]];
 let clear=Infinity;
 for(const points of routes)for(let j=1;j<points.length;j++)for(let i=0;i<=32;i++){
  const [x,z]=points[j].map((y,k)=>points[j-1][k]+(y-points[j-1][k])*i/32);
  for(let k=0;k<d.positions.length;k+=3){clear=Math.min(clear,Math.hypot(x-d.positions[k]-ox,z-d.positions[k+2]-oz));}
 }
 assert(clear>2.0,clear);
 for(const [a,b] of [[6849.2,6854.1],[6867.1,6871.1]])assert(!d.roots.some(r=>r.type==='bamboo'&&r.x>=a&&r.x<=b));
});
test('the same native planting is one portable primitive, anchored to each requested terrain grid',()=>{
 const read=({bytes})=>{const n=bytes.readUInt32LE(12);return [JSON.parse(bytes.subarray(20,20+n)),bytes.subarray(28+n)];};
 for(const n of [16,32,64]){
  const [g,p]=read(buildTile(W,tx,tz,{segments:n,textureSize:8})),a=oppositeFringeData(terrain(n),W.sampleAt,features),
   node=g.nodes.find(v=>v.name==='Haat opposite-bank bamboo and sedges');
  assert(node);assert.equal(g.meshes[node.mesh].primitives.length,1);
  const prim=g.meshes[node.mesh].primitives[0],r=g.accessors[prim.attributes.POSITION],o=g.bufferViews[r.bufferView].byteOffset;
  assert.deepEqual(new Float32Array(p.buffer,p.byteOffset+o,r.count*3),Float32Array.from(a.positions));
  assert.equal(g.accessors[prim.indices].count,a.indices.length);
 }
 const [g]=read(buildTile(W,tx,tz+1,{segments:16,textureSize:8}));
 assert(!g.nodes.some(v=>v.name==='Haat opposite-bank bamboo and sedges'));
});
