"""Actual geometry renders with pinned procedural bank terrain, not a substituted terrain plane."""
import bpy,sys,math,json
from pathlib import Path
from mathutils import Vector
args=sys.argv[sys.argv.index('--')+1:];A,O=map(Path,args[:2]);selected=set(args[2:]);O.mkdir(exist_ok=True,parents=True)
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str((A/'kashbank-river-court.glb').resolve()))
S=bpy.context.scene;D=json.loads((A/'design/render-context.json').read_text());L=json.loads((A/'design/layout-site.json').read_text())
def pos(x,y,z):return(x,-z,y)
def mat(n,rgb,rough=.91,metal=0):
 a=bpy.data.materials.new(n);a.use_nodes=True;b=a.node_tree.nodes.get('Principled BSDF');b.inputs['Base Color'].default_value=(*rgb,1);b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal;return a
def mesh(n,p,f):
 m=bpy.data.meshes.new(n);m.from_pydata(p,[],f);m.update();o=bpy.data.objects.new(n,m);S.collection.objects.link(o);return o
terrain=mesh('Preview: actual pinned VIL substrate', [pos(x,h,z)for x,z,h,*_ in D['verts']],D['triangles'])
m=mat('Pinned bank base',(.23,.26,.116));t=m.node_tree.nodes;t0=t.new('ShaderNodeVertexColor');t0.layer_name='Ground'
m.node_tree.links.new(t0.outputs['Color'],t.get('Principled BSDF').inputs['Base Color'])
c=terrain.data.color_attributes.new(name='Ground',type='FLOAT_COLOR',domain='POINT')
for i,(x,z,h,kind,wet)in enumerate(D['verts']):
 seed=.94+.10*math.sin(x*.36+z*.52)
 green=.248 if kind=='field' else .205
 row=(.204*seed,green*seed,.090*seed,1)if kind!='road' else (.28,.243,.146,1)
 if kind=='water' or wet<3.5:row=(.217,.194,.130,1)
 c.data[i].color=row
terrain.data.materials.append(m)
if 'roadPreview' in D:
 rows=D['roadPreview'];q=len(rows[0]);road=mesh('Preview: pinned west-levy centerline and procedural width', [pos(x,h,z)for row in rows for x,z,h in row],[(j*q+i,j*q+i+1,(j+1)*q+i+1,(j+1)*q+i)for i in range(q-1)for j in range(len(rows)-1)])
 road.data.materials.append(mat('Dry levee road',(.210,.180,.137)))
low=D['waterLevel'];water=mesh('Preview: water at pinned +0.60 m',list(map(lambda q:pos(q[0],low,q[1]),[(-112,-112),(-112,112),(112,112),(112,-112)])),[(0,1,2,3)])
water.data.materials.append(mat('Muted tidal water',(.059,.177,.164),.32,.12))
W=bpy.data.worlds.new('River country ambient');W.use_nodes=True;W.node_tree.nodes.get('Background').inputs[0].default_value=(.71,.81,.87,1);W.node_tree.nodes.get('Background').inputs[1].default_value=.62;S.world=W
def aim(o,t):o.rotation_euler=(Vector(t)-o.location).to_track_quat('-Z','Y').to_euler()
ld=bpy.data.lights.new('Warm river sun','SUN');ld.energy=3.10;ld.color=(1,.86,.66);ld.angle=.18;o=bpy.data.objects.new('Sun',ld);S.collection.objects.link(o);o.location=pos(-30,29,45);aim(o,(0,0,0))
fill=bpy.data.lights.new('Soft sky facing canal','AREA');fill.energy=470;fill.shape='DISK';fill.size=15;fill.color=(.91,.95,1);o=bpy.data.objects.new('Sky fill',fill);S.collection.objects.link(o);o.location=pos(6,12,-28);aim(o,(0,0,0))
cd=bpy.data.cameras.new('View');cam=bpy.data.objects.new('View',cd);S.collection.objects.link(cam);S.camera=cam
S.render.engine='CYCLES';S.cycles.samples=56;S.cycles.use_denoising=False;S.cycles.max_bounces=6
S.render.resolution_x=740;S.render.resolution_y=490;S.render.resolution_percentage=100
H=L['houses'][2]
def at_home(x,y,z):
 c,s=math.cos(H['yaw']),math.sin(H['yaw']);return (H['x']+x*c+z*s,y,H['z']-x*s+z*c)
indoor=at_home(.22,2.20,H['d']/2-.50);interior_focus=at_home(-.55,1.51,-.93)
bounce=bpy.data.lights.new('Preview only: reflected doorway daylight','AREA');bounce.energy=99;bounce.shape='DISK';bounce.size=1.60;bounce.color=(1,.92,.78)
bouncer=bpy.data.objects.new('Interior preview bounce',bounce);S.collection.objects.link(bouncer);bouncer.location=pos(*at_home(.29,2.38,H['d']/2+.03));aim(bouncer,pos(*interior_focus))
for key,eye,tgt,focus in [
 ('levee',(2.64,2.07,30.2),(0,2.04,-2.9),35),
 ('work-shelter',(-5.2,2.28,2.66),(-11.38,1.88,5.40),33),
 ('interior',indoor,interior_focus,23),
 ('siting',(-36,29,34),(-1,0,3.8),55)]:
 if selected and key not in selected:continue
 bouncer.hide_render=key!='interior'
 cam.location=pos(*eye);aim(cam,pos(*tgt));cd.type='ORTHO' if key=='siting' else 'PERSP'
 if key=='siting':cd.ortho_scale=focus
 else:cd.lens=focus;cd.sensor_width=36
 S.render.filepath=str((O/(key+'.png')).resolve())
 bpy.ops.render.render(write_still=True)
