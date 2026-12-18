import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
const digest=b=>createHash('sha256').update(b).digest('hex');
const assetDigest=new Map();
export async function verifyWorld(directory,{checkSource=true}={}){
 const dir=resolve(directory),m=JSON.parse(await readFile(resolve(dir,'world.json')));
 assert.equal(m.schema,'vil.world.1');assert.equal(m.tiles.length,m.tileCount);assert.equal(m.tileCount*m.tileSizeM**2,m.coveredAreaKm2*1e6);assert.deepEqual(m.grid.map(x=>x*m.tileSizeM),[m.boundsMeters.x[1],m.boundsMeters.z[1]]);
 const borders=new Map(),ids=new Set();let glbBytes=0,ground=0,water=0,near=0,far=0,joins=0;
 for(const t of m.tiles){const tag=`${t.tx}-${t.tz}`,stem=`tiles/${tag}`;
  assert.equal(t.model,stem+'.glb');assert.equal(t.placements,stem+'.placements.json');assert.deepEqual(t.origin,[t.tx*m.tileSizeM,0,t.tz*m.tileSizeM]);assert.ok(!borders.has(tag)&&t.tx>=0&&t.tz>=0&&t.tx<m.grid[0]&&t.tz<m.grid[1]);
  const [b,p]=await Promise.all([readFile(resolve(dir,t.model)),readFile(resolve(dir,t.placements))]);assert.equal(digest(b),t.sha256,tag+' model hash');assert.equal(digest(p),t.placementsSha256,tag+' placement hash');assert.equal(b.length,t.bytes);glbBytes+=b.length;
  const ps=JSON.parse(p);assert.equal(ps.schema,'vil.placements.1');assert.deepEqual(ps.tile,[t.tx,t.tz]);assert.equal(ps.features.length,t.featureCount);for(const f of ps.features){assert.ok(!ids.has(f.id),tag+' duplicate placement '+f.id);ids.add(f.id);}
  assert.equal(b.toString('ascii',0,4),'glTF');assert.equal(b.readUInt32LE(4),2);assert.equal(b.readUInt32LE(8),b.length);const off=20+b.readUInt32LE(12),g=JSON.parse(b.subarray(20,off)),bin=b.subarray(off+8);
  assert.equal(g.buffers[0].byteLength,bin.length);const ter=g.meshes.find(a=>a.name==='Terrain').primitives[0];const N=m.segments,n=N+1;
  assert.equal(g.accessors[ter.attributes.POSITION].count,n*n);assert.equal(g.accessors[ter.indices].count,6*N*N);assert.equal(2*N*N,t.groundTriangles);
  const positioned=g.nodes.find(o=>o.name===`Tile_${t.tx}_${t.tz}`);assert.deepEqual(positioned.translation,t.origin);
  const featured=g.nodes.filter(o=>o.extras?.kind),auth=featured.filter(o=>o.extras?.authoredKit);assert.equal(featured.length,t.featureCount);assert.equal(auth.length,t.authoredModelInstances);assert.equal(featured.length-auth.length,t.proceduralModelInstances);
  for(const o of auth){const k=o.extras.authoredKit,h=o.extras.sourceSha256;assert.equal(t.authoredModelSources[k],h);if(checkSource){if(!assetDigest.has(k))assetDigest.set(k,digest(await readFile(new URL('../assets/models/'+k+'.glb',import.meta.url))));assert.equal(h,assetDigest.get(k),'embedded source hash '+k);}}
  const get=(id,i,c)=>{const a=g.accessors[id],v=g.bufferViews[a.bufferView];assert.equal(a.componentType,5126);return bin.readFloatLE((v.byteOffset??0)+(a.byteOffset??0)+(v.byteStride??12)*i+c*4);};
  const edge=(at)=>{const data=Buffer.alloc(n*24);for(let k=0;k<n;k++){const j=at(k);for(let c=0;c<3;c++){data.writeFloatLE(get(ter.attributes.POSITION,j,c)+t.origin[c],k*24+c*4);data.writeFloatLE(get(ter.attributes.NORMAL,j,c),k*24+(3+c)*4);}}return digest(data);};
  borders.set(tag,{left:edge(k=>k*n),right:edge(k=>k*n+N),top:edge(k=>k),bottom:edge(k=>N*n+k)});
  ground+=t.groundTriangles;water+=t.waterTriangles;near+=t.authoredModelInstances;far+=t.proceduralModelInstances;
 }
 for(const {tx,tz} of m.tiles){const b=borders.get(`${tx}-${tz}`),e=borders.get(`${tx+1}-${tz}`),s=borders.get(`${tx}-${tz+1}`);if(e){assert.equal(b.right,e.left,`seam ${tx},${tz} east`);joins++;}if(s){assert.equal(b.bottom,s.top,`seam ${tx},${tz} south`);joins++;}}
 const complete=borders.size===m.grid[0]*m.grid[1];assert.equal(complete,m.coverageComplete);assert.equal(glbBytes,m.artifactBytes);
 return {tiles:m.tileCount,complete,km2:m.coveredAreaKm2,glbBytes,groundTriangles:ground,waterTriangles:water,uniquePlacements:ids.size,authoredModelInstances:near,distanceModelInstances:far,matchingSharedBorders:joins};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){try{if(!process.argv[2])throw Error('node tools/verify-world.mjs DIRECTORY');console.log(JSON.stringify(await verifyWorld(process.argv[2]),null,2));}catch(e){console.error(e.message);process.exitCode=1;}}
