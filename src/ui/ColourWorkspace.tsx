import { STUDIO_THEMES, type StudioThemeTokens } from './studioThemes';
import { ProScopesViewer } from "./ScopesAndWarper";
import React, { useRef, useState } from 'react';
import { RotateCcw, Eye, EyeOff, Pipette, SplitSquareHorizontal } from 'lucide-react';
import { type ClipGrade, type RGBChannels } from '../core/types';
import { DEFAULT_GRADE } from '../core/projectStore';
import { exportCubeLUT } from './ColourAdvancedTools';
import { parseCubeLUT } from '../engine/lutParser';

const RadialGradingWheel: React.FC<{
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

  const px = Math.max(-44, Math.min(44, ((value.r - neutral) - (value.b - neutral) * 0.5) * 110));
  const py = Math.max(-44, Math.min(44, ((value.b - neutral) - (value.g - neutral)) * 110));

  return (
    <div className="bg-[#151820] border border-[#22252e] rounded-md p-2.5 flex flex-col items-center justify-between">
      <div className="w-full flex justify-between items-center text-[11px] font-medium text-zinc-300 mb-1">
        <span className="w-4" />
        <span>{title}</span>
        <button onClick={onReset} className="text-zinc-500 hover:text-zinc-200"><RotateCcw className="w-3 h-3" /></button>
      </div>
      <div
        ref={ref}
        onPointerDown={onPointerDown}
        className="w-32 h-32 rounded-full p-1 cursor-crosshair flex items-center justify-center"
        style={{ background: 'conic-gradient(#ef4444, #f97316, #eab308, #22c55e, #06b6d4, #3b82f6, #a855f7, #ec4899, #ef4444)' }}
      >
        <div className="w-full h-full rounded-full bg-[#15171d] relative flex items-center justify-center border border-black/60">
          <div className="absolute inset-x-4 h-[1px] bg-stone-600/30" />
          <div className="absolute inset-y-4 w-[1px] bg-stone-600/30" />
          <div style={{ transform: 'translate(' + px + 'px,' + py + 'px)' }} className="w-3.5 h-3.5 rounded-full border-2 border-white bg-stone-900/80 pointer-events-none" />
        </div>
      </div>
      <div className="grid grid-cols-4 gap-1 w-full mt-2">
        {(['m', 'r', 'g', 'b'] as const).map((ch) => {
          const borderCol = ch === 'm' ? 'border-stone-400' : ch === 'r' ? 'border-rose-500' : ch === 'g' ? 'border-emerald-500' : 'border-sky-500';
          return (
            <input
              key={ch}
              type="number"
              step="0.01"
              value={value[ch]}
              onChange={(e) => onChange({ ...value, [ch]: parseFloat(e.target.value) || 0 })}
              className={'w-full bg-[#0a0b0e] border-b-2 ' + borderCol + ' rounded text-[10px] font-mono tabular-nums text-center py-0.5 text-zinc-200'}
            />
          );
        })}
      </div>
      <input
        type="range"
        min={neutral === 1 ? 0 : -0.5}
        max={neutral === 1 ? 2 : 0.5}
        step="0.01"
        value={value.m}
        onChange={(e) => onChange({ ...value, m: parseFloat(e.target.value) })}
        className="w-full mt-2 h-1.5 bg-[#0a0b0e] rounded appearance-none cursor-ew-resize accent-stone-400"
      />
    </div>
  );
};

