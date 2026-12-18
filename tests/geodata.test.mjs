import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync,spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {clipLine,prepare,origin,toGeo,toLocal,overpassQuery,width,depth} from '../tools/prepare-geodata.mjs';

const cli=fileURLToPath(new URL('../tools/prepare-geodata.mjs',import.meta.url));
const mk=(id,tags,coords)=>({type:'way',id,tags,geometry:coords.map(p=>toGeo(...p))});
const coords=(a,b,c,d)=>[[a,b],[c,b],[c,d],[a,d],[a,b]];
const fixture=elements=>prepare(JSON.stringify({elements}),{source:'synthetic-fixture'});
const area=feat=>feat.triangles.reduce((s,tri)=>{
  const [a,b,c]=tri.map(i=>feat.vertices[i]);
  const cross=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  assert.ok(cross<0,'outward (+Y) normal');return s-cross/2;
},0);
const approx=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<=tol,'expected '+a+' ~ '+b);
test('14 km x 10 km in local meters, X east and Z south about the exact supplied center',()=>{
  assert.deepEqual(toLocal(origin.lat,origin.lon),[7000,5000]);
  for(const [x,z] of [[0,0],[width,0],[0,depth],[width,depth],[13.2,297.11]]){
    const g=toGeo(x,z),p=toLocal(g.lat,g.lon);approx(p[0],x);approx(p[1],z);
  }
  assert.ok(toGeo(width,0).lon>origin.lon);assert.ok(toGeo(width,0).lat>origin.lat);assert.equal(width*depth,140_000_000);
});
test('segment clip splits outside excursions, includes touch crossings but not zero-length geometry',()=>{
  const line=[[-10,10],[50,10],[width+10,10],[width+10,20],[50,20],[-10,20]];
  assert.deepEqual(clipLine(line),[[[0,10],[50,10],[width,10]],[[width,20],[50,20],[0,20]]]);
  assert.deepEqual(clipLine([[-10,10],[-10,0],[0,0],[-1,-100]]),[]);
  assert.deepEqual(clipLine([[0,0],[0,0],[0,depth]]),[[[0,0],[0,depth]]]);
  const f=fixture([mk(1,{highway:'path'},line),mk(2,{highway:'track'},[[-10,-100],[width,-100]])]);
  assert.equal(f.counts.road,1);assert.equal(f.features[0].lines.length,2);assert.equal(f.skipped.outsideOrDegenerate,1);
});
test('concave pond entering footprint twice stays disconnected; correct area and no outside filler bridge',()=>{
  // Connected above (north of) the domain, with only two disjoint fingers entering it.
  const ring=[[0,-80],[100,-80],[100,100],[80,100],[80,-10],[20,-10],[20,100],[0,100],[0,-80]];
  const f=fixture([mk(8,{natural:'water'},ring)]).features[0];
  approx(area(f),4000,0.08);
  for(const t of f.triangles){const points=t.map(i=>f.vertices[i]);const xs=points.map(p=>p[0]);assert.ok(Math.max(...xs)<=20.001||Math.min(...xs)>=79.999);}
  assert.ok(f.vertices.every(([x,z])=>x>=0&&x<=100&&z>=0&&z<=100));
});
test('stitched multi-outer riverbank, reversed member, hole; no duplicate member fill',()=>{
  const outer=coords(-10,0,100,100),inner=coords(30,30,70,70),outer2=coords(110,0,120,10);
  const w1=mk(11,{natural:'water'},outer.slice(0,3)), w2=mk(12,{},[outer[0],outer[3],outer[2]]),
    w3=mk(13,{},inner),w4=mk(14,{},outer2);
  const members=[[13,'inner'],[12,'outer'],[14,'outer'],[11,'outer']].map(([ref,role])=>({type:'way',role,ref}));
  const rel={type:'relation',id:99,tags:{type:'multipolygon',natural:'water'},members};
  const f=fixture([rel,w4,w1,w3,w2]);
  assert.deepEqual(f.diagnostics,[]);assert.equal(f.features.length,1);assert.equal(f.skipped.suppliedByRelation,1);
  assert.equal(f.features[0].sourceId,'relation/99');assert.deepEqual(f.features[0].sourceWayIds,[11,12,13,14]);approx(area(f.features[0]),8500,0.12);
});
test('partial input fails safely: null geometry, unresolved refs, open rings, invalid multipolygon, no invented water fill',()=>{
  const members=[{type:'way',ref:15,role:'outer'},{type:'way',ref:999,role:'inner'}];
  const f=fixture([mk(15,{natural:'water'},coords(0,0,10,10)),{type:'relation',id:8,tags:{type:'multipolygon',natural:'water'},members},
    {type:'way',id:1,tags:{waterway:'stream'},geometry:[toGeo(0,0),null,toGeo(10,10)]},
    {type:'way',id:2,tags:{highway:'path'},nodes:[999,32]},mk(3,{building:'yes'},[[0,0],[10,0],[10,10]]),
    mk(4,{area:'yes',highway:'pedestrian'},coords(10,10,20,20)),mk(5,{waterway:'dam'},[[0,0],[10,10]])]);
  assert.equal(f.features.length,0);assert.equal(f.diagnostics.length,4);assert.equal(f.skipped.suppliedByRelation,1);
  assert.throws(()=>prepare('{"elements":[],"remark":"runtime error: timed out"}'),/incomplete/);
  assert.throws(()=>fixture([mk(1,{},[]),mk(1,{},[])]),/Duplicate/);
});
test('node refs work; road tags, source id and version kept; synthetic is not credited to OSM',()=>{
  const an={...toGeo(100,100),id:1,type:'node'},bn={...toGeo(110,120),id:2,type:'node'};
  const w={type:'way',id:1,nodes:[1,2],version:3,tags:{highway:'residential',bridge:'yes',source:'unrelated',name:'unneeded',tunnel:'no'}};
  const f=fixture([an,bn,w]);assert.deepEqual(f.features[0].lines,[[[100,100],[110,120]]]);assert.equal(f.features[0].osmVersion,3);
  assert.deepEqual(f.features[0].tags,{bridge:'yes',highway:'residential',tunnel:'no'});assert.equal(f.attribution,null);assert.equal(f.features[0].osmUrl,undefined);
  const a=prepare(JSON.stringify({elements:[w,bn,an]}));assert.equal(a.features[0].osmUrl,'https://www.openstreetmap.org/way/1');
  assert.equal(a.attribution.databaseLicence,'ODbL 1.0');
});
test('clip/triangulate 80 deterministic rectangles straddling the box (within millimetre rounding)',()=>{
  let state=16;function rand(){state=(Math.imul(1664525,state)+1013904223)>>>0;return state/2**32;}
  for(let i=0;i<80;i++){
    const a=Math.floor(rand()*16000-1000),b=Math.floor(rand()*12000-1000),c=a+10+Math.floor(rand()*2000),d=b+10+Math.floor(rand()*2000);
    const expected=Math.max(0,Math.min(c,width)-Math.max(a,0))*Math.max(0,Math.min(d,depth)-Math.max(b,0));
    const out=fixture([mk(1,{building:'yes'},coords(a,b,c,d))]);
    assert.deepEqual(out.diagnostics,[]);assert.equal(out.features.length,expected?1:0);
    if(expected){const f=out.features[0];approx(area(f),expected,4);assert.ok(f.vertices.every(([x,z])=>x>=0&&z>=0&&x<=width&&z<=depth));}
  }
});
test('CLI writes repeatable bytes, includes exact source hash, rejects partial data, unpinned archive and accidental overwrite',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'vilgeo-test-'));
  try{
    const a=join(dir,'in.json'),b=join(dir,'out.json');
    await writeFile(a,JSON.stringify({elements:[mk(71,{waterway:'canal'},[[10,20],[30,45]])]}));
    const args=[cli,'--input',a,'--output',b,'--source','synthetic-fixture'];
    execFileSync(process.execPath,args);const first=await readFile(b,'utf8');
    execFileSync(process.execPath,args);assert.equal(await readFile(b,'utf8'),first);assert.equal(JSON.parse(first).source.inputSha256.length,64);
    assert.notEqual(spawnSync(process.execPath,[cli,'--input',a,'--output',b,'--format','kadamtala-archive']).status,0);
    assert.notEqual(spawnSync(process.execPath,[cli,'--input',a,'--output',a]).status,0);
    await writeFile(a,JSON.stringify({elements:[],remark:'partial result'}));assert.notEqual(spawnSync(process.execPath,args).status,0);
    assert.equal(await readFile(b,'utf8'),first);
    const q=execFileSync(process.execPath,[cli,'--query','--with-buildings'],{encoding:'utf8'});assert.match(q,/way\["building"\]/);assert.ok(overpassQuery().includes('out geom;'));
  }finally{await rm(dir,{recursive:true,force:true});}
});
test('bundled public ODbL center can be regenerated byte-for-byte offline; separate from synthetic fixtures',async()=>{
  const rawUrl=new URL('../data/osm/source-map.js.txt',import.meta.url),mapUrl=new URL('../data/osm/kadamtala-centre.json',import.meta.url);
  const [raw,map]=await Promise.all([readFile(rawUrl),readFile(mapUrl,'utf8')]);
  const x=prepare(raw,{format:'kadamtala-archive'});assert.equal(JSON.stringify(x)+'\n',map);
  assert.deepEqual(x.counts,{'road':6,'water-line':4,'water-area':8,'building-footprint':270});
  assert.equal(x.features.filter(f=>f.kind==='road').reduce((n,f)=>n+f.lines.length,0),7);
  assert.equal(x.diagnostics.length,0);assert.equal(x.source.archivedExtract.gitBlob,'e532568c745479a6dada81c11961d74a3590abed');assert.equal(x.attribution.databaseLicence,'ODbL 1.0');
  for(const f of x.features){if(f.triangles)assert.ok(area(f)>0);assert.match(f.osmUrl,/^https:\/\/www\.openstreetmap\.org\/way\/[1-9][0-9]*$/);}
});
