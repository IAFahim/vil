import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { authoredAssetPath, bokulFeatures, bokulOwner } from './export-world.mjs';
import { districtById } from '../src/districts.mjs';
import { contextPathDef } from '../src/district-context.mjs';
const digest=b=>createHash('sha256').update(b).digest('hex');
const assetDigest=new Map();
export function checkTerrainSeam(a,b,axis,label='terrain seam'){
 if(a.equals(b))return 0;
 assert.notEqual(a.length,b.length,label+' equal-count samples differ');
 if(a.length>b.length)[a,b]=[b,a];
 const stride=24,at=(p,o,c)=>p.readFloatLE(o+c*4);
 let i=0,extra=0;
 for(let j=0;j<b.length;j+=stride){
  const q=at(b,j,axis),v=at(a,i,axis);
  if(q===v){assert.ok(a.subarray(i,i+stride).equals(b.subarray(j,j+stride)),label+' base position or normal differs');i+=stride;continue;}
  assert.ok(i>0&&q>at(a,i-stride,axis)&&q<v,label+' refinement misses a base vertex');
  const t=(q-at(a,i-stride,axis))/(v-at(a,i-stride,axis));
  const expected=at(a,i-stride,1)+(at(a,i,1)-at(a,i-stride,1))*t;
  assert.ok(Math.abs(expected-at(b,j,1))<=.00003,label+' refined sample opens a terrain seam');
  const n=[3,4,5].map(c=>at(a,i-stride,c)+(at(a,i,c)-at(a,i-stride,c))*t),d=Math.hypot(...n);
  for(let c=0;c<3;c++)assert.ok(Math.abs(n[c]/d-at(b,j,c+3))<=.0001,label+' refined normal is not stitched');
  extra++;
 }
 assert.equal(i,a.length,label+' missing base samples');
 return extra;
}

