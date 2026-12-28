import { loadBoardFromDB, saveBoardToDB } from '../utils/storage';
import { create } from 'zustand';

export type ShapeType = 'rect' | 'circle' | 'diamond' | 'triangle' | 'arrow' | 'star' | 'frame';
export type BrushType = 'pen' | 'calligraphy' | 'chalk' | 'highlighter';
export type EraserType = 'pointEraser' | 'eraser';
export type Tool = 'cursor' | 'pan' | BrushType | EraserType | ShapeType | 'fill' | 'sticky' | 'text' | 'laser' | 'eyedropper';
export type GridType = 'dots' | 'grid' | 'isometric' | 'none';
export type ChartType = 'bar' | 'pie' | 'line' | 'donut' | 'scatter';
export type PaperTheme = 'alabaster' | 'white' | 'blueprint' | 'dark';
export type FontFamily = 'sans' | 'serif' | 'mono' | 'display' | 'hand' | 'condensed';
export type TextAlign = 'left' | 'center' | 'right';

export interface ShortcutConfig { key: string; enabled: boolean; label: string; }
export const DEFAULT_SHORTCUTS: Record<string, ShortcutConfig> = {
  cursor: { key: 'v', enabled: true, label: 'Select / Marquee' },
  pen: { key: 'p', enabled: true, label: 'Ink Pen' },
  calligraphy: { key: 'c', enabled: true, label: 'Calligraphy Pen' },
  chalk: { key: 'k', enabled: true, label: 'Chalk / Charcoal' },
  highlighter: { key: 'h', enabled: true, label: 'Highlighter' },
  laser: { key: 'l', enabled: true, label: 'Laser Pointer' },
  pointEraser: { key: '9', enabled: true, label: 'Precision Eraser' },
  eraser: { key: 'e', enabled: true, label: 'Object Eraser' },
  fill: { key: 'f', enabled: true, label: 'Bucket Fill' },
  sticky: { key: 's', enabled: true, label: 'Sticky Note' },
  text: { key: 't', enabled: true, label: 'Body Text' },
  eyedropper: { key: 'i', enabled: true, label: 'Eyedropper' },
  snap: { key: 'x', enabled: true, label: 'Toggle Snap to Grid' },
  paper: { key: 'alt+b', enabled: true, label: 'Change Background Colour' },
  grid: { key: 'alt+g', enabled: true, label: 'Cycle Grid Mode' },
  table: { key: 'alt+t', enabled: true, label: 'Insert Table' },
  chart: { key: 'alt+c', enabled: true, label: 'Insert Chart' },
  layers: { key: 'alt+l', enabled: true, label: 'Toggle Layers Drawer' },
  ai: { key: 'alt+a', enabled: true, label: 'Toggle AI Copilot' },
  gallery: { key: 'alt+s', enabled: true, label: 'Saved Canvases Gallery' },
  video: { key: 'alt+v', enabled: true, label: 'Open Video Studio' },
  titleBig: { key: 'alt+1', enabled: true, label: 'Big Title' },
  titleMed: { key: 'alt+2', enabled: true, label: 'Medium Title' },
  textBody: { key: 'alt+3', enabled: true, label: 'Normal Text Preset' },
  rotateCw: { key: 'alt+r', enabled: true, label: 'Rotate +90°' },
  rotateCcw: { key: 'alt+q', enabled: true, label: 'Rotate -90°' },
  flipH: { key: 'alt+h', enabled: true, label: 'Flip Horizontal' },
  flipV: { key: 'alt+u', enabled: true, label: 'Flip Vertical' },
  saveJson: { key: 'ctrl+s', enabled: true, label: 'Save Project (.json)' },
};

