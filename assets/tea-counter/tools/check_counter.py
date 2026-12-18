"""Cold-open the source and GLB; verify hidden-LOD compatibility, layered infill and open glass."""
import bpy,sys,json,math,struct,gzip,hashlib,numbers
from pathlib import Path
from mathutils import Vector
A,B=map(lambda p:Path(p).resolve(),sys.argv[sys.argv.index('--')+1:]);S=B/'tea-counter-detail.blend';G=B/'tea-counter-detail.glb'
REPLACED='Tea stall | kettle, stove, tea glasses and tins'
def stats(obs):
 xs=[];tris=0
 for o in obs:
  d=o.data;d.calc_loop_triangles();tris+=len(d.loop_triangles);xs.extend(o.matrix_world@v.co for v in d.vertices)
  assert d.uv_layers.active and len(o.material_slots)==1
  assert all(t.area>1e-11 for t in d.loop_triangles),(o.name,'degenerate')
 made=[(x.x,x.z,-x.y)for x in xs]
 return (tris,[round(min(v[j]for v in made),3)for j in range(3)],[round(max(v[j]for v in made),3)for j in range(3)])
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def glb_meta(p):
 data=p.read_bytes(); assert data[:4]==b'glTF'; n,=struct.unpack_from('<I',data,12);return json.loads(data[20:20+n])
def predictor():
 dg=bpy.context.evaluated_depsgraph_get()
 def ray(o,d,distance):
  ok,co,nm,idx,ob,mat=bpy.context.scene.ray_cast(dg,Vector(o),Vector(d),distance=distance)
  return (tuple(co),ob.name) if ok else None
 return ray
def test_glasses(ray):
 tests=0
 for row,num in [(0,7),(1,5)]:
  for i in range(num):
   x=-2.236+i*.108 if row==0 else -2.178+i*.133
   y=(-1.652 if row==0 else -1.500)+.010*math.sin(i*5.1+row)
   bottom=1.144 if row==0 else 1.181
   h=ray((x,y,bottom+.105),(0,0,-1),.10)
   # A solid-cap fake glass would hit right at its visible lip instead of its interior bottom.
   assert h and (abs(h[0][2]-1.195)<.003 if row==0 and i==6 else abs(h[0][2]-bottom-.0075)<.001),(row,i,h)
   tests+=1
 return tests
def test_weave(ray):
 n=0
 for u in range(1,14):
  for v in range(-5,7):
   x=-2.635+(u-v)*.085/math.sqrt(2);z=.235+(u+v)*.085/math.sqrt(2)
   if not (-2.580<x<-2.0 and .296<z<.885):continue
   k=ray((x,-1.845,z),(0,1,0),.132)
   assert k and -1.744<k[0][1]<-1.726,('no woven surface',u,v,x,z,k)
   a=ray((x,k[0][1]+.0014,z),(0,1,0),.020)
   # The boards cannot be just a texture: expect both actual crossing ribbons with ≥4mm separation.
   assert a and a[0][1]-k[0][1]>.004,('same-plane strands',u,v,x,z,k,a)
   n+=1
 return n
def test_aisle(ray):
 n=0
 for x in (.38,.46,.54,.60):
  for h in (.56,1.01,1.50,1.91):
   assert ray((x,-2.26,h),(0,1,0),2.66) is None,(x,h)
   n+=1
  for j in range(22):
   y=-2.14+j*.12;expected=.105 if y< -1.811 else .17
   a=ray((x,y,.37),(0,0,-1),.45)
   assert a and abs(a[0][2]-expected)<.002,(x,y,a,expected)
   n+=1
 return n
def screens(ray):
 # Registered front, right and top projections. Measure the exterior row extents,
 # not all interior lit gaps; an open shelf has different gaps with/without merch.
 N=144;docs={}
 def lerp(a,b,j):return a+(b-a)*(j+.5)/N
 for name in ('front','right','top'):
  mask=[]
  for j in range(N):
   row=[]
   for i in range(N):
    x=lerp(-3.24,3.24,i); y=lerp(-2.25,2.25,i if name=='right' else j);z=lerp(-.05,3.73,j)
    hit=ray((x,-3,z),(0,1,0),6) if name=='front' else ray((4,y,z),(-1,0,0),8) if name=='right' else ray((x,y,4),(0,0,-1),4.08)
    if hit:row.append(i)
   mask.append((min(row),max(row),set(row)) if row else (-1,-1,set()))
  docs[name]=mask
 return docs
