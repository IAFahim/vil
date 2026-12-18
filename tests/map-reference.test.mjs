import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {REFERENCE_ATTRIBUTION,REFERENCE_LEGEND,REFERENCE_MESSAGES,validateMapReference,loadMapReference,
  fitMapReferenceViewport,drawMapReference,describeMapReference} from '../src/map-reference.mjs';

const archive=JSON.parse(readFileSync(new URL('../data/osm/kadamtala-centre.json',import.meta.url),'utf8'));
const clone=()=>structuredClone(archive);
const near=(a,b,eps=1e-8)=>assert.ok(Math.abs(a-b)<eps,a+' != '+b);
const byKind=(layer,k)=>layer.groups[k];
function mockContext(){
  const commands=[],paints=[];let lineDash=[],path=[];
  const context={commands,paints,setLineDash(v){lineDash=v;},beginPath(){path=[];},
    rect(...v){path.push(['rect',...v]);},clip(){commands.push(['clip',...path]);},
    moveTo(...v){path.push(['M',...v]);},lineTo(...v){path.push(['L',...v]);},closePath(){path.push(['Z']);},
    save(){commands.push(['save']);},restore(){commands.push(['restore']);},
    fill(){paints.push({kind:'fill',style:this.fillStyle,path});},
    stroke(){paints.push({kind:'stroke',style:this.strokeStyle,dash:lineDash,path});}
  };return context;
}
test('validates separately licensed real center, reports actual quantized extent, snapshots positions',()=>{
  const src=clone(),layer=validateMapReference(src);
  assert.deepEqual(layer.bounds,[6364.084,4350.207,7715.817,5578.243]);assert.equal(layer.count,288);
  assert.deepEqual(layer.counts,{'water-area':8,'water-line':4,'building-footprint':270,road:6});
  assert.equal(byKind(layer,'road').flatMap(f=>f.lines).length,7);
  const first=byKind(layer,'road')[0].lines[0][0][0];src.features.find(f=>f.kind==='road').lines[0][0][0]=0;
  assert.equal(byKind(layer,'road')[0].lines[0][0][0],first);
});
test('rejects wrong schema, wrong world extent/axes/center, source/credit mistakes, bad geometry and mismatched counts',()=>{
  const edits=[
    j=>j.schema='vil.geodata/2',
    j=>j.coordinateSpace.box[2]=14001,
    j=>j.coordinateSpace.centre.lon=0,
    j=>j.coordinateSpace.centreXZ[1]=7000,
    j=>j.coordinateSpace.axes='Y south; Z up',
    j=>j.coordinateSpace.units='feet',
    j=>j.source.kind='synthetic-fixture',
    j=>j.attribution.copyright='https://example.com/not-a-license',
    j=>j.features[0].lines[0][0]=[-1,2300],
    j=>j.features[0].lines[0][0]=[3000,Infinity],
    j=>j.features[0].kind='gravel',
    j=>j.features[0].id=j.features[1].id,
    j=>j.features.push(j.features[0]),
    j=>j.features.find(f=>f.triangles).triangles[0]=[0,1,99_999],
    j=>j.features.find(f=>f.triangles).triangles[0].reverse(),
    j=>j.counts.road=100
  ];
  for(const edit of edits){const j=clone();edit(j);assert.throws(()=>validateMapReference(j),/Invalid Kadamtala/);}
});
test('load uses the exact bundled subpath, no credentials or cross-origin redirects, and returns readable fallback states',async()=>{
  let requests=0;
  const signal=new AbortController().signal;
  const ready=await loadMapReference({signal,fetchImpl:async (url,opts)=>{
    requests++;
    assert.ok(url.endsWith('/data/osm/kadamtala-centre.json'));
    assert.deepEqual(opts,{mode:'same-origin',credentials:'omit',redirect:'error',signal});
    return {ok:true,json:async()=>archive};
  }});
  assert.equal(requests,1);assert.equal(ready.status,'ready');assert.equal(ready.layer.count,288);
  assert.match(ready.message,/270 building footprints/);assert.match(ready.message,/not a survey or the playable terrain/);
  const empty=clone();empty.features=[];for(const k of Object.keys(empty.counts))empty.counts[k]=0;
  const check=async (r,status)=>assert.deepEqual(await loadMapReference({fetchImpl:async()=>r}),{status,message:REFERENCE_MESSAGES[status]});
  await check({ok:true,json:async()=>empty},'empty');
  await check({ok:false,status:404},'unavailable');
  await check({ok:true,json:async()=>({})},'unavailable');
  assert.equal((await loadMapReference({fetchImpl:async()=>{throw new Error('offline');}})).status,'unavailable');
  const stop=new AbortController();stop.abort();let abortedRequests=0;
  assert.equal((await loadMapReference({signal:stop.signal,fetchImpl:()=>{abortedRequests++;}})).status,'aborted');
  assert.equal(abortedRequests,0);
  const stopDuring=new AbortController();
  assert.equal((await loadMapReference({signal:stopDuring.signal,fetchImpl:async()=>{stopDuring.abort();return {ok:true,json:async()=>archive};}})).status,'aborted');
});
test('exact pin at view center, uniform scale, fit-in-margin, inversion including offset and zoom',()=>{
  const layer=validateMapReference(archive);
  const a=fitMapReferenceViewport(layer,{x:8,y:10,width:560,height:400,padding:20});
  assert.deepEqual(a.project(7000,5000),[288,210]);assert.deepEqual(a.unproject(288,210),[7000,5000]);
  for(const [x,z] of [[7000,5000],[layer.bounds[0],layer.bounds[1]],[layer.bounds[2],layer.bounds[3]]]){
    const [u,v]=a.project(x,z),back=a.unproject(u,v);
    assert.ok(u>=28&&u<=548&&v>=30&&v<=390);near(back[0],x);near(back[1],z);
  }
  const [u,v]=a.project(7100,5100);near(u-288,v-210);
  assert.equal(a.unproject(7,20),null);assert.equal(a.unproject(10,411),null);
  const b=fitMapReferenceViewport(layer,{width:560,height:400,centre:[7001,5001],zoom:2});
  assert.deepEqual(b.project(7001,5001),[280,200]);near(a.metresPerPixel/b.metresPerPixel,2,0.01);
  assert.ok(b.focus[2]-b.focus[0] < a.focus[2]-a.focus[0]);
  assert.equal(fitMapReferenceViewport({bounds:null},{width:100,height:100}),null);
  assert.throws(()=>fitMapReferenceViewport(layer,{width:100,height:100,zoom:0}),/Invalid/);
});
test('draw uses caller projection, sets a pixel clip before using unique symbols, and preserves the base canvas',()=>{
  const layer=validateMapReference(archive),ctx=mockContext();
  const base=fitMapReferenceViewport(layer,{x:8,y:10,width:560,height:400});
  const view={...base,project:(x,z)=>base.project(x,z).map(v=>v+1)};
  assert.equal(drawMapReference(ctx,layer,view),288);
  assert.deepEqual(ctx.commands,[['save'],['clip',['rect',8,10,560,400]],['restore']]);
  assert.deepEqual(ctx.paints.map(p=>p.style),REFERENCE_LEGEND.map(p=>p.color));
  assert.deepEqual(ctx.paints.map(p=>p.kind),['fill','stroke','fill','stroke']);
  assert.deepEqual(ctx.paints.at(-1).dash,[6,3]);
  let paths=0;for(const op of ctx.paints.at(-1).path)if(op[0]==='M')paths++;
  assert.equal(paths,7);
  const a=byKind(layer,'road')[0].lines[0][0];assert.deepEqual(ctx.paints.at(-1).path[0],['M',...view.project(...a)]);
});
test('zoom draw clips physical streets and can skip a disjoint world focus without any draw',()=>{
  const layer=validateMapReference(archive),ctx=mockContext();
  const view=fitMapReferenceViewport(layer,{width:560,height:400,zoom:4});
  const n=drawMapReference(ctx,layer,view);
  assert.ok(n>0&&n<layer.count);assert.equal(ctx.commands[1][0],'clip');
  assert.ok(ctx.paints.some(p=>p.path.some(([op,x,y])=>op!=='Z'&&(x<0||x>560||y<0||y>400))),'clip actually cuts crossing geometry');
  const outside=mockContext();assert.equal(drawMapReference(outside,layer,{...view,focus:[0,0,100,100]}),0);
  assert.deepEqual(outside.commands,[]);
  assert.equal(drawMapReference(outside,null,null),0);
});
test('fallback and map status can be presented via a polite live region without announcing unchanged frames',()=>{
  const attrs={},updates=[];
  const node={setAttribute(k,v){attrs[k]=v;},set textContent(value){updates.push(value);},get textContent(){return updates.at(-1)??'';}};
  describeMapReference(node,{status:'loading'});describeMapReference(node,{status:'unavailable'});
  describeMapReference(node,{status:'ready',message:'Mapped'},0);
  describeMapReference(node,{status:'ready',message:'Mapped'},0);
  assert.deepEqual(attrs,{role:'status','aria-live':'polite','aria-atomic':'true'});
  assert.deepEqual(updates,[REFERENCE_MESSAGES.loading,REFERENCE_MESSAGES.unavailable,REFERENCE_MESSAGES.outside]);
  assert.equal(REFERENCE_ATTRIBUTION.credit,'© OpenStreetMap contributors');
});
