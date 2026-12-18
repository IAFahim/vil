export const REFERENCE_ATTRIBUTION=Object.freeze({
  credit:'© OpenStreetMap contributors',
  copyright:'https://www.openstreetmap.org/copyright',
  databaseLicence:'ODbL 1.0',
  licenceUrl:'https://opendatacommons.org/licenses/odbl/1-0/'
});
export const REFERENCE_LEGEND=Object.freeze([
  Object.freeze({kind:'water-area',label:'Mapped water areas',color:'#5a93b4',form:'area'}),
  Object.freeze({kind:'water-line',label:'Mapped waterways',color:'#91e0ee',form:'line'}),
  Object.freeze({kind:'building-footprint',label:'Mapped footprint (no height)',color:'#cca8e3',form:'area'}),
  Object.freeze({kind:'road',label:'Mapped road centerline',color:'#ffcf80',form:'dashed'})
]);
export const REFERENCE_MESSAGES=Object.freeze({
  loading:'Loading the mapped center…',
  empty:'No mapped features are available in this extract. The regional game atlas is still available.',
  unavailable:'The mapped center couldn’t be loaded. The regional game atlas is still available.',
  outside:'No mapped features in this view. Zoom out or return to the center.',
  aborted:''
});
const kinds=REFERENCE_LEGEND.map(v=>v.kind), world=[0,0,14000,10000], pin=[7000,5000];
const asset=new URL('../data/osm/kadamtala-centre.json',import.meta.url);
const finite=n=>typeof n==='number'&&Number.isFinite(n);
const matches=(value,expected)=>Array.isArray(value)&&value.length===expected.length&&value.every((v,i)=>v===expected[i]);
const inRange=(p,b)=>p[0]>=b[0]&&p[1]>=b[1]&&p[0]<=b[2]&&p[1]<=b[3];
const within=(a,b)=>a[0]<=b[2]&&a[1]<=b[3]&&a[2]>=b[0]&&a[3]>=b[1];
const blank=()=>[Infinity,Infinity,-Infinity,-Infinity];
function extend(b,x,z){
  b[0]=Math.min(x,b[0]);b[1]=Math.min(z,b[1]);b[2]=Math.max(x,b[2]);b[3]=Math.max(z,b[3]);
}
const bad=()=>{throw new TypeError('Invalid Kadamtala map reference data.');};
const coordinate=p=>Array.isArray(p)&&p.length===2&&p.every(finite)&&inRange(p,world);

export function validateMapReference(data){
  const c=data?.coordinateSpace,a=data?.attribution;
  if(data?.schema!=='vil.geodata/1'||data.source?.kind!=='openstreetmap'||!Array.isArray(data.features)||
    c?.units!=='metre'||c.axes!=='X east; Y up (height absent); Z south'||c.positionTuple!=='[x,z]'||
    c.centre?.lat!==22.620649497590605||c.centre?.lon!==89.95863529653963||!matches(c.box,world)||!matches(c.centreXZ,pin)||
    Object.entries(REFERENCE_ATTRIBUTION).some(([k,v])=>a?.[k]!==v))bad();
  const groups=Object.fromEntries(kinds.map(k=>[k,[]])),bounds=blank(),seen=new Set();
  for(const f of data.features){
    const k=f?.kind,id=f?.sourceId;
    if(!kinds.includes(k)||typeof id!=='string'||!/^(way|relation)\/[1-9][0-9]*$/.test(id)||f.id!==id+':'+k||seen.has(f.id))bad();
    seen.add(f.id);
    const box=blank();
    function positions(points,min){
      if(!Array.isArray(points)||points.length<min)bad();
      return points.map(p=>{if(!coordinate(p))bad();extend(box,...p);return p.slice();});
    }
    let geometry;
    if(k==='road'||k==='water-line'){
      if(!Array.isArray(f.lines)||!f.lines.length)bad();
      geometry={lines:f.lines.map(line=>positions(line,2))};
    }else{
      const vertices=positions(f.vertices,3);
      if(!Array.isArray(f.triangles)||!f.triangles.length)bad();
      const triangles=f.triangles.map(t=>{
        if(!Array.isArray(t)||t.length!==3||!t.every(i=>Number.isInteger(i)&&i>=0&&i<vertices.length)||new Set(t).size!==3)bad();
        const [[ax,az],[bx,bz],[cx,cz]]=t.map(i=>vertices[i]);
        if(!((bx-ax)*(cz-az)-(bz-az)*(cx-ax)<0))bad();
        return t.slice();
      });
      geometry={vertices,triangles};
    }
    extend(bounds,box[0],box[1]);extend(bounds,box[2],box[3]);
    groups[k].push({bounds:box,...geometry});
  }
  const count=seen.size,counts=Object.fromEntries(kinds.map(k=>[k,groups[k].length]));
  if(kinds.some(k=>data.counts?.[k]!==counts[k]))bad();
  return {groups,bounds:count?bounds:null,count,counts};
}

