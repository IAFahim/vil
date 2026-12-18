"""Render the three exported GLBs from a fresh process. Ground/sun/camera are presentation only.
blender -b -P render_heroes.py -- PATH_TO_ASSETS PNG_OUTPUT_DIRECTORY"""
import bpy,sys,math
from pathlib import Path
from mathutils import Vector
A,O=map(Path,sys.argv[sys.argv.index('--')+1:]);O.mkdir(parents=True,exist_ok=True)
def aim(o,p):
    o.rotation_euler=(Vector(p)-o.location).to_track_quat('-Z','Y').to_euler()
def material(name,color,rough=1,metal=0):
    m=bpy.data.materials.new(name);m.diffuse_color=(*color,1);m.use_nodes=True;s=m.node_tree.nodes.get('Principled BSDF')
    for k,v in [('Base Color',(*color,1)),('Roughness',rough),('Metallic',metal)]:s.inputs[k].default_value=v
    return m
def floorquad(verts,mat):
    m=bpy.data.meshes.new('Context mesh');m.from_pydata(verts,[],[(0,1,2,3)]);o=bpy.data.objects.new('Studio ground (preview only)',m);bpy.context.scene.collection.objects.link(o);m.materials.append(mat)
for key, eye, target, scale in [
        ('tea-stall',(6.4,-12.6,6.0),(0,0,1.45),8.75),
        ('homestead',(7.1,-13.0,6.22),(0,-.20,1.8),11.1),
        ('pond-ghat',(6.0,-9,6.2),(0,.0,-.11),7.7)]:
    bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str((A/'models'/(key+'.glb')).resolve()))
    S=bpy.context.scene;W=bpy.data.worlds.new('Studio daylight');W.use_nodes=True;S.world=W
    b=W.node_tree.nodes.get('Background');b.inputs[0].default_value=(.66,.75,.87,1);b.inputs[1].default_value=.62
    sdat=bpy.data.lights.new('Sun','SUN');sdat.energy=3.0;sdat.angle=math.radians(19);sdat.color=(1,.86,.69)
    ob=bpy.data.objects.new('Sun',sdat);S.collection.objects.link(ob);ob.location=(-5,-7,9);aim(ob,(.3,.6,0))
    mat=material('Warm neutral earth',(.28,.251,.195))
    if key=='pond-ghat':
        def bankz(y):return max(-1.55,min(-.01,(y-.89)*.42-.02))
        # Surround the steps with a simple berm only outside the stair envelope.
        for x1,x2 in [(-100,-2.04),(2.04,100)]:
            for ya,yb in [(-100,-2.76),(-2.76,.93),(.93,100)]:
                floorquad([(x1,ya,bankz(ya)),(x2,ya,bankz(ya)),(x2,yb,bankz(yb)),(x1,yb,bankz(yb))],mat)
        floorquad([(-2.04,2.96,-.012),(2.04,2.96,-.012),(2.04,100,-.012),(-2.04,100,-.012)],mat)
        flo=material('Muted pond for scale',(.07,.22,.19),.33,.08)
        floorquad([(-100,-100,-1.48),(100,-100,-1.48),(100,100,-1.48),(-100,100,-1.48)],flo)
    else:
        floorquad([(-120,-120,-.012),(120,-120,-.012),(120,120,-.012),(-120,120,-.012)],mat)
    data=bpy.data.cameras.new('Asset camera');data.type='ORTHO';data.ortho_scale=scale;cam=bpy.data.objects.new('Asset camera',data);S.collection.objects.link(cam);cam.location=eye;aim(cam,target);S.camera=cam
    S.render.engine='CYCLES';S.cycles.samples=48;S.cycles.use_denoising=False;S.cycles.max_bounces=5;S.cycles.transparent_max_bounces=2
    S.render.resolution_x=640;S.render.resolution_y=420;S.render.resolution_percentage=100;S.render.image_settings.file_format='PNG';S.render.filepath=str((O/(key+'.png')).resolve())
    bpy.ops.render.render(write_still=True)
