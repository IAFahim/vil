import bpy, math, sys
from pathlib import Path
from mathutils import Vector

atlas, out = map(Path, sys.argv[sys.argv.index('--')+1:])
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
material=bpy.data.materials.new('Jute shed | aged delta material atlas')
material.use_nodes=True
nodes=material.node_tree.nodes
links=material.node_tree.links
image=bpy.data.images.load(str(atlas/'color.png'))
image.pack()
image.filepath='//color.png'
for p in image.packed_files: p.filepath=image.filepath
tex=nodes.new('ShaderNodeTexImage')
tex.image=image
links.new(tex.outputs['Color'],nodes['Principled BSDF'].inputs['Base Color'])
nodes['Principled BSDF'].inputs['Roughness'].default_value=.84
maps=dict(tin=0,rust=1,wood=2,paint=3,bamboo=4,weave=5,concrete=6,brick=7,cloth=9,black=10,fiber=13)

class Part:
    def __init__(self,name): self.name=name; self.v=[]; self.f=[]; self.uv=[]; self.s=[]
    def face(self,points,key,coords=None,smooth=False):
        n=len(points); i=len(self.v); self.v.extend(points); self.f.append(tuple(range(i,i+n))); self.s.append(smooth)
        if coords is None:
            coords=[(0,0),(1,0),(1,1),(0,1)] if n==4 else [(0,0),(1,0),(.5,1)]
        k=maps[key]; x,y=k%4*136+4.5,k//4*136+4.5
        self.uv.extend(((x+s*127)/544,1-(y+(1-t)*127)/544) for s,t in coords)
    def finish(self):
        mesh=bpy.data.meshes.new(self.name); mesh.from_pydata(self.v,[],self.f); mesh.update()
        mesh.materials.append(material)
        uv=mesh.uv_layers.new()
        uv.data.foreach_set('uv',[x for st in self.uv for x in st])
        mesh.polygons.foreach_set('use_smooth',self.s)
        ob=bpy.data.objects.new(self.name,mesh)
        scene.collection.objects.link(ob)
        return ob

def beam(part,a,b,width,depth,key='wood'):
    a,b=Vector(a),Vector(b); axis=(b-a).normalized()
    u=axis.cross(Vector((0,0,1) if abs(axis.z)<.98 else (0,1,0))).normalized()*width*.5
    v=axis.cross(u).normalized()*depth*.5
    offsets=[u+v,-u+v,-u-v,u-v]; ring=[tuple(a+r) for r in offsets]; cap=[tuple(b+r) for r in offsets]
    part.face(ring[::-1],key); part.face(cap,key)
    for i in range(4):
        j=(i+1)%4; part.face([ring[i],ring[j],cap[j],cap[i]],key)

def box(part,x,y,b,w,d,h,key):
    x0,x1=x-w/2,x+w/2; y0,y1=y-d/2,y+d/2; t=b+h
    v=((x0,y0,b),(x1,y0,b),(x1,y1,b),(x0,y1,b),(x0,y0,t),(x1,y0,t),(x1,y1,t),(x0,y1,t))
    for ix in ((0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)):
        part.face([v[i] for i in ix],key)

def sidewall(part,x,y0,y1,top0,top1):
    x0,x1=x-.06,x+.06
    v=((x0,y0,.283),(x1,y0,.283),(x1,y1,.283),(x0,y1,.283),(x0,y0,top0),(x1,y0,top0),(x1,y1,top1),(x0,y1,top1))
    for ix in ((0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)):
        part.face([v[i] for i in ix],'weave')

