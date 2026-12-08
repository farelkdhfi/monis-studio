'use client';
import { useEffect, useRef, type ReactNode } from 'react';
import { Icon } from './icon';
export function CatalogSheet({children,onClose,lastProduct}:{children:ReactNode;onClose:()=>void;lastProduct:string|null}){
  const dialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const element=dialog.current;if(!element)return;const old=document.body.style.overflow;
    element.showModal();document.body.style.overflow='hidden';
    const frame=requestAnimationFrame(()=>{if(lastProduct)document.getElementById(`product-${lastProduct}`)?.scrollIntoView({block:'nearest'});});
    return()=>{cancelAnimationFrame(frame);document.body.style.overflow=old;if(element.open)element.close();};
  },[lastProduct]);
  return <dialog className="catalog-sheet" ref={dialog} aria-label="Browse workspace furniture" onCancel={e=>{e.preventDefault();onClose();}} onClick={e=>{if(e.target===e.currentTarget)onClose();}}><div className="catalog-sheet-inner"><div className="sheet-header"><span>Customize your workspace</span><button type="button" className="icon-button" aria-label="Close catalog" onClick={onClose} autoFocus><Icon name="close"/></button></div>{children}</div></dialog>;
}
