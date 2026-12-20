import assert from 'node:assert/strict';
import test from 'node:test';
import {terrainGridAt,heightAt,tileAt,sampleAt} from '../src/world.mjs';
import {terrainTriangleSampler} from '../src/haat-south-terrain.mjs';
import {paddyData,paddyMesh,PADDY_TILE} from '../src/kashbank-paddy.mjs';
import * as T from '../vendor/three-0.180.0/build/three.module.min.js';
const ox=1750,oz=6250,g=terrainGridAt(7,25,32);
const surface=terrainTriangleSampler(new Float32Array(g.zs.flatMap(z=>g.xs.flatMap(x=>[x-ox,heightAt(x,z),z-oz]))),33,ox,oz);
const d=paddyData(surface), close=(a,b)=>Math.abs(a-b)<1e-6;
test('one tile owns the connected harvest stages; all rice roots intersect real dry terrain',()=>{
 assert.equal(PADDY_TILE,'7,25');const rs=d.ranges;assert(d.roots.length>650);assert(rs.ripe[1]>9000&&rs.cut[1]>380&&rs.sheaves[1]>500);assert(d.positions.length/9<20000);
 assert.equal(d.colors.length,d.positions.length);assert(d.positions.every(Number.isFinite));assert(d.colors.every(c=>c>=0&&c<=1));
 for(const [x,z,y] of d.roots){const q=sampleAt(x,z);assert(close(surface(x,z)-y,.008));assert(q.kind==='field'&&q.fieldSeason==='ripe rice');assert(q.waterDistance>8&&q.roadDistance>5);}
 assert.deepEqual(d,paddyData(surface));
});
test('farm path reaches planted headland from the levee, with no post, sheaf, roof or road obstruction',()=>{
 const f=tileAt(7,25).features.filter(q=>['house','tree','palm'].includes(q.kind));
 assert(d.way.length>45);assert(Math.abs(sampleAt(...d.way[0]).roadDistance)<.01);
 for(const [x,z] of d.way){let s=sampleAt(x,z);assert(s.waterDistance>8&&s.roadDistance>-.01);for(const t of d.stacks)assert(Math.hypot(t[0]-x,t[1]-z)>1.6);
  for(const q of f)assert(Math.hypot(q.x-x,q.z-z)>1.1+(['tree','palm'].includes(q.kind)?1:Math.hypot(q.width,q.depth)/2));}
 for(const q of d.solids){assert.equal(q.w,1.34);assert(sampleAt(q.x,q.z).roadDistance>15);}
 const a=paddyMesh(T,surface);assert.equal(a.mesh.geometry.attributes.position.count,d.positions.length/3);assert(a.mesh.isMesh&&!Array.isArray(a.mesh.material));a.refresh(0,false);a.dispose();
});
