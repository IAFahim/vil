import test from 'node:test';
import assert from 'node:assert/strict';
import * as W from '../src/world.mjs';
import {terrainTriangleSampler} from '../src/haat-south-terrain.mjs';
import {bankPoint,trackAt,bankSoilColor,southBankData,southBankMesh,BANK_BRIDGE,VERGE_TILE} from '../src/south-cut-verge.mjs';
import * as T from '../vendor/three-0.180.0/build/three.module.min.js';
import {buildTile} from '../tools/export-world.mjs';
const b=W.BRIDGES.find(v=>v.id===BANK_BRIDGE),ox=3250,oz=7750;
function surface(n){const g=W.terrainGridAt(13,31,n);return terrainTriangleSampler(Float32Array.from(g.zs.flatMap(z=>g.xs.flatMap(x=>[x-ox,W.heightAt(x,z),z-oz]))),n+1,ox,oz);}
test('South Cut plants root in rendered dry land or wet mud above water, not the bridge, path, house, or road',()=>{
 const ground=surface(32),art=southBankData(b,ground),features=W.tileAt(13,31).features;
 assert.equal(VERGE_TILE,'13,31');assert.equal(southBankData({...b,id:'another'},ground),null);
 assert.deepEqual(art,southBankData(b,ground));assert(art.roots.filter(p=>p.type==='sedge').length>90);
 assert(art.roots.filter(p=>p.type==='taro').length>=12);
 assert(art.idx.length/3<8500&&art.idx.length/3>4000);assert.equal(art.pos.length,art.col.length);
 for(const {p:[x,y,z],s,a} of art.roots){
  const q=W.sampleAt(x,z);assert(ground(x,z)>.6219);assert(Math.abs(ground(x,z)-y-.016)<2e-8);
  assert(q.roadDistance>1.55&&!q.bridge);assert(Math.abs(a-trackAt(s))>=1.35);
  for(const f of features.filter(f=>f.kind==='house'))assert(Math.hypot(f.x-x,f.z-z)>Math.hypot(f.width,f.depth)/2+.8);
 }
 for(let i=0;i<art.pos.length;i+=3){
  const [x,y,z]=art.pos.slice(i,i+3);assert(x>0&&z>0&&x<250&&z<250&&Number.isFinite(y));
  const q=W.sampleAt(x+ox,z+oz);assert(!q.bridge&&q.roadDistance>.49);
 }
 const out=southBankMesh(T,art);assert.equal(out.mesh.geometry.index.count,art.idx.length);assert.equal(out.mesh.material.isMaterial,true);assert.equal(Array.isArray(out.mesh.material),false);
 assert.deepEqual(out.solids,[]);out.dispose();
});
test('no plant roots inside original road or diagonal walking line across the shoulder',()=>{
 const ground=surface(32),art=southBankData(b,ground);let nearest=999,smallestRoad=999;
 for(let j=0;j<=160;j++){
  const s=2.8+16.6*j/160,[x,z]=bankPoint(b,s,trackAt(s)),q=W.sampleAt(x,z);
  assert(q.waterDistance>.5&&!q.bridge);for(const r of art.roots)nearest=Math.min(nearest,Math.hypot(r.p[0]-x,r.p[2]-z));
  for(const sign of [-1,1]){const [x,z]=bankPoint(b,sign*1.2,-10+28*j/160);for(const r of art.roots)smallestRoad=Math.min(smallestRoad,Math.hypot(r.p[0]-x,r.p[2]-z));}
 }
 assert(nearest>.98&&smallestRoad>2.25,JSON.stringify({nearest,smallestRoad}));
});
test('portable glTF contains the same authored geometry and foliage lanes at two terrain qualities only in the correct tile',()=>{
 for(const n of [16,32]){
  const a=southBankData(b,surface(n)),res=buildTile(W,13,31,{segments:n,textureSize:8}),nJSON=res.bytes.readUInt32LE(12),doc=JSON.parse(res.bytes.subarray(20,20+nJSON)),bin=res.bytes.subarray(28+nJSON);
  const match=doc.nodes.filter(v=>v.name==='South Cut wet-season verge');assert.equal(match.length,1);
  const prim=doc.meshes[match[0].mesh].primitives;assert.equal(prim.length,1);
  const attr=doc.accessors[prim[0].attributes.POSITION],v=doc.bufferViews[attr.bufferView];
  assert.deepEqual(new Float32Array(bin.buffer,bin.byteOffset+v.byteOffset,attr.count*3),Float32Array.from(a.pos));
  assert.equal(doc.accessors[prim[0].indices].count,a.idx.length);assert(doc.nodes.some(n=>n.name===BANK_BRIDGE));
 }
 const bytes=buildTile(W,14,31,{segments:16,textureSize:8}).bytes,j=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)));
 assert(!j.nodes.some(v=>v.name==='South Cut wet-season verge'));
});

test('soil treatment lives on the existing terrain and fades before the road and undisturbed field',()=>{
 const rgb=[152,163,108];const result=(s,a)=>bankSoilColor(b,...bankPoint(b,s,a),rgb);
 assert.deepEqual(result(1,trackAt(1)),rgb);assert.deepEqual(result(25,22),rgb);
 assert.notDeepEqual(result(6,trackAt(6)),rgb);
 for(const s of [3,10,18]){let prev=result(s,trackAt(s)-2);for(let i=1;i<=160;i++){const c=result(s,trackAt(s)-2+i*.025);assert(Math.max(...c.map((v,j)=>Math.abs(v-prev[j])))<=3);prev=c;}}
});
