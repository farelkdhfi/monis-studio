'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { setupSignature } from '../lib/setup';
import { RoomScene } from '../scene/room-scene';
import { getSceneKeys, SCALE } from '../scene/design-layout';
import type { RoomDesignController } from '../hooks/use-room-design';
import type { AccessoryId, CameraMode, Setup, ViewRequest, WalkAction, Zone } from '../types';
import { ZONES } from '../catalog';
import { RoomPlan } from './room-plan';
import { RoomSettings } from './room-settings';
import { DesignControls } from './design-controls';
import { Icon } from './icon';

const delay=(ms:number)=>new Promise<void>(resolve=>window.setTimeout(resolve,ms));
const CONTROLS:{action:WalkAction;label:string;symbol:string}[]=[{action:'turn-left',label:'Look left',symbol:'↶'},{action:'forward',label:'Move forward',symbol:'↑'},{action:'turn-right',label:'Look right',symbol:'↷'},{action:'left',label:'Step left',symbol:'←'},{action:'back',label:'Move back',symbol:'↓'},{action:'right',label:'Step right',symbol:'→'}];
type Props={setup:Setup;room:RoomDesignController;view:ViewRequest;onView:(zone:Zone)=>void;expanded:boolean;onExpand:()=>void;onAdjust:(id:AccessoryId,delta:number)=>void};
export function RoomViewport({setup,room,view,onView,expanded,onExpand,onAdjust}:Props){
  const host=useRef<HTMLDivElement>(null);
  const [engine,setEngine]=useState<RoomScene|null>(null),[attempt,setAttempt]=useState(0),[error,setError]=useState<string|null>(null),[rendered,setRendered]=useState<string|null>(null),[mode,setMode]=useState<CameraMode>('orbit'),[selected,setSelected]=useState<string|null>(null),[message,setMessage]=useState('');
  const {design,update}=room,signature=setupSignature(setup),loading=!error&&rendered!==signature;
  const keys=useMemo(()=>getSceneKeys(setup),[setup]);
  const dimensions=`${Math.round(7.8*6.8*SCALE[design.size]**2)} m²`;
  useEffect(()=>{
    if(!host.current)return;
    let scene:RoomScene|undefined;setRendered(null);setError(null);setMode('orbit');setSelected(null);setMessage('');
    try{scene=new RoomScene(host.current,{initialDesign:design,onContextLost:()=>setError('The 3D preview lost its graphics context.'),onDesignChange:update,onSelection:setSelected,onMessage:setMessage});setEngine(scene);}
    catch{setEngine(null);setError('Interactive 3D is unavailable on this device.');}
    return()=>{scene?.dispose();};
    // The scene is recreated only for an explicit retry; settings are applied below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[attempt]);
  useEffect(()=>{engine?.setDesign(design);},[engine,design]);
  useEffect(()=>{if(!engine)return;engine.focus(view.zone,rendered!==null,view.product);setMode(previous=>previous==='design'?'design':'orbit');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[engine,view]);
  useEffect(()=>{
    if(!engine)return;let active=true;setError(null);
    const start=performance.now();void engine.prepare(setup).then(async prepared=>{
      const remaining=260-(performance.now()-start);if(remaining>0)await delay(remaining);if(!active)return;engine.commit(prepared);if(active)setRendered(signature);
    }).catch(()=>{if(active)setError('We couldn’t load the 3D room. Your selections are safe.');});
    return()=>{active=false;};
    // Duration is excluded from the visual signature.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[engine,signature]);
  const disabled=!!error||!engine||loading;
  const switchMode=(next:CameraMode)=>{if(disabled||!engine)return;setMessage('');setMode(engine.setMode(next));};
  return <div className="room-viewport">
    <div className="view-toolbar v4-toolbar"><div className="view-mode" role="group" aria-label="Workspace interaction mode"><button type="button" className={mode==='design'?'mode-active':''} aria-pressed={mode==='design'} disabled={disabled} onClick={()=>switchMode('design')}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 10h16M10 4v16"/></svg> Design</button><button type="button" className={mode==='orbit'?'mode-active':''} aria-pressed={mode==='orbit'} disabled={disabled} onClick={()=>switchMode('orbit')}><Icon name="orbit" width="16" height="16"/> Orbit</button><button type="button" className={mode==='walk'?'mode-active':''} aria-pressed={mode==='walk'} disabled={disabled} onClick={()=>switchMode('walk')}><Icon name="walk" width="16" height="16"/> Explore</button></div><span className="room-dimensions" title={`${(7.8*SCALE[design.size]).toFixed(1)} × ${(6.8*SCALE[design.size]).toFixed(1)} meters`}>{dimensions}</span><button className="scene-expand view-expand" type="button" title={expanded?'Exit expanded view':'Expand preview'} aria-label={expanded?'Exit expanded view':'Expand preview'} onClick={onExpand}><Icon name={expanded?'close':'expand'} width="18" height="18"/></button></div>
    <div className="scene-frame interactive-scene" aria-busy={loading}>
      <div ref={host} className="room-render-host" inert={!!error||loading} aria-hidden={!!error||loading}/>
      {!error&&<><div className="scene-top-overlay"><span className="scene-pill"><span className="live-dot"/> {mode==='walk'?'Inside the studio':mode==='design'?'Design mode':'Interactive 3D'}</span><span className="scene-quality">{design.quality==='ultra'?'Ultra':design.quality==='balanced'?'Balanced':'Performance'}</span></div><div className="scene-bottom-overlay"><span className="room-hint">{mode==='walk'?'Drag to look · scroll to walk':mode==='design'?'Tap a piece · drag to arrange':'Drag to rotate · scroll to zoom'}</span><div className="zoom-controls"><button type="button" aria-label={mode==='walk'?'Step back':'Zoom out'} disabled={disabled} onClick={()=>engine?.zoom(-1)}><Icon name="minus"/></button><button type="button" aria-label={mode==='walk'?'Step forward':'Zoom in'} disabled={disabled} onClick={()=>engine?.zoom(1)}><Icon name="plus"/></button></div></div></>}
      {loading&&<div className="scene-loading" role="status" aria-label="Preparing your workspace"><div className="room-spinner"/><strong>Preparing your space</strong><span>Good things take a moment.</span></div>}
      {error&&<div className="scene-fallback"><div className="fallback-banner" role="status"><span>{error}</span><button type="button" onClick={()=>setAttempt(n=>n+1)}>Retry 3D</button></div><RoomPlan setup={setup}/></div>}
    </div>
    <aside className="viewport-controls" aria-label="Room controls">
    {expanded&&<div className="expanded-controls-title"><span className="small-label">STUDIO CONTROLS</span><h3>Make it yours.</h3><p>Arrange your furniture and adjust the atmosphere.</p></div>}
    {mode==='walk'&&!error?<div className="walk-panel"><div><strong>Look around</strong><p>Drag the scene to turn. Use the controls, scroll, or W A S D and arrow keys to move.</p></div><div className="walk-controls" role="group" aria-label="Walk around the room">{CONTROLS.map(item=><button key={item.action} type="button" aria-label={item.label} title={item.label} disabled={disabled} onClick={()=>engine?.walk(item.action)}>{item.symbol}</button>)}</div></div>:<div className="zone-picker" role="group" aria-label="Room viewpoints">{ZONES.map(zone=><button key={zone.id} type="button" disabled={disabled} aria-pressed={view.zone===zone.id} className={view.zone===zone.id?'zone-active':''} onClick={()=>onView(zone.id)}>{zone.label}</button>)}</div>}
    {mode==='design'&&!error&&<DesignControls setup={setup} design={design} keys={keys} selected={selected} disabled={disabled} message={message} canUndo={room.canUndo} canRedo={room.canRedo} onSelect={key=>engine?.select(key)} onNudge={(x,z)=>engine?.nudge(x,z)} onRotate={a=>engine?.rotateSelected(a)} onReset={()=>engine?.resetSelected()} onTopView={()=>engine?.topView()} onSnap={()=>update({...design,snap:!design.snap})} onUndo={room.undo} onRedo={room.redo} onAdjust={onAdjust}/>}
    {mode!=='design'&&message&&<p className="design-warning" role="status">{message}</p>}
    <RoomSettings design={design} keys={keys} onChange={update} disabled={disabled}/>
    </aside>
  </div>;
}