export const UI_THEMES: Record<PaperTheme, { panel: string; card: string; sub: string; text: string; muted: string; border: string }> = {
  alabaster: { panel: 'bg-[#fcfbf9]/95 shadow-[0_8px_30px_rgba(20,19,18,0.08)]', card: 'bg-white', sub: 'bg-[#f2efe8]', text: 'text-[#181716]', muted: 'text-[#66635c]', border: 'border-[#dedad0]' },
  white: { panel: 'bg-white/95 shadow-[0_8px_30px_rgba(15,23,42,0.08)]', card: 'bg-slate-50', sub: 'bg-slate-100/90', text: 'text-slate-900', muted: 'text-slate-500', border: 'border-slate-200/90' },
  blueprint: { panel: 'bg-[#132640]/95 shadow-[0_10px_34px_rgba(5,15,30,0.45)]', card: 'bg-[#1a3354]', sub: 'bg-[#0e1d33]', text: 'text-[#f0f6fc]', muted: 'text-[#8fb7e0]', border: 'border-[#2b4d78]' },
  dark: { panel: 'bg-[#161618]/95 shadow-[0_10px_34px_rgba(0,0,0,0.55)]', card: 'bg-[#202024]', sub: 'bg-[#101012]', text: 'text-[#f4f4f6]', muted: 'text-[#9898a2]', border: 'border-[#2c2c32]' },
};

const KEYS_STORAGE = 'whiteboard-keys-v6';
const loadKeys = (): Record<string, ShortcutConfig> => {
  try {
    const raw = JSON.parse(localStorage.getItem(KEYS_STORAGE) || 'null');
    if (!raw) return DEFAULT_SHORTCUTS;
    const out: Record<string, ShortcutConfig> = {};
    const used = new Set<string>();
    for (const k of Object.keys(DEFAULT_SHORTCUTS)) {
      const candidate = { ...DEFAULT_SHORTCUTS[k], ...(raw[k] || {}) };
      const norm = String(candidate.key || DEFAULT_SHORTCUTS[k].key).trim().toLowerCase().slice(0, 16);
      if (!norm || used.has(norm)) {
        out[k] = { ...DEFAULT_SHORTCUTS[k] };
        used.add(DEFAULT_SHORTCUTS[k].key);
      } else {
        used.add(norm);
        out[k] = { ...candidate, key: norm };
      }
    }
    return out;
  } catch { return DEFAULT_SHORTCUTS; }
};

export type BlendMode = 'source-over' | 'multiply' | 'screen' | 'overlay' | 'darken' | 'lighten';
export interface Layer { id: string; name: string; visible: boolean; opacity: number; blendMode?: BlendMode; blur?: number; shadow?: boolean; }
export interface BoardElement {
  groupId?: string;
  id: string;
  layerId: string;
  type: BrushType | ShapeType | 'text' | 'sticky' | 'image' | 'math' | 'table' | 'chart';
  tableData?: string[][];
  chartType?: ChartType;
  chartData?: { labels: string[]; values: number[] };
  x: number;
  y: number;
  width?: number;
  height?: number;
  points?: number[][];
  isStraightLine?: boolean;
  fromId?: string;
  toId?: string;
  text?: string;
  font?: FontFamily;
  fontSize?: number;
  letterSpacing?: number;
  lineHeight?: number;
  align?: TextAlign;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  src?: string;
  color: string;
  fillColor?: string;
  strokeWidth: number;
  filled?: boolean;
  rotation?: number;
  flipX?: boolean;
  flipY?: boolean;
  votes?: number;
  reactions?: Record<string, number>;
}

