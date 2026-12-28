import React, { useRef, useState } from 'react';
import { Plus } from 'lucide-react';

export const AudioSampleAndADR: React.FC = () => {
  const [samples, setSamples] = useState<number[]>(() =>
    Array.from({ length: 48 }, (_, i) => +(Math.sin((i / 48) * Math.PI * 4) * 0.65).toFixed(2))
  );
  const [drawing, setDrawing] = useState(false);
  const lastIdxRef = useRef<number | null>(null);
  const [cues, setCues] = useState<{ id: string; line: string; tc: string; rating: number }[]>([
    { id: 'cue-1', line: 'Take 1 — Opening voiceover', tc: '00:00:02:00', rating: 4 },
  ]);
  const [cueText, setCueText] = useState('');

  const paintSampleAt = (clientX: number, clientY: number, svgEl: SVGSVGElement) => {
    const r = svgEl.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return;
    const idx = Math.max(0, Math.min(samples.length - 1, Math.floor(((clientX - r.left) / r.width) * samples.length)));
    const val = Math.max(-1, Math.min(1, +(((24 - ((clientY - r.top) / r.height) * 48) / 20)).toFixed(2)));
    const prevIdx = lastIdxRef.current;
    lastIdxRef.current = idx;

    setSamples((prev) => {
      const next = [...prev];
      if (prevIdx !== null && Math.abs(idx - prevIdx) > 1) {
        const step = idx > prevIdx ? 1 : -1;
        const startVal = prev[prevIdx];
        const span = Math.abs(idx - prevIdx);
        for (let k = prevIdx + step; k !== idx + step; k += step) {
          const t = Math.abs(k - prevIdx) / span;
          next[k] = +(startVal + (val - startVal) * t).toFixed(2);
        }
      } else {
        next[idx] = val;
      }
      return next;
    });
  };

  const addCue = () => {
    if (!cueText.trim()) return;
    setCues([...cues, { id: 'cue-' + Date.now(), line: cueText.trim(), tc: '00:00:05:00', rating: 3 }]);
    setCueText('');
  };

  return (
    <div className="grid grid-cols-12 gap-2.5 pt-2 mt-2 border-t border-[#22252e] text-[11px]">
      <div className="col-span-6 bg-[#13151b] border border-[#22252e] rounded p-2">
        <div className="flex justify-between text-zinc-400 mb-1">
          <span>Single-Sample Pencil Redraw (48 samples)</span>
          <button onClick={() => setSamples(samples.map(() => 0))} className="text-[10px] hover:text-zinc-200">Zero</button>
        </div>
        <svg
          viewBox="0 0 240 48"
          preserveAspectRatio="none"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            setDrawing(true);
            lastIdxRef.current = null;
            paintSampleAt(e.clientX, e.clientY, e.currentTarget);
          }}
          onPointerMove={(e) => {
            if (!drawing) return;
            paintSampleAt(e.clientX, e.clientY, e.currentTarget);
          }}
          onPointerUp={() => {
            setDrawing(false);
            lastIdxRef.current = null;
          }}
          className="w-full h-12 bg-[#0b0d11] rounded cursor-crosshair block touch-none select-none"
        >
          <line x1="0" y1="24" x2="240" y2="24" stroke="rgba(255,255,255,0.12)" />
          {samples.map((s, i) => (
            <g key={i}>
              <line x1={i * 5 + 2.5} y1="24" x2={i * 5 + 2.5} y2={24 - s * 20} stroke="#38bdf8" strokeWidth="1.5" />
              <circle cx={i * 5 + 2.5} cy={24 - s * 20} r="1.8" fill="#f8fafc" />
            </g>
          ))}
        </svg>
      </div>

      <div className="col-span-6 bg-[#13151b] border border-[#22252e] rounded p-2 flex flex-col justify-between">
        <div className="flex items-center justify-between gap-1 mb-1">
          <span className="text-zinc-400 font-medium">ADR Dialogue Cue List ({cues.length})</span>
          <div className="flex gap-1">
            <input value={cueText} onChange={(e) => setCueText(e.target.value)} placeholder="Cue line..." className="bg-[#0b0d11] border border-[#282c37] rounded px-1.5 py-0.5 text-[10px] w-32" />
            <button onClick={addCue} className="px-1.5 py-0.5 rounded bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-[10px] flex items-center"><Plus className="w-3 h-3" /></button>
          </div>
        </div>
        <div className="space-y-1 max-h-12 overflow-y-auto">
          {cues.map((c) => (
            <div key={c.id} className="flex justify-between text-[10px] font-mono tabular-nums text-zinc-300 bg-[#0e1014] px-1.5 py-0.5 rounded">
              <span className="truncate">{c.line}</span>
              <span className="text-zinc-500">{c.tc}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
