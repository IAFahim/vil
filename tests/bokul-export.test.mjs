import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import * as world from '../src/world.mjs';
import { BOKUL_PREVIEW as bokul } from '../src/bokul-preview.mjs';
import { buildTile, exportWorld } from '../tools/export-world.mjs';
import { verifyWorld } from '../tools/verify-world.mjs';

const opts={segments:32,textureSize:96};
const sha=b=>createHash('sha256').update(b).digest('hex');
const decode=b=>{const n=b.readUInt32LE(12);return {g:JSON.parse(b.subarray(20,20+n)),bin:b.subarray(28+n)};};
const bytes=(o,i)=>{const a=o.g.bufferViews[i],s=a.byteOffset??0;return o.bin.subarray(s,s+a.byteLength);};
const data=(o,i)=>{const {bufferView,...accessor}=o.g.accessors[i];return [accessor,bytes(o,bufferView)];};
function textures(o,p){
 const m=structuredClone(o.g.materials[p.material]),pbr=m.pbrMetallicRoughness;
 const data=[];
 for(const t of [pbr?.baseColorTexture,pbr?.metallicRoughnessTexture,m.normalTexture,m.occlusionTexture,m.emissiveTexture]){
  if(!t)continue;
  const {source,sampler,...rest}=o.g.textures[t.index],{bufferView,...image}=o.g.images[source];
  data.push([rest,o.g.samplers?.[sampler],image,bytes(o,bufferView)]);delete t.index;
 }
 return [m,data];
}
function compareSubtree(orig,oi,packed,pi){
 const {mesh:om,children:oc=[],...o}=orig.g.nodes[oi],{mesh:pm,children:pc=[],...p}=packed.g.nodes[pi];
 assert.deepEqual(p,o);
 if(om===undefined)assert.equal(pm,undefined);
 else {
  const original=orig.g.meshes[om].primitives,copy=packed.g.meshes[pm].primitives;
  assert.equal(copy.length,original.length);
  for(let i=0;i<original.length;i++){
   const {attributes:a,indices:ai,material:am,...ap}=original[i],{attributes:b,indices:bi,material:bm,...bp}=copy[i];
   assert.deepEqual(bp,ap);assert.deepEqual(Object.keys(a),Object.keys(b));
   for(const key of Object.keys(a))assert.deepEqual(data(packed,b[key]),data(orig,a[key]));
   assert.deepEqual(data(packed,bi),data(orig,ai));assert.deepEqual(textures(packed,copy[i]),textures(orig,original[i]));
  }
 }
 assert.equal(pc.length,oc.length);
 for(let i=0;i<oc.length;i++)compareSubtree(orig,oc[i],packed,pc[i]);
}
const featureNodes=(o,tx,tz)=>{
 const tile=o.g.nodes.find(n=>n.name==='Tile_'+tx+'_'+tz);
 return o.g.nodes[tile.children.find(i=>o.g.nodes[i].name==='Village assets')].children.map(i=>o.g.nodes[i]).filter(x=>x.extras?.kind==='bokul-preview');
};
test('the actual tile exporter embeds exact Bokul shell and hardware once; the interior is separate and optional',async()=>{
 const base=buildTile(world,13,28,opts),exterior=buildTile(world,13,28,{...opts,bokul:true}),full=buildTile(world,13,28,{...opts,bokul:true,bokulInteriors:true});
 assert.equal(sha(base.bytes),'00b09c2262798d3e96e83c016c4210879a53f04fae556e7291e435db03b49ce7');
 assert.equal(featureNodes(decode(base.bytes),13,28).length,0);
 assert.equal(featureNodes(decode(exterior.bytes),13,28).length,2);
 const packed=decode(full.bytes),nodes=featureNodes(packed,13,28);
 assert.equal(nodes.length,3);
 assert.deepEqual(full.features.slice(0,base.features.length),base.features);
 assert.equal(full.tile.authoredModelInstances-base.tile.authoredModelInstances,3);
 assert.equal(full.tile.proceduralModelInstances,base.tile.proceduralModelInstances);
 assert.equal(full.tile.groundVertices,base.tile.groundVertices);assert.equal(full.tile.groundTriangles,base.tile.groundTriangles);
 const terrain=o=>{const m=o.g.meshes.find(x=>x.name==='Terrain').primitives[0];return [data(o,m.attributes.POSITION),data(o,m.attributes.NORMAL),data(o,m.indices)];};
 assert.deepEqual(terrain(packed),terrain(decode(base.bytes)));
 for(let i=0;i<nodes.length;i++){
  const f=full.features[base.features.length+i],b=await readFile(new URL('../'+[bokul.asset,...bokul.accessories][i],import.meta.url)),orig=decode(b);
  assert.equal(f.asset,[bokul.asset,...bokul.accessories][i]);assert.equal(f.id,nodes[i].name);
  assert.deepEqual(nodes[i].translation,[bokul.x-3250,bokul.y,bokul.z-7000]);
  assert.equal(nodes[i].extras.sourceSha256,sha(b));assert.equal(full.tile.authoredModelSources[f.id],sha(b));
  const roots=orig.g.scenes[orig.g.scene].nodes;
  assert.equal(nodes[i].children.length,roots.length);
  for(let j=0;j<roots.length;j++)compareSubtree(orig,roots[j],packed,nodes[i].children[j]);
 }
 const neighbor=buildTile(world,13,27,{...opts,bokul:true,bokulInteriors:true});
 assert.equal(sha(neighbor.bytes),'cb43486a922b0372067be50cac423d9840d6c2ed59033900361b143fbc6aad2d');
 assert.deepEqual(neighbor.features,buildTile(world,13,27,opts).features);
});

test('cold two-tile combined validation rejects a changed registration, even with a refreshed GLB hash',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'vil-bokul-pack-'));
 try {
  const m=await exportWorld(world,{...opts,out:dir,rect:[13,27,1,2],bokul:true,bokulInteriors:true});
  const verified=await verifyWorld(dir);
  assert.equal(verified.tiles,2);assert.equal(verified.matchingSharedBorders,1);
  assert.equal(m.bokulPreview,'with-interiors');
  const owner=m.tiles[1],path=join(dir,owner.model),original=await readFile(path);
  const b=Buffer.from(original),g=decode(b).g,node=g.nodes.find(x=>x.extras?.kind==='bokul-preview');
  const oldText=String(node.translation[0]),changedText=(node.translation[0]+1).toString();
  const n=b.readUInt32LE(12),raw=b.toString('utf8',20,20+n),whole='"name":"'+node.name+'","translation":['+oldText;
  assert.ok(raw.includes(whole));assert.equal(oldText.length,changedText.length);
  b.write(raw.replace(whole,'"name":"'+node.name+'","translation":['+changedText),20);
  owner.sha256=sha(b);await writeFile(path,b);await writeFile(join(dir,'world.json'),JSON.stringify(m));
  await assert.rejects(verifyWorld(dir),/Bokul registration/);
 } finally { await rm(dir,{recursive:true,force:true}); }
});

test('an opt-in export rejects selection that omits the Bokul owner',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'vil-bokul-missing-'));
 try {
  await assert.rejects(exportWorld(world,{...opts,out:dir,tiles:[[13,27]],bokul:true}),/requires owner tile 13,28/);
 } finally { await rm(dir,{recursive:true,force:true}); }
});
