import React, { useState } from 'react';
import { Pipette, SplitSquareHorizontal, RotateCcw } from 'lucide-react';
import { INITIAL_RESOLVE_GRADE, type ResolveGradeState } from '../utils/resolveColorMath';
import { ResolveColorWheel, ResolveColorBars } from './ResolveWheelsAndBars';
import { ResolveCurvesPanel, ResolveQualifierPanel } from './ResolveCurvesAndQualifier';

export const ResolveColorPage: React.FC<{
  grade: ResolveGradeState;
  histogram: number[];
  onChange: (next: ResolveGradeState) => void;
  onPickWhiteBalance?: () => void;
}> = ({ grade, histogram, onChange, onPickWhiteBalance }) => {
  const [subTab, setSubTab] = useState<'wheels' | 'bars' | 'log' | 'curves'>('wheels');

  const numBox = (label: string, key: keyof ResolveGradeState, step: string) => (
    <label className="flex items-center gap-1.5 text-[11px] text-stone-400">
      <span>{label}</span>
      <input
        type="number"
        step={step}
        value={grade[key] as number}
        onChange={(e) => onChange({ ...grade, [key]: parseFloat(e.target.value) || 0 })}
        className="w-14 bg-[#121317] border border-[#2b2f3a] rounded px-1 py-0.5 text-center font-mono text-stone-200 focus:outline-none"
      />
    </label>
  );

  return (
    <div className="bg-[#16181c] border-t border-[#262932] p-2.5 text-xs text-stone-200 select-none">
      {/* Top DaVinci Bar: Auto Color, Eyedropper, Temp, Tint, Contrast, Pivot, Mid/Detail + Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 mb-2 border-b border-[#252831]">
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => onChange({ ...grade, contrast: 1.08, pivot: 0.435, saturation: 56, colorBoost: 8 })}
            title="Auto Balance Color (A)"
            className="w-6 h-6 rounded-full border border-stone-500 text-[11px] font-bold flex items-center justify-center hover:bg-stone-700"
          >
            A
          </button>
          <button
            onClick={onPickWhiteBalance}
            title="White Balance Eyedropper"
            className="p-1.5 rounded bg-[#21242b] border border-[#2f333f] hover:bg-[#2a2e38] text-stone-300"
          >
            <Pipette className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => onChange({ ...grade, splitScreen: !grade.splitScreen })}
            title="Toggle Split-Screen Before/After Wipe"
            className={grade.splitScreen ? 'p-1.5 rounded bg-slate-700/80 border border-slate-500 text-stone-100' : 'p-1.5 rounded bg-[#21242b] border border-[#2f333f] text-stone-400'}
          >
            <SplitSquareHorizontal className="w-3.5 h-3.5" />
          </button>
          {numBox('Temp', 'temp', '1')}
          {numBox('Tint', 'tint', '1')}
          {numBox('Contrast', 'contrast', '0.02')}
          {numBox('Pivot', 'pivot', '0.01')}
          {numBox('Mid/Detail', 'midDetail', '1')}
        </div>

        {/* Palette View Switcher */}
        <div className="flex items-center gap-1 bg-[#111317] p-0.5 rounded border border-[#282b34]">
          {([
            ['wheels', 'Primaries Wheels'],
            ['bars', 'Primaries Bars'],
            ['log', 'Log Wheels'],
            ['curves', 'Curves & Qualifier'],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setSubTab(id)}
              className={subTab === id ? 'px-2.5 py-1 rounded bg-[#282c36] text-stone-100 font-medium text-[11px]' : 'px-2.5 py-1 rounded text-stone-400 hover:text-stone-200 text-[11px]'}
            >
              {label}
            </button>
          ))}
          <button onClick={() => onChange(INITIAL_RESOLVE_GRADE)} title="Reset All Color Grading" className="p-1 text-stone-400 hover:text-stone-100">
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Center Grading Workspace */}
      {subTab === 'wheels' && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          <ResolveColorWheel title="Lift" value={grade.lift} neutralW={0} neutralRGB={0} onChange={(lift) => onChange({ ...grade, lift })} onReset={() => onChange({ ...grade, lift: { w: 0, r: 0, g: 0, b: 0 } })} />
          <ResolveColorWheel title="Gamma" value={grade.gamma} neutralW={0} neutralRGB={0} onChange={(gamma) => onChange({ ...grade, gamma })} onReset={() => onChange({ ...grade, gamma: { w: 0, r: 0, g: 0, b: 0 } })} />
          <ResolveColorWheel title="Gain" value={grade.gain} neutralW={1} neutralRGB={1} onChange={(gain) => onChange({ ...grade, gain })} onReset={() => onChange({ ...grade, gain: { w: 1, r: 1, g: 1, b: 1 } })} />
          <ResolveColorWheel title="Offset" value={grade.offset} neutralW={25} neutralRGB={25} scale={8} onChange={(offset) => onChange({ ...grade, offset })} onReset={() => onChange({ ...grade, offset: { w: 25, r: 25, g: 25, b: 25 } })} />
        </div>
      )}

      {subTab === 'bars' && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          <ResolveColorBars title="Lift" value={grade.lift} min={-0.5} max={0.5} step={0.01} onChange={(lift) => onChange({ ...grade, lift })} onReset={() => onChange({ ...grade, lift: { w: 0, r: 0, g: 0, b: 0 } })} />
          <ResolveColorBars title="Gamma" value={grade.gamma} min={-0.5} max={0.5} step={0.01} onChange={(gamma) => onChange({ ...grade, gamma })} onReset={() => onChange({ ...grade, gamma: { w: 0, r: 0, g: 0, b: 0 } })} />
          <ResolveColorBars title="Gain" value={grade.gain} min={0} max={2} step={0.02} onChange={(gain) => onChange({ ...grade, gain })} onReset={() => onChange({ ...grade, gain: { w: 1, r: 1, g: 1, b: 1 } })} />
          <ResolveColorBars title="Offset" value={grade.offset} min={0} max={50} step={0.5} onChange={(offset) => onChange({ ...grade, offset })} onReset={() => onChange({ ...grade, offset: { w: 25, r: 25, g: 25, b: 25 } })} />
        </div>
      )}

      {subTab === 'log' && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5">
          <ResolveColorWheel title="Shadows" value={grade.logShadows} neutralW={0} neutralRGB={0} onChange={(logShadows) => onChange({ ...grade, logShadows })} onReset={() => onChange({ ...grade, logShadows: { w: 0, r: 0, g: 0, b: 0 } })} />
          <ResolveColorWheel title="Midtones" value={grade.logMidtones} neutralW={0} neutralRGB={0} onChange={(logMidtones) => onChange({ ...grade, logMidtones })} onReset={() => onChange({ ...grade, logMidtones: { w: 0, r: 0, g: 0, b: 0 } })} />
          <ResolveColorWheel title="Highlights" value={grade.logHighlights} neutralW={1} neutralRGB={1} onChange={(logHighlights) => onChange({ ...grade, logHighlights })} onReset={() => onChange({ ...grade, logHighlights: { w: 1, r: 1, g: 1, b: 1 } })} />
          <div className="bg-[#1c1e23] border border-[#282b33] rounded-md p-3 flex flex-col justify-center space-y-3">
            <div className="font-medium text-stone-300">Log Range Zones</div>
            <label className="space-y-1 text-[11px] text-stone-400">
              <div className="flex justify-between"><span>Low Range</span><span className="font-mono">{grade.logLowRange.toFixed(3)}</span></div>
              <input type="range" min="0" max="0.6" step="0.005" value={grade.logLowRange} onChange={(e) => onChange({ ...grade, logLowRange: +e.target.value })} className="w-full accent-stone-400" />
            </label>
            <label className="space-y-1 text-[11px] text-stone-400">
              <div className="flex justify-between"><span>High Range</span><span className="font-mono">{grade.logHighRange.toFixed(3)}</span></div>
              <input type="range" min="0.4" max="1" step="0.005" value={grade.logHighRange} onChange={(e) => onChange({ ...grade, logHighRange: +e.target.value })} className="w-full accent-stone-400" />
            </label>
          </div>
        </div>
      )}

      {subTab === 'curves' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
          <ResolveCurvesPanel grade={grade} histogram={histogram} onChange={onChange} />
          <ResolveQualifierPanel grade={grade} onChange={onChange} />
        </div>
      )}

      {/* Bottom DaVinci Bar: Color Boost, Shadows, Highlights, Saturation, Hue, Lum Mix */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 mt-2 border-t border-[#252831]">
        {numBox('Color Boost', 'colorBoost', '1')}
        {numBox('Shadows', 'shadows', '1')}
        {numBox('Highlights', 'highlights', '1')}
        {numBox('Saturation', 'saturation', '1')}
        {numBox('Hue', 'hue', '1')}
        {numBox('Lum Mix', 'lumMix', '1')}
      </div>
    </div>
  );
};
