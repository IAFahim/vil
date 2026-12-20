import test from 'node:test';
import assert from 'node:assert/strict';
import {haatMud,MUD_REACH_TILE} from '../src/haat-mud-reach.mjs';
import {terrainGridAt,sampleAt,WORLD} from '../src/world.mjs';
import {terrainTriangleSampler} from '../src/haat-south-terrain.mjs';
const [tx,tz]=MUD_REACH_TILE.split(',').map(Number),ox=tx*250,oz=tz*250,p=[],g=terrainGridAt(tx,tz,32);
for(const z of g.zs)for(const x of g.xs)p.push(x-ox,g.heightAt(x,z),z-oz);
const ground=terrainTriangleSampler(Float32Array.from(p),g.xs.length,ox,oz),water=WORLD.waterLevel;
test('drowned shelf physically departs from the old straight Float32 waterline but leaves irregular notches',()=>{
 const a=haatMud(ground,sampleAt,water);
 assert.ok(a);assert.deepEqual(a,haatMud(ground,sampleAt,water));
 assert.equal(a.indices.length/3,3000);
 assert.ok(a.positions.every(Number.isFinite)&&a.colors.every(c=>c>0&&c<1));
 const shoreline=a.profiles.map(q=>q.remodeled-q.old),interior=shoreline.slice(5,-5);
 assert.ok(Math.max(...interior)>1.92&&Math.max(...interior)<2.25);
 assert.ok(interior.filter(x=>x>1.20).length>=27&&interior.filter(x=>x<.35).length>25);
 assert.equal(shoreline[0],0);assert.equal(shoreline.at(-1),0);
 for(const q of a.profiles){
  for(const j of [0,q.z.length-1])assert.ok(Math.abs(ground(q.x,q.z[j])-q.levels[j]-.021)<1e-10);
  assert.ok(q.x<6882.5&&q.z.at(-1)<1971.5);
  assert.ok(sampleAt(q.x,q.z.at(-1)+3.5).waterDistance<-2.0); // a continuous wet strip remains beyond the farthest apron
 }
 assert.equal(haatMud(()=>NaN,sampleAt,water),null);
 assert.equal(haatMud(ground,()=>({waterDistance:2}),water),null);
});
test('dense interpolated triangle samples do not lift dry foot routes',()=>{
 const a=haatMud(ground,sampleAt,water);let maxDry=-Infinity,wet=0,dry=0;
 for(let i=0;i<a.indices.length;i+=3){
  const f=[...a.indices.slice(i,i+3)].map(n=>[a.positions[n*3]+ox,a.positions[n*3+1],a.positions[n*3+2]+oz]);
  for(let j=0;j<=8;j++)for(let k=0;k<=8-j;k++){
   const [x,y,z]=f[0].map((x0,l)=>x0+(f[1][l]-x0)*j/8+(f[2][l]-x0)*k/8),h=ground(x,z);
   if(sampleAt(x,z).waterDistance>=.1){maxDry=Math.max(maxDry,y-h);dry++;}
   else if(y>water+.04&&y-h>.12)wet++;
  }
 }
 assert.ok(maxDry<.020,{maxDry,dry,wet});
 assert.ok(wet>21000&&dry>29000,{maxDry,dry,wet});
});
