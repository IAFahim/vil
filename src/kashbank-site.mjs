const home='assets/districts/char-hamlet/';
export const KASHBANK=Object.freeze({
 id:'district-kashbank-hamlet',name:'Kashbank River Court',atlas:'Kashbank hamlet',
 description:'Three raised households and a net-mending shed. From the west levee, take the graded path down toward the river.',
 asset:home+'kashbank-river-court.glb',layout:home+'design/layout-site.json',
 x:1868.797,y:2.724,z:6282,rotation:Math.PI/2,
 bounds:Object.freeze([-19.19,-.079,-22.30,19.14,6.509,37.873]),
 spawn:Object.freeze([0,40.3]),look:Object.freeze([0,7.4]),paths:Object.freeze([])
});
export const KASHBANK_RANGE=Object.freeze({near:76,nearLeave:90,fetch:136,show:148,hide:178,evict:208});
export const kashbankNear=(distance,previous)=>distance<=(previous?KASHBANK_RANGE.nearLeave:KASHBANK_RANGE.near);
