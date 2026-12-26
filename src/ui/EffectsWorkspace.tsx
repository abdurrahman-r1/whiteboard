import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { type CompNode } from '../core/types';

export const EffectsWorkspace: React.FC<{
  nodes: CompNode[];
  onChangeNodes: (next: CompNode[]) => void;
}> = ({ nodes, onChangeNodes }) => {
  const [selectedId, setSelectedId] = useState<string>(nodes[0]?.id || 'n-in');
  const selected = nodes.find((n) => n.id === selectedId) || null;

  const addNode = (type: CompNode['type'], label: string) => {
    const outNode = nodes.find((n) => n.type === 'media-out');
    const prevInputId = outNode?.inputs[0] || 'n-in';
    const newId = 'node-' + Date.now();
    const created: CompNode = {
      id: newId,
      type,
      label,
      x: 190 + (nodes.length % 4) * 35,
      y: 65 + (nodes.length % 3) * 35,
      inputs: [prevInputId],
      params: type === 'chroma-key' ? { tolerance: 0.25, spill: 0.4 } : type === 'blur' ? { radius: 8 } : { scale: 1.0, rotate: 0 },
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
      nodes
        .filter((n) => n.id !== id)
        .map((n) => ({ ...n, inputs: n.inputs.map((inp) => (inp === id ? upstream : inp)) }))
    );
    setSelectedId('n-in');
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
    <div className="grid grid-cols-12 gap-2.5 h-full">
      <div className="col-span-9 bg-[#101217] border border-[#252934] rounded relative overflow-hidden">
        <div className="absolute top-2 left-2 z-10 flex gap-1.5">
          <button onClick={() => addNode('chroma-key', 'Chroma Keyer')} className="px-2 py-1 rounded bg-[#1d2028] hover:bg-[#282c37] border border-[#2f3441] text-[11px] flex items-center gap-1"><Plus className="w-3 h-3" /> Keyer</button>
          <button onClick={() => addNode('blur', 'Gaussian Blur')} className="px-2 py-1 rounded bg-[#1d2028] hover:bg-[#282c37] border border-[#2f3441] text-[11px] flex items-center gap-1"><Plus className="w-3 h-3" /> Blur</button>
          <button onClick={() => addNode('transform', '2D Transform')} className="px-2 py-1 rounded bg-[#1d2028] hover:bg-[#282c37] border border-[#2f3441] text-[11px] flex items-center gap-1"><Plus className="w-3 h-3" /> Transform</button>
          <button onClick={() => addNode('merge', 'Alpha Merge')} className="px-2 py-1 rounded bg-[#1d2028] hover:bg-[#282c37] border border-[#2f3441] text-[11px] flex items-center gap-1"><Plus className="w-3 h-3" /> Merge</button>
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
            className={n.id === selectedId ? 'absolute w-28 h-8 rounded bg-slate-700 border border-stone-200 px-2 flex items-center justify-between text-[11px] cursor-grab shadow' : 'absolute w-28 h-8 rounded bg-[#1d2028] border border-[#343946] px-2 flex items-center justify-between text-[11px] cursor-grab'}
          >
            <span className="truncate">{n.label}</span>
          </div>
        ))}
      </div>

      <div className="col-span-3 bg-[#191c23] border border-[#272b36] rounded p-2.5 flex flex-col justify-between text-xs">
        <div>
          <div className="flex justify-between items-center font-semibold text-stone-300 pb-1.5 mb-2 border-b border-[#252934]">
            <span>{selected?.label || 'Node Inspector'}</span>
            {selected && selected.id !== 'n-in' && selected.id !== 'n-out' && (
              <button onClick={() => removeNode(selected.id)} className="text-rose-400 hover:text-rose-300"><Trash2 className="w-3.5 h-3.5" /></button>
            )}
          </div>
          {selected && Object.entries(selected.params).map(([k, v]) => (
            <label key={k} className="flex justify-between items-center mb-1.5 text-[11px] text-stone-400">
              <span className="capitalize">{k}</span>
              <input
                type="number"
                step="0.05"
                value={Number(v)}
                onChange={(e) => {
                  const val = parseFloat(e.target.value) || 0;
                  onChangeNodes(nodes.map((n) => (n.id === selected.id ? { ...n, params: { ...n.params, [k]: val } } : n)));
                }}
                className="w-16 bg-[#101216] text-stone-200 font-mono text-center rounded py-0.5"
              />
            </label>
          ))}
        </div>
        <div className="text-[10px] text-stone-500">Drag nodes to arrange • Key 1/2 viewer routing</div>
      </div>
    </div>
  );
};
