import React, { useState } from 'react';
import { type ClipGrade } from '../core/types';

export const ProScopesViewer: React.FC<{
  scopes: { paradeR: number[]; paradeG: number[]; paradeB: number[]; lumaHist: number[] };
  grade: ClipGrade;
}> = ({ scopes, grade }) => {
  const [mode, setMode] = useState<'parade' | 'vectorscope' | 'cie' | 'histogram'>('parade');
  const maxScope = Math.max(1, ...scopes.lumaHist, ...scopes.paradeR, ...scopes.paradeG, ...scopes.paradeB);

  const satRadius = Math.min(44, Math.max(8, grade.saturation * 26));
  const hueRad = (grade.hue * Math.PI) / 180;
  const vx = 96 + Math.cos(hueRad) * satRadius;
  const vy = 60 + Math.sin(hueRad) * satRadius;

  return (
    <div className="bg-[#16181e]/95 border border-[#2a2e3a] rounded-lg p-2.5 flex flex-col justify-between shadow-inner">
      <div className="flex justify-between items-center text-[11px] font-medium text-zinc-300 mb-1">
        <span>Scopes</span>
        <div className="flex gap-1 bg-[#0e1014] p-0.5 rounded border border-[#22252e]">
          {([
            ['parade', 'Parade'],
            ['vectorscope', 'Vector'],
            ['cie', 'CIE'],
            ['histogram', 'Luma'],
          ] as const).map(([id, lbl]) => (
            <button
              key={id}
              onClick={() => setMode(id)}
              className={mode === id ? 'px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 font-medium text-[10px]' : 'px-1.5 py-0.5 rounded text-zinc-400 hover:text-zinc-200 text-[10px]'}
            >
              {lbl}
            </button>
          ))}
        </div>
      </div>

      <svg viewBox="0 0 192 120" className="w-full flex-1 bg-[#0b0d11] rounded border border-[#232732]">
        {mode === 'parade' && (
          <>
            {scopes.paradeR.map((v, i) => <rect key={'r' + i} x={i} y={120 - (v / maxScope) * 114} width="1" height={(v / maxScope) * 114} fill="#f43f5e" opacity="0.85" />)}
            {scopes.paradeG.map((v, i) => <rect key={'g' + i} x={64 + i} y={120 - (v / maxScope) * 114} width="1" height={(v / maxScope) * 114} fill="#10b981" opacity="0.85" />)}
            {scopes.paradeB.map((v, i) => <rect key={'b' + i} x={128 + i} y={120 - (v / maxScope) * 114} width="1" height={(v / maxScope) * 114} fill="#38bdf8" opacity="0.85" />)}
          </>
        )}
        {mode === 'vectorscope' && (
          <>
            <circle cx="96" cy="60" r="48" fill="none" stroke="rgba(255,255,255,0.12)" />
            <circle cx="96" cy="60" r="24" fill="none" stroke="rgba(255,255,255,0.08)" />
            <line x1="44" y1="60" x2="148" y2="60" stroke="rgba(255,255,255,0.08)" />
            <line x1="96" y1="8" x2="96" y2="112" stroke="rgba(255,255,255,0.08)" />
            <circle cx={vx} cy={vy} r="5" fill="#38bdf8" opacity="0.8" />
          </>
        )}
        {mode === 'cie' && (
          <>
            <polygon points="96,14 42,104 150,104" fill="rgba(56,189,248,0.08)" stroke="#64748b" strokeWidth="1" />
            <circle cx={vx} cy={vy} r="4" fill="#f8fafc" />
          </>
        )}
        {mode === 'histogram' &&
          scopes.lumaHist.map((v, i) => <rect key={i} x={i * 3} y={120 - (v / maxScope) * 114} width="2.4" height={(v / maxScope) * 114} fill="#e7e5e4" opacity="0.8" />)}
      </svg>
    </div>
  );
};
