"""Build original, reusable glTF models and product photography for the live room.
Development only: pip install vtk numpy pillow. Run from the project root:
    python scripts/build_room_assets.py
The web app loads local GLB files; no Python runtime or third-party model downloads.
Coordinates in this generator: X right, Y back, Z up (meters).
"""
from pathlib import Path
from collections import defaultdict
from io import BytesIO
import json, struct, math, hashlib, time
import numpy as np
from PIL import Image
import vtk
from vtk.util.numpy_support import vtk_to_numpy
import render_workspace as base
from render_workspace import box, ell, cyl, cone, plant, shadow, fabric, wood, color

ROOT = Path(__file__).resolve().parent.parent / 'public' / 'workspace'
for folder in ('models', 'products', 'previews'):
    (ROOT / folder).mkdir(parents=True, exist_ok=True)

# Models are authored at their final room positions. In glTF we convert to Y-up.
# No generated image combinations are required when adding a catalog item.
WALNUT = base.WALNUT
CREAM = fabric('e2d6c4')
SAGE = fabric('879b83')
SAND = fabric('c9b99f')


def room_back():
    original = base.room()
    # Preserve the original window, curtain and framed art; extend the architecture.
    details = []
    for actor in original[3:]:
        b = actor.GetBounds()
        if b[5] < .012:  # replace the original short plank seams
            continue
        if b[0] < -2.20 and b[1] < -2.17 and b[2] < 0:  # old left skirting
            continue
        if b[4] < .045 and b[5] < .075:  # rug becomes a selectable item
            continue
        details.append(actor)
    return [box((0,1.49,1.48),(7.8,.12,2.96),'eae7de',0),
            box((0,1.415,.056),(7.7,.05,.112),'cfcbbd',.003)] + details


def room_shell():
    out = [box((0,-1.85,-.045),(7.8,6.8,.09),'bfa487',0,base.FLOOR)]
    # Continuous plank seams; broad boards rather than a grid.
    for i in range(27):
        y=-5.16+i*.25
        out.append(box((0,y,.002),(7.7,.002,.002),'ab9273',0))
        for x in [-2.9+(i%3)*.28,-1.05+(i%3)*.28,.8+(i%3)*.28,2.65+(i%3)*.28]:
            out.append(box((x,y+.125,.002),(.002,.25,.002),'ab9273',0))
    # A built-in coffee bar. Appliances are independent rental selections.
    out += [box((2.65,-4.23,.44),(1.86,.58,.86),'d8cebb',.021),
            box((2.65,-4.23,.90),(1.96,.67,.075),'9c7751',.018,base.OAK),
            box((2.65,-4.23,.055),(1.78,.53,.11),'a7967d',.008)]
    for x in [2.06,2.65,3.24]:
        out += [box((x,-3.927,.48),(.55,.025,.72),'e6ded0',.012),box((x,-3.899,.68),(.16,.024,.021),'7b756a',.006)]
    # Architectural wall niche and a subtle sign above the bar.
    out += [box((2.65,-4.52,.985),(1.96,.08,.12),'c9b49a',.006)]
    # Keep the front and right open as a cutaway studio, allowing unobstructed orbit views.
    return out


def room_left():
    return [box((-3.86,-1.85,1.48),(.12,6.7,2.96),'e4e2d9',0),
            box((-3.78,-1.85,.056),(.045,6.62,.112),'cfcbbd',.003)]


