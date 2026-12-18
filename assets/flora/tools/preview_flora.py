"""Render true mesh silhouettes: blender -b -P preview_flora.py -- ASSET_DIR OUTPUT_DIR."""
import bpy,math,sys
from pathlib import Path
from mathutils import Vector
A,O=map(Path,sys.argv[sys.argv.index('--')+1:]);O.mkdir(exist_ok=True,parents=True)
def aim(o,p):o.rotation_euler=(Vector(p)-o.location).to_track_quat('-Z','Y').to_euler()
for k,h,scale in [('banana',3.73,4.94),('areca',9.37,10.4),('reedbed',1.39,2.62)]:
    bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str((A/(k+'.glb')).resolve()));s=bpy.context.scene
    w=bpy.data.worlds.new('Sky');s.world=w;w.use_nodes=True;b=w.node_tree.nodes.get('Background');b.inputs[0].default_value=(.77,.84,.88,1);b.inputs[1].default_value=.8
    bpy.ops.mesh.primitive_plane_add(size=200);g=bpy.context.object;m=bpy.data.materials.new('Studio ground only');m.diffuse_color=(.29,.28,.21,1);g.data.materials.append(m);g.location.z=-.021
    la=bpy.data.lights.new('Sun','SUN');la.energy=3;la.angle=.24;la.color=(1,.85,.67);l=bpy.data.objects.new('Sun',la);s.collection.objects.link(l);l.location=(3,-7,9);aim(l,(0,0,0))
    c=bpy.data.cameras.new('Camera');c.type='ORTHO';c.ortho_scale=scale;o=bpy.data.objects.new('Camera',c);s.collection.objects.link(o);o.location=(h*1.13,-2.2*h,h*.88);aim(o,(.13,0,h*.49));s.camera=o
    s.render.engine='CYCLES';s.cycles.samples=16;s.cycles.use_denoising=False;s.cycles.max_bounces=4
    s.render.resolution_x=360;s.render.resolution_y=360;s.render.resolution_percentage=100;s.render.filepath=str((O/(k+'.png')).resolve());bpy.ops.render.render(write_still=True)
