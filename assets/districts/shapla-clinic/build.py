import bpy, math, struct, sys, zlib
import numpy as np
from pathlib import Path
from mathutils import Vector

atlas,out=map(Path,sys.argv[sys.argv.index('--')+1:])
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
sc.unit_settings.system='METRIC'
m=bpy.data.materials.new('Shapla clinic | original delta atlas')
m.use_nodes=True
n=m.node_tree.nodes
im=bpy.data.images.load(str(atlas/'color.png'))
im.pack()
im.filepath='//color.png'
for f in im.packed_files:f.filepath=im.filepath
tex=n.new('ShaderNodeTexImage')
tex.image=im
m.node_tree.links.new(tex.outputs['Color'],n['Principled BSDF'].inputs['Base Color'])
n['Principled BSDF'].inputs['Roughness'].default_value=.81
keys=dict(tin=0,rust=1,wood=2,teal=3,bamboo=4,weave=5,concrete=6,brick=7,lime=8,cloth=9,shade=10,zinc=11,enamel=12,fiber=13,clay=14,stone=15)

def fired_clay(path):
    n,m=896,448
    u=(np.arange(n,dtype=np.float64)[None,:]+.5)*12/n
    v=(1-(np.arange(m,dtype=np.float64)[:,None]+.5)/m)*16
    course=np.floor(v); h=(v%1); shifted=u+.5*(course%2)
    brick=np.floor(shifted); w=shifted%1
    phase=2*math.pi*(brick%12+course*13)/12
    cell=np.sin(phase*5+.31*np.cos(course*math.pi*.625))
    low=np.sin(2*math.pi*(u*3/12-v*4/16))*.39+np.cos(2*math.pi*(u*7/12+v*5/16))*.26
    burn=np.cos(2*math.pi*(u*16/12-v*11/16))*.34+np.sin(2*math.pi*(u*19/12+v*23/16))*.24
    chips=.004*np.sin(2*math.pi*(u*39/12-v*45/16))+.004*np.cos(2*math.pi*(u*47/12+v*23/16))
    edges=np.minimum(h,1-h)+chips
    crosses=np.minimum(w,1-w)-.004*np.cos(2*math.pi*(u*35/12+v*13/16))
    bed=np.clip((edges-.041)/.022,0,1)
    perpend=np.clip((crosses-.016)/.012,0,1)
    face=np.minimum(bed,perpend)
    shoulder=np.clip((edges-.052)/.047,0,1)
    shade=(.48-h)*6+(1-shoulder)*(-6.5)
    tone=9*cell+9*low+6*burn+shade
    sand=3*low+3*burn
    clay=np.stack((166+tone,88+.72*tone+4*cell,59+.63*tone+2*cell),axis=-1)
    join=np.stack((154+sand,135+sand,111+sand),axis=-1)
    pix=np.uint8(np.clip(np.rint((face[...,None]*clay+(1-face[...,None])*join)/2)*2,0,255))
    def chunk(kind,body):
        return struct.pack('>I',len(body))+kind+body+struct.pack('>I',zlib.crc32(kind+body))
    rows=[]
    for row in pix:
        b=row.ravel(); delta=b.copy();delta[3:]=b[3:]-b[:-3];rows.append(b'\x01'+delta.tobytes())
    png=b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>2I5B',n,m,8,2,0,0,0))+chunk(b'IDAT',zlib.compress(b''.join(rows),9))+chunk(b'IEND',b'')
    path.write_bytes(png)

out.mkdir(parents=True,exist_ok=True)
clay_file=out/'shapla-running-bond.png'
fired_clay(clay_file)
brick_im=bpy.data.images.load(str(clay_file))
brick_im.pack()
brick_im.filepath='//shapla-running-bond.png'
for f in brick_im.packed_files:f.filepath=brick_im.filepath
brick_mat=bpy.data.materials.new('Shapla | fired-clay running bond')
brick_mat.use_nodes=True
bn=brick_mat.node_tree.nodes
brick_tex=bn.new('ShaderNodeTexImage')
brick_tex.image=brick_im
brick_mat.node_tree.links.new(brick_tex.outputs['Color'],bn['Principled BSDF'].inputs['Base Color'])
bn['Principled BSDF'].inputs['Roughness'].default_value=.89

