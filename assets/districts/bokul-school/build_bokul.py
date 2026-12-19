import bpy, math, os, json, sys, random, zlib, struct
from pathlib import Path
from mathutils import Vector

out=Path(sys.argv[sys.argv.index('--')+1]).resolve()
out.mkdir(parents=True,exist_ok=True)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
groups={}
for name in ('01 Teaching bar','02 Circulation','03 Annex','04 Roof systems','05 Grounds','06 Hardware','07 Optional interiors','08 Studio'):
    c=bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(c)
    groups[name[:2]]=c

pal={
 'lime':(.68,.63,.48),'light':(.79,.77,.65),'sill':(.58,.54,.41),'concrete':(.43,.42,.34),
 'brick':(.40,.151,.077),'rust':(.51,.225,.105),'brickdark':(.25,.088,.044),
 'paint':(.111,.191,.096),'deepgreen':(.064,.102,.060),'glass':(.20,.262,.191),
 'steel':(.105,.142,.128),'galv':(.32,.38,.345),'pavers':(.34,.188,.104),'soil':(.254,.203,.120),
 'grass':(.225,.281,.113),'worn':(.273,.296,.121),'white':(.79,.79,.70),
 'water':(.131,.177,.151),'black':(.078,.091,.077),'pv':(.075,.161,.242),'wood':(.47,.255,.095),
 'chalk':(.078,.118,.078),'warm':(.91,.68,.28),'reed':(.34,.41,.14)}
mat={}
for n,col in pal.items():
    m=bpy.data.materials.new(n)
    m.diffuse_color=(*col,1)
    m.use_nodes=True
    shader=m.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value=(*col,1)
    shader.inputs['Roughness'].default_value=.86 if n not in {'glass','galv','steel','pv','water'} else .40
    shader.inputs['Metallic'].default_value=.32 if n in {'galv','steel','pv'} else 0
    mat[n]=m

def png(name,w,h,fn):
    raw=bytearray()
    for j in range(h):
        raw.append(0)
        for i in range(w):raw.extend(fn(i,j))
    def chunk(tag,data):
        return struct.pack('!I',len(data))+tag+data+struct.pack('!I',zlib.crc32(tag+data))
    data=b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('!2IBBBBB',w,h,8,2,0,0,0))+chunk(b'IDAT',zlib.compress(raw,7))+chunk(b'IEND',b'')
    path=out/name
    path.write_bytes(data)
    img=bpy.data.images.load(str(path))
    img.pack()
    img.filepath='//'+name
    return img

def pigment(seed):
    return random.Random(seed)
