'use client';
import { useCallback, useEffect, useState } from 'react';
import { DEFAULT_DESIGN, normalizeDesign, type Design } from '../scene/design-layout';
const KEY='monis-room-design-v4';
type History={past:Design[];present:Design;future:Design[]};
const initial=():History=>({past:[],present:normalizeDesign(DEFAULT_DESIGN),future:[]});
export function useRoomDesign(){
  const [history,setHistory]=useState<History>(initial);
  const [ready,setReady]=useState(false);
  useEffect(()=>{try{const raw=localStorage.getItem(KEY);if(raw)setHistory({...initial(),present:normalizeDesign(JSON.parse(raw))});else if(window.matchMedia('(max-width: 600px)').matches||(navigator.hardwareConcurrency||8)<=4)setHistory({...initial(),present:{...normalizeDesign(DEFAULT_DESIGN),quality:'performance'}});}catch{}setReady(true);},[]);
  useEffect(()=>{if(ready)try{localStorage.setItem(KEY,JSON.stringify(history.present));}catch{}},[history.present,ready]);
  const update=useCallback((next:Design)=>setHistory(h=>{
    const normalized=normalizeDesign(next);
    if(JSON.stringify(h.present)===JSON.stringify(normalized))return h;
    return {past:[...h.past.slice(-39),h.present],present:normalized,future:[]};
  }),[]);
  const undo=useCallback(()=>setHistory(h=>h.past.length?{past:h.past.slice(0,-1),present:h.past[h.past.length-1],future:[h.present,...h.future]}:h),[]);
  const redo=useCallback(()=>setHistory(h=>h.future.length?{past:[...h.past,h.present],present:h.future[0],future:h.future.slice(1)}:h),[]);
  const reset=useCallback(()=>setHistory(initial()),[]);
  return {design:history.present,update,undo,redo,reset,canUndo:history.past.length>0,canRedo:history.future.length>0};
}

export type RoomDesignController = ReturnType<typeof useRoomDesign>;
