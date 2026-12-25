import React, { useRef, useState } from 'react';
import {
  MousePointer2, Pencil, Highlighter, Feather, Sparkles, Eraser, Square, Circle, Diamond,
  Triangle, ArrowUpRight, Star, PaintBucket, StickyNote, Type, Pipette, ImagePlus,
  Undo2, Redo2, Grid, Sun, Download, Trash2, ChevronUp, Maximize2, HelpCircle
} from 'lucide-react';
import { Canvas } from './components/Canvas';
import { LayersPanel } from './components/LayersPanel';
import { useBoardStore, type BrushType, type ShapeType, type Tool } from './store/useBoardStore';
import { getBounds } from './utils/render';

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
  { id: 'arrow', icon: <ArrowUpRight size={16} />, label: 'Arrow' },
  { id: 'star', icon: <Star size={16} />, label: 'Star' },
];

export function App() {
  const s = useBoardStore();
  const [menu, setMenu] = useState<'none' | 'brushes' | 'shapes' | 'help'>('none');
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
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const sc = Math.min(1, 420 / Math.max(img.width, img.height));
        s.addElement({
          id: crypto.randomUUID(), type: 'image',
          x: (window.innerWidth / 2 - s.camera.x) / s.camera.zoom - (img.width * sc) / 2,
          y: (window.innerHeight / 2 - s.camera.y) / s.camera.zoom - (img.height * sc) / 2,
          width: img.width * sc, height: img.height * sc, src: reader.result as string, color: s.color, strokeWidth: s.strokeWidth,
        });
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const exportPng = () => {
    const c = document.getElementById('board-canvas') as HTMLCanvasElement | null;
    if (!c) return;
    const a = document.createElement('a');
    a.download = `whiteboard-${Date.now()}.png`;
    a.href = c.toDataURL('image/png');
    a.click();
  };

  return (
    <main className="relative w-screen h-screen overflow-hidden select-none font-sans antialiased">
      <div className="fixed top-4 left-4 z-20 flex items-center gap-1.5 px-3 py-1.5 bg-[#fcfbf9]/90 backdrop-blur-xl border border-[#e6e3da] rounded-xl text-xs font-medium text-[#1f1e1d] shadow-[0_2px_10px_rgba(0,0,0,0.04)]">
        <span className="w-2 h-2 rounded-full bg-[#d97757]" />
        <span>Whiteboard</span>
        <button onClick={() => s.set({ camera: { x: 0, y: 0, zoom: 1 } })} title="Reset View (100%)" className="px-2 py-0.5 rounded-md bg-[#f0eee6] hover:bg-[#e6e3da] text-[#5c5a55] font-mono">
          {Math.round(s.camera.zoom * 100)}%
        </button>
        <button onClick={zoomToFit} title="Zoom to Fit All (Shift+1)" className="p-1 rounded-md hover:bg-[#f0eee6] text-[#5c5a55] hover:text-[#1f1e1d]">
          <Maximize2 size={13} />
        </button>

        <div className="relative">
          <button onClick={() => setMenu(menu === 'help' ? 'none' : 'help')} title="Keyboard Shortcuts" className="p-1 rounded-md hover:bg-[#f0eee6] text-[#5c5a55] hover:text-[#1f1e1d]">
            <HelpCircle size={13} />
          </button>
          {menu === 'help' && (
            <div className="absolute top-full mt-2 left-0 w-56 p-3 bg-[#fcfbf9]/95 backdrop-blur-xl border border-[#e6e3da] rounded-2xl shadow-lg text-[11px] text-[#5c5a55] space-y-1">
              <div className="font-semibold text-[#1f1e1d] pb-1 border-b border-[#ece9e1]">SHORTCUTS</div>
              <div className="flex justify-between"><span>Select / Pan</span><kbd className="font-mono">V / Space</kbd></div>
              <div className="flex justify-between"><span>Pen / Highlight</span><kbd className="font-mono">P / H</kbd></div>
              <div className="flex justify-between"><span>Eraser / Fill</span><kbd className="font-mono">E / G</kbd></div>
              <div className="flex justify-between"><span>Rect / Circle</span><kbd className="font-mono">R / O</kbd></div>
              <div className="flex justify-between"><span>Sticky / Text</span><kbd className="font-mono">S / T</kbd></div>
              <div className="flex justify-between"><span>Edit Text / Note</span><kbd className="font-mono">Double-click</kbd></div>
              <div className="flex justify-between"><span>Straight / Square</span><kbd className="font-mono">Hold Shift</kbd></div>
              <div className="flex justify-between"><span>Duplicate / Fit</span><kbd className="font-mono">Ctrl+D / Shift+1</kbd></div>
            </div>
          )}
        </div>

        {s.tool === 'text' && (
          <div className="flex items-center gap-1 pl-2 ml-1 border-l border-[#e6e3da]">
            {(['sans', 'serif', 'mono'] as const).map((f) => (
              <button key={f} onClick={() => s.set({ font: f })} className={`px-2 py-0.5 rounded-md capitalize ${s.font === f ? 'bg-[#d97757] text-white' : 'text-[#5c5a55] hover:bg-[#f0eee6]'}`}>{f}</button>
            ))}
            <button onClick={() => s.set({ bold: !s.bold })} className={`px-2 py-0.5 font-bold rounded-md ${s.bold ? 'bg-[#d97757] text-white' : 'text-[#5c5a55] hover:bg-[#f0eee6]'}`}>B</button>
            <button onClick={() => s.set({ italic: !s.italic })} className={`px-2 py-0.5 italic rounded-md ${s.italic ? 'bg-[#d97757] text-white' : 'text-[#5c5a55] hover:bg-[#f0eee6]'}`}>I</button>
          </div>
        )}
      </div>

      <LayersPanel />
      <Canvas />
      <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 px-3 py-2 bg-[#fcfbf9]/90 backdrop-blur-xl border border-[#e6e3da] rounded-2xl shadow-[0_8px_30px_rgba(0,0,0,0.08)] max-w-[96vw]">
        <button onClick={() => pick('cursor')} title="Select, Move & Resize (V)" className={btn(s.tool === 'cursor')}><MousePointer2 size={17} /></button>

        <div className="relative">
          <button onClick={() => { if (!isBrush) s.set({ tool: s.activeBrush }); setMenu(menu === 'brushes' ? 'none' : 'brushes'); }} title="Brushes (P)" className={`${btn(isBrush)} flex items-center gap-0.5`}>
            {brushIcon}<ChevronUp size={11} className="opacity-70" />
          </button>
          {menu === 'brushes' && (
            <div className="absolute bottom-full mb-2.5 left-0 flex gap-1 p-1.5 bg-[#fcfbf9]/95 backdrop-blur-xl border border-[#e6e3da] rounded-2xl shadow-[0_10px_28px_rgba(0,0,0,0.1)] z-30">
              {BRUSHES.map((b) => (
                <button key={b.id} onClick={() => { s.set({ activeBrush: b.id, tool: b.id }); setMenu('none'); }} className={`${btn(s.tool === b.id)} flex items-center gap-1.5 px-2.5 text-xs font-medium`}>
                  {b.icon}<span>{b.label}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <button onClick={() => pick('eraser')} title="Stroke Eraser (E)" className={btn(s.tool === 'eraser')}><Eraser size={17} /></button>

        <div className="relative">
          <button onClick={() => { if (!isShape) s.set({ tool: s.activeShape }); setMenu(menu === 'shapes' ? 'none' : 'shapes'); }} title="Shapes (R)" className={`${btn(isShape)} flex items-center gap-0.5`}>
            {shapeIcon}<ChevronUp size={11} className="opacity-70" />
          </button>
          {menu === 'shapes' && (
            <div className="absolute bottom-full mb-2.5 left-1/2 -translate-x-1/2 flex gap-1 p-1.5 bg-[#fcfbf9]/95 backdrop-blur-xl border border-[#e6e3da] rounded-2xl shadow-[0_10px_28px_rgba(0,0,0,0.1)] z-30">
              {SHAPES.map((sh) => (
                <button key={sh.id} onClick={() => { s.set({ activeShape: sh.id, tool: sh.id }); setMenu('none'); }} title={sh.label} className={btn(s.tool === sh.id)}>{sh.icon}</button>
              ))}
            </div>
          )}
        </div>

        <button onClick={() => pick('fill')} title="Bucket Fill (G)" className={btn(s.tool === 'fill')}><PaintBucket size={17} /></button>
        <button onClick={() => pick('sticky')} title="Sticky Note (S)" className={btn(s.tool === 'sticky')}><StickyNote size={17} /></button>
        <button onClick={() => pick('text')} title="Text Note (T)" className={btn(s.tool === 'text')}><Type size={17} /></button>
        <button onClick={() => imgInput.current?.click()} title="Insert Image (or Ctrl+V)" className={btn(false)}><ImagePlus size={17} /></button>
        <button onClick={() => pick('eyedropper')} title="Eyedropper (I)" className={btn(s.tool === 'eyedropper')}><Pipette size={17} /></button>

        <div className="w-px h-6 bg-[#e6e3da] mx-0.5" />

        <div className="flex items-center gap-1.5 px-1">
          {COLORS.map((c) => (
            <button key={c} onClick={() => s.set({ color: c })} style={{ backgroundColor: c }} className={`w-5 h-5 rounded-full shrink-0 transition-all duration-150 ${s.color === c ? 'scale-125 ring-2 ring-offset-2 ring-[#d97757]' : 'hover:scale-110 opacity-90 hover:opacity-100'}`} />
          ))}
          <label title="Custom Color" className="w-5 h-5 rounded-full shrink-0 overflow-hidden cursor-pointer border border-[#d0cdc4] hover:scale-110 transition-transform" style={{ background: 'conic-gradient(red,yellow,lime,aqua,blue,magenta,red)' }}>
            <input type="color" value={s.color} onChange={(e) => s.set({ color: e.target.value })} className="opacity-0 w-full h-full cursor-pointer" />
          </label>
        </div>

        <div className="flex items-center gap-2 px-2 py-1 rounded-xl bg-[#f5f3ec]/80 border border-[#ece9e1]" title="Stroke Thickness">
          <span className="rounded-full shrink-0 transition-all" style={{ width: Math.max(4, Math.min(16, s.strokeWidth * 0.7)), height: Math.max(4, Math.min(16, s.strokeWidth * 0.7)), backgroundColor: s.color }} />
          <input type="range" min={1} max={24} value={s.strokeWidth} onChange={(e) => s.set({ strokeWidth: Number(e.target.value) })} className="w-16 h-1 accent-[#d97757] cursor-pointer" />
          <span className="text-[11px] font-mono text-[#5c5a55] w-6 text-right">{s.strokeWidth}</span>
        </div>

        <div className="w-px h-6 bg-[#e6e3da] mx-0.5" />

        <button onClick={s.undo} disabled={!s.elements.length} title="Undo (Ctrl+Z)" className="p-2 text-[#5c5a55] hover:text-[#1f1e1d] hover:bg-[#f2efe8] disabled:opacity-30 rounded-xl transition-colors"><Undo2 size={17} /></button>
        <button onClick={s.redo} disabled={!s.redoStack.length} title="Redo (Ctrl+Y)" className="p-2 text-[#5c5a55] hover:text-[#1f1e1d] hover:bg-[#f2efe8] disabled:opacity-30 rounded-xl transition-colors"><Redo2 size={17} /></button>
        <button onClick={s.cycleGrid} title="Grid Mode" className={`p-2 rounded-xl flex items-center gap-1 text-xs font-medium transition-colors ${s.gridType !== 'dots' ? 'bg-[#f2efe8] text-[#d97757]' : 'text-[#5c5a55] hover:bg-[#f2efe8]'}`}>
          <Grid size={17} />{s.gridType === 'dots' ? '' : s.gridType === 'grid' ? 'Grid' : 'Iso'}
        </button>
        <button onClick={s.cyclePaper} title={`Paper Theme: ${s.paper}`} className="p-2 text-[#5c5a55] hover:text-[#1f1e1d] hover:bg-[#f2efe8] rounded-xl transition-colors"><Sun size={17} /></button>
        <button onClick={exportPng} title="Export PNG" className="p-2 text-[#5c5a55] hover:text-[#1f1e1d] hover:bg-[#f2efe8] rounded-xl transition-colors"><Download size={17} /></button>
        <button onClick={s.clearBoard} title="Clear Board" className="p-2 text-[#5c5a55] hover:text-red-600 hover:bg-red-50 rounded-xl transition-colors"><Trash2 size={17} /></button>
      </div>

      <input ref={imgInput} type="file" accept="image/*" onChange={onImage} className="hidden" />
    </main>
  );
}

export default App;
