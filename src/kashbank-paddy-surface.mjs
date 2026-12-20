// Original botanical impostors: narrow curving blades and drooping panicles with individually drawn grains.
// Generated once per mounted tile; PNG imports/network fetches are not needed.
function atlas(T){
 if(typeof document==='undefined')return null;
 const S=160,N=4,c=document.createElement('canvas');c.width=c.height=S*N;
 const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,S,S);
 function rng(seed){return()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);}
 for(let j=1;j<16;j++){
  const r=rng(j*33829+81);g.save();g.translate(j%N*S,Math.floor(j/N)*S);
  g.beginPath();g.rect(0,0,S,S);g.clip();
  const bladeColors=['#879545','#a4a652','#a8a652','#809043','#73863e','#a5ad66'];
  for(let k=0;k<43;k++){const x=78+(r()-.5)*31,ground=156-r()*8,h=55+69*r(),w=(r()-.5)*117,len=.9+1.45*r();
   g.beginPath();g.moveTo(x-len,ground);g.bezierCurveTo(x+w*.22-len,ground-h*.57,x+w*.43,ground-h*.95,x+w,ground-h*(.61+.22*r()));
   g.bezierCurveTo(x+w*.54+len,ground-h*.92,x+w*.18+len,ground-h*.45,x+len,ground);g.closePath();g.fillStyle=bladeColors[k%bladeColors.length];g.fill();}
  for(let k=0;k<16;k++){const x=76+(r()-.5)*38,ground=156-r()*6,dir=r()<.5?-1:1,w=(12+r()*41)*dir,h=86+r()*49,neck=x+w*.53,ny=ground-h;
   g.strokeStyle=k%2?'#94964c':'#a6a25a';g.lineWidth=1.65;g.beginPath();g.moveTo(x,ground);g.quadraticCurveTo(x+w*.16,ny-4,neck,ny);g.stroke();
   const dx=dir*(8+13*r()),dy=17+r()*20;g.lineWidth=1.05;g.beginPath();g.moveTo(neck,ny);g.quadraticCurveTo(neck+dx*.82,ny-4,neck+dx,ny+dy);g.stroke();
   for(let n=1;n<=7;n++){const t=n/8,bx=neck+dx*(1-(1-t)**2),by=ny+dy*t*t,z=dir*(2+r()*3.8);
    g.strokeStyle='#ac9d56';g.beginPath();g.moveTo(bx,by);g.quadraticCurveTo(bx+z,by+1,bx+z,by+5.2);g.stroke();
    for(let m=0;m<2;m++){g.fillStyle=(m+n)%3?'#c7af68':'#d7bc77';g.beginPath();g.ellipse(bx+z*(m?.52:1),by+(m?4.0:6.4),1.18,2.48,dir*-.28,0,Math.PI*2);g.fill();}}}
  g.restore();
 }
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.minFilter=T.LinearMipmapLinearFilter;
 tex.anisotropy=4;return tex;
}
export function paddySurface(T,soil){
 const map=atlas(T),m=new T.MeshStandardMaterial({map,vertexColors:true,side:T.DoubleSide,roughness:.97,alphaTest:.16});
 m.alphaToCoverage=!!map;
 if(soil){m.customProgramCacheKey=()=> 'vil-kashbank-harvest-surface-v2';
 m.onBeforeCompile=s=>{s.uniforms.fieldSoil={value:soil};
 s.vertexShader='attribute float skin;varying vec3 vFieldPoint;varying float vFieldSkin;\n'+s.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\n vFieldPoint=position;vFieldSkin=skin;');
 s.fragmentShader='uniform sampler2D fieldSoil;varying vec3 vFieldPoint;varying float vFieldSkin;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
  if(vFieldSkin>.5){
    vec2 p=vFieldPoint.xz;
    float a=texture2D(fieldSoil,p*.68).g-.5,b=texture2D(fieldSoil,mat2(.93,.36,-.36,.93)*p*.129).r-.5,coarse=texture2D(fieldSoil,p*.035).b-.5;
    diffuseColor.rgb*=1.+a*.92+b*.63+coarse*.4;
   if(vFieldSkin>1.5){float fibres=sin(vFieldPoint.y*13.+dot(p,vec2(176.,73.))+b*6.);diffuseColor.rgb*=1.+.14*fibres;}
  }`);};}
 return m;
}
