import { PRESETS } from '../catalog';
import { setupSignature } from '../lib/setup';
import type { Setup } from '../types';
import { Icon } from './icon';

export function PresetPicker({ setup, onApply }: { setup: Setup; onApply: (setup: Setup) => void }) {
  return <section className="preset-section" aria-label="Quick-start setups">
    <div className="section-heading"><div><h2>Find your starting point.</h2><p>Curated setups you can make your own.</p></div><span className="small-label">QUICK START</span></div>
    <div className="preset-grid">
      {PRESETS.map(preset => {
        const selected = setupSignature(preset.setup) === setupSignature(setup);
        return <button type="button" key={preset.id} className={`preset-card ${selected ? 'preset-selected' : ''}`} aria-pressed={selected} onClick={() => onApply(preset.setup)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={preset.image} alt="" width={1280} height={820} loading="lazy"/>
          <div className="preset-copy"><strong>{preset.name}</strong><span>{preset.subtitle}</span></div>
          <span className="preset-indicator"><Icon name={selected ? 'check' : 'plus'} width="15" height="15"/></span>
        </button>;
      })}
    </div>
  </section>;
}
