"""Regenerate original workspace visual assets (development only; Python + VTK/Pillow/numpy).
The Next.js app has no Python or VTK runtime dependency.
Run from the repository root: python scripts/render_workspace.py
"""
from pathlib import Path
import itertools, math, random, sys, time
import numpy as np
from PIL import Image, ImageFilter
import vtk
from vtk.util.numpy_support import numpy_to_vtk, vtk_to_numpy

ROOT = Path(__file__).resolve().parent.parent / 'public' / 'workspace'
ROOT.mkdir(parents=True, exist_ok=True)
(ROOT/'scenes').mkdir(exist_ok=True)
(ROOT/'products').mkdir(exist_ok=True)
RNG=np.random.default_rng(32)

def color(h):
    h=h.lstrip('#'); return tuple(int(h[i:i+2],16)/255 for i in (0,2,4))

def tex_from_array(arr):
    arr=np.ascontiguousarray(np.flipud(arr).astype(np.uint8)); h,w,c=arr.shape
    im=vtk.vtkImageData(); im.SetDimensions(w,h,1); im.GetPointData().SetScalars(numpy_to_vtk(arr.reshape(-1,c),deep=True,array_type=vtk.VTK_UNSIGNED_CHAR))
    t=vtk.vtkTexture(); t.SetInputData(im); t.InterpolateOn(); t.MipmapOn(); t.RepeatOn(); return t

def noise(w,h,scale_x,scale_y):
    a=RNG.integers(0,256,(max(2,scale_y),max(2,scale_x)),dtype=np.uint8)
    return np.asarray(Image.fromarray(a).resize((w,h),Image.Resampling.BICUBIC)).astype(float)/255-.5

def wood(base, size=512):
    x,y=np.meshgrid(np.arange(size),np.arange(size)); wave=noise(size,size,4,36)
    grain=.12*np.sin((y+wave*24+4*np.sin(x/45))*1.7)+.20*noise(size,size,8,96)+.08*noise(size,size,30,256)+.16*noise(size,size,5,22)
    arr=np.array(color(base))*255*(1+grain[...,None]); return tex_from_array(np.clip(arr,0,255))

def fabric(base,mesh=False):
    n=384; x,y=np.meshgrid(np.arange(n),np.arange(n)); s=.08*noise(n,n,110,110)+.065*np.cos(x*np.pi/2)*np.cos(y*np.pi/2)
    if mesh:s+=.19*(np.cos(x*np.pi/3)*np.cos(y*np.pi/3))
    return tex_from_array(np.clip(np.array(color(base))*255*(1+s[...,None]),0,255))

def screen():
    n=512; w=768; x,y=np.meshgrid(np.linspace(0,1,w),np.linspace(0,1,n));
    a=np.zeros((n,w,3)); bg=np.array([26,46,46]); fg=np.array([110,151,133]); v=.45+.32*np.sin(x*2.8+y*2.1)+.18*np.cos(y*5.5-x*2); a[:]=bg+v[...,None]*(fg-bg)
    for k,(h,c) in enumerate([(0.63,(101,135,112)),(.72,(62,107,98)),(.84,(39,74,72))]):
        line=h+np.sin(x*(7-k)+k)*.06+np.cos(x*14+k)*.03; a[y>line]=np.array(c)
    a+=noise(w,n,200,200)[...,None]*3
    return tex_from_array(np.clip(a,0,255))

OAK=wood('b98e5d'); WALNUT=wood('88654a'); FLOOR=wood('bfa487'); MESH=fabric('454c49',True); LINEN=fabric('b99b78'); SCREEN=screen()

