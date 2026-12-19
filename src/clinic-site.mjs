const slab=(x0,z0,x1,z1,y)=>({x0,z0,x1,z1,y});
const solid=(x,z,w,d)=>({x,z,w,d});
const span=(a,b,z,d)=>solid((a+b)/2,z,b-a,d);
const floors=[
 slab(-13.4,-11.8,13.4,2.5,.48),slab(-13.4,2.5,9.8,9.2,.48),
 {...slab(-11.50,9.2,-8.85,19.45,.48),axis:'z',end:.014},
 slab(-5.5,9.2,4.65,9.65,.32),slab(-5.5,9.65,4.65,10.1,.16),
 slab(-5.5,10.1,4.65,10.55,.014)
];
const solids=[
 span(-12.92,12.92,-10.82,.31),solid(-12.78,-2.02,.30,17.60),
 solid(12.78,-7.26,.31,7.42),solid(12.78,-1.32,.31,4.44),
 solid(-4.35,-7.36,.19,6.93),solid(4.15,-7.36,.19,6.93),
 ...[[-12.88,-9.63],[-7.37,-1.16],[1.16,7.07],[9.53,12.88]].map(([a,b])=>span(a,b,-3.78,.30)),
 solid(-7.20,.83,.30,5.64),solid(-7.20,5.88,.30,1.16),
 solid(-10.02,6.45,5.58,.29),
 ...[-12.55,-7.03,-2.23,2.27,6.8,12.48].map(x=>solid(x,-1.14,.39,.44)),
 ...[.10,3.55,6.65].map(z=>solid(-4.58,z,.39,.43)),
 span(-13.45,-11.62,9.10,.27),span(-8.73,-5.63,9.10,.27),span(4.78,9.76,9.10,.27),
 solid(-11.6,14.30,.19,10.09),solid(-8.75,14.30,.19,10.09),
 solid(-13.28,5.87,.26,6.61),solid(9.73,5.80,.26,6.54),
 solid(9.25,5.65,.64,2.33),solid(7.67,7.75,2.68,.57),
 solid(-10.87,-8.15,1.15,2.17),solid(-2.56,-8.80,1.57,.79),
 solid(10.79,-7.91,1.47,1.52),solid(-11.65,4.78,1.34,.73),
 solid(11.82,2.01,1.71,1.53),
 solid(-10.75,-10.51,2.16,.42),solid(2.50,-10.51,1.90,.42),solid(10.55,-10.51,2.45,.42)
];
export const CLINIC=Object.freeze({
 id:'district-shapla-clinic',name:'Shapla Community Clinic',atlas:'Shapla clinic',
 description:'A brick rain courtyard with two lane approaches and four rooms off shaded verandas.',
 asset:'assets/districts/shapla-clinic/shapla-clinic.glb',
 x:6882.62011747574,z:4792.293605631222,rotation:1.9317656746357141,
 y:3.182,bounds:[-13.52,-.15,-12.36,13.52,5.78,19.45],
 spawn:[0,25],look:[-1.0,-2.0],floors,solids,
 paths:[
  {width:2.1,points:[[0,21.16],[0,16.45],[0,9.98]]},
  {width:1.9,points:[[-10.18,21.16],[-10.18,17.00]]}
 ]
});

export const CLINIC_INTAKE_ASSET='assets/districts/shapla-clinic/shapla-intake.glb';
