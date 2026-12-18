"""Kashbank: original char-inspired riverside environment, measured local ground datum."""
import bpy,sys,math,random,json,gzip,os,tempfile
from pathlib import Path
from mathutils import Vector
from math import sin,cos,pi,tau
A,O=map(lambda p:Path(p).resolve(),sys.argv[sys.argv.index('--')+1:])
L=json.loads((O/'design/layout-site.json').read_text());D=L['model'];DECK=D['deck'];O.mkdir(exist_ok=True,parents=True)
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.context.scene.unit_settings.system='METRIC'
M=bpy.data.materials.new('Kashbank | earthen fill, wood, zinc and cane');M.use_nodes=True;n=M.node_tree.nodes;link=M.node_tree.links;bs=n.get('Principled BSDF')
for key in ('color','orm','normal'):
 im=bpy.data.images.load(str(A/(key+'.png')));im.name='Kashbank original '+key
 if key!='color':im.colorspace_settings.name='Non-Color'
 im.pack();im.filepath='//'+key+'.png'
 for f in im.packed_files:f.filepath=im.filepath
 t=n.new('ShaderNodeTexImage');t.name=key;t.image=im
link.new(n['color'].outputs[0],bs.inputs['Base Color'])
s=n.new('ShaderNodeSeparateColor');link.new(n['orm'].outputs[0],s.inputs[0]);link.new(s.outputs[1],bs.inputs['Roughness']);link.new(s.outputs[2],bs.inputs['Metallic'])
s=n.new('ShaderNodeNormalMap');s.inputs['Strength'].default_value=.53;link.new(n['normal'].outputs[0],s.inputs[1]);link.new(s.outputs[0],bs.inputs['Normal'])
K={k:i for i,k in enumerate(['silt','earth','brick','mortar','bamboo','woven','timber','bleached','lime','blue','rust','tin','reed','cloth','jute','leaf'])}
def uv(k,u,v):
 i=K[k];return ((i%4*128+4.5+119*u)/512,1-(i//4*128+4.5+119*(1-v))/512)
def pose(x=0,y=0,z=0,a=0):
 c,s=cos(a),sin(a);return lambda p:(x+p[0]*c+p[2]*s,z-p[0]*s+p[2]*c,y+p[1])
identity=pose()
def collection(name):
 c=bpy.data.collections.new(name);bpy.context.scene.collection.children.link(c);return c
C=collection('01 | Court, both approaches and stepped grade')
class Part:
 def __init__(self,name,t=identity):
  self.name=name;self.t=t;self.v=[];self.idx={};self.f=[];self.u=[];self.s=[]
 def point(self,p):
  x,z,y=self.t(p);key=tuple(round(w,6)for w in (x,-z,y))
  if key not in self.idx:self.idx[key]=len(self.v);self.v.append(key)
  return self.idx[key]
 def face(self,p,k,t=None,s=False):
  N=len(p)
  if t is None:t=[(0,0),(1,0),(1,1),(0,1)] if N==4 else [(.5+.49*cos(tau*i/N),.5+.49*sin(tau*i/N))for i in range(N)]
  keep=[];seq=[]
  for q,vc in zip(p,t):
   ix=self.point(q)
   if ix not in keep:keep.append(ix);seq.append(uv(k,*vc))
  if len(keep)<3:return
  self.f.append(keep);self.u.extend(seq);self.s.append(s)
 def finish(self):
  faces=[];charts=[];smooth=[];open_faces={};skip=set();start=0
  for i,f in enumerate(self.f):
   key=tuple(sorted(f));j=open_faces.get(key)
   if j is not None:
    old=self.f[j][::-1];a=old.index(f[0]);assert old[a:]+old[:a]==f
    # Touching stacked wall volumes possess two opposed internal polygons. Neither renders.
    skip.add(j);skip.add(i);open_faces.pop(key)
   else:open_faces[key]=i
   charts.append(self.u[start:start+len(f)]);start+=len(f)
  uv_data=[]
  for i,f in enumerate(self.f):
   if i not in skip:faces.append(f);smooth.append(self.s[i]);uv_data.extend(charts[i])
  m=bpy.data.meshes.new(self.name);m.from_pydata(self.v,[],faces);m.update();m.materials.append(M)
  o=bpy.data.objects.new(self.name,m);C.objects.link(o);m.polygons.foreach_set('use_smooth',smooth)
  m.uv_layers.new(name='Kashbank swatches').data.foreach_set('uv',[v for pair in uv_data for v in pair])
  return o
Y=Vector((0,1,0));Z=Vector((0,0,1));X=Vector((1,0,0))
def box(p,x,y,z,w,h,d,k,mats=None,skew=0.):
 Q=[(x+a*w/2+c*skew,y+c*h/2,z+b*d/2)for a,b,c in [(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]]
 for i,ids in enumerate([(0,1,2,3),(4,7,6,5),(1,0,4,5),(3,2,6,7),(0,3,7,4),(2,1,5,6)]):
  p.face([Q[j]for j in ids],mats.get(i,k)if mats else k)
def beam(p,a,b,w,d,k):
 a,b=Vector(a),Vector(b);f=(b-a).normalized();u=f.cross(Z if abs(f.z)<.95 else Y).normalized()*w/2;v=f.cross(u).normalized()*d/2
 q=[u+v,-u+v,-u-v,u-v]
 for j in range(4):p.face([a+q[j],a+q[(j+1)%4],b+q[(j+1)%4],b+q[j]],k)
 p.face([a+w for w in q[::-1]],k);p.face([b+w for w in q],k)
def tube(p,points,rs,k,N=7,cap=True,smooth=True):
 points=[Vector(a)for a in points];rings=[];prev=None
 for j,c in enumerate(points):
  d=(points[min(j+1,len(points)-1)]-points[max(0,j-1)]).normalized()
  u=prev-d*prev.dot(d)if prev is not None else d.cross(Z if abs(d.z)<.91 else X)
  if u.length<.02:u=d.cross(X if abs(d.x)<.91 else Y)
  u.normalize();v=d.cross(u);prev=u
  rings.append([c+rs[j]*(u*cos(tau*i/N)+v*sin(tau*i/N))*(1+.035*cos(tau*i/N*3))for i in range(N)])
 for j,(a,b) in enumerate(zip(rings,rings[1:])):
  for i in range(N):
   l=(i+1)%N;p.face([a[i],a[l],b[l],b[i]],k,[(i/N,0),((i+1)/N,0),((i+1)/N,1),(i/N,1)],smooth)
 if cap:p.face(rings[0][::-1],k);p.face(rings[-1],k)
 return rings
def pot(p,x,y,z,levels,k,RN=9,aspect=1.0,cap=True):
 # ring order in XZ is reversed so profile sweeps outward around +Y
 b=[[(x+rad*cos(tau*i/RN),y+h,z-rad*aspect*sin(tau*i/RN))for i in range(RN)]for h,rad in levels]
 for e,f in zip(b,b[1:]):
  for i in range(RN):
   j=(i+1)%RN;p.face([e[i],e[j],f[j],f[i]],k,[(i/RN,0),((i+1)/RN,0),((i+1)/RN,1),(i/RN,1)],True)
 p.face(b[0][::-1],k)
 if cap:p.face(b[-1],k)
def bw(p,x,z,b,t,r=.064):
 tube(p,[(x,b,z),(x+.012,(b+t)*.5,z),(x+.004,t,z)],[r,r*.96,r*.88],'bamboo',8)
 for j in (1,2,3):
  if t-b<.95:break
  y=b+(t-b)*j/4;tube(p,[(x+.007,y-.012,z),(x+.007,y+.012,z)],[r*1.035,r*.992],'bamboo',7,False)
def lat(a,b,t):return a+(b-a)*t
R=random.Random(501374)
# The fill's toe follows measured triangles. The fitted skirt does not replace site terrain.
p=Part('Court | compacted fill and contoured perimeter')
top=D['terracePolygon'];toe=[(r['x'],r['h']-.048,r['z'])for r in D['toe']]
for j in range(len(top)):
 x,z=top[j];u,v=top[(j+1)%len(top)];e=toe[j];f=toe[(j+1)%len(top)]
 if j==2:
  spans=[(0,(-1.34-x)/(u-x)),((1.34-x)/(u-x),1)]
 elif j==8:
  spans=[(0,(1.36-x)/(u-x)),((-1.36-x)/(u-x),1)]
 else:spans=[(0,1)]
 for a,b in spans:
  if b-a<.0001:continue
  nParts=max(1,round(math.hypot(u-x,v-z)*(b-a)/.86))
  for i in range(nParts):
   t=lat(a,b,i/nParts);s=lat(a,b,(i+1)/nParts)
   ac=(lat(x,u,t),DECK,lat(z,v,t));bc=(lat(x,u,s),DECK,lat(z,v,s))
   dc=tuple(lat(q,w,t)for q,w in zip(e,f));cc=tuple(lat(q,w,s)for q,w in zip(e,f))
   p.face([ac,bc,cc,dc],'earth' if i%6 else 'silt')
# World-scale planar square UVs. Clip only edge squares; interior has no fan-shaped stretching.
def clip_cell(poly,axis,n,s):
 if not poly:return []
 cut=[];a=poly[-1]
 for b in poly:
  u=(a[axis]-n)*s;v=(b[axis]-n)*s
  if (u>=0)!=(v>=0):cut.append(tuple(lat(x,y,u/(u-v))for x,y in zip(a,b)))
  if v>=0:cut.append(tuple(b))
  a=b
 return cut
size=2.75
for i in range(-7,7):
 for j in range(-5,5):
  x,z=i*size,j*size
  pp=clip_cell(clip_cell(clip_cell(clip_cell(top,0,x,1),0,x+size,-1),1,z,1),1,z+size,-1)[::-1]
  if len(pp)>=3:p.face([(u,DECK,v)for u,v in pp],'silt',[((u-x)/size,(v-z)/size)for u,v in pp])
p.finish()
def track(name,rows,kind):
 p=Part(name)
 for j,(a,b) in enumerate(zip(rows,rows[1:])):
  for i in range(len(a)-1):
   c=[a[i],b[i],b[i+1],a[i+1]]
   if a[0]['z']>b[0]['z']:c=c[::-1]
   p.face([(q['x'],q['y'],q['z'])for q in c],kind if not j%8 else 'silt')
  for i in (0,len(a)-1):
   top=[(q['x'],q['y'],q['z'])for q in (a[i],b[i])]
   under=[(q['x']+(-1 if i==0 else 1)*min(.50,max(0,q['y']-q['h'])),q['h']-.025,q['z'])for q in (b[i],a[i])]
   p.face(top+under,'earth')
 return p
p=track('Levee walk | 2.70 m dry, graded and tied against silting',D['main'],'silt')
for s in (-1,1):
 for j in range(5,len(D['main'])-4,4):
  a=D['main'][j][0 if s<0 else -1];z=a['z'];k=a['y'];x=s*1.41
  box(p,x,k-.024,z,.16,.068,.77,'brick',skew=R.uniform(-.019,.017))
p.finish()
p=track('Riverward walk | uphill bank route ending on actual dry ground',D['rear'],'silt');p.finish()
p=Part('River steps | four actual treads and narrow handrails')
for j,o in enumerate(D['steps']):
 h=o['height'];a,b=o['near'],o['far'];z=(a+b)/2
 box(p,0,(h-.052)/2,z,2.49,h+.052,a-b+.003,'brick',{1:'mortar'})
 box(p,0,h-.019,b+.050,2.47,.034,.105,'mortar')
 for s in (-1,1):
  x=s*1.30;box(p,x,h-.05,z,.18,.13,a-b+.02,'brick')
for s in (-1,1):
 x=s*1.34
 for z,h in [(D['steps'][0]['near']+.07,DECK),(D['steps'][2]['near'],D['steps'][1]['height']),(D['rearFloor'],D['steps'][-1]['height'])]:
  bw(p,x,z,h,h+1.05,.043)
 beam(p,(x,DECK+.98,-12.65),(x,D['steps'][-1]['height']+.98,D['rearFloor']-.025),.055,.052,'wood' if 'wood'in K else 'timber')
p.finish()
# Dry verge shelter, wind-worn retainer and river sightline. Posts are outside navigation paths.
p=Part('Court edge | small staked earth supports and stitched mat')
for j in range(42):
 z=-10+j*.49
 if j%17 in (14,15):continue
 for s in (-1,1):
  x=s*(17.65+.17*sin(j*.79));bw(p,x,z,.16,.67+.06*sin(j),.028)
for s in (-1,1):
 for z in (-7.6,-2.8,3.8):
  beam(p,(s*17.63,.53,z-2),(s*17.63,.53,z+2),.08,.075,'bamboo')
# Two short laced gate panels mark the free width of the public approach.
for s in (-1,1):
 for j in range(8):
  x=s*(1.69+j*.305);bw(p,x,12.78,DECK-.01,DECK+.81+.06*sin(j*.7),.04)
 for y in (DECK+.21,DECK+.64):
  beam(p,(s*1.66,y,12.80),(s*3.86,y,12.80),.045,.053,'bamboo')
 for j in range(5):
  x=s*(1.73+j*.39)
  beam(p,(x,DECK+.20,12.83),(x+s*.36,DECK+.64,12.83),.024,.034,'bamboo')
p.finish()
def wall(p,x0,x1,z,b,h,k,vertical='x',trim=True):
 if x1-x0<=.02 or h-b<=.02:return
 if vertical=='x':box(p,(x0+x1)/2,(b+h)/2,z,x1-x0,h-b,.104,k)
 else:box(p,z,(b+h)/2,(x0+x1)/2,.104,h-b,x1-x0,k)
 if not trim or k!='blue':return
 # Real shallow folded siding ribs; the support behind them has continuous volume.
 for j in range(max(1,round((x1-x0)/.20))):
  u=x0+.105+j*(x1-x0)/max(1,round((x1-x0)/.20))
  if u>x1-.027:continue
  if vertical=='x':box(p,u,(b+h)/2,z+.064,.018,h-b-.02,.027,'blue')
  else:box(p,z+.064,(b+h)/2,u,.027,h-b-.02,.018,'blue')
def inside_roof(p,w,d,e,h,hip,pallet):
 hW=w/2;hD=d/2;lr=hW*.71 if hip else hW
 steps=round(w/.77)
 for side in (-1,1):
  for i in range(steps):
   color=pallet[(i*37+side*5)%len(pallet)]
   if i%7==5:color='faded' if 'faded'in K else'tin'
   for j in range(16):
    x0=-hW+w*(i+j/16)/steps;x1=-hW+w*(i+(j+1)/16)/steps
    d0=.015*(1-cos(j*pi/2));d1=.015*(1-cos((j+1)*pi/2))
    def tip(x,d):
     f=max(0,(abs(x)-lr)/(hW-lr)) if hip else 0.
     return (x,h-(h-e)*f+d,side*hD*f)
    aa=(x0,e+d0,side*hD);bb=(x1,e+d1,side*hD);c=tip(x1,d1);dd=tip(x0,d0)
    uvs=[(j/16,0),((j+1)/16,0),((j+1)/16,1),(j/16,1)]
    p.face([aa,bb,c,dd]if side>0 else [dd,c,bb,aa],color,uvs if side>0 else uvs[::-1])
  beam(p,(-hW,e-.022,side*hD),(hW,e-.022,side*hD),.093,.124,'bleached')
 if hip:
  for s in (-1,1):
   q=[(s*hW,e+.006,-hD),(s*hW,e+.006,hD),(s*lr,h+.014,0)]
   p.face(q if s>0 else q[::-1],'tin')
   for zi in (-hD,hD):beam(p,(s*hW,e+.029,zi),(s*lr,h+.024,0),.08,.056,'tin')
 beam(p,(-lr,h+.050,0),(lr,h+.050,0),.139,.109,'tin')
def awning(p,w,z0,z1,h0,h1,k):
 n=max(3,round(w/.8))*14
 for i in range(n):
  a=-w/2+w*i/n;b=-w/2+w*(i+1)/n
  s=.017*cos(i*pi/2);t=.017*cos((i+1)*pi/2)
  p.face([(a,h0+s,z0),(a,h1+s,z1),(b,h1+t,z1),(b,h0+t,z0)],k,[(i%14/14,0),(i%14/14,1),(((i%14)+1)/14,1),(((i%14)+1)/14,0)])
 beam(p,(-w/2,h1-.030,z1),(w/2,h1-.030,z1),.072,.111,'timber')
def charpoy(p,x,y,z,w=1.30,d=1.88):
 box(p,x,y+.46,z,w,.083,d,'woven')
 for s in(-1,1):
  for t in(-1,1):tube(p,[(x+s*(w*.5-.058),y,z+t*(d*.5-.053)),(x+s*(w*.5-.058),y+.48,z+t*(d*.5-.053))],[.049,.04],'timber',7)
  beam(p,(x+s*w*.48,y+.43,z-d/2),(x+s*w*.48,y+.43,z+d/2),.076,.065,'timber')
 box(p,x,y+.516,z-.12,w*.809,.026,d*.54,'cloth')
def grate(p,cx,z,w,b,h,shutter=True):
 for sx in (-1,1):box(p,cx+sx*w/2,b+h/2,z,.057,h,.152,'timber')
 for sy in (b,b+h):box(p,cx,sy,z,w+.10,.047,.157,'bleached')
 for j in range(6):
  x=cx-w/2+(j+1)*w/7;tube(p,[(x,b+.018,z),(x,b+h-.017,z)],[.015,.013],'bamboo',5)
 if shutter:
  for s in(-1,1):
   x=cx+s*(w*.5+.178);box(p,x,b+h*.51,z+.053,.315,h*.97,.059,'blue')
   for j in range(4):box(p,x,b+h*(j+1)/5,z+.091,.272,.037,.035,'timber')
def dwelling(H,i):
 global C
 C=collection(f'0{i+2} | '+H['label']);T=pose(H['x'],DECK,H['z'],H['yaw']);w=H['w'];d=H['d'];a=w/2;b=d/2;f=H['floor'];pr=H['porch'];wallTop=f+2.49;roofPay=['tin' if k=='faded' else k for k in H['roofPallet']]
 p=Part(H['label']+' | plinth, threshold, open floor',T)
 box(p,0,f/2,pr*.50,w+.167,f,d+pr+.195,'mortar',{3:'brick',2:'brick'})
 box(p,.2,f*.24,b+pr+.28,1.65,f*.48,.40,'brick',{1:'mortar'})
 box(p,.2,f*.74,b+pr+.105,1.67,f*.52,.29,'brick',{1:'mortar'})
 p.finish()
 p=Part(H['label']+' | walls, open door, shutters and partition',T)
 key={'lime':'lime','blue':'blue','cane':'woven'}[H['walling']];lo='brick' if i==0 else ('blue' if i==2 else 'timber')
 center=.20;left=center-.57;right=center+.57;
 # Offsets keep woodwork and the shuttered openings away from the arrival line.
 windows=[(-a*.66,.92 if i<2 else .84),(a*.65,1.04 if i==1 else .86)]
 spans=[(-a,windows[0][0]-windows[0][1]/2),(windows[0][0]+windows[0][1]/2,left),(right,windows[1][0]-windows[1][1]/2),(windows[1][0]+windows[1][1]/2,a)]
 for x0,x1 in spans:
  wall(p,x0,x1,b,f,f+.37,lo)
  wall(p,x0,x1,b,f+.37,wallTop,key)
 for cx,ww in windows:
  wall(p,cx-ww/2,cx+ww/2,b,f,f+1.08,key)
  wall(p,cx-ww/2,cx+ww/2,b,f+1.88,wallTop,key)
  grate(p,cx,b+.024,ww,f+1.08,.80,i!=2)
 wall(p,left,right,b,f+2.14,wallTop,key)
 for x in (left-.012,right+.012):box(p,x,f+1.07,b,.081,2.14,.145,'timber')
 box(p,center,f+2.16,b,1.168,.068,.174,'bleached')
 # Leaf is stored along the wall in the actual open pose, not across the door.
 box(p,right+.108,f+1.067,b-.45,.054,2.061,.86,'blue')
 for zdim in (b-.68,b-.24):box(p,right+.072,f+1.273,zdim,.031,.038,.23,'timber')
 wall(p,-a,a,-b,f,f+.31,lo);wall(p,-a,a,-b,f+.31,wallTop,key)
 for sx in (-1,1):
  zz=sx*a;loz=-.60;hiz=.54
  for zmin,zmax in [(-b,loz),(hiz,b)]:
   wall(p,zmin,zmax,zz,f,f+.32,lo,'z')
   wall(p,zmin,zmax,zz,f+.32,wallTop,key,'z')
  wall(p,loz,hiz,zz,f,f+1.24,key,'z')
  wall(p,loz,hiz,zz,f+2.01,wallTop,key,'z')
  for zed in (loz,hiz):box(p,zz,f+1.62,zed,.142,.817,.057,'timber')
  for i0 in (1,2,3,4,5):tube(p,[(zz,f+1.25,lat(loz,hiz,i0/6)),(zz,f+1.99,lat(loz,hiz,i0/6))],[.014,.014],'bamboo',5)
  for hi in (f+1.25,f+2.01):box(p,zz,hi,.5*(loz+hiz),.164,.065,hiz-loz+.05,'bleached')
 if i<2:
  # Each sleeping partition has a full-height crossing near its rear end.
  for za,zb in [(-b,-b+.56),(-.37,b-.77)]:wall(p,za,zb,-.83,f,f+2.17,'woven','z')
 p.finish()
 p=Part(H['label']+' | runged frame and covered veranda',T)
 for sx in (-1,1):
  for zz in [-b+.14,b-.12,b+pr-.11]:
   x=sx*(a-.13)
   box(p,x,f+.075,zz,.195,.15,.207,'brick');bw(p,x,zz,f+.15,f+2.40 if zz<b else f+2.30,.068)
  # Diagonal knee ties in front leave the door itself open above 2.12 m.
  x=sx*(a-.05);z=b+pr-.11
  beam(p,(x,f+1.74,z),(x-sx*.56,f+2.29,z),.084,.068,'timber')
 for z in (-b,b,b+pr-.11):beam(p,(-a,f+2.42 if z<=b else f+2.29,z),(a,f+2.42 if z<=b else f+2.29,z),.104,.135,'timber')
 for j in range(5):
  x=-a+w*j/4
  for side in (-1,1):beam(p,(x,f+2.46,side*(b+.28)),(x,f+H['ridge']-.17,0),.078,.105,'bleached')
  beam(p,(x,f+2.48,b-.15),(x,f+2.30,b+pr+.20),.056,.090,'timber')
 for side in(-1,1):
  for y in (.65,1.07):
   beam(p,(side*(a-1.20),f+y,b+pr-.10),(side*(a-.13),f+y,b+pr-.10),.046,.061,'bamboo')
 p.finish()
 p=Part(H['label']+' | zinc folds, ridge and rain shade',T)
 inside_roof(p,w+1.06,d+.91,f+2.56,f+H['ridge'],H['roof']=='hip',roofPay)
 awning(p,w+.56,b-.18,b+pr+.29,f+2.68,f+2.33,'rust' if i==0 else ('tin' if i==2 else 'blue'))
 # Visually drain a short end of the eave; no player path block.
 tube(p,[(a+.12,f+2.32,b+pr+.18),(a+.28,f+2.29,b+pr+.32),(a+.30,f+.25,b+pr+.34)],[.037,.036,.034],'tin',7,False)
 p.finish()
 p=Part(H['label']+' | woven bed, jars and daily tools',T)
 charpoy(p,-a+.98,f,-.48,1.25,2.07 if i<2 else 1.78)
 for j in range(3):
  x=a-.50-j*.40;z=-b+.36+.07*sin(j*2)
  rr=.129*(1+.15*sin(j));pot(p,x,f,z,[(0,.066),(.087,rr*.95),(.215,rr),(.266,.078),(.282,.070)],'rust' if j==1 else 'mortar',10,1.0,True)
 shelfZ=-b+.18;shelfX=a-1.52
 for y in (f+.64,f+1.62):
  box(p,shelfX,y,shelfZ,1.61,.046,.38,'timber')
  for a0 in(-.59,.59):beam(p,(shelfX+a0,y-.04,shelfZ+.06),(shelfX+a0,y-.31,shelfZ-.14),.054,.054,'bamboo')
 box(p,shelfX+.24,f+.763,shelfZ,.46,.205,.249,'woven')
 for v in (-.52,-.17,.27):pot(p,shelfX+v,f+1.65,shelfZ,[(0,.071),(.12,.077),(.15,.059),(.17,.070)],'tin' if v<0 else 'rust',7)
 # Veranda's short bench sits entirely outside the center aisle.
 x=-a+.60;z=b+.75
 box(p,x,f+.49,z,1.13,.065,.38,'bleached')
 for dx in(-.38,.38):
  for dz in(-.105,.105):box(p,x+dx,f+.242,z+dz,.059,.471,.063,'timber',skew=.015)
 p.finish()
for i,H in enumerate(L['houses']):dwelling(H,i)
C=collection('05 | Net mending veranda and community courtyard furnishings')
W=L['work'];T=pose(W['x'],DECK,W['z'],W['yaw']);w=W['w'];d=W['d'];a=w/2;b=d/2
p=Part('Work shelter | raised timber feet and open roof',T)
for x in (-a+.12,a-.12):
 for z in (-b+.09,b-.08):
  box(p,x,.13,z,.225,.26,.224,'brick')
  bw(p,x,z,.266,2.69 if z<0 else 2.40,.074)
  beam(p,(x,1.92,z),(x-math.copysign(.60,x),2.49 if z<0 else 2.30,z),.083,.092,'timber')
for q in(-b,b):beam(p,(-a,2.67 if q<0 else 2.39,q),(a,2.67 if q<0 else 2.39,q),.087,.126,'timber')
awning(p,w+.78,-b-.32,b+.29,2.77,2.42,'tin')
for q in (-a+.13,-a+w*.33,0,a-w*.33,a-.13):beam(p,(q,2.68,-b-.1),(q,2.38,b+.2),.064,.089,'bleached')
# Rear woven privacy screen and cross rail; the front/work access stays clear.
wall(p,-a,a,-b+.12,.22,1.22,'woven')
for y in(.32,1.22):beam(p,(-a,y,-b+.08),(a,y,-b+.08),.042,.043,'bamboo')
p.finish()
p=Part('Work shelter | mending bench, float cord and shallow fish trays',T)
box(p,-.27,.80,-.51,3.40,.077,.68,'bleached')
for x in (-1.68,1.12):
 for z in (-.72,-.28):box(p,x,.41,z,.082,.78,.085,'timber')
beam(p,(-1.70,.33,-.70),(1.16,.33,-.70),.056,.074,'timber')
for x in(-1.19,-.15,.83):
 pot(p,x,.850,-.56,[(0,.21),(.055,.32),(.136,.325),(.126,.294),(.058,.246)],'woven',11,.87,True)
# Actual sagging net, slender dark cord with gaps (not a plane or alpha sheet).
for x in(-2.47,-.27):
 beam(p,(x,2.641,-b),(x,2.595,-1.235),.056,.078,'timber')
 beam(p,(x,2.60,-1.30),(x,2.43,-1.30),.014,.014,'jute')
beam(p,(-2.51,2.430,-1.299),(-.244,2.43,-1.299),.039,.041,'bamboo')
for i in range(14):
 x=-2.46+i*.164;y=2.27-.10*cos(i*pi/13)
 beam(p,(x,2.43,-1.30),(x,y,-1.30),.006,.007,'jute')
 beam(p,(x,y,-1.30),(x+.33,1.30+.09*cos(i*.45),-1.34),.010,.009,'jute')
for j in range(8):
 t=j/7;x0=-2.46+.33*t;x1=-2.46+13*.164+.33*t;y=2.26-.95*t
 beam(p,(x0,y,-1.306),(x1,y-.065,-1.336),.009,.010,'jute')
for i in range(12):
 x=-2.39+i*.174;pot(p,x,1.291+.09*cos(i*.45),-1.338,[(0,.016),(.043,.024),(.070,.017)],'brick',6)
p.finish()
p=Part('Shared court | laid jute, grain tray and household dailies')
def mat(p,x,y,z,w,h):
 # Raised woven edges and staggered cloth rows rather than a giant generic floor decal.
 for j in range(7):
  for i in range(5):
   a=x-w/2+w*i/5;b=x-w/2+w*(i+1)/5;c=z-h/2+h*j/7;d=z-h/2+h*(j+1)/7
   pp=[(a,y+.012*cos(i*.8+j*.9),c),(a,y+.012*cos(i*.8+(j+1)*.9),d),(b,y+.012*cos((i+1)*.8+(j+1)*.9),d),(b,y+.012*cos((i+1)*.8+j*.9),c)]
   p.face(pp,'jute',[(i/5,j/7),(i/5,(j+1)/7),((i+1)/5,(j+1)/7),((i+1)/5,j/7)])
 for z0 in(z-h/2,z+h/2):beam(p,(x-w/2,y+.016,z0),(x+w/2,y+.016,z0),.026,.025,'woven')
mat(p,-5.1,DECK+.025,5.50,2.19,2.37)
for i in range(16):
 x=-5.1+R.uniform(-.93,.93);z=5.5+R.uniform(-.92,1.0)
 a,b=R.uniform(-.29,.29),R.uniform(-.22,.24)
 beam(p,(x,DECK+.055,z),(x+a,DECK+.060,z+b),.022,.020,'jute')
for j in range(3):
 x=5.72+j*.39;z=3.27+math.sin(j*2)*.17;rr=.119+j*.012
 pot(p,x,DECK,z,[(0,.083),(.071,rr),(.181,rr),(.224,rr*.65),(.246,rr*.71)],'rust' if j!=1 else 'tin',10)
# Raised covered wash/pump. The walking approach is west and the drain faces east.
box(p,5.46,DECK+.070,3.13,1.42,.14,1.17,'mortar')
for x,z,w,d in [(5.46,2.58,1.39,.071),(5.46,3.70,1.39,.071),(6.14,3.13,.071,1.17)]:
 box(p,x,DECK+.145,z,w,.059,d,'mortar')
tube(p,[(5.42,DECK+.14,3.10),(5.42,DECK+.83,3.10),(5.42,DECK+1.22,3.10)],[.11,.092,.10],'blue',10)
tube(p,[(5.42,DECK+1.03,3.13),(5.42,DECK+1.02,3.37),(5.42,DECK+.84,3.43)],[.043,.044,.034],'blue',8,False)
beam(p,(5.42,DECK+1.12,3.09),(5.42,DECK+1.49,2.67),.034,.041,'tin')
for dx in(-.10,.16):box(p,5.43+dx,DECK+.154,3.13,.037,.026,1.15,'brick')
p.finish()
C=collection('06 | Windbreaks and reusable small crops')
p=Part('Mixed stems | banana screens and bamboo by the raised bank')
def sprig(x,z,sz,a):
 base=Vector((x,DECK-.03,z));tip=base+Vector((.065*sz,2.7*sz,.120*sz))
 tube(p,[base,base+Vector((0,.99*sz,.035)),tip],[.14*sz,.11*sz,.064*sz],'bamboo',8)
 for j in range(7):
  th=a+j*2.39996;F=Vector((cos(th),0,sin(th)));S=Vector((-F.z,0,F.x));length=R.uniform(1.19,1.82)*sz;width=R.uniform(.22,.34)*sz
  u=tip+Y*(R.uniform(-.12,.09)*sz)
  rows=[]
  for i in range(7):
   t=i/6;s=sin(pi*t);wa=(.06+s*.94)*width
   mid=u+F*(t*length)+Y*(sz*(.62*s+.18*t-.48*t*t))+S*.15*t*t
   rows.append([mid-S*wa-Y*(.12*wa),mid,mid+S*wa-Y*(.25*wa)])
  for i in range(6):
   for j2 in(0,1):
    A,B=rows[i],rows[i+1];p.face([A[j2],B[j2],B[j2+1],A[j2+1]],'leaf',[(j2*.5,i/6),(j2*.5,(i+1)/6),((j2+1)*.5,(i+1)/6),((j2+1)*.5,i/6)],True)
 for i in range(4):
  th=a+i*.72;F=Vector((cos(th),0,sin(th)));q=base+F*.23*sz
  tube(p,[q,q+Y*.95*sz+F*.18*sz],[.044*sz,.029*sz],'bamboo',6)
for x,z,s,an in [(-15.53,-10.26,.90,.8),(-16.30,-7.06,.62,2.1),(15.60,-9.01,.77,1.3),(-14.85,9.61,.66,1.9),(14.53,10.63,.82,2.5)]:
 sprig(x,z,s,an)
for x,z in [(-15.2,1.9),(-15.63,2.1),(14.76,8.97),(15.29,9.4),(14.97,8.82),(2.62,-11.8),(-2.52,-11.62)]:
 for j in range(4):
  xx=x+R.uniform(-.22,.22);zz=z+R.uniform(-.22,.22);ht=R.uniform(1.4,3.00)
  a=(xx,DECK-.03,zz);b=(xx+R.uniform(-.19,.19),DECK+ht,zz+R.uniform(-.23,.23))
  tube(p,[a,b],[.027,.020],'bamboo',6,False)
  for t in(.55,.72,.89):
   a0=Vector(a).lerp(Vector(b),t);j0=R.uniform(0,tau);f=Vector((cos(j0),0,sin(j0)));k=a0+f*.44+Y*.19;kk=k+f*.24-Y*.13
   beam(p,a0,k,.011,.012,'bamboo')
   p.face([a0,k+f.cross(Y)*.11,kk,k-f.cross(Y)*.11],'leaf')
p.finish()
p=Part('Waterline ecology | low kash grasses and footpath verges')
def clump(x,y,z,size,seed):
 for j in range(7):
  a=seed+j*2.399963;f=Vector((cos(a),0,sin(a)));s=Vector((-sin(a),0,cos(a)));b=Vector((x,y-.044,z))+f*R.uniform(.018,.074)*size
  h=R.uniform(.28,.74)*size;r=R.uniform(.013,.035)*size
  mid=b+f*(h*.29)+Y*(h*.67);tip=b+f*(h*.76)+Y*(h*R.uniform(.81,.98))
  p.face([b-s*r,b+s*r,mid+s*(r*.60),mid-s*(r*.60)],'leaf' if j%4 else 'reed',[(0,0),(1,0),(1,.72),(0,.72)],True)
  p.face([mid-s*(r*.60),mid+s*(r*.60),tip],'reed' if j%4==0 else 'leaf',[(0,.72),(1,.72),(.5,1)],True)
  if j in (2,5) and h>.35:
   r*=.47;e=tip+Y*(h*.115);q=(tip*.66+mid*.34)+Y*.035
   p.face([q-s*r,q+s*r,e+s*r*.58,e-s*r*.58],'bleached',[(0,0),(1,0),(1,1),(0,1)],True)
for j in range(len(top)):
 tx,tz=top[j];ux,uz=top[(j+1)%len(top)];e=toe[j];f=toe[(j+1)%len(top)]
 for i in range(round(math.hypot(tx-ux,tz-uz)*1.08)):
  t=R.uniform(.026,.974);d=R.uniform(.28,.98)
  x=lat(lat(tx,ux,t),lat(e[0],f[0],t),d);z=lat(lat(tz,uz,t),lat(e[2],f[2],t),d);y=lat(DECK,lat(e[1],f[1],t),d)
  if abs(x)<2.05 and abs(z)>12.4:continue
  clump(x,y,z,R.uniform(.34,.80),R.uniform(0,tau))
for side in (-1,1):
 for q in range(4,58,2):
  a=D['main'][q][0 if side<0 else -1]
  clump(side*(1.48+R.uniform(.03,.33)),a['h']+.052,a['z']+R.uniform(-.18,.14),R.uniform(.37,.78),q*.87)
for x,z in [(-15.5,-9.7),(15.0,-10.1),(-2.72,-12.21),(2.87,-12.19),(15.4,10.1),(-15.0,8.6)]:
 for j in range(5):clump(x+R.uniform(-.61,.61),DECK,z+R.uniform(-.31,.31),R.uniform(.57,1.03),j*.85)
p.finish()
p=Part('Courtyard babla | branched dappled shade over the jute-side seat')
center=Vector((-6.67,DECK,7.9))
trunk=[center+Vector(a)for a in [(0,-.055,0),(.026,.71,.065),(.16,1.63,.052),(.19,2.42,-.03),(.21,3.24,-.13),(.25,4.22,-.12)]]
tube(p,trunk,[.219,.183,.139,.112,.066,.022],'timber',10)
for i in range(7):
 a=i*tau/7;v=Vector((cos(a),0,sin(a)));tube(p,[center+v*.70+Y*.012,center+v*.249+Y*.088,trunk[1]],[.036,.063,.055],'timber',6)
def leaflet(o,f,s,L,w):
 mid=o+f*(L*.51)+Y*(w*.15);end=o+f*L-Y*(w*.28)
 p.face([o,mid-s*w,end,mid+s*w], 'leaf',[(.5,.0),(0,.48),(.5,1),(1,.50)])
for i in range(7):
 a=i*2.399963+.43;v=Vector((cos(a),0,sin(a)));side=v.cross(Y);swing=R.uniform(1.63,2.19)
 base=trunk[2+i%3]+Y*.27;bend=base+v*(swing*.45)+side*R.uniform(-.32,.20)+Y*.43
 tip=base+v*swing+side*R.uniform(-.34,.34)+Y*R.uniform(1.0,1.65)
 tube(p,[base,bend,tip],[.076,.051,.019],'timber',7)
 for j in range(5):
  t=.31+.158*j;branch=bend.lerp(tip,t);v2=(v+side*(.76 if j%2 else -.76)).normalized();twig=branch+v2*R.uniform(.34,.78)+Y*R.uniform(.19,.58)
  tube(p,[branch,branch.lerp(twig,.57)+Y*.09,twig],[.026,.013,.004],'bleached',5,False)
  for k in range(19):
   az=R.uniform(0,tau);up=R.uniform(-.88,.88);h=math.sqrt(1-up*up);v3=Vector((cos(az)*h,up,sin(az)*h));d=R.uniform(.13,.72)
   q=twig+v3*d;f=(v2*.52+v3*.43+Y*R.uniform(-.41,.39)).normalized();s=f.cross(Y).normalized();leaflet(q,f,s,R.uniform(.20,.46),R.uniform(.058,.102))
seatX,seatZ=-5.48,8.54
box(p,seatX,DECK+.49,seatZ,1.70,.061,.401,'bleached')
for dx in (-.56,.56):
 for dz in (-.125,.125):box(p,seatX+dx,DECK+.23,seatZ+dz,.078,.469,.080,'timber')
for z0 in (-.16,.16):beam(p,(seatX-.73,DECK+.274,seatZ+z0),(seatX+.73,DECK+.274,seatZ+z0),.048,.055,'timber')
p.finish()
# This layer has no external lights, executable blend text, scripts or user file paths.
source=O/'kashbank-river-court.blend';bpy.context.preferences.filepaths.save_version=0
for screen in bpy.data.screens:
 for ar in screen.areas:
  if ar.type=='VIEW_3D':
   view=ar.spaces.active;view.shading.color_type='TEXTURE';r=view.region_3d
   r.view_location=(0,-5,1);r.view_distance=50;r.view_perspective='ORTHO'
   r.view_rotation=Vector((-33,40,-31)).to_track_quat('-Z','Y')
bpy.ops.wm.save_as_mainfile(filepath=str(source),compress=False)
raw=source.read_bytes()
repl=[(str(A/(k+'.png')),'//'+k+'.png')for k in ('color','orm','normal')]+[(str(source),'//'+source.name),(str(Path.home()),'//'),(tempfile.gettempdir().rstrip('/')+'/','//')]
for a,b in repl:
 old,new=os.fsencode(a)+b'\0',os.fsencode(b)+b'\0'
 if len(old)>=len(new):raw=raw.replace(old,new.ljust(len(old),b'\0'))
source.write_bytes(gzip.compress(raw,compresslevel=8,mtime=0))
bpy.ops.export_scene.gltf(filepath=str(O/'kashbank-river-court.glb'),export_format='GLB',export_yup=True,export_cameras=False,export_lights=False,export_animations=False,export_extras=False)
