const slab=(x0,z0,x1,z1,y)=>({x0,z0,x1,z1,y});
const solid=(x,z,w,d)=>({x,z,w,d});
export const GUAVA=Object.freeze({
 id:'district-kalabari-guava',name:'Kalabari Guava Landing',atlas:'Guava landing',
 description:'A riverside fruit weigh-house and three orchard boats beside the northern union-road bridge.',
 asset:'assets/districts/guava-landing/kalabari-guava-landing.glb',x:6908,y:0,z:1130,rotation:0,
 bounds:[-20,-1.3,-22,19,9.1,12.4],spawn:[17.7,16.4],look:[1.1,-.2],
 paths:[{width:1.61,points:[[-12.9,-.6],[-9.3,-.25],[-6.2,0],[-3.3,0]]}],
 floors:[slab(-3.5,-5.3,4,5.3,3),...Array.from({length:11},(_,j)=>slab(4+j*.42,-1.875,4+(j+1)*.42,1.875,3-(j+1)*.16)),slab(8.62,-6.87,13.54,6.71,1.24)],
 solids:[solid(-2.8,-9.1,6.4,4.7),solid(-5.85,3.47,2.24,1.19),...[[-6.7,-14],[-4.8,-15.7],[.8,-15.7],[-10,-12.6],[-11,7.1],[-16.5,7.8],[-9.2,-18.3]].map(([x,z])=>solid(x,z,.37,.37)),...[-4.58,-1.56,1.56,4.58].flatMap(z=>[-2.66,2.65].map(x=>solid(x,z,.244,.244))),
         ...[-3.04,3.04].map(z=>solid(0,z,3.36,1.04)),...[-2,2].map(z=>solid(6.31,z,4.62,.23)),
         ...[-6.55,6.55].map(z=>solid(11.1,z,4.5,.13)),...[-6.6,-3.4,3.4,6.6].flatMap(z=>[9.04,13.12].map(x=>solid(x,z,.26,.26)))]
});
export function isGuavaDeck(id,x,z){return id===GUAVA.id&&x>=GUAVA.x+4&&x<=GUAVA.x+13.54&&z>=GUAVA.z-6.87&&z<=GUAVA.z+6.71;}
