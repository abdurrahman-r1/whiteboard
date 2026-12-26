import { ColourHDRAndMixer } from "./ColourHDRAndMixer";
import { ColourAdvancedTools } from "./ColourAdvancedTools";
import React, { useRef, useState } from 'react';
import { RotateCcw, Eye, EyeOff } from 'lucide-react';
import { type ClipGrade, type RGBChannels } from '../core/types';
import { DEFAULT_GRADE } from '../core/projectStore';

const RadialWheel: React.FC<{
  title: string;
  value: RGBChannels;
  neutral: number;
  scale?: number;
  onChange: (next: RGBChannels) => void;
  onReset: () => void;
}> = ({ title, value, neutral, scale = 0.35, onChange, onReset }) => {
  const ref = useRef<HTMLDivElement | null>(null);

  const onPointerDown = (e: React.PointerEvent) => {
    const el = ref.current;
    if (!el) return;
    el.setPointerCapture(e.pointerId);
    const update = (ev: PointerEvent | React.PointerEvent) => {
      const r = el.getBoundingClientRect();
      const nx = Math.max(-1, Math.min(1, ((ev.clientX - r.left) / r.width) * 2 - 1));
      const ny = Math.max(-1, Math.min(1, ((ev.clientY - r.top) / r.height) * 2 - 1));
      onChange({
        ...value,
        r: +(neutral + (nx * 0.85 - ny * 0.3) * scale).toFixed(2),
        g: +(neutral + (-nx * 0.4 - ny * 0.75) * scale).toFixed(2),
        b: +(neutral + (-nx * 0.45 + ny * 0.85) * scale).toFixed(2),
      });
    };
    update(e);
    const onMove = (ev: PointerEvent) => update(ev);
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const px = Math.max(-36, Math.min(36, ((value.r - neutral) - (value.b - neutral) * 0.5) * 90));
  const py = Math.max(-36, Math.min(36, ((value.b - neutral) - (value.g - neutral)) * 90));

  return (
    <div className="bg-[#191c23] border border-[#272b36] rounded p-2 flex flex-col items-center">
      <div className="w-full flex justify-between items-center text-[11px] font-medium text-stone-300 mb-1.5">
        <span>{title}</span>
        <button onClick={onReset} className="text-stone-500 hover:text-stone-200" title="Reset"><RotateCcw className="w-3 h-3" /></button>
      </div>
      <div
        ref={ref}
        onPointerDown={onPointerDown}
        className="w-24 h-24 rounded-full p-1 cursor-crosshair flex items-center justify-center"
        style={{ background: 'conic-gradient(#ef4444, #eab308, #22c55e, #06b6d4, #3b82f6, #a855f7, #ef4444)' }}
      >
        <div className="w-full h-full rounded-full bg-[#13151b] relative flex items-center justify-center">
          <div style={{ transform: 'translate(' + px + 'px,' + py + 'px)' }} className="w-3 h-3 rounded-full border-2 border-white bg-stone-900 pointer-events-none" />
        </div>
      </div>
      <div className="grid grid-cols-4 gap-1 w-full mt-2">
        {(['m', 'r', 'g', 'b'] as const).map((ch) => (
          <input
            key={ch}
            type="number"
            step="0.02"
            value={value[ch]}
            onChange={(e) => onChange({ ...value, [ch]: parseFloat(e.target.value) || 0 })}
            className="w-full bg-[#101216] border border-[#262a34] rounded text-[10px] font-mono text-center py-0.5"
          />
        ))}
      </div>
    </div>
  );
};

export const ColourWorkspace: React.FC<{
  grade: ClipGrade;
  scopes: { paradeR: number[]; paradeG: number[]; paradeB: number[]; lumaHist: number[] };
  onChange: (patch: Partial<ClipGrade>) => void;
}> = ({ grade, scopes, onChange }) => {
  const [scopeType, setScopeType] = useState<'parade' | 'histogram'>('parade');
  const [hdrMode, setHdrMode] = useState(false);
  const maxScope = Math.max(1, ...scopes.lumaHist, ...scopes.paradeR, ...scopes.paradeG, ...scopes.paradeB);

  return (
    <div className="grid grid-cols-12 gap-2.5 h-full">
      <div className="col-span-6 flex flex-col gap-1.5">
        <div className="flex gap-1 text-[10px]">
          <button onClick={() => setHdrMode(false)} className={!hdrMode ? "px-2 py-0.5 rounded bg-slate-700 text-stone-100" : "px-2 py-0.5 rounded bg-[#191c23] text-stone-400"}>Primary Wheels</button>
          <button onClick={() => setHdrMode(true)} className={hdrMode ? "px-2 py-0.5 rounded bg-slate-700 text-stone-100" : "px-2 py-0.5 rounded bg-[#191c23] text-stone-400"}>HDR Zones &amp; RGB Mixer</button>
        </div>
        {hdrMode ? <ColourHDRAndMixer grade={grade} onChange={onChange} /> : <div className="grid grid-cols-4 gap-2 flex-1">
        <RadialWheel title="Lift" value={grade.lift} neutral={0} onChange={(lift) => onChange({ lift })} onReset={() => onChange({ lift: DEFAULT_GRADE.lift })} />
        <RadialWheel title="Gamma" value={grade.gamma} neutral={1} onChange={(gamma) => onChange({ gamma })} onReset={() => onChange({ gamma: DEFAULT_GRADE.gamma })} />
        <RadialWheel title="Gain" value={grade.gain} neutral={1} onChange={(gain) => onChange({ gain })} onReset={() => onChange({ gain: DEFAULT_GRADE.gain })} />
        <RadialWheel title="Offset" value={grade.offset} neutral={0} onChange={(offset) => onChange({ offset })} onReset={() => onChange({ offset: DEFAULT_GRADE.offset })} />
      </div>}
      </div>

      <div className="col-span-2 bg-[#191c23] border border-[#272b36] rounded p-2 space-y-1 text-[11px]">
        <div className="flex justify-between items-center font-semibold text-stone-300 pb-1 border-b border-[#252934]">
          <span>Tone</span>
          <div className="flex gap-1">
            <button onClick={() => onChange({ bypass: !grade.bypass })} title="Bypass Grade" className="p-0.5 rounded bg-[#101216]">
              {grade.bypass ? <EyeOff className="w-3 h-3 text-amber-400" /> : <Eye className="w-3 h-3" />}
            </button>
            <button onClick={() => onChange(DEFAULT_GRADE)} title="Reset All" className="p-0.5 rounded bg-[#101216]"><RotateCcw className="w-3 h-3" /></button>
          </div>
        </div>
        {([
          ['Contrast', 'contrast', 0.05],
          ['Pivot', 'pivot', 0.01],
          ['Saturation', 'saturation', 0.05],
          ['Temp', 'temperature', 1],
          ['Tint', 'tint', 1],
          ['Boost', 'colorBoost', 0.05],
        ] as const).map(([label, key, step]) => (
          <label key={key} className="flex justify-between items-center text-stone-400">
            <span>{label}</span>
            <input type="number" step={step} value={grade[key]} onChange={(e) => onChange({ [key]: parseFloat(e.target.value) || 0 })} className="w-14 bg-[#101216] text-stone-200 font-mono text-center rounded" />
          </label>
        ))}
      </div>

      <div className="col-span-2 bg-[#191c23] border border-[#272b36] rounded p-2 flex flex-col">
        <div className="flex justify-between items-center text-[11px] font-semibold text-stone-300 mb-1">
          <span>Scopes</span>
          <div className="flex gap-1">
            <button onClick={() => setScopeType('parade')} className={scopeType === 'parade' ? 'px-1.5 py-0.5 rounded bg-slate-700 text-[10px]' : 'px-1.5 py-0.5 rounded bg-[#101216] text-[10px]'}>Parade</button>
            <button onClick={() => setScopeType('histogram')} className={scopeType === 'histogram' ? 'px-1.5 py-0.5 rounded bg-slate-700 text-[10px]' : 'px-1.5 py-0.5 rounded bg-[#101216] text-[10px]'}>Luma</button>
          </div>
        </div>
        <svg viewBox="0 0 192 80" className="w-full flex-1 bg-[#0e1014] rounded border border-[#232732]">
          {scopeType === 'parade' ? (
            <>
              {scopes.paradeR.map((v, i) => <rect key={'r' + i} x={i} y={80 - (v / maxScope) * 76} width="1" height={(v / maxScope) * 76} fill="#f43f5e" opacity="0.8" />)}
              {scopes.paradeG.map((v, i) => <rect key={'g' + i} x={64 + i} y={80 - (v / maxScope) * 76} width="1" height={(v / maxScope) * 76} fill="#10b981" opacity="0.8" />)}
              {scopes.paradeB.map((v, i) => <rect key={'b' + i} x={128 + i} y={80 - (v / maxScope) * 76} width="1" height={(v / maxScope) * 76} fill="#38bdf8" opacity="0.8" />)}
            </>
          ) : (
            scopes.lumaHist.map((v, i) => <rect key={i} x={i * 3} y={80 - (v / maxScope) * 76} width="2.5" height={(v / maxScope) * 76} fill="#d6d3d1" opacity="0.75" />)
          )}
        </svg>
      </div>
      <div className="col-span-2">
        <ColourAdvancedTools grade={grade} onChange={onChange} />
      </div>
    </div>
  );
};