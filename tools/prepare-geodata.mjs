#!/usr/bin/env node
import {createHash} from 'node:crypto';
import {readFile, writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {ShapeUtils, Vector2} from '../vendor/three-0.180.0/build/three.core.min.js';

export const width=14000, depth=10000;
export const origin=Object.freeze({lat:22.620649497590605,lon:89.95863529653963});
const deg=Math.PI/180, f=1/298.257223563, e2=f*(2-f), k=1-e2*Math.sin(origin.lat*deg)**2;
const east=6378137/Math.sqrt(k)*Math.cos(origin.lat*deg)*deg;
const north=6378137*(1-e2)/k**1.5*deg;

export const toLocal=(lat,lon)=>[width/2+(lon-origin.lon)*east,depth/2-(lat-origin.lat)*north];
export const toGeo=(x,z)=>({lat:origin.lat+(depth/2-z)/north,lon:origin.lon+(x-width/2)/east});
const sw=toGeo(0,depth), ne=toGeo(width,0);
export const bounds=Object.freeze({south:sw.lat,west:sw.lon,north:ne.lat,east:ne.lon});
const padded=[Math.floor(sw.lat*1e7)/1e7,Math.floor(sw.lon*1e7)/1e7,Math.ceil(ne.lat*1e7)/1e7,Math.ceil(ne.lon*1e7)/1e7].map(v=>v.toFixed(7)).join(',');
export function overpassQuery(){
  return '[out:json][timeout:30];\n(\n'+[
    'way["highway"]','way["waterway"~"^(river|stream|canal|ditch|drain|tidal_channel|wadi|riverbank)$"]',
    'way["natural"="water"]','relation["type"="multipolygon"]["natural"="water"]','relation["type"="multipolygon"]["waterway"="riverbank"]'
  ].map(f=>'  '+f+'('+padded+');').join('\n')+'\n);\nout geom;\n';
}

const eps=1e-7, snap=n=>Math.round(n*1000)/1000;
const equal=(a,b)=>Math.abs(a[0]-b[0])<eps&&Math.abs(a[1]-b[1])<eps;
const saneGeo=p=>p&&typeof p.lat==='number'&&Number.isFinite(p.lat)&&Math.abs(p.lat)<=90&&
  typeof p.lon==='number'&&Number.isFinite(p.lon)&&Math.abs(p.lon)<=180;
const inside=p=>p[0]>=0&&p[0]<=width&&p[1]>=0&&p[1]<=depth;
const packed=p=>[snap(Math.min(width,Math.max(0,p[0]))),snap(Math.min(depth,Math.max(0,p[1])))];
const cleaned=points=>points.filter((p,i)=>!i||!equal(p,points[i-1]));
const withoutClose=ps=>ps.length>1&&equal(ps[0],ps.at(-1))?ps.slice(0,-1):ps;
function clipSegment(a,b){
  let enter=0,exit=1; const dx=b[0]-a[0],dz=b[1]-a[1];
  for(const [p,q] of [[-dx,a[0]],[dx,width-a[0]],[-dz,a[1]],[dz,depth-a[1]]]){
    if(p===0){if(q<0)return null;continue;}
    const t=q/p;if(p<0){if(t>exit)return null;enter=Math.max(enter,t);}else{if(t<enter)return null;exit=Math.min(exit,t);}
  }
  const s=packed([a[0]+enter*dx,a[1]+enter*dz]),e=packed([a[0]+exit*dx,a[1]+exit*dz]);
  return equal(s,e)?null:[s,e];
}
export function clipLine(pts){
  const runs=[];let run=null;
  for(let i=1;i<pts.length;i++){
    const a=pts[i-1],b=pts[i];if(equal(a,b))continue;
    const seg=clipSegment(a,b);
    if(!seg){run=null;continue;}
    if(run&&inside(a)&&equal(run.at(-1),seg[0]))run.push(seg[1]);
    else{run=seg;runs.push(run);}
    if(!inside(b))run=null;
  }
  return runs;
}

const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
const signedArea=ring=>ring.reduce((v,p,i)=>v+(p[0]-ring[0][0])*(ring[(i+1)%ring.length][1]-ring[0][1])-(p[1]-ring[0][1])*(ring[(i+1)%ring.length][0]-ring[0][0]),0)/2;
const onSegment=(p,a,b)=>Math.abs(cross(a,b,p))<eps&&Math.min(a[0],b[0])-eps<=p[0]&&Math.max(a[0],b[0])+eps>=p[0]&&Math.min(a[1],b[1])-eps<=p[1]&&Math.max(a[1],b[1])+eps>=p[1];
function covers(ring,p){
  let yes=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const a=ring[i],b=ring[j];if(onSegment(p,a,b))return true;
    if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])yes=!yes;
  }return yes;
}
function clipTriangle(tri){
  // Clip each convex ear independently, never draw a bridge between disjoint areas.
  let poly=tri;
  for(const [axis,edge,sign] of [[0,0,1],[0,width,-1],[1,0,1],[1,depth,-1]]){
    if(!poly.length)break;const out=[];
    for(let i=0;i<poly.length;i++){
      const a=poly[(i+poly.length-1)%poly.length],b=poly[i],ai=(a[axis]-edge)*sign>=0,bi=(b[axis]-edge)*sign>=0;
      if(ai!==bi){const t=(edge-a[axis])/(b[axis]-a[axis]);const p=[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])];p[axis]=edge;out.push(p);}
      if(bi)out.push(b);
    }poly=out;
  }return withoutClose(cleaned(poly.map(packed)));
}
const pKey=p=>p.join(',');
function meshFor(outers,inners){
  if(!outers.length)return null;
  const groups=outers.map(outer=>({outer,area:Math.abs(signedArea(outer)),holes:[]}));
  for(const hole of inners){
    let host=null;for(const g of groups)if((!host||g.area<host.area)&&hole.every(p=>covers(g.outer,p)))host=g;
    if(!host)return null;host.holes.push(hole);
  }
  const vertices=[],triangles=[],indices=new Map();
  const index=p=>{const key=pKey(p);if(!indices.has(key)){indices.set(key,vertices.length);vertices.push(p);}return indices.get(key);};
  for(const {outer,area,holes} of groups){
    const expected=area-holes.reduce((s,h)=>s+Math.abs(signedArea(h)),0);
    if(!(expected>eps))return null;
    const v=ring=>ring.map(p=>new Vector2(...p)),faces=ShapeUtils.triangulateShape(v(outer),holes.map(v));
    const pts=[...outer,...holes.flat()];let total=0;
    for(const face of faces){const tri=face.map(i=>pts[i]);total+=Math.abs(cross(...tri))/2;
      const poly=clipTriangle(tri);
      for(let i=1;i+1<poly.length;i++){const [a,b,c]=[poly[0],poly[i],poly[i+1]],turn=cross(a,b,c);if(Math.abs(turn)<eps)continue;
        // [x,0,z] is Y-up. A negative XZ cross yields a +Y top face.
        triangles.push(turn<0?[index(a),index(b),index(c)]:[index(a),index(c),index(b)]);}
    }
    if(Math.abs(total-expected)>Math.max(0.001,expected*1e-7))return null;
  }
  return {vertices,triangles};
}

