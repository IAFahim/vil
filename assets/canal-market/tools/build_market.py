"""Build fictional Kadamtala canal haat. Blender coordinates are Z up, canal/front -Y.
blender -b --python-exit-code 2 -P build_market.py -- MAPS_DIRECTORY OUTPUT_DIRECTORY"""
from pathlib import Path
import sys,os,math,random,gzip,tempfile,bpy
from mathutils import Vector
from math import sin,cos,tau,pi
maps,O=map(lambda t:Path(t).resolve(),sys.argv[sys.argv.index('--')+1:]);O.mkdir(exist_ok=True,parents=True)
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.context.scene.unit_settings.system='METRIC'
def material(name):m=bpy.data.materials.new(name);m.use_nodes=True;return m,m.node_tree,m.node_tree.nodes.get('Principled BSDF')
def texture(tree,k,non=False):
    im=bpy.data.images.load(str(maps/(k+'.png')));im.name=k
    if non:im.colorspace_settings.name='Non-Color'
    im.pack();im.filepath='//'+k+'.png'
    for p in im.packed_files:p.filepath=im.filepath
    t=tree.nodes.new('ShaderNodeTexImage');t.image=im;return t
MAT,tree,bs=material('Delta trade hall | material atlas');c=texture(tree,'color');tree.links.new(c.outputs[0],bs.inputs['Base Color']);orm=texture(tree,'orm',True);n=tree.nodes.new('ShaderNodeSeparateColor')
tree.links.new(orm.outputs[0],n.inputs[0]);tree.links.new(n.outputs[1],bs.inputs['Roughness']);tree.links.new(n.outputs[2],bs.inputs['Metallic'])
nm=tree.nodes.new('ShaderNodeNormalMap');nm.inputs['Strength'].default_value=.45;tree.links.new(texture(tree,'normal',True).outputs[0],nm.inputs[1]);tree.links.new(nm.outputs[0],bs.inputs['Normal'])
SIGN,tr,bs=material('Painted signs | Bengali lettering');tr.links.new(texture(tr,'signs').outputs[0],bs.inputs['Base Color']);bs.inputs['Roughness'].default_value=.75
K={'tin':0,'rust':1,'wood':2,'paint':3,'bamboo':4,'weave':5,'concrete':6,'brick':7,'lime':8,'cloth':9,'black':10,'metal':11,'enamel':12,'honey':13,'clay':14,'stone':15}
Z=Vector((0,0,1)); X=Vector((1,0,0));Y=Vector((0,1,0))
def uv(k,u,v):
 if k=='sign':return (u,v)
 k=K[k];return ((k%4*136+4.5+127*u)/544,1-(k//4*136+4.5+127*(1-v))/544)
class Part:
 def __init__(self,name,is_sign=False):
  self.name=name;self.sign=is_sign;self.v=[];self.index={};self.f=[];self.u=[];self.sm=[]
 def idx(self,v):
  q=tuple(round(float(x),6)for x in v)
  if q not in self.index:self.index[q]=len(self.v);self.v.append(q)
  return self.index[q]
 def face(self,vs,k,t=None,sm=False):
  N=len(vs)
  if t is None:t=[(0,0),(1,0),(1,1),(0,1)] if N==4 else [(.5+.48*cos(tau*i/N),.5+.48*sin(tau*i/N))for i in range(N)]
  ix=[self.idx(v)for v in vs];self.f.append(ix);self.u.extend(uv(k,*q)for q in t);self.sm.append(sm)
 def finish(self):
  m=bpy.data.meshes.new(self.name);m.from_pydata(self.v,[],self.f);m.materials.append(SIGN if self.sign else MAT);m.update()
  o=bpy.data.objects.new(self.name,m);bpy.context.scene.collection.objects.link(o);m.polygons.foreach_set('use_smooth',self.sm);m.uv_layers.new(name='Surface').data.foreach_set('uv',[x for j in self.u for x in j]);return o
def solid(p,lo,hi,k):
 x0,y0,z0=lo;x1,y1,z1=hi;Q=[(x0,y0,z0),(x1,y0,z0),(x1,y1,z0),(x0,y1,z0),(x0,y0,z1),(x1,y0,z1),(x1,y1,z1),(x0,y1,z1)]
 for ids in [(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]:p.face([Q[i]for i in ids],k)
def box(p,x,y,z,w,d,h,k):solid(p,(x-w/2,y-d/2,z-h/2),(x+w/2,y+d/2,z+h/2),k)
def beam(p,a,b,w,h,k):
 a,b=Vector(a),Vector(b);d=(b-a).normalized();u=d.cross(Z if abs(d.z)<.95 else Y).normalized()*w*.5;v=d.cross(u).normalized()*h*.5;q=[u+v,-u+v,-u-v,u-v]
 for j in range(4):p.face([a+q[j],a+q[(j+1)%4],b+q[(j+1)%4],b+q[j]],k)
 p.face([a+d for d in q[::-1]],k);p.face([b+d for d in q],k)
def tube(p,points,radii,k,n=7):
 points=list(map(Vector,points));rings=[]
 for j,v in enumerate(points):
  d=(points[min(j+1,len(points)-1)]-points[max(j-1,0)]).normalized();u=d.cross(Z if abs(d.z)<.96 else Y).normalized();s=d.cross(u)
  rings.append([v+radii[j]*(u*cos(tau*i/n)+s*sin(tau*i/n))for i in range(n)])
 for j in range(len(points)-1):
  for i in range(n):
   t=(i+1)%n;p.face([rings[j][i],rings[j][t],rings[j+1][t],rings[j+1][i]],k,[(i/n,0),((i+1)/n,0),((i+1)/n,1),(i/n,1)],True)
 p.face(rings[0][::-1],k);p.face(rings[-1],k)
def pot(p,x,y,z,rs,k,n=9,sx=1,sy=1):
 rings=[[(x+r*sx*cos(i*tau/n),y+r*sy*sin(i*tau/n),z+h)for i in range(n)]for h,r in rs]
 for a,b in zip(rings,rings[1:]):
  for i in range(n):
   j=(i+1)%n;p.face([a[i],a[j],b[j],b[i]],k,[(i/n,0),((i+1)/n,0),((i+1)/n,1),(i/n,1)],True)
 p.face(rings[0][::-1],k);p.face(rings[-1],k)
def cover(p,cx,spanx,ys,zs,side,phase=0,pans=None):
 pans=round(spanx/.91)if pans is None else pans
 for pan in range(pans):
  kind='rust' if (pan*37+phase)%15 in [1,5,12]else 'tin';flip=(pan+phase)%3==0;uoff=(pan*29+phase*7)%5
  for j in range(16):
   a=(pan+j/16)/pans;b=(pan+(j+1)/16)/pans;x0=cx+spanx*(a-.5);x1=cx+spanx*(b-.5)
   z0=.018*(1-cos(j*pi*.5));z1=.018*(1-cos((j+1)*pi*.5))
   a=j/16;b=(j+1)/16
   vs=[(x0,side*ys[0],zs[0]+z0),(x1,side*ys[0],zs[0]+z1),(x1,side*ys[1],zs[1]+z1),(x0,side*ys[1],zs[1]+z0)]
   tex=[(a,0),(b,0),(b,1),(a,1)]
   if flip:tex=[(1-u,v)for u,v in tex]
   if side==1:vs,tex=vs[::-1],tex[::-1]
   p.face(vs,kind,tex)
def shade(p,x,y0,y1,w,z0,z1,col):
    n=11
    for j in range(n):
        u=j/n;v=(j+1)/n;xx=x+(u-.5)*w;yy=x+(v-.5)*w;za=.034*cos(u*pi*8);zb=.034*cos(v*pi*8)
        Q=[(xx,y0,z0+za),(yy,y0,z0+zb),(yy,y1,z1+zb),(xx,y1,z1+za)];tx=[(u,0),(v,0),(v,1),(u,1)]
        if y0>y1:Q,tx=Q[::-1],tx[::-1]
        p.face(Q,col,tx)
def sign(p,x,y,z,w,h,rect,front=-1):
    l,t,r,b=rect;ux=l/768;vx=r/768;low=1-b/384;hi=1-t/384
    Q=[(x-w/2,y,z-h/2),(x+w/2,y,z-h/2),(x+w/2,y,z+h/2),(x-w/2,y,z+h/2)]
    if front>0:Q=[Q[i] for i in (1,0,3,2)]
    p.face(Q,'sign',[(ux,low),(vx,low),(vx,hi),(ux,hi)])
R=random.Random(83490)
# Flood-height plinth: canal stairs connect the centre and both end aisles; a long rear ramp serves the street.
p=Part('01 | Masonry plinth, covered floor and public landings')
box(p,0,0,.219,24.56,9.22,.438,'brick');box(p,0,0,.453,24.65,9.30,.054,'concrete')
for i in range(3):
    top=.12*(3-i);box(p,0,-4.80-.37*i,top/2,3.10,.385,top,'stone')
# Front landing above the downward canal access; floor itself can be approached from either short end.
for x in (-11.83,11.83):
    for j in range(3):
        t=.12*(3-j);box(p,x,-4.81-.35*j,t/2,1.12,.36,t,'stone')
for end in (-1,1):
    for j in range(3):
        t=.12*(3-j);box(p,end*(12.493+.36*j),0,t/2,.366,2.45,t,'stone')
# Covered high arrival, horizontal walk from the head of the ramp.
solid(p,(.40,4.50,0),(2.55,6.31,.48),'brick')
# Wedge: 6.30 m run for 0.48 m rise; ramp starts toward positive X.
x0,x1=2.53,8.83;y0,y1=4.74,6.27;h=.48
q=[(x0,y0,-.045),(x1,y0,-.045),(x1,y1,-.045),(x0,y1,-.045),(x0,y0,h),(x1,y0,.012),(x1,y1,.012),(x0,y1,h)]
for face in [(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]:p.face([q[i]for i in face],'concrete')
# Two low strips mark ramp edges; the entry span at the top remains clear on both sides.
for y in (y0+.02,y1-.02):beam(p,(x0,y,h+.033),(x1,y,.044),.048,.055,'stone')
p.finish()
# Durable pier feet, structural cross-ties and a raised ventilating clerestory at every bay.
p=Part('02 | Seven timber portals, pier feet and clerestory frame')
grid=[-11.10,-7.40,-3.70,0,3.70,7.40,11.10]
for x in grid:
 for s in (-1,1):
    y=4.14*s
    if x==0: # The front/back centre stays clear: each side of the cross passage has its own portal or beam.
        continue
    box(p,x,y,.71,.47,.47,.46,'brick');box(p,x,y,.97,.5,.5,.10,'concrete');box(p,x,y,2.26,.205,.205,2.55,'wood')
    beam(p,(x,y,2.96),(x,y-s*.74,3.54),.11,.14,'wood')
    for dx in (-.58,.58):
        if abs(x+dx)<11.30:beam(p,(x,y,2.90),(x+dx,y,3.49),.105,.11,'wood')
 # Pitched wings sit directly on the long outer eave binder and straddled central tie.
 beam(p,(x,-4.22,3.50),(x,4.22,3.50),.14,.15,'wood')
 for s in (-1,1):
    beam(p,(x,s*4.55,3.39),(x,s*.74,5.29),.14,.18,'wood')
    beam(p,(x,s*2.64,3.54),(x,s*1.46,4.90),.103,.14,'wood')
    beam(p,(x,s*1.00,3.56),(x,s*.90,5.80),.12,.12,'paint')
    beam(p,(x,s*1.23,5.67),(x,0,6.13),.10,.12,'wood')
 beam(p,(x,-.95,5.68),(x,.95,5.68),.10,.12,'wood')
# Shorter outer-beam spans either side of the central, unobstructed transverse street.
for x in (-1.85,1.85):
 for side in (-1,1):
    y=side*4.14;box(p,x,y,.71,.41,.41,.46,'brick');box(p,x,y,.97,.45,.45,.10,'concrete');box(p,x,y,2.26,.18,.18,2.55,'wood')
    beam(p,(x,y,3.00),(x+(-.49 if x<0 else .49),y,3.48),.085,.105,'wood')
for s in (-1,1):
 for y,z,w,h in [(4.20,3.5,.18,.26),(3.24,4.025,.105,.11),(2.12,4.58,.105,.11),(.95,5.17,.16,.18),(.91,5.71,.12,.13)]:
    beam(p,(-12.10,s*y,z),(12.10,s*y,z),w,h,'wood')
p.finish()
p=Part('03 | Corrugated zinc roof leaves and raised ridge lantern')
for s in (-1,1):
 cover(p,0,25.22,(5.00,.72),(3.30,5.43),s,1 if s>0 else 8)
 cover(p,0,25.38,(1.38,0),(5.64,6.17),s,7 if s>0 else 12)
 beam(p,(-12.61,s*5.00,3.27),(12.61,s*5.00,3.27),.13,.17,'wood')
 beam(p,(-12.69,s*1.38,5.61),(12.69,s*1.38,5.61),.10,.105,'metal')
beam(p,(-12.72,0,6.21),(12.72,0,6.21),.17,.11,'metal')
# The open slot has real wet-weather overhang; sparse slats break its central band.
for s in (-1,1):
 for i in range(25):
    x=-11.64+i*.97
    beam(p,(x,s*.88,5.32),(x+.10,s*.88,5.65),.052,.062,'wood')
p.finish()
p=Part('04 | Trading pitches, aprons, canopies and shutters')
bays=(-9.0,-5.28,5.28,9.0)
for s in (-1,1):
 for j,x in enumerate(bays):
    y=s*2.37;top=1.42 if s<0 else 1.39
    for lx in (-1.17,1.17):
      for ly in (-.32,.32):
       box(p,x+lx,y+ly,(top+.48)/2,.095,.095,top-.48,'wood')
    for z in (.61,.93):
      beam(p,(x-1.17,y+s*.34,z),(x+1.17,y+s*.34,z),.075,.083,'wood')
    # The public-facing apron is on the aisle side; the goods are not physically suspended.
    box(p,x,y-s*.348,(top+.72)/2,2.36,.075,top-.72,'weave' if j%2==0 else 'paint')
    box(p,x,y,top,2.59,.86,.085,'wood' if j!=0 else 'stone')
    # Independent fixed screen behind each stall; wide central and end paths stay clear.
    box(p,x,s*4.17,1.15,2.66,.095,1.29,'weave')
    for xx in (x-1.31,x+1.31):beam(p,(xx,s*4.11,.50),(xx,s*4.11,2.56),.072,.080,'wood')
    beam(p,(x-1.34,s*4.11,2.49),(x+1.34,s*4.11,2.49),.072,.085,'paint')
    if (j+(s>0))%3!=1:
        shade(p,x,s*1.82,s*3.54,2.75,2.67,2.98,'cloth' if j%2 else 'paint')
        for xx in [x-1.28,x+1.28]:beam(p,(xx,s*2.93,2.39),(xx,s*1.86,2.65),.04,.04,'bamboo')
p.finish()
def fish(p,x,y,z,a,L):
 F=Vector((cos(a),sin(a),0));T=Vector((-sin(a),cos(a),0));P=Vector((x,y,z));l=L/2
 ring=[]
 for t,w,h in [(-.44,.05,.035),(-.16,.135,.075),(.12,.14,.082),(.34,.088,.06),(.49,.018,.019)]:
    c=P+F*(t*L)
    ring.append([c-T*w*L,c+Z*h*L,c+T*w*L,c-Z*.023*L])
 for aa,bb in zip(ring,ring[1:]):
    for i in range(4):j=(i+1)%4;p.face([aa[i],aa[j],bb[j],bb[i]],'metal')
 p.face(ring[0][::-1],'metal');p.face(ring[-1],'metal')
 tail=P-F*.43*L;p.face([tail,tail-F*.18*L+T*.14*L,tail-F*.14*L,tail-F*.18*L-T*.14*L],'black')
 p.face([P-F*.15*L+Z*.06*L,P+Z*.16*L,P+F*.10*L+Z*.073*L],'black')
def tray(p,x,y,z,w,d):
 # Solid table has a raised rim; no false diagonal floor through display goods.
 box(p,x,y,z,w,d,.038,'weave')
 for sign0 in (-1,1):
    box(p,x+sign0*(w/2-.018),y,z+.040,.035,d,.085,'bamboo')
    box(p,x,y+sign0*(d/2-.018),z+.040,w,.035,.085,'bamboo')
p=Part('05 | Fish, rice sacks, vegetables and spice vessels')
for s in (-1,1):
 for j,x in enumerate(bays):
    y=s*2.37;floor=(1.42 if s<0 else 1.39)+.043
    if j==0:
        for a in (-.61,.61):tray(p,x+a,y,floor+.02,1.09,.72)
        for i in range(10):
            q=x+(-.61 if i<5 else .61)+(i%5-2)*.15
            fish(p,q,y+.055*sin(i*1.7),floor+.073,pi*.5+.24*sin(i),.46+.052*(i%3))
    elif j==1:
        for i in range(5):
            q=x-.94+.47*i;sz=.82+.15*(i%3);yy=y+.04*cos(i*3)
            pot(p,q,yy,floor,[(h*sz,r*sz)for h,r in [(0,.12),(.07,.18),(.30,.20),(.46,.16),(.51,.048),(.54,.028)]],'weave',9,1,.79)
            pot(p,q,yy,floor+.49*sz,[(0,.04),(.018,.05),(.048,.035)],'wood',6)
    elif j==2:
        for a in (-.64,.57):
            plate=pot(p,x+a,y,floor,[(0,.34),(.06,.41),(.085,.39)],'weave',11,1,.70)
            for i in range(8):
                ang=i*2.39996;r=.17*sin(i*1.01)**2;xx=x+a+cos(ang)*r;yy=y+sin(ang)*r*.80
                pot(p,xx,yy,floor+.076+.017*(i%2),[(0,.041),(.062,.076),(.116,.057),(.138,.029)],'paint' if a<0 else 'clay',7,1,.78)
    else:
        for i in range(5):
            q=x-.99+i*.49;rs=[(0,.10),(.085,.155),(.23,.137),(.275,.082),(.29,.089)]
            pot(p,q,y,floor,rs,'clay' if i%2==0 else 'enamel',9)
            pot(p,q,y,floor+.290,[(0,.078),(.014,.076),(.054,.029)],'honey' if i%2 else 'rust',8)
p.finish()
p=Part('06 | Hanging scale, display rails and cargo-side fittings')
for s in (-1,1):
 x=-9.85;y=s*2.32
 beam(p,(x,s*3.10,2.42),(x,y,2.58),.044,.042,'wood')
 tube(p,[(x,y,2.58),(x,y,2.36)],[.010,.010],'metal',5)
 beam(p,(x-.35,y,2.36),(x+.35,y,2.36),.026,.039,'metal')
 for a in (-.34,.34):
    for d in (-.13,.13):tube(p,[(x+a,y,2.36),(x+a,y+d,2.13)],[.006,.006],'metal',4)
    pot(p,x+a,y,2.08,[(0,.042),(.028,.104),(.052,.142)],'metal',9)
for s in (-1,1):
 for x in (-9,-5.28,5.28,9):
    for dx in (-.45,.45):tube(p,[(x+dx,s*1.78,3.05),(x+dx,s*1.78,2.80)],[.009,.009],'bamboo',5)
    box(p,x,s*1.78,2.67,1.14,.06,.33,'wood')
# Hoisted canal-side ident sign strung between adjacent portals, above the aisle head.
for x in (-1.55,1.55):beam(p,(x,-4.86,3.35),(x,-4.86,3.23),.042,.045,'wood')
box(p,0,-4.86,2.98,3.64,.098,.56,'wood')
# Open trading platform: low, three-rail edges where there is no public step.
for x0,x1 in [(-11.19,-1.55),(1.55,11.19)]:
 n=max(1,math.ceil((x1-x0)/1.52))
 for i in range(n+1):
    x=x0+(x1-x0)*i/n
    tube(p,[(x,-4.54,.48),(x,-4.54,1.31)],[.047,.040],'bamboo',7)
 for z in (.81,1.21):beam(p,(x0,-4.54,z),(x1,-4.54,z),.058,.064,'bamboo')
p.finish()
p=Part('07 | Hand-painted Bengali signs',True)
sign(p,0,-4.912,2.98,3.57,.52,(0,0,768,170))
for s in (-1,1):
 for j,x in enumerate(bays):
    sign(p,x,s*1.745,2.67,1.10,.295,(j*192,171,(j+1)*192,278),-s)
p.finish()
# Separate editable object sharing the real working hall origin and grade.
import importlib.util
_r=importlib.util.spec_from_file_location('rice_corner',Path(__file__).with_name('rice_corner.py'));_mod=importlib.util.module_from_spec(_r);_r.loader.exec_module(_mod)
_mod.add_corner(maps/'rice-corner.png')
# One target set shares metric grade origin; assembly/geometry keep editable topology.
for o in bpy.context.selected_objects:o.select_set(False)
for o in bpy.context.scene.objects:o.select_set(True)
bpy.context.view_layer.objects.active=next(iter(bpy.context.scene.objects))
bpy.ops.export_scene.gltf(filepath=str(O/'kadamtala-canal-haat.glb'),use_selection=True,export_yup=True,export_animations=False,export_extras=False,export_cameras=False,export_lights=False)
for screen in bpy.data.screens:
 for area in screen.areas:
  if area.type=='VIEW_3D':area.spaces.active.shading.color_type='TEXTURE';area.spaces.active.region_3d.view_distance=29
bpy.context.preferences.filepaths.save_version=0;src=O/'kadamtala-canal-haat.blend';bpy.ops.wm.save_as_mainfile(filepath=str(src),compress=False)
raw=src.read_bytes()
swap=[(str(maps/(n+'.png')),'//'+n+'.png')for n in ('color','orm','normal','signs','rice-corner')]+[(str(src),'//'+src.name),(str(Path.home()),'//'),(tempfile.gettempdir().rstrip('/')+'/','//')]
for h,r in swap:
 a,b=os.fsencode(h)+b'\0',os.fsencode(r)+b'\0'
 if len(a)>=len(b):raw=raw.replace(a,b.ljust(len(a),b'\0'))
src.write_bytes(gzip.compress(raw,compresslevel=8,mtime=0))