# Model primitives. Rounded boxes use real bevel geometry and explicit smooth normals.
cache={}
def box_mesh(dims,r):
    key=(dims,r)
    if key in cache:return cache[key]
    half=np.array(dims)/2; r=min(r,*half*.94); inner=half-r
    pts=vtk.vtkPoints(); polys=vtk.vtkCellArray(); normals=vtk.vtkFloatArray(); normals.SetNumberOfComponents(3); normals.SetName('Normals'); uv=vtk.vtkFloatArray();uv.SetNumberOfComponents(2);uv.SetName('UV')
    def coords(h):
        if r<=0:return [-h,h]
        return sorted(set([-h,-h+r*.18,-h+r*.5,-h+r,0,h-r,h-r*.5,h-r*.18,h]))
    for axis in range(3):
      u=(axis+1)%3; v=(axis+2)%3; us=coords(half[u]);vs=coords(half[v])
      for sign in [-1,1]:
        off=pts.GetNumberOfPoints()
        for vv in vs:
          for uu in us:
            q=np.zeros(3);q[axis]=sign*half[axis];q[u]=uu;q[v]=vv
            p=np.clip(q,-inner,inner);n=q-p
            if r==0:n=np.zeros(3);n[axis]=sign; p=q
            else:n=n/np.linalg.norm(n);p=p+r*n
            pts.InsertNextPoint(*p);normals.InsertNextTuple(n);uv.InsertNextTuple((uu/(2*half[u])+.5,vv/(2*half[v])+.5))
        for j in range(len(vs)-1):
          for i in range(len(us)-1):
            a=off+j*len(us)+i;b=a+1;c=b+len(us);d=a+len(us);ids=(a,b,c,d) if sign==1 else (d,c,b,a)
            polys.InsertNextCell(4)
            for idx in ids:polys.InsertCellPoint(idx)
    pd=vtk.vtkPolyData();pd.SetPoints(pts);pd.SetPolys(polys);pd.GetPointData().SetNormals(normals);pd.GetPointData().SetTCoords(uv)
    mapper=vtk.vtkPolyDataMapper();mapper.SetInputData(pd);cache[key]=mapper;return mapper

def actor(mapper,center,hex,texture=None,rotate=(0,0,0),rough=.65,metal=0):
    a=vtk.vtkActor();a.SetMapper(mapper);a.SetPosition(*center);a.SetOrientation(*rotate)
    p=a.GetProperty();p.SetInterpolationToPhong();p.SetColor(*color(hex));p.SetAmbient(.48);p.SetDiffuse(.68);p.SetSpecular(.18+(1-rough)*.27);p.SetSpecularPower(8+(1-rough)*70)
    if metal:p.SetSpecularColor(.85,.88,.86)
    if texture:a.SetTexture(texture);p.SetColor(1,1,1)
    return a

def box(c,d,hex,r=.014,texture=None,rot=(0,0,0),rough=.65,metal=0):return actor(box_mesh(tuple(d),r),c,hex,texture,rot,rough,metal)

sphere_source=vtk.vtkSphereSource();sphere_source.SetThetaResolution(24);sphere_source.SetPhiResolution(16);sphere_source.SetRadius(1);sphere_mapper=vtk.vtkPolyDataMapper();sphere_mapper.SetInputConnection(sphere_source.GetOutputPort())
def ell(c,d,hex,rot=(0,0,0),rough=.8):
    a=actor(sphere_mapper,c,hex,rotate=rot,rough=rough);a.SetScale(*d);return a

def cyl(a,b,r,hex,rough=.5,segments=24):
    a=np.array(a);b=np.array(b);v=b-a;l=np.linalg.norm(v);src=vtk.vtkCylinderSource();src.SetRadius(r);src.SetHeight(l);src.SetResolution(segments);src.CappingOn();m=vtk.vtkPolyDataMapper();m.SetInputConnection(src.GetOutputPort());out=actor(m,(a+b)/2,hex,rough=rough);unit=v/l;ref=np.array([0,1,0]);axis=np.cross(ref,unit);theta=np.degrees(np.arccos(np.clip(np.dot(ref,unit),-1,1)))
    if np.linalg.norm(axis)>1e-8:out.RotateWXYZ(theta,*axis)
    elif theta>90:out.RotateX(180)
    return out

