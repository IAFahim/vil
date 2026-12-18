import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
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
 const worldPos=r=>{const o=readGlb(r.bytes),g=o.g,pr=g.meshes.find(m=>m.name==='Terrain').primitives[0],pos=acc(o,pr.attributes.POSITION),norm=acc(o,pr.attributes.NORMAL);return i=>[...pos.slice(i*3,i*3+3).map((v,j)=>v+r.tile.origin[j]),...norm.slice(i*3,i*3+3)];};
 const [nw,ne,sw,se]=exports.map(worldPos);for(let i=0;i<=n;i++){assert.deepEqual(nw(i*(n+1)+n),ne(i*(n+1)));assert.deepEqual(nw(n*(n+1)+i),sw(i));assert.deepEqual(ne(n*(n+1)+i),se(i));assert.deepEqual(sw(i*(n+1)+n),se(i*(n+1)));}
 const expected=new Set(['homestead','tea-stall','pond-ghat']),seen=new Set();let water=0;
 for(const r of exports){assert.equal(r.tile.proceduralModelInstances+r.tile.authoredModelInstances,r.tile.featureCount);
  const o=readGlb(r.bytes),g=o.g;for(const node of g.nodes.filter(n=>n.extras?.authoredKit)){seen.add(node.extras.authoredKit);assert.ok(node.children.length>=3);for(const child of node.children)assert.ok(g.meshes[g.nodes[child].mesh].primitives.length);}
  for(const im of g.images){const v=g.bufferViews[im.bufferView];assert.equal(o.bin.toString('ascii',v.byteOffset+1,v.byteOffset+4),'PNG');}
  for(const m of g.materials){for(const t of [m.normalTexture,m.pbrMetallicRoughness?.baseColorTexture,m.pbrMetallicRoughness?.metallicRoughnessTexture])if(t)assert.ok(g.images[g.textures[t.index].source]);}
  const wm=g.meshes.find(m=>m.name==='Water');if(wm){water++;const p=acc(o,wm.primitives[0].attributes.POSITION);for(let i=1;i<p.length;i+=3)assert.ok(Math.abs(p[i]-w.WORLD.waterLevel)<1e-6);}
 }assert.deepEqual(seen,expected);assert.ok(water>0);});