def clampv(a):return min(255,max(0,round(a)))
def brick_tex(name,colors,paving=False):
    rng=pigment(9134 if paving else 3874)
    tones=[[rng.uniform(-21,21) for c in range(17)] for r in range(16)]
    def pixel(i,j):
        w,h=32,16
        r=(j//h)%16
        u=(i+(r%2)*w//2)%512
        bx,x=u//w,u%w
        y=j%h
        coarse=math.sin(i*.043+j*.10)*4+math.cos(i*.097-j*.087)*3
        grain=rng.uniform(-7,7)+coarse
        if x<2 or y<2:
            base=(86,77,55) if paving else (129,111,89)
            shade=grain*.55
        elif x==2 or y==2:
            base=colors;shade=-12+tones[r][bx]+grain
        elif x==w-1 or y==h-1:
            base=colors;shade=8+tones[r][bx]+grain
        else:
            base=colors;shade=tones[r][bx]+grain
            if paving:shade-=11*max(0,math.sin(i*.024+5*math.sin(j*.029))*math.cos(j*.030))
        return tuple(clampv(v+shade) for v in base)
    img=png(name,512,256,pixel)
    return img

def lime_tex():
    rng=pigment(1224)
    def pixel(i,j):
        scar=math.sin(i*.1+j*.028)+math.sin(i*.055+j*.1)
        accent=(math.sin(i*.069+6*math.cos(i*.013))*.5+.5)*math.cos(j*.018)*8
        grain=rng.uniform(-3,3)+7*scar+accent
        return tuple(clampv(v+grain) for v in (199,190,160))
    return png('limewash-fine.png',256,256,pixel)
for k,img in [('brick',brick_tex('terracotta-running-bond.png',(169,86,56))),
              ('pavers',brick_tex('compacted-brick-pavers.png',(142,86,57),True)),
              ('lime',lime_tex())]:
    m=mat[k];n=m.node_tree.nodes.new('ShaderNodeTexImage');n.image=img
    m.node_tree.links.new(n.outputs['Color'],m.node_tree.nodes.get('Principled BSDF').inputs['Base Color'])
    m.node_tree.nodes.active=n
    if k=='pavers':m.node_tree.nodes.get('Principled BSDF').inputs['Roughness'].default_value=.69

class Shape:
    def __init__(self,group,name):
        self.group,self.name=group,name
        self.v,self.f,self.m=[],[],[]
    def poly(self,pts,faces,colors):
        i=len(self.v)
        self.v.extend((x,-z,y) for x,z,y in pts)
        self.f.extend(tuple(i+j for j in reversed(face)) for face in faces)
        self.m.extend([colors]*len(faces) if isinstance(colors,str) else colors)
    def box(self,x1,x2,z1,z2,y1,y2,m):
        if x2-x1<1e-5 or z2-z1<1e-5 or y2-y1<1e-5:return
        f=((0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7))
        p=((x1,z1,y1),(x2,z1,y1),(x2,z2,y1),(x1,z2,y1),(x1,z1,y2),(x2,z1,y2),(x2,z2,y2),(x1,z2,y2))
        self.poly(p,f,m)
    def wedge(self,x1,x2,z1,z2,top1,top2,d,m):
        f=((0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7))
        p=((x1,z1,top1-d),(x2,z1,top1-d),(x2,z2,top2-d),(x1,z2,top2-d),
           (x1,z1,top1),(x2,z1,top1),(x2,z2,top2),(x1,z2,top2))
        self.poly(p,f,m)
    def beam(self,a,b,w,m,d=None):
        a,b=(Vector(k) for k in (a,b))
        u=(b-a).normalized()
        n=u.cross(Vector((0,0,1)))
        if n.length<.01:n=u.cross(Vector((0,1,0)))
        n.normalize()
        v=n.cross(u)
        n*=w/2
        v*=(d or w)/2
        self.poly([p+i*n+j*v for p in (a,b) for i,j in ((-1,-1),(1,-1),(1,1),(-1,1))],((0,1,2,3),(4,7,6,5),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)),m)
    def cyl(self,x,z,y1,y2,r,m,n=12):
        p=[(x+r*math.cos(i*2*math.pi/n),z+r*math.sin(i*2*math.pi/n),y) for y in (y1,y2) for i in range(n)]
        self.poly(p,[tuple(range(n-1,-1,-1)),tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)],m)
    def finish(self):
        if not self.v:return
        me=bpy.data.meshes.new(self.name)
        me.from_pydata(self.v,[],self.f)
        me.update()
        mats=list(dict.fromkeys(self.m))
        for m in mats:me.materials.append(mat[m])
        uv=me.uv_layers.new(name='Metre UV').data
        for p,m in zip(me.polygons,self.m):
            p.material_index=mats.index(m)
            n=p.normal
            view=max(range(3),key=lambda i:abs(n[i]))
            for li in p.loop_indices:
                c=me.vertices[me.loops[li].vertex_index].co
                if view==2:u0,v0=c.x,-c.y
                elif view==1:u0,v0=c.x,c.z
                else:u0,v0=-c.y,c.z
                scale=(4.4,1.28) if m=='brick' else (4.15,1.72) if m=='pavers' else (4.8,4.8)
                uv[li].uv=(u0/scale[0],v0/scale[1])
        ob=bpy.data.objects.new(self.name,me)
        groups[self.group].objects.link(ob)
        return ob

def box(group,name,x1,x2,z1,z2,y1,y2,m):
    s=Shape(group,name);s.box(x1,x2,z1,z2,y1,y2,m);return s.finish()

def rail(s, a, b, spacing=1.15, height=1.07, color='steel', bottom=.12):
    x,z,y=a;u,v,h=b
    for dy,w in ((height,.078),(.63,.043),(bottom,.043)):
        s.beam((x,z,y+dy),(u,v,h+dy),w,color)
    n=max(1,math.ceil(math.hypot(u-x,v-z)/spacing))
    for i in range(n+1):
        t=i/n;x0=x+(u-x)*t;z0=z+(v-z)*t;y0=y+(h-y)*t
        s.beam((x0,z0,y0),(x0,z0,y0+height),.055,color)

