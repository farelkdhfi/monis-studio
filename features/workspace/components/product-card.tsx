import { LIMITS } from '../catalog';
import { formatPrice } from '../lib/setup';
import type { AccessoryId, Product } from '../types';
import { Icon } from './icon';

export function ProductCard({ product, selected, quantity = 0, onSelect, onAdjust }: { product: Product; selected: boolean; quantity?: number; onSelect?: () => void; onAdjust?: (delta: number) => void }) {
  const isAccessory = product.category !== 'desk' && product.category !== 'chair';
  const max = isAccessory ? LIMITS[product.id as AccessoryId] : 1;
  const details = <>
    <div className="product-image-wrap">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={product.image} width={360} height={264} alt="" className="product-image" loading="lazy"/></div>
    <div className="product-info"><strong>{product.name}</strong><span className="product-subtitle">{product.subtitle}</span><span className="product-price">{formatPrice(product.price)}<span> / mo</span></span></div>
  </>;
  if (!isAccessory) return <button id={`product-${product.id}`} type="button" className={`product-card select-product ${selected ? 'product-selected' : ''}`} onClick={onSelect} aria-pressed={selected} aria-label={`Select ${product.name}, ${formatPrice(product.price)} per month`}>
    {details}<span className="selection-circle">{selected && <Icon name="check" width="14" height="14"/>}</span>
  </button>;
  return <article id={`product-${product.id}`} className={`product-card accessory-card ${selected ? 'product-selected' : ''}`}>
    {details}<div className="quantity-control" aria-label={`${product.name} quantity`}>
      <button className="quantity-button" type="button" aria-label={`Remove ${product.name}`} disabled={quantity === 0} onClick={() => onAdjust?.(-1)}><Icon name="minus" width="15" height="15"/></button>
      <span className="quantity-value" aria-live="polite">{quantity}</span>
      <button className="quantity-button" type="button" aria-label={`Add ${product.name}`} disabled={quantity >= max} onClick={() => onAdjust?.(1)}><Icon name="plus" width="15" height="15"/></button>
    </div>
  </article>;
}
