import React, { useState, useEffect } from 'react';
import {
  Group, Ungroup, Wand2, Presentation, FileDown, Download,
  AlignCenterHorizontal, FlipHorizontal2, FlipVertical2, Save
} from 'lucide-react';
import { exportCanvasesToMultiPagePDF, type PresentationFrame } from '../utils/studioFeatures';
import { PresentationOverlay } from './PresentationOverlay';
import { useBoardStore } from '../store/useBoardStore';

export const StudioPowerControls: React.FC<{
  autoTidy: boolean;
  onToggleAutoTidy: () => void;
  onFocusFrame?: (f: PresentationFrame) => void;
}> = ({ autoTidy, onToggleAutoTidy, onFocusFrame = () => {} }) => {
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

  const handleExportPDF = () => {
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

  const defaultFrames: PresentationFrame[] = [
    { id: 'main', title: s.boardTitle || 'Canvas', x: 0, y: 0, width: window.innerWidth, height: window.innerHeight },
  ];

  return (
    <>
      <div className="flex items-center gap-1 text-xs">
        <button onClick={() => s.groupSelected()} title="Group Selected (Ctrl+G)" className="p-1.5 rounded hover:bg-stone-500/15"><Group className="w-3.5 h-3.5" /></button>
        <button onClick={() => s.ungroupSelected()} title="Ungroup Selected (Ctrl+Shift+G)" className="p-1.5 rounded hover:bg-stone-500/15"><Ungroup className="w-3.5 h-3.5" /></button>
        <button onClick={alignCenterSelection} title="Align Selected Center" className="p-1.5 rounded hover:bg-stone-500/15"><AlignCenterHorizontal className="w-3.5 h-3.5" /></button>
        <button onClick={() => s.flipSelected('x')} title="Flip Horizontal" className="p-1.5 rounded hover:bg-stone-500/15"><FlipHorizontal2 className="w-3.5 h-3.5" /></button>
        <button onClick={() => s.flipSelected('y')} title="Flip Vertical" className="p-1.5 rounded hover:bg-stone-500/15"><FlipVertical2 className="w-3.5 h-3.5" /></button>
        <button onClick={onToggleAutoTidy} title="Freehand Auto-Tidy Shapes (Alt+T)" className={autoTidy ? 'px-2 py-1 rounded bg-[#d97757]/20 text-[#d97757] ring-1 ring-[#d97757]/40 flex items-center gap-1' : 'px-2 py-1 rounded hover:bg-stone-500/15 flex items-center gap-1'}>
          <Wand2 className="w-3.5 h-3.5" /><span className="hidden xl:inline">Auto-Tidy</span>
        </button>
        <button onClick={() => setPresenting(true)} title="Present Mode (Alt+P)" className="px-2 py-1 rounded hover:bg-stone-500/15 flex items-center gap-1">
          <Presentation className="w-3.5 h-3.5" /><span className="hidden lg:inline">Present</span>
        </button>
        <button onClick={exportSceneJSON} title="Save File As (.json)" className="p-1.5 rounded hover:bg-stone-500/15"><Save className="w-3.5 h-3.5" /></button>
        <button onClick={handleExportPDF} title="Export PDF" className="px-2 py-1 rounded hover:bg-stone-500/15 flex items-center gap-1">
          <FileDown className="w-3.5 h-3.5" /><span className="hidden md:inline">PDF</span>
        </button>
        {installPrompt && (
          <button onClick={handleInstallPWA} title="Install App" className="px-2 py-1 rounded bg-[#d97757]/20 text-[#d97757] flex items-center gap-1">
            <Download className="w-3.5 h-3.5" /><span>Install</span>
          </button>
        )}
      </div>

      {presenting && (
        <PresentationOverlay frames={defaultFrames} onClose={() => setPresenting(false)} onFocusFrame={onFocusFrame} />
      )}
    </>
  );
};