def openings(s,x0,x1,z,y0,y1,holes,th=.24):
    cuts=sorted(holes)
    for start,end,bot,top in cuts:
        s.box(x0,start,z-th/2,z+th/2,y0,y1,'brick')
        s.box(start,end,z-th/2,z+th/2,y0,bot,'brick')
        s.box(start,end,z-th/2,z+th/2,top,y1,'brick')
        x0=end
    s.box(x0,x1,z-th/2,z+th/2,y0,y1,'brick')

def window(x0,x1,z,y0,y1,name):
    s=Shape('06',name)
    s.box(x0,x1,z-.145,z+.145,y0-.05,y0+.014,'sill')
    s.box(x0,x1,z-.047,z+.047,y1-.075,y1,'deepgreen')
    s.box(x0,x1,z-.047,z+.047,y0,y0+.065,'deepgreen')
    mid=(x0+x1)/2
    for a in (x0,mid-.035,x1-.065):
        s.box(a,a+.065,z-.058,z+.058,y0,y1,'paint')
    for start,end in ((x0+.065,mid-.028),(mid+.028,x1-.065)):
        s.box(start,end,z-.006,z+.018,y0+.064,y1-.074,'glass')
        for k in range(4):
            h=y0+.16+k*(y1-y0-.26)/4
            s.beam((start,z-.059,h),(end,z-.059,h),.034,'paint')
    s.finish()

def door(x,z,y,name,open_to=87):
    s=Shape('06',name+' | jamb and detachable leaf')
    for a in (x,x+1.60):s.box(a-.060,a+.060,z-.13,z+.13,y,y+2.23,'paint')
    s.box(x-.06,x+1.66,z-.13,z+.13,y+2.22,y+2.31,'paint')
    s.finish()
    leaf=Shape('06',name+' | Leaf 87deg')
    leaf.box(0,1.535,-.043,.043,.045,2.174,'wood')
    for y0 in (.33,1.11,1.89):leaf.box(.08,1.455,-.051,-.041,y0,y0+.044,'rust')
    leaf.box(1.36,1.48,-.084,.084,1.011,1.07,'steel')
    o=leaf.finish()
    o.location=(x+.074,-(z+.17),y)
    o.rotation_euler.z=-math.radians(open_to)
    o['operation']='independent transform; local origin at hinge'
    o['open_angle']=open_to

levels=[2.58,5.18,8.28,11.48]
room_edges=[-23.72,-8,8,23.72]
bar=Shape('01','G+2 teaching bar | continuous concrete decks and shaded galleries')
for i,y in enumerate(levels):
    bar.box(-24,24,12,23,y-(.22 if i==0 else .25),y,'concrete' if i==0 else 'lime')
    bar.box(-24.26,24.26,11.83,12.34,y-.27,y-.078,'light')
    bar.box(-24.26,24.26,22.72,23.15,y-.27,y-.078,'lime')
    if i<3:
        for x in (-23.67,-16,-8,0,8,16,23.67):
            for z in (12.36,22.65):
                supportX=22.26 if z==12.36 and x==23.67 else x
                bar.box(supportX-.195,supportX+.195,z-.191,z+.19,y-.24,levels[i+1]-.23,'lime')
                if i==0:bar.box(supportX-.245,supportX+.245,z-.245,z+.245,y-.36,y+.26,'concrete')
        for z in (12.33,14.80,22.65):
            bar.box(-24,24,z-.19,z+.19,levels[i+1]-.52,levels[i+1]-.225,'lime')
bar.finish()
gallery=Shape('02','North gallery guards, school and refuge levels')
for y in levels[1:3]:
    rail(gallery,(-23.96,12.13,y),(22.91,12.13,y),1.18,.99)