export async function verifyWorld(directory,{checkSource=true}={}){
 const dir=resolve(directory),m=JSON.parse(await readFile(resolve(dir,'world.json')));
 assert.equal(m.schema,'vil.world.1');assert.equal(m.tiles.length,m.tileCount);assert.equal(m.tileCount*m.tileSizeM**2,m.coveredAreaKm2*1e6);assert.deepEqual(m.grid.map(x=>x*m.tileSizeM),[m.boundsMeters.x[1],m.boundsMeters.z[1]]);
 assert.ok(m.bokulPreview===undefined||['exterior','with-interiors'].includes(m.bokulPreview),'Bokul preview mode');
 if(m.bokulPreview){const [x,z]=bokulOwner(m.tileSizeM);assert.ok(m.tiles.some(t=>t.tx===x&&t.tz===z),'Bokul owner missing');}
 const borders=new Map(),ids=new Set();let glbBytes=0,ground=0,water=0,near=0,far=0,joins=0,refined=0,stitchedSamples=0,districtModels=0,districtPaths=0;
 for(const t of m.tiles){const tag=`${t.tx}-${t.tz}`,stem=`tiles/${tag}`;
  assert.equal(t.model,stem+'.glb');assert.equal(t.placements,stem+'.placements.json');assert.deepEqual(t.origin,[t.tx*m.tileSizeM,0,t.tz*m.tileSizeM]);assert.ok(!borders.has(tag)&&t.tx>=0&&t.tz>=0&&t.tx<m.grid[0]&&t.tz<m.grid[1]);
  const [b,p]=await Promise.all([readFile(resolve(dir,t.model)),readFile(resolve(dir,t.placements))]);assert.equal(digest(b),t.sha256,tag+' model hash');assert.equal(digest(p),t.placementsSha256,tag+' placement hash');assert.equal(b.length,t.bytes);glbBytes+=b.length;
  const ps=JSON.parse(p);assert.equal(ps.schema,'vil.placements.1');assert.deepEqual(ps.tile,[t.tx,t.tz]);assert.equal(ps.features.length,t.featureCount);for(const f of ps.features){assert.ok(!ids.has(f.id),tag+' duplicate placement '+f.id);ids.add(f.id);}
  assert.equal(b.toString('ascii',0,4),'glTF');assert.equal(b.readUInt32LE(4),2);assert.equal(b.readUInt32LE(8),b.length);const off=20+b.readUInt32LE(12),g=JSON.parse(b.subarray(20,off)),bin=b.subarray(off+8);
  assert.equal(g.buffers[0].byteLength,bin.length);const ter=g.meshes.find(a=>a.name==='Terrain').primitives[0];const N=m.segments,[nx,nz]=t.groundGrid??[N+1,N+1];
  assert.ok(Number.isInteger(nx)&&Number.isInteger(nz)&&nx>=N+1&&nz>=N+1);const vertices=g.accessors[ter.attributes.POSITION].count;
  const ntri=g.accessors[ter.indices].count/3;
  if(t.bridgeGroundRefined){assert.ok(vertices>nx*nz&&ntri>2*(nx-1)*(nz-1));}else{assert.equal(vertices,nx*nz);assert.equal(ntri,2*(nx-1)*(nz-1));}
  assert.equal(g.accessors[ter.attributes.NORMAL].count,vertices);assert.equal(g.accessors[ter.indices].count,3*ntri);assert.equal(ntri,t.groundTriangles);assert.equal(vertices,t.groundVertices);if(t.groundGrid)refined++;
  const positioned=g.nodes.find(o=>o.name===`Tile_${t.tx}_${t.tz}`);assert.deepEqual(positioned.translation,t.origin);
  const featureParent=positioned.children.map(i=>g.nodes[i]).find(o=>o.name==='Village assets');assert.ok(featureParent);
  const direct=(featureParent.children??[]).map(i=>g.nodes[i]),featured=direct.filter(o=>o.extras?.kind),auth=featured.filter(o=>o.extras?.authoredKit);
  assert.equal(featured.length,t.featureCount);assert.equal(auth.length,t.authoredModelInstances);assert.equal(featured.length-auth.length,t.proceduralModelInstances);
  const bokul=m.bokulPreview?bokulFeatures(m.tileSizeM,t.tx,t.tz,m.bokulPreview==='with-interiors'):[];
  assert.deepEqual(ps.features.filter(f=>f.kind==='bokul-preview'),bokul,'Bokul placement set');
  const models=featured.filter(o=>o.extras.kind==='bokul-preview');
  assert.deepEqual(models.map(o=>o.name),bokul.map(f=>f.id),'Bokul owner models');
  for(let i=0;i<bokul.length;i++){
   const f=bokul[i],o=models[i];
   assert.equal(o.extras.authoredKit,f.id,'Bokul source identity');
   assert.deepEqual(o.translation,[f.x-t.origin[0],f.y,f.z-t.origin[2]],'Bokul registration');
   assert.deepEqual(o.rotation,[0,Math.sin(f.rotation/2),0,Math.cos(f.rotation/2)],'Bokul rotation');
   assert.ok(o.scale===undefined&&o.matrix===undefined&&o.children?.length,'Bokul original metre geometry');
  }
  for(const o of auth){const k=o.extras.authoredKit,h=o.extras.sourceSha256,source=authoredAssetPath(k);assert.ok(source);assert.equal(t.authoredModelSources[k],h);
   if(checkSource){if(!assetDigest.has(k))assetDigest.set(k,digest(await readFile(new URL('../'+source,import.meta.url))));assert.equal(h,assetDigest.get(k),'embedded source hash '+k);}
   if(o.extras.kind==='district'){
    districtModels++;const f=ps.features.find(f=>f.id===k);assert.equal(o.name,k);assert.equal(f?.asset,source);assert.equal(f.kind,'district');
    assert.equal(Math.floor(f.x/t.size),t.tx);assert.equal(Math.floor(f.z/t.size),t.tz);assert.deepEqual(o.translation,[f.x-t.origin[0],f.y,f.z-t.origin[2]]);assert.deepEqual(o.rotation,[0,Math.sin(f.rotation/2),0,Math.cos(f.rotation/2)]);assert.deepEqual(o.scale,[f.scale,f.scale,f.scale]);
    const paths=direct.filter(p=>p.extras?.districtPath===k),want=Number(contextPathDef(districtById(k)).paths.length>0);
    assert.equal(paths.length,want,k+' separate access path');if(!want)continue;const path=paths[0];assert.deepEqual(path.translation,[f.x-t.origin[0],0,f.z-t.origin[2]]);assert.equal(path.rotation,undefined);assert.ok(path.mesh!==undefined&&g.meshes[path.mesh].primitives.length);districtPaths++;
   }
  }
  const get=(id,i,c)=>{const a=g.accessors[id],v=g.bufferViews[a.bufferView];assert.equal(a.componentType,5126);return bin.readFloatLE((v.byteOffset??0)+(a.byteOffset??0)+(v.byteStride??12)*i+c*4);};
  const edge=(n,at)=>{const data=Buffer.alloc(n*24);for(let k=0;k<n;k++){const j=at(k);for(let c=0;c<3;c++){data.writeFloatLE(get(ter.attributes.POSITION,j,c)+t.origin[c],k*24+c*4);data.writeFloatLE(get(ter.attributes.NORMAL,j,c),k*24+(3+c)*4);}}return data;};
  if(t.bridgeGroundRefined){
   const limits={left:[],right:[],top:[],bottom:[]};
   for(let i=0;i<vertices;i++){
    const x=get(ter.attributes.POSITION,i,0),z=get(ter.attributes.POSITION,i,2);
    if(x===0)limits.left.push(i);if(x===t.size)limits.right.push(i);
    if(z===0)limits.top.push(i);if(z===t.size)limits.bottom.push(i);
   }
   const result={};
   for(const [name,indices] of Object.entries(limits)){
    const axis=name==='left'||name==='right'?2:0;
    indices.sort((a,b)=>get(ter.attributes.POSITION,a,axis)-get(ter.attributes.POSITION,b,axis));
    result[name]=edge(indices.length,j=>indices[j]);
   }
   borders.set(tag,result);
  }else borders.set(tag,{left:edge(nz,k=>k*nx),right:edge(nz,k=>k*nx+nx-1),top:edge(nx,k=>k),bottom:edge(nx,k=>(nz-1)*nx+k)});
  ground+=t.groundTriangles;water+=t.waterTriangles;near+=t.authoredModelInstances;far+=t.proceduralModelInstances;
 }
 for(const {tx,tz} of m.tiles){const b=borders.get(`${tx}-${tz}`),e=borders.get(`${tx+1}-${tz}`),s=borders.get(`${tx}-${tz+1}`);if(e){stitchedSamples+=checkTerrainSeam(b.right,e.left,2,`seam ${tx},${tz} east`);joins++;}if(s){stitchedSamples+=checkTerrainSeam(b.bottom,s.top,0,`seam ${tx},${tz} south`);joins++;}}
 const complete=borders.size===m.grid[0]*m.grid[1];assert.equal(complete,m.coverageComplete);assert.equal(glbBytes,m.artifactBytes);
 return {tiles:m.tileCount,complete,km2:m.coveredAreaKm2,glbBytes,groundTriangles:ground,waterTriangles:water,uniquePlacements:ids.size,authoredModelInstances:near,distanceModelInstances:far,matchingSharedBorders:joins,refinedTiles:refined,stitchedRefinementSamples:stitchedSamples,districtModels,districtPaths};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){try{if(!process.argv[2])throw Error('node tools/verify-world.mjs DIRECTORY');console.log(JSON.stringify(await verifyWorld(process.argv[2]),null,2));}catch(e){console.error(e.message);process.exitCode=1;}}
