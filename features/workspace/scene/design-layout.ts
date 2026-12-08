import { MODEL_BOUNDS } from './model-bounds';
import type { Setup } from '../types';
import { getModelKeys } from '../lib/setup';

export type Pose = { x: number; z: number; angle: number };
export type RoomSize = 'compact' | 'studio' | 'large';
export type Quality = 'performance' | 'balanced' | 'ultra';
export type Design = {
  size: RoomSize; wall: 'chalk' | 'sage' | 'sand' | 'charcoal';
  floor: 'oak' | 'walnut' | 'concrete'; light: 'morning' | 'day' | 'evening' | 'night';
  view: 'garden' | 'coast' | 'city'; lamps: boolean; quality: Quality; snap: boolean;
  poses: Record<string, Pose>;
};
export const DEFAULT_DESIGN: Design = {
  size: 'studio', wall: 'chalk', floor: 'oak', light: 'night', view: 'garden', lamps: true,
  quality: 'balanced', snap: true, poses: {},
};
export const SCALE = { compact: .90, studio: 1, large: 1.20 };
export const CENTER_Z = 1.85;
export const SHELL = ['room', 'back-wall', 'left-wall', 'right-wall', 'front-wall'];
const DESKS = ['oak', 'cloud', 'walnut'];
const CHAIRS = ['mesh', 'lounge', 'executive'];
const DESKTOP = ['monitor', 'keyboard', 'mouse', 'laptop', 'headset', 'speakers', 'deskmat', 'hub', 'lamp', 'plant'];
const COFFEE = ['espresso', 'kettle', 'mug'];
export const assetKey = (key: string) => key.split(':')[0];
export const kind = (key: string) => SHELL.includes(key) ? 'shell' : DESKTOP.includes(assetKey(key)) ? 'desk' : COFFEE.includes(key) ? 'coffee' : key === 'clock' ? 'wall' : key === 'rug' ? 'rug' : 'floor';
export const poseKey = (key: string) => DESKS.includes(key) ? 'desk' : CHAIRS.includes(key) ? 'chair' : key;
export const editable = (key: string) => !['shell', 'wall'].includes(kind(key));
export const bounds = (key: string) => MODEL_BOUNDS[assetKey(key)];
export const rotate = (x: number, z: number, a: number) => ({ x: x*Math.cos(a)+z*Math.sin(a), z: -x*Math.sin(a)+z*Math.cos(a) });
export const defaultPose = (): Pose => ({ x: 0, z: 0, angle: 0 });
export const getSceneKeys = (setup: Setup) => getModelKeys(setup).flatMap(key => key === 'monitor-dual' ? ['monitor', 'monitor:2'] : [key]);
export function normalizeDesign(raw: unknown): Design {
  const d = {...DEFAULT_DESIGN, poses:{}} as Design;
  if (!raw || typeof raw !== 'object') return d;
  const r = raw as Partial<Design>;
  for (const [key, values] of Object.entries({size:['compact','studio','large'],wall:['chalk','sage','sand','charcoal'],floor:['oak','walnut','concrete'],light:['morning','day','evening','night'],view:['garden','coast','city'],quality:['performance','balanced','ultra']})) {
    const v = r[key as keyof Design]; if (typeof v==='string' && values.includes(v)) Object.assign(d,{[key]:v});
  }
  if(typeof r.snap==='boolean') d.snap=r.snap;
  if(typeof r.lamps==='boolean') d.lamps=r.lamps;
  const valid = new Set([...Object.keys(MODEL_BOUNDS).map(poseKey), 'monitor:2']);
  if(r.poses && typeof r.poses==='object') for(const [k,p] of Object.entries(r.poses)) {
    if(!valid.has(k)||!p||![p.x,p.z,p.angle].every(Number.isFinite)) continue;
    d.poses[k]={x:Math.max(-12,Math.min(12,p.x)),z:Math.max(-12,Math.min(12,p.z)),angle:p.angle%(Math.PI*2)};
  }
  return d;
}
export function extents(key:string,angle:number){const b=bounds(key);return {halfX:Math.abs(Math.cos(angle))*b[3]+Math.abs(Math.sin(angle))*b[5],halfZ:Math.abs(Math.sin(angle))*b[3]+Math.abs(Math.cos(angle))*b[5]};}
function baseCenter(key:string,design:Design,keys:string[]){
  const [x,y,z,hx,,hz]=bounds(key),s=SCALE[design.size];
  if(kind(key)==='desk'){
    const bx=key==='monitor:2'?.31:key==='monitor'&&keys.includes('monitor:2')?-.32:x;
    return {x:bx,y,z};
  }
  const sx=x*s,sz=CENTER_Z+(z-CENTER_Z)*s;
  if(kind(key)==='floor'||kind(key)==='rug'){
    // Keep default pieces inside the smaller room without scaling the products.
    const maxX=Math.max(0,3.77*s-hx), maxZ=Math.max(0,3.27*s-hz);
    return {x:Math.max(-maxX,Math.min(maxX,sx)),y,z:CENTER_Z+Math.max(-maxZ,Math.min(maxZ,sz-CENTER_Z))};
  }
  return {x:sx,y,z:sz};
}
export function centerFor(key:string,design:Design,keys:string[]):{x:number;y:number;z:number;angle:number}{
  const b=baseCenter(key,design,keys),p=design.poses[poseKey(key)]||defaultPose();
  if(kind(key)==='desk'){
    const desk=keys.find(k=>DESKS.includes(k))||'oak',original=bounds(desk),current=centerFor(desk,design,keys);
    const rel=rotate(b.x-original[0]+p.x,b.z-original[2]+p.z,current.angle);
    return {x:current.x+rel.x,y:b.y,z:current.z+rel.z,angle:p.angle+current.angle};
  }
  return {x:b.x+p.x,y:b.y,z:b.z+p.z,angle:p.angle};
}
export function footprint(key:string,design:Design,keys:string[]){const c=centerFor(key,design,keys);return {...c,...extents(key,c.angle)};}
type Footprint = ReturnType<typeof footprint>;
const overlap=(a:Footprint,b:Footprint)=>Math.max(0,Math.min(a.x+a.halfX,b.x+b.halfX)-Math.max(a.x-a.halfX,b.x-b.halfX))*Math.max(0,Math.min(a.z+a.halfZ,b.z+b.halfZ)-Math.max(a.z-a.halfZ,b.z-b.halfZ));
const counter=(design:Design):Footprint=>{const s=SCALE[design.size];return {x:2.65*s,z:CENTER_Z+(4.23-CENTER_Z)*s,halfX:.98*s,halfZ:.36*s,y:0,angle:0};};
export function withinSurface(key:string,pose:Pose,design:Design,keys:string[]):boolean{
  const next={...design,poses:{...design.poses,[poseKey(key)]:pose}},c=footprint(key,next,keys),s=SCALE[design.size],type=kind(key);
  if(type==='desk'){
    const desk=keys.find(k=>DESKS.includes(k))||'oak',b=bounds(desk),a=baseCenter(key,design,keys),e=extents(key,pose.angle);
    return Math.abs(a.x-b[0]+pose.x)+e.halfX<=b[3]+.025&&Math.abs(a.z-b[2]+pose.z)+e.halfZ<=b[5]+.025;
  }
  if(type==='coffee'){const bar=counter(design);return Math.abs(c.x-bar.x)+c.halfX<=bar.halfX+.01&&Math.abs(c.z-bar.z)+c.halfZ<=bar.halfZ+.01;}
  return Math.abs(c.x)+c.halfX<=3.78*s&&Math.abs(c.z-CENTER_Z)+c.halfZ<=3.28*s;
}
export function canPlace(key:string,pose:Pose,design:Design,keys:string[]):boolean{
  if(!editable(key)||!keys.includes(key)||![pose.x,pose.z,pose.angle].every(Number.isFinite)||!withinSurface(key,pose,design,keys))return false;
  const next={...design,poses:{...design.poses,[poseKey(key)]:pose}},c=footprint(key,next,keys),type=kind(key);
  if(type==='rug'||key==='deskmat')return true;
  const old=footprint(key,design,keys);
  // Deliberate default contacts (e.g. a chair tucked under the desk) are permitted,
  // but edits cannot increase overlap. Rotated bounding boxes are conservative.
  for(const other of keys){
    if(other===key||!editable(other)||other==='rug'||other==='deskmat'||kind(other)!==type)continue;
    if(overlap(c,footprint(other,next,keys))>overlap(old,footprint(other,design,keys))+.0005)return false;
  }
  if(type==='floor'&&overlap(c,counter(design))>overlap(old,counter(design))+.0005)return false;
  return true;
}
export function resizeDesign(design:Design,size:RoomSize,keys:string[]):Design|null{
  const next={...design,size};
  for(const key of keys)if(editable(key)&&design.poses[poseKey(key)]&&!withinSurface(key,design.poses[poseKey(key)],next,keys))return null;
  // Reject shrink operations that introduce new floor overlaps; keep the old layout intact.
  for(const a of keys.filter(k=>kind(k)==='floor')){
    const before=footprint(a,design,keys),after=footprint(a,next,keys);
    for(const b of keys.filter(k=>kind(k)==='floor'&&k!==a)){
      if(overlap(after,footprint(b,next,keys))>overlap(before,footprint(b,design,keys))+.002&&design.poses[poseKey(a)])return null;
    }
    if(overlap(after,counter(next))>overlap(before,counter(design))+.002&&design.poses[poseKey(a)])return null;
  }
  return next;
}
export function walkingObstacles(design:Design,keys:string[]){return [counter(design),...keys.filter(k=>kind(k)==='floor').map(k=>footprint(k,design,keys))];}
export function canWalk(x:number,z:number,design:Design,keys:string[]){const s=SCALE[design.size];return Math.abs(x)<3.55*s&&Math.abs(z-CENTER_Z)<3.05*s&&!walkingObstacles(design,keys).some(o=>Math.abs(x-o.x)<o.halfX+.17&&Math.abs(z-o.z)<o.halfZ+.17);}
export function spawnPoint(design:Design,keys:string[]):[number,number,number]|null{
  const s=SCALE[design.size],z=CENTER_Z+(4.65-CENTER_Z)*s;
  if(canWalk(.35*s,z,design,keys))return [.35*s,1.55,z];
  for(let dz=0;dz<=5.5*s;dz+=.25)for(let dx=0;dx<=3.3*s;dx+=.25)for(const sign of [1,-1])if(canWalk(sign*dx,z-dz,design,keys))return [sign*dx,1.55,z-dz];
  return null;
}
