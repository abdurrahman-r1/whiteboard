import React, { useEffect, useRef, useState } from 'react';
import { Layers, Plus, Eye, EyeOff, ArrowUp, ArrowDown, Download, FolderUp, Trash2 } from 'lucide-react';
import { useBoardStore, type BoardElement, type Layer } from '../store/useBoardStore';
import { getBounds, renderElements } from '../utils/render';

const LayerPreview: React.FC<{ layer: Layer; elements: BoardElement[] }> = ({ layer, elements }) => {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);

    const layerEls = elements.filter((e) => e.layerId === layer.id);
    if (!layerEls.length) return;

    let [minX, minY, maxX, maxY] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const el of layerEls) {
      const b = getBounds(el);
      if (b.x < minX) minX = b.x;
      if (b.y < minY) minY = b.y;
      if (b.x + b.w > maxX) maxX = b.x + b.w;
      if (b.y + b.h > maxY) maxY = b.y + b.h;
    }

    const bw = Math.max(40, maxX - minX);
    const bh = Math.max(30, maxY - minY);
    const zoom = Math.min((c.width - 8) / bw, (c.height - 8) / bh, 1);
    const cam = {
      zoom,
      x: (c.width - bw * zoom) / 2 - minX * zoom,
      y: (c.height - bh * zoom) / 2 - minY * zoom,
    };

    renderElements(ctx, layerEls, [{ ...layer, visible: true, opacity: 1 }], cam, 'dots', 'white', [], null, [], null, null, null, null, null, () => {});
  }, [layer, elements]);

  return (
    <canvas
      ref={ref}
      width={52}
      height={38}
      style={{
        backgroundImage: 'radial-gradient(#d6d3cb 0.75px, transparent 0.75px)',
        backgroundSize: '6px 6px',
      }}
      className="w-[52px] h-[38px] rounded-lg border border-[#e2dfd7] bg-[#faf9f5] shrink-0 object-contain"
    />
  );
};