def brick_uv(pts):
    (a,b,c)=map(Vector,pts[:3]);x,y,z=map(abs,(b-a).cross(c-a))
    if y>=max(x,z):
        return [(U/2.88,Z/1.248) for U,_,Z in pts]
    return [((Z if x>z else U)/2.88,Y/1.248) for U,Y,Z in pts]


def bw(x,y,z):return (x,-z,y)

class Part:
    def __init__(self,name):self.name=name;self.v=[];self.f=[];self.u=[];self.brick=[]
    def face(self,pts,k,uv=None,back=False):
        if back:pts=pts[::-1]
        n=len(pts);i=len(self.v);self.v.extend(bw(*p) for p in pts);self.f.append(tuple(range(i,i+n)))
        self.brick.append(int(k=='brick'))
        if k=='brick':
            self.u.extend(brick_uv(pts));return
        if uv is None:uv=[(0,0),(1,0),(1,1),(0,1)] if n==4 else [(0,0),(1,0),(.5,1)]
        elif back:uv=uv[::-1]
        a,b=keys[k]%4*136+4.5,keys[k]//4*136+4.5
        self.u.extend(((a+s*127)/544,1-(b+(1-t)*127)/544) for s,t in uv)
    def finish(self):
        me=bpy.data.meshes.new(self.name);me.from_pydata(self.v,[],self.f);me.update();me.materials.append(m);me.materials.append(brick_mat)
        me.polygons.foreach_set('material_index',self.brick)
        u=me.uv_layers.new();u.data.foreach_set('uv',[v for p in self.u for v in p]);sc.collection.objects.link(bpy.data.objects.new(self.name,me))

def quad_grid(p,a,b,c,d,k,nx,nz):
    # Retain the material's intended masonry scale without making each brick an object.
    def q(s,t):return tuple(x*(1-s)*(1-t)+y*s*(1-t)+z*s*t+w*(1-s)*t for x,y,z,w in zip(a,b,c,d))
    for i in range(nx):
        for j in range(nz):
            u,v=i/nx,j/nz;U,V=(i+1)/nx,(j+1)/nz
            p.face([q(u,v),q(U,v),q(U,V),q(u,V)],k)

def block(p,x0,z0,x1,z1,y0,y1,k,s=.0):
    v=[(x0,y0,z0),(x1,y0,z0),(x1,y0,z1),(x0,y0,z1),(x0,y1,z0),(x1,y1,z0),(x1,y1,z1),(x0,y1,z1)]
    for aa,bb,cc,dd in [(0,1,2,3),(4,7,6,5),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)]:
        a,b,c,d=[v[i] for i in (aa,bb,cc,dd)]
        if s:quad_grid(p,a,b,c,d,k,max(1,round(math.dist(a,b)/s)),max(1,round(math.dist(a,d)/s)))
        else:p.face([a,b,c,d],k)

def box(p,x,y,z,w,h,d,k,s=.0):block(p,x-w/2,z-d/2,x+w/2,z+d/2,y-h/2,y+h/2,k,s)
def wall_x(p,a,b,z,d,lo=.48,hi=3.33,k='brick'):block(p,a,z-d/2,b,z+d/2,lo,hi,k,.67)
def wall_z(p,a,b,x,d,lo=.48,hi=3.33,k='brick'):block(p,x-d/2,a,x+d/2,b,lo,hi,k,.67)
def tube(p,a,b,r,k,n=9):
    A,B=Vector(a),Vector(b);D=(B-A).normalized()
    u=D.cross(Vector((0,1,0) if abs(D.y)<.98 else (1,0,0))).normalized();v=D.cross(u).normalized()
    P=[(u*math.cos(i*math.tau/n)+v*math.sin(i*math.tau/n))*r for i in range(n)]
    for i in range(n):
        j=(i+1)%n;p.face([tuple(A+P[i]),tuple(A+P[j]),tuple(B+P[j]),tuple(B+P[i])],k)
    for V,rev in [(A,True),(B,False)]:
        R=[tuple(V+x) for x in (P[::-1] if rev else P)]
        for i in range(1,n-1):p.face([R[0],R[i],R[i+1]],k)
