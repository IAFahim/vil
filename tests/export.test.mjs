import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { inflateSync } from 'node:zlib';
import { buildTile, exportWorld, selectTiles } from '../tools/export-world.mjs';

const fixture={
 WORLD:{width:14000,depth:10000,tileSize:250,waterLevel:.6,spawn:{x:7000,z:5000}},
 heightAt:(x,z)=>.4+Math.sin(x/120)*.6+.001*z,
 sampleAt:(x,z)=>({kind:Math.abs(x-z)-95<0?'water':x%200<5?'road':'field',waterDistance:Math.abs(x-z)-95}),
 tileAt:(x,z)=>({features:[{id:`h${x}-${z}`,kind:'house',x:x*250+97,y:1,z:z*250+111,rotation:.57,scale:1},{id:'p',kind:'palm',x:x*250+6,y:1.2,z:z*250+114,rotation:0}]})
};
function readGlb(b){assert.equal(b.toString('utf8',0,4),'glTF');assert.equal(b.readUInt32LE(4),2);assert.equal(b.readUInt32LE(8),b.length);const jlen=b.readUInt32LE(12);assert.equal(b.toString('ascii',16,20),'JSON');const g=JSON.parse(b.toString('utf8',20,20+jlen));const start=28+jlen;const bin=b.subarray(start);assert.equal(b.readUInt32LE(20+jlen),bin.length);assert.equal(g.buffers[0].byteLength,bin.length);return {g,bin};}
function acc(o,id){const a=o.g.accessors[id],v=o.g.bufferViews[a.bufferView],n={VEC3:3,VEC4:4,VEC2:2,SCALAR:1}[a.type],arr=[];const iStart=(v.byteOffset??0)+(a.byteOffset??0);for(let i=0;i<a.count*n;i++)arr.push(a.componentType===5126?o.bin.readFloatLE(iStart+4*i):a.componentType===5123?o.bin.readUInt16LE(iStart+2*i):a.componentType===5121?o.bin.readUInt8(iStart+i):o.bin.readUInt32LE(iStart+4*i));return arr;}
test('grid is exactly 140 km², selection is sorted and deduplicated',()=>{
 const g=selectTiles(fixture.WORLD,{all:true});assert.equal(g.length,2240);assert.equal(g.length*250**2,140e6);assert.deepEqual(g.at(-1),[55,39]);assert.deepEqual(selectTiles(fixture.WORLD,{}),[[28,20]]);assert.deepEqual(selectTiles(fixture.WORLD,{tiles:[[2,1],[1,2],[2,1]]}),[[2,1],[1,2]]);assert.throws(()=>selectTiles(fixture.WORLD,{rect:[55,39,2,1]}));});
test('east and south tile borders match height and normal exactly in world coordinates',()=>{
 const n=8,get=(x,z)=>readGlb(buildTile(fixture,x,z,{segments:n,textureSize:16}).bytes);const c=get(1,1),e=get(2,1),s=get(1,2);
 const data=o=>{const p=o.g.meshes.find(x=>x.name==='Terrain').primitives[0];return [acc(o,p.attributes.POSITION),acc(o,p.attributes.NORMAL),o.g.nodes.find(n=>n.name.startsWith('Tile_')).translation];};
 const [C,E,S]=[c,e,s].map(data);const at=(m,i)=>[...m[0].slice(i*3,i*3+3).map((v,j)=>v+m[2][j]),...m[1].slice(i*3,i*3+3)];
 for(let k=0;k<=n;k++){assert.deepEqual(at(C,k*(n+1)+n),at(E,k*(n+1)));assert.deepEqual(at(C,n*(n+1)+k),at(S,k));}});
