// Indexed polygons use local coordinates in metres. Keep the public road intact at the mouth.
// Earthen surfaces meet across one boundary, not a pile of intersecting walkway boxes.
import {BufferGeometry,Float32BufferAttribute,ShapeUtils,Vector2} from '../vendor/three-0.180.0/build/three.module.min.js';
export const courtGrade=(x,z)=>.002-.0012*x+.0083*Math.max(0,z-5.95);
export function courtTop(x,z){
 return courtGrade(x,z)+.024+.064*Math.max(0,Math.min(1,(z-8.25)/2.30));
}
const edge=[
 [-2.10,3.13],[-.64,3.13],[-.60,4.21],[-.49,4.60],[.08,4.66],[.44,4.34],[.56,3.86],
 [1.22,3.82],[2.65,3.76],[3.63,3.92],[3.84,4.24],[3.94,5.10],[3.88,6.08],
 [4.05,7.29],[3.90,7.73],[3.33,7.81],[2.72,7.90],[2.11,8.19],[1.61,8.56],
 [.97,8.80],[.26,8.93],[-.40,8.87],[-1.06,8.78],[-1.20,9.29],[-1.15,10.04],
 [-1.10,10.63],[-1.12,10.84],[-2.78,10.92],[-2.75,10.46],[-2.67,9.84],[-2.68,9.24],[-2.52,8.45],
 [-2.27,7.58],[-2.12,6.83],[-2.00,6.12],[-2.02,5.22],[-2.08,4.24]
];
const wear=[
 [[-1.39,3.49],[-1.20,4.60],[-1.18,5.67],[-1.36,6.68],[-1.66,7.70],[-1.74,8.52],[-1.91,9.04],
  [-1.82,8.27],[-1.82,7.61],[-1.59,6.55],[-1.49,5.55],[-1.52,4.45]],
 [[-1.68,8.35],[-.91,8.38],[.09,8.39],[1.02,8.16],[1.73,7.86],[2.39,7.58],[1.90,7.97],
  [1.12,8.34],[.26,8.53],[-.67,8.55]],
 [[-2.15,10.73],[-2.06,10.21],[-2.02,9.38],[-1.87,9.11],[-1.91,10.03],[-1.99,10.60]]
];
function coat(polygons,dust){
 const p=[],idx=[];
 for(const ring of polygons){const face=ShapeUtils.triangulateShape(ring.map(v=>new Vector2(...v)),[]);const top=(x,z)=>[x,courtTop(x,z)+(dust?.011:0),z],mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
  // Subdivision follows the local road crown, rather than bridging over its transition.
  const tri=(a,b,c,k)=>{if(k){const ab=mid(a,b),ac=mid(a,c),bc=mid(b,c);tri(a,ab,ac,k-1);tri(ab,b,bc,k-1);tri(ac,bc,c,k-1);tri(ab,bc,ac,k-1);return;}
   const o=p.length/3;p.push(...top(...a),...top(...b),...top(...c));const up=(b[1]-a[1])*(c[0]-a[0])-(b[0]-a[0])*(c[1]-a[1]);idx.push(o,o+(up>0?1:2),o+(up>0?2:1));};
  for(const [i,j,k] of face)tri(ring[i],ring[j],ring[k],dust?1:2);
  if(!dust)for(let i=0;i<ring.length;i++){
   const a=ring[i],b=ring[(i+1)%ring.length],o=p.length/3,
    centre=[-1.15,6.85],toe=q=>[q[0]+.024*(q[0]-centre[0]),courtGrade(...q)-.045,q[1]+.027*(q[1]-centre[1])];
   p.push(...top(...a),...top(...b),...toe(a),...toe(b));idx.push(o,o+1,o+2,o+1,o+3,o+2);
  }
 }
 const g=new BufferGeometry();g.setAttribute('position',new Float32BufferAttribute(p,3));g.setIndex(idx);g.computeVertexNormals();return g;
}
function gable(){
 const tri=[[[-.5,0,.5],[.5,0,.5],[0,1,.5]],[[0,1,-.5],[.5,0,-.5],[-.5,0,-.5]]],p=[];
 for(const f of tri)for(const v of f)p.push(...v);
 const f=tri[0];for(let i=0;i<3;i++){const a=f[i],b=f[(i+1)%3],c=[...a.slice(0,2),-.5],d=[...b.slice(0,2),-.5];p.push(...a,...d,...b,...a,...c,...d);}
 const g=new BufferGeometry();g.setAttribute('position',new Float32BufferAttribute(p,3));g.computeVertexNormals();return g;
}
export const unionShapes={'court-earth':coat([edge],false),'court-wear':coat(wear,true),'court-gable':gable()};
