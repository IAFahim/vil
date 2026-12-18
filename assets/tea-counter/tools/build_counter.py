"""Original authored near-field tea stall dressing. Same metre origin as tea-stall.glb."""
import sys,os,gzip,tempfile,math,random
from math import pi,tau,sin,cos,sqrt
from pathlib import Path
from mathutils import Vector
import bpy
A,O=map(lambda p:Path(p).resolve(),sys.argv[sys.argv.index('--')+1:]);O.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.scene.unit_settings.system='METRIC'
X=Vector((1,0,0));Y=Vector((0,1,0));Z=Vector((0,0,1))
K={k:i for i,k in enumerate(['wood-gray','wood-brown','wood-old','split-bamboo','fiber-bamboo','brick','grout','burner','kettle-steel','tin','banana-gold','banana-green','plant-stalk','brass','tea','paint'])}
def mat(name):
 m=bpy.data.materials.new(name);m.use_nodes=True;m.use_backface_culling=True
 return m,m.node_tree,m.node_tree.nodes.get('Principled BSDF')
def tex(tree,name,non=False):
 im=bpy.data.images.load(str(A/(name+'.png')));im.name='Counter original | '+name
 if non:im.colorspace_settings.name='Non-Color'
 im.pack();im.filepath='//'+name+'.png'
 for fi in im.packed_files:fi.filepath=im.filepath
 n=tree.nodes.new('ShaderNodeTexImage');n.image=im;return n
