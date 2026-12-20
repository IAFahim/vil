"""Recover the original common kit maps from its public GLB and paint an original Bengali sign atlas."""
import sys,struct,json
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont,features
import numpy as np
glb, out=map(Path,sys.argv[1:3]);out.mkdir(parents=True,exist_ok=True)
d=glb.read_bytes();n,=struct.unpack_from('<I',d,12);j=json.loads(d[20:20+n]);binary=d[n+28:]
for obj in j['images']:
 v=j['bufferViews'][obj['bufferView']];off=v.get('byteOffset',0);(out/(obj['name']+'.png')).write_bytes(binary[off:off+v['byteLength']])
assert features.check('raqm'), 'Pillow with complex Bengali text shaping is required'
font=Path(sys.argv[3]) if len(sys.argv)>3 else Path('/usr/share/fonts/truetype/noto/NotoSansBengali-Bold.ttf')
if not font.exists():raise ValueError('Pass a local Bengali OpenType font as the third argument')
# One large top sign with four small bay signs, all physically mapped through the same material.
rng=np.random.default_rng(720615);W,H=768,384
im=Image.new('RGB',(W,H),(31,73,66));dr=ImageDraw.Draw(im)
def sign(rect,bg,border,txt,sz):
 x,y,w,h=rect;dr.rectangle((x,y,x+w-1,y+h-1),fill=bg)
 dr.rounded_rectangle((x+7,y+7,x+w-8,y+h-8),radius=5,outline=border,width=3)
 f=ImageFont.truetype(str(font),sz);bb=dr.textbbox((0,0),txt,font=f,language='bn',direction='ltr'); xx=x+(w-(bb[2]-bb[0]))/2-bb[0];yy=y+(h-(bb[3]-bb[1]))/2-bb[1]
 dr.text((xx,yy),txt,font=f,fill='#efe5bf',language='bn',direction='ltr')
 for a,b in [(x+14,y+14),(x+w-15,y+14),(x+14,y+h-15),(x+w-15,y+h-15)]:
  dr.ellipse((a-2,b-2,a+2,b+2),fill='#536059')
sign((0,0,768,170),'#25594d','#c49e58','কদমতলা হাট',89)
spec=[('মাছ','#356979'),('চাল','#9a6b3a'),('সবজি','#577444'),('মসলা','#985843')]
for i,(label,bg) in enumerate(spec):sign((i*192,171,192,107),bg,'#d2b16f',label,51)
sign((0,279,768,105),'#445d65','#d2b16f','নদীর ঘাট',62)
v=np.asarray(im).astype(float);noise=rng.normal(0,3,(H,W,1))+2.6*np.sin(np.arange(H)[:,None,None]*.13)
Image.fromarray(np.uint8(np.clip(v+noise,0,255))).quantize(128,dither=Image.Dither.NONE).save(out/'signs.png',optimize=True)

# Deterministic addon atlas saved beside the four original packed inputs.
from rice_surfaces import make
make(Path(sys.argv[2])/'rice-corner.png')