def room_right():
    # Glazed opening in the right wall, with a garden image behind the frame.
    x=3.86; y=-2.0; z=1.64; width=2.04; height=1.60
    out=[box((x,-4.16,1.48),(.12,2.13,2.96),'eae7de',0),
         box((x,.28,1.48),(.12,2.51,2.96),'eae7de',0),
         box((x,y,.42),(.12,width,.84),'eae7de',0),
         box((x,y,2.70),(.12,width,.52),'eae7de',0)]
    original=base.room()
    garden=next((a.GetTexture() for a in original if a.GetTexture() is not None and a.GetBounds()[2]>1.25 and a.GetBounds()[5]>2.25 and a.GetBounds()[1]-a.GetBounds()[0]>1.2),None)
    out.append(box((x+.005,y,z),(.018,width-.04,height-.04),'c2d5c1',.002,garden))
    for yy in [y-width/2,y,y+width/2]:out.append(box((x-.075,yy,z),(.07,.045,height+.08),'efede4',.006))
    for zz in [z-height/2,z,z+height/2]:out.append(box((x-.075,y,zz),(.07,width+.06,.045),'efede4',.006))
    out.append(box((x-.15,y,z-height/2-.035),(.23,width+.17,.05),'d4c3a7',.01))
    return out


def room_front():
    # The entrance remains open so the interior feels like an actual studio.
    y=-5.19; door_x=.35; door_w=1.10
    out=[box((-2.05,y,1.48),(3.55,.12,2.96),'eae7de',0),box((2.39,y,1.48),(3.00,.12,2.96),'eae7de',0),
         box((door_x,y,2.61),(door_w,.12,.70),'eae7de',0)]
    for x in [door_x-door_w/2,door_x+door_w/2]:out.append(box((x,y,1.13),(.065,.16,2.26),'a38a6a',.005,base.OAK))
    out.append(box((door_x,y,2.24),(door_w+.1,.16,.075),'a38a6a',.006,base.OAK))
    return out


def walnut_desk():
    out=base.desk('oak')
    out[0].SetTexture(WALNUT)
    return out


def executive_chair():
    out=base.chair('lounge')
    texture=fabric('6d5142')
    for actor in out:
        if actor.GetTexture() is not None: actor.SetTexture(texture)
    # Taller padded upper back and head cushion.
    out += [box((.12,-.79,1.01),(.49,.15,.29),'765949',.064,texture,(-9,0,0)),
            box((.12,-.79,1.17),(.32,.12,.10),'765949',.043,texture,(-9,0,0))]
    return out


def keyboard():
    out=[box((-.09,.105,.795),(.43,.14,.018),'e7e5db',.009)]
    for row in range(5):
        for j in range(14):
            out.append(box((-.286+j*.029,.051+row*.025,.807),(.024,.019,.007),'f1efe7' if j%7 else 'd9ded6',0))
    return out


def mouse():
    return [ell((.255,.105,.801),(.035,.056,.020),'eae7de'),box((.255,.082,.818),(.006,.019,.005),'5e6963',.002)]


def laptop():
    x=-.595; y=.08
    out=[box((x,y,.794),(.315,.215,.014),'9a9e9b',.007,rough=.26),
         box((x,y+.10,.81),(.313,.015,.025),'515855',.004),
         box((x,y+.132,.916),(.315,.015,.218),'9a9e9b',.006,rot=(-16,0,0),rough=.3),
         box((x,y+.122,.918),(.294,.005,.197),'1c3838',.002,base.SCREEN,rot=(-16,0,0),rough=.35),
         box((x,y-.056,.803),(.102,.060,.003),'858b87',.004)]
    for row in range(5):
        for j in range(12):out.append(box((x-.136+j*.024,y-.012+row*.019,.805),(.020,.015,.004),'3d4542',0))
    return out


def headset():
    x=.66;y=.065;z=.795
    out=[ell((x-.064,y,z+.028),(.035,.045,.024),'333d38'),ell((x+.064,y,z+.028),(.035,.045,.024),'333d38')]
    for i in range(16):
        a=math.pi*i/16;b=math.pi*(i+1)/16
        out.append(cyl((x+.067*math.cos(a),y+.077*math.sin(a),z+.028),(x+.067*math.cos(b),y+.077*math.sin(b),z+.028),.009,'58655e',segments=12))
    return out


def speakers():
    out=[]
    for x in [-.80,.80]:
        out += [box((x,.67,.875),(.11,.10,.18),'363e3c',.014),box((x,.614,.875),(.096,.012,.16),'262e2b',.009),
                ell((x,.605,.847),(.035,.007,.035),'535d56'),ell((x,.605,.917),(.018,.005,.018),'8a938a')]
    return out