interface BoardState {
  tool: Tool;
  activeBrush: BrushType;
  activeEraser: EraserType;
  activeShape: ShapeType;
  color: string;
  strokeWidth: number;
  font: FontFamily;
  fontSize: number;
  letterSpacing: number;
  lineHeight: number;
  align: TextAlign;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  snapToGrid: boolean;
  shortcuts: Record<string, ShortcutConfig>;
  shortcutsOpen: boolean;
  layersOpen: boolean;
  aiOpen: boolean;
  minimapOpen: boolean;
  galleryOpen: boolean;
  videoOpen: boolean;
  boardId: string;
  boardTitle: string;
  editingTextId: string | null;
  editingCell: { id: string; r: number; c: number } | null;
  editingChartTitleId: string | null;
  insertModal: 'none' | 'table' | 'chart';
  gridType: GridType;
  paper: PaperTheme;
  layers: Layer[];
  activeLayerId: string;
  elements: BoardElement[];
  undoStack: BoardElement[][];
  redoStack: BoardElement[][];
  selectedIds: string[];
  camera: { x: number; y: number; zoom: number };
  set: (p: Partial<BoardState>) => void;
  commitHistory: () => void;
  applyTextPreset: (preset: 'big' | 'medium' | 'body') => void;
  setShortcutKey: (tool: string, key: string) => boolean;
  toggleShortcut: (tool: string) => void;
  resetShortcuts: () => void;
  cycleGrid: () => void;
  cyclePaper: () => void;
  addLayer: () => void;
  updateLayer: (id: string, p: Partial<Layer>) => void;
  moveLayer: (id: string, dir: -1 | 1) => void;
  deleteLayer: (id: string) => void;
  addElement: (el: Omit<BoardElement, 'layerId'>) => string;
  updateElements: (fn: (el: BoardElement) => BoardElement) => void;
  updateLast: (fn: (el: BoardElement) => BoardElement) => void;
  removeElements: (ids: string[]) => void;
  duplicateSelected: () => void;
  groupSelected: () => void;
  ungroupSelected: () => void;
  flipSelected: (axis: 'x' | 'y') => void;
  rotateSelected: (deg: number) => void;
  undo: () => void;
  redo: () => void;
  loadProject: (data: { id?: string; title?: string; layers: Layer[]; elements: BoardElement[]; paper?: PaperTheme }) => void;
  clearBoard: () => void;
}
const KEY = 'whiteboard-v3';
const initLayers: Layer[] = [{ id: 'l1', name: 'Layer 1', visible: true, opacity: 1 }];
const load = () => {
  try { return JSON.parse(localStorage.getItem(KEY) || 'null') || { layers: initLayers, elements: [], paper: 'alabaster' }; }
  catch { return { layers: initLayers, elements: [], paper: 'alabaster' }; }
};
const persist = (layers: Layer[], elements: BoardElement[], paper: PaperTheme, camera?: { x: number; y: number; zoom: number }) => {
  saveBoardToDB({ layers, elements, paper, camera });
};
const expandGroupSelection = (elements: BoardElement[], ids: string[]): string[] => {
  if (!ids.length) return ids;
  const gids = new Set(elements.filter((el) => ids.includes(el.id) && el.groupId).map((el) => el.groupId!));
  if (!gids.size) return ids;
  const expanded = new Set(ids);
  for (const el of elements) {
    if (el.groupId && gids.has(el.groupId)) expanded.add(el.id);
  }
  return Array.from(expanded);
};
const pushSnapshot = (stack: BoardElement[][], elements: BoardElement[]): BoardElement[][] => [
  ...stack.slice(-59),
  structuredClone(elements),
];
const saved = load();

