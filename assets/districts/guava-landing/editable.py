"""Create an editable Blender scene from the original deterministic game mesh. Run with blender -b -P."""
import bpy, pathlib, sys
from mathutils import Vector
p=pathlib.Path(sys.argv[sys.argv.index('--')+1]).resolve()
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(p/'kalabari-guava-landing.glb'))
parts=[o for o in bpy.context.scene.objects if o.type=='MESH']
assert len(parts)>=17 and sum(len(o.data.polygons) for o in parts)>26000
bpy.context.scene.unit_settings.system='METRIC'
bpy.ops.file.pack_all()
bpy.context.preferences.filepaths.save_version=0
bpy.context.scene.render.filepath='//renders/'
bpy.context.scene.name='Kalabari Guava Landing'
for screen in bpy.data.screens:
 for area in screen.areas:
  for space in area.spaces:
   if space.type=='FILE_BROWSER' and space.params:
    space.params.directory=b'//'
   if space.type=='VIEW_3D':
    space.region_3d.view_rotation=Vector((-.66,.66,-.37)).to_track_quat('-Z','Y')
    space.region_3d.view_location=(.8,-.8,2.8)
    space.region_3d.view_distance=36
    space.shading.type='MATERIAL'
bpy.ops.wm.save_as_mainfile(filepath=str(p/'kalabari-guava-landing.blend'),compress=True)
bpy.ops.wm.open_mainfile(filepath=str(p/'kalabari-guava-landing.blend'))
assert bpy.context.scene.name=='Kalabari Guava Landing'
assert len([o for o in bpy.context.scene.objects if o.type=='MESH'])==len(parts)
assert all(i.packed_file or i.type=='RENDER_RESULT' for i in bpy.data.images)
print('Cold editable scene reopened with',len(parts),'assemblies')