rail(gallery,(-23.95,12.12,11.48),(23.95,12.12,11.48),1.18,1.07)
rail(gallery,(-23.95,22.88,11.48),(23.95,22.88,11.48),1.18,1.07)
gallery.finish()
for floor in (1,2):
    y=levels[floor];h=levels[floor+1]-.48
    walls=Shape('01',f'F{floor}: clear doors and five-bay tropical masonry')
    for j,(a,b) in enumerate(zip(room_edges,room_edges[1:])):
        front=[(a+1.67,a+3.27,y,y+2.23),(a+5.05,a+8.22,y+.76,y+2.02),(a+10.75,a+13.75,y+.76,y+2.02)]
        back=[(a+1.65,a+5.24,y+.79,y+2.05),(a+6.38,a+9.43,y+.79,y+2.05),(a+10.98,a+14.25,y+.79,y+2.05)]
        openings(walls,a,b,14.80,y,h,front)
        openings(walls,a,b,22.69,y,h,back)
        for k,(aa,bb,lo,hi) in enumerate(front[1:]+back):
            window(aa,bb,14.8 if k<2 else 22.69,lo,hi,f'F{floor}.Room{j+1}.Window{k+1}')
        door(a+1.67,14.80,y,f'F{floor}.Room{j+1}')
    for x in room_edges:
        walls.box(x-.10,x+.10,14.90,22.68,y,h,'brick')
    walls.finish()

stairs=[]
for sign,label in [(-1,'West'),(1,'East')]:
    s=Shape('02',label+' egress tower | solid concrete landings and independent flights')
    r=Shape('02',label+' egress tower | continuous guards and handrails')
    shell=Shape('01',label+' tower | north-open lime-brick frame')
    outer,inner=29.10*sign,25.91*sign
    x0,x1=sorted((24.0*sign,31.00*sign))
    for z in (12.38,20.0,22.74):
        for x0c in (x0+.19,x1-.19):
            x=26.05 if label=='East' and z==12.38 and x0c<24.25 else x0c
            shell.box(x-.19,x+.19,z-.17,z+.17,2.19,13.98,'lime')
    for i,(y0,y1) in enumerate(zip(levels,levels[1:])):
        n=(8,10,10)[i];t=.32;run=n*t;mid=(y0+y1)/2;step=(y1-y0)/(2*n)
        half=.995;z0=14.62;zs=z0+run;zt=20.24
        s.box(x0,x1,12.02,z0,y0-.22,y0,'lime')
        s.box(x0,x1,zs,zt,mid-.25,mid,'lime')
        s.box(x0,x1,zt,22.86,y0-.22,y0,'concrete')
        for j in range(n):
            a=z0+j*t;b=a+t;top=y0+(j+1)*step
            s.box(outer-half,outer+half,a,b,top-.19,top,'concrete')
            s.box(outer-half,outer+half,a+.005,a+.045,top-.005,top+.003,'sill')
            b=zs-j*t;a=b-t;top=mid+(j+1)*step
            s.box(inner-half,inner+half,a,b,top-.19,top,'concrete')
            s.box(inner-half,inner+half,b-.045,b-.005,top-.005,top+.003,'sill')
        for x in (outer-.72,outer+.56):s.wedge(x,x+.16,z0,zs,y0-.09,mid-.09,.28,'lime')
        for x in (inner-.72,inner+.56):s.wedge(x,x+.16,z0,zs,y1-.09,mid-.09,.28,'lime')
        for x in (outer-half+.055,outer+half-.055):rail(r,(x,z0,y0),(x,zs,mid),.94,.96)
        for x in (inner-half+.055,inner+half-.055):rail(r,(x,zs,mid),(x,z0,y1),.94,.96)
        rail(r,(x0+.13,zt-.08,mid),(x1-.13,zt-.08,mid),1.12,1.03)
        stairs.append({'tower':label,'from':y0,'to':y1,'outerX':outer,'innerX':inner,'frontZ':z0,'backZ':zs,'landingCenterZ':(zs+zt)/2,'halfWidth':half,'tread':t,'risersEach':n,'riser':step})
    s.box(x0,x1,12.02,14.62,11.25,11.48,'lime')
    shell.box(x0-.13,x1+.13,12.06,21.22,13.96,14.19,'light')
    edge=(x0-.025 if sign<0 else x1-.15)
    for i,(y0,y1) in enumerate(zip(levels,levels[1:]+[14.00])):
        for aa,bb in ((14.80,16.02),(18.70,19.52),(20.22,22.84)):
            shell.box(edge,edge+.175,aa,bb,y0+.018,y1-.255,'brick')
        shell.box(edge,edge+.175,16.02,18.70,y0-.01,y0+.93,'brick')
        shell.box(edge,edge+.175,16.02,18.70,y1-.44,y1-.25,'brick')
    s.finish();r.finish();shell.finish()