export async function loadMapReference({signal,fetchImpl=globalThis.fetch}={}){
  try{
    if(signal?.aborted)return {status:'aborted',message:REFERENCE_MESSAGES.aborted};
    const response=await fetchImpl(asset.href,{mode:'same-origin',credentials:'omit',redirect:'error',signal});
    if(!response.ok)throw new Error('Map reference unavailable.');
    const layer=validateMapReference(await response.json());
    if(signal?.aborted)return {status:'aborted',message:REFERENCE_MESSAGES.aborted};
    if(!layer.count)return {status:'empty',message:REFERENCE_MESSAGES.empty};
    const summary=REFERENCE_LEGEND.map(({kind,label})=>layer.counts[kind]+' '+(kind==='road'?'mapped road ways':kind==='building-footprint'?'building footprints':label.toLowerCase())).join(', ');
    return {status:'ready',layer,message:'Mapped Kadamtala center only. '+summary+'. This is not a survey or the playable terrain.'};
  }catch{
    const status=signal?.aborted?'aborted':'unavailable';
    return {status,message:REFERENCE_MESSAGES[status]};
  }
}

export function describeMapReference(node,state,shown){
  if(!node)return;
  node.setAttribute('role','status');node.setAttribute('aria-live','polite');node.setAttribute('aria-atomic','true');
  const message=state?.status==='ready'&&shown===0?REFERENCE_MESSAGES.outside:
    state?.message??REFERENCE_MESSAGES[state?.status]??'';
  if(node.textContent!==message)node.textContent=message;
}

export function fitMapReferenceViewport(layer,{x=0,y=0,width,height,padding=20,zoom=1,centre=pin}={}){
  if(!layer?.bounds)return null;
  if(![x,y,width,height,padding,zoom].every(finite)||padding<0||width<=2*padding||height<=2*padding||zoom<=0||!coordinate(centre))
    throw new RangeError('Invalid mapped center viewport.');
  const [cx,cz]=centre,[x0,z0,x1,z1]=layer.bounds,px=x+width/2,py=y+height/2;
  const scale=zoom*Math.min((width/2-padding)/Math.max(1,cx-x0,x1-cx),(height/2-padding)/Math.max(1,cz-z0,z1-cz));
  if(!finite(scale)||scale<=0||!finite(1/scale))throw new RangeError('Invalid mapped center scale.');
  const project=(gx,gz)=>[px+(gx-cx)*scale,py+(gz-cz)*scale];
  const unproject=(u,v)=>{
    if(!finite(u)||!finite(v)||u<x||u>x+width||v<y||v>y+height)return null;
    const p=[cx+(u-px)/scale,cz+(v-py)/scale];return inRange(p,world)?p:null;
  };
  return {project,unproject,clip:{x,y,width,height},focus:[cx-width/2/scale,cz-height/2/scale,cx+width/2/scale,cz+height/2/scale],metresPerPixel:1/scale};
}

export function drawMapReference(ctx,layer,viewport){
  if(!layer?.bounds||!viewport)return 0;
  const {project,clip,focus}=viewport;
  if(typeof project!=='function'||!Array.isArray(focus)||focus.length!==4||!focus.every(finite)||focus[0]>focus[2]||focus[1]>focus[3]||
    ![clip?.x,clip?.y,clip?.width,clip?.height].every(finite)||clip.width<=0||clip.height<=0)
    throw new RangeError('Expected project(x,z), local focus bounds and a positive pixel clip rectangle.');
  if(!within(layer.bounds,focus))return 0;
  let shown=0;
  ctx.save();
  try{
    ctx.beginPath();ctx.rect(clip.x,clip.y,clip.width,clip.height);ctx.clip();
    ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';ctx.lineCap='round';ctx.lineJoin='round';
    const trace=points=>{for(let i=0;i<points.length;i++)ctx[i?'lineTo':'moveTo'](...points[i]);};
    for(const {kind,color,form} of REFERENCE_LEGEND){
      let count=0;ctx.beginPath();
      for(const feature of layer.groups[kind]){
        if(!within(feature.bounds,focus))continue;
        count++;
        if(form==='area'){
          const p=feature.vertices.map(([x,z])=>project(x,z));
          for(const t of feature.triangles){trace(t.map(i=>p[i]));ctx.closePath();}
        }else for(const line of feature.lines)trace(line.map(([x,z])=>project(x,z)));
      }
      if(!count)continue;
      shown+=count;
      if(form==='area'){ctx.fillStyle=color;ctx.fill();}
      else{
        ctx.strokeStyle=color;ctx.lineWidth=form==='dashed'?2.1:1.7;
        ctx.setLineDash(form==='dashed'?[6,3]:[]);ctx.stroke();
      }
    }
  }finally{ctx.restore();}
  return shown;
}