def rafter(p,a,b,w,d,k='wood'):
    A,B=Vector(a),Vector(b);N=(B-A).normalized()
    u=N.cross(Vector((0,1,0) if abs(N.y)<.98 else (1,0,0))).normalized()*w/2
    v=N.cross(u).normalized()*d/2; O=[u+v,-u+v,-u-v,u-v]
    R=[tuple(A+x) for x in O]; S=[tuple(B+x) for x in O]
    p.face(R[::-1],k);p.face(S,k)
    for i in range(4):j=(i+1)%4;p.face([R[i],R[j],S[j],S[i]],k)

p=Part('Shapla | brick plinth')
block(p,-13.4,-11.8,13.4,2.5,-.15,.43,'brick',1.2)
block(p,-13.4,2.50,9.8,9.2,-.15,.43,'brick',1.2)
p.finish()
p=Part('Shapla | courtyard paving and approach steps')
block(p,-13.4,-11.8,13.4,2.5,.43,.48,'stone',.85)
block(p,-13.4,2.5,9.8,9.2,.43,.48,'brick',1.4)
for za,zb,y in [(9.2,9.65,.32),(9.65,10.1,.16),(10.1,10.55,.014)]:
    block(p,-5.5,za,4.65,zb,-.09,y,'brick',.55)
a,b=-11.50,-8.85
z0,z1=9.2,19.45;y0,y1=.48,.014
q=[(a,y0,z0),(a,y1,z1),(b,y1,z1),(b,y0,z0)]
quad_grid(p,*q,'concrete',14,4)
for x in (a,b):
    p.face([(x,-.09,z0),(x,y0,z0),(x,y1,z1),(x,-.09,z1)],'brick',back=(x==a))
jumps=[(-13.45,-11.62),(-8.73,-5.63),(4.78,9.76)]
for a,b in jumps:
    wall_x(p,a,b,9.10,.27,.46,1.11)
    wall_x(p,a,b,9.10,.36,1.11,1.19,k='concrete')
for x in (-11.60,-8.75):
    p.face([(x-.095,.48,9.28),(x-.095,1.23,9.28),(x-.095,.86,19.34),(x-.095,-.07,19.34)],'brick')
    p.face([(x+.095,.48,9.28),(x+.095,1.23,9.28),(x+.095,.86,19.34),(x+.095,-.07,19.34)],'brick',back=True)
    rafter(p,(x,1.23,9.28),(x,.86,19.34),.24,.088,'concrete')
for x in (-13.28,9.73):wall_z(p,2.56,9.1,x,.26,.46,1.04)
p.finish()

p=Part('Shapla | vented fired-brick walls and door arches')
wall_x(p,-12.92,12.92,-10.82,.31)
wall_z(p,-10.82,6.78,-12.78,.30)
wall_z(p,-10.92,-3.54,12.78,.31)
wall_z(p,-3.54,.90,12.78,.31,.48,2.98)
for x in (-4.35,4.15):wall_z(p,-10.82,-3.89,x,.19,.48,3.12,k='lime')
def framed_wall(p,axis,fixed,spans,doors):
    wall=wall_x if axis=='x' else wall_z
    for a,b in spans:wall(p,a,b,fixed,.30)
    for a,b in doors:wall(p,a,b,fixed,.30,2.84,3.33)
framed_wall(p,'x',-3.78,[(-12.88,-9.63),(-7.37,-1.16),(1.16,7.07),(9.53,12.88)],[(-9.63,-7.37),(-1.16,1.16),(7.07,9.53)])
framed_wall(p,'z',-7.2,[(-1.99,3.65),(5.30,6.46)],[(3.65,5.30)])
wall_x(p,-12.78,-7.24,6.45,.29)
wall_x(p,-12.78,-7.24,-1.88,.21,.48,3.12,k='lime')
for x in (-12.55,-7.03,-2.23,2.27,6.8,12.48):
    box(p,x,1.935,-1.14,.39,2.91,.44,'brick',.46)
    box(p,x,.60,-1.14,.49,.24,.52,'concrete')
for z in (.10,3.55,6.65):
    box(p,-4.58,1.935,z,.39,2.91,.43,'brick',.46)
    box(p,-4.58,.60,z,.49,.24,.52,'concrete')
