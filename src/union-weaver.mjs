// An original working frontage for one existing house along the northeast union road.
// World metres, +z in the local plan points out of the house toward the road.
export const WEAVER=Object.freeze({id:'union-ew-1-374-1-weaving-court',parent:'union-ew-1-374-1',kind:'dressing',
 art:'union-weaver',style:'Union road handloom court',x:12374.370162498657,z:1407.7065445893745,
 rotation:.02180702518830841,width:10,depth:11.4,height:2.87,scale:1});
export function weaverWorld(x,z){const r=WEAVER.rotation,c=Math.cos(r),s=Math.sin(r);return [WEAVER.x+c*x+s*z,WEAVER.z-s*x+c*z];}
export const weaverWalk=Object.freeze([[-1.87,11.0],[-1.93,9.25],[-1.64,7.4],[-1.32,6.0],[-1.38,4.6],[-1.36,3.40]]);
const timber=0x644831,bamboo=0xa58b5b,tie=0x65533a,beamEdge=0x927451,warp=0xc6b592,indigo=0x375967,madder=0x965a4c;
const parts=[],solids=[];
const B=(x,y,z,w,h,d,color,roll=0,pitch=0,yaw=0)=>parts.push({shape:'box',point:[x,y,z],scale:[w,h,d],roll,pitch,yaw,color});
const T=(a,b,w,color)=>parts.push({shape:'beam',a,b,w,color});
const H=(x,z,w,d,yaw=0)=>solids.push({x,z,w,d,yaw});
const leaf=(x,y,z,w,h,d,color,roll,pitch,yaw)=>parts.push({shape:'tuft',point:[x,y,z],scale:[w,h,d],color,roll,pitch,yaw});
const G=(u,v)=>.002-.0012*u+.0083*Math.max(0,v-5.95); // local terrain envelope; checked against the actual rendered triangles
function soil(x,z,w,d,h,c,yaw=0){const foot=G(x,z)-.08;B(x,(h+foot)/2,z,w,h-foot,d,c,0,0,yaw);}

const form=(shape,point,scale,color)=>parts.push({shape,point,scale,color});
form('court-earth',[0,0,0],[1,1,1],0x967956);form('court-wear',[0,0,0],[1,1,1],0xa28662);
// Close the existing fallback house's two open triangles beneath its pitched roof, not the doorway.
const wallTop=.26+4.239820096499752*.64,halfEave=7.537457949332893/2+.38;
for(const side of [-1,1]){
 const z=side*3.035,base=wallTop-.028,outer=.38/halfEave*1.75+.023;
 B(0,base+outer*.5,z,7.537,outer,.09,0xa78a65);
 form('court-gable',[0,base+outer,z],[7.537,1.75-outer+.04,.09],0xa78a65);
 for(let k=-5;k<=5;k++){const x=k*.602,h=1.725*(1-Math.abs(x)/halfEave);
  B(x,base+h*.5,z+side*.047,.022,h,.013,0x997f61);}
 B(0,base+.31,z+side*.055,.78,.36,.048,0x675844);
 for(let i=0;i<3;i++)B(0,base+.20+i*.111,z+side*.086,.74,.044,.075,0x9d8a6b,0,side*.13);
}
// Brick toe on the dry threshold; single low step meets the near side of the house plinth.
soil(-1.36,3.32,1.44,.67,.115,0x956957);
for(let j=0;j<2;j++)for(let i=0;i<7;i++)B(-2.015+i*.204,.120,3.19+j*.215,.195,.017,.205,[0xa77c60,0xa17358,0x9e7157][(3*i+j)%3]);
for(let j=0;j<7;j++)for(let i=0;i<2;i++)B(-.59+i*.231,G(-.59,4.22+j*.42)+.031,4.22+j*.42,.196,.056,.385,j%3?0x99725b:0xa97c60,0,0,.035*Math.sin(j));
// Front loom faces the road. Warp beam -> two harnesses -> cloth fell -> take-up roller.
// Foot-operated treadles under the breast beam and a narrow weaver's bench.
const X=2.27,Z=5.77;const b=(x,y,z,...arg)=>B(X+x,y,Z+z,...arg);
const t=(x,y,z,xx,yy,zz,w,c)=>T([X+x,y,Z+z],[X+xx,yy,Z+zz],w,c);
for(const x of [-.84,.84])for(const z of [-.89,.84]){
 b(x,.74,z,.094,1.54,.107,timber);b(x,1.52,z,.142,.063,.135,beamEdge);
}
for(const x of [-.84,.84]){
 b(x,.26,-.025,.075,.100,1.84,timber);b(x,.87,-.025,.095,.11,1.84,beamEdge);
 t(x,.32,-.78,x,.82,.63,.045,timber);
}
for(const z of [-.89,.84]){b(0,.38,z,1.78,.09,.083,timber);t(-.94,.95,z,.95,.95,z,.173,beamEdge);}
for(const z of [-.34,-.125]){
 b(0,1.02,z,1.48,.039,.033,beamEdge);b(0,.67,z,1.48,.037,.032,timber);
 for(let j=-6;j<=6;j++)b(j*.10,.845,z,.011,.347,.014,warp);
}
for(let i=0;i<30;i++){const x=(i-14.5)*.043,c=i<3||i>26||i===7?indigo:warp;
 t(x,.949,-.89,x,.852,-.34,.018,c);t(x,.852,-.34,x,.946,.11,.018,c);}
