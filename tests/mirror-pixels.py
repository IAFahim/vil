"""Exact screenshots of a mirrored shore, turn, light switch and relocated ghat actor camera."""
from pathlib import Path
import json,sys
import numpy as np
from PIL import Image
root=Path(sys.argv[1]); run=json.loads((root/'result.json').read_text());results=[]
for a in run['poses']:
 if a['variant']!=0:continue
 b=next(i for i in run['poses'] if i['variant']==1 and i['label']==a['label'])
 assert np.allclose(a['view'],b['view'],atol=1.e-4,rtol=0) and a['mainDraws']==b['mainDraws'] and a['mainTriangles']==b['mainTriangles']
 x,y=[np.array(Image.open(root/str(i)/(a['label']+'.png')).convert('RGB'),dtype=np.int16) for i in (0,1)]
 d=np.abs(x-y);results.append({'view':a['label'],'pixels':int(d.shape[0]*d.shape[1]),'changedPixels':int(np.any(d,axis=2).sum()),'max8bit':int(d.max()),'srgbMAE':float(d.mean())})
print(json.dumps({'scope':'RGB comparison of screenshot pairs from actual High scene, fixed ripple phase in screenshot windows only; all pixels compared. Live source moves and shadow/light changes exercised before deltas.','views':results},indent=2))
if any(r['changedPixels'] for r in results):sys.exit(2)