def gable(p,axis,c,u,z,base,peak,span):
    W=span/2
    for j in range(13):
        b=base+.159*j; top=b+.115; lim=W*(1-(top-base)/(peak-base))
        for k in range(-math.floor(lim/.33),math.floor(lim/.33)+1):
            u0=u+.33*(k+.5*(j%2))
            if abs(u0-u)+.14>lim or ((k+2*j)%5==0 and j<9 and abs(k)<W/.4):continue
            if axis=='x':box(p,u0,b+.0575,z,.275,.115,.23,'brick')
            else:box(p,c,b+.0575,u0,.23,.115,.275,'brick')
    if axis=='x':
        rafter(p,(u-W,base,z),(u,peak,z),.115,.15);rafter(p,(u,peak,z),(u+W,base,z),.115,.15)
    else:
        rafter(p,(c,base,u-W),(c,peak,u),.115,.15);rafter(p,(c,peak,u),(c,base,u+W),.115,.15)
gable(p,'x',0,-9.04,6.47,3.26,5.65,7.65)
gable(p,'z',-13.10,-6.63,0,3.26,5.28,11.4)
gable(p,'z',13.07,-6.63,0,3.26,5.28,11.4)
p.finish()

p=Part('Shapla | rafters, ceiling shade and standing-seam metal')
def roof_x(p,a,b,z0,z1,y0,y1,k0='tin'):
    top=[(a,y0,z0),(a,y1,z1),(b,y1,z1),(b,y0,z0)]
    quad_grid(p,*top,k0,max(1,round(abs(z1-z0)/1.1)),max(1,round((b-a)/1.35)))
    p.face([(x,y-.09,z) for x,y,z in reversed(top)],'wood')
    for q in range(math.ceil((b-a)/.47)+1):
        x=min(b,a+q*.47)
        rafter(p,(x,y0+.019,z0),(x,y1+.019,z1),.041,.044,'zinc')
    for x in (a,b):rafter(p,(x,y0-.028,z0),(x,y1-.028,z1),.088,.14)
def roof_z(p,z0,z1,x0,x1,y0,y1):
    top=[(x0,y0,z0),(x0,y0,z1),(x1,y1,z1),(x1,y1,z0)]
    quad_grid(p,*top,'tin',max(1,round((z1-z0)/1.3)),max(1,round(abs(x1-x0)/1.1)))
    p.face([(x,y-.09,z) for x,y,z in reversed(top)],'wood')
    for q in range(math.ceil((z1-z0)/.47)+1):
        z=min(z1,z0+q*.47)
        rafter(p,(x0,y0+.019,z),(x1,y1+.019,z),.037,.044,'zinc')
    for z in (z0,z1):rafter(p,(x0,y0-.034,z),(x1,y1-.034,z),.086,.14)
roof_x(p,-13.45,13.44,-12.27,-6.63,3.38,5.35)
roof_x(p,-13.45,13.44,-6.63,-.55,5.35,3.42)
# The recessed left wing joins the back hall's south wall before the main eave.
roof_z(p,-.48,7.05,-13.43,-9.04,3.40,5.69)
roof_z(p,-.48,7.05,-9.04,-4.17,5.69,3.38)
roof_x(p,-4.12,13.39,-.91,1.37,3.57,3.00,'zinc')
for x in (-12.6,-7.05,-2.23,2.27,6.80,12.47):
    rafter(p,(x,3.09,1.24),(x,3.46,-.66),.10,.11)
    rafter(p,(x,3.34,-1.14),(x,2.89,.91),.108,.11)
for z in (.11,3.55,6.64):rafter(p,(-7.22,3.39,z),(-4.58,3.32,z),.10,.11)
rafter(p,(-13.42,3.35,-1.14),(13.39,3.35,-1.14),.17,.18)
rafter(p,(-4.56,3.34,.13),(-4.56,3.34,6.77),.17,.18)
p.finish()

p=Part('Shapla | lintels, independent leaves and timber vents')
def door_x(x,z,w):
    for b in (x-w/2,x+w/2):box(p,b,1.64,z,.105,2.32,.26,'wood')
    box(p,x,2.76,z,w+.10,.125,.27,'wood')
    for a in (-.25,0,.25):box(p,x,2.87+a*.20,z,w-.08,.05,.08,'wood')
    for s in (-1,1):
        D=.67;edge=x+s*(w-.10)/2
        box(p,edge,1.542,z-D/2,.095,2.08,D,'teal')
        for zz in range(3):box(p,edge-s*.052,1.56,z-.105-.22*zz,.034,1.84,.149,'wood')
