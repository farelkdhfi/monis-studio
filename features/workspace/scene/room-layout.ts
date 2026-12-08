import type { AccessoryId, ProductId, Setup, Zone } from '../types';

export type Point3 = [number, number, number];
export const VIEWS: Record<Zone, { camera: Point3; target: Point3 }> = {
  overview: {camera:[8.0,6.6,10.0],target:[0,.65,1.85]},
  work: {camera:[2.65,2.25,2.9],target:[.0,.75,-.10]},
  storage: {camera:[.2,3.3,6.1],target:[0,.9,-.55]},
  lounge: {camera:[.45,2.15,5.1],target:[-2.45,.58,3.1]},
  coffee: {camera:[4.15,2.10,2.1],target:[2.65,1.05,4.18]},
};
// Separate close-ups for products outside the central viewpoint.
export const PRODUCT_VIEWS: Partial<Record<ProductId, { camera: Point3; target: Point3 }>> = {
  cabinet: {camera:[-.2,2.1,2.5],target:[-2.68,.55,-.93]},
  clock: {camera:[-.4,2.65,2.0],target:[-2.58,1.8,-1.27]},
  shelf: {camera:[4.6,2.7,2.35],target:[2.97,1.0,-.88]},
  whiteboard: {camera:[4.0,2.6,2.3],target:[1.95,1.1,-.94]},
  fan: {camera:[1.25,2.4,3.4],target:[3.3,.7,1.12]},
};
export const WALK_BOUNDS = {minX:-3.55,maxX:3.55,minZ:-1.17,maxZ:4.97};
export const WALK_START: Point3 = [.35,1.55,4.65];
export const EYE_HEIGHT=1.55;
export type Footprint={x:number;z:number;halfX:number;halfZ:number};
const FIXED: Footprint[] = [
  {x:0,z:-.34,halfX:.88,halfZ:.39}, // main desk
  {x:.12,z:.55,halfX:.34,halfZ:.36}, // task chair
  {x:2.65,z:4.23,halfX:.98,halfZ:.36}, // built-in coffee counter
];
const OPTIONAL: Partial<Record<AccessoryId,Footprint>> = {
  drawer:{x:1.26,z:-.26,halfX:.25,halfZ:.28},shelf:{x:2.97,z:-.88,halfX:.47,halfZ:.25},cabinet:{x:-2.68,z:-.93,halfX:.64,halfZ:.30},whiteboard:{x:1.95,z:-.94,halfX:.52,halfZ:.28},
  sofa:{x:-2.50,z:3.98,halfX:1.06,halfZ:.45},'coffee-table':{x:-2.50,z:2.68,halfX:.58,halfZ:.34},beanbag:{x:-1.15,z:3.55,halfX:.49,halfZ:.49},floorlamp:{x:-3.43,z:3.90,halfX:.21,halfZ:.21},floorplant:{x:-3.38,z:1.90,halfX:.34,halfZ:.34},fan:{x:3.30,z:1.12,halfX:.23,halfZ:.23},
};
export function obstaclesFor(setup:Setup):Footprint[] {
  return [...FIXED,...(Object.entries(OPTIONAL) as [AccessoryId,Footprint][]).filter(([id])=>setup.extras[id]>0).map(([,footprint])=>footprint)];
}
export function canWalkTo(x:number,z:number,obstacles:Footprint[]):boolean {
  if(x<WALK_BOUNDS.minX||x>WALK_BOUNDS.maxX||z<WALK_BOUNDS.minZ||z>WALK_BOUNDS.maxZ)return false;
  const radius=.17;
  return !obstacles.some(o=>Math.abs(x-o.x)<o.halfX+radius&&Math.abs(z-o.z)<o.halfZ+radius);
}