test('emits portable triangle meshes, embedded PNG, valid feature placement and water clipping',()=>{
 const r=buildTile(fixture,0,0,{segments:8,textureSize:16}),{g,bin}=readGlb(r.bytes);assert.equal(r.tile.groundTriangles,128);assert.ok(r.tile.waterTriangles>0);assert.equal(r.tile.proceduralModelInstances,2);assert.deepEqual(g.scenes[0].nodes,[0]);assert.deepEqual(g.nodes.find(n=>n.name==='h0-0').translation,[97,1,111]);
 for(const v of g.bufferViews){assert.equal(v.byteOffset%4,0);assert.ok(v.byteOffset+v.byteLength<=bin.length);}
 for(const m of g.meshes)for(const p of m.primitives){const pos=g.accessors[p.attributes.POSITION],nor=g.accessors[p.attributes.NORMAL];assert.equal(pos.count,nor.count);assert.ok(pos.min.every(Number.isFinite)&&pos.max.every(Number.isFinite));const inds=acc({g,bin},p.indices);assert.equal(inds.length%3,0);assert.ok(inds.every(i=>i>=0&&i<pos.count));}
 const pi=g.bufferViews[g.images[0].bufferView],b=bin.subarray(pi.byteOffset,pi.byteOffset+pi.byteLength);assert.equal(b.toString('ascii',1,4),'PNG');assert.equal(b.readUInt32BE(16),16);
 let offs=8,idat=[];while(offs<b.length){const n=b.readUInt32BE(offs),name=b.toString('ascii',offs+4,offs+8);if(name==='IDAT')idat.push(b.subarray(offs+8,offs+8+n));offs+=12+n;}assert.equal(inflateSync(Buffer.concat(idat)).length,16*(1+16*3));assert.deepEqual(r.bytes,buildTile(fixture,0,0,{segments:8,textureSize:16}).bytes);
 assert.throws(()=>buildTile(fixture,-1,0));});
test('exports reusable files, area and checksums; refuses unintended overwrite',async()=>{
 const tmp=await mkdtemp(join(tmpdir(),'vil-export-test-'));
 try{const m=await exportWorld(fixture,{out:tmp,rect:[5,7,2,1],segments:8,textureSize:8});assert.equal(m.coveredAreaKm2,.125);assert.equal(m.coverageComplete,false);assert.deepEqual(JSON.parse(await readFile(join(tmp,'world.json'),'utf8')),m);
 for(const t of m.tiles){const blob=await readFile(join(tmp,t.model));assert.equal(createHash('sha256').update(blob).digest('hex'),t.sha256);const p=await readFile(join(tmp,t.placements));assert.equal(createHash('sha256').update(p).digest('hex'),t.placementsSha256);assert.equal(JSON.parse(p).features.length,t.featureCount);}
 await assert.rejects(exportWorld(fixture,{out:tmp}),/already has/);}
 finally{await rm(tmp,{recursive:true,force:true});}});

test('real starting district: authored static kit meshes, correct bank level, shared borders and every placement rendered',async()=>{
 const w=await import('../src/world.mjs'), n=8;
 const cells=[[27,19],[28,19],[27,20],[28,20]], exports=cells.map(([x,z])=>buildTile(w,x,z,{segments:n,textureSize:16}));
 const {checkTerrainSeam}=await import('../tools/verify-world.mjs');
 const [nw,ne,sw,se]=exports.map(r=>terrain(r,n));assert.ok(checkTerrainSeam(nw.edge('east'),ne.edge('west'),2)>0);
 assert.equal(checkTerrainSeam(nw.edge('south'),sw.edge('north'),0),0);assert.equal(checkTerrainSeam(ne.edge('south'),se.edge('north'),0),0);
 assert.ok(checkTerrainSeam(sw.edge('east'),se.edge('west'),2)>0);
 const expected=new Set(['homestead','tea-stall','pond-ghat']),seen=new Set();let water=0;
 for(const r of exports){assert.equal(r.tile.proceduralModelInstances+r.tile.authoredModelInstances,r.tile.featureCount);
  const o=readGlb(r.bytes),g=o.g;for(const node of g.nodes.filter(n=>n.extras?.authoredKit)){seen.add(node.extras.authoredKit);assert.ok(node.children.length>=3);for(const child of node.children)assert.ok(g.meshes[g.nodes[child].mesh].primitives.length);}
  for(const im of g.images){const v=g.bufferViews[im.bufferView];assert.equal(o.bin.toString('ascii',v.byteOffset+1,v.byteOffset+4),'PNG');}
  for(const m of g.materials){for(const t of [m.normalTexture,m.pbrMetallicRoughness?.baseColorTexture,m.pbrMetallicRoughness?.metallicRoughnessTexture])if(t)assert.ok(g.images[g.textures[t.index].source]);}
  const wm=g.meshes.find(m=>m.name==='Water');if(wm){water++;const p=acc(o,wm.primitives[0].attributes.POSITION);for(let i=1;i<p.length;i+=3)assert.ok(Math.abs(p[i]-w.WORLD.waterLevel)<1e-6);}
 }assert.deepEqual(seen,expected);assert.ok(water>0);});

