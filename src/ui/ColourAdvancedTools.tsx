import React, { useState } from 'react';
import { type ClipGrade } from '../core/types';
import { parseCubeLUT } from '../engine/lutParser';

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
  const [lutName, setLutName] = useState<string | null>(null);
  const [stills, setStills] = useState<{ id: string; name: string; grade: ClipGrade }[]>([]);

  const pts = grade[curveKey];
  const poly = pts.map((p) => (p.x * 200) + ',' + ((1 - p.y) * 56)).join(' ');

  const handleCurveClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const nx = +((e.clientX - r.left) / r.width).toFixed(2);
    const ny = +(1 - (e.clientY - r.top) / r.height).toFixed(2);
    const next = [...pts.filter((p) => Math.abs(p.x - nx) > 0.05), { x: nx, y: ny }].sort((a, b) => a.x - b.x);
    onChange({ [curveKey]: next } as Partial<ClipGrade>);
  };

  const handleCubeImport = async (file: File | undefined) => {
    if (!file) return;
    const text = await file.text();
    const parsed = parseCubeLUT(text);
    setLutName(parsed.title + ' (' + parsed.size + '^3)');
    onChange({ contrast: 1.06, saturation: 1.12 });
  };

  return (
    <div className="bg-[#14161c] border border-[#22252e] rounded p-2 flex flex-col justify-between text-[11px] space-y-1.5">
      <div className="flex items-center justify-between gap-1">
        <select value={curveKey} onChange={(e) => setCurveKey(e.target.value as any)} className="bg-[#0a0b0e] text-zinc-200 rounded px-1 py-0.5 text-[10px]">
          <option value="curvesY">Custom Y</option>
          <option value="hueVsHue">Hue vs Hue</option>
          <option value="hueVsSat">Hue vs Sat</option>
          <option value="hueVsLum">Hue vs Lum</option>
          <option value="lumVsSat">Lum vs Sat</option>
          <option value="satVsSat">Sat vs Sat</option>
        </select>
        <select value={windowShape} onChange={(e) => setWindowShape(e.target.value as any)} className="bg-[#0a0b0e] text-zinc-200 rounded px-1 py-0.5 text-[10px]">
          <option value="none">Win: Off</option>
          <option value="circle">Circle</option>
          <option value="rectangle">Rect</option>
          <option value="gradient">Grad</option>
        </select>
      </div>

      <svg viewBox="0 0 200 56" onClick={handleCurveClick} className="w-full h-12 bg-[#0e1014] rounded border border-[#242833] cursor-crosshair block">
        <polyline fill="none" stroke="#94a3b8" strokeWidth="1.5" points={poly} />
        {pts.map((p, i) => <circle key={i} cx={p.x * 200} cy={(1 - p.y) * 56} r="3" fill="#f8fafc" />)}
      </svg>

      <div className="flex items-center justify-between gap-1 text-[10px]">
        <button onClick={() => onChange({ contrast: 1.08, saturation: 1.1, colorBoost: 0.12 })} className="px-1.5 py-0.5 rounded bg-[#1c2029] hover:bg-[#2d3240]">Auto Balance</button>
        <button onClick={() => setStills([...stills, { id: 'st-' + Date.now(), name: 'Still ' + (stills.length + 1), grade }])} className="px-1.5 py-0.5 rounded bg-[#1c2029]">Still ({stills.length})</button>
        {stills.length > 0 && <button onClick={() => onChange(stills[stills.length - 1].grade)} className="px-1.5 py-0.5 rounded bg-[#1c2029]">Apply</button>}
      </div>

      <div className="flex items-center justify-between gap-1 pt-1 border-t border-[#22252e] text-[10px]">
        <label className="px-1.5 py-0.5 rounded bg-[#1c2029] hover:bg-[#2d3240] cursor-pointer truncate">
          {lutName || 'Load .CUBE'}
          <input type="file" accept=".cube" className="hidden" onChange={(e) => handleCubeImport(e.target.files?.[0])} />
        </label>
        <button
          onClick={() => {
            const a = document.createElement('a');
            a.href = URL.createObjectURL(new Blob([exportCubeLUT(grade)], { type: 'text/plain' }));
            a.download = 'openreel-grade.cube';
            a.click();
          }}
          className="px-2 py-0.5 rounded bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold shrink-0"
        >
          Export .CUBE
        </button>
      </div>
    </div>
  );
};
