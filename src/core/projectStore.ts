import { type Project, type Command, type ClipGrade, type Timeline } from './types';

export const DEFAULT_GRADE: ClipGrade = {
  id: 'default',
  lift: { m: 0, r: 0, g: 0, b: 0 },
  gamma: { m: 1, r: 1, g: 1, b: 1 },
  gain: { m: 1, r: 1, g: 1, b: 1 },
  offset: { m: 0, r: 0, g: 0, b: 0 },
  contrast: 1,
  pivot: 0.435,
  saturation: 1,
  hue: 0,
  temperature: 0,
  tint: 0,
  midDetail: 0,
  colorBoost: 0,
  shadows: 0,
  highlights: 0,
  curvesY: [{ x: 0, y: 0 }, { x: 0.5, y: 0.5 }, { x: 1, y: 1 }],
  curvesR: [{ x: 0, y: 0 }, { x: 0.5, y: 0.5 }, { x: 1, y: 1 }],
  curvesG: [{ x: 0, y: 0 }, { x: 0.5, y: 0.5 }, { x: 1, y: 1 }],
  curvesB: [{ x: 0, y: 0 }, { x: 0.5, y: 0.5 }, { x: 1, y: 1 }],
  hueVsHue: [{ x: 0, y: 0.5 }, { x: 0.5, y: 0.5 }, { x: 1, y: 0.5 }],
  hueVsSat: [{ x: 0, y: 0.5 }, { x: 0.5, y: 0.5 }, { x: 1, y: 0.5 }],
  hueVsLum: [{ x: 0, y: 0.5 }, { x: 0.5, y: 0.5 }, { x: 1, y: 0.5 }],
  lumVsSat: [{ x: 0, y: 0.5 }, { x: 0.5, y: 0.5 }, { x: 1, y: 0.5 }],
  satVsSat: [{ x: 0, y: 0.5 }, { x: 0.5, y: 0.5 }, { x: 1, y: 0.5 }],
  bypass: false,
};

export function createInitialProject(): Project {
  const defaultTimeline: Timeline = {
    id: 'tl-main',
    name: 'Timeline 1',
    inFrame: null,
    outFrame: null,
    markers: [],
    buses: [{ id: 'bus-master', name: 'Main Out', channels: 2, sendsTo: [], gainDb: 0, pan: 0 }],
    tracks: [
      { id: 'v2', name: 'V2', type: 'video', locked: false, muted: false, solo: false, armed: false, target: false, syncLock: true, folderId: null, clips: [], transitions: [] },
      { id: 'v1', name: 'V1', type: 'video', locked: false, muted: false, solo: false, armed: true, target: true, syncLock: true, folderId: null, clips: [], transitions: [] },
      { id: 'a1', name: 'A1', type: 'audio', locked: false, muted: false, solo: false, armed: true, target: true, syncLock: true, folderId: null, clips: [], transitions: [] },
      { id: 'a2', name: 'A2', type: 'audio', locked: false, muted: false, solo: false, armed: false, target: false, syncLock: true, folderId: null, clips: [], transitions: [] },
      { id: 's1', name: 'Subtitles', type: 'subtitle', locked: false, muted: false, solo: false, armed: false, target: false, syncLock: true, folderId: null, clips: [], transitions: [] },
    ],
  };

  return {
    schemaVersion: 1,
    id: 'openreel-proj-1',
    name: 'Untitled OpenReel Project',
    updatedAt: new Date().toISOString(),
    useProxies: false,
    settings: {
      width: 1920,
      height: 1080,
      frameRate: { num: 30, den: 1 },
      sampleRate: 48000,
      colorSpace: 'rec709',
    },
    bins: [{ id: 'bin-root', name: 'Master Media', parentId: null }],
    media: [],
    timelines: [defaultTimeline],
    activeTimelineId: 'tl-main',
    grades: { default: DEFAULT_GRADE },
    compNodes: [
      { id: 'n-in', type: 'media-in', label: 'Media In', x: 60, y: 100, inputs: [], params: {} },
      { id: 'n-out', type: 'media-out', label: 'Media Out', x: 380, y: 100, inputs: ['n-in'], params: {} },
    ],
    presets: {},
  };
}

export class CommandHistory {
  private past: Command[] = [];
  private future: Command[] = [];

  execute(project: Project, cmd: Command): Project {
    const next = { ...cmd.apply(project), updatedAt: new Date().toISOString() };
    this.past.push(cmd);
    this.future = [];
    return next;
  }

  undo(project: Project): Project {
    const cmd = this.past.pop();
    if (!cmd) return project;
    this.future.push(cmd);
    return { ...cmd.undo(project), updatedAt: new Date().toISOString() };
  }

  redo(project: Project): Project {
    const cmd = this.future.pop();
    if (!cmd) return project;
    this.past.push(cmd);
    return { ...cmd.apply(project), updatedAt: new Date().toISOString() };
  }

  canUndo(): boolean { return this.past.length > 0; }
  canRedo(): boolean { return this.future.length > 0; }
}

export function detectShortcutClashes(shortcuts: Record<string, string>): string[] {
  const seen = new Map<string, string[]>();
  Object.entries(shortcuts).forEach(([cmd, key]) => {
    const norm = key.trim().toLowerCase();
    if (!norm) return;
    seen.set(norm, [...(seen.get(norm) || []), cmd]);
  });
  const clashes: string[] = [];
  seen.forEach((cmds, key) => {
    if (cmds.length > 1) clashes.push(key + ': ' + cmds.join(' vs '));
  });
  return clashes;
}

const STORAGE_KEY = 'openreel-autosave-v1';

export function saveProjectSnapshot(project: Project): void {
  try {
    const serializable: Project = {
      ...project,
      media: project.media.map((m) => ({ ...m, objectUrl: undefined })),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(serializable));
  } catch {
    // Storage quota guard
  }
}

export function loadProjectSnapshot(): Project | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Project;
    return parsed && parsed.schemaVersion === 1 ? parsed : null;
  } catch {
    return null;
  }
}
