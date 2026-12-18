"""Cold loads both game and native files and probes actual triangle geometry."""
from pathlib import Path
import bpy,json,math,sys,struct,hashlib
from mathutils import Vector
from mathutils.bvhtree import BVHTree
P=Path(__file__).resolve().parent;blend=P/'riverside-school.blend';glb=P/'riverside-school.glb'
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def load(mode):
 bpy.ops.wm.read_factory_settings(use_empty=True)
 if mode=='glb':bpy.ops.import_scene.gltf(filepath=str(glb))
 else:bpy.ops.wm.open_mainfile(filepath=str(blend))
 bpy.context.view_layer.update()
 return [o for o in bpy.context.scene.objects if o.type=='MESH']
def tree(obs):
 vs=[];fs=[]
 for o in obs:
  m=o.data;m.calc_loop_triangles();base=len(vs);vs.extend([tuple(o.matrix_world@v.co) for v in m.vertices]);fs.extend([tuple(i+base for i in tri.vertices)for tri in m.loop_triangles])
 return BVHTree.FromPolygons(vs,fs,all_triangles=True),vs,len(fs)
def ray(T,start,v,m):return T.ray_cast(Vector(start),Vector(v),m)[0]
def support(T,x,y,h):
 q=ray(T,(x,y,h+.092),(0,0,-1),.22)
 assert q is not None and abs(q.z-h)<.10,(x,y,h,None if q is None else q.z)
 return q.z
def near(T,x,y,z,h):
 return ray(T,(x,y,z),(0,0,1),h)
def path(T,points,height,tag):
 n=0;prev=None;delta=0;head=100
 for (ax,ay),(bx,by) in zip(points,points[1:]):
  dx,dy=bx-ax,by-ay;nstep=max(1,math.ceil(math.hypot(dx,dy)/.125));L=math.hypot(dx,dy)
  for i in range(nstep+1):
   t=i/nstep;x=ax+dx*t;y=ay+dy*t;h=height(x,y)
   for j in (-.235,0,.235):
    xx,yy=x-dy/L*j,y+dx/L*j
    # Across a junction, the projected support may be the adjacent tread, one riser higher/lower.
    if j and tag=='stairs' and abs(dx)<.001: hz=height(xx,yy)
    else:hz=height(xx,yy)
    a=support(T,xx,yy,hz)
    q=near(T,xx,yy,a+.03,8.0)
    if q is not None:head=min(head,q.z-a)
    assert q is None or q.z-a>=1.93,(tag,xx,yy,a,q)
    if not j:
     if prev is not None:delta=max(delta,abs(a-prev))
     prev=a
    n+=1
 return {'probes':n,'maxCentreStepM':round(delta,4),'minOverheadM':round(head,3) if head<100 else None}
