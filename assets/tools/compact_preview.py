"""Join the actual Blender GLB renders into a compact contact sheet: SRC_PNG_DIR OUTPUT_WEBP."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import sys
src=Path(sys.argv[1]); out=Path(sys.argv[2]);w=960
im=Image.new('RGB',(w,302),'#eee9dd'); d=ImageDraw.Draw(im)
try:
    h=ImageFont.truetype('DejaVuSans.ttf',16);l=ImageFont.truetype('DejaVuSans.ttf',13)
except OSError:
    h=ImageFont.load_default(size=16);l=ImageFont.load_default(size=13)
for i,(k,title,desc) in enumerate([('tea-stall','01   Chayer dokan','An open roadside tea stall'),('homestead','02   Veranda bari','A two-room veranda homestead'),('pond-ghat','03   Pukur ghat','Nine steps from earth to water')]):
    pic=Image.open(src/(k+'.png')).convert('RGB').resize((314,206),Image.Resampling.LANCZOS).filter(ImageFilter.UnsharpMask(1,45,3))
    x=4+i*320; im.paste(pic,(x,10))
    d.text((x+4,230),title,fill='#283e35',font=h);d.text((x+4,259),desc,fill='#596559',font=l)
out.parent.mkdir(parents=True,exist_ok=True);im.save(out,quality=87,method=6)
