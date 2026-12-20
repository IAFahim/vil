import {districtTerrainHeightAt} from './districts.mjs';

const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
const lit=c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4;
const seed=(u,v)=>{const n=Math.sin(u*63.171+v*12.631)*31971.127;return n-Math.floor(n);};
const shade=(c,k)=>c.map(v=>lit(clamp(v*k/255)));
const mix=(a,b,t)=>a+(b-a)*t;
export const teaApronWorld=(f,u,v)=>{
 const c=Math.cos(f.rotation),s=Math.sin(f.rotation);
 return [f.x+c*u+s*v,f.z-s*u+c*v];
};
export function teaApronMesh(f,heightAt,sampleAt,enabled,{segments=32,groundAt}={}){
 if(!enabled||f?.id!=='hero-tea'||Math.abs(f.x-6988.887704119872)>.001||
  Math.abs(f.z-4997.829996760602)>.001||Math.abs(f.rotation-2.0001728426614473)>.0001)return null;
 const positions=[],color=[],index=[],local=[],groups={};
 const terrain=(u,v)=>(groundAt?.(...teaApronWorld(f,u,v))??districtTerrainHeightAt(...teaApronWorld(f,u,v),heightAt,{segments}));
 function vertex(u,v,raise,c){v=Math.min(v,5.295);const [x,z]=teaApronWorld(f,u,v);positions.push(x,terrain(u,v)+raise,z);color.push(...c);local.push(u,v);return positions.length/3-1;}
 function face(a,b,c){const sx=local[b*2]-local[a*2],sz=local[b*2+1]-local[a*2+1],tx=local[c*2]-local[a*2],tz=local[c*2+1]-local[a*2+1];
  if(sz*tx-sx*tz<0)index.push(a,c,b);else index.push(a,b,c);}
 function grid(rows){for(let i=1;i<rows.length;i++)for(let j=1;j<rows[i].length;j++){
  const a=rows[i-1][j-1],b=rows[i][j-1],c=rows[i][j],d=rows[i-1][j];
  face(a,b,c);face(a,c,d);
 }}
 const fired=[129,105,79],lime=[155,132,95],sod=[131,129,88],packed=[149,124,91],rind=[118,111,74];
 const soilStart=index.length;
 // Covered counter end → worked apron → flared verge; edges and last station sink into grade.
 const key=[[2.44,1.125,.89,.95],[2.85,1.10,1.04,.94],[3.38,1.02,1.14,.89],[4.03,.96,1.25,.74],[4.65,.92,1.54,.64],[5.295,.86,1.66,.39]];
 const cross=[-1,-.78,-.52,-.21,.18,.48,.74,1],swatch=[rind,sod,fired,packed,packed,lime,sod,rind];
 const rows=[];
 for(let j=0;j<key.length-1;j++)for(let k=0;k<3;k++){
  const t=k/3,[v,m,w,s]=key[j].map((a,n)=>mix(a,key[j+1][n],t));rows.push([v,m,w,s]);
 }
 rows.push(key.at(-1));
 grid(rows.map(([v,m,w,s],i)=>cross.map((a,j)=>{
  const ripple=.074*Math.sin(i*1.31+j*.72)+.043*Math.sin(i*.57-j*1.28);
  const ox=m+a*w+ripple*Math.abs(a)**1.5,oz=v+(i===0||i===rows.length-1?0:.056*Math.sin(j*1.7+i*.47));
  const edge=Math.abs(a)===1,buried=edge||i===rows.length-1;
  const y=buried?-.024:(.014+.025*s)*(1-.38*Math.abs(a))+.006*Math.sin(i*.75+j*1.3);
  return vertex(ox,oz,y,shade(swatch[j],.93+.13*seed(i,j)));
 })));
 // The road gets a short broken shoulder rather than a rectangular duplicate surface.
 const verge=[[-4.45,5.02],[-3.72,4.82],[-2.83,4.52],[-1.92,4.44],[-1.08,4.62],[-.27,4.79],
  [.48,4.92],[1.29,4.95],[2.14,4.64],[2.85,4.56],[3.55,4.74],[4.31,4.88],[5.12,4.81],[5.93,5.03]];
 grid(verge.map(([u,start],i)=>[0,.23,.49,.74,.91,1].map((a,j)=>{
  const stop=5.295-.06*seed(i,40),v=mix(start,stop,a);
  const edge=i===0||i===verge.length-1||j===0||j===5;
  const strength=Math.abs(u-.9)>1.42?.26+.61*seed(i,96):.56;
  const c=[sod,sod,rind,lime,packed,sod][j],breakup=mix(-.018,.008,seed(i,j+72));
  return vertex(u,v,edge?-.020:strength*(.011+.017*Math.sin(a*Math.PI))+breakup,
   shade(c,.89+.14*seed(i+3,j)));
 })));
 groups.clay=[soilStart,index.length-soilStart];
 const brickStart=index.length;
 // Weathered recycled bricks are staggered and become sparse outward from the original porch.
 const brickColors=[[120,92,73],[157,118,92],[143,105,81],[119,91,73],[152,115,88],[161,121,93]];
 for(let j=0;j<11;j++)for(let k=0;k<8;k++){
  const v=2.53+j*.152+.026*(seed(j,k)-.5),u=.05+k*.252+(j%2)*.123-.162*j/11;
  if(k===0&&j>3||k===7&&j>6||seed(j+13,k)<(.08+j*.050)||Math.abs(u-1.02)>1.18)continue;
  const xw=.119-.027*seed(j+8,k+5),zw=.069-.013*seed(j,k+9),a=.073*(seed(j+17,k)-.5);
  const pts=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([sx,sz],i)=>[
   u+sx*xw+a*sz*zw+(seed(i+j,k)-.5)*.021,v+sz*zw-a*sx*xw+(seed(k+i,j)-.5)*.012]);
  const base=brickColors[(j+3*k)%brickColors.length],lift=.038+.015*seed(j,k+32);
  const a0=pts.map(([x,z],i)=>vertex(x,z,lift,shade(base,.88+.18*seed(i,j+k))));
  const b0=pts.map(([x,z])=>vertex(x,z,.014,shade(base,.68)));
  face(a0[0],a0[2],a0[1]);face(a0[0],a0[3],a0[2]);
  for(let i=0;i<4;i++){const n=(i+1)%4;index.push(a0[i],b0[i],b0[n],a0[i],b0[n],a0[n]);}
 }
 groups.brick=[brickStart,index.length-brickStart];
 const fringeStart=index.length;
 // Low, sparse wet-season fringe is authored only outside the actual foot route.
 const plants=[[-3.16,4.63,5],[-2.78,4.38,4],[-1.63,4.48,4],[-.68,3.62,4],[-.62,3.39,5],
  [2.28,3.38,4],[2.59,3.78,5],[3.23,4.45,4],[4.25,4.75,3],[4.64,4.58,3]];
 for(const [u,v,n] of plants)for(let i=0;i<n;i++){
  const h=.078+.104*seed(u,i+2),l=.086+.114*seed(v,i+7),a=i*2.399963+seed(u,v)*5;
  const J=u+.05*Math.cos(a),K=v+.05*Math.sin(a),s=Math.sin(a),c=Math.cos(a),w=.011+.011*seed(i,v);
  const green=[[93,118,50],[111,130,54],[128,137,62],[106,106,57]][i%4];
  const p=[vertex(J+s*w,K-c*w,-.019,shade(green,.71)),vertex(J-s*w,K+c*w,-.019,shade(green,.80)),
   vertex(J+.59*l*c+s*w*.54,K+.59*l*s-c*w*.54,h*.72,shade(green,1.02)),
   vertex(J+.59*l*c-s*w*.54,K+.59*l*s+c*w*.54,h*.72,shade(green,.91)),
   vertex(J+l*c,K+l*s,h,shade(green,1.06))];
  face(p[0],p[1],p[2]);face(p[2],p[1],p[3]);face(p[2],p[3],p[4]);
 }
 groups.fringe=[fringeStart,index.length-fringeStart];
 // Gently pitched reuse-brick side gutters carry the rain run-off to the lower
 // end of the verge. These are shallow surface rills, not holes cut in terrain.
 // Running them either side of the footway leaves 1.65 m minimum clear.
 let drainStart=index.length;const drainSections=[];
 for(const [a,b,phase] of [[-4.23,-.040,0],[1.88,3.45,1]]){
  const n=Math.ceil((b-a)/.22),wet=[73,73,52],edge=[136,104,82],muddy=[113,87,64];
  const centre=u=>3.78+.17*Math.sin(.69*u+.31)+.068*Math.sin(u*1.4);
  const floorAt=u=>terrain(a,centre(a))+.024+.014*(u-a);
  const section=[];
  for(let i=0;i<=n;i++){const u=mix(a,b,i/n),v=centre(u),spread=.139+.016*seed(u,phase),rise=floorAt(u)-terrain(u,v);
   const damp=shade(wet,.945+.17*seed(u,18)),middle=shade(muddy,.94+.16*seed(u,29)),rim=shade(edge,.93+.13*seed(u,65));
   // Span and wet bed are sampled at every support. There are no dangling ends.
   // Surface depth is actual geometry between two rough brick/earth cheeks.
   const h=Math.max(.018,rise);
   const row=[vertex(u,v-spread-.091,-.016,middle),vertex(u,v-spread,.077+.022*seed(i,19),rim),vertex(u,v-.11,h,damp),
    vertex(u,v+.10,h,shade(wet,1.08+.17*seed(u,16))),vertex(u,v+spread,.078+.017*seed(i,26),rim),vertex(u,v+spread+.105,-.014,middle)];
   section.push(row);drainSections.push([u,v,h+terrain(u,v)]);
  }
  grid(section);
  // Distinct reused broken bricks along the road-side edging. Tops are never
  // obstacles over a normal walking step and stay separate from the foot route.
  for(let j=0;j<n;j++){if(seed(j,phase+92)>.74)continue;
   const u=mix(a,b,(j+.5)/n),v=centre(u)+.235,w=.100-.026*seed(j,29),d=.061+.014*seed(j,28),h=.095+.018*seed(j,14);
   const p=[[-w,-d],[-w,d],[w,d],[w,-d]];
   const c=[edge,[156,112,84],[121,85,67],[151,102,68]][j%4];
   const hi=p.map(([x,z],i)=>vertex(u+x,v+z,h,shade(c,.93+.10*seed(j,i)))),lo=p.map(([x,z])=>vertex(u+x,v+z,-.026,shade(c,.58)));
   face(hi[0],hi[1],hi[2]);face(hi[0],hi[2],hi[3]);
   for(let i=0;i<4;i++){const k=(i+1)%4;index.push(hi[i],lo[i],lo[k],hi[i],lo[k],hi[k]);}
  }
 }
 // Local low-set grass around the damp outlet, not in the path. Three slightly
 // bent leaves per clump and enough exposed earth to show that the rill is used.
 for(let j=0;j<12;j++){
  const u=-4.31+j*.253,v=3.41+.08*seed(j,81);
  for(let k=0;k<3;k++){
   const d=.055+.074*seed(j,k+79),h=.12+.133*seed(k,j+77),jitter=(k-1)*.064,
    c=[[86,107,57],[107,115,61],[94,104,48]][k],a=vertex(u+jitter-.016,v-.01,-.026,shade(c,.65)),
    b=vertex(u+jitter+.019,v+.008,-.026,shade(c,.68)),m=vertex(u+jitter+.004,v+d*.5,h*.71,shade(c,.95)),tip=vertex(u+jitter+.028,v+d,h,shade(c,1.17));
   index.push(a,b,m,a,m,tip);
  }
 }
 groups.drain=[drainStart,index.length-drainStart];
 const probe=sampleAt(...teaApronWorld(f,.88,5.30));
 if(!Number.isFinite(probe.height)||probe.roadId!=='bazaar-spine'||Math.abs(probe.roadDistance)>.04||probe.waterDistance<25)return null;
 return {positions,color,index,local,groups,drainSections};
}
