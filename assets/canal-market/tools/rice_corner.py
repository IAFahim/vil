"""One handbuilt mesh and a packed material. Input coordinates are hall-local glTF metres."""
from math import pi,sin,cos
from pathlib import Path
import bpy, math, random
def add_corner(atlas):
 P=[];faces=[];uvs=[];smooth=[];D=.48;R=random.Random(1981)
 bounds={'floor':(0,0,512,512),'mat':(512,0,1024,512),'sack':(0,512,512,1024),'grain':(512,512,1024,764),'tin':(512,771,1024,1024)}
 def face(points,key,uv=None,s=False):
  if uv is None:uv=[(0,0),(0,1),(1,1),(1,0)] if len(points)==4 else [(0,0),(0,1),(1,.5)]
  # Take face winding in glTF right-handed x,y,z; equivalent Blender x,-z,y rotation.
  i=len(P);P.extend((x,-z,y)for x,y,z in points);faces.append(tuple(range(i,i+len(points))));smooth.append(s)
  a,b,c,d=bounds[key];uvs.extend((((a+2+u*(c-a-4))/1024),1-((b+2+v*(d-b-4))/1024)) for u,v in uv)
 def sheet(xa,za,xb,zb,y,key):
  face([(xa,y,za),(xa,y,zb),(xb,y,zb),(xb,y,za)],key)
 # Worn mortar screened onto existing floor; the patch's saw-tooth/feathered boundary is in its alpha.
 sheet(-9.0,-.64,-2.05,2.37,D+.0027,'floor')
 # Bent, bound reed mat. Longest side follows the bay. Slightly higher curl at far corner, never trips pedestrian.
 def mat(u,v):return (-6.91+3.09*u+.075*v+.022*sin(v*7+u*8),D+.010+.008*sin(u*2*pi+.7)**2+.020*v**5*(1-u)**3,1.02+.88*v+.044*u+.01*cos(u*7))
 for i in range(10):
  for j in range(4):
   a,b=i/10,j/4;c,d=(i+1)/10,(j+1)/4;uv=[(a,b),(a,d),(c,d),(c,b)];face([mat(*q)for q in uv],'mat',uv)
 # Frayed warp tails lying flat beside a few missing bound bands, not a rectangle floating in the aisle.
 for i in range(43):
  v=i/45+.013;X,Y,Z=mat(0,v);length=.018+.068*R.random()
  face([(X,Y+.001,Z-.004),(X-length,Y-.004,Z+R.uniform(-.019,.019)),(X,Y+.001,Z+.004)],'mat',[(.23,.61),(.22,.58),(.23,.60)])
 def lathe(cx,cz,prof,key,n=24,phase=0,wiggle=0):
  rings=[]
  for k,(h,rx,rz) in enumerate(prof):
   ring=[]
   for j in range(n):
    a=2*pi*j/n+phase
    f=1+wiggle*(sin(3*a+.35)+.43*cos(5*a+.12*k)+.33*sin(7*a-k*.19))
    ring.append((cx+rx*cos(a)*f,D+h+wiggle*.047*sin(a*4+k*.25)+(.013*sin(a*4+.36)+.016*cos(a*2-.3) if key=='sack' and h>.50 else 0),cz+rz*sin(a)*f))
   rings.append(ring)
  for k in range(len(rings)-1):
   for j in range(n):
    e=(j+1)%n;u,v=j/n,(j+1)/n;h,hh=k/(len(rings)-1),(k+1)/(len(rings)-1)
    face([rings[k][j],rings[k+1][j],rings[k+1][e],rings[k][e]],key,[(u,1-h),(u,1-hh),(v,1-hh),(v,1-h)],True)
  return rings
 def heap(cx,cz,rx,rz,y,domed,n=24):
  # Apex is above rather than across the open stitched rim. Ordered for upward normals.
  for j in range(n):
   a=-j*2*pi/n;b=-(j+1)*2*pi/n
   face([(cx,y+domed,cz),(cx+rx*cos(a),y,cz+rz*sin(a)),(cx+rx*cos(b),y,cz+rz*sin(b))],'grain',[(.51,.48),(.5+.47*cos(a),.5+.47*sin(a)),(.5+.47*cos(b),.5+.47*sin(b))])
 # The open grain sack: planted flat, belly wider than the mouth, inside hem visibly rolled out.
 cx,cz=-5.70,1.52
 lathe(cx,cz,[(.017,.19,.135),(.055,.28,.20),(.29,.34,.245),(.52,.30,.22),(.59,.257,.188),(.615,.274,.203),(.630,.269,.198),(.625,.251,.181),(.575,.244,.178)],'sack',32,.12,.052)
 heap(cx,cz,.251,.181,D+.575,.037,32)
 # Oval split-cane kula: upward-curved fan-shaped broad back, narrow low pouring lip and double welt.
 cx,cz=-4.67,1.46;rad=24
 def tray(a,s,raiseby=0):
  # The wider high back is toward +z; no flat circular "plate".
  ex=cos(a);ez=sin(a)
  return (cx+s*.49*ex*(.79+.49*ez)+.034*s*ez,D+.022+.009*s+.225*(.5+.5*ez)**1.65*s**2+raiseby,cz+s*.395*ez)
 for i in range(rad):
  a=-i*2*pi/rad;b=-(i+1)*2*pi/rad
  face([tray(0,0),tray(a,1),tray(b,1)],'mat',[(.5,.5),(.5+.46*cos(a),.5+.46*sin(a)),(.5+.46*cos(b),.5+.46*sin(b))])
  if min(sin(a),sin(b))>-.79:face([tray(a,.93,.004),tray(a,1.01,.012),tray(b,1.01,.012),tray(b,.93,.004)],'mat',[(0,.89),(0,.94),(1,.94),(1,.89)])
  face([tray(a,1.01,.012),tray(a,1,-.008),tray(b,1,-.008),tray(b,1.01,.012)],'sack',[(.15,.25),(.17,.25),(.17,.45),(.15,.45)])
 heap(cx+.008,cz-.008,.21,.16,D+.061,.029,16)
 # Dented cylindrical sher's measure, valid open interior, not a capped tube. Rim catches daylight.
 cx,cz=-6.35,1.58
 lathe(cx,cz,[(.018,.121,.115),(.037,.135,.125),(.24,.14,.13),(.252,.146,.136),(.26,.141,.132),(.259,.130,.120),(.076,.126,.117)],'tin',24,0,.014)
 heap(cx,cz,.124,.113,D+.112,.013,24)
 # Scoop cut from a gourd with a straight hardwood handle, nested into the open rice sack.
 # The broad pale blade and inclined grip make the act of measuring legible from the aisle.
 ccx,ccz=-5.67,1.50
 def bowl(a,k):return (ccx+k*.110*cos(a),D+.614+.049*k**2+.032*k*sin(a),ccz+k*.092*sin(a))
 for i in range(16):
  a=-i*2*pi/16;b=-(i+1)*2*pi/16
  face([bowl(0,0),bowl(a,1),bowl(b,1)],'mat',[(.5,.47),(.5+.29*cos(a),.48+.29*sin(a)),(.5+.29*cos(b),.48+.29*sin(b))])
 def handle(t,base):return (ccx+.053+.10*t + base*.017,D+.657+.255*t,ccz+.055+.13*t-base*.014)
 face([handle(0,-1),handle(1,-1),handle(1,1),handle(0,1)],'mat',[(.34,.71),(.38,.72),(.39,.77),(.34,.77)])
 # Fallen husks over mat, not large geometry "rice blobs"; concentrated at the mouth not everywhere.
 for i in range(44):
  x=R.gauss(-5.17,.14);z=R.gauss(1.32,.055)
  if not (-5.48<x<-4.98 and 1.18<z<1.39):continue
  h=mat((x+6.91)/3.09,max(0,(z-1.05)/.88))[1]+.0025
  face([(x-.004,h,z-.0015),(x+.003,h,z+.003),(x+.005,h,z-.001)],'grain')
 mesh=bpy.data.meshes.new('08 | Canal rice bay, open grain measure and winnowing tray');mesh.from_pydata(P,[],faces);mesh.update()
 obj=bpy.data.objects.new(mesh.name,mesh);bpy.context.scene.collection.objects.link(obj)
 matl=bpy.data.materials.new('Canal rice corner | packed hand-painted atlas');matl.use_nodes=True;matl.surface_render_method='DITHERED'
 t=matl.node_tree;tex=t.nodes.new('ShaderNodeTexImage');im=bpy.data.images.load(str(Path(atlas).resolve()));im.name='rice-corner';im.pack();im.filepath='//rice-corner.png'
 for f in im.packed_files:f.filepath=im.filepath
 tex.image=im;bs=t.nodes.get('Principled BSDF');t.links.new(tex.outputs['Color'],bs.inputs['Base Color']);bs.inputs['Roughness'].default_value=.86
 mask=t.nodes.new('ShaderNodeMath');mask.operation='GREATER_THAN';mask.inputs[1].default_value=.42;t.links.new(tex.outputs['Alpha'],mask.inputs[0]);t.links.new(mask.outputs[0],bs.inputs['Alpha'])
 mesh.materials.append(matl);mesh.polygons.foreach_set('use_smooth',smooth);mesh.uv_layers.new(name='Handloom and floor').data.foreach_set('uv',[c for q in uvs for c in q])
 return obj
