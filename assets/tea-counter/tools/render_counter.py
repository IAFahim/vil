"""Fixed-camera contact renders of the actual base stall and close layer."""
import bpy,sys,math
from pathlib import Path
from mathutils import Vector
args=sys.argv[sys.argv.index('--')+1:];BASE,CLOSE,O=map(Path,args[:3]);O.mkdir(exist_ok=True,parents=True)
def aim(o,v):o.rotation_euler=(Vector(v)-o.location).to_track_quat('-Z','Y').to_euler()
def lights(s):
 w=bpy.data.worlds.new('Warm river country sky');w.use_nodes=True;s.world=w;b=w.node_tree.nodes.get('Background');b.inputs[0].default_value=(.77,.85,.93,1);b.inputs[1].default_value=.76
 def set_light(name,kind,p,t,energy,size,colour):
  d=bpy.data.lights.new(name,kind);d.color=colour;d.energy=energy
  if kind=='SUN':d.angle=size
  else:d.shape='DISK';d.size=size
  o=bpy.data.objects.new(name,d);s.collection.objects.link(o);o.location=p;aim(o,t)
 set_light('Low sun','SUN',(-6,-8,6),(0,0,0),3.2,.16,(1,.876,.698))
 set_light('Canal sky bounce','AREA',(.4,-4.79,3.1),(-1.3,-1.3,1.2),160,3.7,(.85,.93,1))
def scene():
 bpy.ops.wm.read_factory_settings(use_empty=True)
 bpy.ops.import_scene.gltf(filepath=str(BASE.resolve()));s=bpy.context.scene;lights(s)
 bpy.ops.mesh.primitive_plane_add(size=138)
 g=bpy.context.object;g.location.z=-.012;m=bpy.data.materials.new('Studio earth, context only');m.diffuse_color=(.27,.236,.178,1);g.data.materials.append(m)
 c=bpy.data.cameras.new('Reference check');o=bpy.data.objects.new('Camera',c);s.collection.objects.link(o);o.location=(-.31,-4.51,1.74);aim(o,(-1.52,-1.46,1.28));c.type='PERSP';c.lens=36;c.sensor_width=36;s.camera=o
 s.render.engine='CYCLES';s.cycles.samples=48;s.cycles.use_denoising=False;s.cycles.max_bounces=5;s.cycles.transparent_max_bounces=10
 s.render.resolution_percentage=100;s.render.resolution_x=780;s.render.resolution_y=560;s.render.image_settings.file_format='PNG'
 return s
s=scene();original=bpy.data.objects['Tea stall | kettle, stove, tea glasses and tins']
def render(name):
 s.render.filepath=str((O/(name+'.png')).resolve());bpy.ops.render.render(write_still=True)
if '--detail-only' not in args and '--close-only' not in args:render('before')
original.hide_render=True;bpy.ops.import_scene.gltf(filepath=str(CLOSE.resolve()))
if '--close-only' not in args:render('after')
s.camera.location=(-1.63,-3.13,2.03);aim(s.camera,(-1.43,-1.53,1.36));s.camera.data.lens=37
render('detail')
