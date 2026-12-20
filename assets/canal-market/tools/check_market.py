"""Cold-open the published native market and GLB; test actual geometry, not point metadata."""
import sys,json,math,struct,hashlib,gzip
from pathlib import Path
from mathutils import Vector
import bpy
P=Path(sys.argv[sys.argv.index('--')+1]).resolve();base='kadamtala-canal-haat';src=P/(base+'.blend');glb=P/(base+'.glb')
def sha(f):return hashlib.sha256(f.read_bytes()).hexdigest()
def document():
    obs=[o for o in bpy.context.scene.objects if o.type=='MESH'];assert len(obs)==8
    vertices=[o.matrix_world@v.co for o in obs for v in o.data.vertices]
    xyz=[(p.x,p.z,-p.y)for p in vertices]
    stats={'boundsMin':[round(min(v[j]for v in xyz),3)for j in range(3)],'boundsMax':[round(max(v[j]for v in xyz),3)for j in range(3)],'triangles':0,'meshNodes':len(obs)}
    for o in obs:
        m=o.data;m.calc_loop_triangles();stats['triangles']+=len(m.loop_triangles);assert all(t.area>1e-11 for t in m.loop_triangles),(o.name,'degenerate')
        assert m.uv_layers.active and len(o.material_slots)==1
    deps=bpy.context.evaluated_depsgraph_get()
    def near(x,y,z,expected):
        flag,co,*_=bpy.context.scene.ray_cast(deps,Vector((x,y,z)),Vector((0,0,-1)),distance=2)
        assert flag and abs(co.z-expected)<.004,('support',x,y,z,expected,co.z if flag else 'none')
    def open_ray(x,y,z,dx,dy,dz,length):
        flag,co,*_=bpy.context.scene.ray_cast(deps,Vector((x,y,z)),Vector((dx,dy,dz)),distance=length)
        assert not flag,('blocked',x,y,z,dx,dy,dz,round(length,3),tuple(co) if flag else None)
    # A level central public aisle, including both bypasses between stalls, not across scenery.
    for y in (-.62,0,.62):
        for z in (.59,1.18,1.72,2.43):open_ray(-12.15,y,z,1,0,0,24.3)
    for x in (-.53,0,.53):
        for z in (.59,1.18,1.72,2.55):open_ray(x,-4.53,z,0,1,0,9.10)
    for x in (-11.8,-9,-3.7,0,3.7,9,11.8):
        for y in (-.6,0,.6):near(x,y,.83,.48)
    for i in range(3):
        for x in (-.7,0,.7):
            near(x,-4.80-.37*i,.83,.12*(3-i))
        for s in (-1,1):
            for y in (-.66,0,.66):near(s*(12.493+.36*i),y,.83,.12*(3-i))
    # Two canal stair runs must continue into the end aisles, not stop at a vendor screen.
    for s in (-1,1):
        for dx in (-.20,0,.20):
            x=s*(11.83+dx)
            for i in range(3):
                near(x,-4.81-.35*i,.83,.12*(3-i))
            for y in (-4.49,-3.4,-1.55,0):
                near(x,y,.83,.48)
            for z in (.59,1.18,1.72,2.54):
                open_ray(x,-4.59,z,0,1,0,4.61)
        hit,*_=bpy.context.scene.ray_cast(deps,Vector((s*8.9,-4.61,1.13)),Vector((0,1,0)),distance=.60)
        assert hit,'the trade-bay screen is still present and not the end-aisle entrance'
    # Actual ramp surface and genuine connection to the rear cross-aisle, usable without a step up.
    for i in range(31):
        f=i/30;x=2.54+f*6.28
        target=.48-(x-2.53)/6.30*.468
        for y in (4.95,5.50,6.04):
            near(x,y,1.10,target);open_ray(x,y,target+.06,0,0,1,2.04)
    for x in (.85,1.18,1.47):
        for y in (5.85,5.2,4.61,4.02,3.1,1.2):
            near(x,y,.83,.48)
            open_ray(x,y,.54,0,0,1,2.04)
    for x in (-.75,0,.75):open_ray(x,-4.89,.42,0,0,1,2.10)
    # Positive control: the same method hits a solid counter face under its tabletop.
    flag,*_=bpy.context.scene.ray_cast(deps,Vector((-9,0,1.10)),Vector((0,-1,0)),distance=3.5)
    assert flag,'expected counter face'
    return stats
raw=gzip.decompress(src.read_bytes());assert not any(x in raw for x in [b'/workspace/',b'/home/',b'/tmp/'])
bpy.ops.wm.open_mainfile(filepath=str(src),load_ui=False);assert len(bpy.data.images)==5 and all(i.packed_file for i in bpy.data.images)
assert not bpy.data.texts and not bpy.data.libraries
native=document();data=glb.read_bytes();N,=struct.unpack_from('<I',data,12);g=json.loads(data[20:20+N])
assert len(g['images'])==5 and len(g['materials'])==3 and all('uri' not in it for it in g['buffers']+g['images'])
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(glb));export=document();assert native==export,(native,export)
native.update({'id':'canal-haat','name':'Kadamtala canal haat','url':'assets/canal-market/'+glb.name,'bounds':[round(y-x,3)for x,y in zip(native['boundsMin'],native['boundsMax'])],'front':'+Z','origin':'centre of market at grade','unit':'meter','bytes':len(data),'sha256':sha(glb),'source':'assets/canal-market/'+src.name,'sourceSha256':sha(src),'materials':3,'primitives':sum(len(m['primitives']) for m in g['meshes'])})
(P/'manifest.json').write_text(json.dumps(native,indent=2)+'\n');print('MARKET native and GLB QA PASS',json.dumps(native))
