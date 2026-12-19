"""Build Kalabari Guava Landing. Original metre-scale mesh, glTF Y-up."""
from pathlib import Path
from collections import defaultdict
from math import *
from io import BytesIO
import struct, random, json, array, hashlib
from PIL import Image, ImageFont, ImageDraw
root=Path(__file__).parent
rng=random.Random(1977)
groups={}; name=''
def part(n):
 global name
 name=n; groups[n]=[[],[],[],[],[],{}]
def sub(a,b):return [x-y for x,y in zip(a,b)]
def add(a,b):return [x+y for x,y in zip(a,b)]
def sm(a,k):return [x*k for x in a]
def cross(a,b):return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
def norm(a):return sm(a,1/(sqrt(sum(i*i for i in a)) or 1))
def tint(rgb,k):return tuple(max(0,min(255,round(c*k))) for c in rgb)
def tri(a,b,c,color):
 xyz,no,uv,col,ix,reg=groups[name]
 n=norm(cross(sub(b,a),sub(c,a)))
 if sum(i*i for i in n)<.1:return
 lin=[max(0,min(255,round(255*((e/255+.055)/1.055)**2.4))) for e in color]+[255]
 for p in (a,b,c):
  tex= (p[0]*.63+p[2]*.43,p[1]*.71+p[2]*.83)
  key=tuple(round(k,4) for k in (*p,*n,*tex))+tuple(lin)
  j=reg.get(key)
  if j is None:
   j=len(xyz)//3;reg[key]=j;xyz.extend(p);no.extend(n);col.extend(lin);uv.extend(tex)
  ix.append(j)
def quad(a,b,c,d,col):
 tri(a,b,c,col);tri(a,c,d,col)
def box(x,y,z,w,h,l,c):
 a=[x-w/2,y,z-l/2];b=[x+w/2,y,z-l/2];e=[x+w/2,y,z+l/2];f=[x-w/2,y,z+l/2];A,B,E,F=([i,j+h,k] for i,j,k in (a,b,e,f))
 for q in [(b,a,A,B),(e,b,B,E),(f,e,E,F),(a,f,F,A),(F,E,B,A),(a,b,e,f)]:quad(*q,c)
def rod(a,b,r,c,n=6,r2=None):
 v=norm(sub(b,a));u=norm(cross(v,[0,1,0] if abs(v[1])<.95 else [1,0,0]));w=cross(v,u);r2=r if r2 is None else r2
 def ring(p,r,i):return add(p,add(sm(u,r*cos(tau*i/n)),sm(w,r*sin(tau*i/n))))
 for i in range(n):
  A=ring(a,r,i);B=ring(a,r,i+1);E=ring(b,r2,i+1);F=ring(b,r2,i)
  quad(A,B,E,F,c);tri(a,B,A,c);tri(b,F,E,c)
def ell(x,y,z,rx,ry,rz,c,s=8,k=4):
 def p(i,j):
  h=-pi/2+pi*j/k;a=tau*i/s
  return (x+rx*cos(h)*cos(a),y+ry*sin(h),z+rz*cos(h)*sin(a))
 for j in range(k):
  for i in range(s):quad(p(i,j),p(i,j+1),p(i+1,j+1),p(i+1,j),c)
wood=(110,74,47); pale=(183,149,95);cane=(188,157,101);brick=(150,82,57);stone=(137,124,102);iron=(92,103,103);rust=(142,91,67)
part('Brick plinth, eleven masonry treads and cheek walls')
box(.25,.22,0,7.5,2.78,10.6,brick)
# Running bond across sides and broad landings; recess slots between stretchers.
for j in range(8):
 for i in range(15):
  z=-5.24+(i+.5+(j%2)*.42)*.69
  if z<5.1:box(4.01,1.42+j*.184,z,.075,.166,.649,tint(brick,rng.uniform(.81,1.21)))
for j in range(11):
 x=4+j*.42;h=3-(j+1)*.16
 box(x+.21,.22,0,.42,h-.22,3.75,tint(brick,.92+.05*(j%3)))
 box(x+.21,h-.036,0,.418,.036,3.74,tint(stone,.92+.04*(j%4)))
 for v in [-1,1]:box(x+.21,.24,v*2.00,.42,h-.24+.15,.23,tint(brick,.91+.06*(j%2)))
part('Landing jetty planks, mooring rings and piles')
for i in range(34):
 z=-6.68+i*.40
 box(11.08,1.15,z,4.92,.09,.388,tint(wood,rng.uniform(.86,1.17)))
