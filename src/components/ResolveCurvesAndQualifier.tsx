import React, { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { type CurvePoint, type ResolveGradeState } from '../utils/resolveColorMath';

export const ResolveCurvesPanel: React.FC<{
  grade: ResolveGradeState;
  histogram: number[];
  onChange: (next: ResolveGradeState) => void;
}> = ({ grade, histogram, onChange }) => {
  const [curveTab, setCurveTab] = useState<'Custom' | 'HueVsHue' | 'HueVsSat' | 'HueVsLum' | 'LumVsSat' | 'SatVsSat'>('Custom');
  const [channel, setChannel] = useState<'Y' | 'R' | 'G' | 'B'>('Y');

  const activePts: CurvePoint[] =
    curveTab === 'Custom' ? grade.customCurves[channel] : grade.hslCurves[curveTab];

  const updatePoints = (nextPts: CurvePoint[]) => {
    if (curveTab === 'Custom') {
      onChange({ ...grade, customCurves: { ...grade.customCurves, [channel]: nextPts } });
    } else {
      onChange({ ...grade, hslCurves: { ...grade.hslCurves, [curveTab]: nextPts } });
    }
  };

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const nx = +((e.clientX - r.left) / r.width).toFixed(3);
    const ny = +(1 - (e.clientY - r.top) / r.height).toFixed(3);
    const existingIdx = activePts.findIndex((p) => Math.abs(p.x - nx) < 0.04);
    if (existingIdx !== -1) {
      const copy = [...activePts];
      copy[existingIdx] = { x: nx, y: ny };
      updatePoints(copy);
    } else {
      updatePoints([...activePts, { x: nx, y: ny }].sort((a, b) => a.x - b.x));
    }
  };

  const sorted = [...activePts].sort((a, b) => a.x - b.x);
  const polyPoints = sorted.map((p) => (p.x * 360) + ',' + ((1 - p.y) * 160)).join(' ');
  const maxHist = Math.max(1, ...histogram);

  const bgGradient =
    curveTab.startsWith('Hue')
      ? 'linear-gradient(to right, #7f1d1d, #854d0e, #14532d, #115e59, #1e3a8a, #581c87, #831843, #7f1d1d)'
      : curveTab === 'LumVsSat'
      ? 'linear-gradient(to right, #090a0d, #52525b, #f4f4f5)'
      : curveTab === 'SatVsSat'
      ? 'linear-gradient(to right, #3f3f46, #0284c7, #e11d48)'
      : '#16181d';

  return (
    <div className="bg-[#1b1d22] border border-[#2a2d36] rounded-md p-2.5 text-xs">
      <div className="flex items-center justify-between border-b border-[#282c35] pb-1.5 mb-2">
        <div className="flex items-center gap-1 flex-wrap">
          {(['Custom', 'HueVsHue', 'HueVsSat', 'HueVsLum', 'LumVsSat', 'SatVsSat'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setCurveTab(t)}
              className={curveTab === t ? 'px-2 py-0.5 rounded bg-[#2d313c] text-stone-100 font-medium' : 'px-2 py-0.5 rounded text-stone-400 hover:text-stone-200'}
            >
              {t.replace(/Vs/g, ' vs ')}
            </button>
          ))}
        </div>
        {curveTab === 'Custom' && (
          <div className="flex items-center gap-1">
            {(['Y', 'R', 'G', 'B'] as const).map((ch) => (
              <button
                key={ch}
                onClick={() => setChannel(ch)}
                className={channel === ch ? 'w-5 h-5 rounded font-bold text-[10px] bg-stone-200 text-stone-900' : 'w-5 h-5 rounded font-bold text-[10px] bg-[#252830] text-stone-300'}
              >
                {ch}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="relative rounded overflow-hidden border border-[#2c303a]" style={{ background: bgGradient }}>
        <svg viewBox="0 0 360 160" onClick={handleSvgClick} className="w-full h-40 cursor-crosshair block">
          {/* Grid Lines */}
          {[40, 80, 120].map((y) => <line key={y} x1="0" y1={y} x2="360" y2={y} stroke="rgba(255,255,255,0.08)" />)}
          {[60, 120, 180, 240, 300].map((x) => <line key={x} x1={x} y1="0" x2={x} y2="160" stroke="rgba(255,255,255,0.08)" />)}

          {/* Live Histogram Overlay */}
          {histogram.map((v, i) => {
            const h = (v / maxHist) * 140;
            return <rect key={i} x={i * (360 / 64)} y={160 - h} width={360 / 64} height={h} fill="rgba(255,255,255,0.12)" />;
          })}

          {/* Spline Polyline + Draggable Nodes */}
          <polyline fill="none" stroke={channel === 'R' ? '#fb7185' : channel === 'G' ? '#34d399' : channel === 'B' ? '#38bdf8' : '#f5f5f4'} strokeWidth="2" points={polyPoints} />
          {sorted.map((p, idx) => (
            <circle key={idx} cx={p.x * 360} cy={(1 - p.y) * 160} r="4.5" fill="#ffffff" stroke="#121316" strokeWidth="1.5" />
          ))}
        </svg>
      </div>

      {/* Hue Preset Dots along bottom just like DaVinci Resolve */}
      <div className="flex items-center justify-between mt-2">
        <div className="flex items-center gap-1.5">
          {['#ef4444', '#eab308', '#22c55e', '#06b6d4', '#3b82f6', '#d946ef'].map((hex, i) => (
            <button
              key={hex}
              onClick={() => {
                const hx = (i + 0.5) / 6;
                updatePoints([...activePts, { x: +hx.toFixed(2), y: curveTab === 'Custom' ? +hx.toFixed(2) : 0.62 }].sort((a, b) => a.x - b.x));
              }}
              style={{ backgroundColor: hex }}
              className="w-3 h-3 rounded-full border border-black/50"
              title="Add Control Node"
            />
          ))}
        </div>
        <button
          onClick={() => updatePoints(curveTab === 'Custom' ? [{ x: 0, y: 0 }, { x: 0.5, y: 0.5 }, { x: 1, y: 1 }] : [{ x: 0, y: 0.5 }, { x: 0.5, y: 0.5 }, { x: 1, y: 0.5 }])}
          className="text-[11px] text-stone-400 hover:text-stone-200 flex items-center gap-1"
        >
          <RotateCcw className="w-3 h-3" /> Reset Curve
        </button>
      </div>
    </div>
  );
};

export const ResolveQualifierPanel: React.FC<{
  grade: ResolveGradeState;
  onChange: (next: ResolveGradeState) => void;
}> = ({ grade, onChange }) => {
  const q = grade.qualifier;
  const patchQ = (p: Partial<ResolveGradeState['qualifier']>) =>
    onChange({ ...grade, qualifier: { ...q, ...p } });

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-[#1b1d22] border border-[#2a2d36] rounded-md p-2.5 text-xs">
      <div className="md:col-span-2 space-y-2.5">
        <div className="flex items-center justify-between text-stone-300 font-medium">
          <span>Qualifier - HSL</span>
          <label className="flex items-center gap-1.5 text-[11px] text-stone-400">
            <input type="checkbox" checked={q.enabled} onChange={(e) => patchQ({ enabled: e.target.checked })} />
            Enable Key
          </label>
        </div>

        {/* Hue Spectrum Bar */}
        <div className="space-y-1">
          <div className="h-3.5 rounded border border-black/60" style={{ background: 'linear-gradient(to right, #ff0000, #ffff00, #00ff00, #00ffff, #0000ff, #ff00ff, #ff0000)' }} />
          <div className="flex items-center gap-3 text-[11px] text-stone-400">
            <span>Center <input type="number" value={q.hueCenter} onChange={(e) => patchQ({ hueCenter: +e.target.value })} className="w-12 bg-[#121317] text-stone-200 font-mono text-center rounded ml-1" /></span>
            <span>Width <input type="number" value={q.hueWidth} onChange={(e) => patchQ({ hueWidth: +e.target.value })} className="w-12 bg-[#121317] text-stone-200 font-mono text-center rounded ml-1" /></span>
            <span>Soft <input type="number" value={q.hueSoft} onChange={(e) => patchQ({ hueSoft: +e.target.value })} className="w-12 bg-[#121317] text-stone-200 font-mono text-center rounded ml-1" /></span>
          </div>
        </div>

        {/* Saturation Bar */}
        <div className="space-y-1">
          <div className="h-3.5 rounded border border-black/60" style={{ background: 'linear-gradient(to right, #3f3f46, #2563eb)' }} />
          <div className="flex items-center gap-3 text-[11px] text-stone-400">
            <span>Low <input type="number" value={q.satLow} onChange={(e) => patchQ({ satLow: +e.target.value })} className="w-12 bg-[#121317] text-stone-200 font-mono text-center rounded ml-1" /></span>
            <span>High <input type="number" value={q.satHigh} onChange={(e) => patchQ({ satHigh: +e.target.value })} className="w-12 bg-[#121317] text-stone-200 font-mono text-center rounded ml-1" /></span>
          </div>
        </div>

        {/* Luminance Bar */}
        <div className="space-y-1">
          <div className="h-3.5 rounded border border-black/60" style={{ background: 'linear-gradient(to right, #090a0d, #e4e4e7)' }} />
          <div className="flex items-center gap-3 text-[11px] text-stone-400">
            <span>Low <input type="number" value={q.lumLow} onChange={(e) => patchQ({ lumLow: +e.target.value })} className="w-12 bg-[#121317] text-stone-200 font-mono text-center rounded ml-1" /></span>
            <span>High <input type="number" value={q.lumHigh} onChange={(e) => patchQ({ lumHigh: +e.target.value })} className="w-12 bg-[#121317] text-stone-200 font-mono text-center rounded ml-1" /></span>
          </div>
        </div>
      </div>

      {/* Matte Finesse Column */}
      <div className="bg-[#16181c] border border-[#262932] rounded p-2 space-y-2">
        <div className="font-medium text-stone-300">Matte Finesse</div>
        <label className="flex justify-between items-center text-[11px] text-stone-400">
          <span>Clean Black</span>
          <input type="range" min="0" max="100" value={q.cleanBlack} onChange={(e) => patchQ({ cleanBlack: +e.target.value })} className="w-24 accent-stone-400" />
        </label>
        <label className="flex justify-between items-center text-[11px] text-stone-400">
          <span>Clean White</span>
          <input type="range" min="0" max="100" value={q.cleanWhite} onChange={(e) => patchQ({ cleanWhite: +e.target.value })} className="w-24 accent-stone-400" />
        </label>
      </div>
    </div>
  );
};
