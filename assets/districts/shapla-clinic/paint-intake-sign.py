from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, features
import sys

output,bengali,latin=map(Path,sys.argv[1:])
assert features.check_feature('raqm'), 'A Pillow build with RAQM shaping is required'
im=Image.new('RGB',(512,224),(34,84,81))
p=ImageDraw.Draw(im)
cream=(249,239,207)
p.rounded_rectangle((10,10,502,214),radius=8,outline=(153,186,164),width=3)
p.line((133,41,133,178),fill=(153,186,164),width=2)
for k in (-1,1):
 p.polygon([(73,133),(73+k*34,120),(73+k*32,74),(73,84)],outline=cream,width=4)
 p.line((73+k*24,99,73+k*5,105),fill=cream,width=3)
 p.line((73+k*24,109,73+k*5,115),fill=cream,width=3)
p.line((73,84,73,133),fill=cream,width=3)
bn=ImageFont.truetype(str(bengali),68,layout_engine=ImageFont.Layout.RAQM)
en=ImageFont.truetype(str(latin),27)
p.text((315,89),'নিবন্ধন',font=bn,fill=cream,language='bn',direction='ltr',anchor='mm')
p.text((315,156),'REGISTRATION',font=en,fill=cream,anchor='mm')
im.save(output,optimize=True)
