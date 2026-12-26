import React, { useState } from 'react';
import {
  ArrowRight, Circle, Diamond, Eraser, FolderKanban,
  Grid3X3, Highlighter, Keyboard, Layers, Minus, MousePointer2,
  PaintBucket, PenTool, Plus, Redo2, Sparkles, Square, Star,
  Pipette, StickyNote, Triangle, Type, Undo2, Video
} from 'lucide-react';
import { UI_THEMES, useBoardStore, type BrushType, type ShapeType, type Tool } from '../store/useBoardStore';
import { StudioPowerControls } from './StudioPowerControls';
import { TipBtn } from './TipBtn';

const BRUSHES: BrushType[] = ['pen', 'calligraphy', 'chalk', 'highlighter'];
const SHAPES: ShapeType[] = ['rect', 'circle', 'diamond', 'triangle', 'arrow', 'star'];

export const WhiteboardToolbar: React.FC<{
  autoTidy: boolean;
  onToggleAutoTidy: () => void;
  onSwitchToStudio?: () => void;
}> = ({ autoTidy, onToggleAutoTidy, onSwitchToStudio }) => {
  const s = useBoardStore();
  const th = UI_THEMES[s.paper];
  const [tableRows, setTableRows] = useState(3);
  const [tableCols, setTableCols] = useState(3);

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
      chartData: {
        labels: ['A', 'B', 'C', 'D'],
        values: [42, 68, 53, 81],
      },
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

  const ToolButton: React.FC<{ label: string; tool: Tool; icon: React.ReactNode; shortcut?: string }> = ({ label, tool, icon, shortcut }) => (
    <TipBtn
      label={label}
      shortcut={shortcut}
      placement="right"
      onClick={() => selectTool(tool)}
      className={`p-2 rounded-lg transition-all ${s.tool === tool ? 'bg-[#d97757] text-white shadow-md' : `${th.text} hover:bg-[#d97757]/10`}`}
    >
      {icon}
    </TipBtn>
  );

  const ShapeIcon = ({ shape }: { shape: ShapeType }) => {
    if (shape === 'circle') return <Circle size={17} />;
    if (shape === 'diamond') return <Diamond size={17} />;
    if (shape === 'triangle') return <Triangle size={17} />;
    if (shape === 'arrow') return <ArrowRight size={17} />;
    if (shape === 'star') return <Star size={17} />;
    return <Square size={17} />;
  };

  return (
    <>
      <div className={`fixed top-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 px-2 py-1.5 ${th.panel} ${th.text} border ${th.border} rounded-2xl backdrop-blur-xl`}>
        <div className="flex items-center gap-2 pr-2 border-r border-current/10">
          <div className="w-7 h-7 rounded-lg bg-[#d97757] text-white flex items-center justify-center font-bold text-xs">WB</div>
          <input
            value={s.boardTitle}
            onChange={(e) => s.set({ boardTitle: e.target.value })}
            aria-label="Canvas title"
            className="w-28 bg-transparent outline-none text-xs font-semibold"
          />
        </div>
        <StudioPowerControls
          autoTidy={autoTidy}
          onToggleAutoTidy={onToggleAutoTidy}
          onFocusFrame={(frame) => s.set({ camera: { x: -frame.x * s.camera.zoom, y: -frame.y * s.camera.zoom, zoom: s.camera.zoom } })}
        />
        <div className="flex items-center gap-1 pl-2 border-l border-current/10">
          <TipBtn label="Saved canvases" shortcut={s.shortcuts.gallery?.key} onClick={() => s.set({ galleryOpen: true })} className={`p-1.5 rounded-lg hover:bg-[#d97757]/10 ${th.text}`}>
            <FolderKanban size={15} />
          </TipBtn>
          <TipBtn label="Layers" shortcut={s.shortcuts.layers?.key} onClick={() => s.set({ layersOpen: !s.layersOpen })} className={`p-1.5 rounded-lg hover:bg-[#d97757]/10 ${th.text}`}>
            <Layers size={15} />
          </TipBtn>
          <TipBtn label="AI copilot" shortcut={s.shortcuts.ai?.key} onClick={() => s.set({ aiOpen: !s.aiOpen })} className={`p-1.5 rounded-lg hover:bg-[#d97757]/10 ${th.text}`}>
            <Sparkles size={15} />
          </TipBtn>
          <TipBtn label="Keyboard shortcuts" onClick={() => s.set({ shortcutsOpen: true })} className={`p-1.5 rounded-lg hover:bg-[#d97757]/10 ${th.text}`}>
            <Keyboard size={15} />
          </TipBtn>
          {onSwitchToStudio && (
            <TipBtn label="Open video studio" onClick={onSwitchToStudio} className="ml-1 px-2.5 py-1.5 rounded-lg bg-[#d97757] text-white text-[11px] font-medium">
              <span className="flex items-center gap-1"><Video size={14} /> Studio</span>
            </TipBtn>
          )}
        </div>
      </div>

      <div className={`fixed left-3 top-1/2 -translate-y-1/2 z-20 flex flex-col gap-1 p-1.5 ${th.panel} ${th.text} border ${th.border} rounded-2xl backdrop-blur-xl`}>
        <ToolButton label="Select" tool="cursor" shortcut={s.shortcuts.cursor?.key} icon={<MousePointer2 size={17} />} />
        <ToolButton label="Pen" tool="pen" shortcut={s.shortcuts.pen?.key} icon={<PenTool size={17} />} />
        <ToolButton label="Highlighter" tool="highlighter" shortcut={s.shortcuts.highlighter?.key} icon={<Highlighter size={17} />} />
        <ToolButton label="Eraser" tool="eraser" shortcut={s.shortcuts.eraser?.key} icon={<Eraser size={17} />} />
        <ToolButton label="Text" tool="text" shortcut={s.shortcuts.text?.key} icon={<Type size={17} />} />
        <ToolButton label="Sticky note" tool="sticky" shortcut={s.shortcuts.sticky?.key} icon={<StickyNote size={17} />} />
        <ToolButton label="Fill" tool="fill" shortcut={s.shortcuts.fill?.key} icon={<PaintBucket size={17} />} />
        <ToolButton label="Eyedropper" tool="eyedropper" shortcut={s.shortcuts.eyedropper?.key} icon={<Pipette size={17} />} />
        <div className={`my-1 border-t ${th.border}`} />
        <div className="grid grid-cols-2 gap-1">
          {SHAPES.map((shape) => (
            <TipBtn
              key={shape}
              label={shape[0].toUpperCase() + shape.slice(1)}
              onClick={() => selectShape(shape)}
              placement="right"
              className={`p-1.5 rounded-lg ${s.tool === shape ? 'bg-[#d97757] text-white' : `hover:bg-[#d97757]/10 ${th.text}`}`}
            >
              <ShapeIcon shape={shape} />
            </TipBtn>
          ))}
        </div>
      </div>

      <div className={`fixed bottom-4 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 px-2.5 py-2 ${th.panel} ${th.text} border ${th.border} rounded-2xl backdrop-blur-xl`}>
        <TipBtn label="Undo" onClick={s.undo} className={`p-1.5 rounded-lg hover:bg-[#d97757]/10 ${th.text}`}><Undo2 size={15} /></TipBtn>
        <TipBtn label="Redo" onClick={s.redo} className={`p-1.5 rounded-lg hover:bg-[#d97757]/10 ${th.text}`}><Redo2 size={15} /></TipBtn>
        <div className={`h-5 border-l ${th.border}`} />
        <input
          type="color"
          value={s.color}
          onChange={(e) => s.set({ color: e.target.value })}
          aria-label="Ink color"
          className="w-7 h-7 rounded-lg cursor-pointer bg-transparent"
        />
        <label className="flex items-center gap-1.5 text-[10px]">
          <span className={th.muted}>Stroke</span>
          <input type="range" min={1} max={24} value={s.strokeWidth} onChange={(e) => s.set({ strokeWidth: Number(e.target.value) })} className="w-20 accent-[#d97757]" />
        </label>
        <div className={`h-5 border-l ${th.border}`} />
        <TipBtn label="Zoom out" onClick={() => setZoom(0.8)} className={`p-1.5 rounded-lg hover:bg-[#d97757]/10 ${th.text}`}><Minus size={15} /></TipBtn>
        <button onClick={() => s.set({ camera: { x: 0, y: 0, zoom: 1 } })} className="w-12 text-center text-[10px] font-mono">{Math.round(s.camera.zoom * 100)}%</button>
        <TipBtn label="Zoom in" onClick={() => setZoom(1.25)} className={`p-1.5 rounded-lg hover:bg-[#d97757]/10 ${th.text}`}><Plus size={15} /></TipBtn>
        <div className={`h-5 border-l ${th.border}`} />
        <TipBtn label="Cycle grid" onClick={s.cycleGrid} className={`p-1.5 rounded-lg hover:bg-[#d97757]/10 ${th.text}`}><Grid3X3 size={15} /></TipBtn>
        <TipBtn label="Insert table" onClick={() => s.set({ insertModal: 'table' })} className={`px-2 py-1.5 rounded-lg hover:bg-[#d97757]/10 ${th.text} text-[11px]`}>Table</TipBtn>
        <TipBtn label="Insert chart" onClick={() => s.set({ insertModal: 'chart' })} className={`px-2 py-1.5 rounded-lg hover:bg-[#d97757]/10 ${th.text} text-[11px]`}>Chart</TipBtn>
      </div>

      {s.insertModal !== 'none' && (
        <div onClick={() => s.set({ insertModal: 'none' })} className="fixed inset-0 z-40 flex items-center justify-center bg-black/25 backdrop-blur-sm">
          <div onClick={(e) => e.stopPropagation()} className={`w-80 p-4 ${th.panel} ${th.text} border ${th.border} rounded-2xl`}>
            {s.insertModal === 'table' ? (
              <>
                <div className="font-semibold text-sm mb-3">Insert table</div>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <label>Rows<input type="number" min={1} max={10} value={tableRows} onChange={(e) => setTableRows(Number(e.target.value))} className={`mt-1 w-full px-2 py-1.5 rounded-lg border ${th.border} ${th.card}`} /></label>
                  <label>Columns<input type="number" min={1} max={10} value={tableCols} onChange={(e) => setTableCols(Number(e.target.value))} className={`mt-1 w-full px-2 py-1.5 rounded-lg border ${th.border} ${th.card}`} /></label>
                </div>
                <button onClick={insertTable} className="mt-4 w-full py-2 rounded-xl bg-[#d97757] text-white text-xs font-medium">Insert table</button>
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
    </>
  );
};
