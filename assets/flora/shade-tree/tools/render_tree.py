"""Studio render of the actual two-material mesh, including its leaf alpha mask."""
import bpy,sys,math
from pathlib import Path
from mathutils import Vector
P,O=map(Path,sys.argv[sys.argv.index('--')+1:]);O.mkdir(parents=True,exist_ok=True);bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str((P/'mango-shade.glb').resolve()))
s=bpy.context.scene;w=bpy.data.worlds.new('Sky');s.world=w;w.use_nodes=True;b=w.node_tree.nodes.get('Background');b.inputs[0].default_value=(.72,.81,.86,1);b.inputs[1].default_value=1.05
def aim(o,p):o.rotation_euler=(Vector(p)-o.location).to_track_quat('-Z','Y').to_euler()
sun=bpy.data.lights.new('Sun','SUN');sun.energy=3.35;sun.angle=.13;sun.color=(1,.88,.72);li=bpy.data.objects.new('Studio key',sun);s.collection.objects.link(li);li.location=(-6,-5,7);aim(li,(0,0,0))
bpy.ops.mesh.primitive_plane_add(size=500);g=bpy.context.object;g.location.z=-.015;m=bpy.data.materials.new('Earth (preview only)');m.diffuse_color=(.26,.245,.176,1);g.data.materials.append(m)
camera=bpy.data.cameras.new('Lens');cam=bpy.data.objects.new('Studio camera',camera);s.collection.objects.link(cam);s.camera=cam
s.render.engine='CYCLES';s.cycles.samples=32;s.cycles.use_denoising=False;s.cycles.max_bounces=5;s.cycles.transparent_max_bounces=12;s.render.resolution_percentage=100;s.render.resolution_x=500;s.render.resolution_y=480
for name,eye,tgt,scale in [('street',(12,-15,5.65),(0,0,4.43),11.65),('crown',(5,-6,14),(0,0,5.18),11.65)]:
 cam.location=eye;aim(cam,tgt);camera.type='ORTHO';camera.ortho_scale=scale;s.render.filepath=str((O/(name+'.png')).resolve());bpy.ops.render.render(write_still=True)
