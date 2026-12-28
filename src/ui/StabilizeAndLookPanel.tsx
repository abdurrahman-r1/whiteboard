import React, { useState } from 'react';
import { computeStabilizedTransform, applyRadialLensCorrection } from '../engine/stabilizeAndRepair';

export const StabilizeAndLookPanel: React.FC = () => {
  const [smoothing, setSmoothing] = useState(0.75);
  const [cropRatio, setCropRatio] = useState(0.92);
  const [cameraLock, setCameraLock] = useState(false);
  const [lensK1, setLensK1] = useState(0);
  const [grain, setGrain] = useState(0.15);
  const [vignette, setVignette] = useState(0.2);

  const stab = computeStabilizedTransform(6, -4, { smoothing, cropRatio, cameraLock });
  const lens = applyRadialLensCorrection(0.5, 0.5, lensK1);

  return (
    <div className="bg-[#111318] border border-[#22252e] rounded p-2 space-y-1.5 text-[10px] mt-1.5">
      <div className="font-semibold text-zinc-300 flex justify-between">
        <span>Stabilisation, Lens &amp; Film Look</span>
        <span className="font-mono tabular-nums text-zinc-500">{stab.scale}x</span>
      </div>
      <label className="flex justify-between items-center text-zinc-400">
        <span>Smooth ({smoothing.toFixed(2)})</span>
        <input type="range" min="0" max="1" step="0.05" value={smoothing} onChange={(e) => setSmoothing(+e.target.value)} className="w-20 accent-stone-400" />
      </label>
      <label className="flex justify-between items-center text-zinc-400">
        <span>Crop ({cropRatio.toFixed(2)})</span>
        <input type="range" min="0.75" max="1" step="0.01" value={cropRatio} onChange={(e) => setCropRatio(+e.target.value)} className="w-20 accent-stone-400" />
      </label>
      <label className="flex justify-between items-center text-zinc-400">
        <span>Lens K1 ({lens.u})</span>
        <input type="range" min="-0.4" max="0.4" step="0.02" value={lensK1} onChange={(e) => setLensK1(+e.target.value)} className="w-20 accent-stone-400" />
      </label>
      <div className="flex items-center justify-between pt-1 border-t border-[#232732] text-zinc-400">
        <label className="flex items-center gap-1"><input type="checkbox" checked={cameraLock} onChange={(e) => setCameraLock(e.target.checked)} /> Lock</label>
        <span>Grain {Math.round(grain * 100)}%</span>
        <input type="range" min="0" max="1" step="0.05" value={grain} onChange={(e) => setGrain(+e.target.value)} className="w-14 accent-stone-400" />
      </div>
      <label className="flex justify-between items-center text-zinc-400">
        <span>Vignette ({Math.round(vignette * 100)}%)</span>
        <input type="range" min="0" max="0.8" step="0.05" value={vignette} onChange={(e) => setVignette(+e.target.value)} className="w-20 accent-stone-400" />
      </label>
    </div>
  );
};