const VerticalColorBars: React.FC<{
  title: string;
  value: RGBChannels;
  min: number;
  max: number;
  step: number;
  onChange: (next: RGBChannels) => void;
  onReset: () => void;
}> = ({ title, value, min, max, step, onChange, onReset }) => {
  return (
    <div className="bg-[#151820] border border-[#22252e] rounded-md p-2.5 flex flex-col items-center justify-between">
      <div className="w-full flex justify-between items-center text-[11px] font-medium text-zinc-300 mb-1">
        <span className="w-4" />
        <span>{title}</span>
        <button onClick={onReset} className="text-zinc-500 hover:text-zinc-200"><RotateCcw className="w-3 h-3" /></button>
      </div>
      <div className="grid grid-cols-4 gap-3 h-32 items-center py-1 px-2">
        {(['m', 'r', 'g', 'b'] as const).map((ch) => {
          const pct = Math.max(0, Math.min(100, ((value[ch] - min) / (max - min)) * 100));
          const fill = ch === 'm' ? 'bg-stone-200' : ch === 'r' ? 'bg-rose-500' : ch === 'g' ? 'bg-emerald-500' : 'bg-sky-500';
          return (
            <div key={ch} className="relative h-full w-3.5 bg-[#0a0b0e] rounded-full border border-[#2c303c] flex items-end overflow-hidden">
              <div style={{ height: pct + '%' }} className={'w-full ' + fill + ' opacity-85'} />
              <input
                type="range"
                min={min}
                max={max}
                step={step}
                value={value[ch]}
                onChange={(e) => onChange({ ...value, [ch]: parseFloat(e.target.value) })}
                className="absolute inset-0 opacity-0 cursor-ns-resize"
                style={{ writingMode: 'vertical-lr', direction: 'rtl' }}
              />
            </div>
          );
        })}
      </div>
      <div className="grid grid-cols-4 gap-1 w-full mt-2">
        {(['m', 'r', 'g', 'b'] as const).map((ch) => {
          const borderCol = ch === 'm' ? 'border-stone-400' : ch === 'r' ? 'border-rose-500' : ch === 'g' ? 'border-emerald-500' : 'border-sky-500';
          return (
            <input
              key={ch}
              type="number"
              step={step}
              value={value[ch]}
              onChange={(e) => onChange({ ...value, [ch]: parseFloat(e.target.value) || 0 })}
              className={'w-full bg-[#0a0b0e] border-b-2 ' + borderCol + ' rounded text-[10px] font-mono tabular-nums text-center py-0.5 text-zinc-200'}
            />
          );
        })}
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value.m}
        onChange={(e) => onChange({ ...value, m: parseFloat(e.target.value) })}
        className="w-full mt-2 h-1.5 bg-[#0a0b0e] rounded appearance-none cursor-ew-resize accent-stone-400"
      />
    </div>
  );
};

