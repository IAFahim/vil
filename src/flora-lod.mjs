import * as T from 'three';

const color=new T.Color();
function simplePlant(kind){
 const p=[],c=[],ix=[];
 function v(x,y,z,col){p.push(x,y,z);color.set(col);c.push(color.r,color.g,color.b);return p.length/3-1}
 function stem(x,z,h,rad,bend,col){let rings=[];
  for(const [t,r] of [[0,1],[.62,.83],[1,.67]]){const a=[];for(let j=0;j<5;j++){const k=j*Math.PI*2/5;a.push(v(x+bend*t*t+rad*r*Math.cos(k),t*h,z+rad*r*Math.sin(k),col))}rings.push(a);}
  for(let i=0;i<2;i++)for(let k=0;k<5;k++){let j=(k+1)%5;ix.push(rings[i][k],rings[i][j],rings[i+1][k],rings[i][j],rings[i+1][j],rings[i+1][k]);}
 }
 function blade(x,y,z,ang,len,w,lift,fall,col){const rx=Math.sin(ang),rz=Math.cos(ang),lw=Math.cos(ang),lz=-Math.sin(ang),pairs=[];
  for(let k=0;k<6;k++){const t=k/5,a=x+rx*len*t,b=z+rz*len*t,yy=y+Math.sin(t*Math.PI*.88)*lift-fall*t,ww=w*(.025+.97*Math.sin(Math.PI*t));
   pairs.push([v(a+lw*ww,yy,b+lz*ww,col),v(a-lw*ww,yy,b-lz*ww,col)]);}
  for(let k=0;k<pairs.length-1;k++){const [a,b]=pairs[k],[d,e]=pairs[k+1];ix.push(a,b,d,b,e,d);}
 }
 if(kind==='banana'){
  for(let j=0;j<2;j++){const x=j?.47:0,z=j?.36:0,h=j?1.68:2.35;stem(x,z,h,.12,0,0x819348);
   for(let k=0;k<7;k++){const a=k*2.4+j*.7;blade(x,h-.17*(k%3),z,a,j?1.25:1.88,.25+(k%3)*.055,.83+(k%4)*.11,.44+.17*(k%4),[0x507d38,0x6a8c3d,0x769647][k%3]);}}
 }else if(kind==='areca'){
  stem(0,0,7.55,.17,.40,0x8c8568);stem(.40,0,1.67,.12,0,0x78934c);
  for(let k=0;k<10;k++){const a=k*2.399,len=2.45+.12*(k%3),rx=Math.sin(a),rz=Math.cos(a);
   blade(.40,7.53,0,a,len,.055,.47,.58,0x6b7945);
   for(let j=1;j<6;j++){const t=j/6,x=.40+rx*len*t,z=rz*len*t,y=7.53+.47*Math.sin(t*Math.PI*.88)-.58*t;
    const span=.72*Math.sin(t*Math.PI)+.10;for(const side of [-1,1]){const an=a+side*.95;
     const base=v(x,y,z,0x667c42),tip=v(x+Math.sin(an)*span,y-.31,z+Math.cos(an)*span,0x708843),rear=v(x-rx*.12,y+.02,z-rz*.12,0x688344);
     ix.push(base,tip,rear);}}}
 }else{for(let k=0;k<41;k++){const a=k*2.399,r=(k%7)*.20;blade(Math.sin(a)*r*.87,0,Math.cos(a)*r,a,.22+.15*(k%3),.018,.85+.08*(k%5),0,0x7e8b54);}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.setIndex(ix);g.computeVertexNormals();return g;
}
export const lodGeo={banana:simplePlant('banana'),areca:simplePlant('areca'),reedbed:simplePlant('reedbed')};
export const lodMat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.96});