def deskmat():
    return [box((.055,.085,.7835),(.82,.36,.003),'788a77',.001,SAGE)]


def hub():
    out=[box((.48,.25,.798),(.17,.052,.026),'737d78',.007,rough=.28)]
    for x in [.425,.46,.495,.53]:out.append(box((x,.22,.80),(.019,.006,.012),'263330',.001))
    return out


def floorlamp():
    x=-3.43;y=-3.9
    return [cyl((x,y,.02),(x,y,.06),.19,'8b775a'),cyl((x,y,.055),(x,y,1.53),.026,'b39b78'),
            cone((x,y,1.53),.25,.15,.32,'e1cfaf'),ell((x,y,1.37),(.215,.215,.018),'f1e4cb')]


def rug():
    return [box((-2.48,-3.08,.017),(2.78,2.60,.028),'c9b99f',.013,SAND),
            box((-2.48,-3.08,.033),(2.56,2.38,.007),'c7b69c',.003,SAND)]


def floorplant():
    return plant(-3.38,-1.90,0,3.4)


def clock():
    x=-2.58;y=1.36;z=1.91
    out=[cyl((x,y+.035,z),(x,y-.022,z),.23,'8f7453'),cyl((x,y-.023,z),(x,y-.031,z),.207,'eee6d5')]
    for i in range(12):
        a=i*math.pi/6
        out.append(ell((x+.184*math.sin(a),y-.038,z+.184*math.cos(a)),(.009,.004,.009),'5a6057'))
    out += [cyl((x,y-.04,z),(x+.09,y-.04,z+.07),.009,'4f554b',segments=12),cyl((x,y-.04,z),(x-.03,y-.04,z+.144),.006,'4f554b',segments=12),ell((x,y-.045,z),(.017,.008,.017),'4f554b')]
    return out


def drawer():
    x=1.26;y=.26
    out=[box((x,y,.32),(.47,.51,.62),'c9b49a',.018,base.OAK)]
    for z in [.15,.35,.55]:out += [box((x,y-.263,z),(.435,.029,.18),'e4d5bd',.011),box((x,y-.285,z+.03),(.14,.018,.018),'5f6258',.004)]
    for xx in [x-.17,x+.17]:
        for yy in [y-.19,y+.19]:out.append(ell((xx,yy,.033),(.033,.026,.033),'414843'))
    return out


def shelf():
    x=2.97;y=.88
    out=[]
    for xx in [x-.42,x+.42]:
        for yy in [y-.20,y+.20]:out.append(box((xx,yy,.92),(.045,.045,1.84),'4a524b',.004))
    for z in [.12,.56,1.01,1.46,1.83]:out.append(box((x,y,z),(.91,.46,.04),'b98e5d',.008,base.OAK))
    for i in range(6):out.append(box((x-.31+i*.095,y+.02,1.15),(.065,.19,.24),'a3a994' if i%2 else 'd1b99a',.004))
    out += [box((x+.17,y,.73),(.28,.30,.27),'c6baa6',.012,SAND),box((x-.20,y,.73),(.28,.30,.27),'d1c4b0',.012,SAND),plant(x-.22,y,1.48,.75)[0]]
    out += plant(x+.18,y,1.48,.74)
    return out


def cabinet():
    x=-2.68;y=.93
    out=[box((x,y,.42),(1.22,.53,.80),'be9b70',.017,base.OAK),box((x,y,.84),(1.27,.58,.047),'ba9163',.012,base.OAK)]
    for xx in [x-.30,x+.30]:
        out += [box((xx,y-.273,.45),(.57,.026,.72),'d7c1a1',.01,base.OAK),box((xx+.18,y-.298,.48),(.022,.019,.13),'5b5e55',.005)]
    for xx in [x-.5,x+.5]:
        for yy in [y-.19,y+.19]:out.append(box((xx,yy,.035),(.065,.065,.07),'524a40',.005))
    return out


