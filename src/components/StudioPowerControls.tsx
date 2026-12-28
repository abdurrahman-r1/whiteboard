import React, { useState, useEffect } from 'react';
import {
  Group, Ungroup, Wand2, Presentation, FileDown, Download,
  AlignCenterHorizontal, FlipHorizontal2, FlipVertical2, Save
} from 'lucide-react';
import { exportCanvasesToMultiPagePDF, type PresentationFrame } from '../utils/studioFeatures';
import { getBounds, renderElements } from '../utils/render';
import { PresentationOverlay } from './PresentationOverlay';
import { useBoardStore } from '../store/useBoardStore';

export const StudioPowerControls: React.FC<{
  autoTidy: boolean;
  onToggleAutoTidy: () => void;
  onFocusFrame?: (f: PresentationFrame) => void;
}> = ({ autoTidy, onToggleAutoTidy, onFocusFrame }) => {
  const s = useBoardStore();
  const [presenting, setPresenting] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<any>(null);

  useEffect(() => {
    const handler = (e: Event) => { e.preventDefault(); setInstallPrompt(e); };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'g') {
        e.preventDefault();
        e.shiftKey ? s.ungroupSelected() : s.groupSelected();
      } else if (e.altKey && e.key.toLowerCase() === 't') {
        e.preventDefault();
        onToggleAutoTidy();
      } else if (e.altKey && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        setPresenting((p) => !p);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [s, onToggleAutoTidy]);

  const alignCenterSelection = () => {
    if (s.selectedIds.length < 2) return;
    const picked = s.elements.filter((el) => s.selectedIds.includes(el.id));
    const avgX = picked.reduce((acc, el) => acc + el.x + (el.width || 0) / 2, 0) / picked.length;
    s.commitHistory();
    s.set({
      elements: s.elements.map((el) =>
        s.selectedIds.includes(el.id) ? { ...el, x: avgX - (el.width || 0) / 2 } : el
      ),
    });
  };

  const exportSceneJSON = () => {
    const payload = JSON.stringify({ title: s.boardTitle, elements: s.elements, layers: s.layers }, null, 2);
    const url = URL.createObjectURL(new Blob([payload], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = (s.boardTitle || 'whiteboard').toLowerCase().replace(/\s+/g, '-') + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const boardFrames: PresentationFrame[] = s.elements
    .filter((el) => el.type === 'frame')
    .map((el, idx) => {
      const b = getBounds(el);
      return {
        id: el.id,
        title: el.text || `Frame ${idx + 1}`,
        x: b.x,
        y: b.y,
        width: Math.max(120, b.w),
        height: Math.max(90, b.h),
      };
    });

  const handleFocusFrame = (f: PresentationFrame) => {
    if (onFocusFrame) {
      onFocusFrame(f);
      return;
    }
    const zoom = Math.min(Math.max(Math.min((window.innerWidth - 120) / f.width, (window.innerHeight - 140) / f.height), 0.2), 2.5);
    s.set({
      camera: {
        zoom,
        x: (window.innerWidth - f.width * zoom) / 2 - f.x * zoom,
        y: (window.innerHeight - f.height * zoom) / 2 - f.y * zoom,
      },
    });
  };

  const handleExportPDF = () => {
    if (boardFrames.length > 0) {
      const pages = boardFrames.map((f) => {
        const off = document.createElement('canvas');
        off.width = Math.round(f.width * 2);
        off.height = Math.round(f.height * 2);
        const ctx = off.getContext('2d');
        if (ctx) {
          renderElements(
            ctx,
            s.elements,
            s.layers,
            { x: -f.x * 2, y: -f.y * 2, zoom: 2 },
            s.gridType,
            s.paper,
            [],
            null,
            [],
            null,
            null,
            null,
            null,
            null,
            () => {}
          );
        }
        return { canvas: off, title: f.title };
      });
      exportCanvasesToMultiPagePDF(pages, (s.boardTitle || 'whiteboard') + '.pdf');
      return;
    }
    const canvases = Array.from(document.querySelectorAll('canvas'));
    if (!canvases.length) return;
    exportCanvasesToMultiPagePDF(
      canvases.map((canvas, idx) => ({ canvas, title: 'Page ' + (idx + 1) })),
      (s.boardTitle || 'whiteboard') + '.pdf'
    );
  };

  const handleInstallPWA = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    setInstallPrompt(null);
  };

  const presentationSlides: PresentationFrame[] = boardFrames.length
    ? boardFrames
    : [{ id: 'main', title: s.boardTitle || 'Canvas', x: 0, y: 0, width: window.innerWidth, height: window.innerHeight }];

  return (
    <>
      <div className="flex items-center gap-1 text-xs">
        <button onClick={() => s.groupSelected()} title="Group Selected (Ctrl+G)" className="p-1.5 rounded hover:bg-stone-500/15"><Group className="w-3.5 h-3.5" /></button>
        <button onClick={() => s.ungroupSelected()} title="Ungroup Selected (Ctrl+Shift+G)" className="p-1.5 rounded hover:bg-stone-500/15"><Ungroup className="w-3.5 h-3.5" /></button>
        <button onClick={alignCenterSelection} title="Align Selected Center" className="p-1.5 rounded hover:bg-stone-500/15"><AlignCenterHorizontal className="w-3.5 h-3.5" /></button>
        <button onClick={() => s.flipSelected('x')} title="Flip Horizontal" className="p-1.5 rounded hover:bg-stone-500/15"><FlipHorizontal2 className="w-3.5 h-3.5" /></button>
        <button onClick={() => s.flipSelected('y')} title="Flip Vertical" className="p-1.5 rounded hover:bg-stone-500/15"><FlipVertical2 className="w-3.5 h-3.5" /></button>
        <button onClick={onToggleAutoTidy} title="Online Backprop Auto-Tidy Shapes (Alt+T)" className={autoTidy ? 'px-2 py-1 rounded bg-[#d97757]/20 text-[#d97757] ring-1 ring-[#d97757]/40 flex items-center gap-1' : 'px-2 py-1 rounded hover:bg-stone-500/15 flex items-center gap-1'}>
          <Wand2 className="w-3.5 h-3.5" /><span className="hidden xl:inline">Auto-Tidy</span>
        </button>
        <button onClick={() => setPresenting(true)} title={boardFrames.length ? `Present ${boardFrames.length} Frames (Alt+P)` : 'Present Mode (Alt+P)'} className="px-2 py-1 rounded hover:bg-stone-500/15 flex items-center gap-1">
          <Presentation className="w-3.5 h-3.5" /><span className="hidden lg:inline">{boardFrames.length ? `Present (${boardFrames.length})` : 'Present'}</span>
        </button>
        <button onClick={exportSceneJSON} title="Save File As (.json)" className="p-1.5 rounded hover:bg-stone-500/15"><Save className="w-3.5 h-3.5" /></button>
        <button onClick={handleExportPDF} title={boardFrames.length ? `Export ${boardFrames.length} Frames as PDF` : 'Export PDF'} className="px-2 py-1 rounded hover:bg-stone-500/15 flex items-center gap-1">
          <FileDown className="w-3.5 h-3.5" /><span className="hidden md:inline">PDF</span>
        </button>
        {installPrompt && (
          <button onClick={handleInstallPWA} title="Install App" className="px-2 py-1 rounded bg-[#d97757]/20 text-[#d97757] flex items-center gap-1">
            <Download className="w-3.5 h-3.5" /><span>Install</span>
          </button>
        )}
      </div>

      {presenting && (
        <PresentationOverlay frames={presentationSlides} onClose={() => setPresenting(false)} onFocusFrame={handleFocusFrame} />
      )}
    </>
  );
};