export const LayersPanel: React.FC = () => {
  const s = useBoardStore();
  const open = s.layersOpen; const setOpen = (v: boolean) => s.set({ layersOpen: v });
  const [editingId, setEditingId] = useState<string | null>(null);
  const jsonInput = useRef<HTMLInputElement | null>(null);

  const saveJson = () => {
    const a = document.createElement('a');
    a.download = `whiteboard-${Date.now()}.json`;
    const blob = new Blob([JSON.stringify({ layers: s.layers, elements: s.elements, paper: s.paper })], { type: 'application/json' });
    a.href = URL.createObjectURL(blob);
    a.click();
  };

  const loadJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try { s.loadProject(JSON.parse(reader.result as string)); } catch {}
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const pillBtn =
    'p-2 bg-[#fcfbf9]/90 backdrop-blur-xl border border-[#e6e3da] rounded-xl text-[#5c5a55] hover:text-[#1f1e1d] hover:bg-[#f5f3ec] active:scale-95 transition-all shadow-[0_2px_10px_rgba(0,0,0,0.04)]';

  return (
    <div className="fixed top-4 right-4 z-20 flex flex-col items-end gap-2.5">
      <div className="flex items-center gap-1.5">
        <button onClick={saveJson} title="Save Project (.json)" className={pillBtn}>
          <Download size={15} />
        </button>
        <button onClick={() => jsonInput.current?.click()} title="Open Project (.json)" className={pillBtn}>
          <FolderUp size={15} />
        </button>
        <button
          onClick={() => setOpen(!open)}
          className="flex items-center gap-2 px-3.5 py-2 bg-[#fcfbf9]/90 backdrop-blur-xl border border-[#e6e3da] rounded-xl text-xs font-medium text-[#1f1e1d] hover:bg-[#f5f3ec] active:scale-95 transition-all shadow-[0_2px_10px_rgba(0,0,0,0.04)]"
        >
          <Layers size={15} className="text-[#d97757]" />
          <span>Layers</span>
          <span className="px-1.5 py-0.5 text-[10px] rounded-md bg-[#f0eee6] text-[#5c5a55]">{s.layers.length}</span>
        </button>
      </div>

      {open && (
        <div className="w-76 p-3 bg-[#fcfbf9]/95 backdrop-blur-xl border border-[#e6e3da] rounded-2xl shadow-[0_12px_32px_rgba(0,0,0,0.08)] flex flex-col gap-2">
          <div className="flex items-center justify-between px-1 pb-1.5 border-b border-[#ece9e1]">
            <span className="text-[11px] font-semibold tracking-wider text-[#8c8982]">LAYERS</span>
            <button
              onClick={s.addLayer}
              title="New Layer"
              className="p-1 rounded-lg bg-[#f0eee6] hover:bg-[#d97757] hover:text-white text-[#1f1e1d] transition-colors"
            >
              <Plus size={14} />
            </button>
          </div>

          <div className="max-h-80 overflow-y-auto space-y-1.5 pr-0.5">
            {[...s.layers].reverse().map((l, idx) => {
              const active = s.activeLayerId === l.id;
              return (
                <div
                  key={l.id}
                  onClick={() => s.set({ activeLayerId: l.id })}
                  className={`p-2 rounded-xl text-xs cursor-pointer transition-all border flex items-center gap-2.5 ${
                    active
                      ? 'bg-[#d97757]/10 border-[#d97757]/40 text-[#1f1e1d]'
                      : 'bg-white/60 border-transparent hover:border-[#e6e3da] text-[#5c5a55]'
                  }`}
                >
                  <LayerPreview layer={l} elements={s.elements} />

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between font-medium">
                      {editingId === l.id ? (
                        <input
                          autoFocus
                          defaultValue={l.name}
                          onClick={(e) => e.stopPropagation()}
                          onBlur={(e) => {
                            if (e.target.value.trim()) s.updateLayer(l.id, { name: e.target.value.trim() });
                            setEditingId(null);
                          }}
                          onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }}
                          className="bg-white px-1.5 py-0.5 rounded border border-[#d97757] outline-none text-xs w-24"
                        />
                      ) : (
                        <span onDoubleClick={() => setEditingId(l.id)} title="Double-click to rename" className="truncate flex items-center gap-1.5">
                          {active && <span className="w-1.5 h-1.5 rounded-full bg-[#d97757] shrink-0" />}
                          {l.name}
                        </span>
                      )}

                      <div className="flex items-center gap-0.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                        <button onClick={() => s.moveLayer(l.id, 1)} disabled={idx === 0} className="p-1 rounded hover:bg-[#f0eee6] disabled:opacity-25"><ArrowUp size={12} /></button>
                        <button onClick={() => s.moveLayer(l.id, -1)} disabled={idx === s.layers.length - 1} className="p-1 rounded hover:bg-[#f0eee6] disabled:opacity-25"><ArrowDown size={12} /></button>
                        <button onClick={() => s.updateLayer(l.id, { visible: !l.visible })} className="p-1 rounded hover:bg-[#f0eee6]">{l.visible ? <Eye size={12} /> : <EyeOff size={12} className="opacity-40" />}</button>
                        {s.layers.length > 1 && <button onClick={() => s.deleteLayer(l.id)} className="p-1 rounded hover:bg-red-50 hover:text-red-600"><Trash2 size={12} /></button>}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 mt-1.5" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="range"
                        min={0.1}
                        max={1}
                        step={0.05}
                        value={l.opacity ?? 1}
                        onChange={(e) => s.updateLayer(l.id, { opacity: Number(e.target.value) })}
                        className="w-full h-1 accent-[#d97757] cursor-pointer"
                      />
                      <span className="text-[10px] font-mono text-[#5c5a55] w-7 text-right">{Math.round((l.opacity ?? 1) * 100)}%</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
      <input id="open-json-input" ref={jsonInput} type="file" accept=".json" onChange={loadJson} className="hidden" />
    </div>
  );
};