def cone(c,r1,r2,h,hex):
    # Frustum with side normals, capped top/bottom.
    pts=vtk.vtkPoints(); cells=vtk.vtkCellArray(); n=32
    for z,r in [(-h/2,r1),(h/2,r2)]:
      for i in range(n):
        t=2*math.pi*i/n;pts.InsertNextPoint(r*math.cos(t),r*math.sin(t),z)
    for i in range(n):
      cells.InsertNextCell(4)
      for j in (i,(i+1)%n,(i+1)%n+n,i+n):cells.InsertCellPoint(j)
    for order in (list(range(n-1,-1,-1)),list(range(n,2*n))):
      cells.InsertNextCell(n)
      for j in order:cells.InsertCellPoint(j)
    p=vtk.vtkPolyData();p.SetPoints(pts);p.SetPolys(cells);f=vtk.vtkPolyDataNormals();f.SetInputData(p);f.SetFeatureAngle(50);m=vtk.vtkPolyDataMapper();m.SetInputConnection(f.GetOutputPort());return actor(m,c,hex,rough=.7)

def leaf(base,tip,width,hex):
    a=np.array(base);b=np.array(tip);v=b-a;l=np.linalg.norm(v);out=ell((a+b)/2,(width,l*.52,width*.18),hex,rough=.8);u=v/l;axis=np.cross([0,1,0],u);angle=np.degrees(np.arccos(np.clip(u[1],-1,1)))
    if np.linalg.norm(axis)>1e-8:out.RotateWXYZ(angle,*axis)
    return out

# Hand-crafted original models, dimensions in meters.
def desk(id):
    if id=='oak':
      out=[box((0,.34,.755),(1.75,.77,.054),'ba9163',.024,OAK)]
      for x in [-.78,.78]:
        for y in [.03,.65]:
          out.append(box((x,y,.355),(.066,.066,.70),'494642',.008))
          out.append(box((x,y,.013),(.079,.079,.025),'292b29',.005))
        out.append(box((x,.34,.68),(.047,.63,.045),'494642',.005))
      out+=[box((0,.65,.675),(1.53,.045,.08),'494642',.005),box((0,.08,.703),(1.52,.04,.035),'9a7958',.003)]
    else:
      out=[box((0,.34,.755),(1.75,.77,.052),'f3f1e8',.021)]
      for x in [-.73,.73]:
        out+=[box((x,.35,.34),(.095,.102,.67),'d7d8d4',.009),box((x,.35,.045),(.105,.69,.07),'d7d8d4',.012),box((x,.35,.014),(.125,.64,.015),'595c57',.004),box((x,.35,.50),(.075,.079,.39),'edede7',.008)]
      out+=[box((0,.4,.68),(1.47,.12,.065),'d7d8d4',.008),box((.69,-.028,.70),(.13,.07,.027),'353b38',.006)]
      for x in [.66,.69,.72]:out.append(box((x,-.065,.703),(.016,.006,.007),'b7c7ba',.002))
    return out

