import test from 'node:test';
import assert from 'node:assert/strict';
import { WORLD, LANDMARKS, RIVERS, ROADS, PONDS, BRIDGES, sampleAt, surfaceHeightAt, heightAt, tileAt } from '../src/world.mjs';

test('extent is 140 km² in metric coordinates, not a scaled pocket scene',()=>{
  assert.equal(WORLD.width*WORLD.depth,140_000_000);
  assert.equal(WORLD.tilesX*WORLD.tilesZ,2240);
  assert.equal(WORLD.tilesX*WORLD.tileSize,WORLD.width);
  assert.equal(WORLD.tilesZ*WORLD.tileSize,WORLD.depth);
  assert.throws(()=>tileAt(-1,0),RangeError); assert.throws(()=>tileAt(0,40),RangeError);
  assert.throws(()=>tileAt(1.5,0),RangeError);
  for (const [x,z] of [[0,0],[13999.99,0],[0,9999.99],[13999.99,9999.99]]) {
    assert(Number.isFinite(heightAt(x,z))); const t=tileAt(Math.floor(x/WORLD.tileSize),Math.floor(z/WORLD.tileSize));
    assert(t.features.length>0);
  }
});
test('terrain and signed hydrology line up on opposite sides of tile borders',()=>{
  for (let i=1;i<40;i++){
    const x=i*250,z=(i*997)%10000,e=0.0001;
    assert(Math.abs(heightAt(x-e,z)-heightAt(x+e,z))<.002);
    assert(Math.abs(heightAt(z,x-e)-heightAt(z,x+e))<.002);
  }
  let checked=0;
  for(const r of RIVERS)for(let i=4;i<r.points.length-4;i+=13){
    const p=r.points[i],s=sampleAt(p.x,p.z);
    assert.equal(s.kind,'water'); assert(s.waterDepth>0.6);assert(s.waterDistance<0);
    assert.equal(s.waterLevel,WORLD.waterLevel);checked++;
  }
  assert(checked>70);assert(ROADS.length>=20);assert(PONDS.length>100);
  for(const p of PONDS){const s=sampleAt(p.x,p.z);assert.equal(s.kind,'water');assert.equal(s.waterType,'pond');}
});
test('every road–water crossing has dry, near-continuous deck approaches and deep midspan water',()=>{
  assert(BRIDGES.length>30);
  for(const b of BRIDGES) {
    assert.equal(sampleAt(b.x,b.z).kind,'water');assert.equal(surfaceHeightAt(b.x,b.z),b.deckHeight);
    assert(heightAt(b.x,b.z)<b.deckHeight-.8);
    for(const k of [-1,1]){
      const endpoint=b.length*.5;
      const near=[-.001,.001,.03,.25].map(offset=>{
        const d=k*(endpoint+offset);return surfaceHeightAt(b.x+d*b.ux,b.z+d*b.uz);
      });
      assert(Math.max(...near)-Math.min(...near)<.06,b.id+' has a deck lip '+near.join(','));
      const d=k*(endpoint+.001);assert(sampleAt(b.x+d*b.ux,b.z+d*b.uz).waterDistance>0);
    }
  }
});
test('market walk reaches the landing; moored boats float; shops and houses are dry',()=>{
  for(const p of WORLD.heroRoute.slice(0,-1))assert.notEqual(sampleAt(p.x,p.z).kind,'water');
  for(const f of LANDMARKS){
    const s=sampleAt(f.x,f.z);
    if(f.kind==='boat'){assert.equal(s.kind,'water');assert.equal(s.waterLevel,WORLD.waterLevel);}
    else if(f.kind==='ghat'){assert(s.waterDistance>=0&&s.waterDistance<6);}
    else {assert(s.waterDistance>3);assert(s.roadDistance>3);}
  }
  assert(LANDMARKS.some(f=>f.kind==='workshop'));assert(LANDMARKS.some(f=>f.kind==='ghat'));
});
test('all tiles, not just spawn, stream unique owned objects in repeatable order',()=>{
  const ids=new Set(),count={},quart=[0,0,0,0],w=WORLD.width/2,d=WORLD.depth/2;
  const a=JSON.stringify(tileAt(28,20));
  for(let tz=0;tz<WORLD.tilesZ;tz++) for(let tx=0;tx<WORLD.tilesX;tx++) {
    const t=tileAt(tx,tz);let previous='';
    for (const f of t.features) {
      assert.equal(Math.floor(f.x/250),tx); assert.equal(Math.floor(f.z/250),tz);
      assert(Number.isFinite(f.x+f.y+f.z+f.rotation+f.scale),f.id);
      assert(!ids.has(f.id),f.id+' duplicate');assert(f.id>previous);ids.add(f.id);previous=f.id;
      count[f.kind]=(count[f.kind]||0)+1;
      if(['house','shop','workshop','teaStall'].includes(f.kind)){
        const v=sampleAt(f.x,f.z); assert(v.waterDistance>2.2&&v.roadDistance>.7,f.id);
        quart[(f.x>=w?1:0)+(f.z>=d?2:0)]++;
      }
    }
  }
  assert.deepEqual(JSON.parse(a),JSON.parse(JSON.stringify(tileAt(28,20))));
  assert(count.house>4500); assert(count.shop>100);assert(count.tree>20000);assert(count.palm>5000);
  assert.equal(count.bridge,BRIDGES.length);assert(count.boat>15);
  assert(Math.min(...quart)>750,'no quadrant is a prop-free area');
});

