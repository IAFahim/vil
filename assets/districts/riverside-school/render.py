"""Render original game meshes, without adding scenic geometry to the export."""
from pathlib import Path
import sys,math,bpy
from mathutils import Vector
P=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(P/'riverside-school.glb'))
s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.samples=30;s.cycles.use_denoising=False;s.render.resolution_percentage=100
s.render.resolution_x=780;s.render.resolution_y=472;s.render.image_settings.file_format='WEBP';s.render.image_settings.quality=87
s.world=bpy.data.worlds.new('Bright overcast sky');s.world.use_nodes=True;s.world.node_tree.nodes['Background'].inputs[0].default_value=(.62,.75,.90,1);s.world.node_tree.nodes['Background'].inputs[1].default_value=.53
bpy.ops.mesh.primitive_plane_add(size=160,location=(0,0,-.090))
ground=bpy.data.materials.new('Preview only ground');ground.diffuse_color=(.20,.25,.15,1);bpy.context.object.data.materials.append(ground)
light=bpy.data.lights.new('Warm late light','SUN');light.energy=2.8;light.color=(1.0,.81,.60);light.angle=math.radians(12)
o=bpy.data.objects.new('Sun',light);s.collection.objects.link(o);o.rotation_euler=Vector((.7,.55,-.9)).to_track_quat('-Z','Y').to_euler()
cam=bpy.data.objects.new('Preview camera',bpy.data.cameras.new('Preview lens'));s.collection.objects.link(cam);s.camera=cam
def save(name,position,target,lens):
 cam.location=position;cam.rotation_euler=(Vector(target)-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.lens=lens;s.render.filepath=str(P/name);bpy.ops.render.render(write_still=True)
save('courtyard.webp',(19,-31,16.0),(.2,-.4,1.35),38)
s.cycles.samples=20;save('veranda.webp',(8.0,0,2.20),(-4.0,-.30,2.10),26)