run1X,run2X=20.40,24.20
zlo,zhi=-7.8,10.4
b,m,u=2.58,3.88,5.18
sr=Shape('02','East ramp | true 1:14 deck, full level switchback and gallery connection')
sr.wedge(run1X-1.25,run1X+1.25,zlo,zhi,m,b,.235,'lime')
sr.wedge(run2X-1.25,run2X+1.25,zlo,zhi,m,u,.235,'lime')
sr.box(run1X-1.25,run2X+1.25,-10.42,zlo,m-.235,m,'lime')
sr.box(run1X-1.25,run1X+1.25,zhi,12.31,b-.215,b,'lime')
sr.box(run2X-1.25,run2X+1.25,zhi,14.22,u-.235,u,'lime')
sr.box(21.97,23.25,12.05,14.22,u-.235,u,'lime')
for x,z,y in [(20.4,-8.2,m),(24.2,-8.2,m),(20.4,-1.73,3.446),(24.2,-1.73,4.31),(24.2,5.1,4.80),(24.2,10.0,5.151)]:
    sr.box(x-.22,x+.22,z-.24,z+.24,2.20,y-.235,'lime')
    sr.box(x-.34,x+.34,z-.34,z+.34,2.19,2.48,'concrete')
sr.finish()
rr=Shape('02','East ramp | guardrails and open thresholds')
for k,(x,y1,y2) in enumerate(((run1X,m,b),(run2X,m,u))):
    for i in (-1,1):
        l=x+i*1.175
        rail(rr,(l,zlo,y1),(l,zhi,y2),1.13,1.04)
        if k==1 and i==1:rail(rr,(l,zhi,u),(l,13.59,u),1.10,1.04)
rail(rr,(19.23,-10.33,m),(25.36,-10.33,m),1.1,1.04)
for x in (19.23,25.36):rail(rr,(x,-10.33,m),(x,zlo,m),1.1,1.04)
rail(rr,(21.58,zlo,m),(23.02,zlo,m),1.1,1.04)
rr.finish()

grounds=Shape('05','North entrance, drained courtyard plinth and permeable apron')
grounds.box(-16.16,-1.22,-19.17,7.14,2.15,2.58,'grass')
grounds.box(1.22,16.16,-19.17,7.14,2.15,2.58,'grass')
grounds.box(-1.22,1.22,-19.17,7.14,2.15,2.58,'pavers')
grounds.box(-16.45,16.45,7.14,12.0,2.22,2.58,'pavers')
grounds.box(-16.45,16.45,-23.83,-19.17,2.22,2.58,'pavers')
grounds.box(-18.85,-16.16,-19.17,12.0,2.22,2.58,'pavers')
grounds.box(16.16,19.20,-19.17,12.31,2.22,2.58,'pavers')
grounds.box(19.2,21.68,7.14,12.31,2.22,2.58,'pavers')
grounds.wedge(-2.03,2.03,-29.0,-23.83,2.271,2.58,.15,'pavers')
with (out/'spur-profile.json').open() as file:spur=json.load(file)
for left,right in zip(spur,spur[1:]):
    a,b=left[0],right[0]
    grounds.wedge(-1.20,1.20,a,b,left[1],right[1],.035,'pavers')
for i in range(14):
    z=-19+i*1.9
    for x in (-15.80,15.86):
        grounds.box(x-.055,x+.055,z-.48,z+.48,2.578,2.594,'worn')
grounds.finish()
gate=Shape('05','Gate piers and low permeable boundary upstands')
for x in (-30.6,-25.6,-20.5,-15.4,-10.45,-5.80,-2.07,2.07,5.80,10.45,15.4,20.5,25.6,30.6):
    gate.box(x-.195,x+.195,-28.86,-28.41,2.19,3.65 if abs(x)<2.08 else 3.37,'lime')
    gate.box(x-.25,x+.25,-28.9,-28.35,3.65 if abs(x)<2.08 else 3.37,3.75 if abs(x)<2.08 else 3.472,'concrete')
