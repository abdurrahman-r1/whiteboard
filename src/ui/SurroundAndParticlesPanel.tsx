import React, { useState } from 'react';
import { computeSurroundGains, stepParticleSystem, type Particle } from '../engine/spatialAndParticles';

export const SurroundAndParticlesPanel: React.FC = () => {
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(-0.5);
  const [particles, setParticles] = useState<Particle[]>(() =>
    Array.from({ length: 18 }, (_, i) => ({ x: 80, y: 30, vx: Math.cos(i) * 2, vy: Math.sin(i) * 2, life: 1 }))
  );

  const gains = computeSurroundGains(panX, panY);

  const pulseParticles = () => {
    const seeded = Array.from({ length: 24 }, (_, i) => ({
      x: 80,
      y: 28,
      vx: Math.cos((i / 24) * Math.PI * 2) * 3,
      vy: Math.sin((i / 24) * Math.PI * 2) * 2 - 1,
      life: 1,
    }));
    setParticles(stepParticleSystem(seeded, 0.2, 0.2));
  };

  return (
    <div className="grid grid-cols-12 gap-2.5 pt-2 mt-2 border-t border-[#22252e] text-[11px]">
      <div className="col-span-6 bg-[#13151b] border border-[#22252e] rounded p-2 flex items-center justify-between gap-2">
        <div
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            setPanX(+(((e.clientX - r.left) / r.width) * 2 - 1).toFixed(2));
            setPanY(+(((e.clientY - r.top) / r.height) * 2 - 1).toFixed(2));
          }}
          className="w-16 h-16 rounded bg-[#0b0d11] border border-[#2c303c] relative cursor-crosshair shrink-0"
        >
          <div
            style={{ left: ((panX + 1) * 50) + '%', top: ((panY + 1) * 50) + '%' }}
            className="w-2.5 h-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-slate-300 absolute"
          />
        </div>
        <div className="flex-1 font-mono tabular-nums text-[10px] text-zinc-400 space-y-0.5">
          <div className="text-zinc-200 font-sans font-medium">5.1 Surround Panner</div>
          <div>L:{gains.L} R:{gains.R} C:{gains.C}</div>
          <div>Ls:{gains.Ls} Rs:{gains.Rs}</div>
        </div>
      </div>

      <div className="col-span-6 bg-[#13151b] border border-[#22252e] rounded p-2 flex items-center justify-between gap-2">
        <svg viewBox="0 0 160 56" className="w-40 h-14 bg-[#0b0d11] rounded border border-[#22252e]">
          {particles.map((p, i) => (
            <circle key={i} cx={p.x} cy={p.y} r="2" fill="#94a3b8" opacity={p.life} />
          ))}
        </svg>
        <div className="flex flex-col gap-1">
          <span className="text-[10px] text-zinc-400">3D Particle Emitter</span>
          <button onClick={pulseParticles} className="px-2 py-1 rounded bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-[10px]">
            Burst ({particles.length})
          </button>
        </div>
      </div>
    </div>
  );
};
