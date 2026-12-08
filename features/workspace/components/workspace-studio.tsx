'use client';
import { useEffect, useRef, useState } from 'react';
import { useWorkspace } from '../hooks/use-workspace';
import { useRoomDesign } from '../hooks/use-room-design';
import { clampQuantity, formatPrice, getTotals, setupSignature } from '../lib/setup';
import { CATALOG } from '../catalog';
import type { Category, DeskId, ChairId, AccessoryId, ProductId, Setup, ViewRequest, Zone } from '../types';
import { CatalogPanel } from './catalog-panel';
import { CatalogSheet } from './catalog-sheet';
import { CheckoutDialog } from './checkout-dialog';
import { BookingHistory } from './booking-history';
import type { Booking } from '../lib/rental';
import { PresetPicker } from './preset-picker';
import { SiteHeader } from './site-header';
import { StudioFooter } from './studio-footer';
import { WorkspacePreview } from './workspace-preview';
import { Icon } from './icon';

const scrollBehavior=():ScrollBehavior=>window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth';
export function WorkspaceStudio(){
  const workspace=useWorkspace(),room=useRoomDesign();const {setup}=workspace;const {monthly,count}=getTotals(setup);
  const [category,setCategory]=useState<Category>('desk'),[checkout,setCheckout]=useState(false),[sheet,setSheet]=useState(false);
  const [history,setHistory]=useState(false),[savedBooking,setSavedBooking]=useState<Booking|null>(null);
  const [view,setView]=useState<ViewRequest>({zone:'overview',revision:0});
  const [previewScrollTick,setPreviewScrollTick]=useState(0);
  const lastProduct=useRef<ProductId|null>(null);
  const pendingPreviewScroll=useRef(false);
  useEffect(()=>{const mq=window.matchMedia('(max-width: 960px)');const change=()=>{if(!mq.matches)setSheet(false);};mq.addEventListener('change',change);return()=>mq.removeEventListener('change',change);},[]);
  const requestView=(zone:Zone,force=true)=>setView(previous=>!force&&previous.zone===zone?previous:{zone,revision:previous.revision+1});
  function queuePreviewScroll(){pendingPreviewScroll.current=true;setPreviewScrollTick(t=>t+1);}
  useEffect(()=>{
    if(!pendingPreviewScroll.current)return;
    let active=true,raf1=0,raf2=0;
    const run=()=>{
      if(!active)return;
      const preview=document.getElementById('workspace-preview');if(!preview){pendingPreviewScroll.current=false;return;}
      preview.scrollIntoView({behavior:scrollBehavior(),block:'start'});
      pendingPreviewScroll.current=false;
    };
    raf1=requestAnimationFrame(()=>{raf2=requestAnimationFrame(run);});
    return()=>{active=false;cancelAnimationFrame(raf1);cancelAnimationFrame(raf2);};
  },[previewScrollTick,setup,view.revision]);
  function afterSelection(zone:Zone,product?:ProductId){
    lastProduct.current=product??lastProduct.current;if(product)setCategory(CATALOG[product].category);
    setSheet(false);setView(previous=>({zone,revision:previous.revision+1,product:product??previous.product}));queuePreviewScroll();
  }
  function chooseDesk(id:DeskId){if(setup.desk===id)return;workspace.selectDesk(id);afterSelection(CATALOG[id].zone,id);}
  function chooseChair(id:ChairId){if(setup.chair===id)return;workspace.selectChair(id);afterSelection(CATALOG[id].zone,id);}
  function adjust(id:AccessoryId,delta:number){
    const next=clampQuantity(id,setup.extras[id]+delta);if(next===setup.extras[id])return;
    // Monitor quantity changes use a balanced, non-overlapping starting arrangement.
    if(id==='monitor'||next===0){const poses={...room.design.poses};delete poses[id];if(id==='monitor')delete poses['monitor:2'];room.update({...room.design,poses});}
    workspace.adjustAccessory(id,delta);afterSelection(CATALOG[id].zone,id);
  }
  function applyPreset(preset:Setup){if(setupSignature(preset)===setupSignature(setup))return;workspace.applyPreset(preset);room.update({...room.design,poses:{}});lastProduct.current=null;afterSelection('overview');}
  function reset(){workspace.reset();room.reset();setCategory('desk');lastProduct.current=null;requestView('overview');queuePreviewScroll();}
  function continueEditing(){
    if(window.matchMedia('(max-width: 960px)').matches){if(lastProduct.current)setCategory(CATALOG[lastProduct.current].category);setSheet(true);return;}
    const product=lastProduct.current&&document.getElementById(`product-${lastProduct.current}`);(product||document.getElementById('workspace-catalog'))?.scrollIntoView({behavior:scrollBehavior(),block:'start'});
  }
  function review(){setSheet(false);setSavedBooking(null);setCheckout(true);}
  const catalog=<CatalogPanel setup={setup} category={category} monthly={monthly} count={count} onCategory={setCategory} onDesk={chooseDesk} onChair={chooseChair} onAccessory={adjust} onReview={review}/>;
  return <><SiteHeader onBookings={()=>setHistory(true)}/><main className="page-shell" id="studio">
    <section className="hero"><div><div className="hero-kicker"><span className="hero-kicker-dot"/> THE WORKSPACE EDIT <span> / 05</span></div><h1>Make room for <span>good work.</span></h1><p>Design your ideal Bali studio. Arrange every piece, make the room your own, and step inside.</p></div><div className="hero-meta"><span>YOUR SPACE. YOUR RULES.</span><span>Flexible monthly rental concept</span></div></section>
    <div className="workspace-grid"><WorkspacePreview setup={setup} room={room} count={count} view={view} onView={requestView} onReset={reset} onContinueEditing={continueEditing} onAdjust={adjust}/>{!sheet&&catalog}<PresetPicker setup={setup} onApply={applyPreset}/></div>
    <StudioFooter/>
  </main><div className="mobile-rental-bar" aria-label="Workspace rental actions"><div><small>Monthly estimate</small><strong>{formatPrice(monthly)}</strong></div><button type="button" className="mobile-browse" onClick={continueEditing}><Icon name="plus" width="17" height="17"/> Items</button><button type="button" className="mobile-review" onClick={review}>Review <Icon name="arrow-right" width="17" height="17"/></button></div>{sheet&&<CatalogSheet onClose={()=>setSheet(false)} lastProduct={lastProduct.current}>{catalog}</CatalogSheet>}{history&&<BookingHistory onClose={()=>setHistory(false)} onOpen={booking=>{setHistory(false);setSavedBooking(booking);setCheckout(true);}}/>}{checkout&&<CheckoutDialog setup={setup} initialBooking={savedBooking} onClose={()=>setCheckout(false)} onDurationChange={workspace.setMonths}/>}</>;
}
