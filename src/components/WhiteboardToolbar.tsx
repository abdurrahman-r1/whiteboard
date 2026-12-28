import React, { useState } from 'react';
import {
  ArrowRight, Circle, Diamond, Eraser, FolderKanban, Frame, Hand,
  Grid3X3, Magnet, Highlighter, Keyboard, Layers, Minus, MousePointer2,
  PaintBucket, PenTool, Plus, Redo2, Sparkles, Square, Star,
  Pipette, StickyNote, Triangle, Type, Undo2, Video, PanelLeft, PanelBottom, Compass
} from 'lucide-react';
import { UI_THEMES, useBoardStore, type BrushType, type PaperTheme, type ShapeType, type Tool } from '../store/useBoardStore';
import { StudioPowerControls } from './StudioPowerControls';
import { TipBtn } from './TipBtn';
import { STUDIO_THEME_LIST, type StudioThemeId, useStudioTheme } from '../ui/studioThemes';
import { useBarCustomizer } from '../ui/useBarCustomizer';
import { CustomizeBarsModal } from './CustomizeBarsModal';

const BRUSHES: BrushType[] = ['pen', 'calligraphy', 'chalk', 'highlighter'];
const SHAPES: ShapeType[] = ['rect', 'circle', 'diamond', 'triangle', 'arrow', 'star', 'frame'];
const PAPER_SWATCHES: { id: PaperTheme; label: string; bg: string }[] = [
  { id: 'alabaster', label: 'Warm Alabaster', bg: '#f6f4ef' },
  { id: 'white', label: 'Pure White', bg: '#ffffff' },
  { id: 'blueprint', label: 'Blueprint', bg: '#132640' },
  { id: 'dark', label: 'Studio Dark', bg: '#161618' },
];