assert all(key not in gzip.decompress(S.read_bytes()) for key in [b'/tmp/',b'/workspace/',b'/home/',b'/root/'])
bpy.ops.wm.open_mainfile(filepath=str(S),load_ui=False);scene=bpy.context.scene
assert len(scene.objects)==7 and not bpy.data.texts and not bpy.data.libraries
assert len(bpy.data.images)==4 and all(i.packed_file and i.filepath.startswith('//') for i in bpy.data.images)
source=stats(list(scene.objects));sray=predictor();ng=test_glasses(sray);nw=test_weave(sray)
g=glb_meta(G);base=glb_meta(A)
assert len(g['nodes'])==len(g['meshes'])==len(g['materials'])==2 and len(g['images'])==4
assert not g.get('extensionsRequired') and not g.get('animations') and not any('uri'in o for o in g['images']+g['buffers'])
assert sorted(m.get('alphaMode','OPAQUE')for m in g['materials'])==['BLEND','OPAQUE']
assert not any(m.get('doubleSided',False)for m in g['materials'])
assert [o['name']for o in g['nodes']]==['Tea counter close detail | opaque','Tea counter close detail | glass']
assert all(len(m['primitives'])==1 for m in g['meshes'])
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(G))
standalone=stats(list(bpy.context.scene.objects));assert source==standalone,(source,standalone)
ray=predictor();assert test_glasses(ray)==ng and test_weave(ray)==nw
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(A))
obs=list(bpy.context.scene.objects);assert len(obs)==8 and REPLACED in bpy.context.scene.objects
base_applied=stats(obs);a=predictor();route=test_aisle(a);a_profiles=screens(a)
bpy.data.objects.remove(bpy.context.scene.objects[REPLACED],do_unlink=True)
bpy.ops.import_scene.gltf(filepath=str(G));base_and_module=stats(list(bpy.context.scene.objects));ray=predictor()
assert test_aisle(ray)==route
# Outline bounds in both formats and in the assembled install are protected.
assert base_and_module[1:]==base_applied[1:],(base_and_module,base_applied)
profiles={}
for name,b_rows in screens(ray).items():
 a_rows=a_profiles[name];gained=sum(len(b[2]-a[2])for a,b in zip(a_rows,b_rows));lost=sum(len(a[2]-b[2])for a,b in zip(a_rows,b_rows))
 changed_extents=sum(a[:2]!=b[:2]for a,b in zip(a_rows,b_rows))
 mask_pixels=sum(len(z[2])for z in a_rows)
 profiles[name]={'unchangedOuterRows':len(a_rows)-changed_extents,'rows':len(a_rows),'baseMaskPixels':mask_pixels,'addedMaskPixels':gained,'removedMaskPixels':lost}
print('ORTHO ROW COMPARISON',profiles)
assert all(r['unchangedOuterRows']==144 and (r['addedMaskPixels']+r['removedMaskPixels'])/r['baseMaskPixels']<.03 for r in profiles.values())
pr=[{'name':g['nodes'][j]['name'],'triangles':sum(g['accessors'][r['indices']]['count']//3 for r in ob['primitives']),'materials':[g['materials'][r['material']].get('alphaMode','OPAQUE')for r in ob['primitives']]}for j,ob in enumerate(g['meshes'])]
doc={'id':'tea-counter-detail','url':'assets/tea-counter/'+G.name,'source':'assets/tea-counter/'+S.name,'meters':True,'up':'+Y','front':'+Z','origin':'identical to tea-stall.glb; use the same parent transform','base':'assets/models/'+A.name,'baseSha256':sha(A),'hideOnlyWhenDetailIsVisible':REPLACED,'disableCastShadowOn':'Tea counter close detail | glass','suggestedEnterDistanceM':10,'suggestedExitDistanceM':14,'instanceCountRecommended':1,'triangles':standalone[0],'sourceAssemblies':7,'glbPrimitives':pr,'boundsMin':standalone[1],'boundsMax':standalone[2],'bytes':G.stat().st_size,'sha256':sha(G),'sourceSha256':sha(S),'combinedTriangles':base_and_module[0],'baselineTriangles':base_applied[0],'combinedAndBaseBounds':[base_applied[1],base_applied[2]],'geometryQA':{'glassInteriorsPerFile':ng,'physicalWeaveCrossingsPerFile':nw,'unobstructedArrivalAndFloorProbesPerAssembly':route,'registeredViews':profiles}}
(B/'manifest.json').write_text(json.dumps(doc,indent=2)+'\n')
print('COUNTER COLD QA PASS',json.dumps(doc))
