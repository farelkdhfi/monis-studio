'use client';
import { useCallback, useEffect, useState } from 'react';
import type { AccessoryId, ChairId, DeskId, RentalDuration, Setup } from '../types';
import { clampQuantity, freshSetup, normalizeSetup } from '../lib/setup';
const STORAGE_KEY='monis-studio-v3';
const LEGACY_KEY='monis-studio-v1';
export function useWorkspace() {
  const [setup,setSetup]=useState<Setup>(freshSetup);
  const [hydrated,setHydrated]=useState(false);
  useEffect(()=>{
    try {const saved=localStorage.getItem(STORAGE_KEY);const legacy=localStorage.getItem(LEGACY_KEY);if(saved)setSetup(normalizeSetup(JSON.parse(saved)));else if(legacy)setSetup(normalizeSetup(JSON.parse(legacy),true));}catch {/* Optional persistence */}
    setHydrated(true);
  },[]);
  useEffect(()=>{if(hydrated)try{localStorage.setItem(STORAGE_KEY,JSON.stringify(setup));}catch{/* Optional persistence */}},[setup,hydrated]);
  const selectDesk=useCallback((desk:DeskId)=>setSetup(p=>p.desk===desk?p:{...p,desk}),[]);
  const selectChair=useCallback((chair:ChairId)=>setSetup(p=>p.chair===chair?p:{...p,chair}),[]);
  const adjustAccessory=useCallback((id:AccessoryId,delta:number)=>setSetup(p=>{const q=clampQuantity(id,p.extras[id]+delta);return q===p.extras[id]?p:{...p,extras:{...p.extras,[id]:q}};}),[]);
  const setMonths=useCallback((months:RentalDuration)=>setSetup(p=>({...p,months})),[]);
  const applyPreset=useCallback((preset:Setup)=>setSetup(p=>({...normalizeSetup(preset),months:p.months})),[]);
  const reset=useCallback(()=>setSetup(freshSetup()),[]);
  return {setup,hydrated,selectDesk,selectChair,adjustAccessory,setMonths,applyPreset,reset};
}
