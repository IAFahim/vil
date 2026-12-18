import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { WORLD, LANDMARKS, RIVERS, ROADS, PONDS, BRIDGES, sampleAt, surfaceHeightAt, heightAt, terrainGridAt, tileAt } from '../src/world.mjs';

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

test('landing tea kiosk is independently owned and leaves the ghat path clear',()=>{
  const tx=28,tz=19, p=tileAt(tx,tz).features.find(f=>f.id==='hero-ghat-tea');
  assert(p,'canal path has no landing-side tea kiosk');
  assert.equal(p.kind,'teaStall');assert(p.hero);assert.equal(p.rotation,0);assert.equal(p.scale,.85);
  assert.deepEqual([Math.floor(p.x/WORLD.tileSize),Math.floor(p.z/WORLD.tileSize)],[tx,tz]);
  assert(!tileAt(tx,20).features.some(f=>f.id===p.id),'canal kiosk duplicated across seam');
  const market=LANDMARKS.find(f=>f.id==='hero-tea');assert(market&&Math.hypot(market.x-p.x,market.z-p.z)>25);
  const ghat=LANDMARKS.find(f=>f.kind==='ghat');assert(ghat&&Math.hypot(ghat.x-p.x,ghat.z-p.z)<13);
  const clearance=(z)=>{
    let road=Infinity,water=Infinity;
    for(const i of [-1,0,1])for(const j of [-1,0,1]){
      const s=sampleAt(p.x+i*(p.width*.5+.9),z+j*(p.depth*.5+.9));
      road=Math.min(road,s.roadDistance);water=Math.min(water,s.waterDistance);
    }
    return {road,water};
  };
  const c=clearance(p.z);assert(c.road>=1.25&&c.water>=4.25,'landing frontage insufficient clearance');
  assert(clearance(4995.2).road<.7,'negative control should intrude into the reserved road shoulder');
  for(let x=7009;x<=7024;x+=.5)assert.equal(sampleAt(x,5000).kind,'road');
  assert(5000-p.z-p.depth*.5-1.8>=2.15,'no usable queue depth toward road');
});