export const WhiteboardToolbar: React.FC<{
  autoTidy: boolean;
  onToggleAutoTidy: () => void;
  onSwitchToStudio?: () => void;
}> = ({ autoTidy, onToggleAutoTidy, onSwitchToStudio }) => {
  const s = useBoardStore();
  const th = UI_THEMES[s.paper];
  const { themeId, setThemeId, theme: st } = useStudioTheme();
  const bars = useBarCustomizer(themeId);
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [tableRows, setTableRows] = useState(3);
  const [tableCols, setTableCols] = useState(3);
  const dockSide = bars.wbToolDock === 'left' || bars.wbToolDock === 'right' ? 'left' : 'bottom';

  const toggleDockSide = () => {
    const order = ['bottom', 'left', 'top', 'right'] as const;
    const next = order[(order.indexOf(bars.wbToolDock) + 1) % order.length];
    bars.update({ followThemeLayout: false, wbToolDock: next });
  };

  const selectTool = (tool: Tool) => {
    s.set({
      tool,
      selectedIds: [],
      ...(BRUSHES.includes(tool as BrushType) ? { activeBrush: tool as BrushType } : {}),
    });
  };

  const selectShape = (shape: ShapeType) => {
    s.set({ tool: shape, activeShape: shape, selectedIds: [] });
  };

  const setZoom = (delta: number) => {
    const zoom = Math.min(5, Math.max(0.2, s.camera.zoom * delta));
    const cx = window.innerWidth / 2;
    const cy = window.innerHeight / 2;
    const wx = (cx - s.camera.x) / s.camera.zoom;
    const wy = (cy - s.camera.y) / s.camera.zoom;
    s.set({ camera: { zoom, x: cx - wx * zoom, y: cy - wy * zoom } });
  };

  const insertTable = () => {
    const rows = Math.max(1, Math.min(10, tableRows));
    const cols = Math.max(1, Math.min(10, tableCols));
    const id = s.addElement({
      id: crypto.randomUUID(),
      type: 'table',
      x: (window.innerWidth / 2 - s.camera.x) / s.camera.zoom - cols * 57,
      y: (window.innerHeight / 2 - s.camera.y) / s.camera.zoom - rows * 22,
      width: cols * 115,
      height: rows * 44,
      tableData: Array.from({ length: rows }, () => new Array(cols).fill('')),
      color: s.color,
      strokeWidth: s.strokeWidth,
    });
    s.set({ insertModal: 'none', selectedIds: [id], tool: 'cursor' });
  };

  const insertChart = (chartType: 'bar' | 'pie' | 'line' | 'donut' | 'scatter') => {
    const id = s.addElement({
      id: crypto.randomUUID(),
      type: 'chart',
      chartType,
      chartData: { labels: ['A', 'B', 'C', 'D'], values: [42, 68, 53, 81] },
      x: (window.innerWidth / 2 - s.camera.x) / s.camera.zoom - 180,
      y: (window.innerHeight / 2 - s.camera.y) / s.camera.zoom - 120,
      width: 360,
      height: 240,
      text: `${chartType[0].toUpperCase()}${chartType.slice(1)} Chart`,
      color: s.color,
      strokeWidth: s.strokeWidth,
    });
    s.set({ insertModal: 'none', selectedIds: [id], tool: 'cursor' });
  };

  const ShapeIcon = ({ shape }: { shape: ShapeType }) => {
    if (shape === 'circle') return <Circle size={16} />;
    if (shape === 'diamond') return <Diamond size={16} />;
    if (shape === 'triangle') return <Triangle size={16} />;
    if (shape === 'arrow') return <ArrowRight size={16} />;
    if (shape === 'star') return <Star size={16} />;
    if (shape === 'frame') return <Frame size={16} />;
    return <Square size={16} />;
  };

  const toolItems: { label: string; tool: Tool; icon: React.ReactNode; shortcut?: string }[] = [
    { label: 'Select', tool: 'cursor', icon: <MousePointer2 size={16} />, shortcut: s.shortcuts.cursor?.key },
    { label: 'Pan', tool: 'pan', icon: <Hand size={16} />, shortcut: 'Space' },
    { label: 'Pen', tool: 'pen', icon: <PenTool size={16} />, shortcut: s.shortcuts.pen?.key },
    { label: 'Highlighter', tool: 'highlighter', icon: <Highlighter size={16} />, shortcut: s.shortcuts.highlighter?.key },
    { label: 'Eraser', tool: 'eraser', icon: <Eraser size={16} />, shortcut: s.shortcuts.eraser?.key },
    { label: 'Text', tool: 'text', icon: <Type size={16} />, shortcut: s.shortcuts.text?.key },
    { label: 'Sticky note', tool: 'sticky', icon: <StickyNote size={16} />, shortcut: s.shortcuts.sticky?.key },
    { label: 'Frame', tool: 'frame', icon: <Frame size={16} /> },
    { label: 'Fill', tool: 'fill', icon: <PaintBucket size={16} />, shortcut: s.shortcuts.fill?.key },
    { label: 'Eyedropper', tool: 'eyedropper', icon: <Pipette size={16} />, shortcut: s.shortcuts.eyedropper?.key },
  ];

  return (
    <>
      <div className={`fixed top-2.5 left-1/2 -translate-x-1/2 z-20 max-w-[96vw] overflow-x-auto flex items-center ${bars.densityPad} ${st.wbDock} ${bars.fontClass} border backdrop-blur-xl`}>
        <div className="flex items-center gap-2 pr-2 border-r border-current/10">
          <div className={`w-7 h-7 border ${st.wbPill} flex items-center justify-center`}>
            <Compass size={15} className={st.wbAccent} />
          </div>
          <input value={s.boardTitle} onChange={(e) => s.set({ boardTitle: e.target.value })} aria-label="Canvas title" className="w-20 sm:w-28 bg-transparent outline-none text-xs font-semibold" />
        </div>

        <StudioPowerControls
          autoTidy={autoTidy}
          onToggleAutoTidy={onToggleAutoTidy}
          onFocusFrame={(frame) => s.set({ camera: { x: -frame.x * s.camera.zoom, y: -frame.y * s.camera.zoom, zoom: s.camera.zoom } })}
        />

        <div className="flex items-center gap-1 pl-2 border-l border-current/10">
          <TipBtn placement="bottom" label={dockSide === 'left' ? 'Move toolbar to bottom' : 'Move toolbar to left'} onClick={toggleDockSide} className={`p-1.5 rounded-lg ${st.wbBtn}`}>
            {dockSide === 'left' ? <PanelBottom size={15} /> : <PanelLeft size={15} />}
          </TipBtn>
          <TipBtn label="Saved canvases" placement="bottom" shortcut={s.shortcuts.gallery?.key} onClick={() => s.set({ galleryOpen: true })} className={`p-1.5 rounded-lg ${st.wbBtn}`}><FolderKanban size={15} /></TipBtn>
          <TipBtn label="Layers" placement="bottom" shortcut={s.shortcuts.layers?.key} onClick={() => s.set({ layersOpen: !s.layersOpen })} className={`p-1.5 rounded-lg ${st.wbBtn}`}><Layers size={15} /></TipBtn>
          <TipBtn label="AI copilot" placement="bottom" shortcut={s.shortcuts.ai?.key} onClick={() => s.set({ aiOpen: !s.aiOpen })} className={`p-1.5 rounded-lg ${st.wbBtn}`}><Sparkles size={15} /></TipBtn>
          <TipBtn label="Keyboard shortcuts" placement="bottom" onClick={() => s.set({ shortcutsOpen: true })} className={`p-1.5 rounded-lg ${st.wbBtn}`}><Keyboard size={15} /></TipBtn>
          <div className={`flex items-center p-0.5 border ${st.wbPill}`} title="Switch Studio UI Theme">
            <select
              aria-label="Interface Theme"
              title="Switch NLE / Creative Suite Theme"
              value={themeId}
              onChange={(e) => setThemeId(e.target.value as StudioThemeId)}
              className="px-1.5 py-0.5 bg-transparent text-[10px] font-medium outline-none cursor-pointer"
            >
              {STUDIO_THEME_LIST.map((t) => (
                <option key={t.id} value={t.id} className="bg-[#18181b] text-white">
                  {t.label}
                </option>
              ))}
            </select>
          </div>
          <TipBtn placement="bottom" label="Customize bars & layout" onClick={() => setCustomizeOpen(true)} className={`px-2 py-1 ${st.wbBtn} text-[10px] font-medium`}>
            Bars
          </TipBtn>
          {onSwitchToStudio && (
            <TipBtn label="Open video studio" placement="bottom" onClick={onSwitchToStudio} className={`ml-1 ${st.primaryBtn} text-[11px]`}>
              <span className="flex items-center gap-1"><Video size={14} /> Studio</span>
            </TipBtn>
          )}
        </div>
      </div>

      {dockSide === 'left' && (
        <div className={`fixed ${bars.wbToolDock === 'right' ? 'right-3' : 'left-3'} top-1/2 -translate-y-1/2 z-20 flex flex-col ${bars.densityPad} ${st.wbDock} ${bars.fontClass} border backdrop-blur-xl`}>
          {toolItems.map((it) => (
            <TipBtn key={it.tool} label={it.label} shortcut={it.shortcut} placement="right" onClick={() => selectTool(it.tool)} className={`p-2 rounded-lg transition-all ${s.tool === it.tool ? st.wbActive : st.wbBtn}`}>
              {it.icon}
            </TipBtn>
          ))}
          <div className={`my-1 border-t ${th.border}`} />
          <div className="grid grid-cols-2 gap-1">
            {SHAPES.map((shape) => (
              <TipBtn key={shape} label={shape[0].toUpperCase() + shape.slice(1)} onClick={() => selectShape(shape)} placement="right" className={`p-1.5 rounded-lg ${s.tool === shape ? st.wbActive : st.wbBtn}`}>
                <ShapeIcon shape={shape} />
              </TipBtn>
            ))}
          </div>
        </div>
      )}

      <div className={`fixed ${bars.wbToolDock === 'top' ? 'top-14' : 'bottom-3'} left-1/2 -translate-x-1/2 z-20 max-w-[96vw] overflow-x-auto flex items-center ${bars.densityPad} ${st.wbDock} ${bars.fontClass} border backdrop-blur-xl`}>
        {dockSide === 'bottom' && (
          <>
            {toolItems.map((it) => (
              <TipBtn key={it.tool} label={it.label} shortcut={it.shortcut} onClick={() => selectTool(it.tool)} className={`p-1.5 rounded-lg transition-all ${s.tool === it.tool ? st.wbActive : st.wbBtn}`}>
                {it.icon}
              </TipBtn>
            ))}
            <div className={`h-5 border-l ${th.border}`} />
            {SHAPES.map((shape) => (
              <TipBtn key={shape} label={shape[0].toUpperCase() + shape.slice(1)} onClick={() => selectShape(shape)} className={`p-1.5 rounded-lg ${s.tool === shape ? st.wbActive : st.wbBtn}`}>
                <ShapeIcon shape={shape} />
              </TipBtn>
            ))}
            <div className={`h-5 border-l ${th.border}`} />
          </>
        )}

        <TipBtn label="Undo" onClick={s.undo} className={`p-1.5 rounded-lg ${st.wbBtn}`}><Undo2 size={15} /></TipBtn>
        <TipBtn label="Redo" onClick={s.redo} className={`p-1.5 rounded-lg ${st.wbBtn}`}><Redo2 size={15} /></TipBtn>
        <div className={`h-5 border-l ${th.border}`} />
        <input type="color" value={s.color} onChange={(e) => s.set({ color: e.target.value })} aria-label="Ink color" className="w-6 h-6 rounded cursor-pointer bg-transparent" />
        <input type="range" min={1} max={24} value={s.strokeWidth} onChange={(e) => s.set({ strokeWidth: Number(e.target.value) })} title="Stroke width" className="w-16 accent-[#d97757]" />
        <div className={`h-5 border-l ${th.border}`} />

        <div className="flex items-center gap-1" title={`Canvas Background (${s.shortcuts.paper?.key || 'Alt+B'})`}>
          {PAPER_SWATCHES.map((sw) => (
            <button key={sw.id} onClick={() => s.set({ paper: sw.id })} title={`${sw.label} (${s.shortcuts.paper?.key || 'Alt+B'})`} style={{ backgroundColor: sw.bg }} className={`w-4 h-4 rounded-full border ${s.paper === sw.id ? 'ring-2 ring-sky-400 border-white' : 'border-stone-400/50'}`} />
          ))}
        </div>

        <div className={`h-5 border-l ${th.border}`} />
        <TipBtn label="Zoom out" onClick={() => setZoom(0.8)} className={`p-1.5 rounded-lg ${st.wbBtn}`}><Minus size={14} /></TipBtn>
        <button onClick={() => s.set({ camera: { x: 0, y: 0, zoom: 1 } })} className="w-10 text-center text-[10px] font-mono">{Math.round(s.camera.zoom * 100)}%</button>
        <TipBtn label="Zoom in" onClick={() => setZoom(1.25)} className={`p-1.5 rounded-lg ${st.wbBtn}`}><Plus size={14} /></TipBtn>
        <TipBtn label="Cycle grid" onClick={s.cycleGrid} className={`p-1.5 rounded-lg ${st.wbBtn}`}><Grid3X3 size={14} /></TipBtn>
        <TipBtn label="Snap to grid" shortcut={s.shortcuts.snap?.key} onClick={() => s.set({ snapToGrid: !s.snapToGrid })} className={`p-1.5 rounded-lg transition-colors ${s.snapToGrid ? st.wbActive : st.wbBtn}`}><Magnet size={14} /></TipBtn>
        <TipBtn label="Insert table" onClick={() => s.set({ insertModal: 'table' })} className={`px-1.5 py-1 rounded-lg ${st.wbBtn} text-[11px]`}>Table</TipBtn>
        <TipBtn label="Insert chart" onClick={() => s.set({ insertModal: 'chart' })} className={`px-1.5 py-1 rounded-lg ${st.wbBtn} text-[11px]`}>Chart</TipBtn>
      </div>

      {s.insertModal !== 'none' && (
        <div onClick={() => s.set({ insertModal: 'none' })} className="fixed inset-0 z-40 flex items-center justify-center bg-black/25 backdrop-blur-sm">
          <div onClick={(e) => e.stopPropagation()} className={`w-80 p-4 ${st.wbDock} border`}>
            {s.insertModal === 'table' ? (
              <>
                <div className="font-semibold text-sm mb-3">Insert table</div>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <label>Rows<input type="number" min={1} max={10} value={tableRows} onChange={(e) => setTableRows(Number(e.target.value))} className={`mt-1 w-full px-2 py-1.5 rounded-lg border ${th.border} ${th.card}`} /></label>
                  <label>Columns<input type="number" min={1} max={10} value={tableCols} onChange={(e) => setTableCols(Number(e.target.value))} className={`mt-1 w-full px-2 py-1.5 rounded-lg border ${th.border} ${th.card}`} /></label>
                </div>
                <button onClick={insertTable} className="mt-4 w-full py-2 rounded-xl ${st.wbActive} text-xs font-medium">Insert table</button>
              </>
            ) : (
              <>
                <div className="font-semibold text-sm mb-3">Insert chart</div>
                <div className="grid grid-cols-2 gap-2">
                  {(['bar', 'pie', 'line', 'donut', 'scatter'] as const).map((chart) => (
                    <button key={chart} onClick={() => insertChart(chart)} className={`py-2 rounded-xl border ${th.border} ${th.card} hover:border-[#d97757] text-xs capitalize`}>{chart}</button>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}
      <CustomizeBarsModal open={customizeOpen} onClose={() => setCustomizeOpen(false)} context="whiteboard" />
    </>
  );
};
