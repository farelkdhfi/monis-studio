'use client';
import { useState } from 'react';
import { SCALE, resizeDesign, type Design, type RoomSize } from '../scene/design-layout';
import { Icon } from './icon';

const WALLS: {id:Design['wall'];label:string;color:string}[]=[{id:'chalk',label:'Chalk',color:'#e8e5dc'},{id:'sage',label:'Sage',color:'#b0c1ab'},{id:'sand',label:'Sand',color:'#d7c0a5'},{id:'charcoal',label:'Charcoal',color:'#68736e'}];
const FLOORS: {id:Design['floor'];label:string;color:string}[]=[{id:'oak',label:'Natural oak',color:'#c5a27e'},{id:'walnut',label:'Walnut',color:'#806048'},{id:'concrete',label:'Concrete',color:'#b1ada3'}];
const LIGHTS: {id:Design['light'];label:string;symbol:string}[]=[{id:'morning',label:'Morning',symbol:'◒'},{id:'day',label:'Daylight',symbol:'☀'},{id:'evening',label:'Golden hour',symbol:'◐'},{id:'night',label:'Night',symbol:'☾'}];
const SIZES: {id:RoomSize;label:string}[]=[{id:'compact',label:'Compact'},{id:'studio',label:'Studio'},{id:'large',label:'Spacious'}];
const QUALITIES: {id:Design['quality'];label:string}[]=[{id:'performance',label:'Performance'},{id:'balanced',label:'Balanced'},{id:'ultra',label:'Ultra'}];
const VIEWS: {id:Design['view'];label:string}[]=[{id:'garden',label:'Tropical garden'},{id:'coast',label:'Coast'},{id:'city',label:'City'}];
export function RoomSettings({design,keys,onChange,disabled}:{design:Design;keys:string[];onChange:(design:Design)=>void;disabled:boolean}){
  const [open,setOpen]=useState(false),[notice,setNotice]=useState('');
  function patch<K extends keyof Design>(key:K,value:Design[K]){setNotice('');onChange({...design,[key]:value});}
  function size(next:RoomSize){const changed=resizeDesign(design,next,keys);if(!changed){setNotice('This layout needs more space. Move furniture inward or keep the current room size.');return;}setNotice('');onChange(changed);}
  return <section className="room-settings" aria-label="Customize room">
    <button type="button" className="settings-toggle" aria-expanded={open} aria-controls="room-settings-body" onClick={()=>setOpen(v=>!v)}>
      <span className="settings-icon"><Icon name="sun" width="20" height="20"/></span><span className="settings-heading"><strong>Make it feel like home.</strong><span>Room, materials & atmosphere</span></span><span className="settings-chevron" aria-hidden="true">{open?'−':'+'}</span>
    </button>
    {open&&<div id="room-settings-body" className="settings-body">
      <fieldset disabled={disabled} className="settings-field"><legend>Room size</legend><div className="settings-segments size-segments">{SIZES.map(item=><button type="button" key={item.id} onClick={()=>size(item.id)} aria-pressed={design.size===item.id} className={design.size===item.id?'setting-active':''}>{item.label}<small>{(7.8*SCALE[item.id]).toFixed(1)} × {(6.8*SCALE[item.id]).toFixed(1)} m</small></button>)}</div></fieldset>
      {notice&&<p className="design-warning" role="status">{notice}</p>}
      <div className="settings-columns">
        <fieldset disabled={disabled} className="settings-field"><legend>Wall finish</legend><div className="material-options">{WALLS.map(item=><button className={`material-option ${design.wall===item.id?'material-selected':''}`} type="button" aria-pressed={design.wall===item.id} key={item.id} onClick={()=>patch('wall',item.id)}><span className="material-swatch" style={{background:item.color}}/>{item.label}</button>)}</div></fieldset>
        <fieldset disabled={disabled} className="settings-field"><legend>Floor finish</legend><div className="material-options floor-options">{FLOORS.map(item=><button className={`material-option ${design.floor===item.id?'material-selected':''}`} type="button" aria-pressed={design.floor===item.id} key={item.id} onClick={()=>patch('floor',item.id)}><span className={`material-swatch floor-swatch floor-${item.id}`} style={{backgroundColor:item.color}}/>{item.label}</button>)}</div></fieldset>
      </div>
      <fieldset disabled={disabled} className="settings-field"><legend>Time of day</legend><div className="settings-segments light-segments">{LIGHTS.map(item=><button type="button" key={item.id} className={design.light===item.id?'setting-active':''} aria-pressed={design.light===item.id} onClick={()=>patch('light',item.id)}><span aria-hidden="true" className="light-symbol">{item.symbol}</span>{item.label}</button>)}</div></fieldset>
      <div className="settings-columns"><fieldset disabled={disabled} className="settings-field"><legend>Window view</legend><select aria-label="Window view" value={design.view} onChange={event=>patch('view',event.target.value as Design['view'])}>{VIEWS.map(item=><option key={item.id} value={item.id}>{item.label}</option>)}</select></fieldset><div className="lamp-setting"><div><strong>Task lighting</strong><small>Selected desk & floor lamps</small></div><button type="button" role="switch" aria-checked={design.lamps} disabled={disabled} aria-label="Switch selected lamps on or off" className={`studio-switch ${design.lamps?'switch-on':''}`} onClick={()=>patch('lamps',!design.lamps)}><span/></button></div></div>
      <fieldset disabled={disabled} className="settings-field quality-field"><legend>Graphics quality</legend><div className="settings-segments">{QUALITIES.map(item=><button type="button" key={item.id} aria-pressed={design.quality===item.id} className={design.quality===item.id?'setting-active':''} onClick={()=>patch('quality',item.id)}>{item.label}</button>)}</div><p>{design.quality==='performance'?'Lower render resolution and smaller shadows for mobile or older devices.':design.quality==='ultra'?'Sharper detail and higher-resolution shadows. Best on a dedicated GPU.':'A balance of visual detail and performance.'}</p></fieldset>
    </div>}
  </section>;
}
