import {drawMapReference,fitMapReferenceViewport,loadMapReference,describeMapReference,REFERENCE_LEGEND} from './map-reference.mjs';
const canvas=document.querySelector('#reference'),ctx=canvas.getContext('2d');
const [out,plus,reset]=['zoom-out','zoom-in','reset'].map(id=>document.getElementById(id));
const status=document.querySelector('#status'),legend=document.querySelector('#legend');
for(const item of REFERENCE_LEGEND){
 const row=document.createElement('li'),swatch=document.createElement('i');swatch.style.background=item.color;swatch.setAttribute('aria-hidden','true');
 row.append(swatch,item.label);legend.append(row);
}
const levels=[1,1.5,2.2,3.2,4.8];let level=0,state={status:'loading'};
function show(){
 if(!ctx)return;
 const box=canvas.getBoundingClientRect(),w=box.width,h=box.height,dpr=Math.min(devicePixelRatio||1,2);
 canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
 ctx.setTransform(dpr,0,0,dpr,0,0);
 ctx.fillStyle='#162d2a';ctx.fillRect(0,0,w,h);
 describeMapReference(status,state);
 if(state.status!=='ready'||w<50||h<50)return;
 const v=fitMapReferenceViewport(state.layer,{width:w,height:h,padding:24,zoom:levels[level]});
 ctx.strokeStyle='#335048';ctx.lineWidth=.5;
 for(let x=Math.ceil(v.focus[0]/200)*200;x<v.focus[2];x+=200){const px=v.project(x,5000)[0];ctx.beginPath();ctx.moveTo(px,0);ctx.lineTo(px,h);ctx.stroke();}
 for(let z=Math.ceil(v.focus[1]/200)*200;z<v.focus[3];z+=200){const py=v.project(7000,z)[1];ctx.beginPath();ctx.moveTo(0,py);ctx.lineTo(w,py);ctx.stroke();}
 const count=drawMapReference(ctx,state.layer,v);
 describeMapReference(status,state,count);
 const [px,py]=v.project(7000,5000);
 ctx.strokeStyle='#fff1cc';ctx.lineWidth=2;ctx.beginPath();ctx.arc(px,py,5,0,Math.PI*2);ctx.stroke();
 out.disabled=level===0;plus.disabled=level===levels.length-1;reset.disabled=level===0;
 const scale=document.querySelector('#scale'),bar=scale.querySelector('span');
 const m=[200,100,50,25,10].find(n=>n/v.metresPerPixel<=w*.22)??10;
 scale.style.display='block';bar.style.width=m/v.metresPerPixel+'px';scale.querySelector('b').textContent=m+' m';
}
out.onclick=()=>{level=Math.max(0,level-1);show();};
plus.onclick=()=>{level=Math.min(level+1,levels.length-1);show();};
reset.onclick=()=>{level=0;show();};
new ResizeObserver(show).observe(canvas);
state=await loadMapReference();
show();
