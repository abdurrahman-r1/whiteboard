import React, { useEffect, useRef, useState } from 'react';
import {
  MousePointer2, Pencil, Highlighter, Feather, Sparkles, Flame, Eraser, Square, Circle, Diamond,
  Triangle, ArrowUpRight, Star, PaintBucket, StickyNote, Type, Pipette, ImagePlus,
  Undo2, Redo2, Grid, Magnet, Sun, Download, Trash2, ChevronUp, Maximize2, HelpCircle,
  Table2, BarChart3, AlignLeft, AlignCenter, AlignRight, Underline,
  FlipHorizontal2, FlipVertical2, RotateCcw, RotateCw, Copy, FolderKanban, Film
} from 'lucide-react';
import { Canvas } from './components/Canvas';
import { LayersPanel } from './components/LayersPanel';
import { ShortcutsModal } from './components/ShortcutsModal';
import { AICopilot } from './components/AICopilot';
import { CanvasGallery } from './components/CanvasGallery';
import { TimelineStudio } from './components/TimelineStudio';
import { TipBtn } from './components/TipBtn';
import { UI_THEMES, useBoardStore, type BrushType, type ChartType, type EraserType, type FontFamily, type ShapeType, type Tool } from './store/useBoardStore';
import { compressImage, exportToSvg, getBounds } from './utils/render';

