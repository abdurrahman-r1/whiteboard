import React, { useState } from 'react';
import { type ClipGrade } from '../core/types';

export function exportCubeLUT(grade: ClipGrade): string {
  const size = 17;
  const lines = ['TITLE "OpenReel Grade Export"', 'LUT_3D_SIZE ' + size, ''];
  for (let b = 0; b < size; b++) {
    for (let g = 0; g < size; g++) {
      for (let r = 0; r < size; r++) {
        const ri = Math.min(1, Math.max(0, (r / (size - 1)) * grade.gain.r * grade.gain.m + grade.lift.r + grade.offset.r));
        const gi = Math.min(1, Math.max(0, (g / (size - 1)) * grade.gain.g * grade.gain.m + grade.lift.g + grade.offset.g));
        const bi = Math.min(1, Math.max(0, (b / (size - 1)) * grade.gain.b * grade.gain.m + grade.lift.b + grade.offset.b));
        lines.push(ri.toFixed(5) + ' ' + gi.toFixed(5) + ' ' + bi.toFixed(5));
      }
    }
  }
  return lines.join('\n');
}

export const ColourAdvancedTools: React.FC<{
  grade: ClipGrade;
  onChange: (patch: Partial<ClipGrade>) => void;
}> = ({ grade, onChange }) => {
  const [curveKey, setCurveKey] = useState<'curvesY' | 'hueVsHue' | 'hueVsSat' | 'hueVsLum' | 'lumVsSat' | 'satVsSat'>('curvesY');
  const [windowShape, setWindowShape] = useState<'none' | 'circle' | 'rectangle' | 'gradient'>('none');
  const [qualHue, setQualHue] = useState(180);
  const [qualSoft] = useState(20);
  const [stills, setStills] = useState<{ id: string; name: string; grade: ClipGrade }[]>([]);

  const pts = grade[curveKey];
  const poly = pts.map((p) => (p.x * 200) + ',' + ((1 - p.y) * 64)).join(' ');

  const handleCurveClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const nx = +((e.clientX - r.left) / r.width).toFixed(2);
    const ny = +(1 - (e.clientY - r.top) / r.height).toFixed(2);
    const next = [...pts.filter((p) => Math.abs(p.x - nx) > 0.05), { x: nx, y: ny }].sort((a, b) => a.x - b.x);
    onChange({ [curveKey]: next } as Partial<ClipGrade>);
  };

  return (
    <div className="bg-[#191c23] border border-[#272b36] rounded p-2 flex flex-col justify-between text-[11px] space-y-1.5">
      <div className="flex items-center justify-between gap-1">
        <select value={curveKey} onChange={(e) => setCurveKey(e.target.value as any)} className="bg-[#101216] text-stone-200 rounded px-1.5 py-0.5 text-[10px]">
          <option value="curvesY">Custom Y Curve</option>
          <option value="hueVsHue">Hue vs Hue</option>
          <option value="hueVsSat">Hue vs Sat</option>
          <option value="hueVsLum">Hue vs Lum</option>
          <option value="lumVsSat">Lum vs Sat</option>
          <option value="satVsSat">Sat vs Sat</option>
        </select>
        <select value={windowShape} onChange={(e) => setWindowShape(e.target.value as any)} className="bg-[#101216] text-stone-200 rounded px-1.5 py-0.5 text-[10px]">
          <option value="none">Window: Off</option>
          <option value="circle">Circle Window</option>
          <option value="rectangle">Rect Window</option>
          <option value="gradient">Gradient</option>
        </select>
      </div>

      <svg viewBox="0 0 200 64" onClick={handleCurveClick} className="w-full h-14 bg-[#0e1014] rounded border border-[#242833] cursor-crosshair block">
        <polyline fill="none" stroke="#94a3b8" strokeWidth="1.5" points={poly} />
        {pts.map((p, i) => <circle key={i} cx={p.x * 200} cy={(1 - p.y) * 64} r="3" fill="#f8fafc" />)}
      </svg>

      <div className="flex items-center justify-between text-[10px] text-stone-400">
        <span>HSL Hue {qualHue}° / Soft {qualSoft}</span>
        <input type="range" min="0" max="360" value={qualHue} onChange={(e) => setQualHue(+e.target.value)} className="w-20 accent-stone-400" />
      </div>

      <div className="flex items-center justify-between gap-1 pt-1 border-t border-[#252832]">
        <button onClick={() => setStills([...stills, { id: 'st-' + Date.now(), name: 'Still ' + (stills.length + 1), grade }])} className="px-2 py-0.5 rounded bg-[#232732] hover:bg-[#2d3240] text-[10px]">
          Grab Still ({stills.length})
        </button>
        {stills.length > 0 && (
          <button onClick={() => onChange(stills[stills.length - 1].grade)} className="px-2 py-0.5 rounded bg-[#232732] text-[10px]">
            Apply Last
          </button>
        )}
        <button
          onClick={() => {
            const a = document.createElement('a');
            a.href = URL.createObjectURL(new Blob([exportCubeLUT(grade)], { type: 'text/plain' }));
            a.download = 'openreel-grade.cube';
            a.click();
          }}
          className="px-2 py-0.5 rounded bg-slate-700 hover:bg-slate-600 text-[10px]"
        >
          .CUBE LUT
        </button>
      </div>
    </div>
  );
};
