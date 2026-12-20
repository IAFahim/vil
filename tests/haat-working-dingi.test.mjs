import test from 'node:test';
import assert from 'node:assert/strict';
import {inflateSync} from 'node:zlib';
import {registerHooks} from 'node:module';
const three=new URL('../vendor/three-0.180.0/build/three.module.min.js',import.meta.url).href;
registerHooks({resolve:(require,ctx,n)=>require==='three'?{url:three,shortCircuit:true}:n(require,ctx)});
const {Vector3}=await import(three),world=await import('../src/world.mjs'),{makeScenery}=await import('../src/scenery.mjs'),{contextRecipe,contextDeckAt}=await import('../src/district-context.mjs');
const {buildTile}=await import('../tools/export-world.mjs');
const {WORKING_DINGI_ID,DINGI_HITCH,DINGI_ROUGHNESS,workingDingi,workingDingiAtlas}=await import('../src/haat-working-dingi.mjs');
const {features,origin}=world.tileAt(27,7),boat=features.find(f=>f.id===WORKING_DINGI_ID),deck=features.find(f=>f.art==='loading-deck');
function assembly(){
 const group=makeScenery([boat,deck],origin,world.heightAt),mesh=group.getObjectByName('Moored working dingi');group.updateMatrixWorld(true);return {group,mesh};
}
test('new hull fits the pinned footprint, uses varied materials and stays on water',()=>{
 const a=workingDingi();assert.deepEqual(a,workingDingi());assert.ok(a.idx.length/3<4800);
 const s=workingDingiAtlas();assert.deepEqual(s,workingDingiAtlas());assert.equal(s.rgb.length,s.width*s.height*3);
 const stat=[[],[],[]];for(let i=0;i<a.pos.length;i++)stat[i%3].push(a.pos[i]);
 const m=stat.map(x=>[Math.min(...x),Math.max(...x)]);assert.ok(m[0][1]-m[0][0]<=boat.width&&m[2][1]-m[2][0]<=boat.depth);
 assert.ok(m[1][0]<-.15&&m[1][1]>.43&&m[1][1]<.52);assert.equal(boat.y,world.WORLD.waterLevel);
 const {group,mesh}=assembly();const q=new Vector3();let hullWitness=0;
 for(let i=0;i<mesh.geometry.getAttribute('position').count;i+=3){
  q.fromBufferAttribute(mesh.geometry.getAttribute('position'),i).applyMatrix4(mesh.matrixWorld);
  const s=world.sampleAt(q.x,q.z);assert.ok(s.waterDistance<-1.0&&!s.bridge);
  assert.equal(contextDeckAt(q.x,q.z),null);hullWitness++;
 }
 assert.ok(hullWitness>1000);
 for(let i=0;i<a.nor.length;i+=3)assert.ok(Math.abs(Math.hypot(...a.nor.slice(i,i+3))-1)<1e-6);
 assert.deepEqual(group.userData.colliders,makeScenery([deck],origin,world.heightAt).userData.colliders);group.userData.discard();
 assert.equal(contextRecipe(boat.art).solids.length,0);
 assert.ok(a.strata.cargo.count>1500&&a.strata.mooring.count>450);
});
test('fit at the actual end of the pre-existing deck rope; root and incoming link stay pinned',()=>{
 const {group,mesh}=assembly(),{parts}=contextRecipe(deck.art);
 const last=parts.at(-1);assert.equal(last.shape,'beam');
 const [dx,dy,dz]=last.b,c=Math.cos(deck.rotation),s=Math.sin(deck.rotation);
 const fromDeck=new Vector3(deck.x+dx*c+dz*s,deck.y+dy,deck.z-dx*s+dz*c);
 const fromBoat=new Vector3(...DINGI_HITCH).applyMatrix4(mesh.matrixWorld);
 assert.ok(fromDeck.distanceTo(fromBoat)<.0001);
 assert.deepEqual(mesh.matrixWorld.elements.slice(12,15),[boat.x,boat.y,boat.z]);
 assert.equal(mesh.material.roughness,DINGI_ROUGHNESS);
 group.userData.discard();
});
test('owner tile GLB carries byte-matched runtime surface and exact original atlas; neighbors do not own it',()=>{
 const a=workingDingi(),rgb=workingDingiAtlas(),{bytes}=buildTile(world,27,7,{segments:32,textureSize:8});
 const len=bytes.readUInt32LE(12),j=JSON.parse(bytes.subarray(20,20+len)),data=20+len+8;
 const node=j.nodes.find(n=>n.name===WORKING_DINGI_ID),mesh=j.meshes[node.mesh],prim=mesh.primitives[0];
 assert.equal(mesh.name,'Moored working dingi');assert.equal(mesh.primitives.length,1);
 assert.deepEqual(node.translation,[boat.x-origin.x,boat.y,boat.z-origin.z]);assert.equal(node.extras.contextArt,'cargo-dingi');
 function view(id){const v=j.bufferViews[id];return bytes.subarray(data+(v.byteOffset??0),data+(v.byteOffset??0)+v.byteLength);}
 const local=assembly();const sky=local.mesh.geometry;
 for(const [gltf,native,typed] of [['POSITION','position',a.pos],['NORMAL','normal',a.nor],['TEXCOORD_0','uv',a.uv],['COLOR_0','color',a.colFloat]]){
  assert.deepEqual(view(j.accessors[prim.attributes[gltf]].bufferView),Buffer.from(typed.buffer));
  assert.deepEqual(sky.getAttribute(native).array,typed);
 }
 assert.deepEqual(view(j.accessors[prim.indices].bufferView),Buffer.from(a.idx.buffer));
 const mat=j.materials[prim.material];assert.equal(mat.pbrMetallicRoughness.roughnessFactor,DINGI_ROUGHNESS);assert.equal(mat.doubleSided,true);
 const png=view(j.images[j.textures[mat.pbrMetallicRoughness.baseColorTexture.index].source].bufferView);
 const IDAT=[];for(let i=8;i<png.length;){const n=png.readUInt32BE(i);if(png.subarray(i+4,i+8).toString()==='IDAT')IDAT.push(png.subarray(i+8,i+8+n));i+=12+n;}
 const raw=inflateSync(Buffer.concat(IDAT)),rebuild=Buffer.alloc(rgb.rgb.length);
 for(let y=0;y<rgb.height;y++){const s=y*(1+rgb.width*3);assert.equal(raw[s],0);raw.copy(rebuild,y*rgb.width*3,s+1,s+1+rgb.width*3);}
 assert.deepEqual(rebuild,Buffer.from(rgb.rgb));
 const rgba=local.mesh.material.map.image.data;for(let k=0,i=0;i<rgb.rgb.length;i+=3,k+=4){assert.equal(rgba[k],rgb.rgb[i]);assert.equal(rgba[k+1],rgb.rgb[i+1]);assert.equal(rgba[k+2],rgb.rgb[i+2]);assert.equal(rgba[k+3],255);}
 for(const [x,z] of [[26,7],[28,7],[27,6],[27,8]])assert.ok(!world.tileAt(x,z).features.some(f=>f.id===WORKING_DINGI_ID));
 local.group.userData.discard();
});