function ghatTopFaces() {
  const glb=readFileSync(new URL('../assets/models/pond-ghat.glb',import.meta.url));
  const end=20+glb.readUInt32LE(12),g=JSON.parse(glb.toString('utf8',20,end)),bin=glb.subarray(end+8);
  const data=(id)=>{const a=g.accessors[id],v=g.bufferViews[a.bufferView];return {a,v,offset:(v.byteOffset??0)+(a.byteOffset??0)};};
  const mesh=g.meshes.find(m=>m.name.includes('upper landing'));
  return mesh.primitives.flatMap(p=>{
    const pos=data(p.attributes.POSITION),ix=data(p.indices),stride=ix.a.componentType===5123?2:4;
    const xyz=id=>[0,1,2].map(i=>bin.readFloatLE(pos.offset+(pos.v.byteStride??12)*id+4*i));
    const index=i=>stride===2?bin.readUInt16LE(ix.offset+2*i):bin.readUInt32LE(ix.offset+4*i);
    return Array.from({length:ix.a.count/3},(_,i)=>[xyz(index(3*i)),xyz(index(3*i+1)),xyz(index(3*i+2))]);
  });
}
function meshTop(faces,x,z,bottom=false) {
  const extreme=bottom?Math.min:Math.max;
  let top=bottom?Infinity:-Infinity;
  for(const [a,b,c] of faces){
    const det=(b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]);if(Math.abs(det)<1e-9)continue;
    const r=((x-a[0])*(c[2]-a[2])-(z-a[2])*(c[0]-a[0]))/det,s=((b[0]-a[0])*(z-a[2])-(b[2]-a[2])*(x-a[0]))/det;
    if(r>=-1e-6&&s>=-1e-6&&r+s<=1.000001)top=extreme(top,(1-r-s)*a[1]+r*b[1]+s*c[1]);
  }
  return top;
}
test('assembled landing exposes the actual stone treads and meets the approach and water',()=>{
  const g=tileAt(28,20).features.find(f=>f.id==='hero-water-steps'), faces=ghatTopFaces();
  assert.equal(g.rotation,Math.PI*.5);assert.equal(g.scale,1);
  let visible=0;
  for(const side of [-1.18,0,1.18])for(let i=0;i<9;i++){
    const forward=-.868+.405*(i+.5),x=g.x+forward,z=g.z-side,top=meshTop(faces,side,forward)+g.y;
    assert(Number.isFinite(top),'missing real GLB tread');
    assert(top-heightAt(x,z)>.025,'buried real GLB tread '+(i+1)+' at '+side);
    assert(Math.abs(top-surfaceHeightAt(x,z))<.004,'walking contact does not follow real tread');
    assert(sampleAt(x,z).ghat,'valid stair corridor not exposed');
    assert(top>WORLD.waterLevel,'standable stair submerged');visible++;
  }
  assert.equal(visible,27);
  const rear=g.x-2.96,toe=g.x-.868+9*.405;
  for(const side of [-1.18,0,1.18]){
    assert(Math.abs(surfaceHeightAt(rear-.005,g.z-side)-surfaceHeightAt(rear+.005,g.z-side))<.03,'unjoined stair threshold');
    assert(sampleAt(toe-.015,g.z-side).ghat,'last tread inaccessible');
    const beyond=sampleAt(toe+.09,g.z-side);assert(!beyond.ghat&&beyond.kind==='water','walking continues beyond stone toe');
    const lateral=sampleAt(g.x+2.50,g.z-Math.sign(side||1)*2.05);
    assert(!lateral.ghat,'walkable area incorrectly extends outside the steps');
  }
  assert(Math.abs(surfaceHeightAt(toe-.015,g.z)-(WORLD.waterLevel+.055))<.004);
});

function triangleSample(grid,x,z){
  const cell=(axis,p)=>{
    let lo=0,hi=axis.length-1;
    while(hi-lo>1){const mid=(lo+hi)>>1;if(axis[mid]<=p)lo=mid;else hi=mid;}
    return [axis[lo],axis[hi],(p-axis[lo])/(axis[hi]-axis[lo])];
  };
  const [x0,x1,a]=cell(grid.xs,x),[z0,z1,b]=cell(grid.zs,z),h=grid.heightAt;
  return a+b<=1?h(x0,z0)*(1-a-b)+h(x1,z0)*a+h(x0,z1)*b:h(x1,z1)*(a+b-1)+h(x1,z0)*(1-b)+h(x0,z1)*(1-a);
}
test('the 30- and 32-segment landing meshes meet the thresholds and their base neighbors',()=>{
  const g=tileAt(28,20).features.find(f=>f.id==='hero-water-steps'),faces=ghatTopFaces();
  for(const n of [30,32]){
    const north=terrainGridAt(28,19,n),south=terrainGridAt(28,20,n);
    assert(north.refined&&south.refined);assert.deepEqual(north.xs,south.xs);
    assert(north.xs.length>n+1&&north.zs.length>n+1&&south.zs.length>n+1);
    const bridges=[
      [north,south,'z',5000,7000],
      [north,terrainGridAt(28,18,n),'z',4750,7000],
      [south,terrainGridAt(28,21,n),'z',5250,7000],
      [north,terrainGridAt(27,19,n),'x',7000,4750],
      [south,terrainGridAt(27,20,n),'x',7000,5000],
      [north,terrainGridAt(29,19,n),'x',7250,4750],
      [south,terrainGridAt(29,20,n),'x',7250,5000],
    ];
    for(const [a,b,axis,at,start] of bridges)for(let t=0;t<=250;t+=.25){
      const [xx,zz]=axis==='x'?[at,start+t]:[start+t,at];
      assert(Math.abs(triangleSample(a,xx,zz)-triangleSample(b,xx,zz))<.0002,'refinement cracked '+axis+'='+at);
    }
    let coarseFailures=0;
    for(const side of [-1.18,0,1.18]){
      const z=g.z-side,grid=z<g.z?north:south;
      const rear=g.x-2.96,lip=g.y-triangleSample(grid,rear-.008,z);
      assert(lip>=0&&lip<.03,'rendered bank does not meet landing at side '+side);
      const oldAxis=(offset)=>Array.from({length:n+1},(_,i)=>offset+i*250/n);
      const coarse={xs:oldAxis(7000),zs:oldAxis(z<g.z?4750:5000),heightAt};
      if(Math.abs(g.y-triangleSample(coarse,rear-.008,z))>.08)coarseFailures++;
      for(let i=0;i<9;i++){
        const forward=-.868+.405*(i+.5),x=g.x+forward,top=meshTop(faces,side,forward)+g.y;
        assert(top-triangleSample(grid,x,z)>.025,'tread buried by triangulation at '+[n,i,side]);
        if(top-triangleSample(coarse,x,z)<0)coarseFailures++;
      }
    }
    assert(coarseFailures>0,'uniform-grid negative control should fail at threshold or tread');
  }
});

