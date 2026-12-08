import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { assetKey, centerFor, type Design } from './design-layout';

const WALL_COLORS = {chalk:'#e8e5dc',sage:'#b0c1ab',sand:'#d7c0a5',charcoal:'#68736e'};
const LIGHTING = {
  morning:{sky:'#fff0d5',ground:'#b7a68e',sun:'#ffd19a',ambient:1.45,direct:2.5,fill:.35,env:.68,exposure:1.04,position:[-4.8,4.5,.6]},
  day:{sky:'#f5f6ff',ground:'#b6b3a4',sun:'#fff4df',ambient:1.35,direct:2.65,fill:.55,env:.8,exposure:1.03,position:[-3.3,7,.1]},
  evening:{sky:'#f0c8a1',ground:'#867360',sun:'#ffad68',ambient:.85,direct:2.0,fill:.25,env:.47,exposure:1.05,position:[4.5,3.7,2.3]},
  night:{sky:'#a5b5e7',ground:'#4c5364',sun:'#9bb4f6',ambient:.42,direct:.22,fill:.2,env:.25,exposure:1.05,position:[-3.3,7,.1]},
};
export const QUALITY_PROFILES = {
  performance:{dpr:1,shadows:512,shadowType:THREE.PCFShadowMap,maxPixels:900_000,environment:.62},
  balanced:{dpr:1.5,shadows:1024,shadowType:THREE.PCFSoftShadowMap,maxPixels:2_000_000,environment:1},
  ultra:{dpr:2,shadows:2048,shadowType:THREE.PCFSoftShadowMap,maxPixels:4_000_000,environment:1.12},
} as const;
function makeCanvas(width:number,height:number){const c=document.createElement('canvas');c.width=width;c.height=height;const ctx=c.getContext('2d');if(!ctx)throw new Error('Canvas unavailable');return {c,ctx};}
function random(seed:number){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
function texture(canvas:HTMLCanvasElement){const t=new THREE.CanvasTexture(canvas);t.colorSpace=THREE.SRGBColorSpace;t.flipY=false;t.anisotropy=4;return t;}
function concreteTexture(){
  const {c,ctx}=makeCanvas(512,512),r=random(812),image=ctx.createImageData(512,512);
  for(let y=0;y<512;y++)for(let x=0;x<512;x++){
    const cloud=5*Math.sin(x*.041+y*.021)+3*Math.sin(x*.097-y*.076)+4*Math.sin(y*.055)+r()*9;
    const i=(y*512+x)*4;image.data[i]=173+cloud;image.data[i+1]=169+cloud;image.data[i+2]=160+cloud;image.data[i+3]=255;
  }
  ctx.putImageData(image,0,0);return texture(c);
}
function windowTexture(view:'coast'|'city'){
  const {c,ctx}=makeCanvas(1024,900),r=random(view==='coast'?49:73);
  const sky=ctx.createLinearGradient(0,0,0,600);sky.addColorStop(0,'#86b8d0');sky.addColorStop(.72,'#e2e7dc');sky.addColorStop(1,'#f4e4cb');ctx.fillStyle=sky;ctx.fillRect(0,0,1024,900);
  for(let i=0;i<24;i++){const x=r()*1024,y=40+r()*240,w=50+r()*165,h=10+r()*25;const g=ctx.createRadialGradient(x,y,0,x,y,w);g.addColorStop(0,'#fffff5a0');g.addColorStop(1,'#fffff500');ctx.fillStyle=g;ctx.save();ctx.translate(x,y);ctx.scale(1,h/w);ctx.translate(-x,-y);ctx.fillRect(x-w,y-w,w*2,w*2);ctx.restore();}
  if(view==='coast'){
    ctx.fillStyle='#8dacae';ctx.beginPath();ctx.moveTo(0,430);for(let x=0;x<=1024;x+=20)ctx.lineTo(x,420-45*Math.sin(x*.004)-14*Math.sin(x*.019));ctx.lineTo(1024,570);ctx.lineTo(0,570);ctx.fill();
    const sea=ctx.createLinearGradient(0,430,0,820);sea.addColorStop(0,'#699da9');sea.addColorStop(.55,'#67b0b2');sea.addColorStop(1,'#b1d3be');ctx.fillStyle=sea;ctx.fillRect(0,435,1024,465);
    for(let i=0;i<300;i++){const y=435+r()*425,x=r()*1024;ctx.strokeStyle=`rgba(255,255,240,${.03+r()*.17})`;ctx.lineWidth=.6+(y-435)/180;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+8+r()*65*(y-300)/500,y);ctx.stroke();}
    ctx.fillStyle='#e3d4b2';ctx.beginPath();ctx.moveTo(0,810);ctx.bezierCurveTo(250,735,520,865,1024,745);ctx.lineTo(1024,900);ctx.lineTo(0,900);ctx.fill();
    for(const [x,lean,h] of [[100,95,460],[940,-90,470]] as const){
      ctx.strokeStyle='#82785c';ctx.lineWidth=17;ctx.beginPath();ctx.moveTo(x,900);ctx.quadraticCurveTo(x+lean*.4,670,x+lean,900-h);ctx.stroke();
      for(let i=0;i<14;i++){const a=i*Math.PI*2/14,len=115+r()*75;const ex=x+lean+Math.cos(a)*len,ey=900-h+Math.sin(a)*len*.57+28;ctx.strokeStyle=i%3?'#526c50':'#789174';ctx.lineWidth=12;ctx.beginPath();ctx.moveTo(x+lean,900-h);ctx.quadraticCurveTo((x+lean+ex)*.5,900-h-40,ex,ey);ctx.stroke();}
    }
  }else{
    for(let layer=0;layer<3;layer++){
      let x=-30;const horizon=560+layer*90;while(x<1024){const w=35+r()*105,h=85+r()*205+layer*22,y=horizon-h;ctx.fillStyle=['#a2b3b7','#899ea5','#677f88'][layer];ctx.fillRect(x,y,w,h+240);ctx.fillStyle='#ffffff16';ctx.fillRect(x,y,4,h+240);for(let yy=y+14;yy<horizon;yy+=21)for(let xx=x+9;xx<x+w-8;xx+=15){ctx.fillStyle=r()>.25?'#d2e2db70':'#536c7850';ctx.fillRect(xx,yy,6,11);}x+=w+5+r()*15;}
    }
    ctx.fillStyle='#899586';ctx.fillRect(0,815,1024,85);
  }
  return texture(c);
}
function desentScreenTexture(){
  const {c,ctx}=makeCanvas(1280,720);
  ctx.fillStyle='#000000';ctx.fillRect(0,0,1280,720);
  ctx.fillStyle='#ffffff';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.font='700 180px Inter, Arial, sans-serif';ctx.fillText('Desent',640,360);
  return texture(c);
}
function monisArtTexture(){
  const {c,ctx}=makeCanvas(768,1000);
  ctx.fillStyle='#efe7db';ctx.fillRect(0,0,768,1000);
  ctx.strokeStyle='#c9b69e';ctx.lineWidth=3;ctx.strokeRect(48,48,672,904);
  ctx.fillStyle='#483829';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.font='700 142px Georgia, serif';ctx.fillText('MONIS',384,500);
  // PlaneGeometry uses conventional bottom-left UVs, unlike glTF meshes.
  const t=texture(c);t.flipY=true;return t;
}
function contactTexture(){const {c,ctx}=makeCanvas(128,128),g=ctx.createRadialGradient(64,64,5,64,64,63);g.addColorStop(0,'rgba(35,30,20,.45)');g.addColorStop(.45,'rgba(35,30,20,.24)');g.addColorStop(1,'rgba(35,30,20,0)');ctx.fillStyle=g;ctx.fillRect(0,0,128,128);return new THREE.CanvasTexture(c);}
type Original={map:THREE.Texture|null;color:THREE.Color;emissive:THREE.Color;emissiveMap:THREE.Texture|null;emissiveIntensity:number;roughness:number};
/** Owns the lighting, environment and presentation materials. No product or rental logic. */
export class RoomAppearance {
  readonly sun=new THREE.DirectionalLight('#fff3dc',2.65);
  private readonly hemisphere=new THREE.HemisphereLight('#fff9eb','#b8b6a9',1.35);
  private readonly fill=new THREE.DirectionalLight('#dbe8f1',.55);
  private readonly taskLamp=new THREE.PointLight('#ffcc83',12,3.5,2);
  private readonly floorLamp=new THREE.PointLight('#ffd19b',23,4.5,2);
  private readonly env:THREE.WebGLRenderTarget;
  private readonly concrete=concreteTexture();
  private readonly views=new Map<'coast'|'city',THREE.Texture>();
  private readonly branding={screen:desentScreenTexture(),art:monisArtTexture()};
  private readonly orientedWindows=new WeakSet<THREE.BufferGeometry>();
  private readonly orientedScreens=new WeakSet<THREE.BufferGeometry>();
  private readonly originals=new Map<THREE.MeshStandardMaterial,Original>();
  readonly contactMap=contactTexture();
  constructor(private scene:THREE.Scene,private renderer:THREE.WebGLRenderer){
    const generator=new THREE.PMREMGenerator(renderer),room=new RoomEnvironment();
    this.env=generator.fromScene(room,.04);scene.environment=this.env.texture;room.dispose();generator.dispose();
    this.sun.target.position.set(0,0,1.85);this.sun.castShadow=true;
    const cam=this.sun.shadow.camera;cam.left=-8;cam.right=8;cam.top=8;cam.bottom=-8;cam.near=.1;cam.far=24;cam.updateProjectionMatrix();
    this.sun.shadow.bias=-.00018;this.sun.shadow.normalBias=.012;this.sun.shadow.radius=4;
    this.fill.position.set(5,4,5);scene.add(this.hemisphere,this.sun,this.sun.target,this.fill,this.taskLamp,this.floorLamp);
  }
  private original(m:THREE.MeshStandardMaterial){let o=this.originals.get(m);if(!o){o={map:m.map,color:m.color.clone(),emissive:m.emissive.clone(),emissiveMap:m.emissiveMap,emissiveIntensity:m.emissiveIntensity,roughness:m.roughness};this.originals.set(m,o);}return o;}
  apply(design:Design,active:Map<string,THREE.Object3D>){
    const l=LIGHTING[design.light],q=QUALITY_PROFILES[design.quality];
    this.hemisphere.color.set(l.sky);this.hemisphere.groundColor.set(l.ground);this.hemisphere.intensity=l.ambient;
    this.sun.color.set(l.sun);this.sun.intensity=l.direct;this.sun.position.set(l.position[0],l.position[1],l.position[2]);this.fill.intensity=l.fill;
    this.scene.environmentIntensity=l.env*q.environment;this.renderer.toneMappingExposure=l.exposure;
    this.scene.background=new THREE.Color(design.light==='night'?'#242e3c':design.light==='evening'?'#e4d9c9':'#e7e7e0');
    for(const [key,root] of active)root.traverse(object=>{
      if(!(object instanceof THREE.Mesh)||!(object.material instanceof THREE.MeshStandardMaterial))return;
      const m=object.material;const o=this.original(m);object.geometry.computeBoundingBox();const box=object.geometry.boundingBox;if(!box)return;const size=box.getSize(new THREE.Vector3());
      if(key==='room'&&size.x>7.5&&size.z>6.3&&size.y<.16){
        if(o.map){m.map=design.floor==='concrete'?this.concrete:o.map;m.color.set(design.floor==='walnut'?'#a78362':'#ffffff');m.roughness=design.floor==='concrete'?.94:.72;}
        else {object.visible=design.floor!=='concrete';m.color.copy(o.color);if(design.floor==='walnut')m.color.multiplyScalar(.45);}
        m.needsUpdate=true;
      }
      if(key.endsWith('-wall')&&size.y>2.7&&(size.x>6||size.z>6)){
        m.color.set(WALL_COLORS[design.wall]);m.roughness=.94;
      }
      const windowSurface=(key==='back-wall'&&o.map&&size.x>1.4&&size.y>1.25&&size.z<.06)||(key==='right-wall'&&o.map&&size.z>1.5&&size.y>1.25&&size.x<.06);
      if(windowSurface){
        // GLB box faces have different UV axes. Project both windows from the interior,
        // with sky at v=0 (glTF textures and our CanvasTextures both use flipY=false).
        if(!this.orientedWindows.has(object.geometry)){
          const positions=object.geometry.getAttribute('position'),uv=object.geometry.getAttribute('uv');
          if(positions&&uv){
            for(let i=0;i<positions.count;i++){
              const u=key==='back-wall'?(positions.getX(i)-box.min.x)/size.x:(box.max.z-positions.getZ(i))/size.z;
              const v=(box.max.y-positions.getY(i))/size.y;
              uv.setXY(i,u,v);
            }
            uv.needsUpdate=true;this.orientedWindows.add(object.geometry);
          }
        }
        if(design.view==='garden')m.map=o.map;
        else {let t=this.views.get(design.view);if(!t){t=windowTexture(design.view);this.views.set(design.view,t);}m.map=t;}
        m.color.copy(o.color);m.emissiveMap=m.map;m.emissive.set(design.light==='night'?'#506a9d':'#ffffff');m.emissiveIntensity=design.light==='night'?.08:.32;m.needsUpdate=true;
      }
      const monitorScreen=assetKey(key)==='monitor'&&o.map&&size.x>.5&&size.y>.28&&size.z<.02;
      if(monitorScreen){
        // Screen faces the room (+Z). Explicit projection avoids rotated GLB box UVs.
        if(!this.orientedScreens.has(object.geometry)){
          const positions=object.geometry.getAttribute('position'),uv=object.geometry.getAttribute('uv');
          if(positions&&uv){
            for(let i=0;i<positions.count;i++)uv.setXY(i,(positions.getX(i)-box.min.x)/size.x,(box.max.y-positions.getY(i))/size.y);
            uv.needsUpdate=true;this.orientedScreens.add(object.geometry);
          }
        }
        m.map=this.branding.screen;m.color.set('#ffffff');m.emissiveMap=this.branding.screen;m.emissive.set('#ffffff');m.emissiveIntensity=design.light==='night'?.85:.34;m.roughness=.22;m.needsUpdate=true;
      }else if((assetKey(key)==='monitor'||key==='laptop')&&o.map){
        m.emissiveMap=o.map;m.emissive.set('#ffffff');m.emissiveIntensity=design.light==='night'?.65:.24;m.needsUpdate=true;
      }
      if(o.map)o.map.anisotropy=design.quality==='performance'?2:Math.min(8,this.renderer.capabilities.getMaxAnisotropy());
      if(m.map)m.map.anisotropy=design.quality==='performance'?2:Math.min(8,this.renderer.capabilities.getMaxAnisotropy());
    });
    this.ensureArtOverlay(active);
    this.placeLights(design,[...active.keys()]);
  }
  private ensureArtOverlay(active:Map<string,THREE.Object3D>){
    const wall=active.get('back-wall');if(!wall)return;
    let art=wall.getObjectByName('branding-monis-art') as THREE.Mesh<THREE.PlaneGeometry,THREE.MeshBasicMaterial>|undefined;
    if(!art){
      art=new THREE.Mesh(new THREE.PlaneGeometry(.425,.554),new THREE.MeshBasicMaterial({map:this.branding.art,toneMapped:false}));
      art.name='branding-monis-art';art.renderOrder=20;art.position.set(1.17,1.98,-1.267);wall.add(art);
    }
    art.material.map=this.branding.art;art.material.needsUpdate=true;
  }
  placeLights(design:Design,keys:string[]){
    this.taskLamp.visible=design.lamps&&keys.includes('lamp');this.floorLamp.visible=design.lamps&&keys.includes('floorlamp');
    if(this.taskLamp.visible){const c=centerFor('lamp',design,keys);this.taskLamp.position.set(c.x,1.19,c.z);}
    if(this.floorLamp.visible){const c=centerFor('floorlamp',design,keys);this.floorLamp.position.set(c.x,1.49,c.z);}
    this.taskLamp.intensity=design.light==='night'?20:9;this.floorLamp.intensity=design.light==='night'?36:13;
  }
  dispose(){
    // Restore cached GLB originals before disposing those assets.
    for(const [m,o] of this.originals){m.map=o.map;m.color.copy(o.color);m.emissive.copy(o.emissive);m.emissiveMap=o.emissiveMap;m.emissiveIntensity=o.emissiveIntensity;m.roughness=o.roughness;}
    this.originals.clear();this.concrete.dispose();this.views.forEach(t=>t.dispose());this.branding.screen.dispose();this.branding.art.dispose();this.contactMap.dispose();this.env.dispose();this.sun.shadow.map?.dispose();
  }
}
