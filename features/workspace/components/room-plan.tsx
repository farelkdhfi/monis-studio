import { getRentalLines } from '../lib/setup';
import type { Setup } from '../types';
import { ZONES } from '../catalog';

/** Non-WebGL fallback: every selection is still visible and counted. */
export function RoomPlan({setup}:{setup:Setup}){
  const lines=getRentalLines(setup);
  const zones=ZONES.filter(z=>z.id!=='overview');
  return <div className="room-plan" aria-label="Floor plan and selected products">
    <div className="plan-title"><strong>Studio floor plan</strong><span>7.8 × 6.8 m · concept layout</span></div>
    <div className="plan-grid">
      {zones.map(z=>{const items=lines.filter(line=>line.product.zone===z.id);return <div className={`plan-zone plan-${z.id}`} key={z.id}><div className="plan-zone-heading"><strong>{z.label}</strong><span>{items.reduce((sum,item)=>sum+item.quantity,0)}</span></div><div className="plan-products">{items.length?items.map(({product,quantity})=><span key={product.id}>{quantity>1?`${quantity} × `:''}{product.name}</span>):<span className="plan-empty">Space to make your own</span>}</div></div>;})}
      <div className="plan-entrance">Entrance</div>
    </div>
  </div>;
}
