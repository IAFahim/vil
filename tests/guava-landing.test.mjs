import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import {GUAVA,isGuavaDeck} from '../src/guava-landing.mjs';
import {districtFloorAt,districtSolids} from '../src/districts.mjs';import {tileAt,sampleAt} from '../src/world.mjs';
const model=await readFile(new URL('../'+GUAVA.asset,import.meta.url));
const g=JSON.parse(model.toString('utf8',20,20+model.readUInt32LE(12)));const n=g.nodes.map(x=>x.name);
const q=(u,v)=>sampleAt(GUAVA.x+u,GUAVA.z+v),floor=(u,v)=>districtFloorAt(GUAVA,GUAVA,GUAVA.x+u,GUAVA.z+v,q(u,v).surfaceHeight);
test('authored northern landing is a single embedded 3D assembly in its real owner, not a duplicate town or substitute render',()=>{
 const f=tileAt(27,4).features.filter(v=>v.id===GUAVA.id);assert.equal(f.length,1);assert.equal(f[0].asset,GUAVA.asset);
 assert.equal(tileAt(28,4).features.filter(v=>v.id===GUAVA.id).length,0);
 assert.equal(g.nodes.length,22);assert(g.nodes.every(o=>g.meshes[o.mesh].primitives.length>0));
 assert.equal(n.filter(s=>s.includes('strakes and rowing thwarts')).length,3);assert.equal(n.filter(s=>s.includes('orchard cargo')).length,3);assert(n.some(s=>s.includes('Painted Bengali')));
 const sign=g.nodes.find(o=>o.name==='Painted Bengali market sign');assert.equal(g.materials[g.meshes[sign.mesh].primitives[0].material].doubleSided,false,'back of the sign must not repeat reversed lettering');
 assert.equal(g.images.length,2);assert(g.images.every(a=>a.bufferView!==undefined&&!a.uri));assert.equal(g.buffers.length,1);
});
test('road arrival, eleven physically stepped treads and jetty visit are continuous, with no permission to walk on naked water',()=>{
 assert.equal(q(-12,0).kind,'road');assert(q(...GUAVA.spawn).bridge,'atlas spawn is on the actual union road bridge');
 const solids=districtSolids(GUAVA,GUAVA);
 for(const v of [-.30,0,.30]){let last;
  for(let u=-12;u<=13.30;u+=.07){const scene=q(u,v),y=floor(u,v)??scene.surfaceHeight;assert(!solids.some(o=>Math.abs(GUAVA.x+u-o.x)<o.w/2+.28&&Math.abs(GUAVA.z+v-o.z)<o.d/2+.28));if(last!==undefined)assert(Math.abs(last-y)<.162,'a step is too high');last=y;
   if(scene.waterDistance<.1)assert(isGuavaDeck(GUAVA.id,GUAVA.x+u,GUAVA.z+v)&&floor(u,v)!==null,'wet route requires real floor');
  }
 }
 assert.equal(floor(13.55,.5),null);assert(q(13.55,.5).waterDistance<0);
 assert(!isGuavaDeck(GUAVA.id,GUAVA.x+13.6,GUAVA.z+.5));assert(!isGuavaDeck('another-district',GUAVA.x+10,GUAVA.z));
});