def whiteboard():
    x=1.95;y=.94
    out=[box((x,y,1.45),(1.00,.055,.74),'a5aaa0',.009),box((x,y-.035,1.45),(.94,.009,.68),'f4f4ec',.003),box((x,y-.065,1.08),(.94,.12,.035),'9ca298',.005)]
    for xx in [x-.42,x+.42]:out += [box((xx,y,.61),(.038,.05,1.20),'a5aaa0',.005),box((xx,y,.046),(.055,.52,.065),'a5aaa0',.006)]
    for i,c in enumerate(['c3ae78','91a48d','b0b6c4']):out.append(box((x-.26+i*.23,y-.043,1.54),(.15,.003,.15),c,0))
    return out


def sofa():
    x=-2.50;y=-3.98
    out=[box((x,y,.31),(1.92,.76,.38),'d2c4ad',.075,CREAM),box((x,y-.32,.69),(1.92,.20,.52),'d2c4ad',.09,CREAM)]
    for xx in [x-.93,x+.93]:out.append(box((xx,y,.53),(.17,.75,.40),'d2c4ad',.06,CREAM))
    for xx in [x-.44,x+.44]:
        out += [box((xx,y+.015,.53),(.83,.64,.16),'e2d6c4',.065,CREAM),box((xx,y-.265,.76),(.82,.20,.43),'e2d6c4',.07,CREAM,(-10,0,0))]
    for xx in [x-.78,x+.78]:
        for yy in [y-.27,y+.27]:out.append(box((xx,yy,.10),(.07,.07,.17),'8a684a',.013,base.OAK))
    out += [box((x-.65,y-.10,.76),(.34,.15,.34),'879b83',.063,SAGE,(-12,0,13)),box((x+.64,y-.10,.76),(.34,.15,.34),'ba9d7b',.063,SAND,(-12,0,-12))]
    return out


def coffee_table():
    x=-2.50;y=-2.68
    out=[ell((x,y,.42),(.58,.34,.055),'ac895f')]
    for a in [0,2*math.pi/3,4*math.pi/3]:out.append(cyl((x+.34*math.cos(a),y+.21*math.sin(a),.035),(x+.22*math.cos(a),y+.14*math.sin(a),.39),.034,'8f7051'))
    return out


def beanbag():
    x=-1.15;y=-3.55
    return [ell((x,y,.25),(.49,.49,.25),'b6a487'),ell((x,y-.09,.39),(.40,.36,.32),'b6a487',rot=(-14,0,0)),ell((x,y+.05,.35),(.40,.35,.14),'c2b095')]


def fan():
    x=3.30;y=-1.12
    out=[cyl((x,y,.015),(x,y,.055),.21,'d4d6cf'),cyl((x,y,.055),(x,y,1.07),.029,'b6bcb4'),cyl((x,y+.03,1.12),(x,y-.10,1.12),.095,'e5e7df')]
    for i in range(18):
        a=i*2*math.pi/18;b=(i+1)*2*math.pi/18
        out += [cyl((x+.22*math.cos(a),y-.12,1.12+.22*math.sin(a)),(x+.22*math.cos(b),y-.12,1.12+.22*math.sin(b)),.009,'d3d8ce',segments=10),cyl((x,y-.12,1.12),(x+.22*math.cos(a),y-.12,1.12+.22*math.sin(a)),.004,'bbc3b8',segments=8)]
    for i in range(3):
        a=i*2*math.pi/3;out.append(ell((x+.10*math.cos(a),y-.105,1.12+.10*math.sin(a)),(.11,.012,.04),'88988a',rot=(0,-math.degrees(a),0)))
    out.append(ell((x,y-.133,1.12),(.058,.021,.058),'dde2da'))
    return out


