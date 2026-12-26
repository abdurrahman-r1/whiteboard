import React, { useState } from 'react';
import { type Keyframe } from '../core/types';

export const KeyframeCurveEditor: React.FC<{
  keyframes: Keyframe[];
  startFrame: number;
  durationFrames: number;
  onChange: (next: Keyframe[]) => void;
}> = ({ keyframes, startFrame, durationFrames, onChange }) => {
  const [easing, setEasing] = useState<'linear' | 'hold' | 'ease' | 'bezier'>('ease');

  const list = [...keyframes].filter((k) => k.property === 'opacity').sort((a, b) => a.frame - b.frame);
  const span = Math.max(1, durationFrames);

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
    const ny = Math.max(0, Math.min(1, 1 - (e.clientY - r.top) / r.height));
    const frame = Math.round(startFrame + nx * span);
    const val = +ny.toFixed(2);
    const existing = list.findIndex((k) => Math.abs(k.frame - frame) <= 2);
    const others = keyframes.filter((k) => k.property !== 'opacity');
    if (existing !== -1) {
      const updated = [...list];
      updated[existing] = { ...updated[existing], frame, value: val, easing };
      onChange([...others, ...updated]);
    } else {
      onChange([...others, ...list, { id: 'kf-' + Date.now(), property: 'opacity', frame, value: val, easing }]);
    }
  };

  const pts = list.map((k) => {
    const x = Math.max(0, Math.min(200, ((k.frame - startFrame) / span) * 200));
    const y = Math.max(4, Math.min(60, (1 - k.value) * 64));
    return { x, y, k };
  });

  const poly = pts.map((p) => p.x + ',' + p.y).join(' ');

  return (
    <div className="bg-[#111318] border border-[#262a35] rounded p-1.5 space-y-1">
      <div className="flex items-center justify-between text-[10px] text-stone-400">
        <span>Spline Curve ({list.length})</span>
        <select value={easing} onChange={(e) => setEasing(e.target.value as any)} className="bg-[#191c24] text-stone-200 rounded px-1">
          <option value="linear">Linear</option>
          <option value="ease">Ease</option>
          <option value="bezier">Bezier</option>
          <option value="hold">Hold</option>
        </select>
      </div>
      <svg viewBox="0 0 200 64" onClick={handleSvgClick} className="w-full h-16 bg-[#0b0d11] rounded cursor-crosshair block">
        <line x1="0" y1="32" x2="200" y2="32" stroke="rgba(255,255,255,0.08)" />
        {pts.length > 1 && <polyline fill="none" stroke="#94a3b8" strokeWidth="1.5" points={poly} />}
        {pts.map((p) => (
          <circle key={p.k.id} cx={p.x} cy={p.y} r="3.5" fill="#f8fafc" stroke="#0f172a" strokeWidth="1" />
        ))}
      </svg>
    </div>
  );
};
