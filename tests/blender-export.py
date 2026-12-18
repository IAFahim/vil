import bpy,sys,json,pathlib,hashlib,math,collections
from mathutils import Vector
folder=pathlib.Path(sys.argv[sys.argv.index('--')+1]);mf=json.loads((folder/'world.json').read_text());
for o in list(bpy.data.objects): bpy.data.objects.remove(o,do_unlink=True)
pre=0;stats=[]
for r in mf['tiles']:
 f=folder/r['model'];assert hashlib.sha256(f.read_bytes()).hexdigest()==r['sha256'];before=set(bpy.context.scene.objects);status=bpy.ops.import_scene.gltf(filepath=str(f));assert 'FINISHED' in status
 added=set(bpy.context.scene.objects)-before
 terrains=[o for o in added if o.type=='MESH' and o.name.split('.')[0]=='Terrain'];assert len(terrains)==1
 t=terrains[0];V=[t.matrix_world@v.co for v in t.data.vertices];
 bounds=[round(min(v[i] for v in V),4) for i in range(3)]+[round(max(v[i] for v in V),4) for i in range(3)]
 # Blender maps glTF +Z south to local -Y.
 tx,tz=r['tx'],r['tz'];L=r['size'];assert bounds[0]==tx*L and bounds[3]==(tx+1)*L and bounds[1]==-(tz+1)*L and bounds[4]==-tz*L,(r,bounds)
 assert all(math.isfinite(k) for k in bounds);assert len(t.data.polygons)==r['groundTriangles'] and t.data.uv_layers.active
 local_hero=[o for o in added if o.get('authoredKit')];assert len(local_hero)==r['authoredModelInstances'];assert all(len(o.children)>0 for o in local_hero)
 for o in added:
  if o.type=='MESH': assert len(o.data.vertices)>0 and len(o.data.polygons)>0
 stats.append({'tile':[tx,tz],'terrainTris':len(t.data.polygons),'meshes':sum(o.type=='MESH' for o in added),'authored':len(local_hero),'bounds':bounds})
images=[im for im in bpy.data.images if im.type=='IMAGE' and im.name!='Render Result'];assert images and all(im.size[0] and im.size[1] and im.packed_file for im in images),[(im.name,im.size[:],bool(im.packed_file))for im in images]
print('VIL_BLENDER_VALIDATION',json.dumps({'blender':bpy.app.version_string,'tiles':stats,'packed_images':len(images),'materials':len(bpy.data.materials)}))
