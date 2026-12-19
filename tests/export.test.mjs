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
 const expected=new Set(['homestead','tea-stall','pond-ghat','jute-workshop','district-shapla-clinic']),seen=new Set();let water=0;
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
function placedModelTriangles(r,id){
 const o=readGlb(r.bytes),root=o.g.nodes.find(m=>m.name===id);assert.ok(root);
 const [ox,,oz]=r.tile.origin,out=[];
 function traverse(node,parent){
  const at=(x,y,z)=>{
   const m=node.matrix;
   if(m)return parent(m[0]*x+m[4]*y+m[8]*z+m[12],m[1]*x+m[5]*y+m[9]*z+m[13],m[2]*x+m[6]*y+m[10]*z+m[14]);
   const [sx,sy,sz]=node.scale??[1,1,1],[dx,dy,dz]=node.translation??[0,0,0],[qx,qy,qz,qw]=node.rotation??[0,0,0,1];
   x*=sx;y*=sy;z*=sz;const u=2*(qy*z-qz*y),v=2*(qz*x-qx*z),w=2*(qx*y-qy*x);
   return parent(x+qw*u+qy*w-qz*v+dx,y+qw*v+qz*u-qx*w+dy,z+qw*w+qx*v-qy*u+dz);
  };
  if(node.mesh!==undefined)for(const prim of o.g.meshes[node.mesh].primitives){
   const pts=acc(o,prim.attributes.POSITION),idx=acc(o,prim.indices);
   for(let i=0;i<idx.length;i+=3)out.push(idx.slice(i,i+3).map(k=>at(pts[3*k],pts[3*k+1],pts[3*k+2])));
  }
  for(const child of node.children??[])traverse(o.g.nodes[child],at);
 }
 traverse(root,(x,y,z)=>[x+ox,y,z+oz]);return out;
}

