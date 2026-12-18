"""Blender 4.3+: blender -b -P build_heroes.py -- ATLAS_DIR OUTPUT_DIRECTORY"""
from pathlib import Path
import sys,math,random,os,bpy
from mathutils import Vector
A,O=map(lambda t:Path(t).resolve(),sys.argv[sys.argv.index('--')+1:]); (O/'models').mkdir(exist_ok=True,parents=True);(O/'source').mkdir(exist_ok=True,parents=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.scene.unit_settings.system='METRIC'
M=bpy.data.materials.new('Delta | original material atlas');M.use_nodes=True;M.diffuse_color=(.49,.42,.3,1);n=M.node_tree.nodes;l=M.node_tree.links;bs=n.get('Principled BSDF')
for name,non in [('color',False),('orm',True),('normal',True)]:
    img=bpy.data.images.load(str(A/(name+'.png')));img.name='Village atlas | '+name
    if non:img.colorspace_settings.name='Non-Color'
    img.pack();img.filepath='//textures/'+name+'.png'
    for packed in img.packed_files:packed.filepath=img.filepath
    node=n.new('ShaderNodeTexImage'); node.name=name;node.image=img;node.interpolation='Linear'
l.new(n['color'].outputs['Color'],bs.inputs['Base Color']);s=n.new('ShaderNodeSeparateColor')
l.new(n['orm'].outputs['Color'],s.inputs[0]);l.new(s.outputs[1],bs.inputs['Roughness']);l.new(s.outputs[2],bs.inputs['Metallic'])
nn=n.new('ShaderNodeNormalMap');nn.inputs['Strength'].default_value=.52;l.new(n['normal'].outputs[0],nn.inputs['Color']);l.new(nn.outputs[0],bs.inputs['Normal'])
K={'tin':0,'rust':1,'wood':2,'paint':3,'bamboo':4,'weave':5,'concrete':6,'brick':7,'lime':8,'cloth':9,'black':10,'metal':11,'enamel':12,'honey':13,'clay':14,'stone':15}
TAU=math.tau
def uv(k,a,b):
    k=K[k];return ((k%4*136+4.5+a*127)/544,1-(k//4*136+4.5+(1-b)*127)/544)
class Part:
    def __init__(self, name):
        self.name=name;self.v=[];self.faces=[];self.uvs=[];self.smooth=[]
    def face(self,ps,k,coords=None,sm=False):
        count=len(ps);base=len(self.v);self.v.extend(tuple(p) for p in ps);self.faces.append(tuple(range(base,base+count)));self.smooth.append(sm)
        if coords is None:
            coords=[(0,0),(1,0),(1,1),(0,1)] if count==4 else [(.5+.48*math.cos(i*TAU/count),.5+.48*math.sin(i*TAU/count))for i in range(count)]
        self.uvs.extend(uv(k,*a) for a in coords)
    def finish(self):
        me=bpy.data.meshes.new(self.name);me.from_pydata(self.v,[],self.faces);me.materials.append(M);me.update()
        ob=bpy.data.objects.new(self.name,me);C.objects.link(ob);arr=me.uv_layers.new(name='Atlas UV'); arr.data.foreach_set('uv',[a for p in self.uvs for a in p]);me.polygons.foreach_set('use_smooth',self.smooth)
        return ob
def box(p,x,y,z,w,d,h,k,yaw=0):
    co,si=math.cos(yaw),math.sin(yaw)
    pts=[(x+co*u-si*v,y+si*u+co*v,z+t)for u,v,t in [(-w/2,-d/2,-h/2),(w/2,-d/2,-h/2),(w/2,d/2,-h/2),(-w/2,d/2,-h/2),(-w/2,-d/2,h/2),(w/2,-d/2,h/2),(w/2,d/2,h/2),(-w/2,d/2,h/2)]]
    for ix in [(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]:p.face([pts[i]for i in ix],k)
def cyl(p,a,b,r0,r1,k,N=9):
    a,b=Vector(a),Vector(b);axis=(b-a).normalized();ax=axis.cross(Vector((0,0,1) if abs(axis.z)<.985 else (0,1,0))).normalized();ay=axis.cross(ax)
    R=[ax*math.cos(i*TAU/N)+ay*math.sin(i*TAU/N)for i in range(N)]
    for i in range(N):
        j=(i+1)%N;p.face([a+r0*R[i],a+r0*R[j],b+r1*R[j],b+r1*R[i]],k,[(i/N,0),((i+1)/N,0),((i+1)/N,1),(i/N,1)],True)
    p.face([a+r0*w for w in reversed(R)],k);p.face([b+r1*w for w in R],k)
def stem(p,a,b,r,k='bamboo',nodes=True):
    a,b=Vector(a),Vector(b);cyl(p,a,b,r,r*.96,k)
    if nodes:
        length=(b-a).length; count=max(1,int(length/.44))
        for j in range(1,count):
            v=j/count; f=min(.014/length,.009);cyl(p,a.lerp(b,v-f),a.lerp(b,v+f),r*1.10,r*1.05,k)
def rectbeam(p,a,b,w,d,k):
    a,b=Vector(a),Vector(b);axis=(b-a).normalized();u=axis.cross(Vector((0,0,1) if abs(axis.z)<.98 else (0,1,0))).normalized()*w/2;v=axis.cross(u).normalized()*d/2
    r=[u+v,-u+v,-u-v,u-v]
    for i in range(4):
        j=(i+1)%4;p.face([a+r[i],a+r[j],b+r[j],b+r[i]],k)
    p.face([a+t for t in r[::-1]],k);p.face([b+t for t in r],k)
def lathe(p,x,y,z,levels,k,N=14):
    rings=[[(x+r*math.cos(i*TAU/N),y+r*math.sin(i*TAU/N),z+h) for i in range(N)] for h,r in levels]
    H=levels[-1][0]-levels[0][0] or 1.
    for m in range(len(rings)-1):
        for i in range(N):
            j=(i+1)%N;p.face([rings[m][i],rings[m][j],rings[m+1][j],rings[m+1][i]],k,[(i/N,(levels[m][0]-levels[0][0])/H),((i+1)/N,(levels[m][0]-levels[0][0])/H),((i+1)/N,(levels[m+1][0]-levels[0][0])/H),(i/N,(levels[m+1][0]-levels[0][0])/H)],True)
    p.face(rings[0][::-1],k);p.face(rings[-1],k)
def hoop(p,points,r,k):
    for a,b in zip(points,points[1:]):cyl(p,a,b,r,r,k,7)
def roof(p,cx,cy,w,d,eave,ridge,hip=False):
    # Repeated full width metal pans, not a flat tinted box. Corrugation runs down slope.
    panels=max(3,round(w/.82)); ridge_half=w*.33 if hip else w*.5; xs=[]
    for i in range(panels):
        for j in range(37):
            if i and not j:continue
            t=(i+j/36)/panels; xx=-w/2+w*t; v=.016*(1-math.cos(j*TAU/4))
            xs.append((xx,v))
    for side in (-1,1):
        for i in range(len(xs)-1):
            j=i%36; m=i//36;k='tin' if ((m*41 + (3 if side>0 else 0))%12 not in [0,1]) else 'rust'
            x1,z1=xs[i];x2,z2=xs[i+1]
            def top(x):return ridge if not hip else ridge-(ridge-eave)*max(0,abs(x)-ridge_half)/(w/2-ridge_half)
            # Ends of a hipped sheet meet a diagonal valley; separate triangle closes the side.
            def ya(x):return 0 if not hip else abs(max(0,abs(x)-ridge_half)/(w/2-ridge_half))*d*.5
            qs=[(cx+x1,cy+side*d/2,eave+z1),(cx+x2,cy+side*d/2,eave+z2),(cx+x2,cy+side*ya(x2),top(x2)+z2),(cx+x1,cy+side*ya(x1),top(x1)+z1)]
            coords=[(j/36,0),((j+1)/36,0),((j+1)/36,1),(j/36,1)]
            if side==1:qs,coords=qs[::-1],coords[::-1]
            # At boundary, taper to a triangle rather than leave a zero-width quad.
            if hip and i==0:
                if side==1:qs,coords=qs[:3],coords[:3]
                else:qs,coords=qs[:3],coords[:3]
            elif hip and i==len(xs)-2:
                if side==1:qs,coords=[qs[j]for j in (0,1,3)],[coords[j]for j in (0,1,3)]
                else:qs,coords=[qs[j]for j in (0,1,3)],[coords[j]for j in (0,1,3)]
            p.face(qs,k,coords)
        rectbeam(p,(cx-w/2,cy+side*d/2,eave-.045),(cx+w/2,cy+side*d/2,eave-.045),.075,.10,'wood')
    if hip:
        for s in (-1,1):
            base=(cx+s*w/2,cy,eave);peak=(cx+s*ridge_half,cy,ridge+.018)
            # Triangular hip ends have their own cover pan and two folded seams.
            q=[(base[0],cy-d/2,eave+.006),(base[0],cy+d/2,eave+.006),peak]
            p.face(q if s==1 else q[::-1],'tin')
            for dsign in (-1,1):
                rectbeam(p,(base[0],cy+dsign*d/2,eave+.024),peak,.075,.058,'metal')
    rectbeam(p,(cx-ridge_half,cy,ridge+.055),(cx+ridge_half,cy,ridge+.055),.15,.095,'metal')
def shade(p,cx,front,back,w,zfront,zback,k='rust'):
    panels=round(w/.70)
    for m in range(panels):
        for j in range(24):
            a=(m+j/24)/panels;b=(m+(j+1)/24)/panels
            x1=cx-w/2+w*a;x2=cx-w/2+w*b;d1=.013*math.cos(j*math.pi/2);d2=.013*math.cos((j+1)*math.pi/2)
            p.face([(x1,front,zfront+d1),(x2,front,zfront+d2),(x2,back,zback+d2),(x1,back,zback+d1)],k,[(j/24,0),((j+1)/24,0),((j+1)/24,1),(j/24,1)])
    rectbeam(p,(cx-w/2,front,zfront-.045),(cx+w/2,front,zfront-.045),.065,.095,'wood')
def wallX(p,x0,x1,y,b,top,k):box(p,(x0+x1)/2,y,(b+top)/2,x1-x0,.11,top-b,k)
def wallY(p,x,y0,y1,b,top,k):box(p,x,(y0+y1)/2,(b+top)/2,.11,y1-y0,top-b,k)
def door_frame(p,x,y,width,b,h,k='paint'):
    for s in (-1,1):box(p,x+s*width/2,y,b+h/2,.075,.15,h,k)
    box(p,x,y,b+h,width+.11,.15,.09,k)
def windows(p,x,y,w,b,h):
    door_frame(p,x,y,w,b,h)
    box(p,x,y,b,w+.17,.18,.085,'wood');box(p,x,y,b+h/2,.035,.09,h,'bamboo')
    for i in range(1,6):
        xx=x-w/2+w*i/6; cyl(p,(xx,y,b+.05),(xx,y,b+h-.04),.012,.012,'metal',6)
def bench(p,x,y,z,w,d,k='wood'):
    for j in range(3):box(p,x,y+(j-1)*d/3,z,w,d/3-.008,.043,k)
    for dx in (-w*.40,w*.40):
        for dy in (-d*.34,d*.34):rectbeam(p,(x+dx*1.03,y+dy*1.12,.14),(x+dx,y+dy,z-.02),.065,.075,'wood')
        rectbeam(p,(x+dx,y-d*.4,z-.12),(x+dx,y+d*.4,z-.12),.06,.07,'wood')
    rectbeam(p,(x-w*.4,y,z*.48),(x+w*.4,y,z*.48),.05,.06,'wood')
def bamboo_screen(p,x,y,w,b,h):
    wallX(p,x-w/2,x+w/2,y,b,b+h,'weave')
    for xx in (x-w/2+.025,x,x+w/2-.025):stem(p,(xx,y-.065,b),(xx,y-.065,b+h),.022,nodes=False)
    for zz in (b+.045,b+h-.035):stem(p,(x-w/2,y-.065,zz),(x+w/2,y-.065,zz),.025,nodes=False)
def rug(p,cx,cy,w,d,z,hang=False):
    nx=10;ny=6
    def v(a,b):
        return (cx+w*(a-.5),cy+d*(b-.5),z+.012*math.sin(a*8+b*3)) if not hang else (cx+w*(a-.5),cy+.032*math.sin(a*31+b*.8),z-b*d+.02*math.cos(a*9))
    for i in range(nx):
        for j in range(ny):
            u=i/nx;v1=j/ny;uvs=[(u,v1),((i+1)/nx,v1),((i+1)/nx,(j+1)/ny),(u,(j+1)/ny)]
            p.face([v(*q) for q in uvs],'cloth',uvs)
def tea():
    # Finished floor and steps remain below service counters/open visitor aisle.
    p=Part('Chayer dokan | raised shop floor')
    box(p,0,0,.085,5.64,3.62,.17,'concrete')
    box(p,1.15,-1.99,.052,1.65,.37,.105,'brick');p.finish()
    p=Part('Tea stall | posts, cross ties and rafters')
    for x in (-2.68,0,2.68):
        for y in (-1.64,1.64):
            if x==0 and y<0:continue
            stem(p,(x,y,.16),(x,y,2.59),.066)
            for dx in (-1,1):
                if -2.8<x+dx*.48<2.8:stem(p,(x,y,2.11),(x+dx*.48,y,2.56),.033,nodes=False)
    for y in (-1.64,1.64):rectbeam(p,(-2.72,y,2.57),(2.72,y,2.57),.12,.11,'wood')
    for x in (-2.67,-1.34,0,1.34,2.67):
        rectbeam(p,(x,-1.89,2.53),(x,0,3.52),.065,.10,'wood');rectbeam(p,(x,1.89,2.53),(x,0,3.52),.065,.10,'wood')
    p.finish()
    p=Part('Tea stall | corrugated iron pan roof');roof(p,0,0,6.30,4.25,2.52,3.54);p.finish()
    p=Part('Tea stall | woven and weathered screens')
    for c,w in [(-1.75,1.77),(.03,1.73),(1.79,1.73)]:bamboo_screen(p,c,1.67,w,.17,2.28)
    for s in (-1,1):
        wallY(p,s*2.69,-1.64,1.64,.17,1.12,'paint')
        if s<0:wallY(p,-2.69,.45,1.64,1.12,2.53,'weave')
    bamboo_screen(p,-1.53,-1.66,2.30,.17,.79);p.finish()
    p=Part('Tea stall | lean-to rain strip, sign and stay')
    shade(p,-.25,-2.15,-1.72,5.0,2.28,2.62,'tin')
    for s in (-1,1):
        stem(p,(s*2.36,-2.07,2.23),(s*2.33,-1.64,1.66),.028,nodes=False)
    box(p,-1.54,-1.76,2.26,1.44,.065,.42,'paint')
    for z in (2.10,2.43):box(p,-1.54,-1.805,z,1.30,.02,.02,'honey')
    # Original enamel cup pictogram made of separate small slats.
    box(p,-1.57,-1.81,2.26,.24,.018,.12,'lime')
    hoop(p,[(-1.45,-1.828,2.30),(-1.40,-1.828,2.31),(-1.37,-1.828,2.28),(-1.39,-1.828,2.24),(-1.45,-1.828,2.22)],.012,'lime')
    for dx in (-.055,.045): hoop(p,[(-1.57+dx,-1.824,2.34),(-1.58+dx,-1.824,2.37),(-1.555+dx,-1.824,2.397)],.009,'lime')
    p.finish()
    p=Part('Tea stall | seller counter and display shelves')
    box(p,-1.54,-1.50,1.035,2.41,.60,.085,'wood')
    for h in (1.15,1.62,2.06):
        box(p,.48,1.44,h,3.33,.37,.045,'wood')
        for xx in (-1,.58,1.91):rectbeam(p,(xx,1.42,h-.04),(xx,1.61,h-.25),.035,.045,'wood')
    bench(p,1.39,.88,.60,1.68,.39);bench(p,1.42,-.03,.58,1.52,.37,'paint')
    p.finish()
    p=Part('Tea stall | kettle, stove, tea glasses and tins')
    xx=-1.81; yy=-1.52; z=1.079
    lathe(p,xx,yy,z,[(0,.15),(.12,.13),(.24,.16),(.27,.14)],'clay')
    lathe(p,xx,yy,z+.27,[(0,.105),(.035,.139),(.095,.149),(.18,.124),(.205,.085)],'metal')
    lathe(p,xx,yy,z+.47,[(0,.087),(.022,.094),(.035,.025),(.049,.025)],'black')
    cyl(p,(xx+.104,yy,z+.34),(xx+.222,yy,z+.45),.048,.023,'metal')
    hoop(p,[(xx+math.cos(t*math.pi/10)*.14,yy,z+.42+math.sin(t*math.pi/10)*.15) for t in range(11)],.016,'black')
    for i in range(5):
        x=-1.14+i*.132; y=-1.61+.035*math.sin(i)
        lathe(p,x,y,z,[(0,.035),(.022,.037),(.093,.045),(.10,.045)],'enamel',10)
        lathe(p,x,y,z+.097,[(0,.036),(.004,.036)],'black',10)
    for row, count in [(1.65,5),(1.18,3)]:
        for i in range(count):
            xx=-.72+i*.46; yy=1.42; hh=.18+.025*(i%3)
            lathe(p,xx,yy,row,[(0,.073),(.02,.093),(hh,.093),(hh+.025,.069)],('honey','enamel','clay')[i%3])
            lathe(p,xx,yy,row+hh+.022,[(0,.07),(.034,.075)],'metal')
    lathe(p,-.71,-1.46,z,[(0,.11),(.13,.115),(.17,.116)],'rust');p.finish()
    p=Part('Tea stall | draped towel and pendant')
    rug(p,-.50,-1.826,.37,.51,1.055,True)
    cyl(p,(.18,-.52,3.17),(.18,-.52,2.30),.008,.008,'black',6)
    lathe(p,.18,-.52,2.20,[(0,.15),(.035,.13),(.11,.032)],'paint')
    lathe(p,.18,-.52,2.15,[(0,.02),(.022,.044),(.065,.035)],'lime');p.finish()
def house():
    p=Part('Bari | lime and brick plinth')
    box(p,0,.25,.24,7.42,4.84,.48,'lime');box(p,.05,-2.27,.185,7.70,1.16,.37,'concrete')
    for i in range(3):
        box(p,.78,-2.97-i*.29,.055*(3-i),1.54,.30,.11*(3-i),'brick')
    p.finish()
    p=Part('Bari | ochre wall sections with real openings')
    y=-1.82;b=.48;t=2.96
    # Front openings: flanking windows and a full-height open door into the front room.
    for x0,x1 in [(-3.5,-2.65),(-1.44,.27),(1.25,1.78),(2.85,3.5)]:wallX(p,x0,x1,y,b,t,'lime')
    for x0,x1 in [(-2.65,-1.44),(1.78,2.85)]:
        wallX(p,x0,x1,y,b,1.29,'lime');wallX(p,x0,x1,y,2.34,t,'lime')
    wallX(p,.27,1.25,y,2.64,t,'lime')
    wallX(p,-3.5,3.5,2.48,b,t,'lime')
    for x in (-3.48,3.48):
        wallY(p,x,-1.82,-.58,b,t,'lime');wallY(p,x,.56,2.48,b,t,'lime')
        wallY(p,x,-.58,.56,b,1.43,'lime');wallY(p,x,-.58,.56,2.30,t,'lime')
        for yy in (-.57,.55):box(p,x,yy,1.86,.15,.07,.95,'paint')
        for h in (1.41,2.31):box(p,x,0,h,.17,1.24,.08,'wood')
    # Interior return leaves a real opening into sleeping and storage room.
    wallY(p,-.51,-1.73,-.53,b,2.83,'weave');wallY(p,-.51,.56,2.41,b,2.83,'weave')
    p.finish()
    p=Part('Bari | shutters, trim and opened front door')
    for x,w in [(-2.045,1.21),(2.315,1.07)]:
        windows(p,x,-1.84,w,1.29,1.05)
        # Shutters pinned flat beside jamb, not fake glazed paint.
        for s in (-1,1):
            q=x+s*(w/2+.205);box(p,q,-1.924,1.81,.37,.055,.98,'paint')
            for h in (1.47,2.16):box(p,q,-1.96,h,.34,.024,.034,'wood')
    door_frame(p,.76,-1.85,.98,b,2.16)
    box(p,1.22,-1.35,1.53,.075,.86,2.08,'paint')
    for zz in (.76,1.55,2.31):box(p,1.18,-1.35,zz,.04,.78,.055,'wood')
    for x in (-3.47,3.47):box(p,x,-1.85,1.70,.11,.16,2.44,'wood')
    p.finish()
    p=Part('Bari | hip roof, folded seams and porch canopy')
    roof(p,0,.31,8.02,5.20,3.08,4.56,True);shade(p,0,-2.92,-1.70,7.88,2.65,3.12,'rust');p.finish()
    p=Part('Bari | veranda columns, rails and collar beams')
    for x in (-3.64,-1.38,1.94,3.64):
        box(p,x,-2.68,.49,.20,.20,.25,'brick')
        stem(p,(x,-2.68,.62),(x,-2.68,2.67),.063)
        delta=-.33 if x>0 else .33
        stem(p,(x,-2.68,2.23),(x+delta,-2.68,2.63),.038)
    for x0,x1 in [(-3.61,-1.38),(1.94,3.61)]:
        for z in (.75,1.28):stem(p,(x0,-2.68,z),(x1,-2.68,z),.029)
        for k in range(6):
            x=x0+(x1-x0)*(k+.5)/6; stem(p,(x,-2.68,.67),(x,-2.68,1.32),.018,nodes=False)
    p.finish()
    p=Part('Bari | charpoy, rolled mat and domestic pots')
    box(p,-2.23,.78,.89,1.43,2.03,.085,'weave')
    for xx in (-2.92,-1.54):
        for yy in (-.17,1.71):lathe(p,xx,yy,.48,[(0,.042),(.19,.036),(.38,.052),(.49,.034)],'wood',9)
        rectbeam(p,(xx,-.23,.90),(xx,1.76,.90),.075,.085,'wood')
    rug(p,-2.21,.52,.98,1.12,.939)
    cyl(p,(-2.78,1.55,1.05),(-1.66,1.55,1.05),.12,.12,'cloth',12)
    for i in range(3):
        xx=2.47+i*.31;yy=1.82-.05*i;scale=1-.15*i
        lathe(p,xx,yy,.48,[(h*scale,r*scale)for h,r in [(0,.11),(.09,.16),(.25,.17),(.32,.085),(.35,.102)]],'clay',16)
    bench(p,-2.47,-2.18,.83,.99,.32)
    p.finish()
def ghat():
    p=Part('Ghat | worn upper landing and stone treads')
    box(p,0,1.91,-.17,4.05,2.10,.34,'concrete')
    z=0.;n=9;step=.405;riser=.165
    for i in range(n):
        yy=.868-step*(i+.5);w=3.55-i*.067;zt=-(i+1)*riser
        # Each tread is grounded to the common footing, with a visible nosing and joints.
        # Continuous mortar bed: slab joints remain visible, but no open slit through a tread.
        box(p,0,yy,zt-.0415,w-.01,step+.002,.080,'stone')
        for j in range(3):
            sw=w/3; xx=-w/2+sw*(j+.5); box(p,xx,yy,(zt-1.77)/2,sw-.012,step-.011,zt+1.77,'stone' if (i+j)%4==0 else 'concrete')
        box(p,0,yy-step*.47,zt-.025,w+.035,.065,.055,'stone')
    p.finish()
    p=Part('Ghat | stepped side brick cheeks')
    for s in (-1,1):
        for i in range(n):
            yy=.868-step*(i+.5);zt=-(i+1)*riser; w=3.55-i*.067
            xx=s*(w/2+.128); box(p,xx,yy,(zt+.22-1.79)/2,.245,step,zt+.22+1.79,'brick')
            box(p,xx,yy,zt+.235,.268,step+.012,.048,'stone')
    p.finish()
    p=Part('Ghat | tied bamboo handhold and mooring posts')
    for s in (-1,1):
        x=s*1.7
        for yy,bot,top in [(1.49,-.27,1.06),(-1.03,-.96,.26),(-2.59,-1.65,-.38)]:
            stem(p,(x,yy,bot),(x+s*.016,yy,top),.046)
        stem(p,(x,1.53,.91),(x,-1.04,.10),.033)
        stem(p,(x,-1.04,.10),(x,-2.62,-.54),.033)
        for yy,hh in [(1.49,.9),(-1.03,.10),(-2.59,-.53)]:
            for f in range(3):cyl(p,(x,yy,hh+.017*f),(x,yy,hh+.017*f+.012),.060,.061,'wood',10)
    p.finish()
ART=[('tea-stall',tea),('homestead',house),('pond-ghat',ghat)]
collections=[]
for name,fn in ART:
    C=bpy.data.collections.new(name);bpy.context.scene.collection.children.link(C);fn()
    obs=list(C.objects)
    for ob in bpy.context.selected_objects:ob.select_set(False)
    for ob in obs:ob.select_set(True)
    bpy.context.view_layer.objects.active=obs[0]
    bpy.ops.export_scene.gltf(filepath=str(O/'models'/(name+'.glb')),export_format='GLB',use_selection=True,export_texcoords=True,export_normals=True,export_yup=True,export_cameras=False,export_lights=False,export_animations=False,export_materials='EXPORT',export_extras=False)
    collections.append(C)
# Keep the native collection geometry with its original pivots and move parents apart only for the kit display.
for C,dx in zip(collections,(-8.6,0,7.7)):
    root=bpy.data.objects.new(C.name+' | collection origin',None);C.objects.link(root)
    for ob in list(C.objects):
        if ob!=root:ob.parent=root
    root.location.x=dx;root.empty_display_size=.35
for ob in bpy.context.selected_objects:ob.select_set(False)
bpy.context.scene.render.fps=24
for sc in bpy.data.screens:
    for ar in sc.areas:
        if ar.type=='VIEW_3D':
            ar.spaces.active.shading.color_type='TEXTURE'
            ar.spaces.active.region_3d.view_distance=24
bpy.context.preferences.filepaths.save_version=0
os.chdir(O/'source')
bpy.ops.wm.save_as_mainfile(filepath=str(O/'source'/'delta-heritage-kit.blend'),compress=False)

# Blender writes the author's machine-specific paths into packed images and the file browser.
# Keep the portable .blend self contained, using shorter NUL-padded paths (no DNA offsets change).
import gzip,tempfile
out=O/'source'/'delta-heritage-kit.blend'
raw=out.read_bytes()
for src,dst in [(str(A/(name+'.png')), '//textures/'+name+'.png') for name in ('color','orm','normal')]+[(str(out),'//'+out.name),(str(Path.home()),'//'),(tempfile.gettempdir().rstrip('/')+'/','//')]:
    a,b=os.fsencode(src)+b'\0',os.fsencode(dst)+b'\0'
    if len(a)>=len(b):raw=raw.replace(a,b.ljust(len(a),b'\0'))
out.write_bytes(gzip.compress(raw,compresslevel=7,mtime=0))
