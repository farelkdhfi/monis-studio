import type { Setup } from '../types';
import { getTotals, formatPrice } from './setup';
export const DELIVERY_AREAS = [
  {id:'canggu',name:'Canggu / Pererenan',fee:150_000},
  {id:'seminyak',name:'Seminyak / Kerobokan',fee:175_000},
  {id:'denpasar',name:'Denpasar / Sanur',fee:200_000},
  {id:'ubud',name:'Ubud',fee:250_000},
  {id:'uluwatu',name:'Uluwatu / Bukit',fee:300_000},
] as const;
export type DeliveryArea = typeof DELIVERY_AREAS[number]['id'];
export type RentalDetails = {start:string; area:DeliveryArea; method:'delivery'|'pickup'};
export type Booking = {reference:string; created:string; details:RentalDetails; end:string; months:number; lines:{name:string;quantity:number;monthly:number}[];monthly:number;delivery:number;total:number;count:number};
export function dateKey(date:Date){return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;}
export function addMonths(start:string,months:number){
  const [year,month,day]=start.split('-').map(Number);const d=new Date(year,month-1+months,1);const last=new Date(d.getFullYear(),d.getMonth()+1,0).getDate();d.setDate(Math.min(day,last));return dateKey(d);
}
export function validStart(value:string,today:string){if(!/^\d{4}-\d{2}-\d{2}$/.test(value)||value<today)return false;const [y,m,d]=value.split('-').map(Number);return dateKey(new Date(y,m-1,d))===value;}
export function rentalQuote(setup:Setup,details:RentalDetails){const base=getTotals(setup);const delivery=details.method==='delivery'?(DELIVERY_AREAS.find(a=>a.id===details.area)?.fee??0):0;return {...base,delivery,grandTotal:base.total+delivery,end:addMonths(details.start,setup.months)};}
export function createBooking(setup:Setup,details:RentalDetails,reference:string,created:string):Booking{const q=rentalQuote(setup,details);return {reference,created,details:{...details},end:q.end,months:setup.months,lines:q.lines.map(({product,quantity,total})=>({name:product.name,quantity,monthly:total})),monthly:q.monthly,delivery:q.delivery,total:q.grandTotal,count:q.count};}
export function bookingReceipt(b:Booking){return ['MONIS Studio — demo rental confirmation',`Reference: ${b.reference}`,`Start: ${b.details.start}`,`Return: ${b.end}`,`Fulfilment: ${b.details.method==='pickup'?'Self pickup':DELIVERY_AREAS.find(a=>a.id===b.details.area)?.name}`,...b.lines.map(l=>`${l.quantity} × ${l.name} — ${formatPrice(l.monthly)}/month`),`Monthly: ${formatPrice(b.monthly)}`,`Delivery: ${formatPrice(b.delivery)}`,`Total: ${formatPrice(b.total)}`,'Simulation only. No actual reservation, payment or delivery.'].join('\n');}