def chair(id):
    x=.12;y=-.55;out=[];dark='343a38' if id=='mesh' else '534a40'
    out+=[cyl((x,y,.115),(x,y,.36),.038,'414745',.22),cyl((x,y,.27),(x,y,.44),.026,'a6aaa6',.18)]
    for i in range(5):
      t=2*math.pi*i/5+.4; end=(x+.29*math.cos(t),y+.29*math.sin(t),.075)
      out+=[cyl((x,y,.14),end,.024,dark,.38),cyl((end[0],end[1],.077),(end[0],end[1],.036),.014,dark),ell((end[0],end[1],.039),(.037,.023,.035),'292e2b',rough=.4)]
    if id=='mesh':
      out+=[box((x,y,.46),(.52,.51,.105),'4b5350',.049,MESH),box((x,y-.23,.65),(.083,.084,.35),'353c39',.019,rot=(-8,0,0)),box((x,y-.215,.84),(.51,.085,.48),'333b38',.039,rot=(-8,0,0)),box((x,y-.266,.84),(.446,.024,.399),'515957',.012,MESH,(-8,0,0)),box((x,y-.29,.735),(.39,.045,.065),'626b66',.02,rot=(-8,0,0))]
      for xx in [x-.27,x+.27]:
        out+=[box((xx,y-.03,.56),(.052,.068,.20),'3c4541',.013),box((xx,y-.025,.665),(.09,.29,.041),'404643',.017)]
      # headrest on an adjustable stem
      out+=[box((x,y-.24,1.10),(.07,.045,.12),'434b47',.009),box((x,y-.24,1.16),(.30,.09,.108),'3c4541',.044,MESH,(-8,0,0))]
    else:
      out+=[box((x,y,.46),(.53,.51,.12),'b99b78',.055,LINEN),box((x,y-.235,.76),(.52,.145,.43),'b99b78',.068,LINEN,(-9,0,0)),box((x,y-.272,.59),(.085,.055,.22),'4d463d',.013)]
      for xx in [x-.26,x+.26]:
        out+=[cyl((xx,y-.1,.45),(xx,y-.10,.65),.025,'5b5147'),box((xx,y-.015,.66),(.085,.32,.063),'b99b78',.028,LINEN)]
      out+=[box((x,y-.306,.82),(.37,.012,.013),'a28768',.005,rot=(-9,0,0))]
    return out

def monitor(x,z=.0,angle=0):
    y=.52;out=[box((x,y-.02,.797),(.27,.22,.025),'4b504e',.012,rough=.35),box((x,y+.055,.96),(.065,.065,.31),'4b504e',.012,rough=.32),box((x,y,1.137),(.57,.055,.344),'262c2b',.013,rot=(0,0,angle),rough=.27),box((x,y-.03,1.142),(.545,.006,.315),'1f3434',.003,SCREEN,rot=(0,0,angle),rough=.2),box((x,y-.035,.979),(.055,.006,.003),'a9b0ab',.001)]
    return out

def lamp():
    x=.70;y=.48;out=[cyl((x,y,.784),(x,y,.808),.105,'c18c52',.30),cyl((x,y,.806),(x,y,1.17),.019,'bb8751',.28),cyl((x,y,1.17),(x-.10,y-.025,1.26),.018,'bb8751',.28),cyl((x-.10,y-.025,1.26),(x-.21,y-.075,1.215),.020,'bb8751',.28),cone((x-.21,y-.075,1.16),.108,.042,.11,'c4945c'),ell((x-.21,y-.075,1.107),(.085,.085,.012),'e7d7ac',rough=.25)]
    return out

def plant(x=-.72,y=.39,z=.784,scale=1):
    out=[cone((x,y,z+.067*scale),.064*scale,.096*scale,.13*scale,'b77e60'),cyl((x,y,z+.119*scale),(x,y,z+.133*scale),.082*scale,'635440')]
    rng=random.Random(15)
    for i in range(11):
      a=i*2.399;h=rng.uniform(.13,.30)*scale;r=rng.uniform(.075,.15)*scale;base=(x,y,z+.13*scale);tip=(x+math.cos(a)*r,y+math.sin(a)*r,z+.13*scale+h)
      mid=(x+math.cos(a)*r*.32,y+math.sin(a)*r*.32,z+.13*scale+h*.55)
      out+=[cyl(base,mid,.0045*scale,'647b42',segments=10),leaf(mid,tip,.034*scale,['3c6d4d','64864e','4a7951','779658'][i%4])]
    return out