def espresso():
    x=2.06;y=-4.22;z=.938
    out=[box((x,y,z+.17),(.38,.39,.33),'c5c8c2',.027,rough=.24),box((x,y-.16,z+.20),(.38,.08,.38),'4d5751',.015),box((x,y+.17,z+.05),(.35,.20,.04),'424b47',.01),box((x,y+.17,z+.26),(.34,.08,.09),'343c38',.013)]
    out += [cyl((x,y+.20,z+.22),(x,y+.20,z+.17),.075,'8a918c',.25),cyl((x,y+.20,z+.18),(x+.21,y+.20,z+.18),.02,'343c38'),cyl((x+.12,y+.22,z+.31),(x+.12,y+.235,z+.31),.019,'a5b2a5',.25)]
    return out


def kettle():
    x=2.67;y=-4.23;z=.937
    return [cyl((x,y,z),(x,y,z+.027),.105,'4f5c51'),cone((x,y,z+.113),.10,.072,.185,'9cae99'),ell((x,y,z+.21),(.075,.075,.024),'899c88'),cone((x-.078,y-.004,z+.135),.033,.018,.11,'9cae99'),cyl((x+.074,y,z+.18),(x+.139,y,z+.145),.015,'485c4a'),cyl((x+.139,y,z+.145),(x+.12,y,z+.06),.015,'485c4a'),cyl((x+.12,y,z+.06),(x+.085,y,z+.045),.015,'485c4a')]


def mug():
    x=3.17;y=-4.18;z=.938
    out=[cone((x,y,z+.05),.047,.057,.10,'c6a784'),cyl((x,y,z+.099),(x,y,z+.101),.046,'5b4838')]
    for i in range(12):
        a=-math.pi/2+math.pi*i/12;b=-math.pi/2+math.pi*(i+1)/12
        out.append(cyl((x+.049+.033*math.cos(a),y,z+.05+.035*math.sin(a)),(x+.049+.033*math.cos(b),y,z+.05+.035*math.sin(b)),.009,'c6a784',segments=12))
    return out


PRODUCTS={
    'oak':lambda:base.desk('oak'),'cloud':lambda:base.desk('cloud'),'walnut':walnut_desk,
    'mesh':lambda:base.chair('mesh'),'lounge':lambda:base.chair('lounge'),'executive':executive_chair,
    'monitor':lambda:base.monitor(-.06),'keyboard':keyboard,'mouse':mouse,'laptop':laptop,'headset':headset,'speakers':speakers,'deskmat':deskmat,'hub':hub,
    'lamp':base.lamp,'plant':base.plant,'floorlamp':floorlamp,'floorplant':floorplant,'rug':rug,'clock':clock,'fan':fan,
    'drawer':drawer,'shelf':shelf,'cabinet':cabinet,'whiteboard':whiteboard,
    'sofa':sofa,'coffee-table':coffee_table,'beanbag':beanbag,
    'espresso':espresso,'kettle':kettle,'mug':mug,
}

