"""Independently cold-open full tree, LOD1 and native source in Blender; probe actual headroom."""
from pathlib import Path
from mathutils import Vector
import sys,bpy,math,json,gzip,struct
S=Path(sys.argv[sys.argv.index('--')+1]).resolve();k='mango-shade'
def measure():
    obs=[o for o in bpy.context.scene.objects if o.type=='MESH'];assert len(obs)==2,obs
    meshstats=[];vv=[]
    for o in obs:
        m=o.data;m.calc_loop_triangles();areas=[q.area for q in m.loop_triangles];assert min(areas)>1e-11
        assert m.uv_layers.active is not None and len(o.material_slots)==1
        meshstats.append(len(areas));vv+=[o.matrix_world@a.co for a in m.vertices]
    low=tuple(round(min(p[j]for p in vv),3)for j in range(3));hi=tuple(round(max(p[j]for p in vv),3)for j in range(3))
    deps=bpy.context.evaluated_depsgraph_get()
    for radius in (1.05,1.65,2.35,3.10):
        for i in range(32):
            a=2*math.pi*i/32;flag,*_=bpy.context.scene.ray_cast(deps,Vector((radius*math.cos(a),radius*math.sin(a),.18)),Vector((0,0,1)),distance=2.08)
            assert not flag,('headroom',radius,i)
    assert bpy.context.scene.ray_cast(deps,Vector((-1,0,1.1)),Vector((1,0,0)),distance=2)[0],'positive bark control'
    return sorted(meshstats),low,hi
raw=gzip.decompress((S/(k+'.blend')).read_bytes());assert not any(x in raw for x in (b'/workspace/',b'/home/',b'/tmp/'))
bpy.ops.wm.open_mainfile(filepath=str(S/(k+'.blend')),load_ui=False);assert not bpy.data.texts and not bpy.data.libraries and len(bpy.data.images)==2 and all(i.packed_file for i in bpy.data.images)
native=measure()
for lod,cap in [(False,5000),(True,2100)]:
    file=S/(k+('-lod1'if lod else '')+'.glb');d=file.read_bytes();N,=struct.unpack_from('<I',d,12);g=json.loads(d[20:20+N]);assert len(g['meshes'])==len(g['images'])==len(g['materials'])==2
    assert all('uri' not in a for a in g['buffers']+g['images']) and sorted(m.get('alphaMode','OPAQUE')for m in g['materials'])==['MASK','OPAQUE']
    bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(file));imported=measure()
    if not lod:assert imported==native,(native,imported)
    assert sum(imported[0])<=cap;print('PASS',file.name,sum(imported[0]),imported[1:],128,'headroom probes')