def keyboard():
    out=[box((-.1,.11,.793),(.43,.14,.016),'e7e5db',.01),box((.235,.10,.798),(.067,.10,.028),'e7e5db',.014),box((.235,.075,.814),(.005,.018,.005),'6e746d',.002)]
    for row in range(5):
      for j in range(14):out.append(box((-.296+j*.029,.057+row*.025,.805),(.024,.019,.008),'f1efe7' if j%7 else 'd9ded6',.003))
    return out

# Scene set: window opening and room architecture, original materials, soft daylight.
def room():
    out=[box((0,-.55,-.045),(4.8,4.3,.09),'c6aa86',0,FLOOR),box((0,1.43,1.40),(4.8,.12,2.8),'eae7de',0),box((-2.35,-.44,1.4),(.12,3.9,2.8),'e4e2d9',0)]
    # Wall panel with a large recessed window (window geometry sits in front of wall).
    wx=-1.05;wz=1.69;ww=1.63;wh=1.55
    out+=[box((wx,1.351,wz),(ww+.13,.06,wh+.13),'c9c4b9',.014),box((wx,1.308,wz),(ww,.025,wh),'c4d3c8',.005),box((wx,1.284,wz+.18),(ww-.07,.016,wh-.43),'dce8dc',.002)]
    # Soft hand-generated tropical garden, with layered palm foliage.
    from PIL import ImageDraw
    garden=Image.new('RGB',(900,850),'#d5e1d7');draw=ImageDraw.Draw(garden);rng=random.Random(133)
    for row in range(850):
      t=row/850;draw.line((0,row,900,row),fill=tuple(round(a+(b-a)*t) for a,b in zip((220,232,221),(139,164,128))))
    for i in range(16):
      x=rng.randint(-80,980);y=rng.randint(430,960);h=rng.randint(240,690);lean=rng.randint(-160,160);top=(x+lean,y-h);palette=['#96ae91','#849f80','#789577','#72906e','#628466','#a3b79a'];c=palette[i%len(palette)]
      draw.line([(x,y),(x+lean*.45,y-h*.50),top],fill=c,width=rng.randint(8,15))
      for j in range(7):
        angle=(j-3)*.48;length=rng.randint(105,230);tx=top[0]+math.cos(angle)*length*(1 if j%2 else -1);ty=top[1]+math.sin(angle)*length*.65+35;curve=((top[0]+tx)*.5, min(top[1],ty)-30)
        draw.line([top,curve,(tx,ty)],fill=c,width=4)
        for k in range(1,11):
          t=k/11;px=(1-t)**2*top[0]+2*t*(1-t)*curve[0]+t*t*tx;py=(1-t)**2*top[1]+2*t*(1-t)*curve[1]+t*t*ty;size=(1-t)*45+8
          draw.polygon([(px,py),(px-10,py+size*.8),(px+11,py+size),(px+6,py+10)],fill=c)
    garden=garden.filter(ImageFilter.GaussianBlur(3.0));out.append(box((wx,1.271,wz),(ww-.065,.012,wh-.065),'ffffff',.001,texture=tex_from_array(np.array(garden))))
    for xx in [wx-ww/2,wx,wx+ww/2]:out.append(box((xx,1.22,wz),(.041,.085,wh+.08),'efeee4',.007))
    for zz in [wz-wh/2,wz+.02,wz+wh/2]:out.append(box((wx,1.22,zz),(ww+.05,.085,.038),'efeee4',.007))
    out+=[box((wx,1.15,wz-wh/2-.035),(ww+.18,.25,.05),'d4c3a7',.012),box((0,1.33,.054),(4.67,.045,.108),'d2cec0',.005),box((-2.25,-.45,.054),(.045,3.7,.108),'d2cec0',.005)]
    # Wood plank seams. Material variation is subtle and avoids excessive visual noise.
    for i in range(17):
      yy=-2.53+i*.25;out.append(box((0,yy,.004),(4.62,.002,.002),'aa8f70',0))
      for xx in [-1.5+(i%3)*.36,.1+(i%3)*.36,1.7+(i%3)*.22]:out.append(box((xx,yy+.125,.004),(.002,.25,.002),'ae9375',0))
    # Flat woven rug, wall art and fixed interior details.
    out+=[box((.03,-.30,.016),(2.28,1.95,.03),'cfbfaa',.013,fabric('cfc4b2')),box((.03,-.30,.034),(2.10,1.78,.008),'c2b29b',.006,fabric('c8bca9'))]
    for x,z,w,h in [(0.60,1.98,.47,.60),(1.17,1.98,.47,.60)]:
      out+=[box((x,1.32,z),(w,.037,h),'997651',.008,texture=OAK),box((x,1.293,z),(w-.043,.008,h-.043),'f7f2e7',.004),ell((x-.04,1.28,z+.055),(.11,.004,.12),'b7a07e'),ell((x+.055,1.276,z-.06),(.11,.004,.10),'788f76')]
    # Natural linen curtain to the side of the window.
    for i in range(10):
      x=-2.04+i*.037;out.append(box((x,1.105+.035*math.cos(i*1.7),1.65),(.061,.10,1.92),'e4dfd1',.027,texture=fabric('e4dfd1')))
    out+=[cyl((-2.12,1.11,2.64),(-.09,1.11,2.64),.018,'9c8b72'),ell((-2.12,1.11,2.64),(.034,.034,.034),'9c8b72'),ell((-.09,1.11,2.64),(.034,.034,.034),'9c8b72')]
    return out

