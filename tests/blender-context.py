import bpy,sys,math,json,pathlib
from mathutils import Vector
from mathutils.bvhtree import BVHTree
p=pathlib.Path(sys.argv[sys.argv.index('--')+1])
manifest=json.loads((p/'world.json').read_text())
for o in list(bpy.data.objects):bpy.data.objects.remove(o,do_unlink=True)
placements={}
water=[]
for row in manifest['tiles']:
    initial=set(bpy.context.scene.objects)
    assert 'FINISHED' in bpy.ops.import_scene.gltf(filepath=str(p/row['model']))
    added=set(bpy.context.scene.objects)-initial
    if (row['tx'],row['tz'])==(27,7):
        water=[o for o in added if o.name.split('.')[0]=='Water']
    data=json.loads((p/row['placements']).read_text())['features']
    for f in data:
        if f.get('kind')=='dressing':
            o=next(o for o in added if o.name==f['id'])
            expected=Vector((f['x'],-f['z'],f['y']))
            assert (expected-o.matrix_world.translation).length<.001,('context transform',f,o.matrix_world.translation)
            assert o.type=='MESH' and len(o.data.polygons)>=36
            placements[f['art']]=(o,f)
assert set(placements)=={'loading-deck','loading-goods','cargo-dingi','weigh-stall','school-perch'}
assert len(water)==1
D,f=placements['loading-deck']
M=f['rotation'];C,S=math.cos(M),math.sin(M)
def point(u,v,y):return Vector((f['x']+u*C+v*S,-f['z']+u*S-v*C,y))
def tree(o):
    V=[o.matrix_world@v.co for v in o.data.vertices]
    return BVHTree.FromPolygons(V,[list(f.vertices) for f in o.data.polygons],all_triangles=True)
floor=tree(D);wet=tree(water[0]);probes=0;max_err=0
levels=[1.95,1.80,1.68,1.56,1.44,1.33,1.22,1.11,1.00,.96]
for i,y in enumerate(levels):
    for v in (-.28,0,.28):
        u=3.425-(i+.5)*.47
        hit,*_=floor.ray_cast(point(u,v,y+.033),Vector((0,0,-1)),.09)
        assert hit is not None and abs(hit.z-y)<.002,('cold tread',i,u,v,y,hit)
        max_err=max(max_err,abs(hit.z-y));probes+=1
    if i<9:
        delta=3.425-(i+1)*.47
        for sign in (-1,1):
            y1=levels[i] if sign==1 else levels[i+1]
            hit,*_=floor.ray_cast(point(delta+sign*.001,0,y1+.038),Vector((0,0,-1)),.09)
            assert hit is not None and abs(hit.z-y1)<.002,('seam',i,sign,y1,hit)
            max_err=max(max_err,abs(hit.z-y1));probes+=1
boat,rec=placements['cargo-dingi']
ma=boat.matrix_world
clear=0
for v in (-1.55,-.85,0,.85,1.55):
    for u in (-.22,.22):
        p0=ma@Vector((u,-v,.18))
        hit,*_=wet.ray_cast(p0,Vector((0,0,-1)),.35)
        assert hit is not None and abs(hit.z-.6)<.00002,('no cold export water under hull',p0,hit)
        clear+=1
print('VIL_CONTEXT_BLENDER',json.dumps({'blender':bpy.app.version_string,'dressingObjects':len(placements),'treadAndSeamProbes':probes,'maxSupportErrorM':max_err,'boatWaterProbes':clear,'objects':{k:len(o.data.polygons) for k,(o,f) in placements.items()}}))
