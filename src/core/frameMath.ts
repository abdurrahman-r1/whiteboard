import { type RationalFrameRate, type Clip, type Keyframe } from './types';

export function fpsFloat(rate: RationalFrameRate): number {
  return rate.num / Math.max(1, rate.den);
}

export function framesToSeconds(frames: number, rate: RationalFrameRate): number {
  return (frames * rate.den) / Math.max(1, rate.num);
}

export function secondsToFrames(seconds: number, rate: RationalFrameRate): number {
  return Math.round((seconds * rate.num) / Math.max(1, rate.den));
}

export function formatTimecode(frames: number, rate: RationalFrameRate): string {
  const nominalFps = Math.max(1, Math.round(fpsFloat(rate)));
  const safeFrames = Math.max(0, Math.round(frames));
  const ff = safeFrames % nominalFps;
  const totalSeconds = Math.floor(safeFrames / nominalFps);
  const ss = totalSeconds % 60;
  const mm = Math.floor(totalSeconds / 60) % 60;
  const hh = Math.floor(totalSeconds / 3600);
  const pad = (n: number) => String(n).padStart(2, '0');
  return pad(hh) + ':' + pad(mm) + ':' + pad(ss) + ':' + pad(ff);
}

export function clipDuration(clip: Clip): number {
  return Math.max(1, Math.round((clip.sourceOut - clip.sourceIn) / Math.max(0.05, clip.speed)));
}

export function clipTimelineEnd(clip: Clip): number {
  return clip.timelineStart + clipDuration(clip);
}

export function sortAndValidateTrackClips(clips: Clip[]): Clip[] {
  const sorted = [...clips].sort((a, b) => a.timelineStart - b.timelineStart);
  for (let i = 1; i < sorted.length; i++) {
    const prevEnd = clipTimelineEnd(sorted[i - 1]);
    if (sorted[i].timelineStart < prevEnd) {
      sorted[i] = { ...sorted[i], timelineStart: prevEnd };
    }
  }
  return sorted;
}

export function evaluateKeyframes(keyframes: Keyframe[], property: string, frame: number, fallback: number): number {
  const list = keyframes.filter((k) => k.property === property).sort((a, b) => a.frame - b.frame);
  if (!list.length) return fallback;
  if (frame <= list[0].frame) return list[0].value;
  if (frame >= list[list.length - 1].frame) return list[list.length - 1].value;
  for (let i = 0; i < list.length - 1; i++) {
    const a = list[i];
    const b = list[i + 1];
    if (frame >= a.frame && frame <= b.frame) {
      if (a.easing === 'hold') return a.value;
      let t = (frame - a.frame) / Math.max(1, b.frame - a.frame);
      if (a.easing === 'ease' || a.easing === 'bezier') {
        t = t * t * (3 - 2 * t);
      }
      return a.value + (b.value - a.value) * t;
    }
  }
  return fallback;
}
