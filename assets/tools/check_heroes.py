"""Cold-open each export in Blender, check embedded materials, walk routes and scale.
blender -b --disable-autoexec -P check_heroes.py -- /path/to/assets
Writes a portable, machine-independent manifest; contains no local paths."""
import bpy,sys,json,gzip,struct,hashlib,math
from pathlib import Path
from mathutils import Vector
P=Path(sys.argv[sys.argv.index('--')+1]).resolve()
src=P/'source'/'delta-heritage-kit.blend'
sources=['tea-stall','homestead','pond-ghat']; offsets=[-8.6,0,7.7]
def sha(path):return hashlib.sha256(path.read_bytes()).hexdigest()
def mm(a):return round(a+0.,3)
def extent(objects,dx):
    xyz=[o.matrix_world@v.co for o in objects for v in o.data.vertices]
    vals=[(v[0]-dx,v[2],-v[1]) for v in xyz]
    low=[mm(min(v[i] for v in vals)) for i in range(3)]
    high=[mm(max(v[i] for v in vals)) for i in range(3)]
    return [low,high]
def hit(o,d,n):
    flag,loc,*_=bpy.context.scene.ray_cast(bpy.context.evaluated_depsgraph_get(),Vector(o),Vector(d),distance=n)
    return tuple(loc) if flag else None
def verify(k,dx,obs):
    t=0
    for o in obs:
        o.data.calc_loop_triangles();t+=len(o.data.loop_triangles)
        assert o.data.uv_layers.active,('UV',o.name)
        assert not any(tri.area<1e-11 for tri in o.data.loop_triangles),('degenerate',k,o.name)
        assert len(o.material_slots)==1,('material',o.name)
    assert not any('file://' in o.name for o in obs)
    if k=='tea-stall':
        for x in [.40,.48,.56]:
            for z in [.60,1.05,1.50,1.90]:
                assert not hit((x+dx,-2.28,z),(0,1,0),2.70),('stall aisle',x,z)
        assert hit((dx-1.52,-2.25,.80),(0,1,0),2.6), 'missing counter front'
    elif k=='homestead':
        for x in [.48,.76,1.02]:
            for z in [.64,1.15,1.72,2.38]:
                assert not hit((x+dx,-3.80,z),(0,1,0),3.05),('door aisle',x,z)
        assert hit((dx+1.52,-3.80,1.35),(0,1,0),3.05),'missing solid wall'
        for i in range(3):
            y=-2.97-i*.29
            for x in (.2,.55,1.05):
                m=hit((x+dx,y,1.15),(0,0,-1),3.)
                assert m and abs(m[2]-.11*(3-i))<.002,('house entry tread',i,x,m)
    else:
        for i in range(9):
            y=.868-.405*(i+.5)
            for x in (-.55,0,.55):
                m=hit((x+dx,y,1.22),(0,0,-1),3.5)
                assert m and abs(m[2]+.165*(i+1))<.002,('ghat tread',i,x,m)
        assert abs(hit((dx,1.9,1.22),(0,0,-1),3.5)[2])<.002
    return {'extents':extent(obs,dx),'meshNodes':len(obs),'triangles':t}
assert gzip.decompress(src.read_bytes())[:7]==b'BLENDER'
bpy.ops.wm.open_mainfile(filepath=str(src),load_ui=False)
assert len([o for o in bpy.data.objects if o.type=='MESH'])==17
assert not bpy.data.texts and not bpy.data.libraries
for im in bpy.data.images:
    assert im.packed_file and im.packed_file.size>1000,('unpacked',im.name)
    assert im.filepath.startswith('//'),('non-portable',im.name)
native={k:verify(k,dx,[o for o in bpy.data.collections[k].objects if o.type=='MESH']) for k,dx in zip(sources,offsets)}
names={'tea-stall':'Shaded chayer dokan (tea stall)','homestead':'Veranda bari (homestead)','pond-ghat':'Nine-tread pond ghat'}
manifest={}
for k in sources:
    path=P/'models'/(k+'.glb'); data=path.read_bytes(); n,=struct.unpack_from('<I',data,12); j=json.loads(data[20:20+n])
    assert all('uri' not in it for it in j['images']+j['buffers']) and len(j['images'])==3
    mat=j['materials'][0]; assert all(t in mat['pbrMetallicRoughness'] for t in ['baseColorTexture','metallicRoughnessTexture']) and 'normalTexture' in mat
    bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(path))
    obs=[o for o in bpy.context.scene.objects if o.type=='MESH']; stats=verify(k,0,obs); assert stats==native[k],(k,stats,native[k])
    ext=stats.pop('extents'); stats.update({'id':k,'name':names[k],'url':'assets/models/'+k+'.glb','bounds':[mm(hi-lo)for lo,hi in zip(*ext)],'boundsMin':ext[0],'boundsMax':ext[1],'front':'+Z','origin':'ground grade at local (0, 0, 0); front is +Z','bytes':len(data),'sha256':sha(path)})
    manifest[k]=stats
(P/'manifest.json').write_text(json.dumps({'version':1,'units':'meters','up':'+Y','urlBase':'repository root','source':{'url':'assets/source/'+src.name,'sha256':sha(src)},'assets':manifest},indent=2)+'\n')
print('COLD OPEN + geometric QA PASS',json.dumps(manifest))
