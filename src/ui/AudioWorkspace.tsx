import { openReelAudio } from "../engine/webAudioMixer";
import React, { useState } from 'react';
import { type Track, type AudioBus } from '../core/types';
import { hasBusRoutingLoop } from '../core/timelineOps';

const EQ_BANDS = ['60Hz', '180Hz', '500Hz', '1.5k', '4k', '12k'];

export const AudioWorkspace: React.FC<{
  tracks: Track[];
  buses: AudioBus[];
  lufs: number;
  onToggleTrackFlag: (trackId: string, flag: 'muted' | 'solo' | 'armed') => void;
}> = ({ tracks, buses, lufs, onToggleTrackFlag }) => {
  const [eqGains, setEqGains] = useState<number[]>([0, 0, 0, 0, 0, 0]);
  const [faders, setFaders] = useState<Record<string, number>>({});
  const [pans, setPans] = useState<Record<string, number>>({});

  const audioTracks = tracks.filter((t) => t.type === 'audio');
  const loopDetected = hasBusRoutingLoop(buses);

  return (
    <div className="grid grid-cols-12 gap-2.5 h-full text-xs">
      <div className="col-span-6 flex gap-2 overflow-x-auto">
        {audioTracks.map((tr) => {
          const db = faders[tr.id] ?? 0;
          const pan = pans[tr.id] ?? 0;
          return (
            <div key={tr.id} className="w-36 shrink-0 bg-[#191c23] border border-[#272b36] rounded p-2 flex flex-col justify-between">
              <div className="flex items-center justify-between font-semibold text-stone-200">
                <span>{tr.name}</span>
                <div className="flex gap-1 text-[10px]">
                  <button onClick={() => onToggleTrackFlag(tr.id, 'muted')} className={tr.muted ? 'px-1.5 rounded bg-rose-800 text-white' : 'px-1.5 rounded bg-[#101216] text-stone-400'}>M</button>
                  <button onClick={() => onToggleTrackFlag(tr.id, 'solo')} className={tr.solo ? 'px-1.5 rounded bg-amber-700 text-white' : 'px-1.5 rounded bg-[#101216] text-stone-400'}>S</button>
                  <button onClick={() => onToggleTrackFlag(tr.id, 'armed')} className={tr.armed ? 'px-1.5 rounded bg-emerald-800 text-white' : 'px-1.5 rounded bg-[#101216] text-stone-400'}>R</button>
                </div>
              </div>

              <label className="text-[10px] text-stone-400 flex flex-col gap-0.5">
                <div className="flex justify-between"><span>Pan</span><span className="font-mono">{pan === 0 ? 'C' : pan < 0 ? 'L' + Math.abs(pan) : 'R' + pan}</span></div>
                <input type="range" min="-100" max="100" value={pan} onChange={(e) => { const val = +e.target.value; openReelAudio.setPan(val / 100); setPans({ ...pans, [tr.id]: val }); }} className="accent-stone-400" />
              </label>

              <label className="text-[10px] text-stone-400 flex flex-col gap-0.5">
                <div className="flex justify-between"><span>Fader</span><span className="font-mono">{db.toFixed(1)} dB</span></div>
                <input type="range" min="-36" max="12" step="0.5" value={db} onChange={(e) => { const val = +e.target.value; openReelAudio.setMasterGainDb(val); setFaders({ ...faders, [tr.id]: val }); }} className="accent-slate-400" />
              </label>
            </div>
          );
        })}
      </div>

      <div className="col-span-4 bg-[#191c23] border border-[#272b36] rounded p-2.5 flex flex-col justify-between">
        <div className="font-semibold text-stone-300">6-Band Parametric EQ</div>
        <div className="grid grid-cols-6 gap-1.5 items-end flex-1 py-1">
          {EQ_BANDS.map((band, idx) => (
            <div key={band} className="flex flex-col items-center gap-1">
              <span className="text-[9px] font-mono text-stone-400">{eqGains[idx] > 0 ? '+' + eqGains[idx] : eqGains[idx]}</span>
              <input
                type="range"
                min="-12"
                max="12"
                step="1"
                value={eqGains[idx]}
                onChange={(e) => { const val = +e.target.value; openReelAudio.setEQBand(idx, val); setEqGains(eqGains.map((v, i) => (i === idx ? val : v))); }}
                className="w-12 accent-stone-300"
              />
              <span className="text-[9px] text-stone-400">{band}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="col-span-2 bg-[#191c23] border border-[#272b36] rounded p-2.5 flex flex-col justify-between">
        <div>
          <div className="font-semibold text-stone-300">Master Bus</div>
          <div className="mt-1 font-mono text-emerald-400 text-[11px]">{lufs.toFixed(1)} LUFS</div>
          <div className="text-[10px] text-stone-500">ITU-R BS.1770</div>
          {loopDetected && <div className="text-[10px] text-rose-400 mt-1">Routing loop blocked</div>}
        </div>
        <button disabled className="w-full py-1 rounded bg-[#101216] text-stone-500 text-[10px] border border-[#252832] cursor-not-allowed">
          VST3/AU (Not built yet)
        </button>
      </div>
    </div>
  );
};
