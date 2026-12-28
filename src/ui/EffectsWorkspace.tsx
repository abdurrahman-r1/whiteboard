import { STUDIO_THEMES, type StudioThemeTokens } from './studioThemes';
import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { type CompNode } from '../core/types';

export const EffectsWorkspace: React.FC<{
  nodes: CompNode[];
  theme?: StudioThemeTokens;
  onChangeNodes: (next: CompNode[]) => void;
}> = ({ nodes, theme = STUDIO_THEMES.resolve, onChangeNodes }) => {
  const [selectedId, setSelectedId] = useState<string>(nodes[0]?.id || 'n-in');
  const [exprInput, setExprInput] = useState('Math.sin(frame * 0.1) * 10');
  const [exprPreview, setExprPreview] = useState<string>('0.00');
  const selected = nodes.find((n) => n.id === selectedId) || null;

  const addNode = (type: CompNode['type'], label: string) => {
    const outNode = nodes.find((n) => n.type === 'media-out');
    const prevInputId = outNode?.inputs[0] || 'n-in';
    const newId = 'node-' + Date.now();
    const created: CompNode = {
      id: newId,
      type,
      label,
      x: 165 + (nodes.length % 4) * 32,
      y: 58 + (nodes.length % 3) * 32,
      inputs: [prevInputId],
      params:
        type === 'chroma-key'
          ? { tolerance: 0.25, spill: 0.4 }
          : type === 'roto-mask'
          ? { feather: 6, invert: 0 }
          : type === 'tracker-2d'
          ? { panX: 0, panY: 0, cornerPin: 1 }
          : { radius: 8 },
    };
    const updated = nodes.map((n) => (n.id === outNode?.id ? { ...n, inputs: [newId] } : n));
    onChangeNodes([...updated, created]);
    setSelectedId(newId);
  };

  const removeNode = (id: string) => {
    if (id === 'n-in' || id === 'n-out') return;
    const target = nodes.find((n) => n.id === id);
    const upstream = target?.inputs[0] || 'n-in';
    onChangeNodes(
      nodes.filter((n) => n.id !== id).map((n) => ({ ...n, inputs: n.inputs.map((inp) => (inp === id ? upstream : inp)) }))
    );
    setSelectedId('n-in');
  };

  const evalSandboxedExpr = () => {
    try {
      const fn = new Function('frame', '"use strict"; return Number(' + exprInput + ');');
      const val = fn(15);
      setExprPreview(Number.isFinite(val) ? val.toFixed(2) : 'NaN');
    } catch {
      setExprPreview('Syntax err');
    }
  };

  const startDrag = (id: string, e: React.PointerEvent) => {
    e.stopPropagation();
    setSelectedId(id);
    const startX = e.clientX;
    const startY = e.clientY;
    const orig = nodes.find((n) => n.id === id);
    if (!orig) return;
    const onMove = (ev: PointerEvent) => {
      onChangeNodes(
        nodes.map((n) => (n.id === id ? { ...n, x: Math.max(10, orig.x + ev.clientX - startX), y: Math.max(10, orig.y + ev.clientY - startY) } : n))
      );
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 h-full">
      <div className="lg:col-span-8 bg-[#101217] border border-[#22252e] rounded relative overflow-hidden">
        <div className="absolute top-2 left-2 z-10 flex gap-1 flex-wrap">
          <button onClick={() => addNode('chroma-key', 'Chroma Keyer')} className="px-2 py-0.5 rounded bg-[#1d2028] hover:bg-[#282c37] border border-[#2f3441] text-[10px] flex items-center gap-1"><Plus className="w-3 h-3" /> Keyer</button>
          <button onClick={() => addNode('roto-mask', 'Bezier Roto')} className="px-2 py-0.5 rounded bg-[#1d2028] hover:bg-[#282c37] border border-[#2f3441] text-[10px] flex items-center gap-1"><Plus className="w-3 h-3" /> Roto</button>
          <button onClick={() => addNode('tracker-2d', '2D Planar Track')} className="px-2 py-0.5 rounded bg-[#1d2028] hover:bg-[#282c37] border border-[#2f3441] text-[10px] flex items-center gap-1"><Plus className="w-3 h-3" /> Tracker</button>
          <button onClick={() => addNode('blur', 'Gaussian Blur')} className="px-2 py-0.5 rounded bg-[#1d2028] hover:bg-[#282c37] border border-[#2f3441] text-[10px] flex items-center gap-1"><Plus className="w-3 h-3" /> Blur</button>
        </div>

        <svg className="w-full h-full">
          {nodes.map((n) =>
            n.inputs.map((inpId) => {
              const src = nodes.find((s) => s.id === inpId);
              if (!src) return null;
              return <line key={src.id + '-' + n.id} x1={src.x + 56} y1={src.y + 16} x2={n.x} y2={n.y + 16} stroke="#64748b" strokeWidth="2" />;
            })
          )}
        </svg>

        {nodes.map((n) => (
          <div
            key={n.id}
            onPointerDown={(e) => startDrag(n.id, e)}
            style={{ left: n.x + 'px', top: n.y + 'px' }}
            className={n.id === selectedId ? 'absolute w-28 h-8 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 border border-stone-200 px-2 flex items-center justify-between text-[11px] cursor-grab shadow' : 'absolute w-28 h-8 rounded bg-[#1d2028] border border-[#343946] px-2 flex items-center justify-between text-[11px] cursor-grab'}
          >
            <span className="truncate">{n.label}</span>
          </div>
        ))}
      </div>

      <div className={`lg:col-span-4 ${theme.subPanel} p-2.5 flex flex-col justify-between text-xs`}>
        <div>
          <div className="flex justify-between items-center font-semibold text-zinc-300 pb-1 mb-1.5 border-b border-[#22252e]">
            <span>{selected?.label || 'Node Inspector'}</span>
            {selected && selected.id !== 'n-in' && selected.id !== 'n-out' && (
              <button onClick={() => removeNode(selected.id)} className="text-rose-400 hover:text-rose-300"><Trash2 className="w-3.5 h-3.5" /></button>
            )}
          </div>
          {selected && Object.entries(selected.params).map(([k, v]) => (
            <label key={k} className="flex justify-between items-center mb-1 text-[11px] text-zinc-400">
              <span className="capitalize">{k}</span>
              <input
                type="number"
                step="0.05"
                value={Number(v)}
                onChange={(e) => {
                  const val = parseFloat(e.target.value) || 0;
                  onChangeNodes(nodes.map((n) => (n.id === selected.id ? { ...n, params: { ...n.params, [k]: val } } : n)));
                }}
                className="w-16 bg-[#0a0b0e] text-zinc-200 font-mono tabular-nums text-center rounded py-0.5"
              />
            </label>
          ))}
        </div>

        <div className="pt-1.5 border-t border-[#22252e] space-y-1 text-[10px]">
          <div className="text-zinc-400 font-medium">JS Parameter Expression (f=15 → {exprPreview})</div>
          <div className="flex gap-1">
            <input value={exprInput} onChange={(e) => setExprInput(e.target.value)} className="flex-1 bg-[#0a0b0e] border border-[#282c37] rounded px-1.5 py-0.5 font-mono tabular-nums text-zinc-200" />
            <button onClick={evalSandboxedExpr} className="px-2 py-0.5 rounded bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold">Eval</button>
          </div>
        </div>
      </div>
    </div>
  );
};
