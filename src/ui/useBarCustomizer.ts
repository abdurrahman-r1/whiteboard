import { useEffect, useState } from 'react';
import { STUDIO_THEMES, type StudioThemeId } from './studioThemes';

export type BarDensity = 'compact' | 'standard' | 'spacious';
export type WbToolDock = 'bottom' | 'left' | 'top' | 'right';
export type FontChoice = 'theme' | 'sans' | 'mono' | 'serif';

export type StudioBarItemId =
  | 'sequences'
  | 'timecode'
  | 'theme'
  | 'dualViewer'
  | 'undoRedo'
  | 'save'
  | 'reset'
  | 'keys'
  | 'whiteboard'
  | 'export';

export type WbBarItemId =
  | 'undoRedo'
  | 'ink'
  | 'paper'
  | 'zoom'
  | 'gridSnap'
  | 'insert'
  | 'power'
  | 'gallery'
  | 'layers'
  | 'ai'
  | 'keys'
  | 'theme'
  | 'studio';

export interface BarCustomConfig {
  followThemeLayout: boolean;
  density: BarDensity;
  font: FontChoice;
  studioWorkspacePos: 'bottom' | 'top';
  studioMediaSide: 'left' | 'right';
  wbToolDock: WbToolDock;
  studioItems: StudioBarItemId[];
  wbItems: WbBarItemId[];
}

export const ALL_STUDIO_ITEMS: { id: StudioBarItemId; label: string }[] = [
  { id: 'sequences', label: 'Sequence Tabs' },
  { id: 'timecode', label: 'Timecode & Shuttle' },
  { id: 'theme', label: 'NLE Theme Dropdown' },
  { id: 'dualViewer', label: '1-Up / 2-Up Monitor' },
  { id: 'undoRedo', label: 'Undo / Redo' },
  { id: 'save', label: 'Save Snapshot' },
  { id: 'reset', label: 'Reset Edits' },
  { id: 'keys', label: 'Shortcut Map' },
  { id: 'whiteboard', label: 'Whiteboard Switch' },
  { id: 'export', label: 'Export Button' },
];

export const ALL_WB_ITEMS: { id: WbBarItemId; label: string }[] = [
  { id: 'undoRedo', label: 'Undo / Redo' },
  { id: 'ink', label: 'Ink Color & Stroke Size' },
  { id: 'paper', label: 'Canvas Paper Swatches' },
  { id: 'zoom', label: 'Zoom Controls' },
  { id: 'gridSnap', label: 'Grid & Snap Toggle' },
  { id: 'insert', label: 'Insert Table & Chart' },
  { id: 'power', label: 'Auto-Tidy, Group & Present' },
  { id: 'gallery', label: 'Saved Canvases' },
  { id: 'layers', label: 'Layers Drawer' },
  { id: 'ai', label: 'AI Copilot' },
  { id: 'keys', label: 'Keyboard Shortcuts' },
  { id: 'theme', label: 'NLE Theme Dropdown' },
  { id: 'studio', label: 'Video Studio Switch' },
];

const KEY = 'openreel-bar-customizer-v1';

const DEFAULT_CFG: BarCustomConfig = {
  followThemeLayout: true,
  density: 'compact',
  font: 'theme',
  studioWorkspacePos: 'bottom',
  studioMediaSide: 'left',
  wbToolDock: 'bottom',
  studioItems: ALL_STUDIO_ITEMS.map((i) => i.id),
  wbItems: ALL_WB_ITEMS.map((i) => i.id),
};

function readCfg(): BarCustomConfig {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...DEFAULT_CFG, ...JSON.parse(raw) };
  } catch {}
  return DEFAULT_CFG;
}

export function useBarCustomizer(themeId: StudioThemeId) {
  const [cfg, setCfg] = useState<BarCustomConfig>(readCfg);

  useEffect(() => {
    const sync = () => setCfg(readCfg());
    window.addEventListener('openreel-bars-change', sync);
    return () => window.removeEventListener('openreel-bars-change', sync);
  }, []);

  const update = (patch: Partial<BarCustomConfig>) => {
    setCfg((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(KEY, JSON.stringify(next));
        window.dispatchEvent(new Event('openreel-bars-change'));
      } catch {}
      return next;
    });
  };

  const resetBars = () => {
    try {
      localStorage.removeItem(KEY);
      window.dispatchEvent(new Event('openreel-bars-change'));
    } catch {}
    setCfg(DEFAULT_CFG);
  };

  const t = STUDIO_THEMES[themeId];
  const density: BarDensity = cfg.followThemeLayout ? t.barDensity : cfg.density;
  const studioWorkspacePos = cfg.followThemeLayout ? t.studioWorkspacePos : cfg.studioWorkspacePos;
  const studioMediaSide = cfg.followThemeLayout ? t.studioMediaSide : cfg.studioMediaSide;
  const wbToolDock: WbToolDock = cfg.followThemeLayout ? t.wbToolDock : cfg.wbToolDock;
  const fontClass =
    cfg.font === 'theme'
      ? t.fontClass
      : cfg.font === 'mono'
        ? 'font-mono tracking-tight'
        : cfg.font === 'serif'
          ? 'font-serif'
          : 'font-sans';

  const densityPad =
    density === 'compact'
      ? 'py-0.5 px-1.5 text-[10px] gap-1'
      : density === 'spacious'
        ? 'py-2 px-3 text-xs gap-2'
        : 'py-1 px-2 text-[11px] gap-1.5';

  return {
    cfg,
    update,
    resetBars,
    density,
    densityPad,
    fontClass,
    studioWorkspacePos,
    studioMediaSide,
    wbToolDock,
  };
}
