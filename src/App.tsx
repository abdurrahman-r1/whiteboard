import React, { useRef, useState } from 'react';
import {
  MousePointer2, Pencil, Highlighter, Feather, Sparkles, Flame, Eraser, Square, Circle, Diamond,
  Triangle, ArrowUpRight, Star, PaintBucket, StickyNote, Type, Pipette, ImagePlus,
  Undo2, Redo2, Grid, Magnet, Sun, Download, Trash2, ChevronUp, Maximize2, HelpCircle,
  Table2, BarChart3, AlignLeft, AlignCenter, AlignRight, Underline
} from 'lucide-react';
import { Canvas } from './components/Canvas';
import { LayersPanel } from './components/LayersPanel';
import { ShortcutsModal } from './components/ShortcutsModal';
import { AICopilot } from './components/AICopilot';
import { UI_THEMES, useBoardStore, type BrushType, type ChartType, type FontFamily, type ShapeType, type Tool } from './store/useBoardStore';
import { compressImage, exportToSvg, getBounds } from './utils/render';

const COLORS = ['#000000', '#ef4444', '#f97316', '#eab308', '#22c55e', '#3b82f6', '#a855f7'];
const BRUSHES: { id: BrushType; icon: React.ReactNode; label: string }[] = [
  { id: 'pen', icon: <Pencil size={16} />, label: 'Ink Pen' },
  { id: 'calligraphy', icon: <Feather size={16} />, label: 'Calligraphy' },
  { id: 'chalk', icon: <Sparkles size={16} />, label: 'Chalk' },
  { id: 'highlighter', icon: <Highlighter size={16} />, label: 'Highlighter' },
];
const SHAPES: { id: ShapeType; icon: React.ReactNode; label: string }[] = [
  { id: 'rect', icon: <Square size={16} />, label: 'Rectangle' },
  { id: 'circle', icon: <Circle size={16} />, label: 'Circle' },
  { id: 'diamond', icon: <Diamond size={16} />, label: 'Diamond' },
  { id: 'triangle', icon: <Triangle size={16} />, label: 'Triangle' },
  { id: 'arrow', icon: <ArrowUpRight size={16} />, label: 'Smart Arrow' },
  { id: 'star', icon: <Star size={16} />, label: 'Star' },
];

