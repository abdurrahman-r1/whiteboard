export type WorkspaceId =
  | 'library'
  | 'photo'
  | 'quick-cut'
  | 'edit'
  | 'effects'
  | 'colour'
  | 'audio'
  | 'export';

export interface RationalFrameRate {
  num: number;
  den: number;
}

export interface ProjectSettings {
  width: number;
  height: number;
  frameRate: RationalFrameRate;
  sampleRate: 48000;
  colorSpace: 'rec709' | 'linear-srgb' | 'log-working';
}

export interface Bin {
  id: string;
  name: string;
  parentId: string | null;
  smartRule?: { field: 'rating' | 'type' | 'colorLabel' | 'tag'; op: 'eq' | 'gte' | 'includes'; value: string | number };
}

export interface MediaItem {
  id: string;
  binId: string | null;
  name: string;
  path: string;
  type: 'video' | 'audio' | 'image' | 'vector' | 'html';
  durationFrames: number;
  frameRate: RationalFrameRate;
  width: number;
  height: number;
  channels: number;
  sampleRate: number;
  timecodeStart: string;
  metadata: Record<string, string | number>;
  rating: 0 | 1 | 2 | 3 | 4 | 5;
  flag: 'none' | 'pick' | 'reject';
  colorLabel: string;
  tags: string[];
  sha256?: string;
  proxyUrl?: string;
  objectUrl?: string;
}

export interface Keyframe {
  id: string;
  property: string;
  frame: number;
  value: number;
  easing: 'linear' | 'hold' | 'ease' | 'bezier';
  bezierHandles?: [number, number, number, number];
}

export interface ClipTransform {
  x: number;
  y: number;
  scaleX: number;
  scaleY: number;
  rotation: number;
  cropLeft: number;
  cropRight: number;
  cropTop: number;
  cropBottom: number;
}

export interface Clip {
  id: string;
  mediaId: string;
  timelineStart: number;
  sourceIn: number;
  sourceOut: number;
  speed: number;
  speedCurve: Keyframe[];
  retimeMode: 'nearest' | 'blend' | 'optical-flow';
  transform: ClipTransform;
  opacity: number;
  blendMode: 'normal' | 'multiply' | 'screen' | 'overlay';
  volumeDb: number;
  pan: number;
  pitchSemitones: number;
  effects: string[];
  keyframes: Keyframe[];
  gradeId: string | null;
  linkedClipId: string | null;
  isAdjustment?: boolean;
  titleText?: string;
}

export interface Transition {
  id: string;
  cutFrame: number;
  durationFrames: number;
  type: 'dissolve' | 'wipe' | 'iris' | 'smooth-cut';
}

export interface Track {
  id: string;
  name: string;
  type: 'video' | 'audio' | 'subtitle';
  locked: boolean;
  muted: boolean;
  solo: boolean;
  armed: boolean;
  target: boolean;
  syncLock: boolean;
  folderId: string | null;
  clips: Clip[];
  transitions: Transition[];
}

export interface Marker {
  id: string;
  frame: number;
  durationFrames: number;
  color: string;
  title: string;
  note: string;
  keywords: string[];
}

export interface AudioBus {
  id: string;
  name: string;
  channels: number;
  sendsTo: string[];
  gainDb: number;
  pan: number;
}

export interface Timeline {
  id: string;
  name: string;
  tracks: Track[];
  markers: Marker[];
  buses: AudioBus[];
  inFrame: number | null;
  outFrame: number | null;
}

export interface RGBChannels {
  m: number;
  r: number;
  g: number;
  b: number;
}

export interface ClipGrade {
  id: string;
  lift: RGBChannels;
  gamma: RGBChannels;
  gain: RGBChannels;
  offset: RGBChannels;
  contrast: number;
  pivot: number;
  saturation: number;
  hue: number;
  temperature: number;
  tint: number;
  midDetail: number;
  colorBoost: number;
  shadows: number;
  highlights: number;
  curvesY: { x: number; y: number }[];
  curvesR: { x: number; y: number }[];
  curvesG: { x: number; y: number }[];
  curvesB: { x: number; y: number }[];
  hueVsHue: { x: number; y: number }[];
  hueVsSat: { x: number; y: number }[];
  hueVsLum: { x: number; y: number }[];
  lumVsSat: { x: number; y: number }[];
  satVsSat: { x: number; y: number }[];
  bypass: boolean;
}

export interface CompNode {
  id: string;
  type: 'media-in' | 'media-out' | 'merge' | 'chroma-key' | 'roto-mask' | 'tracker-2d' | 'blur' | 'transform';
  label: string;
  x: number;
  y: number;
  inputs: string[];
  params: Record<string, number | string | boolean>;
}

export interface Project {
  schemaVersion: number;
  id: string;
  name: string;
  updatedAt: string;
  useProxies: boolean;
  settings: ProjectSettings;
  bins: Bin[];
  media: MediaItem[];
  timelines: Timeline[];
  activeTimelineId: string;
  grades: Record<string, ClipGrade>;
  compNodes: CompNode[];
  presets: Record<string, unknown>;
}

export interface Command {
  id: string;
  label: string;
  apply: (project: Project) => Project;
  undo: (project: Project) => Project;
}
