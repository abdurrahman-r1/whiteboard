import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useBoardStore, type BrushType, type ShapeType, type Tool } from '../store/useBoardStore';
import { compressImage, exportToSvg, getBounds, getTransformHandles, hitTest, renderElements, renderLatexToImage, rotatePoint } from '../utils/render';

const SHAPES: ShapeType[] = ['rect', 'circle', 'diamond', 'triangle', 'arrow', 'star'];
const BRUSHES: BrushType[] = ['pen', 'calligraphy', 'chalk', 'highlighter'];

export const Canvas: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const s = useBoardStore();
  const [mode, setMode] = useState<'none' | 'draw' | 'pan' | 'drag' | 'resize' | 'rotate' | 'marquee' | 'erase'>('none');
  const [resizeHandle, setResizeHandle] = useState<string>('se');
  const [space, setSpace] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [lastPt, setLastPt] = useState({ x: 0, y: 0 });
  const [touchMid, setTouchMid] = useState<{ x: number; y: number; dist: number } | null>(null);
  const [marquee, setMarquee] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [laser, setLaser] = useState<{ x: number; y: number; t: number }[]>([]);
  const camRef = useRef(s.camera);
  camRef.current = s.camera;

  const snap = (v: number, force = false) => (s.snapToGrid || force ? Math.round(v / 28) * 28 : v);

  const draw = useCallback(() => {
    const c = canvasRef.current;
    if (!c) return;
    c.width = window.innerWidth;
    c.height = window.innerHeight;
    const ctx = c.getContext('2d');
    if (ctx) renderElements(ctx, s.elements, s.layers, s.camera, s.gridType, s.paper, s.selectedIds, marquee, laser, s.editingTextId, s.editingCell, draw);
  }, [s.elements, s.layers, s.camera, s.gridType, s.paper, s.selectedIds, marquee, laser, s.editingTextId, s.editingCell]);

  useEffect(() => { draw(); }, [draw]);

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

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const st = useBoardStore.getState();
      if (st.shortcutsOpen || (e.target as HTMLElement)?.tagName === 'INPUT') return;

      if (st.editingCell) {
        const { id, r, c } = st.editingCell;
        const tbl = st.elements.find((el) => el.id === id);
        const rows = tbl?.tableData || [['', '', '']];
        const rCount = rows.length;
        const cCount = rows[0]?.length || 3;
        if (e.key === 'Escape') {
          e.preventDefault();
          st.set({ editingCell: null, selectedIds: [id] });
        } else if (e.key === 'Tab' || e.key === 'Enter') {
          e.preventDefault();
          const nextC = (c + 1) % cCount;
          const nextR = nextC === 0 ? (r + 1) % rCount : r;
          st.set({ editingCell: { id, r: nextR, c: nextC } });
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

      // Direct on-canvas typing mode
      if (st.editingTextId) {
        if (e.key === 'Escape' || (e.key === 'Enter' && (e.ctrlKey || e.metaKey))) {
          e.preventDefault();
          const cur = st.elements.find((el) => el.id === st.editingTextId);
          if (cur && cur.type === 'text' && !cur.text?.trim()) st.removeElements([cur.id]);
          st.set({ editingTextId: null });
        } else if (e.key === 'Backspace') {
          e.preventDefault();
          st.updateElements((el) => (el.id === st.editingTextId ? { ...el, text: (el.text || '').slice(0, -1) } : el));
        } else if (e.key === 'Enter' && e.shiftKey) {
          e.preventDefault();
          st.updateElements((el) => (el.id === st.editingTextId ? { ...el, text: (el.text || '') + '\n' } : el));
        } else if (e.key === 'Enter') {
          e.preventDefault();
          const cur = st.elements.find((el) => el.id === st.editingTextId);
          if (cur && cur.type === 'text' && !cur.text?.trim()) {
            st.removeElements([cur.id]);
            st.set({ editingTextId: null });
          } else {
            st.set({ editingTextId: null, selectedIds: cur ? [cur.id] : [], tool: 'cursor' });
          }
        } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
          e.preventDefault();
          st.updateElements((el) => (el.id === st.editingTextId ? { ...el, text: (el.text || '') + e.key } : el));
        }
        return;
      }

      const k = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); e.shiftKey ? st.redo() : st.undo(); }
      else if ((e.ctrlKey || e.metaKey) && k === 'y') { e.preventDefault(); st.redo(); }
      else if ((e.ctrlKey || e.metaKey) && k === 'd') { e.preventDefault(); st.duplicateSelected(); }
      else if (e.shiftKey && e.code === 'Digit1') { e.preventDefault(); zoomToFit(); }
      else if ((e.key === 'Delete' || e.key === 'Backspace') && st.selectedIds.length) { e.preventDefault(); st.removeElements(st.selectedIds); }
      else if (e.code === 'Space' && !e.repeat) setSpace(true);
      else if (!e.ctrlKey && !e.metaKey && !e.altKey) {
        const match = Object.entries(st.shortcuts).find(([, cfg]) => cfg.enabled && cfg.key.toLowerCase() === k);
        if (match) {
          e.preventDefault();
          const id = match[0];
          if (id === 'snap') st.set({ snapToGrid: !st.snapToGrid });
          else if (id === 'grid') st.cycleGrid();
          else if (id === 'paper') st.cyclePaper();
          else if (id === 'layers') st.set({ layersOpen: !st.layersOpen });
          else if (id === 'ai') st.set({ aiOpen: !st.aiOpen });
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
          } else if (id === 'openJson') {
            document.getElementById('open-json-input')?.click();
          } else if (id === 'exportPng') {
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
      }
    };
    const up = (e: KeyboardEvent) => { if (e.code === 'Space') setSpace(false); };
    const onPaste = (e: ClipboardEvent) => {
      const st = useBoardStore.getState();
      if (st.editingTextId) {
        const txt = e.clipboardData?.getData('text');
        if (txt) {
          e.preventDefault();
          st.updateElements((el) => (el.id === st.editingTextId ? { ...el, text: (el.text || '') + txt } : el));
        }
        return;
      }
      const file = Array.from(e.clipboardData?.items || []).find((i) => i.type.startsWith('image/'))?.getAsFile();
      const cx = (window.innerWidth / 2 - st.camera.x) / st.camera.zoom;
      const cy = (window.innerHeight / 2 - st.camera.y) / st.camera.zoom;
      if (file) {
        compressImage(file, (src, width, height) => {
          st.addElement({ id: crypto.randomUUID(), type: 'image', x: cx - width / 2, y: cy - height / 2, width, height, src, color: st.color, strokeWidth: st.strokeWidth });
        });
        return;
      }
      const clipText = e.clipboardData?.getData('text')?.trim();
      if (!clipText) return;
      const isLatex = /^\$\$[\s\S]+\$\$$/.test(clipText) || /^\$[^\n]+\$$/.test(clipText) || /\\(frac|sqrt|sum|int|alpha|beta|gamma|theta|pi|infty|cdot|times|left|right|begin|end|vec|hat|bar|partial|nabla|lim|log|sin|cos|tan|matrix|pmatrix|bmatrix)/.test(clipText);
      const addPlainText = () => {
        const id = st.addElement({
          id: crypto.randomUUID(), type: 'text', x: cx - 80, y: cy, text: clipText,
          font: st.font, fontSize: st.fontSize, letterSpacing: st.letterSpacing, lineHeight: st.lineHeight, align: st.align, bold: st.bold, italic: st.italic, underline: st.underline, color: st.color, strokeWidth: st.strokeWidth,
        });
        st.set({ selectedIds: [id], tool: 'cursor' });
      };
      if (isLatex) {
        renderLatexToImage(
          clipText,
          st.color,
          (src, width, height) => {
            const id = st.addElement({ id: crypto.randomUUID(), type: 'math', x: cx - width / 2, y: cy - height / 2, width, height, text: clipText, src, color: st.color, strokeWidth: st.strokeWidth });
            st.set({ selectedIds: [id], tool: 'cursor' });
          },
          addPlainText
        );
      } else {
        addPlainText();
      }
    };
    window.addEventListener('keydown', down); window.addEventListener('keyup', up); window.addEventListener('paste', onPaste);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('paste', onPaste); };
  }, [zoomToFit]);

  useEffect(() => {
    const cEl = canvasRef.current;
    if (!cEl) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const st = useBoardStore.getState();
      const c = camRef.current;
      const zoom = Math.min(Math.max(c.zoom * Math.exp(-e.deltaY * (e.ctrlKey ? 0.015 : 0.002)), 0.2), 5);
      const [wx, wy] = [(e.clientX - c.x) / c.zoom, (e.clientY - c.y) / c.zoom];
      st.set({ camera: { zoom, x: e.clientX - wx * zoom, y: e.clientY - wy * zoom } });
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
      st.set({ editingTextId: null, selectedIds: [] });
    } else {
      st.set({ editingTextId: null, selectedIds: cur ? [cur.id] : [], tool: 'cursor' });
    }
  };

  const handleDoubleClick = (e: React.MouseEvent) => {
    const pos = toWorld(e.clientX, e.clientY);
    const hit = hitTest(s.elements, s.layers, pos.x, pos.y);
    if (!hit) return;
    if (hit.type === 'table' && hit.tableData) {
      const b = getBounds(hit);
      const rCount = hit.tableData.length;
      const cCount = hit.tableData[0]?.length || 3;
      const r = Math.min(rCount - 1, Math.max(0, Math.floor(((pos.y - b.y) / b.h) * rCount)));
      const c = Math.min(cCount - 1, Math.max(0, Math.floor(((pos.x - b.x) / b.w) * cCount)));
      s.set({ editingCell: { id: hit.id, r, c }, selectedIds: [] });
      return;
    }
    if (hit.type === 'text' || hit.type === 'sticky' || ['rect', 'circle', 'diamond', 'triangle', 'star'].includes(hit.type)) {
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

  const handleDown = (e: React.PointerEvent) => {
    if (touchMid) return;
    if (s.editingCell) { s.set({ editingCell: null }); return; }
    if (s.editingTextId) {
      const posCheck = toWorld(e.clientX, e.clientY);
      const hitCheck = hitTest(s.elements, s.layers, posCheck.x, posCheck.y);
      if (hitCheck && hitCheck.id === s.editingTextId) return;
      finishTextEdit();
      return;
    }
    const pos = toWorld(e.clientX, e.clientY);
    if (e.button === 1 || space) { setMode('pan'); setLastPt({ x: e.clientX - s.camera.x, y: e.clientY - s.camera.y }); return; }
    if (s.tool === 'laser') { setLaser([{ x: pos.x, y: pos.y, t: performance.now() }]); setMode('draw'); return; }

    // Check active single-element transform handles (rotate & 8 resize handles) first
    if (s.selectedIds.length === 1) {
      const sel = s.elements.find((el) => el.id === s.selectedIds[0]);
      if (sel && sel.type !== 'arrow') {
        const b = getBounds(sel);
        const handles = getTransformHandles(b, sel.rotation || 0, s.camera.zoom);
        const tol = 11 / s.camera.zoom;
        if (Math.hypot(pos.x - handles.rot.x, pos.y - handles.rot.y) < tol) {
          setMode('rotate'); setLastPt(pos); return;
        }
        for (const hName of ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']) {
          if (Math.hypot(pos.x - handles[hName].x, pos.y - handles[hName].y) < tol) {
            setResizeHandle(hName); setMode('resize'); setLastPt(pos); return;
          }
        }
      }
    }

    if (s.tool === 'cursor') {
      const hit = hitTest(s.elements, s.layers, pos.x, pos.y);
      if (hit) {
        if (!s.selectedIds.includes(hit.id)) s.set({ selectedIds: [hit.id] });
        setMode('drag'); setLastPt(pos);
      } else {
        s.set({ selectedIds: [] }); setMode('marquee'); setMarquee({ x: pos.x, y: pos.y, w: 0, h: 0 });
      }
      return;
    }

    if (s.tool === 'eraser') { setMode('erase'); const hit = hitTest(s.elements, s.layers, pos.x, pos.y); if (hit) s.removeElements([hit.id]); return; }
    if (s.tool === 'fill') { const hit = hitTest(s.elements, s.layers, pos.x, pos.y); if (hit) s.updateElements((el) => (el.id === hit.id ? { ...el, color: s.color, filled: true } : el)); return; }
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
      if (existing && (existing.type === 'text' || existing.type === 'math' || existing.type === 'sticky' || ['rect', 'circle', 'diamond', 'triangle', 'star'].includes(existing.type))) {
        s.set({ selectedIds: [existing.id], editingTextId: null });
        setMode('drag');
        setLastPt(pos);
        return;
      }
      if (s.selectedIds.length) {
        s.set({ selectedIds: [] });
        return;
      }
      const id = s.addElement({
        id: crypto.randomUUID(), type: 'text', x: snap(pos.x), y: snap(pos.y), text: '',
        font: s.font, fontSize: s.fontSize, letterSpacing: s.letterSpacing, lineHeight: s.lineHeight, align: s.align, bold: s.bold, italic: s.italic, underline: s.underline, color: s.color, strokeWidth: s.strokeWidth,
      });
      s.set({ editingTextId: id });
      return;
    }

    if (s.tool === 'sticky') {
      const id = s.addElement({
        id: crypto.randomUUID(), type: 'sticky', x: snap(pos.x), y: snap(pos.y), width: 170, height: 150, text: '', color: s.color, strokeWidth: s.strokeWidth,
      });
      s.set({ editingTextId: id });
      return;
    }

    setMode('draw');
    if (BRUSHES.includes(s.tool as BrushType)) {
      s.addElement({ id: crypto.randomUUID(), type: s.tool as BrushType, x: pos.x, y: pos.y, points: [[pos.x, pos.y, e.pressure]], isStraightLine: e.shiftKey, color: s.color, strokeWidth: s.strokeWidth });
    } else if (SHAPES.includes(s.tool as ShapeType)) {
      const target = s.tool === 'arrow' ? hitTest(s.elements, s.layers, pos.x, pos.y) : null;
      s.addElement({ id: crypto.randomUUID(), type: s.tool as ShapeType, x: snap(pos.x, e.altKey), y: snap(pos.y, e.altKey), width: 0, height: 0, fromId: target?.id, color: s.color, strokeWidth: s.strokeWidth });
    }
  };
  const handleMove = (e: React.PointerEvent) => {
    if (touchMid) return;
    if (mode === 'pan') { s.set({ camera: { ...s.camera, x: e.clientX - lastPt.x, y: e.clientY - lastPt.y } }); return; }
    const pos = toWorld(e.clientX, e.clientY);
    if (mode === 'draw' && s.tool === 'laser') { setLaser((pts) => [...pts, { x: pos.x, y: pos.y, t: performance.now() }]); return; }
    if (mode === 'erase') { const hit = hitTest(s.elements, s.layers, pos.x, pos.y); if (hit) s.removeElements([hit.id]); }
    else if (mode === 'marquee' && marquee) setMarquee({ ...marquee, w: pos.x - marquee.x, h: pos.y - marquee.y });
    else if (mode === 'rotate' && s.selectedIds.length === 1) {
      s.updateElements((el) => {
        if (el.id !== s.selectedIds[0]) return el;
        const b = getBounds(el);
        const [cx, cy] = [b.x + b.w / 2, b.y + b.h / 2];
        let angle = Math.atan2(pos.y - cy, pos.x - cx) + Math.PI / 2;
        if (e.shiftKey) angle = Math.round(angle / (Math.PI / 12)) * (Math.PI / 12);
        return { ...el, rotation: angle };
      });
    } else if (mode === 'resize' && s.selectedIds.length === 1) {
      const [dx, dy] = [pos.x - lastPt.x, pos.y - lastPt.y];
      s.updateElements((el) => {
        if (el.id !== s.selectedIds[0]) return el;
        const b = getBounds(el);
        const local = el.rotation ? rotatePoint(dx, dy, 0, 0, -el.rotation) : { x: dx, y: dy };
        const sx = resizeHandle.includes('w') ? -local.x : resizeHandle.includes('e') ? local.x : 0;
        const sy = resizeHandle.includes('n') ? -local.y : resizeHandle.includes('s') ? local.y : 0;
        if (el.type === 'text') {
          const curFs = el.fontSize || 20;
          const scale = Math.max(0.25, (b.h + sy) / Math.max(16, b.h));
          const nextFs = Math.min(220, Math.max(10, Math.round(curFs * scale)));
          const nextTrack = resizeHandle === 'e' || resizeHandle === 'w' ? Math.max(-4, Math.min(30, Number(((el.letterSpacing || 0) + sx * 0.08).toFixed(1)))) : el.letterSpacing;
          return { ...el, fontSize: nextFs, letterSpacing: nextTrack };
        }
        return { ...el, width: Math.max(20, (el.width || b.w) + sx), height: Math.max(20, (el.height || b.h) + sy) };
      });
      setLastPt(pos);
    } else if (mode === 'drag' && s.selectedIds.length) {
      const [dx, dy] = [pos.x - lastPt.x, pos.y - lastPt.y];
      const selSet = new Set(s.selectedIds);
      s.updateElements((el) => (selSet.has(el.id) ? { ...el, x: el.x + dx, y: el.y + dy, points: el.points?.map(([px, py, p]) => [px + dx, py + dy, p]) } : el));
      setLastPt(pos);
    } else if (mode === 'draw') {
      if (BRUSHES.includes(s.tool as BrushType)) {
        s.updateLast((el) => {
          const pts = el.points || [[pos.x, pos.y, e.pressure]];
          return e.shiftKey ? { ...el, isStraightLine: true, points: [pts[0], [pos.x, pos.y, e.pressure]] } : { ...el, isStraightLine: false, points: [...pts, [pos.x, pos.y, e.pressure]] };
        });
      } else {
        const target = s.tool === 'arrow' ? hitTest(s.elements.slice(0, -1), s.layers, pos.x, pos.y) : null;
        s.updateLast((el) => {
          let [w, h] = [snap(pos.x, e.altKey) - el.x, snap(pos.y, e.altKey) - el.y];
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
      const ids = s.elements.filter((el) => {
        if (!vis.has(el.layerId)) return false;
        const b = getBounds(el);
        return b.x < mx + mw && b.x + b.w > mx && b.y < my + mh && b.y + b.h > my;
      }).map((el) => el.id);
      s.set({ selectedIds: ids }); setMarquee(null);
    }
    setMode('none');
  };

  const cursor = mode === 'pan' || mode === 'drag' ? 'cursor-grabbing' : space || s.tool === 'cursor' ? 'cursor-default' : s.tool === 'eyedropper' ? 'cursor-copy' : s.tool === 'text' ? 'cursor-text' : 'cursor-crosshair';

  return (
    <div onDragOver={(e) => { e.preventDefault(); setDragOver(true); }} onDragLeave={() => setDragOver(false)} onDrop={handleDrop} className="relative w-screen h-screen">
      {dragOver && <div className="pointer-events-none fixed inset-4 z-40 rounded-3xl border-2 border-dashed border-[#d97757] bg-[#d97757]/10 flex items-center justify-center text-sm font-medium text-[#d97757]">Drop image or .json onto canvas</div>}
      <canvas
        id="board-canvas"
        ref={canvasRef}
        onPointerDown={handleDown}
        onPointerMove={handleMove}
        onPointerUp={handleUp}
        onDoubleClick={handleDoubleClick}
        onTouchStart={(e) => { if (e.touches.length === 2) { setMode('none'); const [t1, t2] = [e.touches[0], e.touches[1]]; setTouchMid({ x: (t1.clientX + t2.clientX) / 2, y: (t1.clientY + t2.clientY) / 2, dist: Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY) }); } }}
        onTouchMove={(e) => { if (e.touches.length === 2 && touchMid) { const [t1, t2] = [e.touches[0], e.touches[1]]; const [mx, my] = [(t1.clientX + t2.clientX) / 2, (t1.clientY + t2.clientY) / 2]; const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY); const zoom = Math.min(Math.max(s.camera.zoom * (dist / (touchMid.dist || dist)), 0.2), 5); const [wx, wy] = [(touchMid.x - s.camera.x) / s.camera.zoom, (touchMid.y - s.camera.y) / s.camera.zoom]; s.set({ camera: { zoom, x: mx - wx * zoom, y: my - wy * zoom } }); setTouchMid({ x: mx, y: my, dist }); } }}
        onTouchEnd={() => setTouchMid(null)}
        className={`block w-screen h-screen touch-none ${cursor}`}
      />
    </div>
  );
};