export const useBoardStore = create<BoardState>((set, get) => ({
  tool: 'cursor',
  activeBrush: 'pen',
  activeEraser: 'pointEraser',
  activeShape: 'rect',
  color: '#000000',
  strokeWidth: 4,
  font: 'sans',
  fontSize: 20,
  letterSpacing: 0,
  lineHeight: 1.3,
  align: 'left',
  bold: false,
  italic: false,
  underline: false,
  snapToGrid: false,
  shortcuts: loadKeys(),
  shortcutsOpen: false,
  layersOpen: false,
  aiOpen: false,
  minimapOpen: true,
  galleryOpen: false,
  videoOpen: false,
  boardId: 'default-board',
  boardTitle: 'Untitled Canvas',
  editingTextId: null,
  editingCell: null,
  editingChartTitleId: null,
  insertModal: 'none',
  gridType: 'dots',
  paper: saved.paper || 'alabaster',
  layers: saved.layers,
  activeLayerId: saved.layers[0]?.id || 'l1',
  elements: saved.elements,
  undoStack: [],
  redoStack: [],
  selectedIds: [],
  camera: { x: 0, y: 0, zoom: 1 },
  commitHistory: () => set((s) => ({
    undoStack: pushSnapshot(s.undoStack, s.elements),
    redoStack: [],
  })),
  set: (p) => set((s) => {
    let elements = s.elements;
    let changed = false;
    const styleKeys = ['color', 'font', 'fontSize', 'letterSpacing', 'lineHeight', 'align', 'bold', 'italic', 'underline'] as const;
    const hasStyle = styleKeys.some((k) => k in p);
    const targetIds = new Set([...s.selectedIds, ...(s.editingTextId ? [s.editingTextId] : [])]);
    if (hasStyle && targetIds.size) {
      elements = s.elements.map((el) => {
        if (!targetIds.has(el.id)) return el;
        changed = true;
        return {
          ...el,
          ...(p.color !== undefined ? (el.type === 'sticky' ? { fillColor: p.color, color: p.color } : { color: p.color }) : {}),
          ...(el.type === 'text' ? {
            ...(p.font !== undefined ? { font: p.font } : {}),
            ...(p.fontSize !== undefined ? { fontSize: p.fontSize } : {}),
            ...(p.letterSpacing !== undefined ? { letterSpacing: p.letterSpacing } : {}),
            ...(p.lineHeight !== undefined ? { lineHeight: p.lineHeight } : {}),
            ...(p.align !== undefined ? { align: p.align } : {}),
            ...(p.bold !== undefined ? { bold: p.bold } : {}),
            ...(p.italic !== undefined ? { italic: p.italic } : {}),
            ...(p.underline !== undefined ? { underline: p.underline } : {}),
          } : {}),
        };
      });
      if (changed) persist(s.layers, elements, s.paper);
    }
    const nextSelectedIds = p.selectedIds ? expandGroupSelection(elements, p.selectedIds) : undefined;
    if (p.camera) persist(s.layers, elements, s.paper, p.camera);
    return {
      ...p,
      ...(nextSelectedIds ? { selectedIds: nextSelectedIds } : {}),
      ...(changed ? { elements, undoStack: pushSnapshot(s.undoStack, s.elements), redoStack: [] } : {}),
    };
  }),
  applyTextPreset: (preset) => set(() => {
    if (preset === 'big') return { tool: 'text', font: 'display', fontSize: 72, bold: true, italic: false, letterSpacing: -1, lineHeight: 1.1 };
    if (preset === 'medium') return { tool: 'text', font: 'sans', fontSize: 42, bold: true, italic: false, letterSpacing: -0.4, lineHeight: 1.2 };
    return { tool: 'text', font: 'sans', fontSize: 20, bold: false, italic: false, letterSpacing: 0, lineHeight: 1.35 };
  }),
  setShortcutKey: (tool, key) => {
    const k = key.trim().toLowerCase().slice(0, 16);
    if (!k) return false;
    const current = get().shortcuts;
    if (Object.entries(current).some(([id, cfg]) => id !== tool && cfg.key.trim().toLowerCase() === k)) return false;
    const shortcuts = { ...current, [tool]: { ...current[tool], key: k, enabled: true } };
    try { localStorage.setItem(KEYS_STORAGE, JSON.stringify(shortcuts)); } catch {}
    set({ shortcuts });
    return true;
  },
  toggleShortcut: (tool) => set((s) => {
    const shortcuts = { ...s.shortcuts, [tool]: { ...s.shortcuts[tool], enabled: !s.shortcuts[tool].enabled } };
    try { localStorage.setItem(KEYS_STORAGE, JSON.stringify(shortcuts)); } catch {}
    return { shortcuts };
  }),
  resetShortcuts: () => set(() => {
    try { localStorage.setItem(KEYS_STORAGE, JSON.stringify(DEFAULT_SHORTCUTS)); } catch {}
    return { shortcuts: DEFAULT_SHORTCUTS };
  }),
  cycleGrid: () => set((s) => ({ gridType: s.gridType === 'dots' ? 'grid' : s.gridType === 'grid' ? 'isometric' : s.gridType === 'isometric' ? 'none' : 'dots' })),
  cyclePaper: () => set((s) => {
    const order: PaperTheme[] = ['alabaster', 'white', 'blueprint', 'dark'];
    const paper = order[(order.indexOf(s.paper) + 1) % order.length];
    persist(s.layers, s.elements, paper);
    return { paper, color: paper === 'dark' || paper === 'blueprint' ? '#f5f4ef' : '#000000' };
  }),
  addLayer: () => set((s) => {
    const id = crypto.randomUUID();
    const layers = [...s.layers, { id, name: `Layer ${s.layers.length + 1}`, visible: true, opacity: 1 }];
    persist(layers, s.elements, s.paper);
    return { layers, activeLayerId: id };
  }),
  updateLayer: (id, p) => set((s) => {
    const layers = s.layers.map((l) => (l.id === id ? { ...l, ...p } : l));
    persist(layers, s.elements, s.paper);
    return { layers };
  }),
  moveLayer: (id, dir) => set((s) => {
    const idx = s.layers.findIndex((l) => l.id === id);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= s.layers.length) return s;
    const layers = [...s.layers];
    [layers[idx], layers[target]] = [layers[target], layers[idx]];
    persist(layers, s.elements, s.paper);
    return { layers };
  }),
  deleteLayer: (id) => set((s) => {
    if (s.layers.length <= 1) return s;
    const layers = s.layers.filter((l) => l.id !== id);
    const elements = s.elements.filter((e) => e.layerId !== id);
    persist(layers, elements, s.paper);
    return { layers, elements, activeLayerId: s.activeLayerId === id ? layers[layers.length - 1].id : s.activeLayerId };
  }),
  addElement: (el) => {
    set((s) => {
      const elements = [...s.elements, { ...el, layerId: s.activeLayerId }];
      persist(s.layers, elements, s.paper);
      return { elements, undoStack: pushSnapshot(s.undoStack, s.elements), redoStack: [], selectedIds: [] };
    });
    return el.id;
  },
  updateElements: (fn) => set((s) => {
    const elements = s.elements.map(fn);
    persist(s.layers, elements, s.paper);
    return { elements };
  }),
  updateLast: (fn) => set((s) => {
    if (!s.elements.length) return s;
    const elements = [...s.elements];
    elements[elements.length - 1] = fn(elements[elements.length - 1]);
    persist(s.layers, elements, s.paper);
    return { elements };
  }),
  removeElements: (ids) => set((s) => {
    if (!ids.length) return s;
    const expandedIds = expandGroupSelection(s.elements, ids);
    const setIds = new Set(expandedIds);
    const elements = s.elements.filter((e) => !setIds.has(e.id));
    persist(s.layers, elements, s.paper);
    return { elements, undoStack: pushSnapshot(s.undoStack, s.elements), redoStack: [], selectedIds: [] };
  }),
  duplicateSelected: () => set((s) => {
    if (!s.selectedIds.length) return s;
    const groupMap = new Map<string, string>();
    const copies = s.elements.filter((e) => s.selectedIds.includes(e.id)).map((e) => {
      let nextGroupId = e.groupId;
      if (e.groupId) {
        if (!groupMap.has(e.groupId)) groupMap.set(e.groupId, crypto.randomUUID());
        nextGroupId = groupMap.get(e.groupId);
      }
      return {
        ...e, id: crypto.randomUUID(), groupId: nextGroupId, fromId: undefined, toId: undefined,
        x: e.x + 24, y: e.y + 24, points: e.points?.map(([px, py, p]) => [px + 24, py + 24, p]),
      };
    });
    const elements = [...s.elements, ...copies];
    persist(s.layers, elements, s.paper);
    return { elements, undoStack: pushSnapshot(s.undoStack, s.elements), redoStack: [], selectedIds: copies.map((c) => c.id) };
  }),
  groupSelected: () => set((s) => {
    const expanded = expandGroupSelection(s.elements, s.selectedIds);
    if (expanded.length < 2) return s;
    const gid = crypto.randomUUID();
    const sel = new Set(expanded);
    const elements = s.elements.map((e) => (sel.has(e.id) ? { ...e, groupId: gid } : e));
    persist(s.layers, elements, s.paper);
    return { elements, selectedIds: expanded, undoStack: pushSnapshot(s.undoStack, s.elements), redoStack: [] };
  }),
  ungroupSelected: () => set((s) => {
    const gids = new Set(s.elements.filter((e) => s.selectedIds.includes(e.id) && e.groupId).map((e) => e.groupId!));
    if (!gids.size) return s;
    const elements = s.elements.map((e) => (e.groupId && gids.has(e.groupId) ? { ...e, groupId: undefined } : e));
    persist(s.layers, elements, s.paper);
    return { elements, undoStack: pushSnapshot(s.undoStack, s.elements), redoStack: [] };
  }),
  flipSelected: (axis) => set((s) => {
    const expanded = expandGroupSelection(s.elements, s.selectedIds);
    const picked = s.elements.filter((e) => expanded.includes(e.id));
    if (!picked.length) return s;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const el of picked) {
      if (el.points && el.points.length) {
        for (const [px, py] of el.points) {
          if (px < minX) minX = px; if (px > maxX) maxX = px;
          if (py < minY) minY = py; if (py > maxY) maxY = py;
        }
      } else {
        const w = el.width || 0, h = el.height || 0;
        if (el.x < minX) minX = el.x; if (el.x + w > maxX) maxX = el.x + w;
        if (el.y < minY) minY = el.y; if (el.y + h > maxY) maxY = el.y + h;
      }
    }
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    const sel = new Set(expanded);
    const elements = s.elements.map((e) => {
      if (!sel.has(e.id)) return e;
      if (e.points && e.points.length) {
        const points = e.points.map(([px, py, pr]) =>
          axis === 'x' ? [2 * cx - px, py, pr ?? 0.5] : [px, 2 * cy - py, pr ?? 0.5]
        );
        return { ...e, points };
      }
      const w = e.width || 0, h = e.height || 0;
      return {
        ...e,
        x: axis === 'x' ? 2 * cx - (e.x + w) : e.x,
        y: axis === 'y' ? 2 * cy - (e.y + h) : e.y,
        flipX: axis === 'x' ? !e.flipX : e.flipX,
        flipY: axis === 'y' ? !e.flipY : e.flipY,
      };
    });
    persist(s.layers, elements, s.paper);
    return { elements, undoStack: pushSnapshot(s.undoStack, s.elements), redoStack: [] };
  }),
  rotateSelected: (deg) => set((s) => {
    const expanded = expandGroupSelection(s.elements, s.selectedIds);
    if (!expanded.length) return s;
    const sel = new Set(expanded);
    const rad = (deg * Math.PI) / 180;
    const elements = s.elements.map((e) => (sel.has(e.id) ? { ...e, rotation: (e.rotation || 0) + rad } : e));
    persist(s.layers, elements, s.paper);
    return { elements, undoStack: pushSnapshot(s.undoStack, s.elements), redoStack: [] };
  }),
  undo: () => set((s) => {
    if (!s.undoStack.length) return s;
    const prev = s.undoStack[s.undoStack.length - 1];
    persist(s.layers, prev, s.paper);
    return {
      elements: prev,
      undoStack: s.undoStack.slice(0, -1),
      redoStack: pushSnapshot(s.redoStack, s.elements),
      selectedIds: [],
    };
  }),
  redo: () => set((s) => {
    if (!s.redoStack.length) return s;
    const next = s.redoStack[s.redoStack.length - 1];
    persist(s.layers, next, s.paper);
    return {
      elements: next,
      undoStack: pushSnapshot(s.undoStack, s.elements),
      redoStack: s.redoStack.slice(0, -1),
      selectedIds: [],
    };
  }),
  loadProject: (data) => set(() => {
    const validPapers: PaperTheme[] = ['alabaster', 'white', 'blueprint', 'dark'];
    const layers = Array.isArray(data?.layers) && data.layers.length
      ? data.layers.slice(0, 50).map((l) => ({ id: String(l.id), name: String(l.name || 'Layer').slice(0, 40), visible: Boolean(l.visible), opacity: Math.min(1, Math.max(0.1, Number(l.opacity) || 1)) }))
      : initLayers;
    const elements = Array.isArray(data?.elements)
      ? data.elements.slice(0, 5000).filter((e) => e && typeof e.x === 'number' && typeof e.y === 'number' && (!e.src || String(e.src).startsWith('data:image/')))
      : [];
    const paper = validPapers.includes(data?.paper as PaperTheme) ? data.paper! : 'alabaster';
    persist(layers, elements, paper);
    return {
      ...(data.id ? { boardId: data.id } : {}),
      ...(data.title ? { boardTitle: data.title } : {}),
      layers, activeLayerId: layers[0].id, elements, paper, selectedIds: [], undoStack: [], redoStack: [], editingTextId: null,
    };
  }),
  clearBoard: () => set((s) => {
    persist(s.layers, [], s.paper);
    return { elements: [], undoStack: pushSnapshot(s.undoStack, s.elements), redoStack: [], selectedIds: [], editingTextId: null };
  }),
}));

loadBoardFromDB().then((data) => {
  if (!data) return;
  useBoardStore.setState((s) => ({
    layers: data.layers.length ? data.layers : s.layers,
    activeLayerId: data.layers[0]?.id || s.activeLayerId,
    elements: data.elements.length ? data.elements : s.elements,
    paper: data.paper || s.paper,
    camera: data.camera || s.camera,
  }));
});
