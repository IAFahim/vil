"""Create a mature mango shade tree. Leaf sprays stay attached to their branches; none face the camera.
blender -b --python-exit-code 2 -P build_tree.py -- SOURCE_TEXTURE_DIRECTORY ASSET_DIRECTORY"""
import sys,math,random,gzip,os,tempfile
from math import pi,tau,cos,sin
from pathlib import Path
import bpy
from mathutils import Vector
A,O=map(lambda t:Path(t).resolve(),sys.argv[sys.argv.index('--')+1:]);O.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.context.scene.unit_settings.system='METRIC'
Z=Vector((0,0,1))
def mkmat(name,k,mask):
 m=bpy.data.materials.new(name);m.use_nodes=True;t=m.node_tree;n=t.nodes.new('ShaderNodeTexImage');im=bpy.data.images.load(str(A/(k+'.png')));im.name=k;im.pack();im.filepath='//'+k+'.png'
 for pf in im.packed_files:pf.filepath=im.filepath
 n.image=im;p=t.nodes.get('Principled BSDF');p.inputs['Roughness'].default_value=.84;t.links.new(n.outputs['Color'],p.inputs['Base Color'])
 if mask:
  cut=t.nodes.new('ShaderNodeMath');cut.operation='GREATER_THAN';cut.inputs[1].default_value=.50;t.links.new(n.outputs['Alpha'],cut.inputs[0]);t.links.new(cut.outputs[0],p.inputs['Alpha'])
 return m
wood=mkmat('Mango | bark and forks','mango-bark',False);leaves=mkmat('Mango | small folded botanical sprays','mango-sprays',True)
class Mesh:
 def __init__(self,name,mat):self.name=name;self.mat=mat;self.v=[];self.f=[];self.u=[];self.idx={};self.smooth=[];self.g={};self.grp('Base')
 def grp(self,g):self.set=self.g.setdefault(g,set())
 def vert(self,v):
  q=tuple(round(float(x),6)for x in v)
  if q not in self.idx:self.idx[q]=len(self.v);self.v.append(q)
  i=self.idx[q];self.set.add(i);return i
 def face(self,vs,uv,sm):self.f.append([self.vert(x)for x in vs]);self.u.extend(uv);self.smooth.append(sm)
 def make(self):
  m=bpy.data.meshes.new(self.name);m.from_pydata(self.v,[],self.f);m.materials.append(self.mat);m.update();o=bpy.data.objects.new(self.name,m);bpy.context.collection.objects.link(o)
  m.polygons.foreach_set('use_smooth',self.smooth);m.uv_layers.new(name='Handcrafted surfaces').data.foreach_set('uv',[f for p in self.u for f in p])
  for n,ids in self.g.items():
   if ids:o.vertex_groups.new(name=n).add(list(ids),1.,'REPLACE')
  return o