const SWATCH_GROUPS = [
  { name: 'Ink', colors: ['#1f1e1d', '#475569', '#f5f4ef', '#dc2626', '#ea580c', '#d97706', '#16a34a', '#2563eb', '#7c3aed', '#db2777'] },
  { name: 'Soft', colors: ['#fecaca', '#fed7aa', '#fef08a', '#bbf7d0', '#bfdbfe', '#ddd6fe', '#fbcfe8', '#e2e8f0'] },
];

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
  const th = UI_THEMES[s.paper];
  const [menu, setMenu] = useState<'none' | 'brushes' | 'erasers' | 'shapes' | 'colors'>('none');
  const [tblRows, setTblRows] = useState(3);
  const [tblCols, setTblCols] = useState(3);
  const [chartKind, setChartKind] = useState<ChartType>('bar');
  const [chartTitle, setChartTitle] = useState('');
  const [chartRaw, setChartRaw] = useState('');
  const imgInput = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onOutside = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target?.closest('[data-popover]')) {
        setMenu('none');
        if (useBoardStore.getState().insertModal !== 'none') useBoardStore.getState().set({ insertModal: 'none' });
      }
    };
    const onCtx = (e: MouseEvent) => { const tag = (e.target as HTMLElement)?.tagName; if (tag !== 'INPUT' && tag !== 'TEXTAREA') e.preventDefault(); };
    window.addEventListener('contextmenu', onCtx);
    window.addEventListener('pointerdown', onOutside, true);
    return () => { window.removeEventListener('contextmenu', onCtx); window.removeEventListener('pointerdown', onOutside, true); };
  }, []);

  const keyCap = (id: string) => (s.shortcuts[id]?.enabled ? s.shortcuts[id].key : undefined);

  const insertCustomTable = () => {
    const r = Math.min(12, Math.max(1, tblRows));
    const c = Math.min(10, Math.max(1, tblCols));
    const tableData = Array.from({ length: r }, () => Array.from({ length: c }, () => ''));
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
    const chartData = values.length ? { labels, values } : { labels: ['Q1', 'Q2', 'Q3', 'Q4'], values: [42, 68, 54, 91] };
    const cx = (window.innerWidth / 2 - s.camera.x) / s.camera.zoom;
    const cy = (window.innerHeight / 2 - s.camera.y) / s.camera.zoom;
    const id = s.addElement({
      id: crypto.randomUUID(), type: 'chart', x: cx - 180, y: cy - 115, width: 360, height: 230,
      chartType: chartKind, chartData, text: chartTitle.trim() || 'Performance Overview', color: s.color, strokeWidth: 2,
    });
    s.set({ selectedIds: [id], tool: 'cursor', insertModal: 'none' });
  };

  const isBrush = BRUSHES.some((b) => b.id === s.tool);
  const isShape = SHAPES.some((x) => x.id === s.tool);
  const brushIcon = BRUSHES.find((b) => b.id === s.activeBrush)?.icon;
  const shapeIcon = SHAPES.find((x) => x.id === s.activeShape)?.icon;
  const pick = (tool: Tool) => { s.set({ tool, selectedIds: [] }); setMenu('none'); };

  const btn = (active: boolean) =>
    `p-2 sm:p-1.5 rounded-lg shrink-0 transition-transform duration-100 active:scale-95 ${
      active ? 'bg-[#d97757] text-white shadow-[0_1px_6px_rgba(217,119,87,0.4)] ring-1 ring-inset ring-white/20' : `${th.muted} hover:text-[#d97757] hover:bg-black/5`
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
      <div className={`fixed top-3 left-3 sm:top-4 sm:left-4 z-20 flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1.5 ${th.panel} ${th.text} backdrop-blur-xl border ${th.border} rounded-xl text-xs font-medium max-w-[calc(100vw-88px)]`}>
        <span className="w-2 h-2 rounded-full bg-[#d97757]" />
        <span className="truncate max-w-[78px] sm:max-w-[130px] font-semibold tracking-tight">{s.boardTitle}</span>
        <TipBtn label="Canvas Gallery" placement="bottom" onClick={() => s.set({ galleryOpen: !s.galleryOpen })} className={`p-1 rounded-md ${s.galleryOpen ? 'bg-[#d97757] text-white' : `${th.muted} hover:opacity-80`}`}>
          <FolderKanban size={13} />
        </TipBtn>
        <TipBtn label="Video Timeline Studio" placement="bottom" onClick={() => s.set({ videoOpen: !s.videoOpen })} className={`p-1 rounded-md ${s.videoOpen ? 'bg-[#d97757] text-white' : `${th.muted} hover:opacity-80`}`}>
          <Film size={13} />
        </TipBtn>
        <TipBtn label="Reset View" placement="bottom" onClick={() => s.set({ camera: { x: 0, y: 0, zoom: 1 } })} className={`px-2 py-0.5 rounded-md ${th.sub} ${th.muted} font-mono`}>
          {Math.round(s.camera.zoom * 100)}%
        </TipBtn>
        <TipBtn label="Zoom to Fit" shortcut="Shift+1" placement="bottom" onClick={zoomToFit} className={`p-1 rounded-md ${th.muted} hover:opacity-80`}>
          <Maximize2 size={13} />
        </TipBtn>
        <TipBtn label="Keyboard Shortcuts" shortcut="Alt+?" placement="bottom" onClick={() => s.set({ shortcutsOpen: !s.shortcutsOpen })} className={`p-1 rounded-md ${th.muted} hover:opacity-80`}>
          <HelpCircle size={13} />
        </TipBtn>
      </div>

      {s.tool === 'text' && (
        <div className={`fixed top-16 left-4 z-20 flex flex-wrap items-center gap-2 p-2.5 ${th.panel} ${th.text} backdrop-blur-xl border ${th.border} rounded-2xl shadow-[0_8px_24px_rgba(0,0,0,0.08)] text-xs max-w-[92vw]`}>
          <div className={`flex items-center gap-1 ${th.sub} p-0.5 rounded-xl`}>
            <TipBtn label="Big Title" shortcut={keyCap('titleBig')} placement="bottom" onClick={() => s.applyTextPreset('big')} className={`px-2 py-1 rounded-lg hover:bg-[#d97757]/15 text-[11px] font-bold ${th.text}`}>Big Title</TipBtn>
            <TipBtn label="Medium Title" shortcut={keyCap('titleMed')} placement="bottom" onClick={() => s.applyTextPreset('medium')} className={`px-2 py-1 rounded-lg hover:bg-[#d97757]/15 text-[11px] font-semibold ${th.text}`}>Med Title</TipBtn>
            <TipBtn label="Body Text" shortcut={keyCap('textBody')} placement="bottom" onClick={() => s.applyTextPreset('body')} className={`px-2 py-1 rounded-lg hover:bg-[#d97757]/15 text-[11px] font-medium ${th.text}`}>Text</TipBtn>
          </div>
          <select value={s.font} onChange={(e) => s.set({ font: e.target.value as FontFamily })} className={`px-2 py-1 rounded-xl ${th.card} border ${th.border} text-xs font-medium ${th.text} outline-none`}>
            <option value="sans">Sans (Inter)</option>
            <option value="serif">Editorial Serif</option>
            <option value="display">Display Title</option>
            <option value="mono">Monospace</option>
            <option value="hand">Handwriting</option>
            <option value="condensed">Condensed</option>
          </select>
          <div className={`flex items-center gap-1 px-2 py-1 rounded-xl ${th.card} border ${th.border}`}>
            <span className={`text-[10px] ${th.muted}`}>Size</span>
            <input type="number" min={10} max={120} value={s.fontSize} onChange={(e) => s.set({ fontSize: Math.max(10, Number(e.target.value)) })} className="w-10 text-center font-mono bg-transparent outline-none" />
          </div>
          <div className={`flex items-center gap-1 px-2 py-1 rounded-xl ${th.card} border ${th.border}`}>
            <span className={`text-[10px] ${th.muted}`}>Track</span>
            <input type="number" min={-4} max={20} step={0.5} value={s.letterSpacing} onChange={(e) => s.set({ letterSpacing: Number(e.target.value) })} className="w-10 text-center font-mono bg-transparent outline-none" />
          </div>
          <div className={`flex items-center gap-1 px-2 py-1 rounded-xl ${th.card} border ${th.border}`}>
            <span className={`text-[10px] ${th.muted}`}>Lead</span>
            <input type="number" min={0.8} max={3} step={0.1} value={s.lineHeight} onChange={(e) => s.set({ lineHeight: Number(e.target.value) })} className="w-10 text-center font-mono bg-transparent outline-none" />
          </div>
          <div className={`flex items-center gap-0.5 ${th.sub} p-0.5 rounded-xl`}>
            <button onClick={() => s.set({ bold: !s.bold })} className={`px-2 py-1 font-bold rounded-lg ${s.bold ? 'bg-[#d97757] text-white' : th.muted}`}>B</button>
            <button onClick={() => s.set({ italic: !s.italic })} className={`px-2 py-1 italic rounded-lg ${s.italic ? 'bg-[#d97757] text-white' : th.muted}`}>I</button>
            <button onClick={() => s.set({ underline: !s.underline })} className={`p-1.5 rounded-lg ${s.underline ? 'bg-[#d97757] text-white' : th.muted}`}><Underline size={13} /></button>
          </div>
          <div className={`flex items-center gap-0.5 ${th.sub} p-0.5 rounded-xl`}>
            <button onClick={() => s.set({ align: 'left' })} className={`p-1.5 rounded-lg ${s.align === 'left' ? 'bg-[#d97757] text-white' : th.muted}`}><AlignLeft size={13} /></button>
            <button onClick={() => s.set({ align: 'center' })} className={`p-1.5 rounded-lg ${s.align === 'center' ? 'bg-[#d97757] text-white' : th.muted}`}><AlignCenter size={13} /></button>
            <button onClick={() => s.set({ align: 'right' })} className={`p-1.5 rounded-lg ${s.align === 'right' ? 'bg-[#d97757] text-white' : th.muted}`}><AlignRight size={13} /></button>
          </div>
        </div>
      )}

      {s.insertModal !== 'none' && (
        <div data-popover className={`fixed bottom-20 left-1/2 -translate-x-1/2 z-30 w-80 p-3.5 ${th.panel} ${th.text} backdrop-blur-xl border ${th.border} rounded-2xl shadow-[0_14px_38px_rgba(0,0,0,0.16)] text-xs space-y-3`}>
          {s.insertModal === 'table' ? (
            <>
              <div className="flex items-center justify-between font-semibold">
                <span>Insert Table (Default 3×3)</span>
                <button onClick={() => s.set({ insertModal: 'none' })} className={th.muted}>✕</button>
              </div>
              <div className="flex items-center gap-2">
                <label className="flex-1"><span className={`block text-[10px] mb-1 ${th.muted}`}>Rows</span><input type="number" min={1} max={12} value={tblRows} onChange={(e) => setTblRows(Number(e.target.value))} className={`w-full px-2.5 py-1.5 rounded-xl border ${th.border} ${th.card} font-mono outline-none`} /></label>
                <span className="pt-4 font-mono">×</span>
                <label className="flex-1"><span className={`block text-[10px] mb-1 ${th.muted}`}>Columns</span><input type="number" min={1} max={10} value={tblCols} onChange={(e) => setTblCols(Number(e.target.value))} className={`w-full px-2.5 py-1.5 rounded-xl border ${th.border} ${th.card} font-mono outline-none`} /></label>
              </div>
              <button onClick={insertCustomTable} className="w-full py-2 rounded-xl bg-[#d97757] text-white font-medium hover:opacity-95">Insert {tblRows}×{tblCols} Table</button>
            </>
          ) : (
            <>
              <div className="flex items-center justify-between font-semibold">
                <span>Insert Chart</span>
                <button onClick={() => s.set({ insertModal: 'none' })} className={th.muted}>✕</button>
              </div>
              <div className="grid grid-cols-5 gap-1">
                {(['bar', 'pie', 'line', 'donut', 'scatter'] as ChartType[]).map((k) => (
                  <button key={k} onClick={() => setChartKind(k)} className={`py-1.5 rounded-lg capitalize text-[11px] font-medium border ${chartKind === k ? 'bg-[#d97757] text-white border-[#d97757]' : `${th.sub} ${th.border}`}`}>{k}</button>
                ))}
              </div>
              <input value={chartTitle} onChange={(e) => setChartTitle(e.target.value)} placeholder="Chart Title (optional)" className={`w-full px-2.5 py-1.5 rounded-xl border ${th.border} ${th.card} outline-none`} />
              <input value={chartRaw} onChange={(e) => setChartRaw(e.target.value)} placeholder="Label: Value, Label: Value (optional)" className={`w-full px-2.5 py-1.5 rounded-xl border ${th.border} ${th.card} font-mono text-[11px] outline-none`} />
              <button onClick={insertCustomChart} className="w-full py-2 rounded-xl bg-[#d97757] text-white font-medium hover:opacity-95">Insert {chartKind.toUpperCase()} Chart</button>
            </>
          )}
        </div>
      )}
      {s.selectedIds.length > 0 && (
        <div className={`fixed bottom-20 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1 px-2.5 py-1.5 ${th.panel} ${th.text} backdrop-blur-xl border ${th.border} rounded-xl shadow-[0_6px_24px_rgba(0,0,0,0.12)] text-xs`}>
          <span className={`px-1.5 text-[11px] font-mono ${th.muted}`}>{s.selectedIds.length} sel</span>
          <TipBtn label="Flip Horizontal" onClick={() => s.flipSelected('x')} className={`p-1.5 rounded-lg ${th.muted} hover:bg-[#d97757]/15 hover:text-[#d97757]`}><FlipHorizontal2 size={15} /></TipBtn>
          <TipBtn label="Flip Vertical" onClick={() => s.flipSelected('y')} className={`p-1.5 rounded-lg ${th.muted} hover:bg-[#d97757]/15 hover:text-[#d97757]`}><FlipVertical2 size={15} /></TipBtn>
          <TipBtn label="Rotate -90°" onClick={() => s.rotateSelected(-90)} className={`p-1.5 rounded-lg ${th.muted} hover:bg-[#d97757]/15 hover:text-[#d97757]`}><RotateCcw size={15} /></TipBtn>
          <TipBtn label="Rotate +90°" onClick={() => s.rotateSelected(90)} className={`p-1.5 rounded-lg ${th.muted} hover:bg-[#d97757]/15 hover:text-[#d97757]`}><RotateCw size={15} /></TipBtn>
          <TipBtn label="Duplicate" shortcut="Ctrl+D" onClick={s.duplicateSelected} className={`p-1.5 rounded-lg ${th.muted} hover:bg-[#d97757]/15 hover:text-[#d97757]`}><Copy size={15} /></TipBtn>
          <TipBtn label="Delete" shortcut="Del" onClick={() => s.removeElements(s.selectedIds)} className="p-1.5 rounded-lg text-red-500 hover:bg-red-500/10"><Trash2 size={15} /></TipBtn>
        </div>
      )}

      <LayersPanel />
      <ShortcutsModal />
      <AICopilot />
      <CanvasGallery />
      <TimelineStudio />
      <Canvas />

      <div className={`fixed bottom-3 sm:bottom-4 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1 px-2 sm:px-2.5 py-1.5 ${th.panel} ${th.text} backdrop-blur-2xl border ${th.border} rounded-xl max-w-[96vw] overflow-x-auto no-scrollbar`}>
        <TipBtn label="Select / Move" shortcut={keyCap('cursor')} onClick={() => pick('cursor')} className={btn(s.tool === 'cursor')}>
          <MousePointer2 size={16} />
        </TipBtn>

        <div data-popover className="relative">
          <TipBtn label="Brushes" shortcut={keyCap(s.activeBrush)} onClick={() => { if (!isBrush) s.set({ tool: s.activeBrush }); setMenu(menu === 'brushes' ? 'none' : 'brushes'); }} className={`${btn(isBrush)} flex items-center gap-0.5`}>
            {brushIcon}<ChevronUp size={10} className="opacity-70" />
          </TipBtn>
          {menu === 'brushes' && (
            <div className={`absolute bottom-full mb-2.5 left-0 flex gap-1 p-1.5 ${th.panel} backdrop-blur-xl border ${th.border} rounded-2xl shadow-lg z-30`}>
              {BRUSHES.map((b) => (
                <button key={b.id} onClick={() => { s.set({ activeBrush: b.id, tool: b.id }); setMenu('none'); }} className={`${btn(s.tool === b.id)} flex items-center gap-1.5 px-2 text-xs whitespace-nowrap`}>
                  {b.icon}<span>{b.label}</span>
                  {keyCap(b.id) && <kbd className={`px-1 py-0.5 rounded border ${th.border} ${th.sub} font-mono text-[10px] uppercase`}>{keyCap(b.id)}</kbd>}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className={`h-4 w-px mx-0.5 border-l ${th.border}`} />
        <TipBtn label="Laser Pointer" shortcut={keyCap('laser')} onClick={() => pick('laser')} className={btn(s.tool === 'laser')}><Flame size={16} /></TipBtn>
        <div data-popover className="relative">
          <TipBtn label={s.activeEraser === 'pointEraser' ? 'Precision Eraser' : 'Object Eraser'} shortcut={keyCap(s.activeEraser)} onClick={() => { if (s.tool !== 'eraser' && s.tool !== 'pointEraser') s.set({ tool: s.activeEraser }); setMenu(menu === 'erasers' ? 'none' : 'erasers'); }} className={`${btn(s.tool === 'eraser' || s.tool === 'pointEraser')} flex items-center gap-0.5`}>
            <Eraser size={16} /><ChevronUp size={10} className="opacity-70" />
          </TipBtn>
          {menu === 'erasers' && (
            <div className={`absolute bottom-full mb-2.5 left-0 flex gap-1 p-1.5 ${th.panel} backdrop-blur-xl border ${th.border} rounded-2xl shadow-lg z-30`}>
              {([['pointEraser', 'Precision Brush Eraser'], ['eraser', 'Object / Line Eraser']] as [EraserType, string][]).map(([id, lbl]) => (
                <button key={id} onClick={() => { s.set({ activeEraser: id, tool: id }); setMenu('none'); }} className={`${btn(s.tool === id)} flex items-center gap-1.5 px-2.5 text-xs whitespace-nowrap`}>
                  <Eraser size={14} /><span>{lbl}</span>
                  {keyCap(id) && <kbd className={`px-1 py-0.5 rounded border ${th.border} ${th.sub} font-mono text-[10px] uppercase`}>{keyCap(id)}</kbd>}
                </button>
              ))}
            </div>
          )}
        </div>

        <div data-popover className="relative">
          <TipBtn label="Shapes" onClick={() => { if (!isShape) s.set({ tool: s.activeShape }); setMenu(menu === 'shapes' ? 'none' : 'shapes'); }} className={`${btn(isShape)} flex items-center gap-0.5`}>
            {shapeIcon}<ChevronUp size={10} className="opacity-70" />
          </TipBtn>
          {menu === 'shapes' && (
            <div className={`absolute bottom-full mb-2.5 left-1/2 -translate-x-1/2 flex gap-1 p-1.5 ${th.panel} backdrop-blur-xl border ${th.border} rounded-2xl shadow-lg z-30`}>
              {SHAPES.map((sh) => (
                <TipBtn key={sh.id} label={sh.label} onClick={() => { s.set({ activeShape: sh.id, tool: sh.id }); setMenu('none'); }} className={btn(s.tool === sh.id)}>{sh.icon}</TipBtn>
              ))}
            </div>
          )}
        </div>

        <TipBtn label="Bucket Fill" shortcut={keyCap('fill')} onClick={() => pick('fill')} className={btn(s.tool === 'fill')}><PaintBucket size={16} /></TipBtn>
        <div className={`h-4 w-px mx-0.5 border-l ${th.border}`} />
        <TipBtn label="Sticky Note" shortcut={keyCap('sticky')} onClick={() => pick('sticky')} className={btn(s.tool === 'sticky')}><StickyNote size={16} /></TipBtn>
        <TipBtn label="Text" shortcut={keyCap('text')} onClick={() => pick('text')} className={btn(s.tool === 'text')}><Type size={16} /></TipBtn>
        <TipBtn label="Insert Table" shortcut={keyCap('table')} onClick={() => s.set({ insertModal: s.insertModal === 'table' ? 'none' : 'table' })} className={btn(s.insertModal === 'table')}><Table2 size={16} /></TipBtn>
        <TipBtn label="Insert Chart" shortcut={keyCap('chart')} onClick={() => s.set({ insertModal: s.insertModal === 'chart' ? 'none' : 'chart' })} className={btn(s.insertModal === 'chart')}><BarChart3 size={16} /></TipBtn>
        <TipBtn label="Insert Image" onClick={() => imgInput.current?.click()} className={btn(false)}><ImagePlus size={16} /></TipBtn>
        <TipBtn label="Eyedropper" shortcut={keyCap('eyedropper')} onClick={() => pick('eyedropper')} className={btn(s.tool === 'eyedropper')}><Pipette size={16} /></TipBtn>
        <div className={`h-4 w-px mx-0.5 border-l ${th.border}`} />
        <div data-popover className="relative flex items-center">
          <button
            onClick={() => setMenu(menu === 'colors' ? 'none' : 'colors')}
            title="Color Studio"
            className={`flex items-center gap-1.5 px-2 py-1.5 rounded-xl border ${th.border} ${th.sub} hover:border-[#d97757] transition-all`}
          >
            <span className="w-4 h-4 rounded-md shadow-inner border border-black/15" style={{ backgroundColor: s.color }} />
            <ChevronUp size={11} className="opacity-70" />
          </button>
          {menu === 'colors' && (
            <div className={`absolute bottom-full mb-2.5 right-0 w-60 p-3 ${th.panel} ${th.text} backdrop-blur-xl border ${th.border} rounded-2xl shadow-xl z-30 space-y-2.5 text-xs`}>
              {SWATCH_GROUPS.map((grp) => (
                <div key={grp.name}>
                  <div className={`text-[10px] font-semibold uppercase tracking-wider mb-1.5 ${th.muted}`}>{grp.name}</div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {grp.colors.map((c) => (
                      <button
                        key={c}
                        onClick={() => { s.set({ color: c }); setMenu('none'); }}
                        style={{ backgroundColor: c }}
                        className={`h-6 rounded-lg border border-black/15 transition-transform ${s.color === c ? 'scale-110 ring-2 ring-[#d97757]' : 'hover:scale-105'}`}
                      />
                    ))}
                  </div>
                </div>
              ))}
              <div className={`pt-2 border-t ${th.border} flex items-center gap-2`}>
                <label className={`w-7 h-7 rounded-lg overflow-hidden cursor-pointer border ${th.border} shrink-0`} style={{ background: 'conic-gradient(red,yellow,lime,aqua,blue,magenta,red)' }}>
                  <input type="color" value={s.color} onChange={(e) => s.set({ color: e.target.value })} className="opacity-0 w-full h-full cursor-pointer" />
                </label>
                <input
                  value={s.color}
                  onChange={(e) => s.set({ color: e.target.value })}
                  className={`w-full px-2 py-1 rounded-lg border ${th.border} ${th.card} font-mono text-[11px] uppercase outline-none`}
                />
              </div>
            </div>
          )}
        </div>

        <div className={`flex items-center gap-1.5 px-2 py-1 rounded-xl ${th.sub} border ${th.border}`}>
          <input type="range" min={1} max={24} value={s.strokeWidth} onChange={(e) => s.set({ strokeWidth: Number(e.target.value) })} className="w-12 h-1 accent-[#d97757] cursor-pointer" />
          <span className={`text-[10px] font-mono ${th.muted} w-4 text-right`}>{s.strokeWidth}</span>
        </div>

        <div className={`flex items-center gap-0.5 px-1 py-0.5 rounded-xl ${th.sub} border ${th.border}`}>
          <TipBtn label="Undo" shortcut="Ctrl+Z" onClick={s.undo} disabled={!s.elements.length} className={`p-1.5 ${th.muted} disabled:opacity-30 rounded-lg hover:bg-[#d97757]/15`}><Undo2 size={15} /></TipBtn>
          <TipBtn label="Redo" shortcut="Ctrl+Y" onClick={s.redo} disabled={!s.redoStack.length} className={`p-1.5 ${th.muted} disabled:opacity-30 rounded-lg hover:bg-[#d97757]/15`}><Redo2 size={15} /></TipBtn>
        </div>

        <div className={`h-4 w-px mx-0.5 border-l ${th.border}`} />
        <TipBtn label="Snap to Grid" shortcut={keyCap('snap')} onClick={() => s.set({ snapToGrid: !s.snapToGrid })} className={`p-2 rounded-xl ${s.snapToGrid ? 'bg-[#d97757]/15 text-[#d97757]' : th.muted}`}><Magnet size={16} /></TipBtn>
        <TipBtn label="Grid Mode" shortcut={keyCap('grid')} onClick={s.cycleGrid} className={`p-2 rounded-xl flex items-center gap-1 text-xs ${s.gridType !== 'dots' ? 'bg-[#d97757]/15 text-[#d97757]' : th.muted}`}>
          <Grid size={16} />{s.gridType === 'dots' ? '' : s.gridType === 'grid' ? 'Grid' : s.gridType === 'none' ? 'Off' : 'Iso'}
        </TipBtn>
        <TipBtn label={`Paper: ${s.paper}`} shortcut={keyCap('paper')} onClick={s.cyclePaper} className={`p-2 ${th.muted} rounded-xl`}><Sun size={16} /></TipBtn>
        <TipBtn label="Export PNG" shortcut={keyCap('exportPng')} onClick={() => exportFile('png')} className={`p-2 ${th.muted} rounded-xl`}><Download size={16} /></TipBtn>
        <TipBtn label="Export SVG" shortcut={keyCap('exportSvg')} onClick={() => exportFile('svg')} className={`px-2 py-1.5 text-[11px] font-mono ${th.muted} rounded-xl`}>SVG</TipBtn>
        <TipBtn label="Clear Board" shortcut={keyCap('clear')} onClick={s.clearBoard} className={`p-2 ${th.muted} hover:text-red-500 rounded-xl`}><Trash2 size={16} /></TipBtn>
      </div>

      <input ref={imgInput} type="file" accept="image/*" onChange={onImage} className="hidden" />
    </main>
  );
}

export default App;
