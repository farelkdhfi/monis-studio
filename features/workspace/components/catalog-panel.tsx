'use client';
import { useMemo, useState } from 'react';
import { CATALOG, CATEGORIES } from '../catalog';
import type { AccessoryId, Category, ChairId, DeskId, Setup } from '../types';
import { formatPrice } from '../lib/setup';
import { Icon } from './icon';
import { ProductCard } from './product-card';

type Props={setup:Setup;category:Category;monthly:number;count:number;onCategory:(category:Category)=>void;onDesk:(id:DeskId)=>void;onChair:(id:ChairId)=>void;onAccessory:(id:AccessoryId,delta:number)=>void;onReview:()=>void;};
const CATEGORY_ICONS={desk:'desk',chair:'chair',tech:'accessories',decor:'decor',storage:'storage',lounge:'lounge',coffee:'coffee'} as const;
export function CatalogPanel({setup,category,monthly,count,onCategory,onDesk,onChair,onAccessory,onReview}:Props){
  const [query,setQuery]=useState('');
  const index=CATEGORIES.findIndex(item=>item.id===category);
  const next=CATEGORIES[index+1];
  const products=useMemo(()=>Object.values(CATALOG).filter(product=>query.trim()?`${product.name} ${product.subtitle} ${product.category}`.toLowerCase().includes(query.trim().toLowerCase()):product.category===category),[category,query]);
  const changeCategory=(id:Category)=>{setQuery('');onCategory(id);};
  return <aside className="catalog-panel" id="workspace-catalog" aria-label="Configure your workspace">
    <div className="catalog-top"><div className="catalog-topline"><span className="small-label">YOUR CONFIGURATION</span><span className="step-label">{Object.keys(CATALOG).length} products</span></div><h2>Make it yours.</h2><p>Choose pieces for every corner of your studio.</p></div>
    <div className="category-tabs category-tabs-expanded" role="group" aria-label="Furniture category">{CATEGORIES.map(item=><button key={item.id} type="button" aria-pressed={!query&&category===item.id} className={`category-tab ${!query&&category===item.id?'category-active':''}`} onClick={()=>changeCategory(item.id)}><Icon name={CATEGORY_ICONS[item.id]} width="18" height="18"/><span>{item.label}</span></button>)}</div>
    <label className="catalog-search"><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/></svg><input value={query} onChange={event=>setQuery(event.target.value)} placeholder="Search furniture & accessories" aria-label="Search all products"/>{query&&<button type="button" aria-label="Clear search" onClick={()=>setQuery('')}><Icon name="close" width="16" height="16"/></button>}</label>
    <div className="catalog-content"><div className="catalog-description"><h3>{query?'Search results':CATEGORIES[index].label} <span className="result-count">{products.length}</span></h3><p>{query?'Search across the entire studio.':CATEGORIES[index].description}</p></div>
      <div className="product-list expanded-product-list">{products.map(product=>{
        const accessory=product.category!=='desk'&&product.category!=='chair';
        return <ProductCard key={product.id} product={product} selected={product.id===setup.desk||product.id===setup.chair||(accessory&&setup.extras[product.id as AccessoryId]>0)} quantity={accessory?setup.extras[product.id as AccessoryId]:undefined} onSelect={()=>product.category==='desk'?onDesk(product.id as DeskId):onChair(product.id as ChairId)} onAdjust={delta=>onAccessory(product.id as AccessoryId,delta)}/>;
      })}{!products.length&&<p className="catalog-empty">No products match your search. Try another keyword.</p>}</div>
      {!query&&<div className="catalog-navigation"><button type="button" className="text-button" disabled={index===0} onClick={()=>changeCategory(CATEGORIES[index-1].id)}><Icon name="chevron-left" width="15" height="15"/> Back</button>{next?<button className="text-button next-step" onClick={()=>changeCategory(next.id)}>Next: {next.label}<Icon name="arrow-right" width="16" height="16"/></button>:<span className="complete-label"><Icon name="check" width="15" height="15"/> Ready to review</span>}</div>}
    </div>
    <div className="catalog-summary"><div className="summary-top"><span>Monthly estimate</span><span>{count} rental items selected</span></div><div className="summary-price" aria-live="polite">{formatPrice(monthly)}<span> / month</span></div><button className="primary-button" onClick={onReview}><span>Review my setup</span><Icon name="arrow-right"/></button><p className="summary-note">No commitment · indicative rental pricing</p></div>
  </aside>;
}
