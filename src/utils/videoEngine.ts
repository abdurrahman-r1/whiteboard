import type { BoardElement, Layer, PaperTheme } from '../store/useBoardStore';
import { renderElements } from './render';

export type TrackId = 'V1' | 'V2' | 'A1' | 'A2';
export type TransitionType = 'none' | 'dissolve' | 'fade-black' | 'slide-left';
export type EasingType = 'linear' | 'ease';

export interface GradeSettings {
  exposure: number;
  contrast: number;
  saturation: number;
  temperature: number;
  vignette: number;
}

export interface TimelineClip {
  id: string;
  track: TrackId;
  label: string;
  kind: 'frame' | 'video' | 'audio' | 'title';
  start: number;
  duration: number;
  inPoint: number;
  src: string;
  titleText?: string;
  titleColor?: string;
  titleBg?: string;
  titleSize?: number;
  opacity: number;
  endOpacity: number;
  scale: number;
  endScale: number;
  offsetX: number;
  endOffsetX: number;
  offsetY: number;
  endOffsetY: number;
  rotation: number;
  endRotation: number;
  easing: EasingType;
  volume: number;
  fadeIn: number;
  fadeOut: number;
  transitionIn: TransitionType;
  transitionDur: number;
}

export interface MediaAsset {
  id: string;
  label: string;
  kind: 'frame' | 'video' | 'audio' | 'title';
  src: string;
  titleText?: string;
  defaultDuration: number;
}

export const DEFAULT_GRADE: GradeSettings = {
  exposure: 100,
  contrast: 100,
  saturation: 100,
  temperature: 0,
  vignette: 12,
};

