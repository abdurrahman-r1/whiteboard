import React, { useEffect, useRef } from 'react';
import { Layers, Plus, Eye, EyeOff, ArrowUp, ArrowDown, Trash2, FolderOpen, Save } from 'lucide-react';
import { UI_THEMES, useBoardStore, type BlendMode } from '../store/useBoardStore';
import { renderElements } from '../utils/render';

export const LayersPanel: React.FC = () => {
  const s = useBoardStore();
  const open = s.layersOpen;
  const setOpen = (v: boolean) => s.set({ layersOpen: v });
  const jsonInput = useRef<HTMLInputElement | null>(null);
  const th = UI_THEMES[s.paper];

  const saveJson = () => {
    const a = document.createElement('a');
    a.download = `whiteboard-${Date.now()}.json`;
    a.href = URL.createObjectURL(new Blob([JSON.stringify({ layers: s.layers, elements: s.elements, paper: s.paper })], { type: 'application/json' }));
    a.click();
  };

  const openJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => { try { s.loadProject(JSON.parse(r.result as string)); } catch {} };
    r.readAsText(f);
    e.target.value = '';
  };

  const keyCap = (id: string) => (s.shortcuts[id]?.enabled ? s.shortcuts[id].key : undefined);

  return (
    <div className="fixed top-4 right-4 z-20 flex flex-col items-end gap-2">
      <div className="flex items-center gap-1.5">
        <div className="relative group/tip inline-flex">
          <button
            onClick={saveJson}
            className={`p-2 ${th.panel} ${th.text} backdrop-blur-xl border ${th.border} rounded-xl shadow-[0_2px_10px_rgba(0,0,0,0.06)] hover:border-[#d97757] transition-colors`}
          >
            <Save size={15} />
          </button>
          <div className={`pointer-events-none absolute top-full mt-2 left-1/2 -translate-x-1/2 z-50 opacity-0 group-hover/tip:opacity-100 transition-opacity px-2.5 py-1.5 rounded-lg border ${th.border} ${th.panel} ${th.text} backdrop-blur-xl shadow-lg whitespace-nowrap flex flex-col items-center gap-1`}>
            <span className="text-[11px] font-medium leading-none">Save Project</span>
            {keyCap('saveJson') && <kbd className={`px-1.5 py-0.5 rounded border ${th.border} ${th.sub} ${th.text} font-mono text-[11px] leading-none uppercase`}>{keyCap('saveJson')}</kbd>}
          </div>
        </div>

        <div className="relative group/tip inline-flex">
          <button
            onClick={() => jsonInput.current?.click()}
            className={`p-2 ${th.panel} ${th.text} backdrop-blur-xl border ${th.border} rounded-xl shadow-[0_2px_10px_rgba(0,0,0,0.06)] hover:border-[#d97757] transition-colors`}
          >
            <FolderOpen size={15} />
          </button>
          <div className={`pointer-events-none absolute top-full mt-2 left-1/2 -translate-x-1/2 z-50 opacity-0 group-hover/tip:opacity-100 transition-opacity px-2.5 py-1.5 rounded-lg border ${th.border} ${th.panel} ${th.text} backdrop-blur-xl shadow-lg whitespace-nowrap flex flex-col items-center gap-1`}>
            <span className="text-[11px] font-medium leading-none">Open Project</span>
            {keyCap('openJson') && <kbd className={`px-1.5 py-0.5 rounded border ${th.border} ${th.sub} ${th.text} font-mono text-[11px] leading-none uppercase`}>{keyCap('openJson')}</kbd>}
          </div>
        </div>

        <div className="relative group/tip inline-flex">
          <button
            onClick={() => setOpen(!open)}
            className={`flex items-center gap-1.5 px-3 py-2 ${th.panel} ${th.text} backdrop-blur-xl border ${th.border} rounded-xl text-xs font-medium shadow-[0_2px_10px_rgba(0,0,0,0.06)] hover:border-[#d97757] transition-colors`}
          >
            <Layers size={15} className="text-[#d97757]" />
            <span>Layers ({s.layers.length})</span>
          </button>
          <div className={`pointer-events-none absolute top-full mt-2 right-0 z-50 opacity-0 group-hover/tip:opacity-100 transition-opacity px-2.5 py-1.5 rounded-lg border ${th.border} ${th.panel} ${th.text} backdrop-blur-xl shadow-lg whitespace-nowrap flex flex-col items-center gap-1`}>
            <span className="text-[11px] font-medium leading-none">Layers</span>
            {keyCap('layers') && <kbd className={`px-1.5 py-0.5 rounded border ${th.border} ${th.sub} ${th.text} font-mono text-[11px] leading-none uppercase`}>{keyCap('layers')}</kbd>}
          </div>
        </div>
      </div>

      {open && (
        <div className={`w-64 p-3 ${th.panel} ${th.text} backdrop-blur-xl border ${th.border} rounded-2xl shadow-[0_8px_30px_rgba(0,0,0,0.12)] space-y-2 text-xs transition-colors`}>
          <div className="flex items-center justify-between pb-1">
            <span className={`font-semibold ${th.muted}`}>LAYERS</span>
            <button onClick={s.addLayer} className="flex items-center gap-1 px-2 py-1 rounded-lg bg-[#d97757] text-white hover:opacity-90">
              <Plus size={12} /> Add
            </button>
          </div>
          <div className="space-y-1.5 max-h-60 overflow-y-auto">
            {[...s.layers].reverse().map((l, revIdx) => {
              const realIdx = s.layers.length - 1 - revIdx;
              const active = l.id === s.activeLayerId;
              return (
                <div
                  key={l.id}
                  onClick={() => s.set({ activeLayerId: l.id })}
                  className={`p-2 rounded-xl border transition-all cursor-pointer ${
                    active ? 'border-[#d97757] bg-[#d97757]/10' : `${th.border} ${th.card}`
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <LayerThumb layerId={l.id} />
                    <input
                      value={l.name}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => s.updateLayer(l.id, { name: e.target.value })}
                      className={`bg-transparent font-medium ${th.text} w-20 outline-none truncate`}
                    />
                    <div className="flex items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
                      <button onClick={() => s.updateLayer(l.id, { visible: !l.visible })} className={`p-1 ${th.muted} hover:opacity-80`}>
                        {l.visible ? <Eye size={13} /> : <EyeOff size={13} />}
                      </button>
                      <button onClick={() => s.moveLayer(l.id, 1)} disabled={realIdx === s.layers.length - 1} className={`p-1 ${th.muted} disabled:opacity-30`}>
                        <ArrowUp size={13} />
                      </button>
                      <button onClick={() => s.moveLayer(l.id, -1)} disabled={realIdx === 0} className={`p-1 ${th.muted} disabled:opacity-30`}>
                        <ArrowDown size={13} />
                      </button>
                      <button onClick={() => s.deleteLayer(l.id)} disabled={s.layers.length <= 1} className={`p-1 ${th.muted} hover:text-red-500 disabled:opacity-30`}>
                        <Trash2 size={13} />
                      </button>
                    </div>
                  <div className="flex items-center gap-1.5 pt-1">
                    <select
                      value={l.blendMode || 'source-over'}
                      onChange={(e) => s.updateLayer(l.id, { blendMode: e.target.value as BlendMode })}
                      onClick={(e) => e.stopPropagation()}
                      className={`px-1.5 py-0.5 rounded border ${th.border} ${th.sub} text-[10px] outline-none`}
                    >
                      <option value="source-over">Normal</option>
                      <option value="multiply">Multiply</option>
                      <option value="screen">Screen</option>
                      <option value="overlay">Overlay</option>
                      <option value="darken">Darken</option>
                      <option value="lighten">Lighten</option>
                    </select>
                    <button
                      onClick={(e) => { e.stopPropagation(); s.updateLayer(l.id, { shadow: !l.shadow }); }}
                      className={`px-1.5 py-0.5 rounded border text-[10px] ${l.shadow ? 'bg-[#d97757] text-white border-[#d97757]' : `${th.border} ${th.muted}`}`}
                    >
                      Shadow
                    </button>
                    <label onClick={(e) => e.stopPropagation()} className="flex items-center gap-1 text-[10px] ml-auto">
                      <span className={th.muted}>Blur</span>
                      <input type="number" min={0} max={24} value={l.blur || 0} onChange={(e) => s.updateLayer(l.id, { blur: Math.max(0, Number(e.target.value)) })} className={`w-9 px-1 py-0.5 rounded border ${th.border} ${th.sub} text-center font-mono`} />
                    </label>
                  </div>
                  </div>
                  <div className="flex items-center gap-2 mt-1.5" onClick={(e) => e.stopPropagation()}>
                    <span className={`text-[10px] ${th.muted}`}>Opacity</span>
                    <input
                      type="range"
                      min={0.1}
                      max={1}
                      step={0.05}
                      value={l.opacity}
                      onChange={(e) => s.updateLayer(l.id, { opacity: Number(e.target.value) })}
                      className="flex-1 h-1 accent-[#d97757]"
                    />
                    <span className={`text-[10px] font-mono ${th.muted} w-7`}>{Math.round(l.opacity * 100)}%</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
      <input id="open-json-input" ref={jsonInput} type="file" accept=".json" onChange={openJson} className="hidden" />
    </div>
  );
};

const LayerThumb: React.FC<{ layerId: string }> = ({ layerId }) => {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const elements = useBoardStore((s) => s.elements);
  const layer = useBoardStore((s) => s.layers.find((l) => l.id === layerId));

  useEffect(() => {
    const c = ref.current;
    if (!c || !layer) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const els = elements.filter((e) => e.layerId === layerId);
    renderElements(ctx, els, [{ ...layer, visible: true }], { x: 4, y: 4, zoom: 0.03 }, 'dots', 'white', [], null, [], null, null, null, null, null, () => {});
  }, [elements, layer, layerId]);

  return <canvas ref={ref} width={34} height={24} className="rounded border border-[#e2dfd7] bg-white shrink-0" />;
};
