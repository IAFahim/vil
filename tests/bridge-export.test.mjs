import test from 'node:test';
import assert from 'node:assert/strict';
import * as world from '../src/world.mjs';
import {buildTile} from '../tools/export-world.mjs';

// Query serialized triangles rather than merely sampling the procedural height function.
function openTerrain(bytes){
 const end=20+bytes.readUInt32LE(12),g=JSON.parse(bytes.toString('utf8',20,end)),bin=bytes.subarray(end+8);
 const p=g.meshes.find(m=>m.name==='Terrain').primitives[0];
 const read=id=>{const a=g.accessors[id],b=g.bufferViews[a.bufferView],ofs=(a.byteOffset??0)+(b.byteOffset??0),len=a.type==='VEC3'?3:1,word=a.componentType===5123?2:4;
  return(i,j=0)=>{const n=ofs+i*(b.byteStride??len*word)+j*word;return a.componentType===5126?bin.readFloatLE(n):word===4?bin.readUInt32LE(n):bin.readUInt16LE(n);};};
 const idx=read(p.indices),pos=read(p.attributes.POSITION),points=Array.from({length:g.accessors[p.attributes.POSITION].count},(_,i)=>[pos(i,0),pos(i,1),pos(i,2)]),bins=new Map(),key=(x,z)=>Math.floor(x/8)+','+Math.floor(z/8);
 for(let i=0;i<g.accessors[p.indices].count;i+=3){const t=[points[idx(i)],points[idx(i+1)],points[idx(i+2)]];
  const tx=t.map(q=>q[0]),tz=t.map(q=>q[2]);
  for(let z=Math.floor(Math.min(...tz)/8);z<=Math.floor(Math.max(...tz)/8);z++)for(let x=Math.floor(Math.min(...tx)/8);x<=Math.floor(Math.max(...tx)/8);x++){const k=x+','+z;if(!bins.has(k))bins.set(k,[]);bins.get(k).push(t);}
 }
 return(x,z)=>{for(const [a,b,c] of bins.get(key(x,z))??[]){const dx=x-a[0],dz=z-a[2],ux=b[0]-a[0],uz=b[2]-a[2],vx=c[0]-a[0],vz=c[2]-a[2],det=ux*vz-vx*uz,u=(dx*vz-vx*dz)/det,v=(ux*dz-dx*uz)/det;
  if(u>=-1e-7&&v>=-1e-7&&u+v<=1+1e-7)return a[1]+u*(b[1]-a[1])+v*(c[1]-a[1]);}assert.fail('No ground triangle at '+[x,z]);};
}
test('all exported bridge approaches physically meet deck across the walkable center lanes',t=>{
 const cache=new Map(),fail=[],ends=new Set();let probes=0,maxError=0,maxDeck=0,maxRise=0,seamPairs=0,maxSeamStep=0;
 for(const b of world.BRIDGES)for(const sign of [-1,1])for(const lane of [-.30,0,.30]){
  const offsets=[.05,.25,.5,1,2,4,8,12,14];
  const across=lane*b.width,px=b.x+sign*b.length*.5*b.ux+across*b.uz,pz=b.z+sign*b.length*.5*b.uz-across*b.ux;
  for(const [p,dir] of [[px,sign*b.ux],[pz,sign*b.uz]]){
   if(Math.abs(dir)<1e-8)continue;
   for(const edge of [Math.floor(p/250)*250,Math.ceil(p/250)*250]){const o=(edge-p)/dir;if(o>.06&&o<13.94)offsets.push(o-.01,o+.01);}
  }
  let prev=b.deckHeight,prevExtra=0,lastKey=null;for(const extra of [...new Set(offsets)].sort((a,b)=>a-b)){
   const along=sign*(b.length*.5+extra),across=lane*b.width;
   const x=b.x+along*b.ux+across*b.uz,z=b.z+along*b.uz-across*b.ux;
   const s=world.sampleAt(x,z);assert.notEqual(s.kind,'water',b.id+' wet approach');
   const tx=Math.floor(x/250),tz=Math.floor(z/250),k=tx+','+tz;
   if(!cache.has(k))cache.set(k,openTerrain(buildTile(world,tx,tz,{textureSize:8}).bytes));
   const y=cache.get(k)(x-tx*250,z-tz*250),error=Math.abs(y-s.surfaceHeight);
   let deckGap=0;
   if(extra===.05){deckGap=Math.abs(y-b.deckHeight);maxDeck=Math.max(maxDeck,deckGap);ends.add(b.id+':'+sign);}
   if(lastKey!==null&&k!==lastKey&&extra-prevExtra<.021){seamPairs++;maxSeamStep=Math.max(maxSeamStep,Math.abs(y-prev));}
   if(extra===.25||extra===.5)maxRise=Math.max(maxRise,Math.abs(y-prev));
   if(error>.10||(extra===.05&&deckGap>.22))fail.push([b.id,sign,lane,extra,+error.toFixed(3),+deckGap.toFixed(3)]);
   probes++;maxError=Math.max(maxError,error);prev=y;prevExtra=extra;lastKey=k;
  }
 }
 assert.equal(ends.size,82);t.diagnostic(JSON.stringify({probes,ends:ends.size,tiles:cache.size,maxError,maxDeck,maxRise,seamPairs,maxSeamStep,fail:fail.length}));
 assert.deepEqual(fail.slice(0,4),[],fail.length+' failing probes, first four shown');assert.ok(maxRise<=.22);assert.ok(seamPairs>0);assert.ok(maxSeamStep<.02);
});