export function App() {
  const s = useBoardStore();
  const [menu, setMenu] = useState<'none' | 'brushes' | 'shapes'>('none');
  const [tblRows, setTblRows] = useState(3);
  const [tblCols, setTblCols] = useState(3);
  const [chartKind, setChartKind] = useState<ChartType>('bar');
  const [chartTitle, setChartTitle] = useState('Quarterly Metrics');
  const [chartRaw, setChartRaw] = useState('Q1: 35, Q2: 68, Q3: 52, Q4: 90');
  const th = UI_THEMES[s.paper];

  const insertCustomTable = () => {
    const r = Math.min(12, Math.max(1, tblRows));
    const c = Math.min(10, Math.max(1, tblCols));
    const tableData = Array.from({ length: r }, (_, ri) =>
      Array.from({ length: c }, (_, ci) => (ri === 0 ? `Header ${ci + 1}` : ''))
    );
    const [w, h] = [c * 115, r * 44];
    const cx = (window.innerWidth / 2 - s.camera.x) / s.camera.zoom;
    const cy = (window.innerHeight / 2 - s.camera.y) / s.camera.zoom;
    const id = s.addElement({ id: crypto.randomUUID(), type: 'table', x: cx - w / 2, y: cy - h / 2, width: w, height: h, tableData, color: s.color, strokeWidth: 2 });
    s.set({ selectedIds: [id], tool: 'cursor', insertModal: 'none' });
  };

  const insertCustomChart = () => {
    const labels: string[] = [];
    const values: number[] = [];
    chartRaw.split(/,|;/).forEach((pair, idx) => {
      const [lbl, valRaw] = pair.includes(':') ? pair.split(':') : [`Item ${idx + 1}`, pair];
      const num = parseFloat((valRaw || '').replace(/[^0-9.-]/g, ''));
      if (!Number.isNaN(num)) { labels.push(lbl.trim() || `Item ${idx + 1}`); values.push(num); }
    });
    const chartData = values.length ? { labels, values } : { labels: ['A', 'B', 'C'], values: [40, 70, 55] };
    const cx = (window.innerWidth / 2 - s.camera.x) / s.camera.zoom;
    const cy = (window.innerHeight / 2 - s.camera.y) / s.camera.zoom;
    const id = s.addElement({
      id: crypto.randomUUID(), type: 'chart', x: cx - 180, y: cy - 115, width: 360, height: 230,
      chartType: chartKind, chartData, text: chartTitle.trim() || undefined, color: s.color, strokeWidth: 2,
    });
    s.set({ selectedIds: [id], tool: 'cursor', insertModal: 'none' });
  };
  const imgInput = useRef<HTMLInputElement | null>(null);

  const isBrush = BRUSHES.some((b) => b.id === s.tool);
  const isShape = SHAPES.some((x) => x.id === s.tool);
  const brushIcon = BRUSHES.find((b) => b.id === s.activeBrush)?.icon;
  const shapeIcon = SHAPES.find((x) => x.id === s.activeShape)?.icon;
  const pick = (tool: Tool) => { s.set({ tool, selectedIds: [] }); setMenu('none'); };

  const btn = (active: boolean) =>
    `p-2 rounded-xl transition-all duration-150 active:scale-95 ${
      active
        ? 'bg-[#d97757] text-white shadow-[0_2px_8px_rgba(217,119,87,0.35)]'
        : 'text-[#5c5a55] hover:text-[#1f1e1d] hover:bg-[#f2efe8]'
    }`;

  const zoomToFit = () => {
    const vis = new Set(s.layers.filter((l) => l.visible).map((l) => l.id));
    const els = s.elements.filter((e) => vis.has(e.layerId));
    if (!els.length) { s.set({ camera: { x: 0, y: 0, zoom: 1 } }); return; }
    let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const el of els) {
      const b = getBounds(el);
      if (b.x < x0) x0 = b.x; if (b.y < y0) y0 = b.y;
      if (b.x + b.w > x1) x1 = b.x + b.w; if (b.y + b.h > y1) y1 = b.y + b.h;
    }
    const [bw, bh] = [Math.max(60, x1 - x0), Math.max(60, y1 - y0)];
    const zoom = Math.min(Math.max(Math.min((window.innerWidth - 140) / bw, (window.innerHeight - 160) / bh), 0.2), 2);
    s.set({ camera: { zoom, x: (window.innerWidth - bw * zoom) / 2 - x0 * zoom, y: (window.innerHeight - bh * zoom) / 2 - y0 * zoom } });
  };

  const onImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    compressImage(file, (src, width, height) => {
      s.addElement({
        id: crypto.randomUUID(), type: 'image',
        x: (window.innerWidth / 2 - s.camera.x) / s.camera.zoom - width / 2,
        y: (window.innerHeight / 2 - s.camera.y) / s.camera.zoom - height / 2,
        width, height, src, color: s.color, strokeWidth: s.strokeWidth,
      });
    });
    e.target.value = '';
  };

  const exportFile = (fmt: 'png' | 'svg') => {
    const a = document.createElement('a');
    if (fmt === 'svg') {
      const svg = exportToSvg(s.elements, s.layers, s.paper);
      a.download = `whiteboard-${Date.now()}.svg`;
      a.href = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    } else {
      const c = document.getElementById('board-canvas') as HTMLCanvasElement | null;
      if (!c) return;
      a.download = `whiteboard-${Date.now()}.png`;
      a.href = c.toDataURL('image/png');
    }
    a.click();
  };

  return (
    <main className="relative w-screen h-screen overflow-hidden select-none font-sans antialiased">
      <div className="fixed top-4 left-4 z-20 flex items-center gap-1.5 px-3 py-1.5 bg-[#fcfbf9]/90 backdrop-blur-xl border border-[#e6e3da] rounded-xl text-xs font-medium text-[#1f1e1d] shadow-[0_2px_10px_rgba(0,0,0,0.04)]">
        <span className="w-2 h-2 rounded-full bg-[#d97757]" />
        <span>Whiteboard</span>
        <button onClick={() => s.set({ camera: { x: 0, y: 0, zoom: 1 } })} title="Reset View" className="px-2 py-0.5 rounded-md bg-[#f0eee6] hover:bg-[#e6e3da] text-[#5c5a55] font-mono">
          {Math.round(s.camera.zoom * 100)}%
        </button>
        <button onClick={zoomToFit} title="Zoom to Fit (Shift+1)" className="p-1 rounded-md hover:bg-[#f0eee6] text-[#5c5a55]"><Maximize2 size={13} /></button>
        <button onClick={() => s.set({ shortcutsOpen: !s.shortcutsOpen })} title="Keyboard Shortcuts (Alt + ?)" className="p-1 rounded-md hover:bg-[#f0eee6] text-[#5c5a55] hover:text-[#1f1e1d]">
          <HelpCircle size={13} />
        </button>
      </div>
      {s.tool === 'text' && (
        <div className="fixed top-16 left-4 z-20 flex flex-wrap items-center gap-2 p-2.5 bg-[#fcfbf9]/95 backdrop-blur-xl border border-[#e6e3da] rounded-2xl shadow-[0_8px_24px_rgba(0,0,0,0.06)] text-xs max-w-[92vw]">
          <div className="flex items-center gap-1 bg-[#f2efe8] p-0.5 rounded-xl">
            <button onClick={() => s.applyTextPreset('big')} title={`Big Title (${s.shortcuts.titleBig?.key.toUpperCase()})`} className="px-2 py-1 rounded-lg hover:bg-white text-[11px] font-bold text-[#1f1e1d]">
              Big Title <span className="opacity-50 font-mono">{s.shortcuts.titleBig?.key.toUpperCase()}</span>
            </button>
            <button onClick={() => s.applyTextPreset('medium')} title={`Medium Title (${s.shortcuts.titleMed?.key.toUpperCase()})`} className="px-2 py-1 rounded-lg hover:bg-white text-[11px] font-semibold text-[#1f1e1d]">
              Med Title <span className="opacity-50 font-mono">{s.shortcuts.titleMed?.key.toUpperCase()}</span>
            </button>
            <button onClick={() => s.applyTextPreset('body')} title={`Text (${s.shortcuts.textBody?.key.toUpperCase()})`} className="px-2 py-1 rounded-lg hover:bg-white text-[11px] font-medium text-[#1f1e1d]">
              Text <span className="opacity-50 font-mono">{s.shortcuts.textBody?.key.toUpperCase()}</span>
            </button>
          </div>

          <select value={s.font} onChange={(e) => s.set({ font: e.target.value as FontFamily })} className="px-2 py-1 rounded-xl bg-white border border-[#e2dfd7] text-xs font-medium text-[#1f1e1d] outline-none">
            <option value="sans">Sans (Inter)</option>
            <option value="serif">Editorial Serif</option>
            <option value="display">Display Title</option>
            <option value="mono">Monospace</option>
            <option value="hand">Handwriting</option>
            <option value="condensed">Condensed</option>
          </select>

          <div className="flex items-center gap-1 px-2 py-1 rounded-xl bg-white border border-[#e2dfd7]" title="Font Size (px)">
            <span className="text-[10px] text-[#8c8982]">Size</span>
            <input type="number" min={10} max={120} value={s.fontSize} onChange={(e) => s.set({ fontSize: Math.max(10, Number(e.target.value)) })} className="w-10 text-center font-mono outline-none" />
          </div>

          <div className="flex items-center gap-1 px-2 py-1 rounded-xl bg-white border border-[#e2dfd7]" title="Letter Tracking (px)">
            <span className="text-[10px] text-[#8c8982]">Track</span>
            <input type="number" min={-4} max={20} step={0.5} value={s.letterSpacing} onChange={(e) => s.set({ letterSpacing: Number(e.target.value) })} className="w-10 text-center font-mono outline-none" />
          </div>

          <div className="flex items-center gap-1 px-2 py-1 rounded-xl bg-white border border-[#e2dfd7]" title="Line Height">
            <span className="text-[10px] text-[#8c8982]">Lead</span>
            <input type="number" min={0.8} max={3} step={0.1} value={s.lineHeight} onChange={(e) => s.set({ lineHeight: Number(e.target.value) })} className="w-10 text-center font-mono outline-none" />
          </div>

          <div className="flex items-center gap-0.5 bg-[#f2efe8] p-0.5 rounded-xl">
            <button onClick={() => s.set({ bold: !s.bold })} className={`px-2 py-1 font-bold rounded-lg ${s.bold ? 'bg-[#d97757] text-white' : 'text-[#5c5a55]'}`}>B</button>
            <button onClick={() => s.set({ italic: !s.italic })} className={`px-2 py-1 italic rounded-lg ${s.italic ? 'bg-[#d97757] text-white' : 'text-[#5c5a55]'}`}>I</button>
            <button onClick={() => s.set({ underline: !s.underline })} className={`p-1.5 rounded-lg ${s.underline ? 'bg-[#d97757] text-white' : 'text-[#5c5a55]'}`}><Underline size={13} /></button>
          </div>

          <div className="flex items-center gap-0.5 bg-[#f2efe8] p-0.5 rounded-xl">
            <button onClick={() => s.set({ align: 'left' })} className={`p-1.5 rounded-lg ${s.align === 'left' ? 'bg-[#d97757] text-white' : 'text-[#5c5a55]'}`}><AlignLeft size={13} /></button>
            <button onClick={() => s.set({ align: 'center' })} className={`p-1.5 rounded-lg ${s.align === 'center' ? 'bg-[#d97757] text-white' : 'text-[#5c5a55]'}`}><AlignCenter size={13} /></button>
            <button onClick={() => s.set({ align: 'right' })} className={`p-1.5 rounded-lg ${s.align === 'right' ? 'bg-[#d97757] text-white' : 'text-[#5c5a55]'}`}><AlignRight size={13} /></button>
          </div>
        </div>
      )}

      {s.insertModal !== 'none' && (
        <div className={`fixed bottom-20 left-1/2 -translate-x-1/2 z-30 w-80 p-3.5 ${th.panel} ${th.text} backdrop-blur-xl border ${th.border} rounded-2xl shadow-[0_14px_38px_rgba(0,0,0,0.16)] text-xs space-y-3`}>
          {s.insertModal === 'table' ? (
            <>
              <div className="flex items-center justify-between font-semibold">
                <span>Insert Table (Default 3×3)</span>
                <button onClick={() => s.set({ insertModal: 'none' })} className={th.muted}>✕</button>
              </div>
              <div className="flex items-center gap-2">
                <label className="flex-1">
                  <span className={`block text-[10px] mb-1 ${th.muted}`}>Rows</span>
                  <input type="number" min={1} max={12} value={tblRows} onChange={(e) => setTblRows(Number(e.target.value))} className={`w-full px-2.5 py-1.5 rounded-xl border ${th.border} ${th.card} font-mono outline-none`} />
                </label>
                <span className="pt-4 font-mono">×</span>
                <label className="flex-1">
                  <span className={`block text-[10px] mb-1 ${th.muted}`}>Columns</span>
                  <input type="number" min={1} max={10} value={tblCols} onChange={(e) => setTblCols(Number(e.target.value))} className={`w-full px-2.5 py-1.5 rounded-xl border ${th.border} ${th.card} font-mono outline-none`} />
                </label>
              </div>
              <button onClick={insertCustomTable} className="w-full py-2 rounded-xl bg-[#d97757] text-white font-medium hover:opacity-95">
                Insert {tblRows}×{tblCols} Table
              </button>
            </>
          ) : (
            <>
              <div className="flex items-center justify-between font-semibold">
                <span>Insert Chart</span>
                <button onClick={() => s.set({ insertModal: 'none' })} className={th.muted}>✕</button>
              </div>
              <div className="grid grid-cols-5 gap-1">
                {(['bar', 'pie', 'line', 'donut', 'scatter'] as ChartType[]).map((k) => (
                  <button key={k} onClick={() => setChartKind(k)} className={`py-1.5 rounded-lg capitalize text-[11px] font-medium border ${chartKind === k ? 'bg-[#d97757] text-white border-[#d97757]' : `${th.sub} ${th.border}`}`}>
                    {k}
                  </button>
                ))}
              </div>
              <input value={chartTitle} onChange={(e) => setChartTitle(e.target.value)} placeholder="Chart Title" className={`w-full px-2.5 py-1.5 rounded-xl border ${th.border} ${th.card} outline-none`} />
              <input value={chartRaw} onChange={(e) => setChartRaw(e.target.value)} placeholder="Label: Value, Label: Value" className={`w-full px-2.5 py-1.5 rounded-xl border ${th.border} ${th.card} font-mono text-[11px] outline-none`} />
              <button onClick={insertCustomChart} className="w-full py-2 rounded-xl bg-[#d97757] text-white font-medium hover:opacity-95">
                Insert {chartKind.toUpperCase()} Chart
              </button>
            </>
          )}
        </div>
      )}

      <LayersPanel />
      <ShortcutsModal />
      <AICopilot />
      <Canvas />
      <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1 px-3 py-2 bg-[#fcfbf9]/90 backdrop-blur-xl border border-[#e6e3da] rounded-2xl shadow-[0_8px_30px_rgba(0,0,0,0.08)] max-w-[97vw]">
        <button onClick={() => pick('cursor')} title="Select / Move" className={btn(s.tool === 'cursor')}><MousePointer2 size={16} /></button>

        <div className="relative">
          <button onClick={() => { if (!isBrush) s.set({ tool: s.activeBrush }); setMenu(menu === 'brushes' ? 'none' : 'brushes'); }} title="Brushes" className={`${btn(isBrush)} flex items-center gap-0.5`}>
            {brushIcon}<ChevronUp size={10} className="opacity-70" />
          </button>
          {menu === 'brushes' && (
            <div className="absolute bottom-full mb-2.5 left-0 flex gap-1 p-1.5 bg-[#fcfbf9]/95 backdrop-blur-xl border border-[#e6e3da] rounded-2xl shadow-lg z-30">
              {BRUSHES.map((b) => (
                <button key={b.id} onClick={() => { s.set({ activeBrush: b.id, tool: b.id }); setMenu('none'); }} className={`${btn(s.tool === b.id)} flex items-center gap-1.5 px-2 text-xs`}>
                  {b.icon}<span>{b.label}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <button onClick={() => pick('laser')} title={`Laser Pointer (${s.shortcuts.laser?.key.toUpperCase()})`} className={btn(s.tool === 'laser')}><Flame size={16} /></button>
        <button onClick={() => pick('eraser')} title="Stroke Eraser" className={btn(s.tool === 'eraser')}><Eraser size={16} /></button>

        <div className="relative">
          <button onClick={() => { if (!isShape) s.set({ tool: s.activeShape }); setMenu(menu === 'shapes' ? 'none' : 'shapes'); }} title="Shapes & Smart Connectors" className={`${btn(isShape)} flex items-center gap-0.5`}>
            {shapeIcon}<ChevronUp size={10} className="opacity-70" />
          </button>
          {menu === 'shapes' && (
            <div className="absolute bottom-full mb-2.5 left-1/2 -translate-x-1/2 flex gap-1 p-1.5 bg-[#fcfbf9]/95 backdrop-blur-xl border border-[#e6e3da] rounded-2xl shadow-lg z-30">
              {SHAPES.map((sh) => (
                <button key={sh.id} onClick={() => { s.set({ activeShape: sh.id, tool: sh.id }); setMenu('none'); }} title={sh.label} className={btn(s.tool === sh.id)}>{sh.icon}</button>
              ))}
            </div>
          )}
        </div>

        <button onClick={() => pick('fill')} title="Bucket Fill" className={btn(s.tool === 'fill')}><PaintBucket size={16} /></button>
        <button onClick={() => pick('sticky')} title="Sticky Note" className={btn(s.tool === 'sticky')}><StickyNote size={16} /></button>
        <button onClick={() => pick('text')} title="Text" className={btn(s.tool === 'text')}><Type size={16} /></button>
        <button onClick={() => s.set({ insertModal: s.insertModal === 'table' ? 'none' : 'table' })} title={`Insert Table (${s.shortcuts.table?.key.toUpperCase()})`} className={btn(s.insertModal === 'table')}><Table2 size={16} /></button>
        <button onClick={() => s.set({ insertModal: s.insertModal === 'chart' ? 'none' : 'chart' })} title={`Insert Chart (${s.shortcuts.chart?.key.toUpperCase()})`} className={btn(s.insertModal === 'chart')}><BarChart3 size={16} /></button>
        <button onClick={() => imgInput.current?.click()} title="Insert Image" className={btn(false)}><ImagePlus size={16} /></button>
        <button onClick={() => pick('eyedropper')} title="Eyedropper" className={btn(s.tool === 'eyedropper')}><Pipette size={16} /></button>

        <div className="flex items-center gap-1 px-1">
          {COLORS.map((c) => (
            <button key={c} onClick={() => s.set({ color: c })} style={{ backgroundColor: c }} className={`w-4 h-4 rounded-full shrink-0 transition-transform ${s.color === c ? 'scale-125 ring-2 ring-offset-1 ring-[#d97757]' : 'hover:scale-110'}`} />
          ))}
          <label title="Custom Color" className="w-4 h-4 rounded-full shrink-0 overflow-hidden cursor-pointer border border-[#d0cdc4]" style={{ background: 'conic-gradient(red,yellow,lime,aqua,blue,magenta,red)' }}>
            <input type="color" value={s.color} onChange={(e) => s.set({ color: e.target.value })} className="opacity-0 w-full h-full cursor-pointer" />
          </label>
        </div>

        <div className="flex items-center gap-1.5 px-2 py-1 rounded-xl bg-[#f5f3ec]/80 border border-[#ece9e1]" title="Thickness">
          <input type="range" min={1} max={24} value={s.strokeWidth} onChange={(e) => s.set({ strokeWidth: Number(e.target.value) })} className="w-14 h-1 accent-[#d97757] cursor-pointer" />
          <span className="text-[10px] font-mono text-[#5c5a55] w-5 text-right">{s.strokeWidth}</span>
        </div>

        <button onClick={s.undo} disabled={!s.elements.length} title="Undo" className="p-2 text-[#5c5a55] hover:bg-[#f2efe8] disabled:opacity-30 rounded-xl"><Undo2 size={16} /></button>
        <button onClick={s.redo} disabled={!s.redoStack.length} title="Redo" className="p-2 text-[#5c5a55] hover:bg-[#f2efe8] disabled:opacity-30 rounded-xl"><Redo2 size={16} /></button>
        <button onClick={() => s.set({ snapToGrid: !s.snapToGrid })} title="Snap to Grid" className={`p-2 rounded-xl ${s.snapToGrid ? 'bg-[#f2efe8] text-[#d97757]' : 'text-[#5c5a55] hover:bg-[#f2efe8]'}`}><Magnet size={16} /></button>
        <button onClick={s.cycleGrid} title="Grid Mode" className={`p-2 rounded-xl flex items-center gap-1 text-xs ${s.gridType !== 'dots' ? 'bg-[#f2efe8] text-[#d97757]' : 'text-[#5c5a55]'}`}>
          <Grid size={16} />{s.gridType === 'dots' ? '' : s.gridType === 'grid' ? 'Grid' : 'Iso'}
        </button>
        <button onClick={s.cyclePaper} title={`Paper: ${s.paper}`} className="p-2 text-[#5c5a55] hover:bg-[#f2efe8] rounded-xl"><Sun size={16} /></button>
        <button onClick={() => exportFile('png')} title="Export PNG" className="p-2 text-[#5c5a55] hover:bg-[#f2efe8] rounded-xl"><Download size={16} /></button>
        <button onClick={() => exportFile('svg')} title="Export Vector SVG" className="px-2 py-1.5 text-[11px] font-mono text-[#5c5a55] hover:bg-[#f2efe8] rounded-xl">SVG</button>
        <button onClick={s.clearBoard} title="Clear Board" className="p-2 text-[#5c5a55] hover:text-red-600 hover:bg-red-50 rounded-xl"><Trash2 size={16} /></button>
      </div>

      <input ref={imgInput} type="file" accept="image/*" onChange={onImage} className="hidden" />
    </main>
  );
}

export default App;
