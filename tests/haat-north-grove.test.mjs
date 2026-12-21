import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {WORLD,heightAt,sampleAt,terrainGridAt,tileAt} from '../src/world.mjs';
import {terrainTriangleSampler} from '../src/haat-south-terrain.mjs';
const file=new URL('../src/haat-north-grove.mjs',import.meta.url);
const renderer=new URL('../vendor/three-0.180.0/build/three.module.min.js',import.meta.url);
const {groveData,HOMESTEAD,approachClearance}=await import('data:text/javascript;base64,'+Buffer.from(readFileSync(file,'utf8').replace("'three'",JSON.stringify(renderer.href))).toString('base64'));
const grid=terrainGridAt(27,7,32),points=new Float32Array(grid.zs.flatMap(z=>grid.xs.flatMap(x=>[x-6750,grid.refined?grid.heightAt(x,z):heightAt(x,z),z-1750])));
const ground=terrainTriangleSampler(points,grid.xs.length,6750,1750),features=tileAt(27,7).features.filter(f=>['house','workshop','tree','palm','bridge'].includes(f.kind));
const data=groveData(ground,sampleAt,features);
test('rooted canopy, bamboo midstory and understory over actual rendered triangle heights',()=>{
 const counts=Object.create(null);
 for(const q of data.roots){
  counts[q.kind]=(counts[q.kind]??0)+1;
  assert(Number.isFinite(q.y));assert(q.y-q.ground<-.020&&q.y-q.ground>-.056);assert.equal(q.ground,ground(q.x,q.z));
  assert(q.ground>WORLD.waterLevel);assert(approachClearance(q.x,q.z)>1.25);
 }
 for(const name of ['canopy','bamboo','understory'])assert(counts[name]>=5,name);
 assert(data.triangles>=4000&&data.triangles<=48000);assert.equal(data.wood.c.length,data.wood.p.length);assert.equal(data.leaf.c.length,data.leaf.p.length);
 assert([data.wood,data.leaf].every(mesh=>mesh.p.every(Number.isFinite)&&mesh.c.every(Number.isFinite)));
 assert.deepEqual(data,groveData(ground,sampleAt,features));
 console.log('GROVE',JSON.stringify({counts,triangles:data.triangles,colliders:data.colliders.length,minimumRootRoute:Math.min(...data.roots.map(p=>approachClearance(p.x,p.z))),height:data.houseY}));
});
test('stair/work approach keeps an open corridor; every solid stays off the road and out of water',()=>{
 for(const p of data.colliders){
  const radius=Math.hypot(p.w,p.d)/2;
  assert(approachClearance(p.x,p.z)>radius+1.15);
  const q=sampleAt(p.x,p.z);assert(q.roadDistance>radius+.25);assert(q.waterDistance>radius+.25);
 }
 const c=Math.cos(HOMESTEAD.yaw),s=Math.sin(HOMESTEAD.yaw),b=ground.footprintRange(HOMESTEAD.x,HOMESTEAD.z,3.56,2.65,c,s);
 assert(b.max-b.min<.08);
});
test('import is the exact approved Delta release GLB with its embedded palette',()=>{
 const bytes=readFileSync(new URL('../assets/districts/haat-north-grove/delta-do-chala-lod2.glb',import.meta.url));
 assert.equal(createHash('sha256').update(bytes).digest('hex'),'c885e0033dc0f10958358775a6990f5a8ddae618659589ea8a60c617e729f47c');
 const g=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)).toString());
 assert.deepEqual(g.images.map(x=>x.name),['PixPal BaseColor','PixPal Emission','PixPal ORM']);
 assert.equal(g.meshes.length,1);assert.equal(g.meshes[0].primitives.length,1);
});
test('private shell preparation preserves the exact eight skirt triangles without rebuilding or touching original planting',()=>{
 const shell=groveData(ground,sampleAt,features,true);
 assert.equal(shell.triangles,8);
 assert.equal(shell.leaf.p.length,0);assert.equal(shell.roots.length,0);
 assert.deepEqual(shell.wood.p,data.wood.p.slice(-72));assert.deepEqual(shell.wood.c,data.wood.c.slice(-72));
 assert.deepEqual(shell.colliders,data.colliders.slice(-1));assert.equal(shell.houseY,data.houseY);
 assert.equal(data.colliders.length,15);
});
