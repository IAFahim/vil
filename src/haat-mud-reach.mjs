// Low monsoon-silt terraces on the opposite Haat bank. These are cosmetic
// submerged/apron meshes: the hydrology and pedestrian terrain are unchanged.
export const MUD_REACH_TILE='27,7';
const OX=6750,OZ=1750;
const LEFT=6837.4,RIGHT=6882.4,STEP=.30;
const fans=[
 [6840.8,2.4,1.80,.78],[6845.7,1.8,2.44,.44],[6851.8,3.02,2.26,1.0],
 [6859.1,3.19,2.14,.75],[6866.3,3.20,2.83,1.0],[6874.0,3.10,2.08,.80],[6879.3,2.18,1.65,.65]
];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),smooth=t=>{const k=clamp(t,0,1);return k*k*(3-2*k);};
const mix=(a,b,t)=>a+(b-a)*t;
function crossing(x,pick,level){
 let a=1961,b=1971.6;
 const A=pick(x,a),B=pick(x,b);
 if(!Number.isFinite(A)||!Number.isFinite(B)||A<=level||B>=level)return null;
 for(let j=0;j<25;j++){
  const z=(a+b)*.5,v=pick(x,z);
  if(!Number.isFinite(v))return null;
  if(v>level)a=z;else b=z;
 }
 return (a+b)*.5;
}
function fanValue(x){
 let f=0;
 for(const [center,left,right,scale]of fans){
  const delta=x-center,u=Math.abs(delta)/(delta<0?left:right);
  f=Math.max(f,scale*(1-smooth(u)));
 }
 return f;
}
export function haatMud(verticesGround,sample,water=.6){
 const logical=(x,z)=>sample(x,z).waterDistance;
 const p=[],colors=[],indices=[],profiles=[];
 const strips=Math.round((RIGHT-LEFT)/STEP),rows=11;
 function color(h,x,j,t){
  const wet=1-smooth((h-water+.016)/.34);
  const soil=.87+.09*Math.sin(x*1.72+j*.74)+.041*Math.sin(x*4.11-j*1.08);
  const soft=mix(.176,.085,wet),green=mix(.109,.066,wet),ochre=mix(.058,.043,wet);
  return [soft*soil*(.95+.1*t),green*soil,ochre*soil*(1.02-.07*t)];
 }
 const add=(x,z,y,j,t)=>{p.push(x-OX,y,z-OZ);colors.push(...color(y,x,j,t));};
 for(let i=0;i<=strips;i++){
  const x=mix(LEFT,RIGHT,i/strips),old=crossing(x,verticesGround,water),wet=crossing(x,logical,.1);
  if(old===null||wet===null)return null;
  const inner=Math.min(old,wet),outer=Math.max(old,wet);
  const fan=fanValue(x),ends=smooth((x-LEFT)/2.2)*smooth((RIGHT-x)/2.7);
  // Smooth runoff notches interrupt the main lobes and preserve several
  // original visible runnels. Broad lobes are not regularly spaced.
  const rivulet=.027*Math.sin(x*9.2+.5*Math.sin(x*1.7))+.017*Math.sin(x*14.3);
  const width=ends*(.13+1.94*fan+.12*fan*Math.sin(x*1.82)+rivulet);
  const lip=outer+Math.max(.30,width);
  const z=[inner-1.10,inner-.48,inner-.16,wet+.035,wet+.16,
   mix(wet+.16,lip,.28),mix(wet+.16,lip,.59),mix(wet+.16,lip,.82),lip,lip+.32,lip+.55];
  if(z.some((v,k)=>k&&v<=z[k-1]))return null;
  const ref=[0,0,0,0,.068,.150,.124,.080,.003,-.147,-1.2];
  const levels=[];
  for(let j=0;j<rows;j++){
   const base=verticesGround(x,z[j]);
   if(!Number.isFinite(base))return null;
   const wetFoot=logical(x,z[j])<.085;
   const textured=.014*fan*Math.sin(x*3.4+j*.94)+.008*fan*Math.cos(x*5.1-j*.53);
   let top=mix(base-.022,Math.max(base-.011,water+ref[j]+textured),ends);
   if(j<4||j===rows-1)top=base-.021;
   // Avoid lifting dry walk terrain and preserve the existing visible height at
   // every inherited root / dry-rim vertex. The outward face is never a path.
   else if(!wetFoot)top=Math.min(top,base+.012);
   add(x,z[j],top,j,fan);levels.push(top);
  }
  let remodeled=old;
  for(let j=0;j<rows-1;j++)if(levels[j]>=water&&levels[j+1]<water){
   remodeled=Math.max(remodeled,mix(z[j],z[j+1],(levels[j]-water)/(levels[j]-levels[j+1])));
  }
  profiles.push({x,old,wet,remodeled,z,levels});
  if(i)for(let j=0;j<rows-1;j++){
   const a=(i-1)*rows+j,b=i*rows+j;
   indices.push(a,a+1,b,b,a+1,b+1);
  }
 }
 return {positions:Float32Array.from(p),colors:Float32Array.from(colors),indices:Uint16Array.from(indices),profiles};
}
export function haatMudMesh(T,art,matter){
 if(!art)return null;
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.BufferAttribute(art.positions,3));
 geometry.setAttribute('color',new T.BufferAttribute(art.colors,3));
 geometry.setAttribute('field',new T.BufferAttribute(new Float32Array(art.positions.length/3),1));
 geometry.setIndex(new T.BufferAttribute(art.indices,1));geometry.computeVertexNormals();geometry.computeBoundingSphere();
 const mesh=new T.Mesh(geometry,matter);mesh.name='Haat submerged-toe silt shelves';
 mesh.receiveShadow=true;
 return {mesh,solids:[],refresh(){},dispose(){geometry.dispose();}};
}