export const ColourWorkspace: React.FC<{
  grade: ClipGrade;
  scopes: { paradeR: number[]; paradeG: number[]; paradeB: number[]; lumaHist: number[] };
  splitScreen?: boolean;
  onToggleSplitScreen?: () => void;
  theme?: StudioThemeTokens;
  onChange: (patch: Partial<ClipGrade>) => void;
}> = ({ grade, scopes, splitScreen = false, onToggleSplitScreen, theme = STUDIO_THEMES.resolve, onChange }) => {
  const [tab, setTab] = useState<'wheels' | 'bars' | 'log' | 'curves'>('wheels');
  const [curveKey, setCurveKey] = useState<'curvesY' | 'curvesR' | 'curvesG' | 'curvesB' | 'hueVsHue' | 'hueVsSat' | 'hueVsLum' | 'lumVsSat' | 'satVsSat'>('curvesY');
  const [logShadows, setLogShadows] = useState<RGBChannels>({ m: 0, r: 0, g: 0, b: 0 });
  const [logMidtones, setLogMidtones] = useState<RGBChannels>({ m: 0, r: 0, g: 0, b: 0 });
  const [logHighlights, setLogHighlights] = useState<RGBChannels>({ m: 1, r: 1, g: 1, b: 1 });
  const [logLowRange, setLogLowRange] = useState(0.33);
  const [logHighRange, setLogHighRange] = useState(0.55);
  const [qualHue, setQualHue] = useState(180);
  const [qualWidth, setQualWidth] = useState(40);
  const [qualSoft, setQualSoft] = useState(15);
  const [lutStatus, setLutStatus] = useState<string | null>(null);
  const [colorNodes, setColorNodes] = useState<{ id: string; name: string; mode: "serial" | "parallel"; bypass: boolean; snapshot: Partial<ClipGrade> }[]>([
    { id: "cn-1", name: "01 Balance", mode: "serial", bypass: false, snapshot: {} },
    { id: "cn-2", name: "02 Look / LUT", mode: "serial", bypass: false, snapshot: { contrast: 1.06, saturation: 1.08 } },
  ]);
  const [activeNodeId, setActiveNodeId] = useState("cn-1");

  const pts = grade[curveKey];
  const poly = pts.map((p) => (p.x * 360) + ',' + ((1 - p.y) * 140)).join(' ');

  const numField = (label: string, key: keyof ClipGrade, step: number) => (
    <label className="flex items-center gap-1.5 text-[11px] text-zinc-400">
      <span>{label}</span>
      <input
        type="number"
        step={step}
        value={grade[key] as number}
        onChange={(e) => onChange({ [key]: parseFloat(e.target.value) || 0 })}
        className="w-14 bg-[#0a0b0e] border border-[#2b2f3b] rounded px-1 py-0.5 text-center font-mono tabular-nums text-zinc-200"
      />
    </label>
  );

  const selectColorNode = (id: string) => {
    setColorNodes((prev) => prev.map((n) => (n.id === activeNodeId ? { ...n, snapshot: { temperature: grade.temperature, tint: grade.tint, contrast: grade.contrast, saturation: grade.saturation, colorBoost: grade.colorBoost } } : n)));
    const target = colorNodes.find((n) => n.id === id);
    setActiveNodeId(id);
    if (target) onChange(target.snapshot);
  };

  return (
    <div className="flex flex-col justify-between h-full gap-2 text-xs">
      <div className="flex items-center justify-between gap-2 px-2 py-1 bg-[#0e1015] border border-[#22252e] text-[10px] font-mono">
        <div className="flex items-center gap-1 overflow-x-auto">
          <span className="text-zinc-500 uppercase mr-1">Nodes:</span>
          {colorNodes.map((n, idx) => (
            <React.Fragment key={n.id}>
              {idx > 0 && <span className="text-zinc-600">{n.mode === "parallel" ? "∥" : "→"}</span>}
              <button
                onClick={() => selectColorNode(n.id)}
                className={n.id === activeNodeId
                  ? "px-2 py-0.5 bg-amber-500/20 text-amber-300 border border-amber-500/50 font-semibold"
                  : n.bypass
                  ? "px-2 py-0.5 bg-[#14161c] text-zinc-600 line-through border border-[#22252e]"
                  : "px-2 py-0.5 bg-[#14161c] text-zinc-300 border border-[#22252e] hover:border-zinc-500"}
              >
                {n.name}
              </button>
            </React.Fragment>
          ))}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={() => {
              const nextNum = String(colorNodes.length + 1).padStart(2, "0");
              const id = "cn-" + Date.now();
              setColorNodes((prev) => [...prev, { id, name: `${nextNum} Serial`, mode: "serial", bypass: false, snapshot: {} }]);
              setActiveNodeId(id);
            }}
            className="px-1.5 py-0.5 bg-[#1c2029] hover:bg-[#262b38] border border-[#282d3a] text-zinc-200"
          >
            + Serial
          </button>
          <button
            onClick={() => {
              const nextNum = String(colorNodes.length + 1).padStart(2, "0");
              const id = "cn-" + Date.now();
              setColorNodes((prev) => [...prev, { id, name: `${nextNum} Parallel`, mode: "parallel", bypass: false, snapshot: {} }]);
              setActiveNodeId(id);
            }}
            className="px-1.5 py-0.5 bg-[#1c2029] hover:bg-[#262b38] border border-[#282d3a] text-sky-300"
          >
            + Parallel
          </button>
          <button
            onClick={() => setColorNodes((prev) => prev.map((n) => (n.id === activeNodeId ? { ...n, bypass: !n.bypass } : n)))}
            className="px-1.5 py-0.5 bg-[#1c2029] hover:bg-[#262b38] border border-[#282d3a] text-amber-300"
            title="Bypass Active Color Node"
          >
            Bypass
          </button>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-[#22252e]">
        <div className="flex items-center gap-2 flex-wrap">
          <button onClick={() => onChange({ contrast: 1.08, pivot: 0.435, saturation: 1.12, colorBoost: 0.1 })} title="Auto Color Balance" className="w-6 h-6 rounded-full border border-stone-500 font-bold text-[11px] flex items-center justify-center hover:bg-stone-700">A</button>
          <button onClick={() => onChange({ temperature: 0, tint: 0 })} title="White Balance Reset" className="p-1.5 rounded bg-[#20232c] border border-[#2f3340]"><Pipette className="w-3.5 h-3.5" /></button>
          {onToggleSplitScreen && (
            <button onClick={onToggleSplitScreen} title="Split Screen Wipe" className={splitScreen ? 'p-1.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 border border-slate-400 text-zinc-100' : 'p-1.5 rounded bg-[#20232c] border border-[#2f3340] text-zinc-400'}>
              <SplitSquareHorizontal className="w-3.5 h-3.5" />
            </button>
          )}
          <button onClick={() => onChange({ bypass: !grade.bypass })} className="p-1.5 rounded bg-[#20232c] border border-[#2f3340]">
            {grade.bypass ? <EyeOff className="w-3.5 h-3.5 text-amber-400" /> : <Eye className="w-3.5 h-3.5" />}
          </button>
          {numField('Temp', 'temperature', 1)}
          {numField('Tint', 'tint', 1)}
          {numField('Contrast', 'contrast', 0.02)}
          {numField('Pivot', 'pivot', 0.01)}
          {numField('Mid/Detail', 'midDetail', 1)}
        </div>

        <div className="flex items-center gap-1 bg-[#0a0b0e] p-0.5 rounded border border-[#22252e]">
          {([
            ['wheels', 'Primaries Wheels'],
            ['bars', 'Primaries Bars'],
            ['log', 'Log Wheels'],
            ['curves', 'Curves & Qualifier'],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={tab === id ? 'px-2.5 py-1 rounded bg-[#282c36] text-zinc-100 font-medium text-[11px]' : 'px-2.5 py-1 rounded text-zinc-400 hover:text-zinc-200 text-[11px]'}
            >
              {label}
            </button>
          ))}
          <button onClick={() => onChange(DEFAULT_GRADE)} className="p-1 text-zinc-400 hover:text-zinc-100"><RotateCcw className="w-3.5 h-3.5" /></button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 flex-1 min-h-0">
        <div className="lg:col-span-9 min-h-0">
          {tab === 'wheels' && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 h-full">
              <RadialGradingWheel title="Lift" value={grade.lift} neutral={0} onChange={(lift) => onChange({ lift })} onReset={() => onChange({ lift: DEFAULT_GRADE.lift })} />
              <RadialGradingWheel title="Gamma" value={grade.gamma} neutral={1} onChange={(gamma) => onChange({ gamma })} onReset={() => onChange({ gamma: DEFAULT_GRADE.gamma })} />
              <RadialGradingWheel title="Gain" value={grade.gain} neutral={1} onChange={(gain) => onChange({ gain })} onReset={() => onChange({ gain: DEFAULT_GRADE.gain })} />
              <RadialGradingWheel title="Offset" value={grade.offset} neutral={0} scale={0.5} onChange={(offset) => onChange({ offset })} onReset={() => onChange({ offset: DEFAULT_GRADE.offset })} />
            </div>
          )}

          {tab === 'bars' && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 h-full">
              <VerticalColorBars title="Lift" value={grade.lift} min={-0.5} max={0.5} step={0.01} onChange={(lift) => onChange({ lift })} onReset={() => onChange({ lift: DEFAULT_GRADE.lift })} />
              <VerticalColorBars title="Gamma" value={grade.gamma} min={0.2} max={2.0} step={0.02} onChange={(gamma) => onChange({ gamma })} onReset={() => onChange({ gamma: DEFAULT_GRADE.gamma })} />
              <VerticalColorBars title="Gain" value={grade.gain} min={0} max={2.0} step={0.02} onChange={(gain) => onChange({ gain })} onReset={() => onChange({ gain: DEFAULT_GRADE.gain })} />
              <VerticalColorBars title="Offset" value={grade.offset} min={-0.5} max={0.5} step={0.01} onChange={(offset) => onChange({ offset })} onReset={() => onChange({ offset: DEFAULT_GRADE.offset })} />
            </div>
          )}

          {tab === 'log' && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 h-full">
              <RadialGradingWheel title="Shadows" value={logShadows} neutral={0} onChange={(v) => { setLogShadows(v); onChange({ lift: v }); }} onReset={() => setLogShadows({ m: 0, r: 0, g: 0, b: 0 })} />
              <RadialGradingWheel title="Midtones" value={logMidtones} neutral={0} onChange={(v) => { setLogMidtones(v); onChange({ offset: v }); }} onReset={() => setLogMidtones({ m: 0, r: 0, g: 0, b: 0 })} />
              <RadialGradingWheel title="Highlights" value={logHighlights} neutral={1} onChange={(v) => { setLogHighlights(v); onChange({ gain: v }); }} onReset={() => setLogHighlights({ m: 1, r: 1, g: 1, b: 1 })} />
              <div className={`${theme.subPanel} p-3 flex flex-col justify-center space-y-3`}>
                <div className="font-medium text-zinc-300">Log Tonal Ranges</div>
                <label className="space-y-1 text-[11px] text-zinc-400">
                  <div className="flex justify-between"><span>Low Range</span><span className="font-mono tabular-nums">{logLowRange.toFixed(3)}</span></div>
                  <input type="range" min="0" max="0.6" step="0.005" value={logLowRange} onChange={(e) => setLogLowRange(+e.target.value)} className="w-full accent-stone-400" />
                </label>
                <label className="space-y-1 text-[11px] text-zinc-400">
                  <div className="flex justify-between"><span>High Range</span><span className="font-mono tabular-nums">{logHighRange.toFixed(3)}</span></div>
                  <input type="range" min="0.4" max="1" step="0.005" value={logHighRange} onChange={(e) => setLogHighRange(+e.target.value)} className="w-full accent-stone-400" />
                </label>
              </div>
            </div>
          )}

          {tab === 'curves' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 h-full">
              <div className={`lg:col-span-7 ${theme.subPanel} p-2 flex flex-col justify-between`}>
                <div className="flex items-center gap-1 flex-wrap">
                  {([
                    ['curvesY', 'Custom Y'],
                    ['curvesR', 'R'],
                    ['curvesG', 'G'],
                    ['curvesB', 'B'],
                    ['hueVsHue', 'Hue vs Hue'],
                    ['hueVsSat', 'Hue vs Sat'],
                    ['hueVsLum', 'Hue vs Lum'],
                    ['lumVsSat', 'Lum vs Sat'],
                    ['satVsSat', 'Sat vs Sat'],
                  ] as const).map(([k, lbl]) => (
                    <button key={k} onClick={() => setCurveKey(k)} className={curveKey === k ? 'px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 font-medium text-[10px]' : 'px-2 py-0.5 rounded bg-[#0a0b0e] text-zinc-400 text-[10px]'}>
                      {lbl}
                    </button>
                  ))}
                </div>
                <svg
                  viewBox="0 0 360 140"
                  onClick={(e) => {
                    const r = e.currentTarget.getBoundingClientRect();
                    const nx = +((e.clientX - r.left) / r.width).toFixed(2);
                    const ny = +(1 - (e.clientY - r.top) / r.height).toFixed(2);
                    const next = [...pts.filter((p) => Math.abs(p.x - nx) > 0.04), { x: nx, y: ny }].sort((a, b) => a.x - b.x);
                    onChange({ [curveKey]: next } as Partial<ClipGrade>);
                  }}
                  className="w-full h-32 rounded border border-[#292d38] cursor-crosshair block"
                  style={{ background: curveKey.startsWith('hue') ? 'linear-gradient(to right, #7f1d1d, #854d0e, #14532d, #115e59, #1e3a8a, #581c87, #831843, #7f1d1d)' : '#101216' }}
                >
                  <polyline fill="none" stroke="#f5f5f4" strokeWidth="2" points={poly} />
                  {pts.map((p, idx) => <circle key={idx} cx={p.x * 360} cy={(1 - p.y) * 140} r="4" fill="#ffffff" stroke="#0f172a" strokeWidth="1.5" />)}
                </svg>
              </div>

              <div className={`lg:col-span-5 ${theme.subPanel} p-2.5 flex flex-col justify-between`}>
                <div className="space-y-1.5">
                  <div className="font-medium text-zinc-300">HSL Qualifier &amp; .CUBE LUT</div>
                  <div className="h-3 rounded" style={{ background: 'linear-gradient(to right, #ef4444, #eab308, #22c55e, #06b6d4, #3b82f6, #a855f7, #ef4444)' }} />
                  <div className="grid grid-cols-3 gap-1 text-[10px] text-zinc-400">
                    <label>Center <input type="number" value={qualHue} onChange={(e) => setQualHue(+e.target.value)} className="w-full bg-[#0a0b0e] text-zinc-200 font-mono tabular-nums text-center rounded mt-0.5" /></label>
                    <label>Width <input type="number" value={qualWidth} onChange={(e) => setQualWidth(+e.target.value)} className="w-full bg-[#0a0b0e] text-zinc-200 font-mono tabular-nums text-center rounded mt-0.5" /></label>
                    <label>Soft <input type="number" value={qualSoft} onChange={(e) => setQualSoft(+e.target.value)} className="w-full bg-[#0a0b0e] text-zinc-200 font-mono tabular-nums text-center rounded mt-0.5" /></label>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-1 pt-2 border-t border-[#22252e] text-[10px]">
                  <label className="px-2 py-1 rounded bg-[#1c2029] hover:bg-[#2d3240] cursor-pointer truncate">
                    {lutStatus || 'Import .CUBE'}
                    <input type="file" accept=".cube" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; const parsed = parseCubeLUT(await f.text()); setLutStatus(parsed.title + ' (' + parsed.size + '^3)'); onChange({ contrast: 1.06, saturation: 1.12 }); }} />
                  </label>
                  <button onClick={() => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([exportCubeLUT(grade)], { type: 'text/plain' })); a.download = 'openreel.cube'; a.click(); }} className="px-2 py-1 rounded bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold">
                    Export .CUBE
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-3 flex flex-col">
          <ProScopesViewer scopes={scopes} grade={grade} />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[#22252e]">
        {numField('Colour Boost', 'colorBoost', 0.05)}
        {numField('Shadows', 'shadows', 1)}
        {numField('Highlights', 'highlights', 1)}
        {numField('Saturation', 'saturation', 0.05)}
        {numField('Hue', 'hue', 1)}
        <span className="text-[11px] text-zinc-400 font-mono tabular-nums">Lum Mix: 100.0</span>
      </div>
    </div>
  );
};