M,t,p=mat('Chayer dokan | stained wood, split cane and spun steel')
t.links.new(tex(t,'color').outputs[0],p.inputs['Base Color'])
orm=tex(t,'orm',True);s=t.nodes.new('ShaderNodeSeparateColor');t.links.new(orm.outputs[0],s.inputs[0])
t.links.new(s.outputs[1],p.inputs['Roughness']);t.links.new(s.outputs[2],p.inputs['Metallic'])
n=t.nodes.new('ShaderNodeNormalMap');n.inputs['Strength'].default_value=.49;t.links.new(tex(t,'normal',True).outputs[0],n.inputs[1]);t.links.new(n.outputs[0],p.inputs['Normal'])
G,t,p=mat('Chayer dokan | faceted glass, single-pass alpha')
gl=tex(t,'glass');t.links.new(gl.outputs[0],p.inputs['Base Color']);t.links.new(gl.outputs[1],p.inputs['Alpha'])
p.inputs['Roughness'].default_value=.185;p.inputs['IOR'].default_value=1.47
def uv(name,u,v):
 if name=='glass':return (u,v)
 i=K[name];return ((i%4*128+4.5+119*u)/512,1-(i//4*128+4.5+119*(1-v))/512)
def coords(n):
 return [(0,0),(1,0),(1,1),(0,1)]if n==4 else [(.5+.48*cos(tau*i/n),.5+.48*sin(tau*i/n))for i in range(n)]
class Part:
 def __init__(self,name,glass=False):
  self.name=name;self.material=G if glass else M;self.v=[];self.f=[];self.u=[];self.s=[];self.ind={}
 def vert(self,q):
  k=tuple(round(float(a),6)for a in q)
  if k not in self.ind:self.ind[k]=len(self.v);self.v.append(k)
  return self.ind[k]
 def face(self,points,k,t=None,s=False):
  cx=coords(len(points)) if t is None else t
  idx=[];tt=[]
  for j,q in enumerate(points):
   u=self.vert(q)
   if u not in idx:idx.append(u);tt.append(uv(k,*cx[j]))
  if len(idx)<3:return
  self.f.append(idx);self.u+=tt;self.s.append(s)
 def finish(self):
  me=bpy.data.meshes.new(self.name);me.from_pydata(self.v,[],self.f);me.update();me.materials.append(self.material)
  ob=bpy.data.objects.new(self.name,me);bpy.context.scene.collection.objects.link(ob)
  me.uv_layers.new(name='Surface swatches').data.foreach_set('uv',[v for uv in self.u for v in uv]);me.polygons.foreach_set('use_smooth',self.s)
  return ob
def box(B,x,y,z,w,d,h,k,slant=.0):
 Q=[(x+a*w*.5+(slant*c*.5),y+b*d*.5,z+c*h*.5)for a,b,c in [(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]]
 for ids in [(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]:B.face([Q[i] for i in ids],k)
def tube(B,pts,rads,k,N=8,end=True,sm=True,alternate=None):
 pts=[Vector(p)for p in pts];rings=[];prev=None
 for j,p in enumerate(pts):
  direction=(pts[min(j+1,len(pts)-1)]-pts[max(0,j-1)]).normalized()
  side=direction.cross(Z if abs(direction.z)<.91 else Y) if prev is None else prev-direction*direction.dot(prev)
  if side.length<.05:side=direction.cross(X if abs(direction.x)<.91 else Y)
  side.normalize();other=direction.cross(side);prev=side
  radi=rads[j]
  rings.append([p+(side*cos(i*tau/N)+other*sin(i*tau/N))*radi*(1+.03*cos(i*tau/N*3)) for i in range(N)])
 for j in range(len(rings)-1):
  jj=(len(rings)-1)
  for i in range(N):
   l=(i+1)%N;u=i/N;v=(i+1)/N
   B.face([rings[j][i],rings[j][l],rings[j+1][l],rings[j+1][i]],alternate.get(j,k) if alternate else k,[(u,j/jj),(v,j/jj),(v,(j+1)/jj),(u,(j+1)/jj)],sm)
 if end:
  B.face(rings[0][::-1],k);B.face(rings[-1],k)
 return rings
def lathe(B,x,y,z,rs,k,N=14,scale=1.,base=True,cap=True,stagger=0,ts=None,smooth=True):
 # An increasing profile points out, reversed rings form a real inner wall.
 rings=[[(x+r*cos(tau*i/N+stagger),y+scale*r*sin(tau*i/N+stagger),z+h)for i in range(N)]for h,r in rs]
 if ts is None:
  h=max(.001,max(q[0] for q in rs)-min(q[0] for q in rs));ts=[(z-min(q[0]for q in rs))/h for z,r in rs]
 for j in range(len(rings)-1):
  a,b=rings[j:j+2]
  for i in range(N):
   t=(i+1)%N
   B.face([a[i],a[t],b[t],b[i]],k,[(i/N,ts[j]),((i+1)/N,ts[j]),((i+1)/N,ts[j+1]),(i/N,ts[j+1])],smooth[j] if isinstance(smooth,tuple) else smooth)
 if base:B.face(rings[0][::-1],k)
 if cap:B.face(rings[-1],k)
 return rings
def closed_front_board(B,x0,x1,z0,z1,y0,k,skew=0,bevel=.009):
 w=x1-x0;h=z1-z0
 Q=[(-w/2,0),(w/2,0),(w/2+skew,h),(-w/2+skew,h)]
 edge=[(u+ .5*(x0+x1),y0+.014,z+z0)for u,z in Q]
 inset=[(x0+bevel,y0,z0+bevel),(x1-bevel,y0-.002,z0+bevel),(x1+skew-bevel,y0-.004,z1-bevel),(x0+skew+bevel,y0+.001,z1-bevel)]
 B.face(inset,k)
 for j in range(4):
  l=(j+1)%4;B.face([edge[j],edge[l],inset[l],inset[j]][::-1],k)
 # Back is occluded by the existing stall; this is a thin insert, not furniture.
def clip(poly):
 # Clip ribbons to the inside of the cane frame, reusing interpolated geometry and UVs.
 for i,step in [(0,-1),(0,1),(2,-1),(2,1)]:
  level=[0,0,0]
  level[0]=.682 if step==1 else 0;level[2]=.718 if step==1 else 0
  out=[];prev=None
  for q in poly+[poly[0]] if poly else []:
   hidden=(q[i]-level[i])*step>1e-9
   if prev is not None and hidden!=hide:
    t=(level[i]-prev[i])/(q[i]-prev[i]);out.append(tuple(a+(b-a)*t for a,b in zip(prev,q)))
   if not hidden:out.append(q)
   prev=q;hide=hidden
  poly=out[:-1] if out and out[-1]==out[0] else out
 return poly
def weave(B,x0,z0):
 q=1/sqrt(2);pitch=.085
 for fam in (0,1):
  for j in range(-5,14):
   c=j*pitch
   w=.068+.005*sin(19.2*j+fam)
   def crossing(i):
    first=((i-j)%4)<2 if fam==0 else ((j-i)%4)>=2
    return -.0075 if first else .0065
   def p(seq,sign):
    half=((seq)%2)==1;jj=seq//2; u=seq*.5*pitch
    # Intermediate saddles allow the two continuous ribbons to physically pass each other.
    y=(crossing(jj)+crossing(jj+1))*.5 if half else crossing(jj)
    y+=.0032*(1+sin(seq*.71+j*1.91))*.30
    c1=c+sign*w/2
    u0,v0=(u,c1) if fam==0 else(c1,u)
    return ((u0-v0)*q,y,(u0+v0)*q,(sign+1)*.5,(u+.85)*.49)
   for i in range(-17,27):
    a,b,c2,d=p(i,-1),p(i+1,-1),p(i+1,1),p(i,1)
    cut=clip([a,b,c2,d] if fam==0 else[d,c2,b,a])
    if len(cut)>2:
     pos=[(x0+x,-1.783+y,z0+z)for x,y,z,u,v in cut]
     B.face(pos,'split-bamboo' if (j+fam)%5 else 'fiber-bamboo',[(u,max(.005,min(.995,v)))for x,y,z,u,v in cut])
 # Tied bamboo frame follows, rounded stock held by four hemp bindings.
 for x in (x0-.013,x0+.696):
  tube(B,[(x,-1.789,z0-.008),(x+.003,-1.789,z0+.371),(x-.002,-1.789,z0+.724)],[.027,.023,.026],'fiber-bamboo',8)
 for z in (z0+.005,z0+.714):
  tube(B,[(x0-.026,-1.791,z),(x0+.696,-1.791,z+.004)],[.024,.022],'fiber-bamboo',8)
 for x,z in [(x0-.012,z0+.022),(x0+.691,z0+.022),(x0-.012,z0+.699),(x0+.691,z0+.699)]:
  for delta in (-.014,.014):
   tube(B,[(x-.023,-1.787,z+delta-.020),(x,-1.817,z+delta),(x+.021,-1.790,z+delta+.018)],[.004,.004,.004],'plant-stalk',5)
# 01 front infill: one tight diamond-woven panel beside rough vertical, staggered boards.
R=random.Random(45382);P=Part('01 | Counter front, split cane and pegged timber');weave(P,-2.635,.235)
x=-1.948
for i,w in enumerate([.126,.163,.142,.155,.173,.125,.156,.152,.129,.182]):
 target=x+w-.008;z0=.241+R.uniform(-.016,.012);z1=.982+R.uniform(-.013,.008)
 closed_front_board(P,x,target,z0,z1,-1.782+R.uniform(-.004,.004),('wood-gray','wood-brown','wood-old')[int(R.random()*3)],R.uniform(-.013,.012))
 if i%2==0:
  for z in (z0+.065,z1-.072):
   P.face([(x+w*.50+.006*cos(tau*j/6),-1.800,z+.006*sin(tau*j/6))for j in range(6)],'burner')
 x+=w
for x,w in [(-1.935,.067),(-.482,.081)]:
 closed_front_board(P,x-w/2,x+w/2,.218,1.006,-1.795,'wood-old',.004)
box(P,-1.542,-1.766,.247,2.40,.079,.051,'wood-gray')
box(P,-1.548,-1.731,1.030,2.405,.122,.089,'wood-brown')
# Fine rusted frame hooks lie within the counter's original boundaries.
for k in range(2):
 x=-1.18-.31*k
 tube(P,[(x,-1.786,.922),(x,-1.813,.923),(x,-1.817,.891),(x+.012,-1.818,.884)],[.009,.008,.006,.005],'burner',6)
# Thin aged brick slips register against the existing plinth: not a new step or collider.
for row in range(2):
    for j in range(11):
        L=-2.70+j*.206+(row%2)*.087;W=min(-.43,L+.196)-L
        if W<.05:continue
        z=.1465+.044*row;dy=R.uniform(-.002,.003)
        Q=[(L,-1.779,z),(L+W,-1.779+dy,z),(L+W,-1.779+dy,z+.039),(L,-1.779,z+.039),(L,-1.73,z+.039),(L+W,-1.73,z+.039)]
        for face in [(0,1,2,3),(3,2,5,4)]: P.face([Q[j]for j in face],'brick')
P.v=[(x,-1.732+(y+1.783)*.44,z)for x,y,z in P.v]
P.finish()
# 02 split top with front wear, two-level timber presentation rack, two tin containers.
P=Part('02 | Oiled counter top, stepped glass rack and tea tins')
for i in range(3):
    y=-1.695+i*.176
    box(P,-1.54,y,1.082,2.36,.174,.017,('wood-brown','wood-gray','wood-old')[i])
box(P,-1.914,-1.582,1.101,.874,.295,.024,'wood-gray')
box(P,-1.917,-1.587,1.127,.867,.255,.032,'wood-brown')
box(P,-1.901,-1.502,1.170,.835,.106,.024,'wood-old')
for y in (-1.722,-1.452):
 box(P,-1.917,y,1.150,.882,.021,.047,'wood-old')
for dx in (-.432,.432):box(P,-1.916+dx,-1.590,1.143,.018,.286,.040,'wood-brown')
for x,y,r,h in [(-2.563,-1.525,.087,.147),(-.544,-1.510,.063,.100)]:
 lathe(P,x,y,1.091,[(0,r*.91),(.016,r),(.040,r*.94),(h-.021,r*.94),(h,r*.99)],'tin',12)
 lathe(P,x,y,1.087+h,[(0,r*.91),(.013,r*.98),(.018,r*.84)],'tin',12)
P.finish()
# 03 stove, with actual separated gallery around the visible vent slot; kettle remains removable in Blender.
P=Part('03 | Blue-black charcoal burner, trivet and feed slot')
sx,sy=-.979,-1.485
for x in (sx-.132,sx+.132):
 for y in (sy-.092,sy+.092):
  box(P,x,y,1.109,.052,.051,.033,'burner')
box(P,sx,sy,1.141,.336,.274,.044,'burner')
for dx in (-.135,.135):box(P,sx+dx,sy,1.198,.045,.27,.088,'burner')
box(P,sx,sy+.112,1.197,.242,.047,.083,'burner')
for x,w in [(sx-.102,.044),(sx+.102,.044)]:
 box(P,x,sy-.118,1.211,w,.025,.080,'burner')
box(P,sx,sy-.118,1.233,.225,.029,.017,'burner')
for angle in (0,tau/3,tau*2/3):
 x=sx+.098*sin(angle);y=sy+.087*cos(angle)
 box(P,x,y,1.257,.060,.041,.018,'burner')
lathe(P,sx,sy,1.158,[(0,.095),(.015,.095),(.017,.067)],'burner',12)
P.finish()
P=Part('04 | Spun steel kettle, bent spout and removable lid')
k0=1.266
lathe(P,sx,sy,k0,[(0,.111),(.012,.129),(.039,.150),(.115,.157),(.164,.138),(.184,.114),(.195,.093),(.199,.092)],'kettle-steel',20,scale=.96)
lathe(P,sx,sy,k0+.190,[(0,.092),(.010,.096),(.024,.082),(.037,.053),(.039,.036)],'tin',18,scale=.98)
lathe(P,sx,sy,k0+.232,[(0,.021),(.012,.030),(.022,.028),(.025,.022)],'burner',12)
for side in (-1,1):
 x=sx+side*.133
 box(P,x,sy,k0+.156,.046,.045,.045,'brass')
 tube(P,[(x,sy-.028,k0+.154),(x,sy-.031,k0+.154)],[.007,.007],'tin',7)
hpts=[(sx-.141,sy-.010,k0+.156),(sx-.151,sy-.012,k0+.249),(sx-.130,sy-.020,k0+.329),(sx-.088,sy-.030,k0+.371),(sx-.035,sy-.038,k0+.380),(sx+.035,sy-.038,k0+.380),(sx+.088,sy-.030,k0+.367),(sx+.132,sy-.022,k0+.327),(sx+.146,sy-.013,k0+.248),(sx+.142,sy-.011,k0+.157)]
tube(P,hpts,[.009,.009,.009,.010,.0125,.0125,.010,.009,.009,.009],'brass',8,alternate={3:'wood-old',4:'wood-old',5:'wood-old'})
sp=[(sx+.118,sy-.004,k0+.075),(sx+.174,sy-.031,k0+.093),(sx+.215,sy-.05,k0+.12),(sx+.247,sy-.065,k0+.163),(sx+.264,sy-.066,k0+.209),(sx+.280,sy-.068,k0+.247)]
r=tube(P,sp,[.051,.047,.035,.027,.0205,.0195],'tin',13,end=False)
dx=(Vector(sp[-1])-Vector(sp[-2])).normalized()
pt=Vector(sp[-1]);last=r[-1];inside=[pt+(v-pt)*.76-dx*.002 for v in last];deep=[pt+(v-pt)*.65-dx*.021 for v in last]
for i in range(len(last)):
 j=(i+1)%len(last)
 P.face([last[i],last[j],inside[j],inside[i]],'tin',s=True)
 P.face([inside[i],inside[j],deep[j],deep[i]],'tin',s=True)
P.face(deep,'burner')
P.finish()
# 05 tied banana hand with three different tiers, shaped fruit and separately capped stalks.
P=Part('05 | Hanging ripe banana bunch, cut stalk and hemp')
trip=[Vector((-2.187,-1.667,2.59)),Vector((-2.182,-1.583,2.426)),Vector((-2.173,-1.547,2.253)),Vector((-2.166,-1.545,2.113))]
tube(P,trip,[.009,.010,.009,.009],'plant-stalk',6)
for f in range(2):
 t=2.514-f*.014
 tube(P,[(-2.218,-1.666,t),(-2.189,-1.679,t+.016),(-2.155,-1.672,t+.011),(-2.162,-1.648,t-.002)],[.006,.007,.008,.004],'split-bamboo',6)
c=Vector((-2.166,-1.545,2.147))
tube(P,[c,c-Z*.093+Y*.010,c-Z*.196+Y*.021,c-Z*.301+Y*.032],[.032,.028,.020,.012],'plant-stalk',9)
for row,num in enumerate((6,5,5)):
 base=c-Z*(.092+row*.087)+Y*(.03*row)
 for i in range(num):
  a=tau*i/num+row*.49+R.uniform(-.14,.13)
  out=Vector((cos(a),sin(a),0));side=Vector((-sin(a),cos(a),0))*R.uniform(-.035,.035)
  scale=R.uniform(.87,1.13)*(1-.086*row)
  pp=[]
  for r,z,curve in [(.028,.0,0),(.063,-.064,.13),(.107,-.114,.34),(.161,-.129,.66),(.202,-.064,.97),(.205,-.054,1.0)]:
   pp.append(base+out*r*scale+Z*z*scale+side*curve)
  rs=[a*scale for a in (.006,.021,.025,.026,.0065,.004)]
  tube(P,pp,rs,'banana-green' if (i+row*2)%7 in (2,4) else 'banana-gold',6,alternate={0:'plant-stalk',4:'plant-stalk'})
P.finish()
# 06 colour tins on the existing shelves retain the silhouette behind the new counter.
P=Part('06 | Tea caddies and ingredient jars')
for j,(x,y,z,r,h)in enumerate([(-.71,1.43,1.635,.079,.185),(-.44,1.43,1.635,.066,.173),(.70,1.42,1.635,.067,.130),(-.72,1.44,1.168,.081,.148),(.21,1.44,1.168,.084,.170)]):
 lathe(P,x,y,z,[(0,r*.93),(.014,r),(h-.021,r),(h,r*.91)],['tin','burner','paint','tin','brass'][j%5],8)
 lathe(P,x,y,z+h-.001,[(0,r*.98),(.018,r*.92)],'tin' if j%3 else 'paint',8)
# One freshly poured milk tea in the near right glass: not a decorative filled cap across the rim.
lathe(P,-1.588,-1.652+.010*sin(30.6),1.179,[(0,.023),(.016,.0275)],'tea',12,base=False)
P.finish()
# 07 two ranks of thin-walled faceted tumblers sharing one transparent primitive.
P=Part('07 | Clear open-rim tea glasses',glass=True)
for row,num in [(0,7),(1,5)]:
 for i in range(num):
  x=-2.236+i*.108 if row==0 else -2.178+i*.133
  y=(-1.652 if row==0 else -1.500)+.010*sin(i*5.1+row)
  z=1.144 if row==0 else 1.181
  scale=R.uniform(.93,1.06)
  r=.0368*scale
  rs=[(0,r*.73),(.0065,r*.767),(.108*scale,r),(.110*scale,r*.992),(.108*scale,r*.957),(.0075,r*.707)]
  lathe(P,x,y,z,rs,'glass',12 if row==0 else 10,stagger=.10*sin(i),ts=[.135,.19,.901,.925,.953,.166],smooth=(False,True,True,True,True))
P.finish()
# The source stays separated for editing. The engine layer draws all opaque dressing in one call.
for s in bpy.data.screens:
 for ar in s.areas:
  if ar.type=='VIEW_3D':
   sp=ar.spaces.active;sp.shading.color_type='TEXTURE';sp.region_3d.view_distance=4.7;sp.region_3d.view_location=Vector((-1.51,-1.63,1.23))
bpy.context.preferences.filepaths.save_version=0
src=O/'tea-counter-detail.blend';bpy.ops.wm.save_as_mainfile(filepath=str(src),compress=False);raw=src.read_bytes()
mods=[(str(A/(k+'.png')),'//'+k+'.png')for k in ('color','orm','normal','glass')]
mods.extend([(str(src),'//'+src.name),(str(Path.home()),'//'),(tempfile.gettempdir().rstrip('/')+'/','//')])
for old,new in mods:
 a,b=os.fsencode(old)+b'\0',os.fsencode(new)+b'\0'
 if len(a)>=len(b):raw=raw.replace(a,b.ljust(len(a),b'\0'))
src.write_bytes(gzip.compress(raw,mtime=0,compresslevel=8))
for ob in bpy.context.scene.objects:ob.select_set(ob.data.materials[0]==M)
root=next(o for o in bpy.context.selected_objects);bpy.context.view_layer.objects.active=root;bpy.ops.object.join();root.name='Tea counter close detail | opaque';root.data.name=root.name
glass=next(o for o in bpy.context.scene.objects if o!=root);glass.name='Tea counter close detail | glass';glass.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(O/'tea-counter-detail.glb'),use_selection=True,export_format='GLB',export_yup=True,export_cameras=False,export_lights=False,export_animations=False,export_extras=False,export_apply=False)