for a,b in zip([-30.6,-25.6,-20.5,-15.4,-10.45,-5.8,2.07,5.8,10.45,15.4,20.5,25.6],[-25.6,-20.5,-15.4,-10.45,-5.8,-2.07,5.8,10.45,15.4,20.5,25.6,30.6]):
    gate.box(a+.165,b-.165,-28.777,-28.489,2.205,3.126,'brick')
    gate.box(a+.155,b-.155,-28.824,-28.444,3.126,3.24,'lime')
gate.finish()
for side in (-1,1):
    x=side*1.86
    g=Shape('06','North pedestrian gate '+str(side)+' | detached hinge axis')
    for f in (0,.04,.24,.48,.72,.96,1.20,1.44,1.68,1.801):
        f*=-side
        g.box(min(f,f+.029),max(f,f+.029),-.028,.028,.045,1.34,'paint')
    for y in (.092,.50,1.28):
        g.box(min(0,-side*1.82),max(0,-side*1.82),-.027,.027,y,y+.051,'steel')
    o=g.finish()
    o.location=(x,28.80,2.255)
    o.rotation_euler.z=math.radians(89*side)
    o['operation']='separate hinge pivot; open toward courtyard'

annex=Shape('03','West wash and administration annex | shade and ventilating panels')
annex.box(-30.5,-19.62,-8.75,6.28,2.27,2.58,'concrete')
annex.box(-30.54,-30.22,-8.79,6.31,2.58,5.31,'brick')
annex.box(-30.5,-19.62,6.04,6.28,2.58,5.31,'brick')
annex.box(-30.5,-19.62,-8.75,-8.49,2.58,5.31,'brick')
annex.box(-30.5,-19.70,-2.8,-2.54,2.58,5.31,'brick')
for a,b in ((-8.49,-7.15),(-5.43,-3.85),(-2.53,-1.38),(.39,1.85),(3.69,6.05)):
    annex.box(-19.96,-19.73,a,b,2.58,4.88,'brick')
annex.box(-19.96,-19.73,-8.49,6.04,4.88,5.31,'lime')
annex.wedge(-31.00,-19.28,-9.12,6.72,5.72,5.46,.20,'galv')
annex.box(-20.00,-17.98,-8.88,6.35,4.94,5.10,'galv')
annex.box(-20.19,-17.96,-8.9,6.35,2.29,2.58,'pavers')
for z in (-8.56,-2.64,2.08,5.98):
    annex.box(-18.38,-18.20,z-.10,z+.10,2.58,4.94,'lime')
annex.finish()

roof=Shape('04','Roof recovery services | solar arrays, water tanks and valve frame')
for x in (-13.4,-8.85,-4.3, .25):
    for z in (16.3,18.6):
        roof.box(x,x+3.54,z,z+1.55,11.48,11.67,'concrete')
        roof.wedge(x-.10,x+3.64,z-.12,z+1.69,11.72,12.09,.066,'galv')
        for i in range(3):
            a=x+.07+i*1.16
            roof.wedge(a,a+1.10,z-.06,z+1.63,11.743,12.113,.025,'pv')
roof.box(12.1,17.5,17.35,21.52,11.48,11.78,'concrete')
for x in (13.58,15.95):
    roof.cyl(x,19.56,11.80,13.01,.97,'black',20)
    for y in (11.92,12.15,12.38,12.61,12.84):
        roof.cyl(x,19.56,y,y+.052,1.013,'black',20)
    roof.cyl(x,19.56,13.01,13.17,.72,'black',20)
    roof.cyl(x,19.56,13.17,13.24,.27,'galv',14)
roof.beam((17.56,19.57,12.16),(16.8,19.57,12.16),.08,'galv')
roof.beam((17.56,19.57,12.16),(17.56,19.57,11.50),.08,'galv')
for x in (-22.35,-6.43,8.01,22.20):
    for z in (12.27,22.99):
        roof.beam((x,z,11.48),(x,z,2.73),.11,'galv')
        roof.beam((x,z,2.73),(x,z+(.45 if z>20 else -.44),2.65),.11,'galv')
