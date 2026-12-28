import { getStrokeBackpropNet } from "../utils/bayesianNeuralEngine";
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useStudioTheme } from '../ui/studioThemes';
import { UI_THEMES, useBoardStore, type BrushType, type ShapeType, type Tool } from '../store/useBoardStore';
import { compressImage, erasePointsAt, exportToSvg, findFillTarget, FONT_STACKS, getBounds, getTransformHandles, hitTest, renderElements, renderLatexToImage, resizeElement, moveElement } from '../utils/render';
import { AICopilot } from './AICopilot';
import { CanvasGallery } from './CanvasGallery';
import { LayersPanel } from './LayersPanel';
import { ShortcutsModal } from './ShortcutsModal';
import { WhiteboardToolbar } from './WhiteboardToolbar';
import { CanvasMinimap } from './CanvasMinimap';
import { saveMediaBlob } from '../io/mediaStorageDB';
import { createInitialProject, loadProjectSnapshot, saveProjectSnapshot } from '../core/projectStore';

const SHAPES: ShapeType[] = ['rect', 'circle', 'diamond', 'triangle', 'arrow', 'star', 'frame'];
const BRUSHES: BrushType[] = ['pen', 'calligraphy', 'chalk', 'highlighter'];

type HoverEdge = { id: string; kind: 'row-top' | 'row-bottom' | 'col-left' | 'col-right'; index: number; hx: number; hy: number };

