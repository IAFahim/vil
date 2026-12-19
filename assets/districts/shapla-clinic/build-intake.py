import bpy, math, sys
from pathlib import Path

sign,out=map(Path,sys.argv[sys.argv.index('--')+1:])
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene;scene.unit_settings.system='METRIC'

def mat(name,c,rough=.87):
 m=bpy.data.materials.new(name);m.diffuse_color=(*c,1);m.use_nodes=True
 s=m.node_tree.nodes['Principled BSDF'];s.inputs['Base Color'].default_value=(*c,1);s.inputs['Roughness'].default_value=rough
 return m

palette=[
 mat('Painted clinic casework',(.042,.185,.147)),
 mat('Rubbed timber edges',(.29,.147,.074)),
 mat('Clean pale counter laminate',(.53,.48,.34),.66),
 mat('Opaque woven divider',(.192,.334,.286)),
 mat('Warm registration paper',(.79,.75,.60)),
 mat('Faded ledger lines',(.32,.43,.38)),
 mat('Cloth file cover',(.29,.106,.048)),
 mat('Pencil charcoal',(.057,.054,.039)),
 mat('Faded floor cue paint',(.37,.275,.10)),
 mat('Registration board frame',(.095,.114,.057)),
 mat('Shaped Bengali wayfinding lettering',(1,1,1),.72)
]
sign_mat=palette[-1];n=sign_mat.node_tree.nodes;i=bpy.data.images.load(str(sign))
i.pack();i.filepath='//shapla-intake-sign.png'
for f in i.packed_files:f.filepath=i.filepath
node=n.new('ShaderNodeTexImage');node.image=i
sign_mat.node_tree.links.new(node.outputs['Color'],n['Principled BSDF'].inputs['Base Color'])

class Part:
 def __init__(self,name):self.name=name;self.v=[];self.f=[];self.m=[];self.u=[]
 def face(self,p,k,uv=None):
  j=len(self.v);self.v.extend((x,-z,y)for x,y,z in p);self.f.append(tuple(range(j,j+len(p))));self.m.append(k)
  self.u.extend(uv or [(0.,0.)]*len(p))
 def finish(self):
  m=bpy.data.meshes.new(self.name);m.from_pydata(self.v,[],self.f);m.update()
  for a in palette:m.materials.append(a)
  m.polygons.foreach_set('material_index',self.m);uv=m.uv_layers.new()
  uv.data.foreach_set('uv',[x for p in self.u for x in p])
  scene.collection.objects.link(bpy.data.objects.new(self.name,m))

def box(p,x0,z0,x1,z1,y0,y1,k):
 v=[(x0,y0,z0),(x1,y0,z0),(x1,y0,z1),(x0,y0,z1),(x0,y1,z0),(x1,y1,z0),(x1,y1,z1),(x0,y1,z1)]
 for f in [(0,1,2,3),(4,7,6,5),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)]:p.face([v[i]for i in f],k)

p=Part('Intake | existing-desk enclosure and writing counter')
box(p,-3.301,-9.144,-1.815,-8.447,.484,.585,0)
box(p,-3.304,-9.132,-1.817,-8.444,.585,1.205,0)
box(p,-3.342,-9.181,-1.784,-8.416,1.205,1.245,1)
box(p,-3.326,-9.164,-1.800,-8.432,1.245,1.259,2)
box(p,-3.318,-8.443,-1.807,-8.427,.637,.670,1)
box(p,-3.318,-8.443,-1.807,-8.427,1.148,1.178,1)
for x in (-3.315,-1.844):box(p,x,-8.445,x+.023,-8.429,.665,1.153,1)
p.finish()

p=Part('Intake | opaque counter-mounted privacy wing')
box(p,-1.844,-9.150,-1.798,-8.477,1.259,1.984,1)
box(p,-1.849,-9.111,-1.795,-8.521,1.304,1.926,3)
for a,b in [(-9.154,-9.110),(-8.521,-8.474)]:
 box(p,-1.861,a,-1.788,b,1.248,2.003,1)
box(p,-1.864,-9.153,-1.787,-8.475,1.950,2.003,1)
p.finish()

p=Part('Intake | blank register, pencil and forms')
box(p,-2.937,-8.979,-2.498,-8.663,1.259,1.277,6)
for a,b in [(-2.928,-2.720),(-2.713,-2.507)]:
 box(p,a,-8.973,b,-8.674,1.277,1.288,4)
 p.face([(a,1.289,-8.94),(a,1.289,-8.912),(b,1.289,-8.912),(b,1.289,-8.94)],5)
 for j in range(6):
  z=-8.885+j*.032
  p.face([(a+.017,1.289,z),(a+.017,1.289,z+.002),(b-.017,1.289,z+.002),(b-.017,1.289,z)],5)
box(p,-2.475,-8.786,-2.459,-8.638,1.259,1.273,7)
p.face([(-2.475,1.275,-8.638),(-2.459,1.275,-8.638),(-2.467,1.275,-8.616)],1)
box(p,-2.235,-9.089,-1.940,-8.818,1.259,1.275,6)
for j in range(4):
 y=1.275+j*.004
 box(p,-2.225+j*.002,-9.078,-1.952,-8.825,y,y+.003,4 if j%2==0 else 5)
p.finish()

p=Part('Intake | mounted bilingual registration board')
box(p,-3.334,-10.670,-1.778,-10.646,1.958,2.603,9)
p.face([(-3.311,1.982,-10.645),(-1.801,1.982,-10.645),(-1.801,2.578,-10.645),(-3.311,2.578,-10.645)],10,[(0,0),(1,0),(1,1),(0,1)])
p.finish()

p=Part('Intake | flat visitor waiting cue')
x,z=-.64,-8.10
for a,b,c,d in [(x-.27,z-.23,x-.13,z-.20),(x+.13,z-.23,x+.27,z-.20),(x-.27,z+.20,x-.13,z+.23),(x+.13,z+.20,x+.27,z+.23),
 (x-.27,z-.20,x-.245,z-.105),(x+.245,z-.20,x+.27,z-.105),(x-.27,z+.105,x-.245,z+.20),(x+.245,z+.105,x+.27,z+.20)]:
 p.face([(a,.481,b),(a,.481,d),(c,.481,d),(c,.481,b)],8)
for x0 in (x-.09,x+.09):
 pts=[]
 for j in range(12):
  t=j*math.tau/12
  pts.append((x0+.054*math.cos(t),.481,z+.084*math.sin(t)))
 for j in range(1,11):p.face([pts[0],pts[j+1],pts[j]],8)
p.finish()

out.mkdir(parents=True,exist_ok=True)
bpy.ops.export_scene.gltf(filepath=str(out/'shapla-intake.glb'),export_format='GLB',export_yup=True,export_animations=False,export_cameras=False,export_lights=False,export_extras=False)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(out/'shapla-intake.blend'),compress=True)
