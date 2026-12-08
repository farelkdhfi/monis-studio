import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { CameraMode, ProductId, Setup, WalkAction, Zone } from '../types';
import { EYE_HEIGHT, PRODUCT_VIEWS, VIEWS, type Footprint } from './room-layout';
import { assetKey, bounds, centerFor, CENTER_Z, DEFAULT_DESIGN, footprint, getSceneKeys, kind, normalizeDesign, rotate, SCALE, SHELL, spawnPoint, walkingObstacles, type Design } from './design-layout';
import { RoomAppearance, QUALITY_PROFILES } from './room-appearance';
import { RoomEditor } from './room-editor';

export type PreparedRoom={keys:string[];objects:THREE.Object3D[];setup:Setup};
type SceneOptions={initialDesign:Design;onContextLost:()=>void;onDesignChange:(design:Design)=>void;onSelection:(key:string|null)=>void;onMessage:(message:string)=>void};
const WALLS=SHELL.filter(k=>k!=='room');
const appearanceSignature=(d:Design)=>[d.wall,d.floor,d.light,d.view,d.lamps,d.quality].join('|');

/** WebGL lifecycle, scene composition and camera controls; product data stays in React. */
export class RoomScene {
  private readonly scene=new THREE.Scene();
  private readonly camera=new THREE.PerspectiveCamera(42,1,.04,70);
  private readonly renderer:THREE.WebGLRenderer;
  private readonly controls:OrbitControls;
  private readonly appearance:RoomAppearance;
  private readonly editor:RoomEditor;
  private readonly loader=new GLTFLoader();
  private readonly assets=new Map<string,Promise<THREE.Object3D>>();
  private readonly active=new Map<string,THREE.Object3D>();
  private readonly contacts=new Map<string,THREE.Mesh>();
  private readonly contactGeometry=new THREE.PlaneGeometry(1,1);
  private readonly contactMaterial:THREE.MeshBasicMaterial;
  private readonly resizeObserver:ResizeObserver;
  private readonly intersectionObserver?:IntersectionObserver;
  private readonly canvas:HTMLCanvasElement;
  private design:Design;
  private appliedAppearance='';
  private frame=0;
  private dirty=true;
  private disposed=false;
  private lost=false;
  private visible=true;
  private mode:CameraMode='orbit';
  private zone:Zone='overview';
  private product?:ProductId;
  private yaw=0;
  private pitch=-.04;
  private drag:{id:number;x:number;y:number}|null=null;
  private obstacles:Footprint[]=[];
  private readonly keys=new Set<string>();
  private lastFrame=0;
  private transition:{start:number;fromPos:THREE.Vector3;fromTarget:THREE.Vector3;toPos:THREE.Vector3;toTarget:THREE.Vector3}|null=null;