export const Canvas: React.FC<{ onSwitchToStudio?: () => void }> = ({ onSwitchToStudio }) => {
  React.useEffect(() => {
    const unsub = useBoardStore.subscribe((state: any, prev: any) => {
      if (state.selectedId && state.selectedId !== prev?.selectedId && state.elements) {
        const hit = state.elements.find((e: any) => e.id === state.selectedId);
        if (hit?.groupId && Array.isArray(state.selectedIds)) {
          const grouped = state.elements.filter((e: any) => e.groupId === hit.groupId).map((e: any) => e.id);
          if (grouped.length > 1 && grouped.length !== state.selectedIds.length) {
            useBoardStore.setState({ selectedIds: grouped } as any);
          }
        }
      }

    });
    return () => unsub();
  }, []);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const textAreaRef = useRef<HTMLTextAreaElement | null>(null);
  const s = useBoardStore();
  const th = UI_THEMES[s.paper];
  const { theme: st } = useStudioTheme();

  const [mode, setMode] = useState<'none' | 'draw' | 'pan' | 'drag' | 'resize' | 'rotate' | 'marquee' | 'erase'>('none');
  const [resizeHandle, setResizeHandle] = useState<string>('se');
  const [space, setSpace] = useState(false);
  const chordRef = useRef<{ key: string; ts: number } | null>(null);
  const [activeChordHud, setActiveChordHud] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [lastPt, setLastPt] = useState({ x: 0, y: 0 });
  const [touchMid, setTouchMid] = useState<{ x: number; y: number; dist: number } | null>(null);
  const [marquee, setMarquee] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [laser, setLaser] = useState<{ x: number; y: number; t: number }[]>([]);
  const [eraserPos, setEraserPos] = useState<{ x: number; y: number } | null>(null);
  const [hoverEdge, setHoverEdge] = useState<HoverEdge | null>(null);
  const [hoverChartTitleId, setHoverChartTitleId] = useState<string | null>(null);
  const [guides, setGuides] = useState<{ x?: number; y?: number }>({});
  const [snapPorts, setSnapPorts] = useState<{ x: number; y: number; active?: boolean; elId?: string }[]>([]);
  const [ctxMenu, setCtxMenu] = useState<{ x: number; y: number; wx: number; wy: number; targetId?: string; tableId?: string; r?: number; c?: number } | null>(null);
  const [autoTidy, setAutoTidy] = useState(true);

  const camRef = useRef(s.camera);
  camRef.current = s.camera;

  const snap = (v: number, force = false) => (s.snapToGrid || force ? Math.round(v / 28) * 28 : v);

  const toggleAutoTidy = () => {
    setAutoTidy((enabled) => {
      (window as Window & { __autoTidyEnabled?: boolean }).__autoTidyEnabled = !enabled;
      return !enabled;
    });
  };

  const draw = useCallback(() => {
    const c = canvasRef.current;
    if (!c) return;
    c.width = window.innerWidth;
    c.height = window.innerHeight;
    const ctx = c.getContext('2d');
    if (ctx) {
      renderElements(
        ctx, s.elements, s.layers, s.camera, s.gridType, s.paper,
        s.selectedIds, marquee, laser, s.editingTextId, s.editingCell,
        hoverEdge, hoverChartTitleId, s.editingChartTitleId, draw, guides, snapPorts
      );
    }
  }, [s.elements, s.layers, s.camera, s.gridType, s.paper, s.selectedIds, marquee, laser, s.editingTextId, s.editingCell, hoverEdge, hoverChartTitleId, s.editingChartTitleId, guides, snapPorts]);

  useEffect(() => { draw(); }, [draw]);
  useEffect(() => { if (s.editingTextId) requestAnimationFrame(() => textAreaRef.current?.focus()); }, [s.editingTextId]);

  useEffect(() => {
    if (!laser.length) return;
    const id = requestAnimationFrame(() => {
      const now = performance.now();
      setLaser((pts) => pts.filter((p) => now - p.t < 1200));
    });
    return () => cancelAnimationFrame(id);
  }, [laser]);

  const zoomToFit = useCallback(() => {
    const st = useBoardStore.getState();
    const vis = new Set(st.layers.filter((l) => l.visible).map((l) => l.id));
    const els = st.elements.filter((e) => vis.has(e.layerId));
    if (!els.length) { st.set({ camera: { x: 0, y: 0, zoom: 1 } }); return; }
    let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const el of els) {
      const b = getBounds(el);
      if (b.x < x0) x0 = b.x; if (b.y < y0) y0 = b.y;
      if (b.x + b.w > x1) x1 = b.x + b.w; if (b.y + b.h > y1) y1 = b.y + b.h;
    }
    const [bw, bh] = [Math.max(60, x1 - x0), Math.max(60, y1 - y0)];
    const zoom = Math.min(Math.max(Math.min((window.innerWidth - 140) / bw, (window.innerHeight - 160) / bh), 0.2), 2);
    st.set({ camera: { zoom, x: (window.innerWidth - bw * zoom) / 2 - x0 * zoom, y: (window.innerHeight - bh * zoom) / 2 - y0 * zoom } });
  }, []);

  const sendFrameToOpenReel = useCallback(async (frameEl: ReturnType<typeof useBoardStore.getState>['elements'][number]) => {
    const b = getBounds(frameEl);
    const [w, h] = [Math.max(320, Math.round(b.w * 2)), Math.max(180, Math.round(b.h * 2))];
    const off = document.createElement('canvas');
    off.width = w;
    off.height = h;
    const ctx = off.getContext('2d');
    if (!ctx) return;

    // Render elements inside frame onto transparent canvas for crisp NLE overlay
    const st = useBoardStore.getState();
    const insideEls = st.elements.filter((el) => {
      if (el.id === frameEl.id || el.type === 'frame') return false;
      const eb = getBounds(el);
      const [ecx, ecy] = [eb.x + eb.w / 2, eb.y + eb.h / 2];
      return ecx >= b.x && ecx <= b.x + b.w && ecy >= b.y && ecy <= b.y + b.h;
    });
    renderElements(
      ctx, insideEls, st.layers,
      { x: -b.x * 2, y: -b.y * 2, zoom: 2 },
      'none', st.paper, [], null, [], null, null, null, null, null, () => {}
    );
    // Clear solid paper background so overlay composites transparently over video
    const img = ctx.getImageData(0, 0, w, h);
    const [bgR, bgG, bgB] = [img.data[0], img.data[1], img.data[2]];
    for (let i = 0; i < img.data.length; i += 4) {
      if (Math.abs(img.data[i] - bgR) < 6 && Math.abs(img.data[i + 1] - bgG) < 6 && Math.abs(img.data[i + 2] - bgB) < 6) {
        img.data[i + 3] = 0;
      }
    }
    ctx.putImageData(img, 0, 0);

    const blob = await new Promise<Blob | null>((res) => off.toBlob(res, 'image/png'));
    if (!blob) return;
    const mediaId = 'wb-frame-' + Date.now();
    await saveMediaBlob(mediaId, blob);
    const objectUrl = URL.createObjectURL(blob);

    const proj = loadProjectSnapshot() || createInitialProject();
    const tlId = proj.activeTimelineId || proj.timelines[0].id;
    const newMedia = {
      id: mediaId,
      name: (frameEl.text || 'Whiteboard Frame') + '.png',
      type: 'image' as const,
      binId: 'bin-root',
      path: 'whiteboard://frame',
      channels: 0,
      sampleRate: 48000,
      timecodeStart: '00:00:00:00',
      codec: 'PNG-RGBA',
      colorSpace: 'Rec.709',
      metadata: { source: 'whiteboard' },
      colorLabel: 'amber',
      durationFrames: 120,
      frameRate: proj.settings.frameRate,
      width: w,
      height: h,
      hasAudio: false,
      objectUrl,
      proxyUrl: undefined,
      waveform: [],
      markers: [],
      rating: 5 as const,
      flag: 'pick' as const,
      tags: ['whiteboard', 'overlay'],
    };
    const newClip = {
      id: 'wb-clip-' + Date.now(),
      mediaId,
      timelineStart: 0,
      sourceIn: 0,
      sourceOut: 120,
      speed: 1,
      speedCurve: [],
      retimeMode: 'nearest' as const,
      transform: { x: 0, y: 0, scaleX: 1, scaleY: 1, rotation: 0, cropLeft: 0, cropRight: 0, cropTop: 0, cropBottom: 0 },
      opacity: 1,
      blendMode: 'normal' as const,
      volumeDb: 0,
      pan: 0,
      pitchSemitones: 0,
      effects: [],
      keyframes: [],
      gradeId: null,
      linkedClipId: null,
      titleText: frameEl.text || 'Whiteboard Overlay',
    };
    const updatedProj = {
      ...proj,
      media: [...proj.media, newMedia],
      timelines: proj.timelines.map((tl) =>
        tl.id !== tlId
          ? tl
          : {
              ...tl,
              tracks: tl.tracks.map((tr) =>
                tr.id === 'v2' ? { ...tr, clips: [...tr.clips, newClip] } : tr
              ),
            }
      ),
    };
    saveProjectSnapshot(updatedProj);
    onSwitchToStudio?.();
  }, [onSwitchToStudio]);

  const mutateTable = (tableId: string, action: 'row-above' | 'row-below' | 'col-left' | 'col-right' | 'del-row' | 'del-col', r: number, c: number) => {
    s.updateElements((el) => {
      if (el.id !== tableId || !el.tableData) return el;
      let rows = el.tableData.map((row) => [...row]);
      const cols = rows[0]?.length || 3;
      if (action === 'row-above') rows.splice(r, 0, new Array(cols).fill(''));
      else if (action === 'row-below') rows.splice(r + 1, 0, new Array(cols).fill(''));
      else if (action === 'col-left') rows = rows.map((row) => { const copy = [...row]; copy.splice(c, 0, ''); return copy; });
      else if (action === 'col-right') rows = rows.map((row) => { const copy = [...row]; copy.splice(c + 1, 0, ''); return copy; });
      else if (action === 'del-row' && rows.length > 1) rows.splice(r, 1);
      else if (action === 'del-col' && cols > 1) rows = rows.map((row) => { const copy = [...row]; copy.splice(c, 1); return copy; });
      return { ...el, tableData: rows, width: rows[0].length * 115, height: rows.length * 44 };
    });
    setCtxMenu(null);
    setHoverEdge(null);
  };

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const st = useBoardStore.getState();
      const tag = (e.target as HTMLElement)?.tagName;
      if (st.shortcutsOpen || tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key === 'Escape') {
        e.preventDefault();
        st.set({ tool: 'cursor', selectedIds: [], editingTextId: null, editingCell: null, editingChartTitleId: null, insertModal: 'none' });
        setCtxMenu(null);
        return;
      }

      if (st.editingChartTitleId) {
        const cid = st.editingChartTitleId;
        if (e.key === 'Enter') { e.preventDefault(); st.set({ editingChartTitleId: null, selectedIds: [cid], tool: 'cursor' }); }
        else if (e.key === 'Backspace') { e.preventDefault(); st.updateElements((el) => (el.id === cid ? { ...el, text: (el.text || '').slice(0, -1) } : el)); }
        else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); st.updateElements((el) => (el.id === cid ? { ...el, text: (el.text || '') + e.key } : el)); }
        return;
      }

      if (st.editingCell) {
        const { id, r, c } = st.editingCell;
        const rows = st.elements.find((el) => el.id === id)?.tableData || [['']];
        const [rCount, cCount] = [rows.length, rows[0]?.length || 3];
        if (e.key === 'Tab' || e.key === 'Enter') {
          e.preventDefault();
          const nextC = (c + 1) % cCount;
          st.set({ editingCell: { id, r: nextC === 0 ? (r + 1) % rCount : r, c: nextC } });
        } else if (e.key === 'Backspace') {
          e.preventDefault();
          st.updateElements((el) => {
            if (el.id !== id || !el.tableData) return el;
            const copy = el.tableData.map((row) => [...row]);
            copy[r][c] = (copy[r][c] || '').slice(0, -1);
            return { ...el, tableData: copy };
          });
        } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
          e.preventDefault();
          st.updateElements((el) => {
            if (el.id !== id || !el.tableData) return el;
            const copy = el.tableData.map((row) => [...row]);
            copy[r][c] = (copy[r][c] || '') + e.key;
            return { ...el, tableData: copy };
          });
        }
        return;
      }

      const k = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); e.shiftKey ? st.redo() : st.undo(); }
      else if ((e.ctrlKey || e.metaKey) && k === 'y') { e.preventDefault(); st.redo(); }
      else if ((e.ctrlKey || e.metaKey) && k === 'd') { e.preventDefault(); st.duplicateSelected(); }
      else if (!e.ctrlKey && !e.metaKey && !e.altKey && k === 'm') { e.preventDefault(); st.set({ minimapOpen: !st.minimapOpen }); }
      else if ((e.ctrlKey || e.metaKey) && k === 'a') {
        e.preventDefault();
        const vis = new Set(st.layers.filter((l) => l.visible).map((l) => l.id));
        st.set({ tool: 'cursor', selectedIds: st.elements.filter((el) => vis.has(el.layerId)).map((el) => el.id) });
      }
      else if ((e.ctrlKey || e.metaKey) && (k === 'c' || k === 'x') && st.selectedIds.length) {
        e.preventDefault();
        navigator.clipboard?.writeText('wb:' + JSON.stringify(st.elements.filter((el) => st.selectedIds.includes(el.id))))
          .then(() => { if (k === 'x') st.removeElements(st.selectedIds); });
      }
      else if (e.key.startsWith('Arrow') && st.selectedIds.length) {
        e.preventDefault();
        const n = e.shiftKey ? 10 : 1;
        const dx = e.key === 'ArrowLeft' ? -n : e.key === 'ArrowRight' ? n : 0;
        const dy = e.key === 'ArrowUp' ? -n : e.key === 'ArrowDown' ? n : 0;
        st.updateElements((el) => (st.selectedIds.includes(el.id) ? moveElement(el, dx, dy) : el));
      }
      else if ((e.key === '[' || e.key === ']') && st.selectedIds.length) {
        const picked = st.elements.filter((el) => st.selectedIds.includes(el.id));
        const rest = st.elements.filter((el) => !st.selectedIds.includes(el.id));
        st.set({ elements: e.key === ']' ? [...rest, ...picked] : [...picked, ...rest] });
      }
      else if ((e.ctrlKey || e.metaKey) && ['=', '+', '-', '0'].includes(k)) {
        e.preventDefault();
        const c = st.camera;
        const zoom = k === '0' ? 1 : Math.min(5, Math.max(0.2, c.zoom * (k === '-' ? 0.8 : 1.25)));
        const [mx, my] = [window.innerWidth / 2, window.innerHeight / 2];
        st.set({ camera: { ...c, zoom, x: mx - ((mx - c.x) / c.zoom) * zoom, y: my - ((my - c.y) / c.zoom) * zoom } });
      }
      else if (e.shiftKey && e.code === 'Digit1') { e.preventDefault(); zoomToFit(); }
      else if ((e.key === 'Delete' || e.key === 'Backspace') && st.selectedIds.length) { e.preventDefault(); st.removeElements(st.selectedIds); }
      else if (e.code === 'Space' && !e.repeat) setSpace(true);
      else if (!['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) {
        const mods = [e.ctrlKey || e.metaKey ? 'ctrl' : '', e.altKey ? 'alt' : '', e.shiftKey ? 'shift' : ''].filter(Boolean);
        const combo = [...mods, k].join('+');
        const now = performance.now();
        const prevChord = chordRef.current && now - chordRef.current.ts < 850 ? chordRef.current.key : null;
        const seqCombo = prevChord && !mods.length ? `${prevChord}>${k}` : null;
        let match = seqCombo
          ? Object.entries(st.shortcuts).find(([, cfg]) => cfg.enabled && cfg.key.toLowerCase().replace(/\s+/g, '') === seqCombo)
          : undefined;
        if (match) {
          chordRef.current = null;
          setActiveChordHud(null);
        } else {
          const isPrefix = !mods.length && Object.values(st.shortcuts).some((cfg) => cfg.enabled && cfg.key.toLowerCase().replace(/\s+/g, '').startsWith(`${k}>`));
          if (isPrefix) {
            chordRef.current = { key: k, ts: now };
            setActiveChordHud(k.toUpperCase());
            setTimeout(() => setActiveChordHud((cur) => (cur === k.toUpperCase() ? null : cur)), 900);
            e.preventDefault();
            return;
          }
          chordRef.current = null;
          setActiveChordHud(null);
          match = Object.entries(st.shortcuts).find(([, cfg]) => cfg.enabled && cfg.key.toLowerCase().replace(/\s+/g, '') === combo);
        }
        if (!match) return;
        e.preventDefault();
        const id = match[0];
        if (id === 'snap') st.set({ snapToGrid: !st.snapToGrid });
        else if (id === 'grid') st.cycleGrid();
        else if (id === 'paper') st.cyclePaper();
        else if (id === 'layers') st.set({ layersOpen: !st.layersOpen });
        else if (id === 'ai') st.set({ aiOpen: !st.aiOpen });
        else if (id === 'gallery') st.set({ galleryOpen: !st.galleryOpen });
        else if (id === 'video') onSwitchToStudio?.();
        else if (id === 'rotateCw') st.rotateSelected(90);
        else if (id === 'rotateCcw') st.rotateSelected(-90);
        else if (id === 'flipH') st.flipSelected('x');
        else if (id === 'flipV') st.flipSelected('y');
        else if (id === 'table') st.set({ insertModal: st.insertModal === 'table' ? 'none' : 'table' });
        else if (id === 'chart') st.set({ insertModal: st.insertModal === 'chart' ? 'none' : 'chart' });
        else if (id === 'titleBig') st.applyTextPreset('big');
        else if (id === 'titleMed') st.applyTextPreset('medium');
        else if (id === 'textBody') st.applyTextPreset('body');
        else if (id === 'undo') st.undo();
        else if (id === 'redo') st.redo();
        else if (id === 'clear') st.clearBoard();
        else if (id === 'saveJson') {
          const a = document.createElement('a');
          a.download = `whiteboard-${Date.now()}.json`;
          a.href = URL.createObjectURL(new Blob([JSON.stringify({ layers: st.layers, elements: st.elements, paper: st.paper })], { type: 'application/json' }));
          a.click();
        } else if (id === 'openJson') document.getElementById('open-json-input')?.click();
        else if (id === 'exportPng') {
          const c = document.getElementById('board-canvas') as HTMLCanvasElement | null;
          if (c) { const a = document.createElement('a'); a.download = `whiteboard-${Date.now()}.png`; a.href = c.toDataURL('image/png'); a.click(); }
        } else if (id === 'exportSvg') {
          const a = document.createElement('a');
          a.download = `whiteboard-${Date.now()}.svg`;
          a.href = URL.createObjectURL(new Blob([exportToSvg(st.elements, st.layers, st.paper)], { type: 'image/svg+xml' }));
          a.click();
        } else {
          const t = id as Tool;
          st.set({ tool: t, selectedIds: [], ...(BRUSHES.includes(t as BrushType) ? { activeBrush: t as BrushType } : {}) });
        }
      }
    };
    const up = (e: KeyboardEvent) => { if (e.code === 'Space') setSpace(false); };
    const onPaste = (e: ClipboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      const st = useBoardStore.getState();
      const [cx, cy] = [(window.innerWidth / 2 - st.camera.x) / st.camera.zoom, (window.innerHeight / 2 - st.camera.y) / st.camera.zoom];
      const file = Array.from(e.clipboardData?.items || []).find((i) => i.type.startsWith('image/'))?.getAsFile();
      if (file) {
        compressImage(file, (src, width, height) => {
          const id = st.addElement({ id: crypto.randomUUID(), type: 'image', x: cx - width / 2, y: cy - height / 2, width, height, src, color: st.color, strokeWidth: st.strokeWidth });
          st.set({ selectedIds: [id], tool: 'cursor' });
        });
        return;
      }
      const clipText = e.clipboardData?.getData('text')?.trim();
      if (!clipText) return;
      if (clipText.startsWith('wb:')) {
        try {
          const ids = (JSON.parse(clipText.slice(3)) as typeof st.elements).map((el) => st.addElement({ ...moveElement(el, 24, 24), id: crypto.randomUUID() }));
          st.set({ selectedIds: ids, tool: 'cursor' });
          return;
        } catch {}
      }
      const isLatex = /^\$\$[\s\S]+\$\$$/.test(clipText) || /^\$[^\n]+\$$/.test(clipText) || /\\(frac|sqrt|sum|int|alpha|beta|gamma|theta|pi|infty|cdot|times|left|right|begin|end|vec|hat|bar|partial|nabla|lim|log|sin|cos|tan|matrix|pmatrix|bmatrix)/.test(clipText);
      const addPlain = () => {
        const id = st.addElement({ id: crypto.randomUUID(), type: 'text', x: cx - 80, y: cy, text: clipText, font: st.font, fontSize: st.fontSize, letterSpacing: st.letterSpacing, lineHeight: st.lineHeight, align: st.align, bold: st.bold, italic: st.italic, underline: st.underline, color: st.color, strokeWidth: st.strokeWidth });
        st.set({ selectedIds: [id], tool: 'cursor' });
      };
      if (isLatex) {
        renderLatexToImage(clipText, st.color, (src, width, height) => {
          const id = st.addElement({ id: crypto.randomUUID(), type: 'math', x: cx - width / 2, y: cy - height / 2, width, height, text: clipText, src, color: st.color, strokeWidth: st.strokeWidth });
          st.set({ selectedIds: [id], tool: 'cursor' });
        }, addPlain);
      } else addPlain();
    };
    window.addEventListener('keydown', down); window.addEventListener('keyup', up); window.addEventListener('paste', onPaste);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('paste', onPaste); };
  }, [zoomToFit]);

  useEffect(() => {
    const cEl = canvasRef.current;
    if (!cEl) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const c = camRef.current;
      const zoom = Math.min(Math.max(c.zoom * Math.exp(-e.deltaY * (e.ctrlKey ? 0.015 : 0.002)), 0.2), 5);
      const [wx, wy] = [(e.clientX - c.x) / c.zoom, (e.clientY - c.y) / c.zoom];
      useBoardStore.getState().set({ camera: { zoom, x: e.clientX - wx * zoom, y: e.clientY - wy * zoom } });
    };
    cEl.addEventListener('wheel', onWheel, { passive: false });
    return () => cEl.removeEventListener('wheel', onWheel);
  }, []);
  const toWorld = (cx: number, cy: number) => ({ x: (cx - s.camera.x) / s.camera.zoom, y: (cy - s.camera.y) / s.camera.zoom });

  const finishTextEdit = () => {
    const st = useBoardStore.getState();
    if (!st.editingTextId) return;
    const cur = st.elements.find((el) => el.id === st.editingTextId);
    if (cur && cur.type === 'text' && !cur.text?.trim()) {
      st.removeElements([cur.id]);
      st.set({ editingTextId: null, selectedIds: [], tool: 'cursor' });
    } else {
      st.set({ editingTextId: null, selectedIds: cur ? [cur.id] : [], tool: 'cursor' });
    }
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    const pos = toWorld(e.clientX, e.clientY);
    const hit = hitTest(s.elements, s.layers, pos.x, pos.y);
    if (hit) {
      if (!s.selectedIds.includes(hit.id)) s.set({ selectedIds: [hit.id] });
      if (hit.type === 'table' && hit.tableData) {
        const b = getBounds(hit);
        const [rCount, cCount] = [hit.tableData.length, hit.tableData[0]?.length || 3];
        const r = Math.min(rCount - 1, Math.max(0, Math.floor(((pos.y - b.y) / b.h) * rCount)));
        const c = Math.min(cCount - 1, Math.max(0, Math.floor(((pos.x - b.x) / b.w) * cCount)));
        setCtxMenu({ x: e.clientX, y: e.clientY, wx: pos.x, wy: pos.y, targetId: hit.id, tableId: hit.id, r, c });
        return;
      }
      setCtxMenu({ x: e.clientX, y: e.clientY, wx: pos.x, wy: pos.y, targetId: hit.id });
      return;
    }
    s.set({ selectedIds: [] });
    setCtxMenu({ x: e.clientX, y: e.clientY, wx: pos.x, wy: pos.y });
  };

  const handleDoubleClick = (e: React.MouseEvent) => {
    const pos = toWorld(e.clientX, e.clientY);
    const hit = hitTest(s.elements, s.layers, pos.x, pos.y);
    if (!hit) {
      const fill = s.color === '#000000' || s.color === '#1f1e1d' || s.color === '#f5f4ef' ? '#fef08a' : s.color;
      const id = s.addElement({ id: crypto.randomUUID(), type: 'sticky', x: snap(pos.x) - 85, y: snap(pos.y) - 75, width: 170, height: 150, text: '', color: fill, fillColor: fill, strokeWidth: 2 });
      s.set({ editingTextId: id, tool: 'cursor' });
      return;
    }
    if (hit.type === 'chart' && pos.y <= getBounds(hit).y + 36) {
      s.set({ editingChartTitleId: hit.id, selectedIds: [] });
      return;
    }
    if (hit.type === 'table' && hit.tableData) {
      const b = getBounds(hit);
      const [rCount, cCount] = [hit.tableData.length, hit.tableData[0]?.length || 3];
      const r = Math.min(rCount - 1, Math.max(0, Math.floor(((pos.y - b.y) / b.h) * rCount)));
      const c = Math.min(cCount - 1, Math.max(0, Math.floor(((pos.x - b.x) / b.w) * cCount)));
      s.set({ editingCell: { id: hit.id, r, c }, selectedIds: [] });
      return;
    }
    if (['text', 'sticky', 'rect', 'circle', 'diamond', 'triangle', 'star'].includes(hit.type)) {
      s.set({ editingTextId: hit.id, selectedIds: [] });
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault(); setDragOver(false);
    const jsonFile = Array.from(e.dataTransfer.files).find((f) => f.name.endsWith('.json'));
    if (jsonFile) {
      const r = new FileReader();
      r.onload = () => { try { s.loadProject(JSON.parse(r.result as string)); } catch {} };
      r.readAsText(jsonFile);
      return;
    }
    const file = Array.from(e.dataTransfer.files).find((f) => f.type.startsWith('image/'));
    if (!file) return;
    const pos = toWorld(e.clientX, e.clientY);
    compressImage(file, (src, width, height) => {
      s.addElement({ id: crypto.randomUUID(), type: 'image', x: pos.x - width / 2, y: pos.y - height / 2, width, height, src, color: s.color, strokeWidth: s.strokeWidth });
    });
  };

  const findNearestPort = (wx: number, wy: number, excludeIds: string[] = []) => {
    const vis = new Set(s.layers.filter((l) => l.visible).map((l) => l.id));
    const maxDist = 30 / s.camera.zoom;
    const ports: { x: number; y: number; active?: boolean; elId: string }[] = [];
    let best: { x: number; y: number; elId: string; dist: number } | null = null;
    for (const el of s.elements) {
      if (!vis.has(el.layerId) || el.type === 'arrow' || excludeIds.includes(el.id)) continue;
      const b = getBounds(el);
      if (wx < b.x - 56 / s.camera.zoom || wx > b.x + b.w + 56 / s.camera.zoom || wy < b.y - 56 / s.camera.zoom || wy > b.y + b.h + 56 / s.camera.zoom) continue;
      const pts = [
        { x: b.x + b.w / 2, y: b.y },
        { x: b.x + b.w, y: b.y + b.h / 2 },
        { x: b.x + b.w / 2, y: b.y + b.h },
        { x: b.x, y: b.y + b.h / 2 },
      ];
      for (const p of pts) {
        const d = Math.hypot(p.x - wx, p.y - wy);
        const isBest = d < maxDist && (!best || d < best.dist);
        if (isBest) best = { x: p.x, y: p.y, elId: el.id, dist: d };
        ports.push({ x: p.x, y: p.y, elId: el.id });
      }
    }
    return {
      ports: ports.map((p) => ({ ...p, active: Boolean(best && p.elId === best.elId && p.x === best.x && p.y === best.y) })),
      best,
    };
  };

  const handleDown = (e: React.PointerEvent) => {
    if (ctxMenu) setCtxMenu(null);
    if (touchMid) return;
    const pos = toWorld(e.clientX, e.clientY);

    if (hoverEdge && Math.hypot(pos.x - hoverEdge.hx, pos.y - hoverEdge.hy) <= 13 / s.camera.zoom) {
      mutateTable(hoverEdge.id, hoverEdge.kind === 'row-top' ? 'row-above' : hoverEdge.kind === 'row-bottom' ? 'row-below' : hoverEdge.kind, hoverEdge.index, hoverEdge.index);
      return;
    }
    if (s.editingChartTitleId) { s.set({ editingChartTitleId: null }); return; }
    if (s.editingCell) { s.set({ editingCell: null }); return; }
    if (s.editingTextId) {
      const hitCheck = hitTest(s.elements, s.layers, pos.x, pos.y);
      if (hitCheck && hitCheck.id === s.editingTextId) return;
      finishTextEdit();
      return;
    }

    if (e.button === 1 || space || s.tool === 'pan') { setMode('pan'); setLastPt({ x: e.clientX - s.camera.x, y: e.clientY - s.camera.y }); return; }
    if (s.tool === 'laser') { setLaser([{ x: pos.x, y: pos.y, t: performance.now() }]); setMode('draw'); return; }

    if (s.selectedIds.length === 1) {
      const sel = s.elements.find((el) => el.id === s.selectedIds[0]);
      if (sel && sel.type !== 'arrow') {
        const handles = getTransformHandles(getBounds(sel), sel.rotation || 0, s.camera.zoom);
        const tol = 11 / s.camera.zoom;
        if (Math.hypot(pos.x - handles.rot.x, pos.y - handles.rot.y) < tol) { setMode('rotate'); setLastPt(pos); return; }
        for (const hName of ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']) {
          if (Math.hypot(pos.x - handles[hName].x, pos.y - handles[hName].y) < tol) { setResizeHandle(hName); setMode('resize'); setLastPt(pos); return; }
        }
      }
    }

    if (s.tool === 'cursor') {
      const hit = hitTest(s.elements, s.layers, pos.x, pos.y);
      if (hit) {
        if (hit.type === 'sticky' && s.selectedIds.includes(hit.id)) {
          s.set({ editingTextId: hit.id, selectedIds: [] });
          return;
        }
        if (!s.selectedIds.includes(hit.id)) s.set({ selectedIds: [hit.id] });
        setMode('drag'); setLastPt(pos);
      } else {
        s.set({ selectedIds: [] }); setMode('marquee'); setMarquee({ x: pos.x, y: pos.y, w: 0, h: 0 });
      }
      return;
    }

    if (s.tool === 'eraser' || s.tool === 'pointEraser') {
      setMode('erase');
      if (s.tool === 'pointEraser') {
        const r = Math.max(10, s.strokeWidth * 2.5) / s.camera.zoom;
        s.set({ elements: erasePointsAt(s.elements, s.layers, pos.x, pos.y, r), redoStack: [] });
      } else {
        const hit = hitTest(s.elements, s.layers, pos.x, pos.y);
        if (hit) s.removeElements([hit.id]);
      }
      return;
    }
    if (s.tool === 'fill') {
      const target = findFillTarget(s.elements, s.layers, pos.x, pos.y);
      if (target) s.updateElements((el) => (el.id === target.id ? { ...el, fillColor: s.color, filled: true } : el));
      return;
    }
    if (s.tool === 'eyedropper' && canvasRef.current) {
      const ctx = canvasRef.current.getContext('2d');
      if (ctx) {
        const [r, g, b] = ctx.getImageData(e.clientX, e.clientY, 1, 1).data;
        s.set({ color: `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`, tool: s.activeBrush });
      }
      return;
    }
    if (s.tool === 'text') {
      const existing = hitTest(s.elements, s.layers, pos.x, pos.y);
      if (existing && ['text', 'math', 'sticky', 'table', 'chart', 'rect', 'circle', 'diamond', 'triangle', 'star'].includes(existing.type)) {
        if (existing.type === 'sticky') { s.set({ editingTextId: existing.id, selectedIds: [] }); return; }
        s.set({ selectedIds: [existing.id], editingTextId: null }); setMode('drag'); setLastPt(pos); return;
      }
      if (s.selectedIds.length) { s.set({ selectedIds: [] }); return; }
      const id = s.addElement({ id: crypto.randomUUID(), type: 'text', x: snap(pos.x), y: snap(pos.y), text: '', font: s.font, fontSize: s.fontSize, letterSpacing: s.letterSpacing, lineHeight: s.lineHeight, align: s.align, bold: s.bold, italic: s.italic, underline: s.underline, color: s.color, strokeWidth: s.strokeWidth });
      s.set({ editingTextId: id });
      return;
    }

    if (s.tool === 'sticky') {
      const existing = hitTest(s.elements, s.layers, pos.x, pos.y);
      if (existing && existing.type === 'sticky') {
        s.set({ editingTextId: existing.id, selectedIds: [] });
        return;
      }
      const fill = s.color === '#000000' || s.color === '#1f1e1d' ? '#fef08a' : s.color;
      const id = s.addElement({ id: crypto.randomUUID(), type: 'sticky', x: snap(pos.x), y: snap(pos.y), width: 170, height: 150, text: '', color: fill, fillColor: fill, strokeWidth: s.strokeWidth });
      s.set({ editingTextId: id });
      return;
    }

    setMode('draw');
    if (BRUSHES.includes(s.tool as BrushType)) {
      s.addElement({ id: crypto.randomUUID(), type: s.tool as BrushType, x: pos.x, y: pos.y, points: [[pos.x, pos.y, e.pressure]], isStraightLine: e.shiftKey, color: s.color, strokeWidth: s.strokeWidth });
    } else if (SHAPES.includes(s.tool as ShapeType)) {
      const nearPort = s.tool === 'arrow' ? findNearestPort(pos.x, pos.y).best : null;
      const target = s.tool === 'arrow' ? (nearPort ? s.elements.find((el) => el.id === nearPort.elId) : hitTest(s.elements, s.layers, pos.x, pos.y)) : null;
      const sx = nearPort ? nearPort.x : snap(pos.x, e.altKey);
      const sy = nearPort ? nearPort.y : snap(pos.y, e.altKey);
      const frameCount = s.tool === 'frame' ? s.elements.filter((el) => el.type === 'frame').length + 1 : 0;
      s.addElement({
        id: crypto.randomUUID(),
        type: s.tool as ShapeType,
        x: sx,
        y: sy,
        width: 0,
        height: 0,
        ...(s.tool === 'frame' ? { text: `Frame ${frameCount}` } : {}),
        fromId: target?.id,
        color: s.color,
        strokeWidth: s.strokeWidth,
      });
    }
  };

  const handleMove = (e: React.PointerEvent) => {
    if (touchMid) return;
    if (mode === 'pan') { s.set({ camera: { ...s.camera, x: e.clientX - lastPt.x, y: e.clientY - lastPt.y } }); return; }
    const pos = toWorld(e.clientX, e.clientY);

    if (s.tool === 'pointEraser' || s.tool === 'eraser') setEraserPos({ x: e.clientX, y: e.clientY }); else if (eraserPos) setEraserPos(null);
    if (s.tool === 'arrow') {
      const lastEl = mode === 'draw' ? s.elements[s.elements.length - 1] : null;
      setSnapPorts(findNearestPort(pos.x, pos.y, lastEl ? [lastEl.id] : []).ports);
    } else if (snapPorts.length) {
      setSnapPorts([]);
    }
    if (mode === 'none') {
      const hit = hitTest(s.elements, s.layers, pos.x, pos.y);
      setHoverChartTitleId(hit && hit.type === 'chart' && pos.y <= getBounds(hit).y + 36 ? hit.id : null);
      if (hit && hit.type === 'table' && hit.tableData) {
        const b = getBounds(hit);
        const [rCount, cCount] = [hit.tableData.length, hit.tableData[0]?.length || 3];
        const r = Math.min(rCount - 1, Math.max(0, Math.floor(((pos.y - b.y) / b.h) * rCount)));
        const c = Math.min(cCount - 1, Math.max(0, Math.floor(((pos.x - b.x) / b.w) * cCount)));
        const tol = 14 / s.camera.zoom;
        if (Math.abs(pos.y - b.y) < tol) setHoverEdge({ id: hit.id, kind: 'row-top', index: 0, hx: b.x + b.w / 2, hy: b.y });
        else if (Math.abs(pos.y - (b.y + b.h)) < tol) setHoverEdge({ id: hit.id, kind: 'row-bottom', index: rCount - 1, hx: b.x + b.w / 2, hy: b.y + b.h });
        else if (Math.abs(pos.x - b.x) < tol) setHoverEdge({ id: hit.id, kind: 'col-left', index: 0, hx: b.x, hy: b.y + b.h / 2 });
        else if (Math.abs(pos.x - (b.x + b.w)) < tol) setHoverEdge({ id: hit.id, kind: 'col-right', index: cCount - 1, hx: b.x + b.w, hy: b.y + b.h / 2 });
        else setHoverEdge({ id: hit.id, kind: 'row-bottom', index: r, hx: b.x + (c + 0.5) * (b.w / cCount), hy: b.y + (r + 1) * (b.h / rCount) });
      } else setHoverEdge(null);
    }

    if (mode === 'draw' && s.tool === 'laser') { setLaser((pts) => [...pts, { x: pos.x, y: pos.y, t: performance.now() }]); return; }
    if (mode === 'erase') {
      if (s.tool === 'pointEraser') {
        const r = Math.max(10, s.strokeWidth * 2.5) / s.camera.zoom;
        s.set({ elements: erasePointsAt(s.elements, s.layers, pos.x, pos.y, r) });
      } else {
        const hit = hitTest(s.elements, s.layers, pos.x, pos.y);
        if (hit) s.removeElements([hit.id]);
      }
    }
    else if (mode === 'marquee' && marquee) setMarquee({ ...marquee, w: pos.x - marquee.x, h: pos.y - marquee.y });
    else if (mode === 'rotate' && s.selectedIds.length === 1) {
      s.updateElements((el) => {
        if (el.id !== s.selectedIds[0]) return el;
        const b = getBounds(el);
        let angle = Math.atan2(pos.y - (b.y + b.h / 2), pos.x - (b.x + b.w / 2)) + Math.PI / 2;
        if (e.shiftKey) angle = Math.round(angle / (Math.PI / 12)) * (Math.PI / 12);
        return { ...el, rotation: angle };
      });
    } else if (mode === 'resize' && s.selectedIds.length === 1) {
      const [dx, dy] = [pos.x - lastPt.x, pos.y - lastPt.y];
      s.updateElements((el) => (el.id === s.selectedIds[0] ? resizeElement(el, resizeHandle, dx, dy) : el));
      setLastPt(pos);
    } else if (mode === 'drag' && s.selectedIds.length) {
      let [dx, dy] = [pos.x - lastPt.x, pos.y - lastPt.y];
      const selSet = new Set(s.selectedIds);
      const moving = s.elements.filter((el) => selSet.has(el.id));
      const nextGuides: { x?: number; y?: number } = {};
      if (moving.length === 1) {
        const mb = getBounds(moving[0]);
        const [mcx, mcy] = [mb.x + dx + mb.w / 2, mb.y + dy + mb.h / 2];
        const tol = 6 / s.camera.zoom;
        for (const other of s.elements) {
          if (selSet.has(other.id)) continue;
          const ob = getBounds(other);
          const [ocx, ocy] = [ob.x + ob.w / 2, ob.y + ob.h / 2];
          if (Math.abs(mcx - ocx) < tol) { nextGuides.x = ocx; if (s.snapToGrid && Math.abs(mcx - ocx) < 2 / s.camera.zoom) dx += ocx - mcx; }
          if (Math.abs(mcy - ocy) < tol) { nextGuides.y = ocy; if (s.snapToGrid && Math.abs(mcy - ocy) < 2 / s.camera.zoom) dy += ocy - mcy; }
        }
      }
      setGuides(nextGuides);
      const movingIds = new Set(selSet);
      for (const el of moving) {
        if (el.type === 'frame') {
          const fb = getBounds(el);
          for (const child of s.elements) {
            if (movingIds.has(child.id) || child.type === 'frame') continue;
            const cb = getBounds(child);
            const [ccx, ccy] = [cb.x + cb.w / 2, cb.y + cb.h / 2];
            if (ccx >= fb.x && ccx <= fb.x + fb.w && ccy >= fb.y && ccy <= fb.y + fb.h) movingIds.add(child.id);
          }
        }
      }
      s.updateElements((el) => (movingIds.has(el.id) ? moveElement(el, dx, dy) : el));
      setLastPt(pos);
    } else if (mode === 'draw') {
      if (BRUSHES.includes(s.tool as BrushType)) {
        s.updateLast((el) => {
          const pts = el.points || [[pos.x, pos.y, e.pressure]];
          return e.shiftKey ? { ...el, isStraightLine: true, points: [pts[0], [pos.x, pos.y, e.pressure]] } : { ...el, isStraightLine: false, points: [...pts, [pos.x, pos.y, e.pressure]] };
        });
      } else {
        const lastEl = s.elements[s.elements.length - 1];
        const nearPort = s.tool === 'arrow' ? findNearestPort(pos.x, pos.y, lastEl ? [lastEl.id] : []).best : null;
        const target = s.tool === 'arrow' ? (nearPort ? s.elements.find((el) => el.id === nearPort.elId) : hitTest(s.elements.slice(0, -1), s.layers, pos.x, pos.y)) : null;
        s.updateLast((el) => {
          const ex = nearPort ? nearPort.x : snap(pos.x, e.altKey);
          const ey = nearPort ? nearPort.y : snap(pos.y, e.altKey);
          let [w, h] = [ex - el.x, ey - el.y];
          if (e.shiftKey && s.tool !== 'arrow') { const sz = Math.max(Math.abs(w), Math.abs(h)); w = Math.sign(w || 1) * sz; h = Math.sign(h || 1) * sz; }
          return { ...el, width: w, height: h, ...(s.tool === 'arrow' ? { toId: target && target.id !== el.fromId ? target.id : undefined } : {}) };
        });
      }
    }
  };

  const handleUp = () => {
    if (mode === 'marquee' && marquee) {
      const [mx, my, mw, mh] = [Math.min(marquee.x, marquee.x + marquee.w), Math.min(marquee.y, marquee.y + marquee.h), Math.abs(marquee.w), Math.abs(marquee.h)];
      const vis = new Set(s.layers.filter((l) => l.visible).map((l) => l.id));
      const ids = s.elements.filter((el) => vis.has(el.layerId) && (() => { const b = getBounds(el); return b.x < mx + mw && b.x + b.w > mx && b.y < my + mh && b.y + b.h > my; })()).map((el) => el.id);
      s.set({ selectedIds: ids }); setMarquee(null);
    }
    if (mode === 'draw' && autoTidy && BRUSHES.includes(s.tool as BrushType) && s.elements.length) {
      const last = s.elements[s.elements.length - 1];
      if (last && Array.isArray(last.points) && last.points.length >= 8 && !last.isStraightLine) {
        const pred = getStrokeBackpropNet().predict(last.points);
        if (pred.shape !== 'none' && pred.confidence >= 0.72) {
          const b = getBounds(last);
          const tidied = pred.shape === 'arrow'
            ? { ...last, isStraightLine: true, points: [last.points[0], last.points[last.points.length - 1]] }
            : { ...last, type: pred.shape, x: b.x + 6, y: b.y + 6, width: Math.max(18, b.w - 12), height: Math.max(18, b.h - 12), points: undefined };
          getStrokeBackpropNet().train(last.points, pred.shape, 0.025);
          s.updateLast(() => tidied);
        }
      }
    }
    setGuides({}); setMode('none');
  };

  const editingEl = s.editingTextId ? s.elements.find((el) => el.id === s.editingTextId) : null;
  const cursor = mode === 'pan' || mode === 'drag' ? 'cursor-grabbing' : space || s.tool === 'pan' ? 'cursor-grab' : s.tool === 'cursor' ? 'cursor-default' : s.tool === 'eyedropper' ? 'cursor-copy' : s.tool === 'text' ? 'cursor-text' : 'cursor-crosshair';

  return (
    <div onDragOver={(e) => { e.preventDefault(); setDragOver(true); }} onDragLeave={() => setDragOver(false)} onDrop={handleDrop} className="relative w-screen h-screen">
      <WhiteboardToolbar autoTidy={autoTidy} onToggleAutoTidy={toggleAutoTidy} onSwitchToStudio={onSwitchToStudio} />
      <LayersPanel />
      <AICopilot />
      <CanvasGallery />
      <ShortcutsModal />
      {dragOver && <div className="pointer-events-none fixed inset-4 z-40 rounded-3xl border-2 border-dashed border-sky-400/60 bg-sky-500/10 flex items-center justify-center text-sm font-medium ${st.wbAccent}">Drop image or .json onto canvas</div>}
      <canvas
        id="board-canvas"
        ref={canvasRef}
        onPointerDown={handleDown}
        onPointerMove={handleMove}
        onPointerUp={handleUp}
        onDoubleClick={handleDoubleClick}
        onContextMenu={handleContextMenu}
        onTouchStart={(e) => { if (e.touches.length === 2) { setMode('none'); const [t1, t2] = [e.touches[0], e.touches[1]]; setTouchMid({ x: (t1.clientX + t2.clientX) / 2, y: (t1.clientY + t2.clientY) / 2, dist: Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY) }); } }}
        onTouchMove={(e) => { if (e.touches.length === 2 && touchMid) { const [t1, t2] = [e.touches[0], e.touches[1]]; const [mx, my] = [(t1.clientX + t2.clientX) / 2, (t1.clientY + t2.clientY) / 2]; const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY); const zoom = Math.min(Math.max(s.camera.zoom * (dist / (touchMid.dist || dist)), 0.2), 5); const [wx, wy] = [(touchMid.x - s.camera.x) / s.camera.zoom, (touchMid.y - s.camera.y) / s.camera.zoom]; s.set({ camera: { zoom, x: mx - wx * zoom, y: my - wy * zoom } }); setTouchMid({ x: mx, y: my, dist }); } }}
        onTouchEnd={() => setTouchMid(null)}
        className={`block w-screen h-screen touch-none ${cursor}`}
      />
      {editingEl && (() => {
        const isSticky = editingEl.type === 'sticky';
        const isShape = ['rect', 'circle', 'diamond', 'triangle', 'star'].includes(editingEl.type);
        const fs = (isSticky ? 15 : isShape ? 14 : editingEl.fontSize || 20) * s.camera.zoom;
        const lines = (editingEl.text || '').split('\n');
        const b = getBounds(editingEl);
        return (
          <textarea
            ref={textAreaRef}
            value={editingEl.text || ''}
            rows={isSticky || isShape ? 4 : Math.max(1, lines.length)}
            cols={isSticky || isShape ? 16 : Math.max(8, ...lines.map((l) => l.length + 2))}
            onPointerDown={(e) => e.stopPropagation()}
            onChange={(e) => s.updateElements((el) => (el.id === editingEl.id ? { ...el, text: e.target.value } : el))}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === 'Escape') { e.preventDefault(); s.set({ editingTextId: null, selectedIds: [], tool: 'cursor' }); }
              else if (e.key === 'Enter' && !e.shiftKey && !isSticky) { e.preventDefault(); finishTextEdit(); }
            }}
            style={isSticky || isShape ? {
              left: (b.x + 12) * s.camera.zoom + s.camera.x,
              top: (b.y + 14) * s.camera.zoom + s.camera.y,
              width: Math.max(60, (b.w - 24) * s.camera.zoom),
              height: Math.max(40, (b.h - 24) * s.camera.zoom),
              fontSize: `${fs}px`,
              lineHeight: 1.35,
              fontFamily: FONT_STACKS.sans,
              color: isSticky ? '#1f1e1d' : editingEl.color,
            } : {
              left: editingEl.x * s.camera.zoom + s.camera.x,
              top: (editingEl.y - (editingEl.fontSize || 20) * 0.88) * s.camera.zoom + s.camera.y,
              fontSize: `${fs}px`,
              lineHeight: editingEl.lineHeight || 1.3,
              letterSpacing: `${(editingEl.letterSpacing || 0) * s.camera.zoom}px`,
              fontFamily: FONT_STACKS[editingEl.font || 'sans'],
              fontWeight: editingEl.bold ? 700 : 400,
              fontStyle: editingEl.italic ? 'italic' : 'normal',
              textDecoration: editingEl.underline ? 'underline' : 'none',
              textAlign: editingEl.align || 'left',
              color: editingEl.color,
            }}
            className="fixed z-30 select-text cursor-text bg-transparent border border-dashed border-[#2563eb] rounded-md outline-none resize-none overflow-auto px-1 py-0.5"
          />
        );
      })()}
      {eraserPos && (s.tool === 'pointEraser' || s.tool === 'eraser') && (
        <div style={{ left: eraserPos.x, top: eraserPos.y, width: Math.max(14, s.strokeWidth * 5), height: Math.max(14, s.strokeWidth * 5) }} className="pointer-events-none fixed -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#d97757] bg-[#d97757]/15 z-30" />
      )}
      {s.selectedIds.length === 1 && (() => {
        const selEl = s.elements.find((el) => el.id === s.selectedIds[0]);
        if (!selEl || selEl.type !== 'sticky') return null;
        const b = getBounds(selEl);
        const left = Math.min(window.innerWidth - 220, Math.max(12, b.x * s.camera.zoom + s.camera.x));
        const top = Math.max(58, b.y * s.camera.zoom + s.camera.y - 40);
        const toggleVote = () => {
          s.commitHistory();
          s.updateElements((el) => (el.id === selEl.id ? { ...el, votes: (el.votes || 0) + 1 } : el));
        };
        const toggleEmoji = (emo: string) => {
          s.commitHistory();
          s.updateElements((el) => {
            if (el.id !== selEl.id) return el;
            const cur = { ...(el.reactions || {}) };
            cur[emo] = (cur[emo] || 0) + 1;
            return { ...el, reactions: cur };
          });
        };
        return (
          <div style={{ left, top }} onPointerDown={(e) => e.stopPropagation()} className={`fixed z-30 flex items-center gap-1 px-2 py-1 ${th.panel} ${th.text} border ${th.border} rounded-full shadow-lg text-xs`}>
            <button onClick={toggleVote} title="Upvote (+1)" className="px-1.5 py-0.5 rounded-full hover:bg-[#d97757]/15 font-medium">👍 {selEl.votes || 0}</button>
            {['🔥', '❤️', '🚀', '💡'].map((emo) => (
              <button key={emo} onClick={() => toggleEmoji(emo)} className="px-1 py-0.5 rounded-full hover:bg-[#d97757]/15">
                {emo}{selEl.reactions?.[emo] ? ` ${selEl.reactions[emo]}` : ''}
              </button>
            ))}
          </div>
        );
      })()}
      {s.selectedIds.length === 1 && (() => {
        const selEl = s.elements.find((el) => el.id === s.selectedIds[0]);
        if (!selEl || selEl.type !== 'frame' || !onSwitchToStudio) return null;
        const b = getBounds(selEl);
        const left = Math.min(window.innerWidth - 220, Math.max(12, b.x * s.camera.zoom + s.camera.x));
        const top = Math.max(58, b.y * s.camera.zoom + s.camera.y - 42);
        return (
          <div style={{ left, top }} onPointerDown={(e) => e.stopPropagation()} className={`fixed z-30 flex items-center gap-1.5 px-2.5 py-1 ${th.panel} ${th.text} border ${th.border} rounded-full shadow-lg text-xs`}>
            <button onClick={() => void sendFrameToOpenReel(selEl)} className="font-medium ${st.wbAccent} hover:underline">
              Send Frame to OpenReel →
            </button>
          </div>
        );
      })()}
      <CanvasMinimap />
      {ctxMenu && (() => {
        const targetEl = ctxMenu.targetId ? s.elements.find((el) => el.id === ctxMenu.targetId) : undefined;
        const canEditText = targetEl && ['text', 'sticky', 'rect', 'circle', 'diamond', 'triangle', 'star', 'frame'].includes(targetEl.type);
        const bringOrder = (front: boolean) => {
          if (!ctxMenu.targetId) return;
          const picked = s.elements.filter((el) => s.selectedIds.includes(el.id));
          const rest = s.elements.filter((el) => !s.selectedIds.includes(el.id));
          s.set({ elements: front ? [...rest, ...picked] : [...picked, ...rest] });
          setCtxMenu(null);
        };
        return (
          <div style={{ left: Math.min(window.innerWidth - 200, ctxMenu.x), top: Math.min(window.innerHeight - 280, ctxMenu.y) }} onPointerDown={(e) => e.stopPropagation()} className={`fixed z-50 w-48 py-1.5 ${st.wbDock} backdrop-blur-xl border shadow-xl text-xs`}>
            {ctxMenu.tableId && ctxMenu.r !== undefined && ctxMenu.c !== undefined && (
              <>
                <button onClick={() => mutateTable(ctxMenu.tableId!, 'row-above', ctxMenu.r!, ctxMenu.c!)} className="w-full text-left px-3 py-1.5 hover:bg-[#d97757]/15">Insert row above</button>
                <button onClick={() => mutateTable(ctxMenu.tableId!, 'row-below', ctxMenu.r!, ctxMenu.c!)} className="w-full text-left px-3 py-1.5 hover:bg-[#d97757]/15">Insert row below</button>
                <button onClick={() => mutateTable(ctxMenu.tableId!, 'col-left', ctxMenu.r!, ctxMenu.c!)} className="w-full text-left px-3 py-1.5 hover:bg-[#d97757]/15">Insert column left</button>
                <button onClick={() => mutateTable(ctxMenu.tableId!, 'col-right', ctxMenu.r!, ctxMenu.c!)} className="w-full text-left px-3 py-1.5 hover:bg-[#d97757]/15">Insert column right</button>
                <button onClick={() => mutateTable(ctxMenu.tableId!, 'del-row', ctxMenu.r!, ctxMenu.c!)} className="w-full text-left px-3 py-1.5 text-red-500 hover:bg-red-500/10">Delete row</button>
                <button onClick={() => mutateTable(ctxMenu.tableId!, 'del-col', ctxMenu.r!, ctxMenu.c!)} className="w-full text-left px-3 py-1.5 text-red-500 hover:bg-red-500/10">Delete column</button>
                <div className={`my-1 border-t ${th.border}`} />
              </>
            )}
            {targetEl ? (
              <>
                {canEditText && (
                  <button onClick={() => { s.set({ editingTextId: targetEl.id, selectedIds: [] }); setCtxMenu(null); }} className="w-full text-left px-3 py-1.5 hover:bg-[#d97757]/15">Edit text</button>
                )}
                {targetEl.type === 'chart' && (
                  <button onClick={() => { s.set({ editingChartTitleId: targetEl.id, selectedIds: [] }); setCtxMenu(null); }} className="w-full text-left px-3 py-1.5 hover:bg-[#d97757]/15">Rename chart title</button>
                )}
                <button onClick={() => { s.flipSelected('x'); setCtxMenu(null); }} className="w-full text-left px-3 py-1.5 hover:bg-[#d97757]/15">Flip horizontal</button>
                <button onClick={() => { s.flipSelected('y'); setCtxMenu(null); }} className="w-full text-left px-3 py-1.5 hover:bg-[#d97757]/15">Flip vertical</button>
                <button onClick={() => { s.rotateSelected(90); setCtxMenu(null); }} className="w-full text-left px-3 py-1.5 hover:bg-[#d97757]/15">Rotate +90°</button>
                <button onClick={() => { s.duplicateSelected(); setCtxMenu(null); }} className="w-full text-left px-3 py-1.5 hover:bg-[#d97757]/15">Duplicate</button>
                <button onClick={() => bringOrder(true)} className="w-full text-left px-3 py-1.5 hover:bg-[#d97757]/15">Bring to front</button>
                <button onClick={() => bringOrder(false)} className="w-full text-left px-3 py-1.5 hover:bg-[#d97757]/15">Send to back</button>
                <div className={`my-1 border-t ${th.border}`} />
                <button onClick={() => { s.removeElements(s.selectedIds); setCtxMenu(null); }} className="w-full text-left px-3 py-1.5 text-red-500 hover:bg-red-500/10">Delete</button>
              </>
            ) : (
              <>
                <button onClick={() => { const id = s.addElement({ id: crypto.randomUUID(), type: 'sticky', x: ctxMenu.wx, y: ctxMenu.wy, width: 170, height: 150, text: '', color: '#fef08a', fillColor: '#fef08a', strokeWidth: 2 }); s.set({ editingTextId: id }); setCtxMenu(null); }} className="w-full text-left px-3 py-1.5 hover:bg-[#d97757]/15">Add sticky note here</button>
                <button onClick={() => { const id = s.addElement({ id: crypto.randomUUID(), type: 'text', x: ctxMenu.wx, y: ctxMenu.wy, text: '', font: s.font, fontSize: s.fontSize, letterSpacing: s.letterSpacing, lineHeight: s.lineHeight, align: s.align, bold: s.bold, italic: s.italic, underline: s.underline, color: s.color, strokeWidth: s.strokeWidth }); s.set({ editingTextId: id }); setCtxMenu(null); }} className="w-full text-left px-3 py-1.5 hover:bg-[#d97757]/15">Add text here</button>
                <button onClick={() => { s.set({ insertModal: 'table' }); setCtxMenu(null); }} className="w-full text-left px-3 py-1.5 hover:bg-[#d97757]/15">Insert table</button>
                <button onClick={() => { s.set({ insertModal: 'chart' }); setCtxMenu(null); }} className="w-full text-left px-3 py-1.5 hover:bg-[#d97757]/15">Insert chart</button>
                <div className={`my-1 border-t ${th.border}`} />
                <button onClick={() => { zoomToFit(); setCtxMenu(null); }} className="w-full text-left px-3 py-1.5 hover:bg-[#d97757]/15">Zoom to fit</button>
                <button onClick={() => { s.set({ camera: { x: 0, y: 0, zoom: 1 } }); setCtxMenu(null); }} className="w-full text-left px-3 py-1.5 hover:bg-[#d97757]/15">Reset zoom (100%)</button>
                <button onClick={() => { s.cycleGrid(); setCtxMenu(null); }} className="w-full text-left px-3 py-1.5 hover:bg-[#d97757]/15">Cycle grid mode</button>
              </>
            )}
          </div>
        );
      })()}
      {activeChordHud && (
        <div className={`fixed bottom-20 left-1/2 -translate-x-1/2 z-40 px-3 py-1.5 ${st.wbDock} border backdrop-blur-xl flex items-center gap-2 text-xs font-mono shadow-lg pointer-events-none`}>
          <span className={`px-1.5 py-0.5 rounded bg-white/10 font-bold ${st.wbAccent}`}>{activeChordHud}</span>
          <span className="text-zinc-400">›</span>
          <span className="text-zinc-300 animate-pulse">awaiting second key…</span>
        </div>
      )}
    </div>
  );
};