def corrugation(part,x0,x1,y0,y1,h0,h1,n,phase):
    for i in range(4*n):
        a,b=i/(4*n),(i+1)/(4*n)
        x,x2=x0+(x1-x0)*a,x0+(x1-x0)*b
        p=.018*(1-math.cos(math.pi*i/2)); q=.018*(1-math.cos(math.pi*(i+1)/2))
        key='rust' if ((i//4+phase)//5)%11 in (0,6) else 'tin'
        front=[(x,y0,h0+p),(x2,y0,h0+q),(x2,y1,h1+q),(x,y1,h1+p)]
        u0,u1=(i%16)/16,((i%16)+1)/16
        uv=[(u0,0),(u1,0),(u1,1),(u0,1)]
        part.face(front,key,uv)
        part.face([(xx,yy,zz-.014) for xx,yy,zz in reversed(front)],key,uv[::-1])

def patch(part,x0,x1,y,h0,h1):
    for i in range(32):
        a,b=i/32,(i+1)/32
        xp,xq=x0+(x1-x0)*a,x0+(x1-x0)*b
        p=.013*(1-math.cos(math.pi*i/2)); q=.013*(1-math.cos(math.pi*(i+1)/2))
        part.face([(xp,y-p,h0),(xq,y-q,h0),(xq,y-q,h1),(xp,y-p,h1)],'tin',[(a,0),(b,0),(b,1),(a,1)])

def rope(part,x,y,z,R,r,n=34,draw=5,roll=False,stretch=1):
    base=len(part.v)
    for i in range(n):
        a=math.tau*i/n; X,Z=math.cos(a),math.sin(a)
        for j in range(draw):
            b=math.tau*j/draw; rad=R+r*math.cos(b); depth=r*math.sin(b)
            part.v.append((x+rad*X,y+depth,z+rad*Z*stretch) if not roll else (x+depth,y+rad*X,z+rad*Z*stretch))
    for i in range(n):
        for j in range(draw):
            k=(j+1)%draw; v=(i+1)%n
            q=(i*draw+j,v*draw+j,v*draw+k,i*draw+k)
            u=i/n; u2=(i+1)/n; t=j/draw; t2=(j+1)/draw
            uv=((u,t),(u2,t),(u2,t2),(u,t2))
            part.f.append(tuple(base+i for i in (q if roll else q[::-1])))
            part.uv.extend(((136+4.5+a*127)/544,1-(3*136+4.5+(1-b)*127)/544) for a,b in (uv if roll else uv[::-1]))
            part.s.append(True)

p=Part('Jute workshop | brick plinth and concrete slab')
box(p,0,.05,-.24,13.5,9.37,.48,'brick')
box(p,0,.05,.24,13.48,9.35,.043,'concrete')
p.finish()
p=Part('Jute workshop | split-bamboo and repaired screen')
for a,b in [(-6.58,-4),(-4,-1.33),(-1.33,1.33),(1.33,4),(4,6.58)]: box(p,(a+b)/2,4.47,.283,b-a,.11,3.04,'weave')
for x in (-6.52,6.52):
    top=lambda y:2.54+.93*(y+4.94)/2.88-.10
    for a,b in [(-4.58,-3.4),(-3.4,-2.27)]:
        sidewall(p,x,a,b,top(a),top(b))
    sidewall(p,x,-2.27,-1.60,top(-2.27),3.323)
    for a,b in [(-1.60,-.1),(-.1,1.4),(1.4,2.9),(2.9,4.5)]:
        box(p,x,(a+b)/2,.283,.12,b-a,3.04,'weave')
for a,b in [(-6.6,-5.25),(-5.25,-3.9),(-3.9,-2.48),(4.44,5.51),(5.51,6.6)]:
    box(p,(a+b)/2,-2.08,.283,b-a,.105,3.05,'weave')
patch(p,-4.47,-3.17,-2.145,1.08,2.42)
p.finish()
p=Part('Jute workshop | timber framing and braces')
for x in (-6.51,-2.50,4.45,6.51):
    for y in (-2.14,4.42):
        box(p,x,y,.283,.18,.20,3.09,'wood')
        if y<0: beam(p,(x,y,2.77),(x+(.40 if x<0 else -.40),y,3.30),.105,.105)
for x in (-6.51,-2.50,4.45,6.51):
    box(p,x,-4.44,.283,.16,.18,2.20,'wood')
    beam(p,(x,-4.44,1.99),(x+(.40 if x<0 else -.40),-4.44,2.48),.115,.105)
for y,h in [(-4.44,2.49),(-2.13,3.33),(4.42,3.33)]:
    beam(p,(-6.70,y,h),(6.70,y,h),.16,.19)
for x in (-6.53,-4.0,-1.5,1.5,4.0,6.53):
    beam(p,(x,-4.63,2.52),(x,-2.11,3.35),.09,.11)
    beam(p,(x,-2.25,3.35),(x,1.16,4.83),.10,.10)
    beam(p,(x,1.16,4.83),(x,4.55,3.35),.10,.10)
for x in (-6.58,6.58):
    for h in (.50,1.45,2.65): beam(p,(x,-3.6,h),(x,4.49,h),.10,.095)
for x0,x1 in [(-6.60,-2.45),(4.43,6.60)]:
    for h in (.50,1.46,2.65): beam(p,(x0,-2.153,h),(x1,-2.153,h),.09,.09)
for x in (-6.59,6.60):
    q=[(x,-2.26,3.36),(x,4.62,3.36),(x,1.16,4.87)]
    p.face(q if x>0 else q[::-1],'rust')
p.finish()
p=Part('Jute workshop | corrugated roofs and ridge')
w=6.98
corrugation(p,-w,w,-2.36,1.16,3.43,4.95,54,2)
corrugation(p,-w,w,1.16,4.81,4.95,3.40,54,13)
corrugation(p,-w,w,-4.94,-2.06,2.54,3.47,60,16)
beam(p,(-w,1.16,4.971),(w,1.16,4.971),.112,.106,'rust')
beam(p,(-w,-4.79,2.53),(w,-4.79,2.53),.10,.10,'wood')
p.finish()
p=Part('Jute workshop | repair benches and timber pegs')
for x,y,width in [(.88,-2.22,3.36),(3.29,.91,2.61)]:
    for j in range(3): box(p,x,y+(.255*(j-1)),1.05,width,.249,.082,'wood')
    for s in (-1,1):
        for t in (-1,1):
            beam(p,(x+s*width*.39,y+t*.40,.283),(x+s*width*.34,y+t*.269,1.08),.105,.11)
        beam(p,(x+s*width*.39,y-.395,.53),(x+s*width*.39,y+.395,.53),.075,.077)
    beam(p,(x-width*.34,y,.75),(x+width*.34,y,.75),.07,.085)
for x in (-1.85,.0,2.15):
    box(p,x,.98,2.31,.21,.57,.15,'wood')
    box(p,x,1.29,1.24,.26,.12,1.65,'wood')
p.finish()
p=Part('Jute workshop | hung coils, wrapped fiber and work')
for i,(x,y,z,r) in enumerate([(-1.85,.69,2.00,.49),(0,.68,1.94,.54),(2.15,.66,1.93,.37)]):
    for j in range(4):
        rope(p,x+.024*j,y-.061*j,z-.021*j,r-.032*(j%3),.034,stretch=1.1)
for x,y,z,r in [(-1.35,-1.87,.60,.29),(-.66,-1.64,.66,.35),(-1.03,-1.69,1.09,.25)]:
    for j in range(7):
        rope(p,x+.069*(j-3),y,z,r*(1-.048*abs(j-3)),.049,20,5,True)
for j in range(5):
    x=.40+j*.105; pts=[(x,-2.12,1.151),(x+.055,-2.34,1.155),(x+.095,-2.595,1.119),(x+.035,-2.67,.932)]
    for a,b in zip(pts,pts[1:]): beam(p,a,b,.021,.024,'fiber')
p.finish()
out.mkdir(parents=True,exist_ok=True)
bpy.ops.export_scene.gltf(filepath=str(out/'jute-workshop.glb'),export_format='GLB',export_yup=True,export_animations=False,export_cameras=False,export_lights=False,export_extras=False)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(out/'jute-workshop.blend'),compress=True)
