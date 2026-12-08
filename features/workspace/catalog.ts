import { ACCESSORY_IDS } from './types';
import type { AccessoryId, Category, Product, ProductId, Setup, Zone } from './types';

/** Illustrative pricing, not a live Monis inventory. All amounts are IDR/month. */
function product(id: ProductId, category: Category, zone: Product['zone'], name: string, subtitle: string, price: number): Product {
  return { id, category, zone, name, subtitle, price, image: `/workspace/products/${id}.webp` };
}
export const CATALOG: Readonly<Record<ProductId, Product>> = {
  oak: product('oak','desk','work','The Oak','Natural oak · 175 × 77 cm',450_000),
  cloud: product('cloud','desk','work','The Cloud','Soft white · sit / stand',550_000),
  walnut: product('walnut','desk','work','The Walnut','Dark wood · steel frame',490_000),
  mesh: product('mesh','chair','work','Air Mesh','Graphite · ergonomic',350_000),
  lounge: product('lounge','chair','work','Studio Chair','Sand linen · cushioned',500_000),
  executive: product('executive','chair','work','Executive','Warm brown · high back',620_000),
  monitor: product('monitor','tech','work','27″ Display','Slim bezel · up to two',300_000),
  keyboard: product('keyboard','tech','work','Compact Keyboard','Low-profile · warm white',70_000),
  mouse: product('mouse','tech','work','Wireless Mouse','Compact · warm white',35_000),
  laptop: product('laptop','tech','work','14″ Laptop','Portable · silver finish',1_250_000),
  headset: product('headset','tech','work','Focus Headphones','Over-ear · graphite',110_000),
  speakers: product('speakers','tech','work','Studio Speakers','Stereo pair · compact',120_000),
  deskmat: product('deskmat','tech','work','Desk Mat','Soft sage · wide',40_000),
  hub: product('hub','tech','work','USB-C Hub','Multiport · aluminum',65_000),
  lamp: product('lamp','decor','work','Arc Lamp','Brushed brass · warm light',85_000),
  plant: product('plant','decor','work','Little Green','Desktop plant · ceramic',50_000),
  floorlamp: product('floorlamp','decor','lounge','Linen Floor Lamp','Soft shade · brass stand',140_000),
  floorplant: product('floorplant','decor','lounge','Tropical Plant','Tall foliage · terracotta',115_000),
  rug: product('rug','decor','lounge','Woven Rug','Natural fiber · 2.8 m',190_000),
  clock: product('clock','decor','storage','Oak Wall Clock','Silent movement · natural',55_000),
  fan: product('fan','decor','storage','Breeze Fan','Floor standing · sage',125_000),
  drawer: product('drawer','storage','work','Mobile Drawer','Three drawers · oak',160_000),
  shelf: product('shelf','storage','storage','Open Shelf','Five tiers · steel and oak',230_000),
  cabinet: product('cabinet','storage','storage','Low Cabinet','Two doors · oak',220_000),
  whiteboard: product('whiteboard','storage','storage','Idea Board','Freestanding · writable',150_000),
  sofa: product('sofa','lounge','lounge','Cloud Sofa','Two seats · linen',650_000),
  'coffee-table': product('coffee-table','lounge','lounge','Pebble Table','Oval top · natural wood',160_000),
  beanbag: product('beanbag','lounge','lounge','Soft Landing','Relaxed seat · sand',180_000),
  espresso: product('espresso','coffee','coffee','Espresso Machine','Compact · stainless finish',360_000),
  kettle: product('kettle','coffee','coffee','Electric Kettle','Matte sage · cordless',95_000),
  mug: product('mug','coffee','coffee','Ceramic Mug','Stoneware · warm sand',20_000),
};
export const CATEGORIES: { id: Category; label: string; description: string }[] = [
  { id:'desk',label:'Desks',description:'Start with a surface that suits your work.' },
  { id:'chair',label:'Chairs',description:'Comfort for every working day.' },
  { id:'tech',label:'Tech',description:'Build a productive, connected desk.' },
  { id:'decor',label:'Decor',description:'Add light, greenery and a personal touch.' },
  { id:'storage',label:'Storage',description:'Make room for your ideas and belongings.' },
  { id:'lounge',label:'Lounge',description:'Make space to slow down and recharge.' },
  { id:'coffee',label:'Coffee',description:'Finish your studio with a coffee corner.' },
];
export const ZONES: { id: Zone; label: string }[] = [
  {id:'overview',label:'Whole room'}, {id:'work',label:'Workstation'}, {id:'storage',label:'Storage'}, {id:'lounge',label:'Lounge'}, {id:'coffee',label:'Coffee bar'},
];
export const ACCESSORIES = ACCESSORY_IDS;
export const LIMITS = Object.fromEntries(ACCESSORIES.map(id => [id,id === 'monitor' ? 2 : 1])) as Record<AccessoryId,number>;
export function extras(overrides: Partial<Setup['extras']> = {}): Setup['extras'] {
  return { ...Object.fromEntries(ACCESSORIES.map(id => [id,0])) as Setup['extras'], ...overrides };
}
export const DEFAULT_SETUP: Setup = {desk:'oak',chair:'mesh',extras:extras({monitor:1,lamp:1,floorlamp:1}),months:1};
export const PRESETS: { id: string; name: string; subtitle: string; image: string; setup: Setup }[] = [
  {id:'focus',name:'The Focus',subtitle:'A clean start',image:'/workspace/previews/focus.webp',setup:{desk:'oak',chair:'mesh',extras:extras({monitor:1,keyboard:1,mouse:1,deskmat:1}),months:1}},
  {id:'creative',name:'The Creative',subtitle:'Work meets slow living',image:'/workspace/previews/creative.webp',setup:{desk:'walnut',chair:'lounge',extras:extras({monitor:1,keyboard:1,mouse:1,lamp:1,plant:1,sofa:1,'coffee-table':1,rug:1,floorplant:1,espresso:1}),months:1}},
  {id:'power',name:'The Power',subtitle:'A fully equipped studio',image:'/workspace/previews/power.webp',setup:{desk:'cloud',chair:'executive',extras:extras({monitor:2,laptop:1,keyboard:1,mouse:1,speakers:1,hub:1,lamp:1,drawer:1,shelf:1,whiteboard:1}),months:1}},
];
