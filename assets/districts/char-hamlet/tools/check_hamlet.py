"""Geometric floor/headroom checks of both cold Blender and glTF files."""
import sys,math,hashlib,json,gzip,struct
from pathlib import Path
import bpy
from mathutils import Vector
P=Path(sys.argv[sys.argv.index('--')+1]).resolve();M=json.loads((P/'design/layout-site.json').read_text());D=M['model'];d=D['deck']
src=P/'kashbank-river-court.blend';glb=P/'kashbank-river-court.glb'
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
def local(H,x,z):
 c,s=math.cos(H['yaw']),math.sin(H['yaw'])
 return (H['x']+x*c+z*s,H['z']-x*s+z*c)
def check():
 deps=bpy.context.evaluated_depsgraph_get();S=bpy.context.scene;meshes=[o for o in S.objects if o.type=='MESH'];assert 23<=len(meshes)<=26
 count=0;verts=[]
 for o in meshes:
  m=o.data;m.calc_loop_triangles();count+=len(m.loop_triangles);verts.extend(o.matrix_world@v.co for v in m.vertices)
  assert m.uv_layers.active and len(o.material_slots)==1
  assert all(t.area>1e-10 for t in m.loop_triangles),(o.name,'degenerate tris',min(t.area for t in m.loop_triangles))
 bound=[[round(f(v.x for v in verts),3),round(f(v.z for v in verts),3),round(f(-v.y for v in verts),3)]for f in (min,max)]
 counts={}
 def ray(p,u,distance):
  ok,at,nm,i,o,t=S.ray_cast(deps,Vector((p[0],-p[2],p[1])),Vector((u[0],-u[2],u[1])),distance=distance)
  return (at.z,o.name,(at.x,at.z,-at.y))if ok else None
 def probe(x,z,y,k,tol=.010,headroom=2.04):
  s=ray((x,y+.062,z),(0,-1,0),.101)
  assert s and abs(s[0]-y)<tol,(k,'support',x,z,y,s)
  up=ray((x,y+.072,z),(0,1,0),headroom-.072)
  assert up is None,(k,'headroom',x,z,y,up)
  for dx,dz in [(0,.233),(.233,0),(-.233,0),(0,-.233)]:
   h=ray((x+dx,y+.31,z+dz),(0,1,0),1.31)
   assert h is None,(k,'capsule edge',x,z,dx,dz,h)
  counts[k]=counts.get(k,0)+1
 for key,rows in [('leveeRamp',D['main']),('dryBankTrack',D['rear'])]:
  for a,b in zip(rows,rows[1:]):
   for i in (1,2,3):
    x=a[i]['x']+.002;z=(a[i]['z']+b[i]['z'])/2;y=(a[i]['y']+b[i]['y'])/2
    probe(x,z,y,key)
 # Real risers, not merely indexed navigation planes.
 for j,s in enumerate(D['steps']):
  for x in (-.74,-.37,0,.37,.74):
   for z in (s['far']+.105,(s['near']+s['far'])/2,s['near']-.095):
    probe(x,z,s['height'],'riverStairs',headroom=2.07)
 for z in (-12.64,-12.1,-11.5,-10.1,-7.5,-5.,-2.2,0,2.4,5.0,7.75,9.93,11.9,12.84):
  for x in (-.60,0,.60):probe(x,z,d,'courtSpine')
 # One positive control independent of metadata says all three roofs really cover their dwelling.
 for H in M['houses']:
  b=H['d']/2;v=b+H['porch'];f=H['floor'];label=H['id']
  for t in (-.07,.20,.47):
   for z,y in [(v+.57,d),(v+.356,d+f*.48),(v+.180,d+f),(v-.22,d+f),(b+.09,d+f),(b-.07,d+f),(b-.31,d+f),(.41,d+f),(-.53,d+f),(-b+.39,d+f)]:
    x,z=local(H,t,z);probe(x,z,y,label)
  x,z=local(H,0,-.81)
  above=ray((x,d+5,z),(0,-1,0),3.5)
  assert above and above[0]>d+2.8 and 'zinc' in above[1],(label,'roof',above)
  # From porch into the facade at 1.07 m, a real solid panel exists left of the open doorway.
  a=local(H,-.998,b+.88);end=local(H,-.998,b-.17)
  h=ray((a[0],d+1.08,a[1]),((end[0]-a[0])/1.05,0,(end[1]-a[1])/1.05),1.02)
  assert h and 'walls' in h[1],(label,'missing control wall',h)
  porch=local(H,.20,v+.64)
  # Open commons: test the walking route from the transverse plaza to each porch, not just a teleport.
  path=[(0,0)]
  if label=='h3-net-family':path.append((4.1,5.72))
  path.append(porch)
  for p0,p1 in zip(path,path[1:]):
   for j in range(21):
    f=j/20;x=p0[0]*(1-f)+p1[0]*f;z=p0[1]*(1-f)+p1[1]*f
    probe(x,z,d,label+'-cross-court')
 W=M['work']
 for z in (1.70,1.05,.62,.24):
  for x in (-.56,0,.56):
   xx,zz=local(W,x,z);probe(xx,zz,d,'workVeranda')
 return {'bounds':bound,'meshNodes':len(meshes),'triangles':count,'walkProbes':counts,'wallAndRoofControls':6}
raw=gzip.decompress(src.read_bytes());assert raw.startswith(b'BLENDER') and all(x not in raw for x in (b'/workspace/',b'/home/',b'/tmp/'))
bpy.ops.wm.open_mainfile(filepath=str(src),load_ui=False)
assert not bpy.data.texts and not bpy.data.libraries
assert len(bpy.data.images)==3 and all(t.packed_file for t in bpy.data.images)
native=check()
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(glb))
loaded=check();assert native==loaded,(native,loaded)
data=glb.read_bytes();n,=struct.unpack_from('<I',data,12);g=json.loads(data[20:20+n])
assert len(g['images'])==3 and len(g['materials'])==1 and not any('uri'in a for a in g['images']+g['buffers'])
assert len(g['nodes'])==native['meshNodes'] and len(g['meshes'])==native['meshNodes']
doc={'id':M['id'],'name':M['name'],'url':'assets/districts/char-hamlet/'+glb.name,'source':'assets/districts/char-hamlet/'+src.name,'sha256':sha(glb),'sourceSha256':sha(src),'bytes':len(data),'units':M['units'],'forward':M['forward'],'origin':M['origin'],'terrainPins':M['terrainPins'],'referenceHeights':M['referenceHeights'],'jurisdiction':M['jurisdiction'],'QA':native,'styleSources':'See README. No copied pixels or meshes.'}
(P/'manifest.json').write_text(json.dumps(doc,indent=2)+'\n')
print('HAMLET COLD-OPEN QA PASS',json.dumps(doc))
