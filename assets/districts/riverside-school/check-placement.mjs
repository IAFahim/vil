import {ROADS,sampleAt,tileAt} from '../../../src/world.mjs';
import assert from 'node:assert/strict';
const bounds={x0:-11.55,x1:12.56,z0:-7.48,z1:10.0};
const coord=(site,a,b)=>[site.x+a*Math.cos(site.yaw)+b*Math.sin(site.yaw),site.z-a*Math.sin(site.yaw)+b*Math.cos(site.yaw)];
const rectangle=(x,z,w,d,q)=>{
 const c=Math.cos(q),s=Math.sin(q);
 return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>[x+a*w*c*.5+b*d*s*.5,z-a*w*s*.5+b*d*c*.5]);
};
function intersects(a,b){
 for(const p of [a,b])for(let k=0;k<4;k++){
  const [x,z]=p[k],[x2,z2]=p[(k+1)%4],nx=z-z2,nz=x2-x;
  const u=a.map(([a,b])=>a*nx+b*nz),v=b.map(([a,b])=>a*nx+b*nz);
  if(Math.min(...u)>Math.max(...v)||Math.min(...v)>Math.max(...u))return false;
 }
 return true;
}
function candidates(){
 const l=ROADS.find(x=>x.id==='east-levy'),out=[];
 for(const s of l.segs){
  if(s.z<6000||s.z>9400)continue;
  const ux=s.dx/s.len,uz=s.dz/s.len;
  for(let t=.08;t<1;t+=.15)for(const off of [20,23,26]){
   const onx=s.x+t*s.dx,onz=s.z+t*s.dz;
   out.push({x:onx+off*uz,z:onz-off*ux,yaw:Math.atan2(-uz,ux)});
  }
 }return out;
}
function siteCheck(site,spacing=2){
 const to=(a,b)=>coord(site,a,b);const rect=[[bounds.x0,bounds.z0],[bounds.x1,bounds.z0],[bounds.x1,bounds.z1],[bounds.x0,bounds.z1]].map(p=>to(...p));
 const xMin=Math.min(...rect.map(p=>p[0])),xMax=Math.max(...rect.map(p=>p[0])),zMin=Math.min(...rect.map(p=>p[1])),zMax=Math.max(...rect.map(p=>p[1]));
 let wet=Infinity,road=Infinity,hMin=Infinity,hMax=-Infinity,n=0;const overlaps=[];
 const nx=Math.ceil((bounds.x1-bounds.x0)/spacing),nz=Math.ceil((bounds.z1-bounds.z0)/spacing);
 for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){
  const [x,z]=to(bounds.x0+(bounds.x1-bounds.x0)*i/nx,bounds.z0+(bounds.z1-bounds.z0)*j/nz);const p=sampleAt(x,z);
  wet=Math.min(wet,p.waterDistance);road=Math.min(road,p.roadDistance);hMin=Math.min(hMin,p.height);hMax=Math.max(hMax,p.height);n++;
 }
 if(wet<4||road<.7||hMax-hMin>.082)return {ok:false,wet,road,hMin,hMax,n,overlaps};
 for(let tx=Math.floor((xMin-34)/250);tx<=Math.floor((xMax+34)/250);tx++)for(let tz=Math.floor((zMin-34)/250);tz<=Math.floor((zMax+34)/250);tz++){
  for(const f of tileAt(tx,tz).features){
   if(f.id==='district-riverside-school')continue;
   const footprint=rectangle(f.x,f.z,f.width+1.0,f.depth+1.0,f.rotation);
   if(intersects(footprint,rect))overlaps.push(f.id);
  }
 }
 const port=to(0,9.95),s=sampleAt(...port);
 return {ok:overlaps.length===0,wet,road,hMin,hMax,n,overlaps,port,portRoadM:s.roadDistance,corners:rect};
}
const explicit=process.argv.slice(2),s=explicit.length?explicit.map(Number):null;
if(s)assert(s.length===3&&s.every(Number.isFinite),'Usage: node check-placement.mjs [worldX worldZ yawRadians]');
const sampled=s?[[{x:s[0],z:s[1],yaw:s[2]}]]:candidates().map(s=>[s,siteCheck(s,3)]).filter(t=>t[1].ok).sort((a,b)=>a[1].hMax-a[1].hMin-(b[1].hMax-b[1].hMin));
assert(sampled.length);let selected;
for(const [s]of sampled){const full=siteCheck(s,.35);if(full.ok){selected={site:s,...full};break;}}
assert(selected,'Footprint exceeds grade limit, water/road exclusion or existing object bounds.');
function approach(site,localX,startZ){
 const ss=[];
 for(let k=0;k<=120;k++){
  const [x,z]=coord(site,localX,startZ+k*.25),p=sampleAt(x,z);
  assert(p.waterDistance>2);
  for(let tx=Math.floor((x-16)/250);tx<=Math.floor((x+16)/250);tx++)for(let tz=Math.floor((z-16)/250);tz<=Math.floor((z+16)/250);tz++)
   for(const f of tileAt(tx,tz).features){
    if(f.id==='district-riverside-school')continue;
    const player=rectangle(x,z,.7,.7,site.yaw);
    assert(!intersects(rectangle(f.x,f.z,f.width,f.depth,f.rotation),player),'approach blocked by '+f.id);
   }
  ss.push(p.height);
  if(p.roadDistance<=0)return {metres:k*.25,maxStepPerQuarterM:Math.max(0,...ss.slice(1).map((v,i)=>Math.abs(v-ss[i]))),landing:[x,z],road:p.roadId};
 }
 throw new Error('No lane within 30m ahead of the independent access port.');
}
const road=ROADS.find(l=>l.id==='east-levy').points.find(p=>p.z>6900);
const negative=siteCheck({x:road.x,z:road.z,yaw:0},1);assert(!negative.ok&&negative.road<0);
console.log(JSON.stringify({status:'proposed site only, not a placement',candidate:selected,approaches:[approach(selected.site,0,9.95),approach(selected.site,11.7,9.65)],candidatesWithoutOverlap:sampled.length,roadNegative:negative.road},null,2));