function rayY(tris,x,z,underside=false,ceiling=Infinity){let best=underside?Infinity:-Infinity;const select=underside?Math.min:Math.max;for(const [a,b,c] of tris){
 const ux=b[0]-a[0],uz=b[2]-a[2],vx=c[0]-a[0],vz=c[2]-a[2],px=x-a[0],pz=z-a[2],D=ux*vz-vx*uz;if(Math.abs(D)<1e-8)continue;
 const u=(px*vz-vx*pz)/D,v=(ux*pz-px*uz)/D;if(u>=-1e-6&&v>=-1e-6&&u+v<=1+1e-6){const y=a[1]+(b[1]-a[1])*u+(c[1]-a[1])*v;if(y<=ceiling)best=select(best,y);}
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
 const {GHAT:H}=w,tri=placedModelTriangles(rS,'hero-water-steps'),ground=(x,z)=>(z<H.z?north:south).heightAt(x,z);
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

test('placed school and haat are packed only in their world owner, with native scene transforms and finite access meshes',async()=>{
 const w=await import('../src/world.mjs'),{DISTRICTS,districtPlacement,districtPathMesh,districtFloorAt,districtToWorld}=await import('../src/districts.mjs'),options={segments:32,textureSize:8};
 const {contextPathDef}=await import('../src/district-context.mjs');
 for(const d of DISTRICTS.filter(d=>d.paths.length)){
  const f=districtPlacement(d,w.heightAt),tx=Math.floor(f.x/250),tz=Math.floor(f.z/250),r=buildTile(w,tx,tz,options),packed=readGlb(r.bytes);
  assert.deepEqual(r.features.filter(a=>a.id===f.id),[f]);
  const model=packed.g.nodes.find(a=>a.name===d.id&&a.extras?.kind==='district');assert.ok(model,'the district tile must contain its original native scene, not just a sidecar record');
  assert.deepEqual(model.translation,[f.x-r.tile.origin[0],f.y,f.z-r.tile.origin[2]]);assert.deepEqual(model.rotation,[0,Math.sin(f.rotation/2),0,Math.cos(f.rotation/2)]);assert.deepEqual(model.scale,[1,1,1]);
  const bytes=await readFile(new URL('../'+d.asset,import.meta.url)),source=readGlb(bytes),sha=createHash('sha256').update(bytes).digest('hex');assert.equal(model.extras.sourceSha256,sha);
  assert.equal(r.tile.authoredModelSources[d.id],sha);
  const imageBytes=(file,id)=>{const v=file.g.bufferViews[file.g.images[id].bufferView];return file.bin.subarray(v.byteOffset??0,(v.byteOffset??0)+v.byteLength);};
  function materialImages(file,i){const m=file.g.materials[i],p=m.pbrMetallicRoughness;return [p.baseColorTexture,p.metallicRoughnessTexture,m.normalTexture,m.occlusionTexture,m.emissiveTexture].map(e=>e?imageBytes(file,file.g.textures[e.index].source):null);}
  const native=source.g.scenes[source.g.scene].nodes,compare=(i,j)=>{const orig=source.g.nodes[i],copy=packed.g.nodes[j];
   for(const a of ['name','rotation','translation','matrix','scale','extras'])assert.deepEqual(copy[a],orig[a]);
   if(orig.mesh!==undefined){const pp=packed.g.meshes[copy.mesh].primitives,sp=source.g.meshes[orig.mesh].primitives;assert.equal(pp.length,sp.length);
    for(let k=0;k<pp.length;k++){for(const a of Object.keys(sp[k].attributes))assert.deepEqual(acc(packed,pp[k].attributes[a]),acc(source,sp[k].attributes[a]));
     assert.deepEqual(acc(packed,pp[k].indices),acc(source,sp[k].indices));assert.deepEqual(materialImages(packed,pp[k].material),materialImages(source,sp[k].material));}}
   const children=orig.children??[];assert.equal((copy.children??[]).length,children.length);for(let q=0;q<children.length;q++)compare(children[q],copy.children[q]);};
  assert.equal(model.children.length,native.length);for(let i=0;i<native.length;i++)compare(native[i],model.children[i]);
  const tris=placedModelTriangles(r,d.id),probes=d.id.endsWith('clinic')?[[0,9.96],[-10.18,16.80],[0,5.4],[-9.3,4.5],[0,-6.5],[-8.5,-6.5],[8.3,-6.5]]:d.id.endsWith('guava')?[[-3,0],[0,0],...Array.from({length:11},(_,i)=>[4.2+i*.42,0]),[10.3,.12],[13.21,.51]]:d.id.endsWith('school')?[[0,9.95],[0,2.62],[11.7,9.52],[11.7,5.5],[.2,.7],[0,-3.7],[7.1,-3.7]]:[[0,4.82],[0,1],[1.4,-5.4],[4.5,-5.4],[8.75,-5.4],[12.55,0],[-12.55,0]];
  for(const [u,v] of probes){const [x,z]=districtToWorld(f,u,v),want=districtFloorAt(d,f,x,z,-Infinity),found=rayY(tris,x,z,false,want+.025);
   assert.ok(Number.isFinite(want)&&Math.abs(found-want)<.025,`packed support at ${d.id} local ${u},${v}: ${found} versus ${want}`);}
  const [outsideX,outsideZ]=districtToWorld(f,20,20);assert.equal(rayY(tris,outsideX,outsideZ),-Infinity);
  const trail=packed.g.nodes.find(a=>a.name===d.id+'-path');assert.ok(trail);assert.deepEqual(trail.translation,[f.x-r.tile.origin[0],0,f.z-r.tile.origin[2]]);assert.equal(trail.rotation,undefined);
  const geom=districtPathMesh(contextPathDef(d),f,w.heightAt,{tileSize:w.WORLD.tileSize,segments:options.segments}),p=packed.g.meshes[trail.mesh].primitives[0];
  assert.deepEqual(acc(packed,p.attributes.POSITION),geom.positions.map(Math.fround));assert.deepEqual(acc(packed,p.indices),geom.indices);
  for(let i=0;i<geom.indices.length;i+=3){const [a,b,c]=geom.indices.slice(i,i+3).map(k=>geom.positions.slice(3*k,3*k+3));assert.ok((b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2])>0,'approach winding must face up');}
  const size=w.WORLD.tileSize,owner=tx+','+tz,neighbors=new Map([[owner,terrain(r,options.segments)]]);
  for(const [dx,dz] of [[-1,0],[1,0],[0,-1],[0,1]]){
   const ao=tx+dx,bo=tz+dz,neighbor=buildTile(w,ao,bo,options);assert.ok(!neighbor.features.some(a=>a.id===f.id));assert.ok(!readGlb(neighbor.bytes).g.nodes.some(a=>a.name===d.id||a.name===d.id+'-path'));
   neighbors.set(ao+','+bo,terrain(neighbor,options.segments));}
  const actual=acc(packed,p.attributes.POSITION),touched=new Set();
  for(let i=0;i<actual.length;i+=3){const x=actual[i]+f.x,y=actual[i+1],z=actual[i+2]+f.z,key=Math.floor(x/size)+','+Math.floor(z/size),land=neighbors.get(key);
   assert.ok(land,`missing terrain tile at ${key}`);touched.add(key);assert.ok(Math.abs(y-land.heightAt(x,z)-.012)<.00002,`ribbon not clipped to actual packed terrain in ${key}`);}
  if(d.id.endsWith('haat'))assert.deepEqual(touched,new Set([owner,'27,7']));else assert.deepEqual(touched,new Set([owner]));
  function portGround(x,z){return neighbors.get(Math.floor(x/size)+','+Math.floor(z/size)).heightAt(x,z);}
  for(const route of d.paths){const end=route.points.at(-1),from=route.points.at(-2),[x,z]=districtToWorld(f,...end),ground=portGround(x,z),tread=rayY(tris,x,z,false,ground+.22);
   assert.ok(Number.isFinite(tread)&&tread-ground>=-.025,`access path does not physically meet packed ${d.id} at its level port`);
   const len=Math.hypot(end[0]-from[0],end[1]-from[1]),du=(end[0]-from[0])/len,dv=(end[1]-from[1])/len;let previous=null,emerged=false;
   if(d.id.endsWith('haat')||Math.abs(end[0])>10)for(const side of [-.3,0,.3]){
    const [px,pz]=districtToWorld(f,end[0]-dv*side,end[1]+du*side),land=portGround(px,pz),stone=rayY(tris,px,pz,false,land+.22);
    assert.ok(stone-land>=.012,`packed dock/ramp at ${d.id} does not overlap the dirt approach across its width`);
   }
   for(let i=-7;i<=36;i++){
    const t=i*.04,[wx,wz]=districtToWorld(f,end[0]+t*du,end[1]+t*dv),g=portGround(wx,wz),modelFloor=rayY(tris,wx,wz,false,g+.69);
    const surface=Math.max(g+(t<=0?.012:0),modelFloor);if(previous!==null)assert.ok(Math.abs(surface-previous)<=.18,`walkable approach jumps at ${d.id}, ${t}m from port`);
    if(t>=0&&modelFloor>=g-.01)emerged=true;previous=surface;
   }
   assert.ok(emerged,`${d.id} port remains buried past the approach`);
  }

 }
});

test('district ownership, pinned model paths and duplicate records fail closed',async()=>{
 const w=await import('../src/world.mjs'),{DISTRICTS,districtPlacement}=await import('../src/districts.mjs'),f=districtPlacement(DISTRICTS[0],w.heightAt),tx=Math.floor(f.x/250),tz=Math.floor(f.z/250);
 const override=features=>({...w,tileAt:()=>({features})}),options={segments:4,textureSize:8};
 assert.throws(()=>buildTile(override([f]),tx+1,tz,options),/district.*owner/i);
 assert.throws(()=>buildTile(override([f,f]),tx,tz,options),/duplicate district/i);
 assert.throws(()=>buildTile(override([{...f,asset:'../outside.glb'}]),tx,tz,options),/district.*asset/i);
});

test('only the existing starting lane workshop adopts the original authored model at unchanged metric placement',async()=>{
 const w=await import('../src/world.mjs'), owner=buildTile(w,27,19), clear=buildTile(w,28,19);
 const id='hero-jute-workshop', f=owner.features.find(o=>o.id===id), glb=readGlb(owner.bytes), g=glb.g;
 assert.deepEqual(owner.features,buildTile(w,27,19,{includeHero:false}).features);
 assert.equal(clear.features.some(o=>o.id===id),false);
 const n=g.nodes.find(o=>o.name===id);
 assert.deepEqual(n.translation,[f.x-6750,f.y,f.z-4750]);
 assert.deepEqual(n.rotation,[0,Math.sin(f.rotation/2),0,Math.cos(f.rotation/2)]);
 assert.deepEqual(n.scale,[1,1,1]);
 assert.equal(n.extras.authoredKit,'jute-workshop');
 assert.equal(n.children.length,6);
 assert.equal(n.extras.sourceSha256,owner.tile.authoredModelSources['jute-workshop']);
 for(const node of g.nodes.filter(o=>o.name!==id))assert.notEqual(node.extras?.authoredKit,'jute-workshop');
 for(const j of n.children)for(const p of g.meshes[g.nodes[j].mesh].primitives){
  const a=g.accessors[p.attributes.POSITION];
  assert.ok(Math.max(Math.abs(a.min[0]),a.max[0])<f.width*.5);
  assert.ok(Math.max(Math.abs(a.min[2]),a.max[2])<f.depth*.5);
  if(g.nodes[j].name.includes('split-bamboo')){
   const vertices=acc(glb,p.attributes.POSITION);let porch=0;
   for(let i=0;i<vertices.length;i+=3){
    const [x,y,z]=vertices.slice(i,i+3);
    if(Math.abs(x)>6.45&&z>2.28){
     porch++;assert.ok(y<=2.54+.93*(4.94-z)/2.88-.09,'sidewall intersects the porch roof');
    }
   }
   assert.ok(porch>40);
  }
 }
});