roof.finish()
ditch=Shape('05','South skin drainage and overflow apron')
ditch.box(-23.70,23.70,23.24,23.94,2.23,2.38,'concrete')
ditch.box(-23.68,23.68,23.40,23.80,2.381,2.42,'water')
for x in (-14.6,-.4,14.4):
    ditch.box(x-.50,x+.50,23.34,24.03,2.42,2.565,'steel')
ditch.finish()

screens=Shape('01','Cross-vented brick jaali and generous north fascia')
for level,y in enumerate(levels[1:3],1):
    for xc in (-16,-8,8,16):
        for j in range(13):
            h0=y+.126+j*.173
            screens.box(xc-.43,xc-.27,12.13,12.46,h0,h0+.149,'brick')
            screens.box(xc+.27,xc+.43,12.13,12.46,h0,h0+.149,'brick')
            for i in range(3):
                a=xc-.272+i*.187+(j%2)*.052
                screens.box(a,min(a+.110,xc+.287),12.139,12.445,h0,h0+.130,'rust')
        screens.box(xc-.45,xc+.45,12.13,12.44,y+.021,y+.10,'sill')
        screens.box(xc-.44,xc+.44,12.13,12.44,y+2.37,y+2.45,'sill')
screens.finish()
trees=Shape('05','Site planting | original tree clusters clear of routes')
rng=random.Random(655)
def canopy(x,z,y,rx,rz,ry):
 p=[(x,z,y+ry*.94)]
 f=[]
 phase=rng.random()
 steps=7
 for ring,(rad,hy) in enumerate(((.64,.65),(1.,.07),(.76,-.40))):
    for k in range(steps):
        a=k*math.tau/steps+phase+(.17 if ring==1 else 0)
        p.append((x+math.cos(a)*rx*rad*(.89+.13*rng.random()),
                  z+math.sin(a)*rz*rad*(.89+.13*rng.random()),y+hy*ry+(rng.random()-.48)*ry*.19))
 p.append((x,z,y-ry*.63))
 for k in range(steps):
    j=(k+1)%steps
    f.extend([(0,k+1,j+1),(3*steps+1,2*steps+j+1,2*steps+k+1)])
    for r in (0,1):
        c=r*steps+1
        f.extend([(c+k,c+steps+k,c+j),(c+j,c+steps+k,c+steps+j)])
 trees.poly(p,f,[rng.choice(('grass','reed','deepgreen','paint')) for _ in f])
for x,z,h in [(-27.,-24.7,8.9),(-29.7,-15.0,7.6),(28.3,-22.3,6.9),(29.60,-15.65,7.83),(-28.3,7.25,6.5),(-17.7,25.0,7.2),(19.1,24.55,7.35)]:
 trees.beam((x,z,2.23),(x+.22,z+.08,h),.28,'wood')
 for k in range(7):
    a=k*math.tau/7
    bx=x+math.cos(a)*(1.75+rng.random()*.90)
    bz=z+math.sin(a)*(1.65+rng.random()*.92)
    cy=h-.45+rng.random()*1.44
    trees.beam((x+.13,z,h-1.65),(bx,bz,cy-.42),.122,'wood')
    canopy(bx,bz,cy,.86+rng.random()*.70,.84+rng.random()*.55,.67+rng.random()*.70)
 canopy(x,z,h+.83,1.45,1.32,1.10)
trees.finish()
for floor in (1,2):
    h=levels[floor]
    for room,(a,b) in enumerate(zip(room_edges,room_edges[1:])):
        s=Shape('07',f'Classroom {floor}.{room+1} | benches, instruction, storage')
        s.box(a+1.45,a+3.42,21.93,22.27,h+.83,h+1.78,'chalk')
        for i in range(4):
            for j in range(3):
                x=a+3.6+i*2.51;z=17.75+j*1.18
                s.box(x-.73,x+.73,z-.21,z+.21,h+.70,h+.775,'wood')
                s.box(x-.73,x+.73,z-.72,z-.49,h+.397,h+.46,'wood')
                for xx in (x-.60,x+.60):
                    for zz,ht in ((z-.14,.70),(z+.14,.70),(z-.65,.398),(z-.55,.398)):
                        s.box(xx-.024,xx+.024,zz-.024,zz+.024,h,h+ht,'steel')
        for x in (a+.55,b-.98):
            s.box(x-.30,x+.30,21.55,22.31,h,h+1.81,'paint')
        s.finish()
