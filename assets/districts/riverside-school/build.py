"""Blender 4.3+: blender -b -t 2 --disable-autoexec --python-exit-code 2 -P build.py."""
from pathlib import Path
from collections import defaultdict
import bpy, math, random
from mathutils import Vector
from math import sin,cos,pi
P=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene;scene.unit_settings.system='METRIC';scene.unit_settings.scale_length=1
bpy.context.preferences.filepaths.save_version=0
K=['brick','brick2','lime','jade','tin','tin2','wood','bamboo','clay','slate','ink','chalk','leaf','cream','iron','earth']
cols=['a3573d','b76b49','d6bfa0','3d7370','778582','8b6f59','865e40','ac945b','bd8663','72736b','344d42','e2d5af','668056','e3c790','4d5550','a58e68']
def srgb(v):return v/12.92 if v<.04045 else ((v+.055)/1.055)**2.4
palette=[tuple(int(s[i:i+2],16) for i in (0,2,4)) for s in cols]
N=384;step=N//4;pixels=[];orm=[];rng=random.Random(49)
for y in range(N):
 for x in range(N):
  k=(y//step)*4+x//step; ix=x%step;iy=y%step;u=ix/step;v=iy/step
  basis=2.6*sin(7*u+2*sin(6*v))+1.2*cos(19*v+7*u)+rng.uniform(-2.2,2.2)
  base=palette[k]
  if k in (0,1):
   row=int(v*8);s=(u*3+row*.5)%1;band=(v*8)%1
   basis+=-23 if (s<.035 or band<.095) else (7*sin(row*53+int(u*3+row*.5)*81))
  if k in (6,7):basis+=3*sin(v*75+sin(u*8))+2*cos(v*210+u*5)+(.8*sin(v*512))
  if k in (4,5):basis+=4*sin(u*2*pi*9)+3*sin(u*31+v*.57)+4*max(0,sin(u*22+2*sin(6*v))-.4)
  if k in (2,3):basis+=4*(sin(u*40+v*8)*sin(v*14))
  if k==8:basis+=-18*( (v*4)%1<.045 or (u*2+(int(v*4)%2)*.5)%1<.025 )
  pixels.extend([max(0,min(255,c+basis))/255 for c in base]+[1])
  orm.extend([1,.58 if k in (4,5,14) else .89,.38 if k in (4,5,14) else 0,1])
material=bpy.data.materials.new('Original delta school surfaces');material.use_nodes=True;material.diffuse_color=(.50,.32,.19,1)
tree=material.node_tree;bs=tree.nodes.get('Principled BSDF')
def atlas(name,px,linear):
 im=bpy.data.images.new(name,width=N,height=N,alpha=False)
 if linear:im.colorspace_settings.name='Non-Color'
 im.pixels.foreach_set(px);im.update();im.pack();im.filepath_raw='//'+name+'.png'
 for pack in im.packed_files:pack.filepath=im.filepath_raw
 n=tree.nodes.new('ShaderNodeTexImage');n.image=im;return n
c=atlas('School albedo',pixels,False);r=atlas('School surface rough metal',orm,True);sep=tree.nodes.new('ShaderNodeSeparateColor')
tree.links.new(c.outputs[0],bs.inputs['Base Color']);tree.links.new(r.outputs[0],sep.inputs[0]);tree.links.new(sep.outputs[1],bs.inputs['Roughness']);tree.links.new(sep.outputs[2],bs.inputs['Metallic'])
class Part:
 def __init__(self,name,origin=(0,0,0)):
  self.name=name;self.v=[];self.faces=[];self.uv=[];self.origin=Vector(origin)
 def face(self,points,key,uv=None):
  v=[Vector(p)-self.origin for p in points];n=len(v);idx=len(self.v);self.v.extend(v);self.faces.append(tuple(range(idx,idx+n)));k=K.index(key)
  if not uv:uv=[(0,0),(1,0),(1,1),(0,1)] if n==4 else [(.5+.495*cos(2*pi*i/n),.5+.495*sin(2*pi*i/n)) for i in range(n)]
  self.uv.extend([((k%4+.025+.95*a)/4,(k//4+.025+.95*b)/4)for a,b in uv])
 def done(self):
  mesh=bpy.data.meshes.new(self.name);mesh.from_pydata(self.v,[],self.faces);mesh.materials.append(material);mesh.update()
  o=bpy.data.objects.new(self.name,mesh);scene.collection.objects.link(o);o.location=self.origin
  uv=mesh.uv_layers.new(name='School palette atlas');uv.data.foreach_set('uv',[t for pair in self.uv for t in pair]);return o
parts={}
def part(name):parts[name]=Part(name);return parts[name]
def box(p,x,y,z,dx,dy,dz,k):
 assert min(dx,dy,dz)>0
 points=[(x+a*dx*.5,y+b*dy*.5,z+c*dz*.5)for a,b,c in [(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]]
 for ix in [(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]:p.face([points[i]for i in ix],k)
def rect(p,x0,x1,y0,y1,z0,z1,k):
 box(p,(x0+x1)*.5,(y0+y1)*.5,(z0+z1)*.5,x1-x0,y1-y0,z1-z0,k)
def tube(p,a,b,r,k,n=7,r1=None):
 a,b=Vector(a),Vector(b);axis=(b-a).normalized();u=axis.cross(Vector((0,0,1)) if abs(axis.z)<.9 else Vector((0,1,0))).normalized();v=axis.cross(u);R=[u*cos(2*pi*i/n)+v*sin(2*pi*i/n) for i in range(n)];r1=r if r1 is None else r1
 for i in range(n):
  j=(i+1)%n;p.face([a+r*R[i],a+r*R[j],b+r1*R[j],b+r1*R[i]],k)
 p.face([a+r*q for q in reversed(R)],k);p.face([b+r1*q for q in R],k)
def roof(p,x0,x1,y0,y1,h0,h1,seed,steps):
 n=steps; pts=[]
 for i in range(n+1):
  x=x0+(x1-x0)*i/n; wave=.032*(i%4==1 or i%4==2);pts.append(((x,y0,h0+wave),(x,y1,h1+wave)))
 for i in range(n):
  k='tin2' if (i//16+seed)%13 in (2,6) else 'tin'
  q=[pts[i][0],pts[i+1][0],pts[i+1][1],pts[i][1]];p.face(q,k,[(i%16/16,0),(i%16/16+.0625,0),(i%16/16+.0625,1),(i%16/16,1)])
 box(p,(x0+x1)/2,y0,h0-.035,x1-x0,.10,.12,'wood')
 box(p,(x0+x1)/2,y1,h1-.035,x1-x0,.10,.12,'wood')
def wall_with_holes(p,x0,x1,y,z0,z1,holes):
 edges=sorted(set([x0,x1]+[v for a,b,low,high in holes for v in(a,b)]))
 for a,b in zip(edges,edges[1:]):
  mid=(a+b)/2;holes_here=sorted((l,h) for left,right,l,h in holes if left<mid<right)
  base=z0
  for l,h in holes_here+[(z1,z1)]:
   if l>base:
    s=base
    if base<1.24:
     d=min(1.24,l)
     if d>s:rect(p,a,b,y-.095,y+.095,s,d,'brick');s=d
    if l>s+.0001:rect(p,a,b,y-.095,y+.095,s,l,'lime')
   base=h
def desk(p,xx,yy,z=.60):
 box(p,xx,yy,z+.7,1.58,.47,.07,'wood');box(p,xx,yy-.50,z+.40,1.53,.26,.055,'jade')
 for sx in (-.63,.63):
  for sy in (-.14,.15):box(p,xx+sx,yy+sy,z+.327,.052,.06,.654,'iron')
  for sy in (-.62,-.39):box(p,xx+sx,yy+sy,z+.184,.05,.055,.368,'iron')
  box(p,xx+sx,yy-.24,z+.12,.05,.67,.05,'iron')
 box(p,xx,yy+.21,z+.53,1.48,.03,.16,'wood')
def bench(p,x,y,z,length):
 box(p,x,y,z+.44,length,.44,.075,'wood')
 for s in (-.39,.39):box(p,x+length*s,y,z+.20,.2,.37,.4,'brick2')
floor=part('01 Raised plinth, sloping ramp, steps and courtyard')
rect(floor,-10.8,10.8,-1.24,7.05,-.08,.56,'brick')
rect(floor,-10.83,10.83,-1.27,7.08,.56,.60,'slate')
rect(floor,-11.55,12.56,-10,-1.27,-.085,.018,'earth')
rect(floor,-10.7,10.74,-2.8,-1.28,.019,.036,'clay')
for i in range(4):
 z=(i+1)*.15
 rect(floor,-1.55,1.55,-2.86+i*.40,-2.46+i*.40,.035,z,'brick2')
 rect(floor,-1.57,1.57,-2.871+i*.40,-2.81+i*.40,z-.03,z+.003,'slate')
# terrace access: linear 8.4 m run from grade, 0.60 m rise with 1.7 m between handrails.
xa,xb=10.82,12.52;ya,yb=-9.65,-1.25;bot=-.055
V=[(xa,ya,bot),(xb,ya,bot),(xb,yb,bot),(xa,yb,bot),(xa,ya,.019),(xb,ya,.019),(xb,yb,.60),(xa,yb,.60)]
for idx in [(4,5,6,7),(0,3,2,1),(0,1,5,4),(3,7,6,2),(1,2,6,5),(0,4,7,3)]:floor.face([V[i]for i in idx],'slate')
rect(floor,10.81,12.53,-1.25,.61,-.052,.60,'brick2');rect(floor,10.84,12.51,-1.23,.58,.60,.604,'slate')
rail=part('02 Handrails, veranda columns and truss')
for x in(xa+.055,xb-.055):
 for i in range(6):
  t=i/5;y=ya+(yb-ya)*t;z=.019+(.6-.019)*t;tube(rail,(x,y,z),(x,y,z+.9),.031,'iron')
 for h in(.48,.88):tube(rail,(x,ya,.019+h),(x,yb,.6+h),.034,'jade')
for x in (-10.5,-7.0,-3.48,3.48,7.0,10.5):
 rect(rail,x-.16,x+.16,-1.07,-.74,.60,.88,'brick2');box(rail,x,-.905,2.24,.18,.19,2.75,'jade')
 for s in (-1,1):tube(rail,(x,-.9,3.08),(x+s*.47,-.9,3.67),.043,'wood')
box(rail,0,-.9,3.69,21.4,.17,.22,'wood')
for x in [-10.45+2.61*i for i in range(9)]:
 tube(rail,(x,-1.87,3.57),(x,1.56,4.20),.065,'wood')
 tube(rail,(x,1.38,4.08),(x,4.0,5.55),.057,'wood')
 tube(rail,(x,6.77,4.04),(x,4.,5.55),.057,'wood')
 tube(rail,(x,1.32,4.03),(x,6.87,4.03),.06,'wood')
shell=part('03 Ventilated three-classroom wall panels')
join=part('04 Timber windows, clerestories and door frames')
furniture=part('05 Learning fixtures and desks')
for ix,cx in enumerate((-7.10,0,7.10)):
 x0,x1=cx-3.55,cx+3.55;l,r0=cx-.76,cx+.76
 holes=[(l,r0,.6,2.97)]
 for wx in [cx-2.06,cx+2.06]:holes.append((wx-.86,wx+.86,1.48,2.98))
 wall_with_holes(shell,x0,x1,1.18,.60,4.04,holes)
 rear=[(wx-.85,wx+.85,1.50,3.20) for wx in(cx-2.39,cx+2.39)]
 wall_with_holes(shell,x0,x1,6.88,.60,4.04,rear)
 for y,items in [(1.18,holes[1:]),(6.88,rear)]:
  for aa,bb,lo,hi in items:
   for x in(aa,bb):box(join,x,y,(hi+lo)/2,.084,.26,hi-lo+.12,'jade')
   for z in(lo,hi):box(join,(aa+bb)/2,y,z,bb-aa+.14,.28,.085,'jade')
   for j in range(1,5):
    x=aa+(bb-aa)*j/5;tube(join,(x,y,lo+.04),(x,y,hi-.04),.014,'iron',5)
   box(join,(aa+bb)/2,y,(lo+hi)/2,bb-aa,.035,.052,'wood')
   # Exterior hood blocks rain at the top, not a filled panel over the ventilation aperture.
   direction=-1 if y<3 else 1
   box(join,(aa+bb)/2,y+direction*.13,hi+.035,bb-aa+.24,.40,.055,'wood')
 for x in(l,r0):box(join,x,1.18,1.775,.085,.27,2.35,'jade')
 box(join,cx,1.18,2.98,1.60,.27,.085,'jade')
 pivot=(l+.052,1.22,.617);door=Part('Door %s | hinge at left jamb'%(ix+1),pivot)
 box(door,pivot[0]+.70,pivot[1],pivot[2]+1.145,1.40,.068,2.29,'jade')
 for x in(.09,1.31):box(door,pivot[0]+x,pivot[1]-.032,pivot[2]+1.145,.083,.055,2.21,'wood')
 for z in(.13,1.10,2.15):box(door,pivot[0]+.70,pivot[1]-.034,pivot[2]+z,1.24,.045,.07,'wood')
 box(door,pivot[0]+1.21,pivot[1]-.073,pivot[2]+.97,.17,.047,.043,'iron')
 door=door.done();door.rotation_euler.z=math.radians(89)
 door['interaction']='hinged classroom door';door['openDegrees']=89;door['closedDegrees']=0
 # Two desk blocks flank the entrance to preserve a central walk-through route.
 for xx in (cx-2.00,cx+2.00):
  for yy in(3.0,4.40,5.65):desk(furniture,xx,yy)
 box(furniture,cx,6.69,2.25,2.93,.078,1.18,'wood')
 box(furniture,cx,6.63,2.25,2.80,.035,1.04,'ink')
 # A simple number line and kite diagram are geometric marks, no font or image borrowing.
 for j in range(7):
  box(furniture,cx-.95+j*.29,6.605,2.18,.017,.012,.09,'chalk')
 box(furniture,cx-.08,6.605,2.18,1.87,.012,.017,'chalk')
for x in (-10.65,-3.55,3.55,10.65):
 rect(shell,x-.085,x+.085,1.12,6.94,.60,4.05,'lime')
# End ventilators below the pitched roof: open vertical gaps, not painted stripes.
clad=part('06 Pitched zinc roof, ridge and end louvers')
roof(clad,-11.10,11.10,.63,3.98,4.04,5.61,2,320)
roof(clad,-11.10,11.10,3.98,7.43,5.61,4.04,7,320)
roof(clad,-11.02,11.02,-1.8,1.40,3.62,4.18,4,288)
box(clad,0,3.98,5.646,22.28,.20,.07,'tin2')
for x in (-10.66,10.66):
 for j in range(27):
  y=1.26+j*.211;top=4.04+(1-abs(y-3.98)/2.9)*1.47
  if top>4.18:box(join,x,y,(4.055+top)/2,.07,.135,top-4.055,'bamboo')
# Shaded assembly pavilion in the west part of the school's own court.
pav=part('07 Open assembly pavilion and courtyard furniture')
rect(pav,-10.64,-4.44,-9.50,-3.35,.018,.12,'clay')
for x in(-10.39,-4.67):
 for y in(-9.18,-6.42,-3.65):
  box(pav,x,y,.22,.34,.34,.20,'brick2');tube(pav,(x,y,.32),(x,y,2.98),.077,'bamboo',8)
  for sign in(-1,1):tube(pav,(x,y,2.39),(x+sign*.45,y,2.99),.039,'wood')
for x in (-10.45,-4.6):
 tube(pav,(x,-9.52,2.99),(x,-3.24,2.99),.08,'wood')
roof(pav,-10.92,-4.18,-9.86,-6.40,2.98,3.81,7,96)
roof(pav,-10.92,-4.18,-6.40,-3.10,3.81,2.98,5,96)
for y in(-8.54,-4.32):bench(pav,-7.56,y,.12,4.0)
# An original painted lintel with an open-book symbol rather than a copied real school sign.
sign=part('08 School emblem, bell and water point')
box(sign,0,-1.89,3.66,2.69,.10,.49,'jade')
for flip in (-1,1):
 q=[(0,-1.950,3.56),(flip*.48,-1.950,3.66),(flip*.48,-1.950,3.82),(0,-1.950,3.70)]
 if flip<0:q.reverse()
 sign.face(q,'cream')
tube(sign,(2.85,-.90,3.56),(2.85,-.9,3.30),.014,'iron');tube(sign,(2.85,-.9,3.10),(2.85,-.9,3.30),.105,'bamboo',12,.047)
# Rainwater tank and downpipe; stored water is scenery, not a drinking-water certification.
tx,ty=11.35,5.65
box(sign,tx,ty,.12,1.52,1.52,.24,'brick2');tube(sign,(tx,ty,.24),(tx,ty,1.95),.63,'jade',16)
for z in(.38,.71,1.25,1.80,1.94):tube(sign,(tx,ty,z),(tx,ty,z+.035),.653,'iron',16)
tube(sign,(10.81,6.87,3.98),(10.81,6.87,2.24),.058,'iron');tube(sign,(10.81,6.87,2.23),(tx,ty,2.08),.062,'iron');tube(sign,(tx,ty,2.10),(tx,ty,1.96),.06,'iron')
for p in parts.values():p.done()
for ob in scene.objects:
 if ob.type=='MESH':ob.data.validate(verbose=False)
scene['asset']='Riverside Learning Court, an original fictional game environment'
scene['units']='1 Blender unit = 1 m; Blender +Z up, -Y frontage. glTF +Y up, +Z frontage.'
scene['site']='Fixed, raised classroom slab. Not a flood shelter or a measured actual school.'
bpy.ops.wm.save_as_mainfile(filepath=str(P/'riverside-school.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(P/'riverside-school.glb'),export_format='GLB',export_yup=True,export_extras=True,export_animations=False,export_cameras=False,export_lights=False)
