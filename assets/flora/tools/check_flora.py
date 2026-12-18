"""Check exact native/glTF geometry and the runtime cost for the three near-field plant kits."""
import bpy,sys,json,struct,gzip,hashlib,math
from pathlib import Path
from mathutils import Vector
P=Path(sys.argv[sys.argv.index('--')+1]).resolve();keys=['banana','areca','reedbed']
src=P/'bank-flora.blend'
sha=lambda data:hashlib.sha256(data).hexdigest()
def meshinfo(o):
    m=o.data;m.calc_loop_triangles();t=len(m.loop_triangles);assert m.uv_layers.active
    areas=[x.area for x in m.loop_triangles];assert min(areas)>1e-11,(o.name,min(areas))
    vs=[v.co for v in m.vertices]
    x0,x1,z0,z1,y0,y1=(min(v.x for v in vs),max(v.x for v in vs),-max(v.y for v in vs),-min(v.y for v in vs),min(v.z for v in vs),max(v.z for v in vs))
    return {'triangles':t,'boundsMin':[round(a,3)for a in [x0,y0,z0]],'boundsMax':[round(a,3)for a in [x1,y1,z1]]}
def cover(o):
    # Straight-down ray mask in local coordinates, independent of normals/lighting.
    mi,ma=meshinfo(o)['boundsMin'],meshinfo(o)['boundsMax'];mask=[]
    for iz in range(24):
        for ix in range(24):
            x=mi[0]+(ma[0]-mi[0])*(ix+.5)/24;z=mi[2]+(ma[2]-mi[2])*(iz+.5)/24
            hit,co,n,idx=o.ray_cast(Vector((x,-z,ma[1]+1)),Vector((0,0,-1)),distance=ma[1]-mi[1]+2)
            mask.append(bool(hit))
    return mask
raw=gzip.decompress(src.read_bytes())
assert not any(x in raw for x in (b'/workspace/',b'/home/',b'/tmp/'))
bpy.ops.wm.open_mainfile(filepath=str(src),load_ui=False);assert not bpy.data.texts and not bpy.data.libraries
assert len([o for o in bpy.context.scene.objects if o.type=='MESH'])==3
assert len(bpy.data.images)==1 and bpy.data.images[0].packed_file
original={}
for k in keys:
    o=bpy.data.objects[k];s=meshinfo(o);original[k]=s,cover(o)
    assert len(o.vertex_groups)>3,(k,'lacks semantic botanical group selections')
out={}
dist={'banana':50,'areca':65,'reedbed':25}
for k in keys:
    p=P/(k+'.glb');data=p.read_bytes();n,=struct.unpack_from('<I',data,12);j=json.loads(data[20:20+n])
    assert len(j['meshes'])==len(j['nodes'])==len(j['materials'])==len(j['images'])==1 and len(j['meshes'][0]['primitives'])==1
    assert j['materials'][0].get('alphaMode','OPAQUE')=='OPAQUE' and j['materials'][0]['doubleSided']
    assert j['images'][0].get('mimeType')=='image/png' and 'uri' not in j['images'][0]
    assert not j.get('extensionsRequired')
    bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(p))
    o=next(iter(bpy.context.scene.objects));s=meshinfo(o);assert original[k][0]==s,(k,s,original[k][0]);mask=cover(o)
    differences=sum(i!=a for i,a in zip(mask,original[k][1]));density=sum(mask)/len(mask)
    assert differences<=2 and .1<density<.80,(k,differences,density)
    assert s['triangles']<4500 and len(data)<205_000
    s.update({'id':k,'url':'assets/flora/'+k+'.glb','bounds':[round(ma-mi,3)for mi,ma in zip(s['boundsMin'],s['boundsMax'])],'front':'+Z','origin':'centre of root at grade','primitiveCount':1,'bytes':len(data),'sha256':sha(data),'topSilhouetteCoverage':round(density,3),'testedTopRays':len(mask),'suggestedNearLimitM':dist[k]})
    out[k]=s
(P/'manifest.json').write_text(json.dumps({'units':'meters','up':'+Y','urlBase':'repository root','assets':out,'source':{'url':'assets/flora/'+src.name,'sha256':sha(src.read_bytes())}},indent=2)+'\n')
print('Native/GLB pass:',json.dumps(out))