for(let j=0;j<4;j++){const c=[0x466270,0x4c6974,0x526e75,0x496670][j];b(0,.953,.196+j*.182,1.306,.026,.187,c);}
for(const x of [-.57,-.51,.51,.57])b(x,.969,.467,.025,.013,.744,warp);
for(const z of [.59,.639,.727])b(0,.98,z,1.304,.012,.018,madder);
b(0,.820,.899,1.30,.27,.041,0x496573,.011);b(0,.696,.905,1.30,.030,.047,warp);
for(let i=0;i<18;i++)b((i-8.5)*.07,.664,.912,.021,.051,.018,warp,0,.12*(i%2));
b(.205,.996,.34,.34,.051,.072,0x9d794d,0,0,-.23); // boat shuttle
for(let i=0;i<2;i++){b(i*.30-.15,.18,.28,.079,.055,.97,timber,0,-.135);t(i*.30-.15,.21,.44,i*.30-.15,.69,-.16,.019,tie);}
for(const x of [-.75,.75])t(x,1.50,-.89,x,1.50,.84,.064,beamEdge);
t(-.92,1.55,-.25,.92,1.55,-.25,.073,bamboo);
for(const x of [-.50,.50])t(x,1.55,-.25,x,1.01,-.16,.017,tie);
b(0,.45,1.38,1.66,.105,.38,0x87694b);for(const x of [-.64,.64])b(x,.21,1.38,.14,.45,.23,timber);
H(X,Z,1.80,1.90);H(X,Z+1.38,1.66,.38);
// Tied split-bamboo shade outside the existing eave, with a rolled-up end, not a sealed room.
const y=z=>2.77-(z-3.76)*.145;
for(const x of [.70,3.89])for(const z of [3.84,7.72]){
 T([x,-.071,z],[x,y(z)+.06,z],.087,bamboo);T([x,y(z)-.12,z],[x,y(z)+.003,z],.113,tie);
 H(x,z,.11,.11);
}
for(const x of [.70,2.32,3.89])T([x,y(3.70),3.70],[x,y(7.82),7.82],.077,beamEdge);
for(const z of [3.88,5.63,7.7])T([.45,y(z)+.047,z],[4.12,y(z)+.047,z],.083,bamboo);
for(const x of [.70,3.89])T([x,y(7.72)-.39,7.72],[x,y(7.06),7.06],.056,bamboo);
for(let j=0;j<14;j++){const z=3.76+j*.253;
 B(2.30,y(z)+.088,z,3.60,.031,.240,[0xae986f,0xa89169,0x998666,0xa28f6d][(j*7)%4],0,.143);}
