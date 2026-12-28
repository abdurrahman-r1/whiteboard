import React, { useState } from 'react';
import { type ClipGrade } from '../core/types';

export const ColourHDRAndMixer: React.FC<{
  grade: ClipGrade;
  onChange: (patch: Partial<ClipGrade>) => void;
}> = ({ grade, onChange }) => {
  const [hdrBlack, setHdrBlack] = useState(0);
  const [hdrShadow, setHdrShadow] = useState(0);
  const [hdrMid, setHdrMid] = useState(0);
  const [hdrHigh, setHdrHigh] = useState(1);
  const [hdrSpecular, setHdrSpecular] = useState(1);
  const [monochrome, setMonochrome] = useState(false);
  const [compareMode, setCompareMode] = useState<'off' | 'wipe' | 'difference'>('off');

  const toggleMonochrome = (next: boolean) => {
    setMonochrome(next);
    onChange({ saturation: next ? 0 : 1 });
  };

  return (
    <div className="grid grid-cols-12 gap-2.5 h-full text-xs">
      <div className="col-span-7 bg-[#14161c] border border-[#22252e] rounded p-2.5 flex flex-col justify-between">
        <div className="font-semibold text-zinc-300">HDR Luminance Zone Wheels</div>
        <div className="grid grid-cols-5 gap-2 text-center text-[10px]">
          {([
            ['Deep Black', hdrBlack, setHdrBlack, -0.3, 0.3],
            ['Shadow', hdrShadow, setHdrShadow, -0.3, 0.3],
            ['Midtone', hdrMid, setHdrMid, -0.3, 0.3],
            ['Highlight', hdrHigh, setHdrHigh, 0.5, 1.5],
            ['Specular', hdrSpecular, setHdrSpecular, 0.5, 1.8],
          ] as [string, number, (v: number) => void, number, number][]).map(([label, val, setter, min, max]) => (
            <div key={label} className="bg-[#111318] border border-[#22252e] rounded p-2 space-y-1.5">
              <div className="text-zinc-300 font-medium truncate">{label}</div>
              <div className="w-12 h-12 mx-auto rounded-full border-2 border-slate-500/60 bg-[#1a1d25] flex items-center justify-center font-mono tabular-nums text-zinc-200">
                {val.toFixed(2)}
              </div>
              <input
                type="range"
                min={min}
                max={max}
                step="0.02"
                value={val}
                onChange={(e) => {
                  const v = +e.target.value;
                  setter(v);
                  onChange({ lift: { ...grade.lift, m: hdrBlack + hdrShadow }, gain: { ...grade.gain, m: hdrHigh } });
                }}
                className="w-full accent-stone-400"
              />
            </div>
          ))}
        </div>
      </div>

      <div className="col-span-5 bg-[#14161c] border border-[#22252e] rounded p-2.5 flex flex-col justify-between">
        <div className="flex items-center justify-between font-semibold text-zinc-300">
          <span>RGB Mixer & Compare</span>
          <label className="flex items-center gap-1 text-[11px] font-normal text-zinc-400">
            <input type="checkbox" checked={monochrome} onChange={(e) => toggleMonochrome(e.target.checked)} />
            Monochrome
          </label>
        </div>

        <div className="grid grid-cols-3 gap-1.5 text-[10px]">
          <button onClick={() => onChange({ gain: { m: 1, r: grade.gain.b, g: grade.gain.g, b: grade.gain.r } })} className="py-1 rounded bg-[#1c2029] hover:bg-[#2f3442]">Swap R ↔ B</button>
          <button onClick={() => onChange({ gain: { m: 1, r: grade.gain.g, g: grade.gain.r, b: grade.gain.b } })} className="py-1 rounded bg-[#1c2029] hover:bg-[#2f3442]">Swap R ↔ G</button>
          <button onClick={() => onChange({ gain: { m: 1, r: 1, g: 1, b: 1 } })} className="py-1 rounded bg-[#1c2029] hover:bg-[#2f3442]">Reset Mix</button>
        </div>

        <div className="flex items-center justify-between pt-1.5 border-t border-[#22252e] text-[10px]">
          <span className="text-zinc-400">Viewer Compare:</span>
          <div className="flex gap-1">
            {(['off', 'wipe', 'difference'] as const).map((m) => (
              <button key={m} onClick={() => setCompareMode(m)} className={compareMode === m ? 'px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 capitalize text-zinc-100' : 'px-2 py-0.5 rounded bg-[#0a0b0e] text-zinc-400 capitalize'}>
                {m}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
