'use client';
import { useEffect, useRef, useState } from 'react';
import { CATALOG } from '../catalog';
import type { AccessoryId, Setup, ViewRequest, Zone } from '../types';
import { Icon } from './icon';
import { RoomViewport } from './room-viewport';
import type { RoomDesignController } from '../hooks/use-room-design';

export function WorkspacePreview({setup,room,count,view,onView,onReset,onContinueEditing,onAdjust}:{setup:Setup;room:RoomDesignController;count:number;view:ViewRequest;onView:(zone:Zone)=>void;onReset:()=>void;onContinueEditing:()=>void;onAdjust:(id:AccessoryId,delta:number)=>void}){
  const [expanded,setExpanded]=useState(false);
  const section=useRef<HTMLElement>(null);
  const previousFocus=useRef<HTMLElement|null>(null);
  useEffect(()=>{
    if(!expanded)return;
    previousFocus.current=document.activeElement instanceof HTMLElement?document.activeElement:null;
    const old=document.body.style.overflow;document.body.style.overflow='hidden';
    const onKey=(event:KeyboardEvent)=>{
      if(event.key==='Escape'){setExpanded(false);return;}
      if(event.key==='Tab'){
        const focusable=Array.from(section.current?.querySelectorAll<HTMLElement>('button:not(:disabled),select:not(:disabled),input:not(:disabled),canvas[tabindex="0"]')??[]).filter(el=>el.getClientRects().length>0);
        const first=focusable[0],last=focusable[focusable.length-1];if(!first||!last)return;
        if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
      }
    };
    section.current?.querySelector<HTMLElement>('.view-expand')?.focus({preventScroll:true});
    document.addEventListener('keydown',onKey);
    return()=>{document.body.style.overflow=old;document.removeEventListener('keydown',onKey);previousFocus.current?.focus({preventScroll:true});};
  },[expanded]);
  return <section ref={section} id="workspace-preview" className={`preview-card ${expanded?'preview-card--expanded':''}`} aria-label="Live workspace preview" role={expanded?'dialog':undefined} aria-modal={expanded?true:undefined}>
    <div className="preview-toolbar"><div className="preview-status"><span className="live-dot"/> Live workspace <span className="toolbar-separator"/> <span className="preview-count">{count} rental items</span></div><button className="text-button" onClick={onReset}><Icon name="reset" width="16" height="16"/> Reset</button></div>
    <RoomViewport room={room} onAdjust={onAdjust} setup={setup} view={view} onView={onView} expanded={expanded} onExpand={()=>setExpanded(v=>!v)}/>
    <div className="preview-foot"><span><Icon name="info" width="15" height="15"/> {CATALOG[setup.desk].name} + {CATALOG[setup.chair].name}</span><span>Illustrative 3D furniture</span></div>
    {!expanded&&<button className="mobile-edit-button" type="button" onClick={onContinueEditing}>Continue customizing <Icon name="arrow-right" width="16" height="16"/></button>}
  </section>;
}
