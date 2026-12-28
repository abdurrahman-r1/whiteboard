import React, { useEffect, useMemo, useState } from 'react';
import { Command, Search } from 'lucide-react';
import { useBoardStore } from '../store/useBoardStore';
import { exportToSvg } from '../utils/render';
import { useStudioTheme } from '../ui/studioThemes';

export const CommandPalette: React.FC<{
  mode: 'studio' | 'whiteboard';
  onSwitchMode: (next: 'studio' | 'whiteboard') => void;
}> = ({ mode, onSwitchMode }) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [selectedIdx, setSelectedIdx] = useState(0);
  const { theme, setThemeId } = useStudioTheme();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((v) => !v);
        setQuery('');
        setSelectedIdx(0);
      } else if (e.key === 'Escape' && open) {
        e.preventDefault();
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const commands = useMemo(() => {
    const wb = useBoardStore.getState();
    return [
      { id: 'th-prec', label: 'Theme: Switch to Precision Dark', group: 'Appearance', run: () => setThemeId('resolve') },
      { id: 'th-mod', label: 'Theme: Switch to Modern Glass', group: 'Appearance', run: () => setThemeId('capcut') },
      { id: 'sw-mode', label: mode === 'whiteboard' ? 'Workspace: Switch to OpenReel Video Studio' : 'Workspace: Switch to Infinite Whiteboard', group: 'Navigation', run: () => onSwitchMode(mode === 'whiteboard' ? 'studio' : 'whiteboard') },
      { id: 'wb-bg', label: 'Whiteboard: Cycle Background Colour', group: 'Whiteboard', run: () => { onSwitchMode('whiteboard'); wb.cyclePaper(); } },
      { id: 'wb-grid', label: 'Whiteboard: Cycle Grid Mode', group: 'Whiteboard', run: () => { onSwitchMode('whiteboard'); wb.cycleGrid(); } },
      { id: 'wb-snap', label: 'Whiteboard: Toggle Snap to Grid (X)', group: 'Whiteboard', run: () => { onSwitchMode('whiteboard'); wb.set({ snapToGrid: !wb.snapToGrid }); } },
      { id: 'wb-tbl', label: 'Whiteboard: Insert Table', group: 'Whiteboard', run: () => { onSwitchMode('whiteboard'); wb.set({ insertModal: 'table' }); } },
      { id: 'wb-cht', label: 'Whiteboard: Insert Chart', group: 'Whiteboard', run: () => { onSwitchMode('whiteboard'); wb.set({ insertModal: 'chart' }); } },
      { id: 'wb-keys', label: 'Whiteboard: Open Keyboard Shortcuts', group: 'Whiteboard', run: () => { onSwitchMode('whiteboard'); wb.set({ shortcutsOpen: true }); } },
      { id: 'wb-ai', label: 'Whiteboard: Toggle AI Copilot', group: 'Whiteboard', run: () => { onSwitchMode('whiteboard'); wb.set({ aiOpen: !wb.aiOpen }); } },
      { id: 'wb-tidy', label: 'Whiteboard: Auto-Arrange Elements to Grid', group: 'Whiteboard', run: () => {
        onSwitchMode('whiteboard');
        const cols = Math.max(2, Math.ceil(Math.sqrt(wb.elements.length)));
        wb.commitHistory();
        wb.updateElements((el) => {
          const idx = wb.elements.findIndex((x) => x.id === el.id);
          if (idx < 0) return el;
          return { ...el, x: 120 + (idx % cols) * 240, y: 120 + Math.floor(idx / cols) * 190 };
        });
      } },
      { id: 'wb-laser', label: 'Whiteboard: Laser Pointer Tool (L)', group: 'Whiteboard', run: () => { onSwitchMode('whiteboard'); wb.set({ tool: 'laser', selectedIds: [] }); } },
      { id: 'wb-grp', label: 'Whiteboard: Group Selected Elements (Ctrl+G)', group: 'Whiteboard', run: () => { onSwitchMode('whiteboard'); wb.groupSelected(); } },
      { id: 'wb-ungrp', label: 'Whiteboard: Ungroup Selected Elements (Ctrl+Shift+G)', group: 'Whiteboard', run: () => { onSwitchMode('whiteboard'); wb.ungroupSelected(); } },
      { id: 'wb-clear', label: 'Whiteboard: Clear Canvas', group: 'Whiteboard', run: () => { onSwitchMode('whiteboard'); wb.clearBoard(); } },
      { id: 'wb-dup', label: 'Whiteboard: Duplicate Selected (Ctrl+D)', group: 'Whiteboard', run: () => { onSwitchMode('whiteboard'); wb.duplicateSelected(); } },
      { id: 'wb-rot', label: 'Whiteboard: Rotate Selected +90°', group: 'Whiteboard', run: () => { onSwitchMode('whiteboard'); wb.rotateSelected(90); } },
      { id: 'wb-flipx', label: 'Whiteboard: Flip Selected Horizontal', group: 'Whiteboard', run: () => { onSwitchMode('whiteboard'); wb.flipSelected('x'); } },
      { id: 'wb-flipy', label: 'Whiteboard: Flip Selected Vertical', group: 'Whiteboard', run: () => { onSwitchMode('whiteboard'); wb.flipSelected('y'); } },
      { id: 'wb-minimap', label: 'Whiteboard: Toggle Minimap (M)', group: 'Whiteboard', run: () => { onSwitchMode('whiteboard'); wb.set({ minimapOpen: !wb.minimapOpen }); } },
      { id: 'wb-reset-zoom', label: 'Whiteboard: Reset Camera Zoom (100%)', group: 'Whiteboard', run: () => { onSwitchMode('whiteboard'); wb.set({ camera: { x: 0, y: 0, zoom: 1 } }); } },
      { id: 'wb-layers', label: 'Whiteboard: Toggle Layers Drawer', group: 'Whiteboard', run: () => { onSwitchMode('whiteboard'); wb.set({ layersOpen: !wb.layersOpen }); } },
      { id: 'wb-gallery', label: 'Whiteboard: Open Saved Canvases Gallery', group: 'Whiteboard', run: () => { onSwitchMode('whiteboard'); wb.set({ galleryOpen: true }); } },
      { id: 'wb-zoom-fit', label: 'Whiteboard: Zoom to Fit All Elements (Shift+1)', group: 'Whiteboard', run: () => {
        onSwitchMode('whiteboard');
        const vis = new Set(wb.layers.filter((l) => l.visible).map((l) => l.id));
        const els = wb.elements.filter((e) => vis.has(e.layerId));
        if (!els.length) { wb.set({ camera: { x: 0, y: 0, zoom: 1 } }); return; }
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        for (const e of els) {
          if (e.points && e.points.length) {
            for (const [px, py] of e.points) {
              if (px < minX) minX = px; if (px > maxX) maxX = px;
              if (py < minY) minY = py; if (py > maxY) maxY = py;
            }
          } else {
            const w = e.width || 80, h = e.height || 40;
            if (e.x < minX) minX = e.x; if (e.x + w > maxX) maxX = e.x + w;
            if (e.y < minY) minY = e.y; if (e.y + h > maxY) maxY = e.y + h;
          }
        }
        const pad = 120;
        const zoom = Math.min(2.5, Math.max(0.2, Math.min(window.innerWidth / Math.max(1, maxX - minX + pad * 2), window.innerHeight / Math.max(1, maxY - minY + pad * 2))));
        wb.set({ camera: { zoom, x: window.innerWidth / 2 - ((minX + maxX) / 2) * zoom, y: window.innerHeight / 2 - ((minY + maxY) / 2) * zoom } });
      } },
      { id: 'wb-sel-all', label: 'Whiteboard: Select All Visible Elements (Ctrl+A)', group: 'Whiteboard', run: () => {
        onSwitchMode('whiteboard');
        const vis = new Set(wb.layers.filter((l) => l.visible).map((l) => l.id));
        wb.set({ tool: 'cursor', selectedIds: wb.elements.filter((el) => vis.has(el.layerId)).map((el) => el.id) });
      } },
      { id: 'st-theme-toggle', label: 'Appearance: Toggle Precision / Modern Theme', group: 'Appearance', run: () => {
        const cur = localStorage.getItem('openreel-studio-theme-v1');
        setThemeId(cur === 'capcut' ? 'resolve' : 'capcut');
      } },
      { id: 'wb-export-json', label: 'Whiteboard: Save Project Backup (.json)', group: 'Whiteboard', run: () => {
        onSwitchMode('whiteboard');
        const a = document.createElement('a');
        a.download = `whiteboard-${Date.now()}.json`;
        a.href = URL.createObjectURL(new Blob([JSON.stringify({ layers: wb.layers, elements: wb.elements, paper: wb.paper })], { type: 'application/json' }));
        a.click();
      } },
      { id: 'wb-export-svg', label: 'Whiteboard: Export Vector SVG', group: 'Whiteboard', run: () => {
        onSwitchMode('whiteboard');
        const a = document.createElement('a');
        a.download = `whiteboard-${Date.now()}.svg`;
        a.href = URL.createObjectURL(new Blob([exportToSvg(wb.elements, wb.layers, wb.paper)], { type: 'image/svg+xml' }));
        a.click();
      } },
      { id: 'wb-export-png', label: 'Whiteboard: Export Canvas as PNG', group: 'Whiteboard', run: () => {
        onSwitchMode('whiteboard');
        setTimeout(() => {
          const c = document.getElementById('board-canvas') as HTMLCanvasElement | null;
          if (!c) return;
          const a = document.createElement('a');
          a.download = `whiteboard-${Date.now()}.png`;
          a.href = c.toDataURL('image/png');
          a.click();
        }, 80);
      } },
    ];
  }, [mode, onSwitchMode, setThemeId]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter((c) => c.label.toLowerCase().includes(q) || c.group.toLowerCase().includes(q));
  }, [commands, query]);

  if (!open) return null;

  return (
    <div onClick={() => setOpen(false)} className="fixed inset-0 z-[110] bg-black/45 backdrop-blur-xs flex items-start justify-center pt-24 p-4">
      <div onClick={(e) => e.stopPropagation()} className={`w-full max-w-lg ${theme.wbDock} border overflow-hidden shadow-2xl`}>
        <div className={`px-3 py-2.5 border-b ${theme.border} flex items-center gap-2`}>
          <Search className={`w-4 h-4 ${theme.accentText}`} />
          <input
            autoFocus
            value={query}
            onChange={(e) => { setQuery(e.target.value); setSelectedIdx(0); }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') { e.preventDefault(); setSelectedIdx((i) => Math.min(filtered.length - 1, i + 1)); }
              else if (e.key === 'ArrowUp') { e.preventDefault(); setSelectedIdx((i) => Math.max(0, i - 1)); }
              else if (e.key === 'Enter' && filtered[selectedIdx]) {
                e.preventDefault();
                filtered[selectedIdx].run();
                setOpen(false);
              }
            }}
            placeholder="Type a command, theme, or workspace action…"
            className="flex-1 bg-transparent outline-none text-xs text-zinc-100 placeholder:text-zinc-500"
          />
          <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/10 text-zinc-400">ESC</kbd>
        </div>
        <div className="max-h-72 overflow-y-auto py-1">
          {filtered.length === 0 ? (
            <div className="px-4 py-6 text-center text-xs text-zinc-500">No matching commands</div>
          ) : (
            filtered.map((cmd, idx) => (
              <button
                key={cmd.id}
                onMouseEnter={() => setSelectedIdx(idx)}
                onClick={() => { cmd.run(); setOpen(false); }}
                className={`w-full px-3.5 py-2 text-left flex items-center justify-between text-xs transition-colors ${
                  idx === selectedIdx ? 'bg-white/10 text-white' : 'text-zinc-300 hover:bg-white/[0.05]'
                }`}
              >
                <span className="flex items-center gap-2">
                  <Command className={`w-3.5 h-3.5 ${idx === selectedIdx ? theme.accentText : 'text-zinc-500'}`} />
                  <span>{cmd.label}</span>
                </span>
                <span className="text-[10px] font-mono text-zinc-500">{cmd.group}</span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
