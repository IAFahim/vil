import test from 'node:test';
import assert from 'node:assert/strict';
import {copyFile, cp, mkdir, mkdtemp, readFile, rm, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {buildTile} from '../tools/export-world.mjs';
import * as world from '../src/world.mjs';

const glb=b=>JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)));
function view(b,g,i){const v=g.bufferViews[i],begin=28+b.readUInt32LE(12)+(v.byteOffset??0);return b.subarray(begin,begin+v.byteLength);}
function packed(b,g,im){
 assert.equal(im.mimeType,'image/png');
 return view(b,g,im.bufferView);
}
const cells=[[27,19],[28,20]];
test('start tiles only embed one image of each shared atlas kind without changing original bindings or PNG bytes',async()=>{
 const kits=new Map();
 for(const [tx,tz] of cells){
  const b=buildTile(world,tx,tz).bytes,g=glb(b);
  assert.equal(g.images.filter(i=>i.name!=='shapla-running-bond').length,4,tx+','+tz+' should have terrain plus three shared atlas maps');
  assert.equal(g.images.filter(i=>i.name==='shapla-running-bond').length,Number(tx===27));
  assert.equal(g.textures.length,tx===27?10:7,'separate texture records are preserved');
  const authored=g.nodes.filter(n=>n.extras?.authoredKit&&n.extras.kind!=='district'),keys=new Set(authored.map(o=>o.extras.authoredKit));
  assert.equal(keys.size,tx===27?3:2);
  for(const a of authored){
   const key=a.extras.authoredKit;
   if(!kits.has(key)){const b=await readFile(new URL('../assets/models/'+key+'.glb',import.meta.url));kits.set(key,{b,g:glb(b)});}
   const {b:src,g:sg}=kits.get(key),child=g.nodes[a.children[0]],m=g.materials[g.meshes[child.mesh].primitives[0].material],sm=sg.materials[sg.meshes[sg.nodes[sg.scenes[sg.scene??0].nodes[0]].mesh].primitives[0].material];
   for(const [dst,from] of [[m.normalTexture,sm.normalTexture],[m.pbrMetallicRoughness.baseColorTexture,sm.pbrMetallicRoughness.baseColorTexture],[m.pbrMetallicRoughness.metallicRoughnessTexture,sm.pbrMetallicRoughness.metallicRoughnessTexture]]){
    assert.equal(Boolean(dst),Boolean(from)); if(!from)continue;
    const [a,sa]=[g.textures[dst.index],sg.textures[from.index]];
    assert.deepEqual(g.samplers[a.sampler],sg.samplers[sa.sampler]);
    assert.deepEqual(packed(b,g,g.images[a.source]),packed(src,sg,sg.images[sa.source]));
    assert.deepEqual({...dst,index:0},{...from,index:0},'semantic channel, UV and modifier preserved');
   }
  }
 }
});
function rewrite(b,adjust){
 const n=b.readUInt32LE(12),g=glb(b);adjust(g);const s=Buffer.from(JSON.stringify(g)),json=Buffer.alloc((s.length+3)&~3,32);s.copy(json);
 const out=Buffer.concat([b.subarray(0,20),json,b.subarray(20+n)]);out.writeUInt32LE(out.length,8);out.writeUInt32LE(json.length,12);return out;
}
test('match PNGs with different uses or samplers never share an imported image',async t=>{
 const p=await mkdtemp(join(tmpdir(),'vil-atlas-variants-'));
 t.after(()=>rm(p,{recursive:true,force:true}));
 const source=fileURLToPath(new URL('..',import.meta.url));
 await mkdir(join(p,'assets','models'),{recursive:true});
 await mkdir(join(p,'assets','districts','shapla-clinic'),{recursive:true});
 await copyFile(join(source,'assets','districts','shapla-clinic','shapla-clinic.glb'),join(p,'assets','districts','shapla-clinic','shapla-clinic.glb'));
 for(const d of ['vendor','src','tools'])await cp(join(source,d),join(p,d),{recursive:true});
 const kit='homestead';
 const bytes=await readFile(join(source,'assets','models',kit+'.glb'));
 for(const other of ['tea-stall','pond-ghat','jute-workshop'])await copyFile(join(source,'assets','models',other+'.glb'),join(p,'assets','models',other+'.glb'));
 await writeFile(join(p,'assets','models',kit+'.glb'),rewrite(bytes,g=>{
  const m=g.materials[0],t=m.normalTexture.index;delete m.normalTexture;m.emissiveFactor=[1,1,1];m.emissiveTexture={index:t};
  const bt=g.textures[m.pbrMetallicRoughness.baseColorTexture.index];
  bt.sampler=g.samplers.push({...g.samplers[bt.sampler],magFilter:9728})-1;
 }));
 const {buildTile}=await import(pathToFileURL(join(p,'tools','export-world.mjs')));
 const b=buildTile({...world},27,19).bytes,g=glb(b);
 const materials=g.materials.filter(o=>o.name==='Delta | original material atlas');
 const n=materials.find(m=>m.normalTexture),e=materials.find(m=>m.emissiveTexture);
 const viewFrom=t=>g.textures[t.index].source,samplerFrom=t=>g.samplers[g.textures[t.index].sampler];
 assert.equal(g.images.filter(i=>i.name!=='shapla-running-bond').length,6,'only identical ORM role and sampler can share');
 const pairs=[[n.normalTexture,e.emissiveTexture],[n.pbrMetallicRoughness.baseColorTexture,e.pbrMetallicRoughness.baseColorTexture]];
 for(const [a,binding] of pairs){
  assert.notEqual(viewFrom(a),viewFrom(binding));
  assert.deepEqual(packed(b,g,g.images[viewFrom(a)]),packed(b,g,g.images[viewFrom(binding)]));
 }
 assert.notEqual(samplerFrom(pairs[1][0]).magFilter,samplerFrom(pairs[1][1]).magFilter);
 assert.equal(viewFrom(n.pbrMetallicRoughness.metallicRoughnessTexture),viewFrom(e.pbrMetallicRoughness.metallicRoughnessTexture));
});
