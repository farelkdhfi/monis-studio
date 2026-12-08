import * as THREE from 'three';
import { canPlace, centerFor, defaultPose, editable, kind, poseKey, rotate, SCALE, CENTER_Z, type Design, type Pose } from './design-layout';

type EditorOptions={
  getDesign:()=>Design; applyDraft:(design:Design)=>void; commit:(design:Design)=>void;
  onSelection:(key:string|null)=>void; onMessage:(message:string)=>void; invalidate:()=>void;
};
type Drag={id:number;key:string;start:THREE.Vector3;plane:THREE.Plane;original:Design;pose:Pose;changed:boolean};

/** Pointer and keyboard interaction. All placement rules live in design-layout.ts. */
export class RoomEditor {
  private readonly ray=new THREE.Raycaster();
  private readonly pointer=new THREE.Vector2();
  private readonly grid=new THREE.GridHelper(7.6,38,'#80958b','#9eb2a1');
  private helper:THREE.BoxHelper|null=null;
  private enabled=false;
  private selected:string|null=null;
  private drag:Drag|null=null;
  private message='';
  constructor(private scene:THREE.Scene,private camera:THREE.Camera,private canvas:HTMLCanvasElement,private active:Map<string,THREE.Object3D>,private options:EditorOptions){
    this.grid.position.set(0,.018,CENTER_Z);this.grid.scale.z=6.55/7.6;this.grid.visible=false;
    const mat=this.grid.material as THREE.LineBasicMaterial;mat.transparent=true;mat.opacity=.25;mat.depthWrite=false;scene.add(this.grid);
  }
  setEnabled(enabled:boolean){this.cancel();this.enabled=enabled;this.grid.visible=enabled;if(this.helper)this.helper.visible=enabled;this.options.invalidate();}
  private inform(message:string){if(message===this.message)return;this.message=message;this.options.onMessage(message);}
  select(key:string|null){
    if(key&&(!this.active.has(key)||!editable(key)))key=null;
    if(key===this.selected&&this.helper){this.refresh();return;}
    this.selected=key;if(this.helper){this.scene.remove(this.helper);this.helper.geometry.dispose();(this.helper.material as THREE.Material).dispose();this.helper=null;}
    if(key){const object=this.active.get(key)!;this.helper=new THREE.BoxHelper(object,'#427b60');const m=this.helper.material as THREE.LineBasicMaterial;m.depthTest=false;m.transparent=true;m.opacity=.92;this.helper.renderOrder=20;this.helper.visible=this.enabled;this.scene.add(this.helper);}
    this.options.onSelection(key);this.inform('');this.options.invalidate();
  }
  refresh(){
    const s=SCALE[this.options.getDesign().size];this.grid.scale.set(s,1,6.55/7.6*s);
    if(this.selected&&!this.active.has(this.selected)){this.select(null);return;}
    if(this.helper&&this.selected){this.active.get(this.selected)?.updateWorldMatrix(true,true);this.helper.update();}
    this.options.invalidate();
  }
  private aim(event:PointerEvent){const rect=this.canvas.getBoundingClientRect();if(!rect.width||!rect.height)return false;this.pointer.set((event.clientX-rect.left)/rect.width*2-1,-(event.clientY-rect.top)/rect.height*2+1);this.camera.updateMatrixWorld();this.ray.setFromCamera(this.pointer,this.camera);return true;}
  down(event:PointerEvent){
    if(!this.enabled||this.drag||event.button!==0||!this.aim(event))return;
    const roots=[...this.active.entries()].filter(([k])=>editable(k)).map(([,o])=>o);
    const hit=this.ray.intersectObjects(roots,true)[0];if(!hit){this.select(null);return;}
    let root:THREE.Object3D|null=hit.object;while(root&&!root.userData.modelKey)root=root.parent;
    const key=root?.userData.modelKey as string|undefined;if(!key||!this.active.has(key))return;
    event.preventDefault();this.canvas.focus({preventScroll:true});this.select(key);
    const design=this.options.getDesign(),type=kind(key),plane=new THREE.Plane(new THREE.Vector3(0,1,0),-(type==='desk'?.78:type==='coffee'?.94:0));
    const start=this.ray.ray.intersectPlane(plane,new THREE.Vector3());if(!start)return;
    this.drag={id:event.pointerId,key,start,plane,original:design,pose:{...(design.poses[poseKey(key)]||defaultPose())},changed:false};
    this.canvas.setPointerCapture(event.pointerId);this.canvas.dataset.dragging='true';
  }
  move(event:PointerEvent){
    const d=this.drag;if(!d||d.id!==event.pointerId||!this.aim(event))return;event.preventDefault();
    const point=this.ray.ray.intersectPlane(d.plane,new THREE.Vector3());if(!point)return;
    let dx=point.x-d.start.x,dz=point.z-d.start.z;
    const design=this.options.getDesign(),keys=[...this.active.keys()];
    if(kind(d.key)==='desk'){
      const desk=keys.find(k=>['oak','cloud','walnut'].includes(k))||'oak';const offset=rotate(dx,dz,-centerFor(desk,design,keys).angle);dx=offset.x;dz=offset.z;
    }
    const step=kind(d.key)==='desk'||kind(d.key)==='coffee'?.025:.10;
    const snap=(n:number)=>design.snap?Math.round(n/step)*step:n;
    const pose={...d.pose,x:d.pose.x+snap(dx),z:d.pose.z+snap(dz)};
    if(this.tryPose(d.key,pose,false))d.changed=true;
  }
  up(event:PointerEvent){
    if(this.drag?.id!==event.pointerId)return;
    const drag=this.drag;this.drag=null;delete this.canvas.dataset.dragging;
    if(this.canvas.hasPointerCapture(event.pointerId))this.canvas.releasePointerCapture(event.pointerId);
    if(drag.changed)this.options.commit(this.options.getDesign());
  }
  cancel(){
    const d=this.drag;if(!d)return;this.drag=null;delete this.canvas.dataset.dragging;
    if(this.canvas.hasPointerCapture(d.id))this.canvas.releasePointerCapture(d.id);
    this.options.applyDraft(d.original);this.inform('');
  }
  private tryPose(key:string,pose:Pose,commit:boolean){
    const design=this.options.getDesign(),id=poseKey(key),previous=design.poses[id]||defaultPose();
    if(Math.abs(previous.x-pose.x)<.00001&&Math.abs(previous.z-pose.z)<.00001&&Math.abs(previous.angle-pose.angle)<.00001)return false;
    if(!canPlace(key,pose,design,[...this.active.keys()])){this.inform('Not enough clear space. Try moving in another direction.');return false;}
    this.inform('');const next={...design,poses:{...design.poses,[id]:pose}};this.options.applyDraft(next);if(commit)this.options.commit(next);return true;
  }
  nudge(x:number,z:number){
    if(!this.enabled||!this.selected||this.drag)return;const design=this.options.getDesign(),key=this.selected,p=design.poses[poseKey(key)]||defaultPose();
    const step=kind(key)==='desk'||kind(key)==='coffee'?.025:.10;
    this.tryPose(key,{...p,x:p.x+x*step,z:p.z+z*step},true);
  }
  rotate(degrees:number){if(!this.enabled||!this.selected||this.drag)return;const d=this.options.getDesign(),p=d.poses[poseKey(this.selected)]||defaultPose();this.tryPose(this.selected,{...p,angle:p.angle+degrees*Math.PI/180},true);}
  resetSelected(){if(this.selected&&this.enabled&&!this.drag)this.tryPose(this.selected,defaultPose(),true);}
  dispose(){this.cancel();this.scene.remove(this.grid);this.grid.geometry.dispose();(this.grid.material as THREE.Material).dispose();if(this.helper){this.scene.remove(this.helper);this.helper.geometry.dispose();(this.helper.material as THREE.Material).dispose();}}
}