for x,w in [(-8.50,2.25),(0,2.31),(8.30,2.45)]:door_x(x,-3.77,w)
for z in (3.67,5.30):
    box(p,-7.18,1.64,z,.22,2.32,.118,'wood')
box(p,-7.18,2.76,4.49,.22,.125,1.77,'wood')
box(p,-7.58,1.54,5.20,.79,2.05,.09,'teal')
for k in range(13):block(p,12.66,.94,12.86,2.83,.68+k*.177,.760+k*.177,'wood')
p.finish()

p=Part('Shapla | waiting benches and room fittings')
for x,z,w in [(9.20,5.65,2.33),(7.67,7.75,2.68)]:
    if x>9:
        box(p,x,.735,z,.55,.12,w,'wood')
        for side in (-1,1):box(p,x,.58,z+side*.84,.46,.20,.22,'concrete')
    else:
        box(p,x,.735,z,w,.12,.54,'wood')
        for side in (-1,1):box(p,x+side*.98,.58,z,.20,.20,.40,'concrete')
for x,z,w,d in [(-10.87,-8.15,1.12,2.10),(-2.56,-8.80,1.54,.76),(10.79,-7.91,1.42,1.47),(-11.65,4.78,1.30,.69)]:
    for X in (x-w*.40,x+w*.40):
        for Z in (z-d*.40,z+d*.40):box(p,X,.73,Z,.065,.50,.07,'zinc')
    box(p,x,1.00,z,w,.078,d,'wood')
    if x<-10 and z<0:box(p,x,1.07,z,w-.08,.11,d-.07,'teal')
    elif z<0:
        box(p,x,1.065,z-.21,.26,.079,.26,'enamel')
        box(p,x+.29,1.095,z,.31,.125,.24,'fiber')
for x,z,w in [(-10.75,-10.51,2.16),(2.50,-10.51,1.90),(10.55,-10.51,2.45)]:
    for y in (1.18,1.55,1.92):box(p,x,y,z,w,.07,.42,'wood')
    for u in range(4):box(p,x-w*.38+w*.23*u,1.65+(u%2)*.036,z,.23,.14+.07*(u%2),.29,'teal' if u%2 else 'lime')
p.finish()

p=Part('Shapla | rain garden, gutters and enclosed cistern')
block(p,10.01,3.05,13.49,9.03,-.06,.065,'clay',.8)
for a,b in [(10.0,13.5)]:
    wall_x(p,a,b,8.97,.23,0,.33);wall_x(p,a,b,3.11,.18,0,.28)
wall_z(p,3.04,9.03,13.39,.20,0,.33)
for i in range(40):
    x=10.28+(i*113%285)/100;z=3.46+(i*157%490)/100;e=.15+(i%5)*.04
    for q in range(3):
        a=i*.5+q*2.093;u=.18*math.cos(a);v=.18*math.sin(a)
        p.face([(x-u*.15,.06,z+v*.15),(x+u*.17,.10,z-v*.17),(x+u,e+.10,z+v)],'bamboo')
for x,z in [(11.82,2.01)]:
    tube(p,(x,.48,z),(x,1.94,z),.71,'concrete',24)
    tube(p,(x,1.93,z),(x,2.035,z),.73,'zinc',24)
    tube(p,(x,2.035,z),(x,2.155,z),.47,'zinc',20)
    tube(p,(x,2.145,z),(x,2.182,z),.15,'shade',12)
tube(p,(-13.26,2.94,1.45),(12.08,2.97,1.45),.073,'zinc')
tube(p,(-4.08,3.28,-.15),(-4.08,3.24,6.98),.071,'zinc')
for a,b in [((12.00,2.94,1.45),(11.99,2.73,1.46)),((11.99,2.73,1.46),(11.82,2.55,2.01)),((11.82,2.55,2.01),(11.82,2.16,2.01))]:
    tube(p,a,b,.058,'zinc')
p.finish()