test('dry lateral movement stays on real step or is blocked by a cheek instead of dropping through',()=>{
  const g=tileAt(28,20).features.find(f=>f.id==='hero-water-steps'),faces=ghatTopFaces();
  const first=-.868+.405*.5,x=g.x+first,centre=sampleAt(x,g.z-1.20),strafe=sampleAt(x,g.z-1.25);
  assert(centre.ghat&&strafe.ghat&&!strafe.ghatBlocked,'dry 5 cm strafe off the old corridor should still be on stone');
  assert(Math.abs(centre.surfaceHeight-strafe.surfaceHeight)<.003,'5 cm sideways drop through solid tread');
  assert(Math.abs(strafe.surfaceHeight-g.y-meshTop(faces,1.25,first))<.003,'side support not on the signed GLB tread');
  assert(strafe.waterDistance>.1,'negative control should not be prevented by the water guard');
  for(const side of [-1,1]) {
    const rail=sampleAt(x,g.z+1.53*side);
    assert(rail.ghatBlocked&&!rail.ghat,'passes through the first tread cheek/rail');
    const low=sampleAt(g.x-.868+.405*8.5,g.z+1.28*side);
    assert(low.ghatBlocked&&!low.ghat,'lower narrowing not blocked');
    const rear=sampleAt(g.x-2.40,g.z+1.50*side);
    assert(rear.ghat&&!rear.ghatBlocked,'early landing should allow lateral motion before the rails');
    assert(!sampleAt(g.x-3.2,g.z+1.55*side).ghatBlocked,'no invisible rail on the bank');
  }
});

test('stone platform corners meet the earth from beneath, without covering the walking slab',()=>{
  const g=tileAt(28,20).features.find(f=>f.id==='hero-water-steps'),faces=ghatTopFaces();
  for(const n of [30,32]){
    const grids=[terrainGridAt(28,19,n),terrainGridAt(28,20,n)];
    for(const lateral of [-1.99,0,1.99])for(const forward of [-1.24,-1.04,-.92,-.88]){
      const z=g.z-lateral,x=g.x+forward,ground=triangleSample(grids[+(z>=g.z)],x,z);
      const underside=g.y+meshTop(faces,lateral,forward,true),top=g.y+meshTop(faces,lateral,forward);
      assert(Number.isFinite(underside)&&Number.isFinite(top),'missing sampled slab');
      assert(ground>=underside-.02,'upper slab floats above the bank at '+[n,lateral,forward]+': '+(underside-ground));
      assert(ground<=top-.04,'filled bank buries upper slab at '+[n,lateral,forward]);
    }
  }
});