test('cold verification rejects an edited GLB before using its data',async()=>{
 const tmp=await mkdtemp(join(tmpdir(),'vil-cold-test-'));try{
  const {verifyWorld}=await import('../tools/verify-world.mjs');const m=await exportWorld(fixture,{out:tmp,tiles:[[0,0]],segments:4,textureSize:8});
  assert.equal((await verifyWorld(tmp)).uniquePlacements,2);const path=join(tmp,m.tiles[0].model),data=await readFile(path);data[data.length-1]^=1;await writeFile(path,data);await assert.rejects(verifyWorld(tmp),/model hash/);
 }finally{await rm(tmp,{recursive:true,force:true});}});

function terrain(r,n){
 const o=readGlb(r.bytes),p=o.g.meshes.find(m=>m.name==='Terrain').primitives[0],pos=acc(o,p.attributes.POSITION),normal=acc(o,p.attributes.NORMAL),[nx,nz]=r.tile.groundGrid??[n+1,n+1];
 const edge=side=>{const vertical=side==='east'||side==='west',len=vertical?nz:nx,out=Buffer.alloc(len*24);
  for(let k=0;k<len;k++){const i=vertical?k*nx+(side==='east'?nx-1:0):(side==='south'?(nz-1)*nx:0)+k;
   for(let c=0;c<3;c++){out.writeFloatLE(pos[3*i+c]+r.tile.origin[c],k*24+4*c);out.writeFloatLE(normal[3*i+c],k*24+4*(c+3));}}
  return out;};
 const [ox,,oz]=r.tile.origin,ix=Array.from({length:nx},(_,i)=>pos[3*i]+ox),iz=Array.from({length:nz},(_,j)=>pos[3*j*nx+2]+oz);
 const find=(a,p)=>{let i=0;while(i<a.length-2&&p>a[i+1])i++;return i;};
 return {o,pos,nx,nz,edge,heightAt(x,z){const i=find(ix,x),j=find(iz,z),u=(x-ix[i])/(ix[i+1]-ix[i]),v=(z-iz[j])/(iz[j+1]-iz[j]);
  const a=(j*nx+i)*3+1,b=pos[a+3],c=pos[a+3*nx],d=pos[a+3*nx+3];return u+v<=1?(1-u-v)*pos[a]+u*b+v*c:(1-v)*b+(1-u)*c+(u+v-1)*d;}};
}
function meshTrianglesAtSea(r){
 const {g,bin}=readGlb(r.bytes),m=g.meshes.find(a=>a.name==='Water');if(!m)return [];const p=m.primitives[0],v=acc({g,bin},p.attributes.POSITION),idx=acc({g,bin},p.indices),a=[];
 for(let i=0;i<idx.length;i+=3)a.push(idx.slice(i,i+3).map(k=>[v[3*k]+r.tile.origin[0],v[3*k+1],v[3*k+2]+r.tile.origin[2]]));return a;
}
function ghatTriangles(r){
 const o=readGlb(r.bytes),node=o.g.nodes.find(m=>m.name==='hero-water-steps');assert.ok(node);
 const sin=2*node.rotation[1]*node.rotation[3],cos=1-2*node.rotation[1]**2,[dx,dy,dz]=node.translation,[sx,sy,sz]=node.scale,[ox,,oz]=r.tile.origin,t=[];
 for(const child of node.children)for(const prim of o.g.meshes[o.g.nodes[child].mesh].primitives){
  const pts=acc(o,prim.attributes.POSITION),idx=acc(o,prim.indices);
  for(let i=0;i<idx.length;i+=3)t.push(idx.slice(i,i+3).map(k=>{const u=pts[k*3]*sx,v=pts[k*3+2]*sz;return [ox+dx+cos*u+sin*v,dy+pts[k*3+1]*sy,oz+dz-sin*u+cos*v];}));
 }
 return t;
}
function rayY(tris,x,z,underside=false){let best=underside?Infinity:-Infinity;const select=underside?Math.min:Math.max;for(const [a,b,c] of tris){
 const ux=b[0]-a[0],uz=b[2]-a[2],vx=c[0]-a[0],vz=c[2]-a[2],px=x-a[0],pz=z-a[2],D=ux*vz-vx*uz;if(Math.abs(D)<1e-8)continue;
 const u=(px*vz-vx*pz)/D,v=(ux*pz-px*uz)/D;if(u>=-1e-6&&v>=-1e-6&&u+v<=1+1e-6)best=select(best,a[1]+(b[1]-a[1])*u+(c[1]-a[1])*v);
 }return best;}