  constructor(private readonly host:HTMLElement,private readonly options:SceneOptions){
    this.design=normalizeDesign(options.initialDesign||DEFAULT_DESIGN);
    this.renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:this.design.quality==='performance'?'low-power':'high-performance'});
    this.renderer.outputColorSpace=THREE.SRGBColorSpace;
    this.renderer.toneMapping=THREE.ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.autoUpdate=false;
    try{this.appearance=new RoomAppearance(this.scene,this.renderer);}catch(error){this.renderer.dispose();this.renderer.forceContextLoss();throw error;}
    this.contactMaterial=new THREE.MeshBasicMaterial({map:this.appearance.contactMap,transparent:true,depthWrite:false,opacity:.62,polygonOffset:true,polygonOffsetFactor:-1});
    this.canvas=this.renderer.domElement;this.canvas.className='room-canvas';this.canvas.tabIndex=0;
    this.canvas.setAttribute('aria-label','Interactive 3D workspace. Choose Design to move furniture, Orbit to look around or Explore to walk.');this.canvas.setAttribute('role','application');
    this.host.appendChild(this.canvas);
    this.controls=new OrbitControls(this.camera,this.canvas);
    this.controls.enableDamping=true;this.controls.dampingFactor=.10;this.controls.minDistance=1.05;this.controls.maxDistance=32;this.controls.maxPolarAngle=Math.PI*.49;this.controls.minPolarAngle=.045;this.controls.enablePan=true;this.controls.zoomSpeed=.82;this.controls.rotateSpeed=.7;this.controls.panSpeed=.75;
    this.controls.addEventListener('change',this.invalidate);this.controls.addEventListener('start',this.cancelTransition);
    this.editor=new RoomEditor(this.scene,this.camera,this.canvas,this.active,{getDesign:()=>this.design,applyDraft:d=>this.applyLayout(d),commit:d=>this.options.onDesignChange(d),onSelection:options.onSelection,onMessage:options.onMessage,invalidate:this.invalidate});
    this.canvas.addEventListener('pointerdown',this.onPointerDown);this.canvas.addEventListener('pointermove',this.onPointerMove);this.canvas.addEventListener('pointerup',this.onPointerUp);this.canvas.addEventListener('pointercancel',this.onPointerCancel);this.canvas.addEventListener('lostpointercapture',this.onPointerCancel);
    this.canvas.addEventListener('wheel',this.onWheel,{passive:false});this.canvas.addEventListener('keydown',this.onKeyDown);this.canvas.addEventListener('keyup',this.onKeyUp);this.canvas.addEventListener('blur',this.onBlur);this.canvas.addEventListener('webglcontextlost',this.onContextLost);
    this.resizeObserver=new ResizeObserver(this.resize);this.resizeObserver.observe(this.host);
    if(typeof IntersectionObserver!=='undefined'){
      this.intersectionObserver=new IntersectionObserver(entries=>{this.visible=entries[0]?.isIntersecting??true;if(this.visible){this.lastFrame=0;this.invalidate();}else{this.keys.clear();this.pause();}},{rootMargin:'100px'});this.intersectionObserver.observe(this.host);
    }
    document.addEventListener('visibilitychange',this.onVisibility);
    this.configureQuality();this.appearance.apply(this.design,this.active);this.resize();this.focus('overview',false);
  }
  private pause(){if(this.frame)cancelAnimationFrame(this.frame);this.frame=0;}
  private schedule(){if(!this.frame&&!this.disposed&&!this.lost&&this.visible&&!document.hidden)this.frame=requestAnimationFrame(this.tick);}
  private invalidate=()=>{this.dirty=true;this.schedule();};
  private onVisibility=()=>{if(document.hidden){this.keys.clear();this.editor.cancel();this.pause();}else{this.lastFrame=0;this.invalidate();}};
  private configureQuality(){
    const q=QUALITY_PROFILES[this.design.quality],shadow=this.appearance.sun.shadow;
    const shadowSize=Math.min(q.shadows,this.renderer.capabilities.maxTextureSize);
    if(shadow.mapSize.x!==shadowSize){shadow.map?.dispose();shadow.map=null;shadow.mapSize.set(shadowSize,shadowSize);}
    this.renderer.shadowMap.type=q.shadowType;this.renderer.shadowMap.needsUpdate=true;
    this.resize();
  }
  private resize=()=>{
    if(this.disposed||this.lost)return;
    const {width,height}=this.host.getBoundingClientRect();if(width<1||height<1)return;
    const q=QUALITY_PROFILES[this.design.quality];const dpr=Math.min(window.devicePixelRatio||1,q.dpr,Math.sqrt(q.maxPixels/(width*height)));
    this.renderer.setPixelRatio(Math.max(.5,dpr));this.renderer.setSize(width,height,false);this.camera.aspect=width/height;this.camera.updateProjectionMatrix();this.invalidate();
  };
  private cancelTransition=()=>{this.transition=null;};
  private onContextLost=(event:Event)=>{event.preventDefault();this.lost=true;this.pause();this.options.onContextLost();};

  private load(key:string):Promise<THREE.Object3D>{
    const base=assetKey(key),cached=this.assets.get(base);if(cached)return cached;
    const promise=this.loader.loadAsync(`/workspace/models/${base}.glb`).then(gltf=>{
      const root=gltf.scene;root.name=base;
      root.traverse(object=>{if(object instanceof THREE.Mesh){object.castShadow=!SHELL.includes(base);object.receiveShadow=true;}});
      if(this.disposed){this.disposeObject(root);throw new Error('Scene closed');}return root;
    }).catch(error=>{this.assets.delete(base);throw error;});
    this.assets.set(base,promise);return promise;
  }
  async prepare(setup:Setup):Promise<PreparedRoom>{
    const keys=getSceneKeys(setup),objects=await Promise.all(keys.map(key=>this.load(key)));
    if(this.disposed||this.lost)throw new Error('3D scene unavailable');return {keys,objects,setup};
  }
  /** Commit a complete selection only after every required model is available. */
  commit(prepared:PreparedRoom){
    if(this.disposed||this.lost)throw new Error('3D scene unavailable');this.editor.cancel();
    const wanted=new Set(prepared.keys);
    for(const [key,object] of this.active)if(!wanted.has(key)){this.scene.remove(object);this.active.delete(key);}
    prepared.keys.forEach((key,index)=>{if(!this.active.has(key)){
      // Clone the hierarchy, share immutable mesh buffers and textures. This permits two independent monitors.
      const object=prepared.objects[index].clone(true);object.name=key;object.userData.modelKey=key;this.scene.add(object);this.active.set(key,object);
    }});
    this.appliedAppearance='';this.applyLayout(this.design);
    if(this.mode==='walk'&&!this.canWalkAt(this.camera.position.x,this.camera.position.z))this.enterWalk();
    if(this.mode!=='walk'&&this.product&&this.active.has(this.product))this.focus(this.zone,true,this.product);
    this.updateWalls();this.renderNow();
  }
  setDesign(design:Design){
    if(this.disposed||this.lost)return;
    if(JSON.stringify(design)===JSON.stringify(this.design))return;
    this.editor.cancel();const sizeChanged=design.size!==this.design.size;this.applyLayout(design);
    if(sizeChanged){if(this.mode==='walk')this.enterWalk();else if(this.mode==='design')this.topView();else this.focus(this.zone,true,this.product);}
    else if(this.mode==='walk'&&!this.canWalkAt(this.camera.position.x,this.camera.position.z))this.enterWalk();
  }
  private applyLayout(design:Design){
    if(this.disposed||this.lost)return;
    const qualityChanged=design.quality!==this.design.quality;this.design=design;
    const s=SCALE[design.size],keys=[...this.active.keys()];
    for(const [key,object] of this.active){
      if(SHELL.includes(key)){object.scale.set(s,1,s);object.position.set(0,0,CENTER_Z*(1-s));object.rotation.set(0,0,0);}
      else {const c=centerFor(key,design,keys),b=bounds(key),r=rotate(b[0],b[2],c.angle);object.position.set(c.x-r.x,0,c.z-r.z);object.rotation.set(0,c.angle,0);}
      object.updateWorldMatrix(true,true);
    }
    for(const [key,shadow] of this.contacts)if(!this.active.has(key)){this.scene.remove(shadow);this.contacts.delete(key);}
    for(const key of keys.filter(k=>kind(k)==='floor')){
      let shadow=this.contacts.get(key);if(!shadow){shadow=new THREE.Mesh(this.contactGeometry,this.contactMaterial);shadow.rotation.x=-Math.PI/2;shadow.renderOrder=1;this.contacts.set(key,shadow);this.scene.add(shadow);}
      const f=footprint(key,design,keys);shadow.position.set(f.x,.006,f.z);shadow.scale.set(f.halfX*2+.4,f.halfZ*2+.4,1);
    }
    this.obstacles=walkingObstacles(design,keys);
    if(qualityChanged)this.configureQuality();
    const signature=appearanceSignature(design);if(signature!==this.appliedAppearance){this.appliedAppearance=signature;this.appearance.apply(design,this.active);}else this.appearance.placeLights(design,keys);
    this.editor.refresh();this.renderer.shadowMap.needsUpdate=true;this.invalidate();
  }
  private canWalkAt(x:number,z:number){const s=SCALE[this.design.size];return Math.abs(x)<3.55*s&&Math.abs(z-CENTER_Z)<3.05*s&&!this.obstacles.some(o=>Math.abs(x-o.x)<o.halfX+.17&&Math.abs(z-o.z)<o.halfZ+.17);}
  private moveCamera(toPos:THREE.Vector3,toTarget:THREE.Vector3,animate:boolean){
    if(animate&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches){this.transition={start:performance.now(),fromPos:this.camera.position.clone(),fromTarget:this.controls.target.clone(),toPos,toTarget};}
    else{this.transition=null;this.camera.position.copy(toPos);this.controls.target.copy(toTarget);this.controls.update();}
    this.invalidate();
  }
  focus(zone:Zone,animate=true,product?:ProductId){
    const next=this.mode==='design'?'design':'orbit';this.mode=next;this.zone=zone;this.product=product;this.keys.clear();this.controls.enabled=next==='orbit';this.drag=null;this.editor.setEnabled(next==='design');this.canvas.dataset.mode=next;
    const view=(product&&PRODUCT_VIEWS[product])||VIEWS[zone],s=SCALE[this.design.size];
    const toPos=new THREE.Vector3(view.camera[0]*s,view.camera[1]*Math.max(1,s),CENTER_Z+(view.camera[2]-CENTER_Z)*s);
    const toTarget=new THREE.Vector3(view.target[0]*s,view.target[1],CENTER_Z+(view.target[2]-CENTER_Z)*s);
    if(product&&this.active.has(product)){
      const c=centerFor(product,this.design,[...this.active.keys()]),b=bounds(product);
      const offset=new THREE.Vector3(c.x-b[0]*s,0,c.z-(CENTER_Z+(b[2]-CENTER_Z)*s));toPos.add(offset);toTarget.add(offset);
    }
    if(zone==='overview'&&this.camera.aspect<1.3)toPos.sub(toTarget).multiplyScalar(Math.min(2.15,1.3/this.camera.aspect)).add(toTarget);
    this.moveCamera(toPos,toTarget,animate);
  }
  setMode(mode:CameraMode):CameraMode{
    this.editor.cancel();this.keys.clear();this.drag=null;this.transition=null;
    if(mode==='walk'){this.enterWalk();return this.mode;}
    this.mode=mode;this.canvas.dataset.mode=mode;this.controls.enabled=mode==='orbit';this.editor.setEnabled(mode==='design');
    if(mode==='design')this.topView();else this.focus(this.zone,false,this.product);return this.mode;
  }
  topView(){
    if(this.mode!=='design')return;this.zone='overview';this.product=undefined;
    const s=SCALE[this.design.size],half=Math.max(3.65*s,4.15*s/Math.max(.5,this.camera.aspect));
    const height=half/Math.tan(THREE.MathUtils.degToRad(this.camera.fov/2))*1.08;
    this.moveCamera(new THREE.Vector3(0,height,CENTER_Z+height*.06),new THREE.Vector3(0,.08,CENTER_Z),true);
  }
  select(key:string|null){this.editor.select(key);}
  nudge(x:number,z:number){this.editor.nudge(x,z);}
  rotateSelected(degrees:number){this.editor.rotate(degrees);}
  resetSelected(){this.editor.resetSelected();}
  private enterWalk(){
    const start=spawnPoint(this.design,[...this.active.keys()]);if(!start){this.mode='orbit';this.focus('overview',false);this.options.onMessage('No clear walking space. Move some furniture first.');return;}
    this.mode='walk';this.transition=null;this.controls.enabled=false;this.editor.setEnabled(false);this.keys.clear();this.drag=null;this.canvas.dataset.mode='walk';
    this.camera.position.set(...start);this.yaw=0;this.pitch=-.045;this.look();
  }
  private look(){const direction=new THREE.Vector3(Math.sin(this.yaw)*Math.cos(this.pitch),Math.sin(this.pitch),-Math.cos(this.yaw)*Math.cos(this.pitch));this.camera.lookAt(this.camera.position.clone().add(direction));this.invalidate();}
  private move(forward:number,side:number){
    const position=this.camera.position,dx=Math.sin(this.yaw)*forward+Math.cos(this.yaw)*side,dz=-Math.cos(this.yaw)*forward+Math.sin(this.yaw)*side,steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.09));
    for(let i=0;i<steps;i++){const x=position.x+dx/steps,z=position.z+dz/steps;if(this.canWalkAt(x,position.z))position.x=x;if(this.canWalkAt(position.x,z))position.z=z;}
    position.y=EYE_HEIGHT;this.look();
  }
  walk(action:WalkAction){if(this.mode!=='walk')return;if(action==='turn-left'||action==='turn-right'){this.yaw+=action==='turn-left'?-.32:.32;this.look();return;}if(action==='forward')this.move(.42,0);else if(action==='back')this.move(-.42,0);else this.move(0,action==='left'?-.38:.38);}
  zoom(delta:number){
    if(this.mode==='walk'){this.move(delta*.55,0);return;}this.transition=null;
    const offset=this.camera.position.clone().sub(this.controls.target),distance=THREE.MathUtils.clamp(offset.length()*Math.pow(.82,delta),this.controls.minDistance,this.controls.maxDistance);
    this.camera.position.copy(this.controls.target).add(offset.setLength(distance));this.controls.update();this.invalidate();
  }
  private onPointerDown=(event:PointerEvent)=>{
    if(this.mode==='design'){this.transition=null;this.editor.down(event);return;}
    if(this.mode!=='walk'||this.drag||event.button!==0)return;this.canvas.focus({preventScroll:true});this.drag={id:event.pointerId,x:event.clientX,y:event.clientY};this.canvas.setPointerCapture(event.pointerId);
  };
  private onPointerMove=(event:PointerEvent)=>{
    if(this.mode==='design'){this.editor.move(event);return;}
    if(this.mode!=='walk'||!this.drag||this.drag.id!==event.pointerId)return;
    const dx=event.clientX-this.drag.x,dy=event.clientY-this.drag.y;this.drag.x=event.clientX;this.drag.y=event.clientY;this.yaw-=dx*.005;this.pitch=THREE.MathUtils.clamp(this.pitch+dy*.004,-.70,.62);this.look();
  };
  private onPointerUp=(event:PointerEvent)=>{if(this.mode==='design')this.editor.up(event);if(this.drag?.id===event.pointerId)this.drag=null;};
  private onPointerCancel=(event:PointerEvent)=>{if(this.mode==='design')this.editor.cancel();if(this.drag?.id===event.pointerId)this.drag=null;};
  private onWheel=(event:WheelEvent)=>{if(this.mode==='orbit')return;event.preventDefault();const scale=event.deltaMode===1?16:event.deltaMode===2?400:1;if(this.mode==='walk')this.move(THREE.MathUtils.clamp(-event.deltaY*scale*.005,-.85,.85),0);else this.zoom(THREE.MathUtils.clamp(-event.deltaY*scale*.003,-1,1));};
  private onKeyDown=(event:KeyboardEvent)=>{
    const key=event.key.toLowerCase();
    if(this.mode==='design'){
      const moves:Record<string,[number,number]>={arrowup:[0,-1],arrowdown:[0,1],arrowleft:[-1,0],arrowright:[1,0]};
      if(moves[key]){event.preventDefault();this.nudge(...moves[key]);}else if(key==='r'){event.preventDefault();this.rotateSelected(event.shiftKey?-15:15);}else if(key==='escape'){this.editor.cancel();this.editor.select(null);}return;
    }
    if(this.mode==='walk'&&['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','q','e'].includes(key)){event.preventDefault();this.keys.add(key);this.schedule();}
  };
  private onKeyUp=(event:KeyboardEvent)=>{this.keys.delete(event.key.toLowerCase());};
  private onBlur=()=>{this.keys.clear();};
  private updateWalls(){
    const p=this.camera.position,s=SCALE[this.design.size],top=this.mode==='design'&&p.y>7;
    const visibility:Record<string,boolean>={'back-wall':p.z>CENTER_Z-2.8*s,'left-wall':p.x>-3.25*s,'right-wall':p.x<3.25*s,'front-wall':p.z<CENTER_Z+2.8*s};
    if(this.mode!=='walk'&&Math.abs(p.x)<3.25*s&&Math.abs(p.z-CENTER_Z)<2.8*s){visibility['front-wall']=false;visibility['right-wall']=false;}
    if(this.mode!=='walk'&&p.z>=CENTER_Z)visibility['front-wall']=false;
    for(const key of WALLS){const object=this.active.get(key);if(object){const visible=this.mode==='walk'||(!top&&visibility[key]);if(object.visible!==visible){object.visible=visible;this.dirty=true;}}}
    const clock=this.active.get('clock');if(clock)clock.visible=this.active.get('back-wall')?.visible??true;
  }
  private renderNow(){if(this.disposed||this.lost||!this.visible||document.hidden)return;this.updateWalls();this.renderer.render(this.scene,this.camera);this.dirty=false;}
  /** On-demand rendering: idle/offscreen/hidden previews do not keep a continuous animation loop. */
  private tick=(now:number)=>{
    this.frame=0;if(this.disposed||this.lost||!this.visible||document.hidden)return;
    const dt=Math.min(.05,(now-(this.lastFrame||now))/1000);this.lastFrame=now;
    if(this.mode!=='walk'){
      if(this.transition){const t=Math.min(1,(now-this.transition.start)/360),eased=1-Math.pow(1-t,3);this.camera.position.lerpVectors(this.transition.fromPos,this.transition.toPos,eased);this.controls.target.lerpVectors(this.transition.fromTarget,this.transition.toTarget,eased);this.controls.update();this.dirty=true;if(t>=1)this.transition=null;}
      else if(this.mode==='orbit')this.controls.update();
    }else if(this.keys.size){
      const has=(...keys:string[])=>keys.some(key=>this.keys.has(key)),forward=Number(has('w','arrowup'))-Number(has('s','arrowdown')),side=Number(has('d'))-Number(has('a')),turn=Number(has('e','arrowright'))-Number(has('q','arrowleft'));
      if(turn){this.yaw+=turn*dt*1.65;this.look();}if(forward||side){const scale=1.65*dt/Math.max(1,Math.hypot(forward,side));this.move(forward*scale,side*scale);}
    }
    if(this.dirty)try{this.renderNow();}catch{this.lost=true;this.pause();this.options.onContextLost();return;}
    if(this.transition||(this.mode==='walk'&&this.keys.size))this.schedule();
  };
  private disposeObject(root:THREE.Object3D){
    const textures=new Set<THREE.Texture>(),materials=new Set<THREE.Material>(),geometries=new Set<THREE.BufferGeometry>();
    root.traverse(object=>{if(object instanceof THREE.Mesh){geometries.add(object.geometry);for(const m of Array.isArray(object.material)?object.material:[object.material]){materials.add(m);for(const value of Object.values(m))if(value instanceof THREE.Texture)textures.add(value);}}});
    geometries.forEach(g=>g.dispose());textures.forEach(t=>t.dispose());materials.forEach(m=>m.dispose());
  }
  dispose(){
    if(this.disposed)return;this.disposed=true;this.pause();this.resizeObserver.disconnect();this.intersectionObserver?.disconnect();document.removeEventListener('visibilitychange',this.onVisibility);
    this.controls.removeEventListener('change',this.invalidate);this.controls.removeEventListener('start',this.cancelTransition);this.controls.dispose();this.editor.dispose();
    this.canvas.removeEventListener('pointerdown',this.onPointerDown);this.canvas.removeEventListener('pointermove',this.onPointerMove);this.canvas.removeEventListener('pointerup',this.onPointerUp);this.canvas.removeEventListener('pointercancel',this.onPointerCancel);this.canvas.removeEventListener('lostpointercapture',this.onPointerCancel);this.canvas.removeEventListener('wheel',this.onWheel);this.canvas.removeEventListener('keydown',this.onKeyDown);this.canvas.removeEventListener('keyup',this.onKeyUp);this.canvas.removeEventListener('blur',this.onBlur);this.canvas.removeEventListener('webglcontextlost',this.onContextLost);
    this.appearance.dispose();this.contactGeometry.dispose();this.contactMaterial.dispose();this.contacts.clear();this.assets.forEach(promise=>{void promise.then(root=>this.disposeObject(root)).catch(()=>{});});this.assets.clear();this.active.clear();this.scene.clear();this.renderer.dispose();this.renderer.forceContextLoss();this.canvas.remove();
  }
}
