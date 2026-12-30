import sys,json,re,subprocess,concurrent.futures,io
from pathlib import Path
# Windows, Python 3.12. Install pillow imageio-ffmpeg arabic-reshaper python-bidi.
import imageio_ffmpeg,arabic_reshaper
from bidi.algorithm import get_display
from PIL import Image,ImageDraw,ImageFont
root=Path(__file__).resolve().parents[1]
out=root/'storage/app/private/labs'
out.mkdir(parents=True,exist_ok=True)
cat={s['slug']:s for s in json.loads((root/'database/skill-catalog.json').read_text('utf8'))['skills'] if s['kind']=='skill'}
rows=json.loads((root/'database/practice.json').read_text('utf8'))
assert cat.keys()==rows.keys()
def font(size,name='arialbd'):
 return ImageFont.truetype('C:/Windows/Fonts/'+name+'.ttf',size,layout_engine=ImageFont.Layout.BASIC)
def rtl(s):return get_display(arabic_reshaper.reshape(s),base_dir='R')
def render(key):
 s=cat[key];r=rows[key]; frames=[]
 for n,(tag,body,arab) in enumerate([('OBJECTIVE',s['outcome'],False),('EXAMPLE',r['ar'].split('. ')[0],True),('YOUR TURN',r['ar'].split('. ',1)[-1],True)]):
  im=Image.new('RGB',(1280,720),'#0b192b');d=ImageDraw.Draw(im)
  def put(x,y,t,f,color='#eff6ff',anchor='lt'):d.text((x,y),t,font=f,fill=color,anchor=anchor)
  put(64,54,'SKILLPATH    /    PRACTICE',font(24),'#66e2ca')
  put(1210,54,'0%d    /    03'%(n+1),font(24),'#b5cce7','rt')
  put(64,121,s['name'],font(51))
  d.rounded_rectangle((64,218,1216,426),22,'#152e48')
  def wrap(t,f,width,ar=False):
   lines=['']
   for word in t.split():
    test=(lines[-1]+' '+word).strip()
    if f.getlength(rtl(test) if ar else test)>width:lines.append(word)
    else:lines[-1]=test
   return lines
  f=font(30,'consola');ls=wrap(r['code'],f,1080)
  for j,l in enumerate(ls):put(100,304-22*(len(ls)-1)+44*j,l,f,'#a3f7d8')
  put(66,474,tag,font(23),'#f2bd71')
  f=font(38 if arab else 34,'arial');ls=wrap(body,f,1135,arab)
  assert len(ls)<=3,key
  for j,l in enumerate(ls):put(1210 if arab else 66,529+49*j,rtl(l) if arab else l,f,anchor='rt' if arab else 'lt')
  d.rectangle((0,711,1280*(n+1)//3,720),'#66e2ca')
  buf=io.BytesIO();im.save(buf,'BMP');frames.append(buf.getvalue())
 dest=out/(key+'.mp4')
 subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(),'-loglevel','error','-y','-f','image2pipe','-framerate','1/12','-vcodec','bmp','-i','-','-vf','fps=2','-c:v','libx264','-threads','2','-preset','veryfast','-crf','18','-pix_fmt','yuv420p','-movflags','+faststart',str(dest)],input=b''.join(frames),check=True)
with concurrent.futures.ThreadPoolExecutor(4) as pool:list(pool.map(render,sys.argv[1:] or rows))
print('done',len(rows))