# Soft, physically motivated contact shadows: the alpha texture is original and generated.
def shadow_tex():
    n=128;y,x=np.mgrid[-1:1:complex(n),-1:1:complex(n)];r=x*x+y*y;alpha=np.exp(-4.3*r)*55;alpha[r>1]=0;arr=np.zeros((n,n,4),np.uint8);arr[:,:,:3]=[50,40,30];arr[:,:,3]=alpha.astype(np.uint8);return tex_from_array(arr)
SHADOW=shadow_tex()
def shadow(x,y,z,w,h,opacity=1):
    p=vtk.vtkPlaneSource();p.SetOrigin(x-w/2,y-h/2,z);p.SetPoint1(x+w/2,y-h/2,z);p.SetPoint2(x-w/2,y+h/2,z);m=vtk.vtkPolyDataMapper();m.SetInputConnection(p.GetOutputPort());a=actor(m,(0,0,0),'ffffff',SHADOW);a.GetProperty().LightingOff();a.GetProperty().SetOpacity(opacity);return a

def setup_renderer(width,height):
    r=vtk.vtkRenderer();r.SetBackground(*color('f3f0e8'));r.AutomaticLightCreationOff()
    # Main area-light direction, gentle fill and bounced warm light.
    for pos,focus,intensity,c in [((-3.2,-2.0,4.8),(0,.3,.8),.83,'fff0da'),((3.5,-3,3.0),(0,0,.7),.45,'eef0ef'),((0,2.0,4.5),(0,0,.7),.30,'f9f5e7')]:
      l=vtk.vtkLight();l.SetLightTypeToSceneLight();l.SetPosition(*pos);l.SetFocalPoint(*focus);l.SetIntensity(intensity);l.SetColor(*color(c));r.AddLight(l)
    r.SetUseSSAO(True);r.SetSSAORadius(.17);r.SetSSAOBias(.006);r.SetSSAOKernelSize(24);r.SetSSAOBlur(True)
    win=vtk.vtkRenderWindow();win.SetOffScreenRendering(1);win.AddRenderer(r);win.SetSize(width,height);win.SetMultiSamples(4)
    return r,win

def save(win,path):
    win.Render();f=vtk.vtkWindowToImageFilter();f.SetInput(win);f.ReadFrontBufferOff();f.Update();im=f.GetOutput();w,h,_=im.GetDimensions();arr=vtk_to_numpy(im.GetPointData().GetScalars()).reshape(h,w,-1);Image.fromarray(np.flipud(arr[:,:,:3])).save(path,'WEBP',quality=86,method=4)

