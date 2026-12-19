import bpy,math,sys
from mathutils import Vector
from pathlib import Path
p=Path(sys.argv[sys.argv.index('--')+1])
s=bpy.context.scene
s.render.engine='CYCLES'
s.cycles.device='CPU'
s.cycles.samples=64
s.cycles.use_denoising=False
s.cycles.max_bounces=3
s.render.resolution_x=880
s.render.resolution_y=584
s.render.resolution_percentage=100
s.view_settings.view_transform='AgX'
s.view_settings.look='AgX - Medium High Contrast'
s.world.use_nodes=True
b=s.world.node_tree.nodes.get('Background')
b.inputs['Color'].default_value=(.57,.67,.77,1)
b.inputs['Strength'].default_value=.48
def light(name,kind,p,t,power,color):
 d=bpy.data.lights.new(name,kind);o=bpy.data.objects.new(name,d);s.collection.objects.link(o);o.location=p;o.rotation_euler=(Vector(t)-o.location).to_track_quat('-Z','Y').to_euler()
 d.color=color;d.energy=power
 return d
sun=light('Soft clearing mono-season sun','SUN',(-34,26,34),(2,-3,0),2.40,(1,.82,.59))
sun.angle=.152
area=light('Cloud direction','AREA',(25,43,44),(0,-1,3),9000,(.62,.78,1))
area.shape='DISK';area.size=30
bpy.ops.mesh.primitive_plane_add(size=294,location=(0,0,2.219))
ob=bpy.context.object
ob.name='Non-exported local background terrain'
ob.data.materials.append(bpy.data.materials['grass'])
camera=bpy.data.objects['North-east ramp and occupied gallery']
camera.location=(37,8.8,12.4)
camera.rotation_euler=(Vector((14,-3.4,5.4))-camera.location).to_track_quat('-Z','Y').to_euler()
camera.data.lens=27
street=bpy.data.objects['Standing at west gate']
street.location=(-5.4,40.5,4.49)
street.rotation_euler=(Vector((1,-4.,5.3))-street.location).to_track_quat('-Z','Y').to_euler()
street.data.lens=26
names=[('North-east ramp and occupied gallery','ramp-measured'),('Standing at west gate','road-approach'),('Northwest court approach','campus-atlas')]
for cam,n in names:
 s.camera=bpy.data.objects[cam]
 s.render.filepath=str(p/(n+'.png'))
 bpy.ops.render.render(write_still=True)