def zstair(x,y):
 if y< -2.871:return .036 if y>=-2.8 else .018
 return .60 if y>=-1.27 else min(4,1+int((y+2.871)//.40))*.15
def zramp(x,y):
 if x>=10.82 and y< -1.25:return max(.018,.019+(.60-.019)*min(1,max(0,(y+9.65)/8.4)))
 return .60
allresults={}
for mode in ['blend','glb']:
 obs=load(mode);T,vs,n=tree(obs);doors=[o for o in obs if o.name.startswith('Door ')]
 assert len(doors)==3
 assert all(not i.filepath.startswith(('/home/','/workspace/','/tmp/')) for i in bpy.data.images if i.type=='IMAGE')
 assert sum(bool(i.packed_file) for i in bpy.data.images)>=2
 bounds=[[round(fn(v[i] for v in vs),5) for i in range(3)]for fn in(min,max)]
 result={'meshes':len(obs),'triangles':n,'blenderBounds':bounds,'routes':{}}
 for cx in(-7.10,0,7.10):
  pts=[(cx,-.38),(cx,2.25),(cx,5.95)]
  result['routes'][f'classroom {cx}']=path(T,pts,lambda x,y:.60,'classroom')
 result['routes']['gallery']=path(T,[(-10.30,-.35),(11.70,-.35)],lambda x,y:.60,'gallery')
 result['routes']['ramp']=path(T,[(11.7,-9.80),(11.7,-.47),(9.97,-.47)],zramp,'ramp')
 result['routes']['stairs']=path(T,[(0,-4.0),(0,-.1)],zstair,'stairs')
 assert result['routes']['stairs']['maxCentreStepM']<=.18 and result['routes']['ramp']['maxCentreStepM']<=.03
 # Breathable west pavilion with measured overhead cover, bench obstructs the injected side route.
 result['routes']['assembly']=path(T,[(-4.97,-6.1),(-9.88,-6.1)],lambda x,y:.12,'assembly')
 assert 2.3<result['routes']['assembly']['minOverheadM']<5
 assert near(T,-8.90,-8.54,.18,1.4) is not None
 assert ray(T,(.00,5.9,2.24),(0,1,0),1.6) is not None
 # Check the actual load-bearing backing behind both ends of each board; it is not backed by a window void.
 backing=next(o for o in obs if o.name.startswith('03 Ventilated'))
 tw,_,_=tree([backing])
 for cx in(-7.1,0,7.1):
  for dx in(-1.41,0,1.41):assert ray(tw,(cx+dx,6.72,2.24),(0,1,0),.4) is not None
  assert ray(tw,(cx+2.30,6.72,2.24),(0,1,0),.4) is None
 result['boardBackingChecks']=9
 for cx in(-7.1,0,7.1):
  assert not ray(T,(cx,.77,1.70),(0,1,0),.8)
 # Rotate from actual default position to closed on the real node, proving controls catch closed openings.
 for ob in doors:ob.rotation_mode='XYZ';ob.rotation_euler.z=0.
 bpy.context.view_layer.update();tc,_,_=tree(obs)
 for cx in(-7.1,0,7.1):assert ray(tc,(cx,.77,1.70),(0,1,0),.8) is not None,(mode,cx)
 result['closedDoorControls']=3
 allresults[mode]=result
 print(mode,json.dumps(result))
A=allresults['blend'];B=allresults['glb'];assert A==B,(A,B)
data=glb.read_bytes()
assert len(data)<2*1024*1024 and struct.unpack_from('<4sII',data)==(b'glTF',2,len(data))
jlen,=struct.unpack_from('<I',data,12);doc=json.loads(data[20:20+jlen])
assert all('uri'not in a for a in doc['buffers']+doc['images'])
assert len(doc['materials'])==1 and len(doc['images'])>=2
assert len(doc['meshes'])==A['meshes']
manifest={'id':'riverside-learning-court','provenance':'Original fictional school. No verified geographic placement.','unitMetres':1,'front':'+Z glTF, -Y Blender','gltfBounds':{'min':[A['blenderBounds'][0][0],A['blenderBounds'][0][2],-A['blenderBounds'][1][1]],'max':[A['blenderBounds'][1][0],A['blenderBounds'][1][2],-A['blenderBounds'][0][1]]},'portsLocalXZ':{'courtyard':[0,9.95],'stair':[0,3.0],'rampToe':[11.7,9.68]},'floorAboveGradeM':.60,'glbBytes':len(data),'blendBytes':blend.stat().st_size,'sha256':{'glb':sha(glb),'blend':sha(blend)},'meshes':A['meshes'],'triangles':A['triangles'],'materials':len(doc['materials']),'meshPrimitives':sum(len(m['primitives']) for m in doc['meshes']),'coldBlenderResults':allresults,'notCertified':['site survey','cyclone shelter','flood level','code compliance','Unity runtime','engine collision or navmesh','device performance']}
(P/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
print('SCHOOL_OK',sum(v['probes']for v in A['routes'].values()),'per file, tris',n)
