import test from 'node:test';
import assert from 'node:assert/strict';
import {BACKCOUNTRY_TILES,backcountryData} from '../src/haat-backcountry.mjs';
import {tileAt,terrainGridAt,sampleAt} from '../src/world.mjs';
import {terrainTriangleSampler} from '../src/haat-south-terrain.mjs';
function witness(key){
 const [tx,tz]=key.split(',').map(Number),g=terrainGridAt(tx,tz,32),p=[];
 for(const z of g.zs)for(const x of g.xs)p.push(x-tx*250,g.heightAt(x,z),z-tz*250);
 const ground=terrainTriangleSampler(Float32Array.from(p),g.xs.length,tx*250,tz*250);
 const features=tileAt(tx,tz).features;
 return {data:backcountryData(key,ground,sampleAt,features),ground,features};
}
test('real depth bands on two owned tiles keep roots and every support in actual ground',()=>{
 let roots=0,n=0,triangles=0,works=0,crowns=0;
 for(const key of BACKCOUNTRY_TILES){
  const {data:d,ground,features}=witness(key);triangles+=d.triangles;n+=d.components.length;
  assert.ok(d.components.length>=22);
  assert.deepEqual(d,witness(key).data);
  assert.ok(d.position.every(Number.isFinite)&&d.colors.every(c=>c>=0&&c<=1));
  for(const row of d.roots){
   const s=sampleAt(row.x,row.z);assert.ok(s.roadDistance>5.2&&s.waterDistance>5.2);
   assert.equal(ground(row.x,row.z),row.terrain);
   assert.ok(row.terrain-row.base>.028&&row.terrain-row.base<.05);
   roots++;
  }
  const kinds={};
  for(const a of d.components){
   if(a.type==='shed')works++;
   if(a.type==='j')crowns++;
   kinds[a.type]=(kinds[a.type]??0)+1;
   for(const b of d.components)if(b!==a)assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>=a.space+b.space);
   for(const f of features)if(['house','shop','workshop','tree','palm','dressing','bridge','district'].includes(f.kind))
    assert.ok(Math.hypot(a.x-f.x,a.z-f.z)>=a.space+Math.min(6,(f.width??2)*.45)+.5);
  }
  assert.ok(['j','b','a','p'].every(k=>kinds[k]>=4));
  for(const s of d.solids)assert.ok(Math.hypot(s.x-6888.73,s.z-1979.03)>49); // no new obstacle beside the market/boardwalk
 }
 assert.ok(roots>=130&&triangles<23000&&n>=66&&crowns>=27&&works===2,{roots,triangles,n,crowns,works});
 assert.equal(backcountryData('8,8',()=>0,()=>null,[]),null);
});
test('both painted depth layers still leave a dry avenue for existing roads and a deliberately open canal',()=>{
 for(const key of BACKCOUNTRY_TILES)for(const c of witness(key).data.solids){
  for(const u of [-1,0,1])for(const v of [-1,0,1]){
   const a=Math.cos(c.yaw),b=Math.sin(c.yaw),x=c.x+a*c.w/2*u+b*c.d/2*v,z=c.z-b*c.w/2*u+a*c.d/2*v;
   const s=sampleAt(x,z);assert.ok(s.roadDistance>4.4&&s.waterDistance>5);
  }
 }
});
