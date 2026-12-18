"""Compare both meshes using their real glTF alpha-tested leaf pixels, not full support triangles."""
from pathlib import Path
import sys,json,math,struct,io,hashlib
import numpy as np
from PIL import Image
P=Path(sys.argv[1]);folder=Path(sys.argv[2]) if len(sys.argv)>2 else None
if folder:folder.mkdir(exist_ok=True,parents=True)
def load(path):
 d=path.read_bytes();N,=struct.unpack_from('<I',d,12);j=json.loads(d[20:20+N]);raw=d[N+28:]
 def view(i):v=j['bufferViews'][i];return raw[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']]
 def acc(i):
  a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];typ={5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']];col={'SCALAR':1,'VEC2':2,'VEC3':3}[a['type']];b=view(a['bufferView']);stride=v.get('byteStride',col*np.dtype(typ).itemsize)
  return np.ndarray((a['count'],col),dtype=typ,buffer=b,offset=a.get('byteOffset',0),strides=(stride,np.dtype(typ).itemsize))
 mats=j['materials'];images=[np.array(Image.open(io.BytesIO(view(q['bufferView']))).convert('RGBA'))[:,:,3]for q in j['images']]
 samples=[];allpos=[];tri_count=0
 for n in j['nodes']:assert not any(key in n for key in ['rotation','translation','scale','matrix'])
 for m in j['meshes']:
  for q in m['primitives']:
   a=q['attributes'];p=acc(a['POSITION']);uv=acc(a['TEXCOORD_0']);idx=acc(q['indices']).reshape(-1,3)
   mat=mats[q['material']];alpha=None
   if mat.get('alphaMode')=='MASK':
    assert mat['doubleSided'] and abs(mat.get('alphaCutoff',.5)-.5)<.0001
    alpha=images[j['textures'][mat['pbrMetallicRoughness']['baseColorTexture']['index']]['source']]
   allpos.extend(p);tri_count+=len(idx);samples.append((p,uv,idx,alpha))
 pos=np.array(allpos);return samples,(pos.min(0),pos.max(0)),tri_count
key='mango-shade';a,bb,nt=load(P/(key+'.glb'));b,bc,nl=load(P/(key+'-lod1.glb'))
def raster(ss,lim,basis,cut=0):
 N=192;pix=np.zeros((N,N),bool);center=(lim[0]+lim[1])/2;span=(lim[1]-lim[0]).max()*1.04
 for p,uv,idx,alpha in ss:
  projected=(p@basis.T-center)*(N/span)+N/2
  for tri in idx:
   if cut and (p[tri,1]<cut).all():continue
   vv=projected[tri];x0,y0=np.maximum(np.floor(vv.min(0)).astype(int),0);x1,y1=np.minimum(np.ceil(vv.max(0)).astype(int)+1,N)
   if x0>=x1 or y0>=y1:continue
   A,B,C=vv;v=B-A;w=C-A;det=v[0]*w[1]-w[0]*v[1]
   if abs(det)<1e-5:continue
   y,x=np.mgrid[y0:y1,x0:x1];px=x+.5-A[0];py=y+.5-A[1]
   u=(px*w[1]-w[0]*py)/det;vv2=(v[0]*py-px*v[1])/det;wt=1-u-vv2;good=(u>=0)&(vv2>=0)&(wt>=0)
   if alpha is not None and np.any(good):
    hu=uv[tri];z=wt[:,:,None]*hu[0]+u[:,:,None]*hu[1]+vv2[:,:,None]*hu[2];ii=np.clip((z[:,:,0]*alpha.shape[1]).astype(int),0,alpha.shape[1]-1);jj=np.clip((z[:,:,1]*alpha.shape[0]).astype(int),0,alpha.shape[0]-1)
    good&=alpha[jj,ii]>=128
   pix[y0:y1,x0:x1]|=good
 return pix
def hashf(name):return hashlib.sha256((P/name).read_bytes()).hexdigest()
rows=[];al=np.vstack([p for p,*_ in a]+[p for p,*_ in b])
for name,yaw in [('level-0',0),('level-45',45),('level-90',90),('overhead',None)]:
 if yaw is None:basis=np.array([[1,0,0],[0,0,1.]])
 else:
  ang=math.radians(yaw);basis=np.array([[math.cos(ang),0,-math.sin(ang)],[0,1,0]])
 q=al@basis.T;li=q.min(0),q.max(0);hi=raster(a,li,basis);lo=raster(b,li,basis)
 crown=raster(a,li,basis,cut=4.0);yy,xx=np.where(crown);occ=crown.sum()/((yy.max()-yy.min()+1)*(xx.max()-xx.min()+1))
 iou=(hi&lo).sum()/(hi|lo).sum(); rows.append({'view':name,'crownSolidFraction':round(occ,3),'lowerDetailIoU':round(iou,3)})
 if folder:
  Image.fromarray((hi[::-1]*255).astype('uint8')).save(folder/(name+'.png'));Image.fromarray((lo[::-1]*255).astype('uint8')).save(folder/(name+'-lod1.png'))
s={'id':key,'url':'assets/flora/shade-tree/'+key+'.glb','lowerDetailUrl':'assets/flora/shade-tree/'+key+'-lod1.glb','source':'assets/flora/shade-tree/'+key+'.blend','units':'meters','up':'+Y','origin':'centre of trunk at grade','triangles':nt,'lowerDetailTriangles':nl,'primitives':len(a),'boundsMin':[round(float(x),3)for x in bb[0]],'boundsMax':[round(float(x),3)for x in bb[1]],'bounds':[round(float(x),3)for x in bb[1]-bb[0]],'sha256':hashf(key+'.glb'),'lowerDetailSha256':hashf(key+'-lod1.glb'),'sourceSha256':hashf(key+'.blend'),'views':rows}
print(json.dumps(s,indent=2));(P/'manifest.json').write_text(json.dumps(s,indent=2)+'\n')
