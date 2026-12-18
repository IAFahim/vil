"""Two actual Blender/Cycles views of the exported market mesh, outside and inside."""
import bpy,sys,math
from pathlib import Path
from mathutils import Vector
P,O=map(Path,sys.argv[sys.argv.index('--')+1:]);O.mkdir(exist_ok=True,parents=True)
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str((P/'kadamtala-canal-haat.glb').resolve()))
s=bpy.context.scene;world=bpy.data.worlds.new('Open sky');s.world=world;world.use_nodes=True;bg=world.node_tree.nodes.get('Background');bg.inputs[0].default_value=(.76,.83,.88,1);bg.inputs[1].default_value=.92
def aim(o,t):o.rotation_euler=(Vector(t)-o.location).to_track_quat('-Z','Y').to_euler()
def light(name,typ,p,t,energy,r,color):
    d=bpy.data.lights.new(name,typ);d.energy=energy;d.color=color
    if typ=='SUN':d.angle=r
    else:d.shape='DISK';d.size=r
    a=bpy.data.objects.new(name,d);s.collection.objects.link(a);a.location=p;aim(a,t)
light('Tropical sun','SUN',(-6,-8,7),(0,0,0),3,.18,(1,.88,.71))
light('Entrance fill','AREA',(-14,1,6),(0,0,2),470,6,(.9,.94,1))
bpy.ops.mesh.primitive_plane_add(size=800);g=bpy.context.object;g.location.z=-.05;m=bpy.data.materials.new('Neutral studio ground');m.diffuse_color=(.29,.275,.20,1);g.data.materials.append(m)
c=bpy.data.cameras.new('Market camera');o=bpy.data.objects.new('Camera',c);s.collection.objects.link(o);s.camera=o
s.render.engine='CYCLES';s.cycles.samples=36;s.cycles.use_denoising=False;s.cycles.max_bounces=5
s.render.resolution_x=780;s.render.resolution_y=430;s.render.resolution_percentage=100
for name,pos,t,scale in [('exterior',(14,-28,12),(0,0,2.20),29.5),('interior',(-10.72,-.10,2.05),(3,.06,2.36),24)]:
    o.location=pos;aim(o,t)
    if name=='exterior':c.type='ORTHO';c.ortho_scale=scale
    else:c.type='PERSP';c.lens=23;c.sensor_width=36
    s.render.filepath=str((O/(name+'.png')).resolve());bpy.ops.render.render(write_still=True)