inside=Shape('07','Annex | separately loadable desks and wash partitions')
for j,z in enumerate((-7.5,-5.1,3.2)):
    inside.box(-29.71,-28.9,z-.35,z+.35,3.29,3.43,'white')
    inside.box(-30.15,-29.10,z+.66,z+.82,2.58,4.40,'brick')
    inside.box(-29.25,-28.69,z-.21,z+.21,2.58,3.09,'white')
inside.finish()

scene=bpy.context.scene
def camera(name,xyz,target,focal):
    c=bpy.data.cameras.new(name);o=bpy.data.objects.new(name,c);groups['08'].objects.link(o)
    o.location=(xyz[0],-xyz[1],xyz[2]);q=Vector((target[0],-target[1],target[2]));o.rotation_euler=(q-o.location).to_track_quat('-Z','Y').to_euler()
    c.lens=focal
    return o
main=camera('Northwest court approach',(-53,-60,21),(0,4.0,5.1),38)
check=camera('North-east ramp and occupied gallery',(43,-25,11.3),(12,2.1,5.0),37)
roofcam=camera('South-east roof and egress',(46,51,30),(0,12,7),43)
pathcam=camera('Standing at west gate',(2.4,-29.3,4.02),(16,9,5.1),34)
scene.camera=main
scene.world.color=(.23,.23,.23)
scene.render.engine='BLENDER_WORKBENCH'
scene.display.shading.light='STUDIO'
scene.display.shading.studiolight_rotate_z=.75
scene.display.shading.color_type='MATERIAL'
scene.display.shading.show_shadows=True
scene.display.shading.show_cavity=True
scene.display.shading.cavity_type='BOTH'
scene.display.shading.show_object_outline=False
scene.display.shading.background_type='WORLD'
scene.render.resolution_x=980
scene.render.resolution_y=650
scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'
for screen in bpy.data.screens:
    for a in screen.areas:
        if a.type=='VIEW_3D':
            r=a.spaces.active.region_3d
            r.view_location=(0,-1.8,5)
            r.view_rotation=main.rotation_euler.to_quaternion()
            r.view_distance=79
            a.spaces.active.clip_end=1200
scene['asset']='Bokul Uthan School & Flood Refuge — fictional procedural VIL campus'
scene['location']='Owner tile (13,28); X/Z (3295.299321, 7057.453837); native X east, Blender -Y south and Z vertical'
scene['warning']='Game environment; not a surveyed site or real engineering / safety certification'
plan={
 'originWorld':[3295.299321,0,7057.453837],'axes':'GLB local X east, Y absolute metres, Z south',
 'levels':levels,'bar':{'x':[-24,24],'z':[12,23],'floorLevels':levels,'galleryZ':[12.02,14.68]},
 'gate':{'z':-29,'x':[-1.86,1.86],'apronEndZ':-23.83,'startHeight':2.271,'endHeight':2.58},
 'court':{'x':[-16,16],'z':[-19,7],'height':2.58},
 'ramp':{'runX':[run1X,run2X],'z':[-7.8,10.4],'first':[2.58,3.88],'second':[3.88,5.18],'width':2.5,
         'turn':{'x':[19.15,25.45],'z':[-10.42,-7.8],'y':3.88},
         'lowerLanding':[10.4,12.31],'upperLanding':[10.4,14.22],'upperWalkPath':[[24.2,10.4],[24.2,13.13],[21.8,13.13]]},
 'stairs':stairs
}
(out/'measured-plan.json').write_text(json.dumps(plan,indent=2)+'\n')
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Bokul-Uthan-School.blend'))
def export(name,keys):
    bpy.ops.object.select_all(action='DESELECT')
    for k in keys:
        for o in groups[k].objects:
            if o.type=='MESH':o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(out/name),use_selection=True,export_apply=False,export_extras=True)
export('bokul-campus-shell.glb',('01','02','03','04','05'))
export('bokul-campus-hardware.glb',('06',))
export('bokul-campus-interiors.glb',('07',))
for c,n in (() if os.environ.get('BOKUL_NO_WORKBENCH') else ((main,'northwest'),(check,'ramp'),(roofcam,'roof'))):
    scene.camera=c;scene.render.filepath=str(out/(n+'.png'));bpy.ops.render.render(write_still=True)