for x in [9.04,13.12]:
 for z in [-6.6,-3.4,0,3.4,6.6]:
  rod([x,-1.3,z],[x,1.19 if z==0 else 1.60,z],.13,wood,9,.104)
for z in [-6.55,6.55]:rod([8.8,1.43,z],[13.24,1.43,z],.053,wood,7)
part('Weigh shed • open portal / trusses / roof')
for z in [-4.58,-1.56,1.56,4.58]:
 for x in [-2.66,2.65]:
  box(x,3,z,.244,.42,.244,stone);box(x,3.42,z,.151,2.34,.151,wood)
  rod([x,5.12,z],[x+(.67 if x<0 else -.67),5.77,z],.069,pale,5)
 for a,b in [((-2.85,5.72),(2.85,5.72)),((-3.10,5.76),(0,7.10)),((0,7.10),(3.10,5.76)),((0,5.72),(0,7.10)),((-1.58,5.72),(0,6.97)),((1.58,5.72),(0,6.97))]:
  rod([*a,z],[*b,z],.062,wood,6)
for x in [-2.8,-1.5,0,1.5,2.8]:
 y=7.13-.418*abs(x);rod([x,y,-5.32],[x,y,5.32],.069,pale,7)
for side in [-1,1]:
 for i in range(115):
  z=-5.51+i*.096;w=.096
  for t in range(2):
   a=z+t*w*.5;b=a+w*.5;v=.025*t;v2=.025*(1-t)
   c=tint((137,146,139) if (i//10+side)%4 else rust,rng.uniform(.91,1.09))
   quad([0,7.23+v,a],[side*3.27,5.78+v,a],[side*3.27,5.78+v2,b],[0,7.23+v2,b],c)
# Tensioned cloth shade with suspended scalloped lip; breeze bends sheets, not collision.
box(0,5.01,4.65,2.83,.57,.05,(63,89,77))
part('Dyed shadecloth / ties')
for side,col in [(-1,(146,75,53)),(1,(54,105,96))]:
 for i in range(22):
  z=-4.52+i*.41;Z=z+.41
  def fn(z,t):return [side*(2.72+1.52*t),5.38-.42*t-.11*sin(pi*t)+.042*sin(z*2.6)*t,z]
  for j in range(3):quad(fn(z,j/3),fn(z,(j+1)/3),fn(Z,(j+1)/3),fn(Z,j/3),tint(col,.96+.05*(i%2)))
  a=fn(z,1);b=fn(Z,1);quad(a,b,add(b,[0,-.15-.08*sin(Z*3),0]),add(a,[0,-.15-.08*sin(z*3),0]),tint(col,.88))
 for z in [-4.53,4.5]:rod([side*4.2,4.97,z],[side*4.44,2.72,z+.7],.014,cane,4)
part('Trade counters / suspended beam balance')
for sign in [-1,1]:
 z=3.04*sign
 for x in [-1.45,1.45]:
  for v in [-.43,.43]:box(x,3,z+v,.103,.79,.103,wood)
 box(0,3.78,z,3.36,.105,1.04,tint(pale,.89)); box(0,3.35,z,3.19,.064,.91,wood)
rod([.20,5.69,-2.99],[.20,4.71,-2.99],.022,iron)
rod([-.55,4.57,-2.99],[.94,4.67,-2.99],.044,wood,6)
for x,h in [(-.51,4.57),(.90,4.67)]:
 for a in [0,2.09,4.18]:rod([x,h,-2.99],[x+.27*cos(a),4.18,-2.99+.27*sin(a)],.009,iron,4)
 ell(x,4.17,-2.99,.29,.045,.29,(102,110,105),12,4)
def basket(x,y,z,r,filled=True):
 global rng
 h=r*.69;n=12
 for i in range(n):
  a=i*tau/n;b=(i+1)*tau/n
  def p(a,rr,h):return [x+rr*cos(a),y+h,z+rr*sin(a)]
  quad(p(a,r*.70,0),p(b,r*.70,0),p(b,r,h),p(a,r,h),tint(cane,.8+.13*(i%3)))
  for j in [.23,.51,.80,1]:
   rr=r*(.70+j*.30);A=p(a,rr,h*j);B=p(b,rr,h*j);rod(A,B,.018 if j==1 else .011,wood if j==.51 else pale,4)
 if filled:
  for npt,rad,hh in [(8,.63,.88),(5,.39,1.19),(1,0,1.41)]:
   for i in range(npt):
    a=tau*i/npt+hh*1.33;s=r*rng.uniform(.165,.194)
    ell(x+rad*r*cos(a),y+hh*h,z+rad*r*sin(a),s,s*.92,s*.98,rng.choice([(150,165,61),(162,180,68),(133,155,59),(173,185,67),(126,149,48)]),6,3)
part('Cane hampers / guava and bruised fruit')
for x,z,r in [(-1.10,3.04,.45),(-.10,3.05,.44),(.91,3.00,.44),(-2.05,-2.05,.45),(-2.49,2.11,.41),(2.07,1.99,.38),(1.94,-2.12,.41)]:basket(x,3.889 if z>2.8 and abs(x)<1.5 else 3,z,r)
def boat(label,x,z,L,W,a,cover,seed):
 global rng
 rng=random.Random(seed);ca=cos(a);sa=sin(a)
 def P(u,y,v):return [x+ca*u+sa*v,y,z-sa*u+ca*v]
 def R(a,b,r,c,n=5):rod(P(*a),P(*b),r,c,n)
 def X(u,y,v):return [u,y,v]
 part(label+' / strakes and rowing thwarts')
 rows=[(-1,.052,.37),(-.85,.44,.20),(-.56,.80,.10),(-.23,.96,.04),(.14,1,0),(.50,.88,.08),(.80,.51,.18),(1,.055,.38)]
 ring=[]
 for t,k,tip in rows:
  v=L*t/2
  ring.append([P(u*W*k/2,h+tip,v) for u,h in [(-1,.89),(-.91,.68),(-.64,.51),(0,.47),(.64,.51),(.91,.68),(1,.89)]])
 for j in range(len(rows)-1):
  for k in range(6):quad(ring[j][k],ring[j][k+1],ring[j+1][k+1],ring[j+1][k],tint(wood,.57+(k%3)*.12+.05*(j%2)))
  for k in [0,6]:rod(ring[j][k],ring[j+1][k],.035,tint(pale,.8),5)
 for t in [-.54,-.21,.11,.47]:
  v=L*t/2;quad(P(-W*.39,.79,v-.11),P(W*.39,.79,v-.11),P(W*.39,.79,v+.11),P(-W*.39,.79,v+.11),pale)
 R((-.4,.82,-.48*L),(.66,1.20,.23*L),.033,pale)
 part(label+' / orchard cargo')
 for t in [-.46,-.08,.31]:
  c=P(0,.69,t*L/2);basket(c[0],c[1],c[2],W*.343)
 if cover:
  part(label+' / arched rain hood')
  for q in range(8):
   for j in range(12):
    def C(j,q): 
     ang=pi*j/12;return P(cos(ang)*W*.49,.87+sin(ang)*1.23,L*(.03+.31*q/8))
    quad(C(j,q),C(j+1,q),C(j+1,q+1),C(j,q+1),tint(cane,.86+.055*(j%3)+.045*(q%2)))
    if q in [0,4,7]:rod(C(j,q),C(j+1,q),.023,wood,5)
 part(label+' / mooring line')
 A=P(0,1.05,-L*.46);B=[13.12,1.52, max(-6.6,min(6.6,A[2]))];M=add(sm(add(A,B),.5),[0,-.25,0]);rod(A,M,.018,cane,5);rod(M,B,.018,cane,5)
boat('Boro cargo dingi',14.94,-1.71,7.60,1.67,-.08,True,456)
boat('Green guava skiff',17.35,1.65,6.56,1.44,.21,False,222)
boat('Second orchard boat',15.74,-8.62,5.86,1.39,-.13,False,785)
# Hanging bamboo price slats, basket washstand and water jars.
part('Street fittings / rinsing pots and slatted crates')
for x,z in [(-2,-3.5),(1.48,-3.7),(2.2,3.76)]:
 for k in range(4):box(x,3.09+.09*k,z,.79,.072,.48,tint(pale,.81+.11*(k%2)))
 for u in [-.35,.35]:box(x+u,3.04,z+.25,.055,.43,.047,wood)
for x,z in [(-1.12,-4.32),(-.66,-4.40),(.05,-4.37)]:
 ell(x,3.26,z,.20,.26,.20,(143,91,62),10,5);rod([x,3.44,z],[x,3.53,z],.106,wood,11,.108)
part('Packing shelter / weathered zinc and slatted rear')
# A lower gable next to the tall weigh house, set back from the street and boat stair.
px,pz=-2.8,-9.1;floor=3.03
box(px,2.40,pz,6.40,.63,4.70,tint(brick,.91))
for x in [-2.55,0,2.55]:
 for z in [-1.85,1.85]:rod([px+x,floor,pz+z],[px+x,5.25,pz+z],.078,wood,6)
 for z in [-1,1]:rod([px+x,5.2,pz+z*2.1],[px+x,6.27,pz],.065,pale,5)
 rod([px+x,5.18,pz-2.03],[px+x,5.18,pz+2.03],.067,wood,6)
for i in range(53):
 x=px-3.1+i*.117
 for z in [-1,1]:
  for j in [0,1]:
   u=x+j*.0585;v=x+(j+1)*.0585;r=.028*j;t=.028*(1-j)
   quad([u,6.32+r,pz],[v,6.32+t,pz],[v,5.17+t,pz+z*2.5],[u,5.17+r,pz+z*2.5],tint((158,139,118) if i//9%3 else (128,144,140),.97+.045*(i%2)))
for i in range(38):
 xx=px-2.92+i*.155
 box(xx,3.08,pz-1.92,.135,1.67+.10*sin(i),.058,tint(pale,.78+.15*(i%4)/3))
for i in range(7):
 x=px-2.15+(i%4)*1.17;z=pz-.7+(i//4)*1.29
 basket(x,floor,z,.43,filled=i<4)
part('Orchard shoulder / rough guava trunks, twigs and compound leaf masses')
rng.seed(6461)
for x,z,h in [(-6.7,-14.0,4.45),(-4.8,-15.7,4.1),(.8,-15.7,4.9),(-10.0,-12.6,4.9),(-11,7.1,5.25),(-16.5,7.8,4.9),(-9.2,-18.3,5.3)]:
 y=2.90;s=rng.random();stem=[x+.31,y+1.36,z-.14]
 rod([x,y-.12,z],stem,.17,tint(wood,1.10),7,.125)
 for i in range(5):
  a=tau*(i+s)/5;r=.66+.95*rng.random();b=[x+r*cos(a),y+2.1+rng.random()*.85,z+r*sin(a)]
  rod(stem,b,.087,tint(wood,1.24),6,.051)
  for j in [-1,1]:
   d=[b[0]+.85*cos(a+.50*j),y+h-.95+.5*rng.random(),b[2]+.85*sin(a+.50*j)]
   rod(b,d,.056,pale,5,.025)
   for k in range(3):
    xx=d[0]+rng.uniform(-.63,.63);yy=d[1]+rng.uniform(-.18,.51);zz=d[2]+rng.uniform(-.63,.63)
    ell(xx,yy,zz,rng.uniform(.59,.99),rng.uniform(.46,.73),rng.uniform(.7,1.03),rng.choice([(64,96,50),(73,102,53),(85,114,52),(91,119,54),(105,133,65)]),7,3)
part('Banana fringe / torn folded fronds')
rng.seed(544)
for x,z,h in [(-6.5,-6.7,2.8),(-7.25,-6,3.3),(-7.8,-7.9,3.0),(1.9,-12.2,2.75),(1.86,-13.10,3.4),(5.1,-14.0,2.4),(-7.2,7.7,3.4),(-8.8,8.3,2.8)]:
 y=2.83 if x<1 else 2.54;rod([x,y-.14,z],[x+.14,y+h-.5,z],.115,(130,142,69),8,.064)
 for j in range(7):
  a=j*tau/7+rng.uniform(-.2,.2);dx,dz=cos(a),sin(a);rr=rng.uniform(1.3,2.12);base=y+h-.65
  def F(t,w):return [x+.1+t*rr*dx-w*dz,base+.87*sin(pi*t*.92)-.35*t-.34*abs(w),z+t*rr*dz+w*dx]
  for k in range(6):
   t=k/6;tt=(k+1)/6;w=.32*sin(pi*t)**.65;ww=.32*sin(pi*tt)**.65
   rod(F(t,0),F(tt,0),.019,(148,160,78),4,.011)
   for s in [-1,1]:
    cut=.06 if k in (2,4) and j%2 else 0
    quad(F(t,0),F(t,s*w),F(tt-cut,s*ww),F(tt,0),tint((78,125,59) if s==1 else (99,141,64),.95+.045*(j%3)))
part('Bank, stitched raffia mats and handcart')
for z in [-4.14,3.87]:
 for i in range(11):
  u=(i-5)*.077;box(-1.85+u,3.005,z,.072,.025,1.21,tint(pale,.83+.13*(i%2)))
# Low two-wheeled cart parked to the side; path stays free.
x,z=-5.85,3.47
box(x,3.49,z,1.51,.102,.88,wood)
for i in range(8):box(x-.64+i*.18,3.585,z,.168,.041,.89,tint(pale,.85+.12*(i%2)))
for v in [-.54,.54]:
 for j in range(12):
  a=tau*j/12;b=tau*(j+1)/12;rod([x+.32*cos(a),3.22+.32*sin(a),z+v],[x+.32*cos(b),3.22+.32*sin(b),z+v],.035,wood,5)
  if j%2==0:rod([x,3.22,z+v],[x+.32*cos(a),3.22+.32*sin(a),z+v],.021,pale,4)
 rod([x-.50,3.52,z+v*.7],[x-1.63,3.31,z+v*.6],.035,wood,5)
basket(x+.23,3.63,z,.37,True)
part('Painted Bengali market sign')
quad([-1.38,5.56,4.68],[-1.38,5.03,4.68],[1.38,5.03,4.68],[1.38,5.56,4.68],(255,255,255))

def emit():
 g={'asset':{'version':'2.0','generator':'VIL original guava landing builder'},'scene':0,'scenes':[{'nodes':list(range(len(groups)))}],'nodes':[],'meshes':[],'materials':[{'name':'Weathered original palette / grain','doubleSided':True,'pbrMetallicRoughness':{'baseColorTexture':{'index':0},'roughnessFactor':.91,'metallicFactor':.01}}],'bufferViews':[],'accessors':[],'buffers':[{}],'images':[],'samplers':[{'wrapS':10497,'wrapT':10497}],'textures':[{'source':0,'sampler':0}]};bin=bytearray()
 def view(b,target=None):
  ix=len(g['bufferViews']);g['bufferViews'].append(dict(buffer=0,byteOffset=len(bin),byteLength=len(b),**({'target':target} if target else {})));bin.extend(b);bin.extend(b'\0'*((-len(bin))%4));return ix
 def acc(v,ct,ty,n,tag):
  V=array.array({5126:'f',5121:'B',5123:'H',5125:'I'}[ct],v);at={'bufferView':view(V.tobytes(),34963 if ty=='SCALAR' else 34962),'componentType':ct,'count':len(v)//n,'type':ty}
  if tag=='pos':at.update(min=[min(v[k::3]) for k in range(3)],max=[max(v[k::3]) for k in range(3)])
  if tag=='col':at['normalized']=True
  g['accessors'].append(at);return len(g['accessors'])-1
 im=Image.new('RGB',(64,64));im.putdata([(v,v,v) for v in [rng.randrange(224,255) for _ in range(4096)]]);io=BytesIO();im.save(io,format='PNG');g['images'].append({'mimeType':'image/png','bufferView':view(io.getvalue())})
 sign=Image.new('RGB',(384,80),(41,79,72));dr=ImageDraw.Draw(sign);dr.rectangle((4,4,379,75),outline=(219,186,111),width=2)
 font=ImageFont.truetype('/usr/share/fonts/truetype/noto/NotoSansBengali-Bold.ttf',44)
 dr.text((192,43),'পেয়ারা হাট',font=font,anchor='mm',fill=(247,229,172),language='bn');io=BytesIO();sign.save(io,format='PNG');g['images'].append({'mimeType':'image/png','bufferView':view(io.getvalue())})
 g['textures'].append({'source':1,'sampler':0});g['materials'].append({'name':'Hand-painted market sign','doubleSided':False,'pbrMetallicRoughness':{'baseColorTexture':{'index':1},'roughnessFactor':.91,'metallicFactor':0}})
 for name,(p,n,u,c,i,_) in groups.items():
  label=name=='Painted Bengali market sign'
  if label:u=[t for k in range(0,len(p),3) for t in ((p[k]+1.38)/2.76,(5.56-p[k+1])/.53)]
  prim={'attributes':{'POSITION':acc(p,5126,'VEC3',3,'pos'),'NORMAL':acc(n,5126,'VEC3',3,''),'TEXCOORD_0':acc(u,5126,'VEC2',2,''),'COLOR_0':acc(c,5121,'VEC4',4,'col')},'indices':acc(i,5123 if max(i)<65536 else 5125,'SCALAR',1,''),'material':int(label)}
  k=len(g['meshes']);g['meshes'].append({'name':name,'primitives':[prim]});g['nodes'].append({'name':name,'mesh':k})
 g['buffers'][0]['byteLength']=len(bin);j=json.dumps(g,separators=(',',':')).encode();j+=b' '*((-len(j))%4);f=struct.pack('<4sII',b'glTF',2,28+len(j)+len(bin))+struct.pack('<I4s',len(j),b'JSON')+j+struct.pack('<I4s',len(bin),b'BIN\0')+bin
 (root/'kalabari-guava-landing.glb').write_bytes(f);print(len(groups),'assemblies',sum(len(v[4])//3 for v in groups.values()),'triangles',len(f),'bytes',hashlib.sha256(f).hexdigest())
emit()
