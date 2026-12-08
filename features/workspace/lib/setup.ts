import { ACCESSORIES, CATALOG, DEFAULT_SETUP, LIMITS } from '../catalog';
import { DESKS, CHAIRS } from '../types';
import type { AccessoryId, RentalDuration, RentalLine, Setup } from '../types';
export const formatPrice = (amount: number) => `Rp ${new Intl.NumberFormat('id-ID').format(amount)}`;
export const freshSetup = (): Setup => ({...DEFAULT_SETUP,extras:{...DEFAULT_SETUP.extras}});
export function clampQuantity(id: AccessoryId, quantity: unknown): number {
  if (typeof quantity !== 'number' || !Number.isFinite(quantity)) return 0;
  return Math.max(0,Math.min(LIMITS[id],Math.floor(quantity)));
}
export function normalizeSetup(value: unknown, migrateKeyboardKit = false): Setup {
  const fallback = freshSetup();
  if (!value || typeof value !== 'object') return fallback;
  const raw = value as Partial<Setup>;
  const extras = raw.extras && typeof raw.extras === 'object'
    ? Object.fromEntries(ACCESSORIES.map(id => [id,clampQuantity(id,raw.extras?.[id])])) as Setup['extras'] : fallback.extras;
  // The old keyboard product included a mouse; preserve both pieces on migration.
  if (migrateKeyboardKit && extras.keyboard && raw.extras?.mouse === undefined) extras.mouse=1;
  return {desk:DESKS.includes(raw.desk as Setup['desk'])?raw.desk!:fallback.desk,chair:CHAIRS.includes(raw.chair as Setup['chair'])?raw.chair!:fallback.chair,extras,months:([1,3,6] as unknown[]).includes(raw.months)?raw.months as RentalDuration:fallback.months};
}
export function setupSignature(setup: Setup): string {
  return [setup.desk,setup.chair,...ACCESSORIES.map(id=>setup.extras[id])].join('|');
}
export function getModelKeys(setup: Setup): string[] {
  return ['room','back-wall','left-wall','right-wall','front-wall',setup.desk,setup.chair,
    ...ACCESSORIES.filter(id=>setup.extras[id]>0).map(id=>id==='monitor' && setup.extras.monitor===2?'monitor-dual':id)];
}
export function getRentalLines(setup: Setup): RentalLine[] {
  return [{product:CATALOG[setup.desk],quantity:1},{product:CATALOG[setup.chair],quantity:1},...ACCESSORIES.filter(id=>setup.extras[id]>0).map(id=>({product:CATALOG[id],quantity:setup.extras[id]}))].map(line=>({...line,total:line.product.price*line.quantity}));
}
export function getTotals(setup: Setup) {
  const lines=getRentalLines(setup);const monthly=lines.reduce((sum,line)=>sum+line.total,0);
  return {lines,monthly,total:monthly*setup.months,count:lines.reduce((sum,line)=>sum+line.quantity,0)};
}
export function buildRentalSummary(setup: Setup): string {
  const {lines,monthly,total}=getTotals(setup);
  return ['My MONIS Studio workspace',...lines.map(({product,quantity,total})=>`${quantity} × ${product.name} — ${formatPrice(total)}/month`),`Monthly estimate: ${formatPrice(monthly)}`,`Rental duration: ${setup.months} ${setup.months===1?'month':'months'}`,`Estimated total: ${formatPrice(total)}`,'Concept estimate only. Delivery, tax and availability are not confirmed.'].join('\n');
}
