"""Compact before/after actual render comparison from the same registered camera."""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont,ImageFilter
import sys
P,O=map(Path,sys.argv[1:3]);sheet=Image.new('RGB',(920,380),'#ece6d7');dr=ImageDraw.Draw(sheet)
try:f=ImageFont.truetype('DejaVuSans.ttf',15)
except OSError:f=ImageFont.load_default()
for j,(key,label)in enumerate([('before','Default stall · preserved for normal viewing'),('after','Close dressing · the same stall and vantage')]):
 p=Image.open(P/(key+'.png')).convert('RGB').resize((448,322),Image.Resampling.LANCZOS)
 p=p.filter(ImageFilter.UnsharpMask(.8,46,5));sheet.paste(p,(6+460*j,6));dr.text((10+460*j,344),label,fill='#33483a',font=f)
O.mkdir(exist_ok=True,parents=True);sheet.save(O/'preview.webp',quality=87,method=6)
img=Image.open(P/'detail.png').convert('RGB');img.thumbnail((650,465));img.save(O/'closer.webp',quality=86,method=6)