function stitch(lines){
  const done=[],open=[];
  for(const raw of lines){const pts=cleaned(raw);if(pts.length<2)return null;
    if(equal(pts[0],pts.at(-1))){if(pts.length<4)return null;done.push(withoutClose(pts));}else open.push(pts);}
  const ends=new Map();for(const [i,l] of open.entries())for(const k of [pKey(l[0]),pKey(l.at(-1))]){
    if(!ends.has(k))ends.set(k,[]);ends.get(k).push(i);}
  if([...ends.values()].some(ids=>ids.length!==2))return null;
  const used=new Set();
  for(let i=0;i<open.length;i++){if(used.has(i))continue;used.add(i);const ring=[...open[i]];
    while(!equal(ring[0],ring.at(-1))){
      const idx=ends.get(pKey(ring.at(-1)))?.find(j=>!used.has(j));if(idx===undefined)return null;used.add(idx);
      const arr=open[idx],next=equal(ring.at(-1),arr[0])?arr:[...arr].reverse();
      for(let k=1;k<next.length;k++)ring.push(next[k]);
    }
    if(ring.length<4)return null;done.push(withoutClose(ring));
  }return done;
}

const archived={
  repository:'https://github.com/IAFahim/village.bd.pirojpur',commit:'ad708a8055dacc110039392d3dc8794b2a85b59d',path:'map.js',
  gitBlob:'e532568c745479a6dada81c11961d74a3590abed',sha256:'7e331c1305dce44a72b395735358bd4a3783a9f66e2106c92b616429266b26e8',
  extractDate:'2026-12-15',originalXmlSha256:'9061afbe60475daaf5cfe34420ad2e722bc0b77ddfa116050a27e25fe66ddc49',
  originalExtract:'https://api.openstreetmap.org/api/0.6/map?bbox=89.9528,22.6155,89.9644,22.6258'
};
const keptTags=new Set(['area','highway','waterway','water','natural','building','building:levels','min_height','height','access','surface','bridge','tunnel','covered','layer','junction','ford','foot','oneway','intermittent','width','construction','seasonal']);
function disposition(t={}){
  const roles=[];
  if(t.highway&&t.area!=='yes')roles.push('road');
  if(['river','stream','canal','ditch','drain','tidal_channel','wadi'].includes(t.waterway)&&t.area!=='yes')roles.push('water-line');
  if(t.natural==='water'||t.waterway==='riverbank')roles.push('water-area');
  if(t.building&&t.building!=='no')roles.push('building-footprint');
  return roles;
}
const sortId=(a,b)=>a.id-b.id || (a.type<b.type?-1:a.type>b.type?1:0);
const digest=b=>createHash('sha256').update(b).digest('hex');
function unpackArchive(bytes){
  if(digest(bytes)!==archived.sha256)throw new Error('Archived source checksum mismatch. Use the pinned map.js; do not execute an input script.');
  const match=/^const mapData=([\s\S]+);\s*$/.exec(bytes.toString('utf8'));if(!match)throw new Error('Invalid archive wrapper.');
  const parsed=JSON.parse(match[1]),byId=new Map();
  for(const role of ['road','canal','water','building'])for(const [id,tags,path] of parsed[role]){
    const key=Number(id);const feat=byId.get(key)||{type:'way',id:key,tags,_paths:[]};byId.set(key,feat);
    feat._paths.push(path.map(([x,z])=>({lat:origin.lat-z/110740,lon:origin.lon+x/102780})));
  }return {elements:[...byId.values()]};
}
function toolLicence(source){return source==='synthetic-fixture'?null:{
  credit:'© OpenStreetMap contributors',copyright:'https://www.openstreetmap.org/copyright',
  databaseLicence:'ODbL 1.0',licenceUrl:'https://opendatacommons.org/licenses/odbl/1-0/'
};}
export function prepare(bytes,{format='overpass',source='openstreetmap'}={}){
  if(!['overpass','kadamtala-archive'].includes(format)||!['openstreetmap','synthetic-fixture'].includes(source))throw new Error('Unknown format or source type.');
  if(format==='kadamtala-archive'&&source!=='openstreetmap')throw new Error('The pinned archive is attributed OpenStreetMap data, not a fixture.');
  bytes=Buffer.isBuffer(bytes)?bytes:Buffer.from(bytes);
  const data=format==='kadamtala-archive'?unpackArchive(bytes):JSON.parse(bytes.toString('utf8'));
  if(typeof data.remark==='string'&&data.remark.trim())throw new Error('Overpass returned a remark (possible incomplete result): '+data.remark.slice(0,200));
  if(!Array.isArray(data.elements))throw new Error('Expected an Overpass JSON elements array.');
  const ids=new Set();for(const el of data.elements){
    if(!el||!['node','way','relation'].includes(el.type)||!Number.isSafeInteger(el.id)||el.id<=0)throw new Error('Invalid element type/id.');
    const key=el.type+'/'+el.id;if(ids.has(key))throw new Error('Duplicate '+key);ids.add(key);
  }
  const nodes=new Map(data.elements.filter(e=>e.type==='node').map(e=>[e.id,e]));
  const ways=new Map(data.elements.filter(e=>e.type==='way').map(e=>[e.id,e]));
  function coordinates(el){
    const g=el.geometry||el.nodes?.map(id=>nodes.get(id));if(!Array.isArray(g)||g.length<2||!g.every(saneGeo))return null;
    return cleaned(g.map(p=>toLocal(p.lat,p.lon)));
  }
  const diagnostics=[],features=[],suppressed=new Set(),skipped={unclassified:0,outsideOrDegenerate:0,suppliedByRelation:0};
  const problem=(el,reason)=>diagnostics.push({sourceId:el.type+'/'+el.id,reason});
  function add(el,kind,shape,memberWayIds){
    const sourceId=el.type+'/'+el.id,tags=Object.fromEntries(Object.entries(el.tags||{}).filter(e=>keptTags.has(e[0])).sort(([a],[b])=>a<b?-1:a>b?1:0));
    const rec={id:sourceId+':'+kind,sourceId,kind,tags,...shape};
    if(source==='openstreetmap')rec.osmUrl='https://www.openstreetmap.org/'+sourceId;
    if(Number.isSafeInteger(el.version))rec.osmVersion=el.version;
    if(memberWayIds)rec.sourceWayIds=Array.from(new Set(memberWayIds)).sort((a,b)=>a-b);
    features.push(rec);
  }
  for(const el of data.elements.filter(e=>e.type==='relation').sort(sortId)){
    const classes=disposition(el.tags).filter(k=>k==='water-area'||k==='building-footprint');
    if(!classes.length||el.tags?.type!=='multipolygon'){skipped.unclassified++;continue;}
    const seg={outer:[],inner:[]},refs=[];let bad=false;
    // An incomplete relation could contain an island; never fill its tagged outer way independently.
    for(const m of el.members||[])if(m.type==='way'&&(!m.role||m.role==='outer'||m.role==='inner')&&Number.isSafeInteger(m.ref))
      for(const k of classes)suppressed.add(m.ref+':'+k);
    for(const m of el.members||[]){
      // Optional label/other non-boundary members do not define geometry.
      if(m.role&&m.role!=='outer'&&m.role!=='inner')continue;
      if(m.type!=='way'||!Number.isSafeInteger(m.ref)){bad=true;break;}
      const c=coordinates(m)||coordinates(ways.get(m.ref)||{});if(!c){bad=true;break;}
      seg[m.role==='inner'?'inner':'outer'].push(c);refs.push(m.ref);
    }
    const outer=bad?null:stitch(seg.outer),inner=bad?null:stitch(seg.inner);
    const mesh=outer&&inner?meshFor(outer,inner):null;
    if(!mesh){problem(el,'incomplete-or-invalid-multipolygon');continue;}
    if(!mesh.triangles.length){skipped.outsideOrDegenerate++;continue;}
    for(const k of classes)add(el,k,mesh,refs);
  }
  for(const el of [...ways.values()].sort(sortId)){
    const kinds=disposition(el.tags);
    if(!kinds.length){skipped.unclassified++;continue;}
    const paths=format==='kadamtala-archive'?el._paths.map(geometry=>coordinates({geometry})): [coordinates(el)];
    if(paths.some(p=>!p||p.length<2)){problem(el,'incomplete-way-geometry');continue;}
    for(const k of kinds){
      if(suppressed.has(el.id+':'+k)){skipped.suppliedByRelation++;continue;}
      if(k==='road'||k==='water-line'){
        const lines=paths.flatMap(clipLine);if(lines.length)add(el,k,{lines});else skipped.outsideOrDegenerate++;
      }else{
        if(paths.length!==1||paths[0].length<4||!equal(paths[0][0],paths[0].at(-1))){problem(el,'area-way-is-not-one-closed-ring');continue;}
        const mesh=meshFor([withoutClose(paths[0])],[]);if(!mesh){problem(el,'invalid-area-triangulation');continue;}
        if(mesh.triangles.length)add(el,k,mesh);else skipped.outsideOrDegenerate++;
      }
    }
  }
  const cmp=(a,b)=>a<b?-1:a>b?1:0;
  features.sort((a,b)=>cmp(a.id,b.id));diagnostics.sort((a,b)=>cmp(a.sourceId,b.sourceId)||cmp(a.reason,b.reason));
  const counts=Object.fromEntries(['road','water-line','water-area','building-footprint'].map(k=>[k,features.filter(e=>e.kind===k).length]));
  const sourceInfo={kind:source,format,inputSha256:digest(bytes),timestampOsmBase:data.osm3s?.timestamp_osm_base||null};
  if(format==='kadamtala-archive')sourceInfo.archivedExtract=archived;
  return {schema:'vil.geodata/1',coordinateSpace:{units:'metre',axes:'X east; Y up (height absent); Z south',positionTuple:'[x,z]',
    box:[0,0,width,depth],centre:origin,centreXZ:[width/2,depth/2],geographicBounds:bounds,projection:'WGS84 equirectangular using curvature at the centre',
    metrePerDegreeLon:east,metrePerDegreeLat:north,outputRoundingMetres:0.001},
    source:sourceInfo,attribution:toolLicence(source),counts,skipped,diagnostics,features};
}
const help='Usage:\n  node tools/prepare-geodata.mjs --query [--with-buildings]\n  node tools/prepare-geodata.mjs --input PATH --output PATH [--format overpass|kadamtala-archive] [--source openstreetmap|synthetic-fixture]\n';
async function main(args){
  if(!args.length||args.includes('--help')){process.stdout.write(help);return;}
  if(args[0]==='--query'&&(args.length===1||(args.length===2&&args[1]==='--with-buildings'))){
    let q=overpassQuery();if(args.length===2)q=q.replace('\n);','\n  way["building"]('+padded+');\n  relation["type"="multipolygon"]["building"]('+padded+');\n);');
    process.stdout.write(q);return;
  }
  const opts={};for(let i=0;i<args.length;i+=2){
    const k=args[i];if(!['--input','--output','--source','--format'].includes(k)||!args[i+1]||args[i+1].startsWith('--')||Object.hasOwn(opts,k.slice(2)))throw new Error(help);
    opts[k.slice(2)]=args[i+1];
  }
  if(!opts.input||!opts.output)throw new Error(help);
  if(resolve(opts.input)===resolve(opts.output))throw new Error('Input and output must be different paths.');
  const out=prepare(await readFile(opts.input),opts);await writeFile(opts.output,JSON.stringify(out)+'\n');
  process.stdout.write(JSON.stringify({counts:out.counts,diagnostics:out.diagnostics.length,inputSha256:out.source.inputSha256})+'\n');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main(process.argv.slice(2)).catch(e=>{console.error(e.message);process.exitCode=1;});