test('all wet sections along every authored road centreline have a deck',()=>{
  let samples=0,crossings=0;
  for(const road of ROADS)for(const s of road.segs) {
    const n=Math.ceil(s.len/2);
    for(let i=0;i<n;i++){
      const t=(i+.5)/n,x=s.x+t*s.dx,z=s.z+t*s.dz;
      if(x<0||z<0||x>WORLD.width||z>WORLD.depth)continue;
      const p=sampleAt(x,z);samples++;
      if(p.waterDistance<-.1){assert(p.bridge,road.id+' leads into open water');crossings++;}
    }
  }
  assert(samples>100000);assert(crossings>300);
});
test('every building footprint, including parcel boundaries, avoids water, roads and other roofs',()=>{
  const bins=new Map(),building=new Set(['house','shop','workshop','teaStall']);let count=0;
  for(let tz=0;tz<WORLD.tilesZ;tz++)for(let tx=0;tx<WORLD.tilesX;tx++)for(const f of tileAt(tx,tz).features){
    if(!building.has(f.kind))continue;
    const hw=f.width/2,hd=f.depth/2,co=Math.cos(f.rotation),si=Math.sin(f.rotation);
    const ax=Math.abs(co)*hw+Math.abs(si)*hd,az=Math.abs(si)*hw+Math.abs(co)*hd;
    for(const i of [-1,0,1])for(const j of [-1,0,1]){
      const x=f.x+hw*i*co+hd*j*si,z=f.z-hw*i*si+hd*j*co,q=sampleAt(x,z);
      assert(q.waterDistance>=0&&q.roadDistance>=0,f.id+' touches a public way or water');
    }
    const ix=Math.floor(f.x/24),iz=Math.floor(f.z/24),key=ix+','+iz;
    for(let x=ix-1;x<=ix+1;x++)for(let z=iz-1;z<=iz+1;z++)for(const b of bins.get(x+','+z)??[]){
      assert(Math.abs(f.x-b.x)>=ax+b.ax||Math.abs(f.z-b.z)>=az+b.az,f.id+'/'+b.id+' overlap');
    }
    const entry={id:f.id,x:f.x,z:f.z,ax,az};let a=bins.get(key);if(!a)bins.set(key,a=[]);a.push(entry);count++;
  }
  assert(count>6000);
});
