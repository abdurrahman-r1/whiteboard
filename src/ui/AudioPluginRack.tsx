import React, { useState } from 'react';
import { Sliders } from 'lucide-react';

export interface DSPInsertSlot {
  id: string;
  name: string;
  enabled: boolean;
  paramLabel: string;
  value: number;
  min: number;
  max: number;
}

export const AudioPluginRack: React.FC = () => {
  const [slots, setSlots] = useState<DSPInsertSlot[]>([
    { id: 'comp', name: 'Studio Compressor', enabled: true, paramLabel: 'Thresh (dB)', value: -18, min: -48, max: 0 },
    { id: 'lim', name: 'Brickwall Limiter', enabled: true, paramLabel: 'Ceiling (dB)', value: -1, min: -12, max: 0 },
    { id: 'rev', name: 'Room Reverb', enabled: false, paramLabel: 'Wet (%)', value: 18, min: 0, max: 100 },
    { id: 'deess', name: 'Vocal De-Esser', enabled: false, paramLabel: 'Cut (dB)', value: -6, min: -18, max: 0 },
  ]);

  return (
    <div className="space-y-1 text-[10px]">
      <div className="font-semibold text-zinc-300 flex items-center gap-1">
        <Sliders className="w-3 h-3" /> WebAudio DSP Insert Rack
      </div>
      {slots.map((s) => (
        <div key={s.id} className="bg-[#0a0b0e] border border-[#22252e] rounded px-1.5 py-1 flex items-center justify-between gap-1">
          <button
            onClick={() => setSlots(slots.map((x) => (x.id === s.id ? { ...x, enabled: !x.enabled } : x)))}
            className={s.enabled ? 'px-1.5 py-0.5 rounded bg-emerald-800/80 text-white font-medium' : 'px-1.5 py-0.5 rounded bg-[#1a1d25] text-zinc-500'}
          >
            {s.enabled ? 'ON' : 'OFF'}
          </button>
          <span className="truncate flex-1 text-zinc-300">{s.name}</span>
          <input
            type="number"
            value={s.value}
            min={s.min}
            max={s.max}
            onChange={(e) => setSlots(slots.map((x) => (x.id === s.id ? { ...x, value: +e.target.value } : x)))}
            className="w-11 bg-[#181b22] text-zinc-200 font-mono tabular-nums text-center rounded"
          />
        </div>
      ))}
    </div>
  );
};