p=Part('Shapla | courtyard shade tree trunk and forks')
stem=[(11.67,.063,6.51),(11.65,1.24,6.49),(11.79,2.38,6.58),(11.55,3.20,6.44),(11.79,4.30,6.49)]
for a,b,r in zip(stem,stem[1:],(.18,.157,.124,.088)):tube(p,a,b,r,'wood',10)
for x,z in [(11.25,6.09),(11.42,6.82),(12.11,6.46),(11.92,6.85)]:
    tube(p,(x,.083,z),stem[1],.045,'wood',7)
lead=[(10.87,3.86,6.58),(11.84,4.55,6.70),(12.39,4.05,6.14),(12.03,3.91,7.24),(11.37,4.25,5.56),(11.01,4.09,7.09)]
for i,v in enumerate(lead):
    bend=tuple(.58*a+.42*b for a,b in zip(stem[3],v))
    tube(p,stem[2+i%2],bend,.071,'wood',7)
    tube(p,bend,v,.044,'wood',7)
p.finish()
leaf_m=[]
for i,rgb in enumerate(((.077,.145,.027),(.093,.181,.032),(.128,.211,.045),(.146,.230,.047))):
    mat=bpy.data.materials.new('Shapla shade foliage '+str(i+1));mat.diffuse_color=(*rgb,1)
    mat.use_nodes=True;bs=mat.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value=(*rgb,1);bs.inputs['Roughness'].default_value=.94
    leaf_m.append(mat)
V=[];F=[];M=[]
for i,(x,y,z,sx,sy,sz) in enumerate([
 (10.95,4.28,6.61,.86,.53,.80),(11.53,4.67,6.34,.91,.67,.85),(12.49,4.45,6.09,.88,.66,.81),
 (12.10,4.28,7.28,.91,.54,.82),(11.42,4.48,5.52,.78,.60,.73),(10.96,4.30,7.33,.78,.53,.62),
 (11.79,5.08,6.65,.77,.43,.64),(12.40,4.92,6.88,.69,.40,.71),(10.69,4.60,6.08,.65,.44,.67)]):
    n=11;off=len(V)
    for j,lev in enumerate((-.56,.15,.54)):
        for k in range(n):
            a=math.tau*(k+.5*(j%2))/n;fac=(.77,1,.72)[j]*(1+.18*math.sin(8.11*k+3.27*j+i))
            V.append(bw(x+math.cos(a)*sx*fac,y+lev*sy+.11*math.cos(j+i*2+k*2),z+math.sin(a)*sz*fac))
    V.extend([bw(x-.20*sx,y+sy,z+.13*sz),bw(x+.12*sx,y-sy*.77,z)])
    for k in range(n):
        h=(k+1)%n
        for j in (0,1):
            F.append(tuple(off+x for x in (j*n+k,j*n+h,(j+1)*n+h,(j+1)*n+k))[::-1]);M.append((i+2*k+j)%4)
        F.append((off+2*n+h,off+2*n+k,off+3*n));M.append((i+k+1)%4)
        F.append((off+k,off+h,off+3*n+1));M.append(i%2)
for k in range(51):
    j=k%len(lead);x,y,z=lead[j];a=k*2.3999;u=x+.62*math.cos(a);v=z+.59*math.sin(a);h=y+.36+.27*math.cos(k*4.77)
    x1=.21+.062*(k%3);z1=.12+.049*(k%4);p0=len(V)
    for dx,dz,dy in [(-x1,0,0),(0,-z1,.07),(x1,.03,0),(0,z1,-.053)]:V.append(bw(u+dx,h+dy,v+dz))
    F.append((p0,p0+1,p0+2,p0+3));M.append(k%4)
tree=bpy.data.meshes.new('Shapla shaded crown')
tree.from_pydata(V,[],F);tree.update()
for mat in leaf_m:tree.materials.append(mat)
tree.polygons.foreach_set('material_index',M)
sc.collection.objects.link(bpy.data.objects.new(tree.name,tree))

bpy.ops.export_scene.gltf(filepath=str(out/'shapla-clinic.glb'),export_format='GLB',export_yup=True,export_animations=False,export_cameras=False,export_lights=False,export_extras=False)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(out/'shapla-clinic.blend'),compress=True)
