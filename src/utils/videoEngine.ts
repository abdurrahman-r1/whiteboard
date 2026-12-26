export type TrackId = 'V1' | 'V2' | 'A1' | 'A2';
export type TransitionType = 'none' | 'dissolve' | 'fade-black' | 'slide-left';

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
  kind: 'frame' | 'video' | 'audio';
  start: number;
  duration: number;
  inPoint: number;
  src: string;
  opacity: number;
  scale: number;
  offsetX: number;
  offsetY: number;
  endScale: number;
  volume: number;
  transitionIn: TransitionType;
  transitionDur: number;
}

export interface MediaAsset {
  id: string;
  label: string;
  kind: 'frame' | 'video' | 'audio';
  src: string;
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

export function drawCompositedFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  clips: TimelineClip[],
  grade: GradeSettings,
  imgCache: Map<string, HTMLImageElement>,
  vidCache: Map<string, HTMLVideoElement>
) {
  ctx.save();
  ctx.fillStyle = '#09090b';
  ctx.fillRect(0, 0, w, h);
  ctx.filter = buildFilterCss(grade);

  for (const track of ['V1', 'V2'] as const) {
    const active = clips.find((c) => c.track === track && t >= c.start && t <= c.start + c.duration);
    if (!active) continue;
    const localT = t - active.start;
    const prog = Math.min(1, Math.max(0, localT / Math.max(0.01, active.duration)));
    const curScale = active.scale + (active.endScale - active.scale) * prog;

    let alpha = active.opacity;
    let slideX = 0;
    if (active.transitionIn !== 'none' && localT < active.transitionDur) {
      const tr = Math.min(1, localT / Math.max(0.05, active.transitionDur));
      if (active.transitionIn === 'dissolve' || active.transitionIn === 'fade-black') alpha *= tr;
      if (active.transitionIn === 'slide-left') slideX = (1 - tr) * w * 0.35;
    }

    ctx.save();
    ctx.globalAlpha = Math.min(1, Math.max(0, alpha));
    ctx.translate(w / 2 + active.offsetX + slideX, h / 2 + active.offsetY);
    ctx.scale(curScale, curScale);

    if (active.kind === 'frame') {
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
  const rec = new MediaRecorder(stream, { mimeType: 'video/webm' });
  const chunks: BlobPart[] = [];
  rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  const done = new Promise<Blob>((resolve) => {
    rec.onstop = () => resolve(new Blob(chunks, { type: 'video/webm' }));
  });

  rec.start();
  const fps = 24;
  const step = 1 / fps;
  for (let t = 0; t <= totalDur; t += step) {
    for (const c of clips) {
      if (c.kind === 'video' && t >= c.start && t <= c.start + c.duration) {
        const v = vidCache.get(c.src);
        if (v) v.currentTime = Math.min(v.duration || 10, c.inPoint + (t - c.start));
      }
    }
    drawCompositedFrame(ctx, w, h, t, clips, grade, imgCache, vidCache);
    onProgress(Math.min(100, Math.round((t / Math.max(0.1, totalDur)) * 100)));
    await new Promise((r) => setTimeout(r, 18));
  }
  rec.stop();
  return done;
}
