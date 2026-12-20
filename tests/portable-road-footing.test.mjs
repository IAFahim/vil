import test from 'node:test';
import assert from 'node:assert/strict';
import * as w from '../src/world.mjs';
import {buildTile} from '../tools/export-world.mjs';
import {terrainTriangleSampler} from '../src/haat-south-terrain.mjs';
const L=w.WORLD.tileSize;
function open(bytes){
 const n=bytes.readUInt32LE(12),g=JSON.parse(bytes.toString('utf8',20,20+n)),bin=bytes.subarray(28+n);
 const read=i=>{const a=g.accessors[i],v=g.bufferViews[a.bufferView],j=(v.byteOffset??0)+(a.byteOffset??0);
  const components={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[a.type];
  const F={5121:Uint8Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array}[a.componentType];
  return new F(Uint8Array.from(bin.subarray(j,j+a.count*components*F.BYTES_PER_ELEMENT)).buffer);
 };
 return {g,read};
}
function mesh(tile,id){
 const n=tile.g.nodes.find(v=>v.name===id),g=tile.g.meshes[n.mesh];
 assert.equal(g.primitives.length,1,id);
 const p=g.primitives[0];
 return {n,p,xyz:tile.read(p.attributes.POSITION),idx:tile.read(p.indices)};
}
function toe(xyz){
 const rows=Array.from({length:36},(_,i)=>[...xyz.subarray(i*3,i*3+3)]);
 return {w:2*Math.max(...rows.map(a=>a[0])),d:2*Math.max(...rows.map(a=>a[2])),
  y:Math.min(...rows.map(a=>a[1])),top:Math.max(...rows.map(a=>a[1]))};
}
const witnesses=[
 [28,23,'bazaar-spine-180-1',1.27],[28,24,'local-ew-5-1-157-0',1.23],
 [53,29,'local-ns-9-227-1',1.14],[8,31,'west-levy-248-0',.81]
];
const terrainCache=new Map();
function owners(segment,tx,tz,owner){
 const k=segment+','+tx+','+tz;
 if(!terrainCache.has(k)){
  const art=owner??open(buildTile(w,tx,tz,{segments:segment}).bytes),f=mesh(art,'Terrain'),
   grid=w.terrainGridAt(tx,tz,segment);
  assert.deepEqual([...f.idx.slice(0,6)],[0,grid.xs.length,1,1,grid.xs.length,grid.xs.length+1]);
  terrainCache.set(k,terrainTriangleSampler(f.xyz,grid.xs.length,tx*L,tz*L));
 }
 return terrainCache.get(k);
}
function witness(n,[tx,tz,id,expected]){
 const result=buildTile(w,tx,tz,{segments:n}),art=open(result.bytes),f=result.features.find(p=>p.id===id);
 const b=mesh(art,id),s=toe(b.xyz),[X,Y,Z]=b.n.translation, [a,h,c]=b.n.scale;
 assert.deepEqual(b.n.translation,[f.x-tx*L,f.y,f.z-tz*L]);
 assert.deepEqual(b.n.rotation,[0,Math.sin(f.rotation/2),0,Math.cos(f.rotation/2)]);
 assert.equal(s.top,Math.fround(.32));
 assert.equal(b.xyz.length/3,b.idx.length);
 const tiles=new Set(),u=Math.cos(f.rotation),v=Math.sin(f.rotation);let stock=-Infinity,fixed=-Infinity;
 for(let j=0;j<=24;j++)for(let i=0;i<=24;i++){
  const an=a*s.w*(i/24-.5),en=c*s.d*(j/24-.5),x=tx*L+X+an*u+en*v,z=tz*L+Z-an*v+en*u;
  const it=Math.floor(x/L),jt=Math.floor(z/L),floor=owners(n,it,jt,it===tx&&jt===tz?art:null)(x,z);
  assert(Number.isFinite(floor));tiles.add(it+','+jt);stock=Math.max(stock,Y-floor);fixed=Math.max(fixed,Y+h*s.y-floor);
 }
 if(n===32)assert(stock>expected,{id,stock,expected});
 assert(fixed<-.016&&fixed>-.045,id+' cold GLB footing gap '+fixed+' at '+n+' segments; old '+stock);
 assert(h*s.y>=-1.500001);
 return {id,segments:n,oldGapM:stock,newGapM:fixed,contactTiles:[...tiles].sort()};
}
for(const w of witnesses)test('cold exported support seats actual '+w[2]+' on transmitted terrain triangles',()=>{
 const result=witness(32,w);
 if(w[2]==='local-ew-5-1-157-0')assert.equal(result.contactTiles.length,2);
 console.log(JSON.stringify(result));
});

test('only the original base bottoms move; every other position, material, index, normal and color is shared',()=>{
 for(const [tx,tz,id] of witnesses){
  const a=open(buildTile(w,tx,tz).bytes),m=mesh(a,id),original=a.g.meshes.find(q=>q.name===m.n.extras.kind).primitives[0],p=a.read(original.attributes.POSITION);
  assert.equal(p.length,m.xyz.length);
  let moved=0;
  for(let i=0;i<p.length;i++){
   if(i<108&&i%3===1&&p[i]===0){assert(m.xyz[i]<0);moved++;}
   else assert.equal(m.xyz[i],p[i],id+' changed non-footing vertex '+i);
  }
  assert.equal(moved,18);
  assert.notEqual(m.p.attributes.POSITION,original.attributes.POSITION);
  for(const q of ['NORMAL','COLOR_0'])assert.equal(m.p.attributes[q],original.attributes[q]);
  assert.equal(m.p.indices,original.indices);assert.equal(m.p.material,original.material);
 }
});

test('alternate grids: supported 16/64 variants seat the same footprint, while an oversized 16-grid seam stays untouched',()=>{
 for(const r of witnesses.slice(-2))for(const n of [16,64])console.log(JSON.stringify(witness(n,r)));
 const [tx,tz,id]=witnesses[1],cfg={segments:16},a=open(buildTile(w,tx,tz,cfg).bytes),b=mesh(a,id),p=toe(b.xyz),[X,Y,Z]=b.n.translation,[s,h,t]=b.n.scale;
 const f=w.tileAt(tx,tz).features.find(q=>q.id===id);
 const C=Math.cos(f.rotation),S=Math.sin(f.rotation);let gap=0;const sides=new Set();
 for(let j=0;j<=18;j++)for(let i=0;i<=18;i++){
  const u=p.w*s*(i/18-.5),v=p.d*t*(j/18-.5),x=tx*L+X+u*C+v*S,z=tz*L+Z-u*S+v*C,it=Math.floor(x/L),jt=Math.floor(z/L);
  const y=owners(16,it,jt,it===tx&&jt===tz?a:null)(x,z);sides.add(it+','+jt);gap=Math.max(gap,Y+h*p.y-y);
 }
 assert.equal(p.y,0);
 assert.equal(sides.size,2);
 assert(gap>1.5,{id,gap});
 console.log(JSON.stringify({id,segments:16,remainingGuardedGapM:gap,reason:'coarse terrain makes the support too tall'}));
});
test('held-out shallow cross-seam frontage remains byte-equivalent to the unmodified portable prototype',()=>{
 const [tx,tz,id]=[53,29,'local-ns-9-223-0'],a=open(buildTile(w,tx,tz).bytes),b=mesh(a,id),p=toe(b.xyz),[X,Y,Z]=b.n.translation,[s,h,t]=b.n.scale;
 const f=w.tileAt(tx,tz).features.find(q=>q.id===id),C=Math.cos(f.rotation),S=Math.sin(f.rotation),sides=new Set();let gap=0;
 for(let j=0;j<=15;j++)for(let i=0;i<=15;i++){
  const u=p.w*s*(i/15-.5),v=p.d*t*(j/15-.5),x=tx*L+X+u*C+v*S,z=tz*L+Z-u*S+v*C,it=Math.floor(x/L),jt=Math.floor(z/L);
  const y=owners(32,it,jt,it===tx&&jt===tz?a:null)(x,z);
  sides.add(it+','+jt);gap=Math.max(gap,Y+h*p.y-y);
 }
 assert.equal(sides.size,2);
 assert.equal(p.y,0);
 assert(gap>.001&&gap<.008);
 const untouched=a.g.meshes.find(q=>q.name==='house').primitives[0];
 assert.deepEqual(b.p,untouched);
});