# Minimal GLB writer. Merge actors with matching PBR materials to keep draw calls low.
# Actor matrices and UVs are baked; textures are embedded and paths are self-contained.
def glb(actors, path):
    groups=defaultdict(lambda: {'pos':[],'norm':[],'uv':[],'indices':[],'offset':0})
    texture_data={}
    for a in actors:
        mapper=a.GetMapper();mapper.Update();data=mapper.GetInput()
        tri=vtk.vtkTriangleFilter();tri.SetInputData(data);tri.PassLinesOff();tri.PassVertsOff();tri.Update();pd=tri.GetOutput()
        if not pd.GetNumberOfPolys():continue
        if pd.GetPointData().GetNormals() is None:
            n=vtk.vtkPolyDataNormals();n.SetInputData(pd);n.SplittingOff();n.ConsistencyOn();n.ComputePointNormalsOn();n.Update();pd=n.GetOutput()
        p=vtk_to_numpy(pd.GetPoints().GetData()).astype(np.float64)
        normal=vtk_to_numpy(pd.GetPointData().GetNormals()).astype(np.float64)
        m=np.array([[a.GetMatrix().GetElement(i,j) for j in range(4)] for i in range(4)])
        p=p@m[:3,:3].T+m[:3,3];normal=normal@np.linalg.inv(m[:3,:3]);normal/=np.maximum(np.linalg.norm(normal,axis=1,keepdims=True),1e-9)
        p=p[:,[0,2,1]];p[:,2]*=-1;normal=normal[:,[0,2,1]];normal[:,2]*=-1
        u=pd.GetPointData().GetTCoords();uv=vtk_to_numpy(u).copy()[:,:2] if u is not None else np.zeros((len(p),2),np.float32);uv[:,1]=1-uv[:,1]
        ix=vtk_to_numpy(pd.GetPolys().GetConnectivityArray()).astype(np.uint32)
        prop=a.GetProperty();rgb=tuple(round(c,4) for c in prop.GetColor());rough=round(max(.35,min(.95,1-(prop.GetSpecularPower()-8)/100)),2)
        tex=a.GetTexture();key=None
        if tex is not None:
            tex.Update();im=tex.GetInput();w,h,_=im.GetDimensions();raw=vtk_to_numpy(im.GetPointData().GetScalars()).reshape(h,w,-1);raw=np.flipud(raw[:,:,:3]);key=hashlib.sha256(raw.tobytes()).hexdigest()
            if key not in texture_data:
                image=Image.fromarray(raw);image.thumbnail((768,768));buf=BytesIO();image.save(buf,format='JPEG',quality=89);texture_data[key]=buf.getvalue()
        g=groups[(rgb,rough,key)];g['pos'].append(p.astype('<f4'));g['norm'].append(normal.astype('<f4'));g['uv'].append(uv.astype('<f4'));g['indices'].append((ix+g['offset']).astype('<u4'));g['offset']+=len(p)
    doc={'asset':{'version':'2.0','generator':'MONIS Studio original models'},'scene':0,'scenes':[{'nodes':[0]}],'nodes':[{'mesh':0}],'meshes':[{'primitives':[]}],'materials':[],'accessors':[],'bufferViews':[],'buffers':[{'byteLength':0}]}
    binbuf=bytearray()
    def view(payload,target=None):
        while len(binbuf)%4:binbuf.append(0)
        offset=len(binbuf);binbuf.extend(payload);v={'buffer':0,'byteOffset':offset,'byteLength':len(payload)}
        if target:v['target']=target
        doc['bufferViews'].append(v);return len(doc['bufferViews'])-1
    def accessor(a,typ,component,target,bounds=False):
        a=np.ascontiguousarray(a);v={'bufferView':view(a.tobytes(),target),'componentType':component,'count':len(a),'type':typ}
        if bounds:v.update(min=a.min(axis=0).tolist(),max=a.max(axis=0).tolist())
        doc['accessors'].append(v);return len(doc['accessors'])-1
    if texture_data:
        doc.update(images=[],textures=[],samplers=[{'magFilter':9729,'minFilter':9987,'wrapS':10497,'wrapT':10497}])
    texture_index={}
    for key,payload in texture_data.items():
        doc['images'].append({'bufferView':view(payload),'mimeType':'image/jpeg'});doc['textures'].append({'source':len(doc['images'])-1,'sampler':0});texture_index[key]=len(doc['textures'])-1
    def linear(c):return c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4
    for (rgb,rough,key),g in groups.items():
        p=np.concatenate(g['pos']);n=np.concatenate(g['norm']);uv=np.concatenate(g['uv']);ix=np.concatenate(g['indices'])
        mat={'pbrMetallicRoughness':{'baseColorFactor':[*(linear(c) for c in rgb),1],'metallicFactor':0.0,'roughnessFactor':rough},'doubleSided':True}
        if key:mat['pbrMetallicRoughness']['baseColorTexture']={'index':texture_index[key]}
        doc['materials'].append(mat)
        prim={'attributes':{'POSITION':accessor(p,'VEC3',5126,34962,True),'NORMAL':accessor(n,'VEC3',5126,34962),'TEXCOORD_0':accessor(uv,'VEC2',5126,34962)},'indices':accessor(ix,'SCALAR',5125,34963),'material':len(doc['materials'])-1,'mode':4}
        doc['meshes'][0]['primitives'].append(prim)
    while len(binbuf)%4:binbuf.append(0)
    doc['buffers'][0]['byteLength']=len(binbuf);js=json.dumps(doc,separators=(',',':')).encode();js+=b' '*((-len(js))%4)
    path.write_bytes(struct.pack('<4sII',b'glTF',2,12+8+len(js)+8+len(binbuf))+struct.pack('<I4s',len(js),b'JSON')+js+struct.pack('<I4s',len(binbuf),b'BIN\0')+binbuf)