export function formatTimecode(sec: number, fps = 24): string {
  const safe = Math.max(0, sec);
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = Math.floor(safe % 60);
  const f = Math.floor((safe % 1) * fps);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}:${String(f).padStart(2, '0')}`;
}

export function buildFilterCss(g: GradeSettings): string {
  const warm = g.temperature > 0 ? `sepia(${g.temperature * 0.6}%)` : `hue-rotate(${g.temperature * 0.8}deg)`;
  return `brightness(${g.exposure}%) contrast(${g.contrast}%) saturate(${g.saturation}%) ${warm}`;
}

export function evalEase(t: number, easing: EasingType): number {
  const c = Math.min(1, Math.max(0, t));
  return easing === 'ease' ? c * c * (3 - 2 * c) : c;
}

export function generateBoardKeyframes(
  elements: BoardElement[],
  layers: Layer[],
  paper: PaperTheme,
  camera: { x: number; y: number; zoom: number }
): MediaAsset[] {
  const c = document.createElement('canvas');
  c.width = 1280;
  c.height = 720;
  const ctx = c.getContext('2d');
  if (!ctx) return [];

  const visLayers = layers.filter((l) => l.visible);
  const steps: { label: string; els: BoardElement[] }[] = [];
  if (visLayers.length > 1) {
    visLayers.forEach((_, idx) => {
      const allowed = new Set(visLayers.slice(0, idx + 1).map((l) => l.id));
      steps.push({ label: `Reveal Layer ${idx + 1}`, els: elements.filter((e) => allowed.has(e.layerId)) });
    });
  } else {
    const chunk = Math.max(1, Math.ceil(elements.length / 5));
    for (let i = chunk; i <= elements.length; i += chunk) {
      steps.push({ label: `Step ${steps.length + 1}`, els: elements.slice(0, i) });
    }
    if (!steps.length) steps.push({ label: 'Board Snapshot', els: elements });
  }

  return steps.map((st) => {
    renderElements(ctx, st.els, layers, camera, 'none', paper, [], null, [], null, null, null, null, null, () => {});
    return { id: crypto.randomUUID(), label: st.label, kind: 'frame', src: c.toDataURL('image/png'), defaultDuration: 2 };
  });
}

export function drawCompositedFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  clips: TimelineClip[],
  mutedTracks: Set<TrackId>,
  grade: GradeSettings,
  imgCache: Map<string, HTMLImageElement>,
  vidCache: Map<string, HTMLVideoElement>
) {
  ctx.save();
  ctx.fillStyle = '#09090b';
  ctx.fillRect(0, 0, w, h);
  ctx.filter = buildFilterCss(grade);

  for (const track of ['V1', 'V2'] as const) {
    if (mutedTracks.has(track)) continue;
    const active = clips.find((c) => c.track === track && t >= c.start && t <= c.start + c.duration);
    if (!active) continue;
    const localT = t - active.start;
    const p = evalEase(localT / Math.max(0.01, active.duration), active.easing);
    const curScale = active.scale + (active.endScale - active.scale) * p;
    const curX = active.offsetX + (active.endOffsetX - active.offsetX) * p;
    const curY = active.offsetY + (active.endOffsetY - active.offsetY) * p;
    const curRot = ((active.rotation + (active.endRotation - active.rotation) * p) * Math.PI) / 180;
    let alpha = active.opacity + (active.endOpacity - active.opacity) * p;
    let slideX = 0;

    if (active.transitionIn !== 'none' && localT < active.transitionDur) {
      const tr = Math.min(1, localT / Math.max(0.05, active.transitionDur));
      if (active.transitionIn === 'dissolve' || active.transitionIn === 'fade-black') alpha *= tr;
      if (active.transitionIn === 'slide-left') slideX = (1 - tr) * w * 0.35;
    }

    ctx.save();
    ctx.globalAlpha = Math.min(1, Math.max(0, alpha));
    ctx.translate(w / 2 + curX + slideX, h / 2 + curY);
    ctx.rotate(curRot);
    ctx.scale(curScale, curScale);

    if (active.kind === 'title') {
      const txt = active.titleText || active.label;
      const fs = Math.round(((active.titleSize || 42) * w) / 1280);
      ctx.font = `700 ${fs}px Inter, system-ui, sans-serif`;
      const tw = ctx.measureText(txt).width + fs * 1.1;
      const th = fs * 1.65;
      ctx.fillStyle = active.titleBg || 'rgba(15, 15, 20, 0.78)';
      ctx.beginPath();
      ctx.roundRect(-tw / 2, -th / 2, tw, th, 14);
      ctx.fill();
      ctx.fillStyle = active.titleColor || '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(txt, 0, 0);
    } else if (active.kind === 'frame') {
      const im = imgCache.get(active.src);
      if (im && im.complete && im.naturalWidth) {
        const fit = Math.min(w / im.naturalWidth, h / im.naturalHeight);
        const [dw, dh] = [im.naturalWidth * fit, im.naturalHeight * fit];
        ctx.drawImage(im, -dw / 2, -dh / 2, dw, dh);
      }
    } else if (active.kind === 'video') {
      const vid = vidCache.get(active.src);
      if (vid && vid.readyState >= 2) {
        const fit = Math.min(w / (vid.videoWidth || w), h / (vid.videoHeight || h));
        const [dw, dh] = [(vid.videoWidth || w) * fit, (vid.videoHeight || h) * fit];
        ctx.drawImage(vid, -dw / 2, -dh / 2, dw, dh);
      }
    }
    ctx.restore();
  }

  ctx.filter = 'none';
  if (grade.vignette > 0) {
    const grad = ctx.createRadialGradient(w / 2, h / 2, w * 0.28, w / 2, h / 2, w * 0.72);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, `rgba(0,0,0,${Math.min(0.85, grade.vignette / 65)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.restore();
}

export async function renderTimelineWebm(
  clips: TimelineClip[],
  mutedTracks: Set<TrackId>,
  grade: GradeSettings,
  totalDur: number,
  resolution: '720p' | '1080p',
  onProgress: (pct: number) => void
): Promise<Blob> {
  const [w, h] = resolution === '1080p' ? [1920, 1080] : [1280, 720];
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const imgCache = new Map<string, HTMLImageElement>();
  const vidCache = new Map<string, HTMLVideoElement>();
  for (const c of clips) {
    if (c.kind === 'frame' && !imgCache.has(c.src)) {
      const im = new Image();
      im.src = c.src;
      await im.decode().catch(() => {});
      imgCache.set(c.src, im);
    } else if (c.kind === 'video' && !vidCache.has(c.src)) {
      const v = document.createElement('video');
      v.src = c.src;
      v.muted = true;
      v.playsInline = true;
      await new Promise((r) => { v.onloadeddata = r; v.onerror = r; });
      vidCache.set(c.src, v);
    }
  }

  const stream = canvas.captureStream(24);
  let audioCtx: AudioContext | null = null;
  const audioClips = clips.filter((c) => c.kind === 'audio' && !mutedTracks.has(c.track));
  if (audioClips.length > 0) {
    try {
      audioCtx = new AudioContext();
      const dest = audioCtx.createMediaStreamDestination();
      for (const ac of audioClips) {
        const buf = await (await fetch(ac.src)).arrayBuffer();
        const decoded = await audioCtx.decodeAudioData(buf);
        const srcNode = audioCtx.createBufferSource();
        srcNode.buffer = decoded;
        const gainNode = audioCtx.createGain();
        gainNode.gain.setValueAtTime(ac.fadeIn > 0 ? 0.001 : ac.volume, audioCtx.currentTime + ac.start);
        if (ac.fadeIn > 0) gainNode.gain.linearRampToValueAtTime(ac.volume, audioCtx.currentTime + ac.start + ac.fadeIn);
        if (ac.fadeOut > 0) {
          gainNode.gain.setValueAtTime(ac.volume, audioCtx.currentTime + Math.max(ac.start, ac.start + ac.duration - ac.fadeOut));
          gainNode.gain.linearRampToValueAtTime(0.001, audioCtx.currentTime + ac.start + ac.duration);
        }
        srcNode.connect(gainNode).connect(dest);
        srcNode.start(audioCtx.currentTime + ac.start, ac.inPoint, ac.duration);
      }
      dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
    } catch {}
  }

  const rec = new MediaRecorder(stream, { mimeType: 'video/webm' });
  const chunks: BlobPart[] = [];
  rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  const done = new Promise<Blob>((resolve) => {
    rec.onstop = () => { void audioCtx?.close(); resolve(new Blob(chunks, { type: 'video/webm' })); };
  });

  rec.start();
  const step = 1 / 24;
  for (let t = 0; t <= totalDur; t += step) {
    for (const c of clips) {
      if (c.kind === 'video' && t >= c.start && t <= c.start + c.duration) {
        const v = vidCache.get(c.src);
        if (v) v.currentTime = Math.min(v.duration || 10, c.inPoint + (t - c.start));
      }
    }
    drawCompositedFrame(ctx, w, h, t, clips, mutedTracks, grade, imgCache, vidCache);
    onProgress(Math.min(100, Math.round((t / Math.max(0.1, totalDur)) * 100)));
    await new Promise((r) => setTimeout(r, 40));
  }
  rec.stop();
  return done;
}