T([.40,y(7.25)+.10,7.28],[4.15,y(7.25)+.10,7.28],.135,0x97825e);
// Narrow household dye-drying line behind the entry, tied away from the shared path.
for(const x of [-5.52,-2.86]){T([x,-.070,5.12],[x+.036,1.90,5.13],.076,bamboo);H(x,5.12,.105,.105);}
T([-5.52,1.83,5.12],[-4.17,1.74,5.16],.017,tie);T([-4.17,1.74,5.16],[-2.86,1.83,5.12],.017,tie);
for(const [x,w,lo,c] of [[-4.91,.76,.81,indigo],[-3.96,.74,.67,madder]]){
 for(let j=0;j<5;j++){const xx=x+(j-2)*w/5,top=1.749+.05*Math.abs(xx+4.17),z=5.156+.033*Math.sin(j*1.78);
  B(xx,(lo+top)/2,z,w/5+.004,top-lo,.032,c,0,0,.13*Math.sin(j*1.78));
  for(const offset of [.062,.095])B(xx,lo+offset,z+.019,w/5+.004,.014,.014,0xc2ae86);}
}
// Betel-leaf vine on a tied bamboo lattice, a narrow planted edge, not a seeded prop field.
for(const [x,z,h] of [[-5.35,6.44,1.4],[-4.84,7.18,1.70],[-4.82,7.96,1.51]]){
 T([x,-.070,z],[x+.053,h,z+.04],.055,bamboo);H(x,z,.13,.13);
 let prev=[x,.040,z];for(let j=1;j<=6;j++){
  const n=[x+.076*Math.sin(j*2.2),.13+j*(h-.22)/6,z+.08*Math.cos(j*2.2)];T(prev,n,.019,0x697844);
  const a=j*2.32+(z-6)*.76,dx=Math.sin(a),dz=Math.cos(a);T(n,[n[0]+.10*dx,n[1]+.05,n[2]+.10*dz],.012,0x6a7844);
  leaf(n[0]+.192*dx,n[1]+.043,n[2]+.192*dz,.086,.046,.144,[0x557141,0x73864c,0x677f43][j%3],.33*Math.sin(a),.32, a);prev=n;
 }
}
for(let j=0;j<3;j++){const h=.38+j*.42;T([-5.37,h,6.40],[-4.82,h+.075,7.20],.029,bamboo);T([-4.82,h+.075,7.20],[-4.80,h,8.04],.029,bamboo);}
export const weaverRecipe=Object.freeze({parts:Object.freeze(parts),solids:Object.freeze(solids)});
// The regular portable proxy puts its ridge across the house (and the door in the middle).
// This one public-facing work yard needs its actual browser host: same porch, plinth and offset door.
// No other portable house or historical placement is substituted.
export function weaverHostRecipe(f){
 if(f.id!==WEAVER.parent||f.kind!=='house')throw Error('Unexpected weaver host');
 const parts=[],b=(x,y,z,w,h,d,color,roll=0,pitch=0)=>parts.push({shape:'box',point:[x,y,z],scale:[w,h,d],color,roll,pitch,yaw:0});
 const w=f.width,d=f.depth,h=Math.min(f.height*.64,5.5),pad=.26,rw=w/2+.38,rise=Math.min(1.75,rw*.51),angle=Math.atan2(rise,rw),len=Math.hypot(rise,rw),roof=0x909598,z=d*.5;
 b(0,pad*.5,0,w+.55,pad,d+.55,0x8d7861);b(0,pad+h*.5,0,w,h,d,0xb28f77);
 b(-rw/2,pad+h+rise/2,0,len+.1,.12,d+.9,roof,angle);b(rw/2,pad+h+rise/2,0,len+.1,.12,d+.9,roof,-angle);
 b(0,pad+h+rise+.03,0,.17,.15,d+.92,0x88796c);
 b(-w*.18,pad+.96,z+.045,1.04,1.93,.09,0x493f31);
 b(w*.24,pad+1.4,z+.045,.95,.87,.08,0x4e655e);b(w*.24,pad+1.4,z+.1,.07,.87,.10,0xa39071);b(w*.24,pad+.92,z+.12,1.08,.085,.20,0x77644f);
 b(0,pad+h*.84,z+.74,w*.94,.105,1.48,roof,0,.14);
 for(const side of [-1,1])b(side*w*.40,pad+h*.39,z+1.32,.12,h*.78,.12,0x76624d);
 return {parts};
}
