import { STUDIO_THEMES, type StudioThemeTokens } from './studioThemes';
import { AudioPluginRack } from "./AudioPluginRack";
import { SurroundAndParticlesPanel } from "./SurroundAndParticlesPanel";
import { AudioSampleAndADR } from "./AudioSampleAndADR";
import React, { useState } from 'react';
import { type Track, type AudioBus } from '../core/types';
import { hasBusRoutingLoop } from '../core/timelineOps';
import { openReelAudio } from '../engine/webAudioMixer';
import { normalizeSamplesPeak, encodeFloat32ToWAV } from '../engine/wavBounce';

const EQ_BANDS = ['60Hz', '180Hz', '500Hz', '1.5k', '4k', '12k'];
const FOLEY_PADS = [
  { name: 'Sub Hit', freq: 72 },
  { name: 'Click', freq: 1200 },
  { name: 'Chime', freq: 528 },
  { name: 'Tone 1k', freq: 1000 },
];

export const AudioWorkspace: React.FC<{
  tracks: Track[];
  buses: AudioBus[];
  lufs: number;
  theme?: StudioThemeTokens;
  onToggleTrackFlag: (trackId: string, flag: 'muted' | 'solo' | 'armed') => void;
}> = ({ tracks, buses, lufs, theme = STUDIO_THEMES.resolve, onToggleTrackFlag }) => {
  const [eqGains, setEqGains] = useState<number[]>([0, 0, 0, 0, 0, 0]);
  const [faders, setFaders] = useState<Record<string, number>>({});
  const [pans, setPans] = useState<Record<string, number>>({});

  const audioTracks = tracks.filter((t) => t.type === 'audio');
  const loopDetected = hasBusRoutingLoop(buses);

  const triggerFoley = (freq: number) => {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.25, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.2);
  };

  const bounceNormalizedWav = () => {
    const sr = 48000;
    const raw = new Float32Array(sr * 2);
    for (let i = 0; i < raw.length; i++) {
      raw[i] = Math.sin((2 * Math.PI * 440 * i) / sr) * 0.4;
    }
    const norm = normalizeSamplesPeak(raw, -1.0);
    const wav = encodeFloat32ToWAV(norm, sr);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(wav);
    a.download = 'openreel-master-normalized.wav';
    a.click();
  };

  return (
    <div className="flex flex-col h-full text-xs overflow-y-auto">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5">
      <div className="lg:col-span-5 flex gap-2 overflow-x-auto">
        {audioTracks.map((tr) => {
          const db = faders[tr.id] ?? 0;
          const pan = pans[tr.id] ?? 0;
          return (
            <div key={tr.id} className="w-36 shrink-0 bg-[#14161c] border border-[#22252e] rounded p-2 flex flex-col justify-between">
              <div className="flex items-center justify-between font-semibold text-zinc-200">
                <span>{tr.name}</span>
                <div className="flex gap-1 text-[10px]">
                  <button onClick={() => onToggleTrackFlag(tr.id, 'muted')} className={tr.muted ? 'px-1.5 rounded bg-rose-800 text-white' : 'px-1.5 rounded bg-[#0a0b0e] text-zinc-400'}>M</button>
                  <button onClick={() => onToggleTrackFlag(tr.id, 'solo')} className={tr.solo ? 'px-1.5 rounded bg-amber-700 text-white' : 'px-1.5 rounded bg-[#0a0b0e] text-zinc-400'}>S</button>
                  <button onClick={() => onToggleTrackFlag(tr.id, 'armed')} className={tr.armed ? 'px-1.5 rounded bg-emerald-800 text-white' : 'px-1.5 rounded bg-[#0a0b0e] text-zinc-400'}>R</button>
                </div>
              </div>

              <label className="text-[10px] text-zinc-400 flex flex-col gap-0.5">
                <div className="flex justify-between"><span>Pan</span><span className="font-mono tabular-nums">{pan === 0 ? 'C' : pan < 0 ? 'L' + Math.abs(pan) : 'R' + pan}</span></div>
                <input type="range" min="-100" max="100" value={pan} onChange={(e) => { const val = +e.target.value; openReelAudio.setPan(val / 100); setPans({ ...pans, [tr.id]: val }); }} className="accent-stone-400" />
              </label>

              <label className="text-[10px] text-zinc-400 flex flex-col gap-0.5">
                <div className="flex justify-between"><span>Fader</span><span className="font-mono tabular-nums">{db.toFixed(1)} dB</span></div>
                <input type="range" min="-36" max="12" step="0.5" value={db} onChange={(e) => { const val = +e.target.value; openReelAudio.setMasterGainDb(val); setFaders({ ...faders, [tr.id]: val }); }} className="accent-slate-400" />
              </label>
            </div>
          );
        })}
      </div>

      <div className={`lg:col-span-4 ${theme.subPanel} p-2 flex flex-col justify-between`}>
        <div className="font-semibold text-zinc-300">6-Band Parametric EQ & Foley Pads</div>
        <div className="grid grid-cols-6 gap-1 items-end py-1">
          {EQ_BANDS.map((band, idx) => (
            <div key={band} className="flex flex-col items-center gap-0.5">
              <span className="text-[9px] font-mono tabular-nums text-zinc-400">{eqGains[idx]}</span>
              <input type="range" min="-12" max="12" step="1" value={eqGains[idx]} onChange={(e) => { const val = +e.target.value; openReelAudio.setEQBand(idx, val); setEqGains(eqGains.map((v, i) => (i === idx ? val : v))); }} className="w-10 accent-stone-300" />
              <span className="text-[9px] text-zinc-400">{band}</span>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-4 gap-1 pt-1 border-t border-[#22252e]">
          {FOLEY_PADS.map((p) => (
            <button key={p.name} onClick={() => triggerFoley(p.freq)} className="py-1 rounded bg-[#1c2029] hover:bg-[#2f3442] text-[10px] font-mono tabular-nums">
              {p.name}
            </button>
          ))}
        </div>
      </div>

      <div className={`lg:col-span-3 ${theme.subPanel} p-2 flex flex-col justify-between`}>
        <div>
          <div className="font-semibold text-zinc-300">Master Bus & Loudness</div>
          <div className="mt-1 font-mono tabular-nums text-emerald-400 text-[11px]">{lufs.toFixed(1)} LUFS (BS.1770)</div>
          {loopDetected && <div className="text-[10px] text-rose-400">Routing loop blocked</div>}
        </div>
        <div className="space-y-1">
          <button onClick={bounceNormalizedWav} className="w-full py-1 rounded bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-[10px] font-medium">
            Bounce Normalized .WAV (-1 dBFS)
          </button>
          <AudioPluginRack />
        </div>
      </div>
      </div>
      <AudioSampleAndADR />
      <SurroundAndParticlesPanel />
    </div>
  );
};