def photo(renderer,window,actors,path):
    renderer.RemoveAllViewProps();window.SetSize(360,264);renderer.SetBackground(*color('eae7df'));base.add(renderer,actors)
    b=renderer.ComputeVisiblePropBounds();cx=(b[0]+b[1])/2;cy=(b[2]+b[3])/2;cz=(b[4]+b[5])/2;sz=max(b[1]-b[0],b[3]-b[2],b[5]-b[4]);cam=renderer.GetActiveCamera();cam.ParallelProjectionOn();cam.SetViewUp(0,0,1);cam.SetClippingRange(.001,50);cam.SetFocalPoint(cx,cy,cz);cam.SetPosition(cx+sz*1.9,cy-sz*3.1,cz+sz*1.8);cam.SetParallelScale(sz*.66)
    base.add(renderer,[box((cx,cy,b[4]-.015),(max(sz*8,2),max(sz*8,2),.025),'eae7df',0),shadow(cx,cy,b[4]-.001,sz*1.25,sz*.9,.8)]);base.save(window,path)


def overview(renderer,window,actors,path):
    renderer.RemoveAllViewProps();window.SetSize(1280,820);renderer.SetBackground(*color('f3f0e8'));base.add(renderer,room_shell());base.add(renderer,room_back());base.add(renderer,room_left());base.add(renderer,actors)
    cam=renderer.GetActiveCamera();cam.ParallelProjectionOff();cam.SetViewUp(0,0,1);cam.SetClippingRange(.05,40);cam.SetPosition(8,-10,6.6);cam.SetFocalPoint(0,-1.85,.55);cam.SetViewAngle(41);base.save(window,path)


def main():
    import argparse
    parser=argparse.ArgumentParser();parser.add_argument('--models-only',action='store_true');args=parser.parse_args()
    t=time.monotonic();r,w=base.setup_renderer(360,264) if not args.models_only else (None,None)
    for name,fn in [('room',room_shell),('back-wall',room_back),('left-wall',room_left),('right-wall',room_right),('front-wall',room_front),('monitor-dual',lambda:base.monitor(-.35)+base.monitor(.27))]:
        glb(fn(),ROOT/'models'/f'{name}.glb');print('model',name,flush=True)
    for name,fn in PRODUCTS.items():
        actors=fn();glb(actors,ROOT/'models'/f'{name}.glb')
        if not args.models_only:photo(r,w,actors,ROOT/'products'/f'{name}.webp')
        print('product',name,flush=True)
    if not args.models_only:
        presets={'focus':['oak','mesh','monitor','keyboard','mouse','deskmat'], 'creative':['walnut','lounge','monitor','keyboard','mouse','lamp','plant','sofa','coffee-table','rug','floorplant','espresso'], 'power':['cloud','executive','laptop','keyboard','mouse','speakers','hub','lamp','drawer','shelf','whiteboard']}
        for name,ids in presets.items():
            objects=[a for id in ids for a in PRODUCTS[id]()]
            if name=='power':objects += base.monitor(-.35)+base.monitor(.27)
            overview(r,w,objects,ROOT/'previews'/f'{name}.webp')
    print(f'Done in {time.monotonic()-t:.1f}s',flush=True)

if __name__=='__main__':main()
