"""Build a compact editable kit with three genuinely 3D tropical plant silhouettes.
blender -b -P make_flora.py -- generated_botany.png /path/to/assets/flora"""
from pathlib import Path
from math import sin,cos,pi,tau
from mathutils import Vector
import bpy,math,random,sys,gzip,os,tempfile
tex,O=map(lambda q:Path(q).resolve(),sys.argv[sys.argv.index('--')+1:]);O.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.context.scene.unit_settings.system='METRIC'
img=bpy.data.images.load(str(tex));img.name='Authored tropical foliage';img.pack();img.filepath='//botany.png'
for i in img.packed_files:i.filepath=img.filepath
mat=bpy.data.materials.new('Plant cuticle | original diffuse atlas');mat.use_nodes=True;bs=mat.node_tree.nodes.get('Principled BSDF')
bs.inputs['Roughness'].default_value=.83;node=mat.node_tree.nodes.new('ShaderNodeTexImage');node.image=img;mat.node_tree.links.new(node.outputs['Color'],bs.inputs['Base Color'])
def uv(k,u,v):return ((k%3*104+4.5+95*u)/312,1-(k//3*104+4.5+(1-v)*95)/312)
class Plant:
    def __init__(self,k):
        self.name=k;self.verts=[];self.index={};self.fs=[];self.uv=[];self.smooth=[];self.groups={};self.group('root')
    def group(self,name):self.current=self.groups.setdefault(name,set())
    def vertex(self,v):
        q=tuple(round(float(x),6) for x in v)
        if q not in self.index:self.index[q]=len(self.verts);self.verts.append(q)
        i=self.index[q];self.current.add(i);return i
    def face(self,vs,k,tex=None,sm=False):
        if tex is None:tex=[(0,0),(1,0),(1,1),(0,1)][:len(vs)]
        idx=[self.vertex(p)for p in vs];kk=[];xy=[]
        for i,q in enumerate(idx):
            if q not in kk:kk.append(q);xy.append(tex[i])
        if len(kk)<3:return
        self.fs.append(kk);self.uv.extend([uv(k,u,v)for u,v in xy]);self.smooth.append(sm)
    def object(self):
        m=bpy.data.meshes.new(self.name);m.from_pydata(self.verts,[],self.fs);m.materials.append(mat);m.update();o=bpy.data.objects.new(self.name,m);bpy.context.collection.objects.link(o);m.polygons.foreach_set('use_smooth',self.smooth)
        m.uv_layers.new(name='Botanical colours').data.foreach_set('uv',[x for p in self.uv for x in p])
        for name,idx in self.groups.items():
            if idx:o.vertex_groups.new(name=name).add(tuple(idx),1.,'REPLACE')
        return o
def tube(P,pts,rs,shade,sides=7,repeat=1,sm=True):
    pts=[Vector(v)for v in pts];rings=[]
    for j,q in enumerate(pts):
        axis=(pts[min(j+1,len(pts)-1)]-pts[max(j-1,0)]).normalized()
        ref=Vector((0,1,0)) if abs(axis.y)<.88 else Vector((1,0,0))
        a=axis.cross(ref).normalized();b=axis.cross(a);r=rs[j]
        rings.append([q+r*(a*cos(tau*i/sides)+b*sin(tau*i/sides))for i in range(sides)])
    for j in range(len(rings)-1):
        top,bottom=rings[j+1],rings[j]
        v0=(j%repeat)/repeat;v1=(j%repeat+1)/repeat
        for i in range(sides):
            k=(i+1)%sides;P.face([bottom[i],bottom[k],top[k],top[i]],shade,[(i/sides,v0),((i+1)/sides,v0),((i+1)/sides,v1),(i/sides,v1)],sm)
    for ring,reverse in [(rings[0],True),(rings[-1],False)]:
        ring=ring[::-1]if reverse else ring;c=sum(ring,Vector((0,0,0)))/sides
        for i in range(sides):
            aa=tau*i/sides;bb=tau*(i+1)/sides;P.face([c,ring[i],ring[(i+1)%sides]],shade,[(.5,.5),(.5+.48*cos(aa),.5+.48*sin(aa)),(.5+.48*cos(bb),.5+.48*sin(bb))],sm)
def leaf(P,base,az,length,width,up,arch,down,kind,R,older=False):
    az+=R.uniform(-.10,.10);F=Vector((cos(az),sin(az),0));T=Vector((-sin(az),cos(az),0));Z=Vector((0,0,1));turn=R.uniform(-.15,.15);tw=R.uniform(-.20,.20);lean=R.uniform(-.14,.14)
    def center(t):return base+F*(length*t)+T*(length*(turn*t*t+.018*sin(t*4)))+Z*(up*t+arch*sin(pi*t)-down*t*t)
    def sect(t,q,d):
        frac=max(.002,sin(pi*(t**.88)))**.67
        w=width*frac*(1+.04*sin(t*15+d*1.3))
        sideways=T+F*(-turn*t)
        return center(t)+sideways*d*w*q+Z*w*(.16*q-.36*q*q+d*(tw*2*t+lean)*q+.065*sin(22*t+2.2*d)*q*q)
    steps=12 if length>1.2 else 8
    for d in (-1,1):
        cut={}
        for j in range(2,steps):
            if R.random()<( .39 if older else .22):
                cut[j]=(R.uniform(.09,.29),R.uniform(.50,.9))
        for i in range(steps):
            def v(i,q,tip=0):
                j=i;t=i/steps
                if j in cut and q>.4:
                    spread,start=cut[j];t+=tip*spread*max(0,(q-start)/(1-start))/steps
                return sect(t,q,d),(.5+d*q*.5,t)
            for q0,q1 in [(0,.46),(.46,1)]:
                samples=[v(i,q0,1),v(i,q1,1),v(i+1,q1,-1),v(i+1,q0,-1)]
                if d==1:samples=samples[::-1]
                P.face([p for p,xy in samples],kind,[xy for p,xy in samples],True)
    # A visible, raised pale midvein supports the broad lamina; the tip stays flexible.
    pts=[center(j/8)for j in range(8)]
    tube(P,pts,[.015*(1-i/10)*min(1,length) for i in range(8)],1,4,4)
def banana(P):
    R=random.Random(117)
    for no,(x,y,sc,rot,count) in enumerate([(-.08,.10,1,0,8),(.64,-.26,.60,2.0,5),(-.60,.40,.33,.65,4)]):
        Z=Vector((0,0,1));base=Vector((x,y,-.015)); lean=Vector((.12*sc,-.11*sc,0));h=2.35*sc;rad=.165*sc
        P.group('Pseudostem %02d'%no);params=[0,.08,.30,.55,.78,1]
        pts=[base+lean*(t*t)+Z*h*t for t in params]
        tube(P,pts,[rad*z for z in (1.3,1.12,1.01,.91,.74,.47)],3,10,2)
        for j in range(5):
            a=rot+tau*j/5;F=Vector((cos(a),sin(a),0));T=Vector((-sin(a),cos(a),0))
            hh=h*R.uniform(.33,.74)
            rings=[]
            for t in (0,.35,.72,1):
                c=base+lean*(t*.62)**2+Z*(hh*t)+F*(rad*(1.13-.20*t)+.035*sc*(t**3))
                w=rad*(.67-.50*t);rings.append((c-T*w,c+T*w))
            for j in range(3):P.face([*rings[j],rings[j+1][1],rings[j+1][0]],4 if j<1 or no==2 else 3,[(0,j/3),(1,j/3),(1,(j+1)/3),(0,(j+1)/3)],True)
        crown=pts[-1]
        for j in range(count):
            P.group('Shoot %s | blade %02d'%(no+1,j+1));a=rot+j*2.39996+R.uniform(-.15,.15);F=Vector((cos(a),sin(a),0));mature=j<count-2
            L=sc*(R.uniform(1.40,1.92) if mature else R.uniform(1.15,1.48));w=sc*R.uniform(.27,.39)
            origin=crown-Z*sc*(.12 if mature else .01)
            pet=crown+F*sc*(.27 if mature else .18)+Z*sc*R.uniform(.14,.31)
            tube(P,[origin,origin.lerp(pet,.43)+Z*.03*sc,pet],[.045*sc,.036*sc,.034*sc],3,6,2)
            leaf(P,pet,a,L,w,sc*(.21 if mature else .97),sc*(.59 if mature else .36),sc*R.uniform(.37,.79)if mature else sc*.22,2 if j==0 else 0 if mature else 1,R,mature)
        # Rolled emerging cigar leaf rather than another identical plate.
        P.group('Furled leaf %02d'%no)
        F=Vector((cos(rot+.5),sin(rot+.5),0));T=Vector((-F.y,F.x,0))
        rings=[]
        for j in range(6):
            t=j/5;c=crown+Z*sc*(.16+1.23*t)+F*sc*(.14*t+.19*t*t);r=sc*(.052+.06*sin(pi*t))*(1-.8*t)
            rings.append([c+F*r*cos(q*.84)+T*r*sin(q*.84)+Z*sc*.045*sin(q*.61)*sin(pi*t) for q in range(7)])
        for j in range(5):
            for n in range(6):P.face([rings[j][n],rings[j][n+1],rings[j+1][n+1],rings[j+1][n]],1,[(n/6,j/5),((n+1)/6,j/5),((n+1)/6,(j+1)/5),(n/6,(j+1)/5)],True)
    # Hanging inflorescence (male bud). Only the mature pseudostem bears fruit.
    P.group('Fruiting stalk | hand and terminal heart')
    a=Vector((-.02,.12,2.26));stalk=Vector((-.50,-.15,1.80));tip=Vector((-.53,-.17,1.48))
    tube(P,[a,a+Vector((-.27,-.12,.12)),stalk,tip],[.033,.030,.023,.018],3,7)
    for row in range(2):
        for j in range(6):
            th=tau*(j/6+row*.07);F=Vector((cos(th),sin(th),0));q=stalk+Vector((0,0,.025-row*.085))
            tube(P,[q+F*.017,q+F*.115+Vector((0,0,-.015)),q+F*.170+Vector((0,0,.075)),q+F*.172+Vector((0,0,.099))],[.012,.026,.017,.005],1,5,2)
    tube(P,[tip+Vector((0,0,.03)),tip,tip+Vector((0,0,-.11)),tip+Vector((.006,0,-.25))],[.028,.076,.074,.004],8,9,2)
def areca(P):
    R=random.Random(5961);Z=Vector((0,0,1));H=8.25; lean=Vector((.35,-.13,0))
    def center(t):return lean*(t*t)+Vector((.11*sin(2*pi*t)*t,0,H*t))
    P.group('Ringed trunk and green crownshaft');n=16
    tube(P,[center(i/n)for i in range(n+1)],[.137*(1.20-.49*(i/n))+.053*math.exp(-20*(i/n)) for i in range(n+1)],5,10,4)
    tube(P,[center(.86),center(.92),center(.97),center(1)],[.107,.111,.115,.115],3,9,3)
    for j in range(7):
        t=.20+j*.09;q=center(t);r=.137*(1.20-.49*t)+.004
        tube(P,[q-Z*.006,q+Z*.005],[r,r],5,9)
    base=center(1)
    for j in range(9):
        P.group('Feather frond %02d'%j);az=j*2.39996;F=Vector((cos(az),sin(az),0));T=Vector((-sin(az),cos(az),0));L=R.uniform(1.95,2.65)
        lift=R.uniform(1.25,1.95) if j>4 else R.uniform(.67,1.12);drop=R.uniform(1.40,2.00) if j<4 else R.uniform(.55,1.15);swerve=R.uniform(-.11,.11)
        def mid(t):return base+F*(L*t)+T*L*swerve*t*t+Z*(lift*sin(pi*t*.70)-drop*t*t)
        tube(P,[mid(i/10)for i in range(11)],[.047*(1-.94*(i/10))for i in range(11)],3,5,2)
        for side in (-1,1):
            for i in range(19):
                t=.10+.84*(i+(.32 if side<0 else 0))/19;p0=mid(t)
                l=(.33+.62*sin(pi*t)**.8)*R.uniform(.89,1.11);w=.067*R.uniform(.87,1.17)*(1-.39*t)
                tip=p0+T*(side*l*(.68+.12*t))+F*(l*(.36+.54*t))+Z*(l*(.25-.88*t)-R.uniform(.025,.18))
                along=tip-p0;lat=Vector((-along.y,along.x,0)).normalized();midP=p0.lerp(tip,.54)+Z*.09
                P.face([p0,midP-lat*w,tip,midP+Z*.016],6,[(.5,0),(0,.48),(.5,1),(.5,.5)],True)
                P.face([p0,midP+Z*.016,tip,midP+lat*w],6,[(.5,0),(.5,.5),(.5,1),(1,.48)],True)
    P.group('Seed bunches beneath crown')
    for k in range(2):
        az=k*3.14+.7;F=Vector((cos(az),sin(az),0));q=center(.916);end=q+F*.30-Z*.21
        tube(P,[q,q+F*.21,end],[.024,.019,.012],3,6)
        for j in range(7):
            a=tau*j/7;off=Vector((.07*cos(a),.07*sin(a),-.06*(j%3)));z=end+off
            tube(P,[z+Z*.071,z+Z*.028,z-Z*.032,z-Z*.060],[.011,.033,.036,.009],4 if j%4==0 else 3,6,2)
def reedbed(P):
    R=random.Random(78988);Z=Vector((0,0,1))
    for j in range(17):
        x=R.uniform(-.82,.82);y=R.uniform(-.43,.43);base=Vector((x,y,-.012));sc=R.uniform(.45,1.02)
        P.group('Root tuft %02d'%j)
        for i in range(R.randint(5,8)):
            a=R.uniform(0,tau);f=Vector((cos(a),sin(a),0));lat=Vector((-sin(a),cos(a),0))
            ht=sc*R.uniform(.57,1.27);rad=sc*R.uniform(.13,.61);w=R.uniform(.013,.029);strips=[]
            for t in (0,.34,.72,1):
                c=base+f*(rad*t**1.6)+Z*(ht*(t-.25*t**3))
                ww=w*((1-t)**.50);strips.append([c-lat*ww,c+Z*ww*.25,c+lat*ww])
            for q in range(3):
                for b in range(2):P.face([strips[q][b],strips[q][b+1],strips[q+1][b+1],strips[q+1][b]],7,[(b/2,q/3),((b+1)/2,q/3),((b+1)/2,(q+1)/3),(b/2,(q+1)/3)],True)
        if j%3==0:
            P.group('Seed head %02d'%j);t=base+Vector((sc*.10,-sc*.04,sc*1.33))
            tube(P,[base,base.lerp(t,.65),t],[.012,.007,.004],7,4,2)
            for i in range(5):
                a=i*tau/5;q=t-Z*i*.023;d=Vector((cos(a),sin(a),.67));nn=q+d*sc*.14
                tube(P,[q,nn,nn+d*sc*.043],[.006,.022,.003],4,4,2)
items=[('banana',banana),('areca',areca),('reedbed',reedbed)]
objects=[]
for nm,fn in items:
    P=Plant(nm);fn(P);o=P.object();objects.append(o)
    for s in bpy.context.selected_objects:s.select_set(False)
    o.select_set(True);bpy.context.view_layer.objects.active=o
    bpy.ops.export_scene.gltf(filepath=str(O/(nm+'.glb')),export_format='GLB',use_selection=True,export_yup=True,export_cameras=False,export_lights=False,export_animations=False,export_extras=False)
for i,o in enumerate(objects):o.location.x=[-4.6,1.3,5.1][i]
for s in bpy.data.screens:
    for a in s.areas:
        if a.type=='VIEW_3D':a.spaces.active.shading.color_type='TEXTURE';a.spaces.active.region_3d.view_distance=20
bpy.context.preferences.filepaths.save_version=0;out=O/'bank-flora.blend';bpy.ops.wm.save_as_mainfile(filepath=str(out),compress=False)
raw=out.read_bytes()
for h,r in [(str(tex),'//botany.png'),(str(out),'//'+out.name),(str(Path.home()),'//'),(tempfile.gettempdir().rstrip('/')+'/','//')]:
    a,b=os.fsencode(h)+b'\0',os.fsencode(r)+b'\0'
    if len(a)>=len(b):raw=raw.replace(a,b.ljust(len(a),b'\0'))
out.write_bytes(gzip.compress(raw,compresslevel=8,mtime=0))
