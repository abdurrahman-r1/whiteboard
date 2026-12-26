import React, { useState, useEffect } from 'react';
import {
  Group, Ungroup, Wand2, Presentation, FileDown, Download,
  PlusSquare, AlignCenterHorizontal, FlipHorizontal2, FileCode2
} from 'lucide-react';
import { exportCanvasesToMultiPagePDF, type PresentationFrame } from '../utils/studioFeatures';
import { PresentationOverlay } from './PresentationOverlay';
import { useBoardStore } from '../store/useBoardStore';

interface CapturedSlide extends PresentationFrame {
  snapshot?: HTMLCanvasElement;
}

export const StudioPowerControls: React.FC<{
  onGroup?: () => void;
  onUngroup?: () => void;
  autoTidy: boolean;
  onToggleAutoTidy: () => void;
  onFocusFrame?: (f: PresentationFrame) => void;
}> = ({ onGroup, onUngroup, autoTidy, onToggleAutoTidy, onFocusFrame = () => {} }) => {
  const [presenting, setPresenting] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<any>(null);
  const [slides, setSlides] = useState<CapturedSlide[]>([]);

  useEffect(() => {
    const handler = (e: Event) => { e.preventDefault(); setInstallPrompt(e); };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'g') {
        e.preventDefault();
        e.shiftKey ? onUngroup?.() : onGroup?.();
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
  }, [onGroup, onUngroup, onToggleAutoTidy]);

  const captureSlide = () => {
    const st: any = useBoardStore.getState();
    const zoom = st.zoom || 1;
    const pan = st.pan || { x: 0, y: 0 };
    const srcCanvas = document.querySelector('canvas');
    let snap: HTMLCanvasElement | undefined;
    if (srcCanvas) {
      snap = document.createElement('canvas');
      snap.width = srcCanvas.width;
      snap.height = srcCanvas.height;
      snap.getContext('2d')?.drawImage(srcCanvas, 0, 0);
    }
    const next: CapturedSlide = {
      id: 'slide-' + Date.now(),
      title: 'Slide ' + (slides.length + 1),
      x: -pan.x / zoom,
      y: -pan.y / zoom,
      width: window.innerWidth / zoom,
      height: window.innerHeight / zoom,
      snapshot: snap,
    };
    setSlides((prev) => [...prev, next]);
  };

  const alignCenterSelection = () => {
    const st: any = useBoardStore.getState();
    const sel: string[] = st.selectedIds || (st.selectedId ? [st.selectedId] : []);
    if (sel.length < 2 || !st.elements) return;
    const picked = st.elements.filter((el: any) => sel.includes(el.id));
    const avgX = picked.reduce((acc: number, el: any) => acc + (el.x || 0) + (el.width || 0) / 2, 0) / picked.length;
    useBoardStore.setState({
      elements: st.elements.map((el: any) =>
        sel.includes(el.id) ? { ...el, x: avgX - (el.width || 0) / 2 } : el
      ),
    } as any);
  };

  const flipSelectionHorizontal = () => {
    const st: any = useBoardStore.getState();
    const sel: string[] = st.selectedIds || (st.selectedId ? [st.selectedId] : []);
    if (!sel.length || !st.elements) return;
    useBoardStore.setState({
      elements: st.elements.map((el: any) =>
        sel.includes(el.id) ? { ...el, flipX: !el.flipX } : el
      ),
    } as any);
  };

  const exportSceneJSON = () => {
    const st: any = useBoardStore.getState();
    const payload = JSON.stringify({ elements: st.elements || [], layers: st.layers || [], slides }, null, 2);
    const url = URL.createObjectURL(new Blob([payload], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'whiteboard-studio-scene.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleExportPDF = () => {
    if (slides.some((s) => s.snapshot)) {
      exportCanvasesToMultiPagePDF(
        slides.filter((s) => s.snapshot).map((s) => ({ canvas: s.snapshot!, title: s.title })),
        'whiteboard-presentation.pdf'
      );
      return;
    }
    const canvases = Array.from(document.querySelectorAll('canvas'));
    if (!canvases.length) return;
    exportCanvasesToMultiPagePDF(
      canvases.map((canvas, idx) => ({ canvas, title: 'Page ' + (idx + 1) })),
      'whiteboard-studio-export.pdf'
    );
  };

  const handleInstallPWA = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    setInstallPrompt(null);
  };

  const activeFrames: PresentationFrame[] = slides.length
    ? slides
    : [{ id: 'default-1', title: 'Main Canvas', x: 0, y: 0, width: window.innerWidth, height: window.innerHeight }];

  return (
    <>
      <div className="flex items-center gap-1 text-xs">
        <button onClick={onGroup} title="Group Selected (Ctrl+G)" className="p-1.5 rounded hover:bg-stone-500/15"><Group className="w-3.5 h-3.5" /></button>
        <button onClick={onUngroup} title="Ungroup Selected (Ctrl+Shift+G)" className="p-1.5 rounded hover:bg-stone-500/15"><Ungroup className="w-3.5 h-3.5" /></button>
        <button onClick={alignCenterSelection} title="Align Selected Center" className="p-1.5 rounded hover:bg-stone-500/15"><AlignCenterHorizontal className="w-3.5 h-3.5" /></button>
        <button onClick={flipSelectionHorizontal} title="Flip Horizontal" className="p-1.5 rounded hover:bg-stone-500/15"><FlipHorizontal2 className="w-3.5 h-3.5" /></button>
        <button onClick={onToggleAutoTidy} title="Freehand Auto-Tidy Shapes (Alt+T)" className={autoTidy ? 'px-2 py-1 rounded bg-slate-600/25 text-slate-200 ring-1 ring-slate-400/40 flex items-center gap-1' : 'px-2 py-1 rounded hover:bg-stone-500/15 flex items-center gap-1'}>
          <Wand2 className="w-3.5 h-3.5" /><span className="hidden xl:inline">Auto-Tidy</span>
        </button>
        <button onClick={captureSlide} title="Capture Viewport as Presentation Frame" className="px-2 py-1 rounded hover:bg-stone-500/15 flex items-center gap-1">
          <PlusSquare className="w-3.5 h-3.5" /><span className="hidden lg:inline">+Frame{slides.length ? ` (${slides.length})` : ''}</span>
        </button>
        <button onClick={() => setPresenting(true)} title="Presentation Frames Mode (Alt+P)" className="px-2 py-1 rounded hover:bg-stone-500/15 flex items-center gap-1">
          <Presentation className="w-3.5 h-3.5" /><span className="hidden lg:inline">Present</span>
        </button>
        <button onClick={exportSceneJSON} title="Export Scene JSON Backup" className="p-1.5 rounded hover:bg-stone-500/15"><FileCode2 className="w-3.5 h-3.5" /></button>
        <button onClick={handleExportPDF} title="Export Multi-Page High-DPI PDF" className="px-2 py-1 rounded hover:bg-stone-500/15 flex items-center gap-1">
          <FileDown className="w-3.5 h-3.5" /><span className="hidden md:inline">PDF</span>
        </button>
        {installPrompt && (
          <button onClick={handleInstallPWA} title="Install Whiteboard Studio App" className="px-2 py-1 rounded bg-slate-700/40 hover:bg-slate-700/60 flex items-center gap-1">
            <Download className="w-3.5 h-3.5" /><span>Install</span>
          </button>
        )}
      </div>

      {presenting && (
        <PresentationOverlay frames={activeFrames} onClose={() => setPresenting(false)} onFocusFrame={onFocusFrame} />
      )}
    </>
  );
};