def add(r,actors):
    for a in actors:r.AddActor(a)

def main():
    r,w=setup_renderer(1100,760);cam=r.GetActiveCamera();cam.SetPosition(2.48,-4.35,2.58);cam.SetFocalPoint(-.12,.34,1.01);cam.SetViewUp(0,0,1);cam.SetViewAngle(35);cam.SetClippingRange(.05,30)
    add(r,room());add(r,[shadow(0,.34,.044,2.28,1.24,.9),shadow(.12,-.55,.046,.98,.98,.9)])
    groups={'oak':desk('oak'),'cloud':desk('cloud'),'mesh':chair('mesh'),'lounge':chair('lounge'),'m1':monitor(-.06),'m2':monitor(-.35)+monitor(.27),'lamp':lamp(),'plant':plant(),'keyboard':keyboard()}
    for key,group in groups.items():
      if key in ('m1','m2'): group.extend([shadow(x,.50,.783,.48,.29,.7) for x in ([-.06] if key=='m1' else [-.35,.27])])
      if key=='lamp':group.append(shadow(.70,.48,.784,.31,.24,.8))
      if key=='plant':group.append(shadow(-.72,.39,.784,.26,.24,.8))
      if key=='keyboard':group.append(shadow(-.09,.11,.784,.52,.21,.7))
      add(r,group)
      for a in group:a.VisibilityOff()
    configs=list(itertools.product(['oak','cloud'],['mesh','lounge'],range(3),range(2),range(2),range(2)))
    if '--sample' in sys.argv: configs=[('oak','mesh',1,1,1,1)]
    t=time.monotonic()
    for i,(d,c,m,l,p,k) in enumerate(configs):
      name=f'{d}-{c}-{m}{l}{p}{k}.webp';path=ROOT/'scenes'/name
      if path.exists() and '--sample' not in sys.argv:continue
      visible={d,c,*([f'm{m}'] if m else []),*(['lamp'] if l else []),*(['plant'] if p else []),*(['keyboard'] if k else [])}
      for key,group in groups.items():
        for a in group:a.SetVisibility(key in visible)
      save(w,path)
      if i%12==0:print(f'{i+1}/{len(configs)} {name} {time.monotonic()-t:.1f}s',flush=True)
    if '--sample' in sys.argv:return
    # Matching product thumbnails, on a neutral product photography stage.
    r2,w2=r,w;r2.RemoveAllViewProps();w2.SetSize(360,264);r2.SetBackground(*color('eae7df'));camera=r2.GetActiveCamera();camera.ParallelProjectionOn();camera.SetViewUp(0,0,1);camera.SetClippingRange(.01,20)
    for id,g in [('oak',desk('oak')),('cloud',desk('cloud')),('mesh',chair('mesh')),('lounge',chair('lounge')),('monitor',monitor(0)),('lamp',lamp()),('plant',plant()),('keyboard',keyboard())]:
      r2.RemoveAllViewProps();add(r2,g);b=r2.ComputeVisiblePropBounds();cx=(b[0]+b[1])/2;cy=(b[2]+b[3])/2;cz=(b[4]+b[5])/2;sz=max(b[1]-b[0],b[3]-b[2],b[5]-b[4]);camera.SetFocalPoint(cx,cy,cz);camera.SetPosition(cx+sz*1.9,cy-sz*3.1,cz+sz*1.8);camera.SetParallelScale(sz*.50 if id in ('oak','cloud') else sz*.69);floor=box((cx,cy,b[4]-.015),(sz*8,sz*8,.025),'eae7df',0);add(r2,[floor,shadow(cx,cy,b[4]-.001,sz*1.25,sz*.9,.8)]);save(w2,ROOT/'products'/f'{id}.webp')
    print('Done',time.monotonic()-t,flush=True)

if __name__=='__main__':main()