def uv(k,u,v):return ((k%2*234+5.5+223*u)/468,1-(k//2*234+5.5+223*(1-v))/468)
def tube(P,points,rs,n,base=False):
 rings=[];h=0;previous=None
 for j,pt in enumerate(points):
  p=Vector(pt);d=(points[min(len(points)-1,j+1)]-points[max(0,j-1)]).normalized()
  a=(previous-d*d.dot(previous)) if previous is not None else d.cross(Vector((0,1,0)) if abs(d.y)<.82 else Vector((1,0,0)))
  if a.length<.02:a=d.cross(Vector((1,0,0)) if abs(d.x)<.82 else Vector((0,1,0)))
  a.normalize();previous=a;b=d.cross(a)
  rings.append([p+rs[j]*(1+(.09 if base else .035)*cos(tau*i/n*3+.44*j))*(a*cos(tau*i/n)+b*sin(tau*i/n)) for i in range(n)])
 for j in range(len(rings)-1):
  diff=(points[j+1]-points[j]).length;v0=h*.76;v1=(h+diff)*.76; h+=diff
  for i in range(n):
   k=(i+1)%n;P.face([rings[j][i],rings[j][k],rings[j+1][k],rings[j+1][i]],[(i/n,v0),((i+1)/n,v0),((i+1)/n,v1),(i/n,v1)],True)
 if base:
  P.face(rings[0][::-1],[(.5+.45*cos(i*tau/n),.5+.45*sin(i*tau/n))for i in range(n)],False)
def radial(a,r,z):return Vector((cos(a)*r,sin(a)*r,z))
def tree(lod):
    R=random.Random(41057);W=Mesh('Wood | primary and secondary forks',wood);C=Mesh('Crown | attached folded sprays',leaves);W.grp('Foot, roots and bole')
    trunk=[Vector(p)for p in [(0,0,-.036),(-.025,.015,.13),(.03,.06,.62),(.19,.05,1.61),(.20,.11,2.51),(.30,.15,3.28),(.23,.22,4.23),(.38,.22,4.94)]]
    tube(W,trunk,[.53,.50,.40,.33,.31,.26,.20,.12],11 if not lod else 8,True)
    for i in range(6):
        th=i*tau/6+R.uniform(-.19,.19);F=radial(th,1,0);T=radial(th+pi*.5,1,0);L=R.uniform(.65,.95)
        root=F*L;a=root-T*.075-Z*.013;b=root+T*.075-Z*.013;c=F*.32+T*.155;d=F*.32-T*.155;e=F*.23+Z*R.uniform(.45,.70);f=F*(L*.71)+Z*.102
        for vs,us in [([a,b,f],[(0,0),(1,0),(.5,.4)]),([b,c,e,f],[(0,0),(1,0),(1,1),(0,1)]),([a,f,e,d],[(0,0),(1,0),(1,1),(0,1)])]: W.face(vs,us,True)
    def spray(origin,axis,L,w,tilt,droop,k,roll,bend,keep):
        if not keep:return
        # One true fork spray, narrower at the stem, bent in two axes; triangles never billboard.
        H=Vector((cos(axis),sin(axis),0));T=Vector((-sin(axis),cos(axis),0));N=T*cos(roll)+Z*sin(roll)
        U=(T*-sin(roll)+Z*cos(roll))
        rows=[]
        for t in (0,.51,1):
            spine=origin+H*L*t+Z*L*(tilt*t+.14*sin(t*pi)-droop*t*t)+T*bend*L*t*t
            half=w*.5*(.74+.26*sin(pi*t));rows.append([spine+N*half*(q*2-1)-U*w*.155*abs(q*2-1)+Z*.04*sin(axis*2+t*4+q*3) for q in (0,.5,1)])
        if lod:
            # Two creased halves without the central longitudinal row, four triangles per retained spray.
            rows=[rows[0],rows[2]];ts=[0,1]
        else:ts=[0,.51,1]
        for j in range(len(rows)-1):
            for h in range(2):
                C.face([rows[j][h],rows[j+1][h],rows[j+1][h+1],rows[j][h+1]],[uv(k,h/2,ts[j]),uv(k,h/2,ts[j+1]),uv(k,(h+1)/2,ts[j+1]),uv(k,(h+1)/2,ts[j])],True)
    for i in range(7):
        W.grp('Scaffold limb %02d'%i);C.grp('Scaffold crown %02d'%i)
        th=i*tau/6.25+.19+R.uniform(-.23,.23)
        if i==6:
            h=4.63;start=trunk[-1]-Z*.48; rad=.82;zz=6.38
        else:
            h=2.48+1.24*((i*5+1)%7)/6+R.uniform(-.1,.12);start=Vector((.24,.12,h));rad=1.78+R.uniform(-.22,.18);zz=4.89+R.uniform(-.30,.32)
        elbow=radial(th+.14,rad*.59,h+.70);inner=radial(th,rad,zz)
        def curve(a,q,b,t):return (1-t)**2*a+2*(1-t)*t*q+t*t*b
        ts=(0,.22,.48,.76,1) if not lod else (0,.44,1)
        vals=[(.215 if i!=6 else .142)*(1-t)+.105*t for t in ts]
        tube(W,[curve(start,elbow,inner,t)for t in ts],vals,6 if not lod else 5)
        for j in range(3):
            W.grp('Branch %d.%d'%(i,j));C.grp('Sprays %d.%d'%(i,j))
            dth=(-.48,.03,.47)[j]+R.uniform(-.12,.12)
            r=(1.62,2.62,3.04)[j]+R.uniform(-.10,.18) if i!=6 else (.26,.78,1.05)[j]+R.uniform(-.1,.2)
            hh=(6.43,6.22,5.47)[j]+R.uniform(-.35,.34) if i!=6 else (7.45,7.52,7.22)[j]+R.uniform(-.15,.12)
            if i%2==1 and j==0:r-=.33
            v=radial(th+dth,r,hh);a=inner.lerp(elbow,.14 if j==0 else .03);e=a.lerp(v,.56)+radial(th-.70,.20,.04)
            ts=(0,.28,.66,1) if not lod else (0,.50,1)
            tube(W,[curve(a,e,v,t)for t in ts],[.099-.059*t for t in ts],4)
            for t in range(4):
                f=(t+.5)/4;az=th+dth+(f-.5)*.68+R.uniform(-.10,.10)
                rr=r+(.02+.94*f if j>0 else .20+.77*f)+R.uniform(-.14,.16)
                hh1=hh+(.38+.37*(1-f)) +R.uniform(-.33,.38)
                if t==0:hh1+=.34
                end=radial(az,rr,hh1);point=v.lerp(e,.18 if t%2==0 else .01)
                if not lod or t%2==0:tube(W,[point,end],[.046,.014],3)
                for b in range(5):
                    axis=az+(b-2)*.84+R.uniform(-.42,.42);L=R.uniform(.89,1.24);w=R.uniform(.79,1.10);roll=R.uniform(-1.18,1.18);tilt=R.uniform(-.63,.70);fall=R.uniform(.08,.32);col=R.choices([0,1,2,3],weights=[3,5,3,1])[0];dr=R.uniform(-.2,.2)
                    q=end.lerp(point,R.uniform(0,.20));keep=(not lod or b in (0,2,4))
                    spray(q,axis,L*(1.09 if lod else 1),w*(1.18 if lod else 1),tilt,fall,col,roll,dr,keep)
    return [W.make(),C.make()]
full=tree(False)
def save(objs,path):
 for o in bpy.context.selected_objects:o.select_set(False)
 for o in objs:o.select_set(True)
 bpy.context.view_layer.objects.active=objs[0]
 bpy.ops.export_scene.gltf(filepath=str(path),use_selection=True,export_yup=True,export_animations=False,export_lights=False,export_cameras=False,export_extras=False)
save(full,O/'mango-shade.glb')
lo=tree(True);save(lo,O/'mango-shade-lod1.glb')
for o in lo:bpy.data.objects.remove(o,do_unlink=True)
for s in bpy.data.screens:
 for ar in s.areas:
  if ar.type=='VIEW_3D':ar.spaces.active.shading.color_type='TEXTURE';ar.spaces.active.region_3d.view_distance=16
src=O/'mango-shade.blend';bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(src),compress=False)
raw=src.read_bytes()
for x,y in [(str(A/(n+'.png')),'//'+n+'.png') for n in ('mango-sprays','mango-bark')]+[(str(src),'//'+src.name),(str(Path.home()),'//'),(tempfile.gettempdir().rstrip('/')+'/','//')]:
 a,b=os.fsencode(x)+b'\0',os.fsencode(y)+b'\0'
 if len(a)>=len(b):raw=raw.replace(a,b.ljust(len(a),b'\0'))
src.write_bytes(gzip.compress(raw,compresslevel=8,mtime=0))