test('ghat export uses the renderer land samples, dry stairs and bank with unaffected water off-route',async()=>{
 const w=await import('../src/world.mjs'),n=32,options={segments:n,textureSize:16};
 const rN=buildTile(w,28,19,options),rS=buildTile(w,28,20,options),rN2=buildTile(w,28,18,options),rS2=buildTile(w,28,21,options);
 const [north,south,n2,s2]=[rN,rS,rN2,rS2].map(r=>terrain(r,n));const {checkTerrainSeam}=await import('../tools/verify-world.mjs');
 assert.ok(checkTerrainSeam(n2.edge('south'),north.edge('north'),0)>0);assert.ok(checkTerrainSeam(south.edge('south'),s2.edge('north'),0)>0);
 const edgeA=north.edge('south'),edgeB=south.edge('north');assert.equal(checkTerrainSeam(edgeA,edgeB,0),0);assert.ok(edgeA.length>24*(n+1));
 const falseJoin=Buffer.from(edgeB);falseJoin.writeFloatLE(falseJoin.readFloatLE(24+4)+.05,24+4);assert.throws(()=>checkTerrainSeam(edgeA,falseJoin,0),/samples differ/);
 for(const [r,t] of [[rN,north],[rS,south]]){const g=w.terrainGridAt(r.tile.tx,r.tile.tz,n);assert.equal(t.nx,g.xs.length);assert.equal(t.nz,g.zs.length);
  for(let j=0;j<t.nz;j++)for(let i=0;i<t.nx;i++){const X=g.xs[i],Z=g.zs[j],k=3*(j*t.nx+i);assert.deepEqual(t.pos.slice(k,k+3),[Math.fround(X-r.tile.origin[0]),Math.fround(g.heightAt(X,Z)),Math.fround(Z-r.tile.origin[2])]);}}
 const {GHAT:H}=w,tri=ghatTriangles(rS),ground=(x,z)=>(z<H.z?north:south).heightAt(x,z);
 const coarse={...w,terrainGridAt:undefined},[oldN,oldS]=[buildTile(coarse,28,19,options),buildTile(coarse,28,20,options)].map(r=>terrain(r,n));let blockedBefore=0;
 for(let step=0;step<=H.steps;step++)for(const lateral of [-.8,0,.8]){
  const x=H.x+(step?H.stairStart+(step-.5)*H.tread:-1.9),z=H.z+lateral,y=rayY(tri,x,z);
  assert.ok(Math.abs(y-w.ghatFloorAt(x,z))<.012,`step ${step}, ${lateral}m: physical floor ${y}`);
  assert.ok(y>=w.WORLD.waterLevel+.05,`step ${step}: below water`);
  assert.ok(ground(x,z)<=y+.002,`step ${step}, ${lateral}m: blocked by terrain ${ground(x,z)-y}m`);
  if((z<H.z?oldN:oldS).heightAt(x,z)-y>.05)blockedBefore++;
 }
 assert.ok(blockedBefore>=1,'coarse tessellation did not reproduce the buried treads');
 let oldGap=0;
 for(const z of [H.z-.8,H.z,H.z+.8]){const x=H.x+H.rear-.18;oldGap=Math.max(oldGap,Math.abs((z<H.z?oldN:oldS).heightAt(x,z)-H.y));assert.ok(Math.abs(ground(x,z)-H.y)<.065,'bank-to-landing gap');}
 assert.ok(oldGap>.12,'coarse tessellation did not reproduce the bank gap');
 for(const dz of [-1.99,0,1.99])for(const dx of [-1.24,-1.04,-.92,-.88]){const x=H.x+dx,z=H.z+dz,y=ground(x,z);
  const bottom=rayY(tri,x,z,true),top=rayY(tri,x,z);assert.ok(Number.isFinite(bottom)&&Number.isFinite(top));assert.ok(y>=bottom-.02&&y<=top-.04,`exported bank does not support visible slab at ${dx},${dz}`);}
 const waters=[meshTrianglesAtSea(rN),meshTrianglesAtSea(rS)];
 for(const z of [H.z-2.1,H.z,H.z+2.1]){const x=H.x+H.toe+.9;assert.equal(w.ghatFloorAt(x,z),null);assert.ok(w.sampleAt(x,z).waterDistance<0);assert.ok(ground(x,z)<w.WORLD.waterLevel-.05);assert.equal(rayY(tri,x,z),-Infinity);assert.ok(Math.abs(rayY(waters[z<H.z?0:1],x,z)-w.WORLD.waterLevel)<1e-6,'actual exported water missing beyond the stairs');}
 const kiosk=rN.features.find(f=>f.id==='hero-ghat-tea');assert.equal(kiosk.x,7015.5);assert.equal(kiosk.z,4994);assert.equal(north.o.g.nodes.find(f=>f.name===kiosk.id).extras.authoredKit,'tea-stall');
});
