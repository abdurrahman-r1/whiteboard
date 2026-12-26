import { type Clip, type Track, type AudioBus } from './types';
import { clipDuration, clipTimelineEnd, sortAndValidateTrackClips } from './frameMath';

export type EditType =
  | 'insert'
  | 'overwrite'
  | 'replace'
  | 'fit-to-fill'
  | 'place-on-top'
  | 'append'
  | 'ripple-overwrite';

export function applyEditToTrack(
  track: Track,
  sourceClip: Clip,
  playheadFrame: number,
  editType: EditType,
  rangeIn?: number | null,
  rangeOut?: number | null
): Track {
  if (track.locked) return track;
  const srcLen = clipDuration(sourceClip);
  let clips = [...track.clips].sort((a, b) => a.timelineStart - b.timelineStart);

  if (editType === 'append') {
    const end = clips.length ? Math.max(...clips.map(clipTimelineEnd)) : 0;
    clips.push({ ...sourceClip, timelineStart: end });
    return { ...track, clips: sortAndValidateTrackClips(clips) };
  }

  if (editType === 'insert') {
    const next: Clip[] = [];
    for (const c of clips) {
      const cEnd = clipTimelineEnd(c);
      if (cEnd <= playheadFrame) {
        next.push(c);
      } else if (c.timelineStart >= playheadFrame) {
        next.push({ ...c, timelineStart: c.timelineStart + srcLen });
      } else {
        const leftFrames = playheadFrame - c.timelineStart;
        const splitSource = c.sourceIn + Math.round(leftFrames * c.speed);
        next.push({ ...c, id: c.id + '-L', sourceOut: splitSource });
        next.push({ ...c, id: c.id + '-R', timelineStart: playheadFrame + srcLen, sourceIn: splitSource });
      }
    }
    next.push({ ...sourceClip, timelineStart: playheadFrame });
    return { ...track, clips: sortAndValidateTrackClips(next) };
  }

  if (editType === 'overwrite') {
    const ovStart = playheadFrame;
    const ovEnd = playheadFrame + srcLen;
    const next: Clip[] = [];
    for (const c of clips) {
      const cEnd = clipTimelineEnd(c);
      if (cEnd <= ovStart || c.timelineStart >= ovEnd) {
        next.push(c);
      } else {
        if (c.timelineStart < ovStart) {
          const keep = ovStart - c.timelineStart;
          next.push({ ...c, id: c.id + '-pre', sourceOut: c.sourceIn + Math.round(keep * c.speed) });
        }
        if (cEnd > ovEnd) {
          const trim = ovEnd - c.timelineStart;
          next.push({ ...c, id: c.id + '-post', timelineStart: ovEnd, sourceIn: c.sourceIn + Math.round(trim * c.speed) });
        }
      }
    }
    next.push({ ...sourceClip, timelineStart: ovStart });
    return { ...track, clips: sortAndValidateTrackClips(next) };
  }

  if (editType === 'replace') {
    const targetIdx = clips.findIndex((c) => playheadFrame >= c.timelineStart && playheadFrame < clipTimelineEnd(c));
    if (targetIdx === -1) return track;
    const target = clips[targetIdx];
    const targetDur = clipDuration(target);
    clips[targetIdx] = {
      ...sourceClip,
      timelineStart: target.timelineStart,
      sourceOut: sourceClip.sourceIn + Math.round(targetDur * sourceClip.speed),
    };
    return { ...track, clips: sortAndValidateTrackClips(clips) };
  }

  if (editType === 'ripple-overwrite') {
    const targetIdx = clips.findIndex((c) => playheadFrame >= c.timelineStart && playheadFrame < clipTimelineEnd(c));
    if (targetIdx === -1) return track;
    const target = clips[targetIdx];
    const delta = srcLen - clipDuration(target);
    clips[targetIdx] = { ...sourceClip, timelineStart: target.timelineStart };
    for (let i = targetIdx + 1; i < clips.length; i++) {
      clips[i] = { ...clips[i], timelineStart: clips[i].timelineStart + delta };
    }
    return { ...track, clips: sortAndValidateTrackClips(clips) };
  }

  if (editType === 'fit-to-fill') {
    const start = rangeIn ?? playheadFrame;
    const end = rangeOut && rangeOut > start ? rangeOut : start + srcLen;
    const rangeLen = Math.max(1, end - start);
    const rawSourceLen = Math.max(1, sourceClip.sourceOut - sourceClip.sourceIn);
    const fittedSpeed = rawSourceLen / rangeLen;
    const fitted: Clip = { ...sourceClip, timelineStart: start, speed: fittedSpeed };
    return applyEditToTrack(track, fitted, start, 'overwrite');
  }

  return track;
}

export type TrimMode = 'ripple' | 'roll' | 'slip' | 'slide';

export function applyTrimToTrack(
  track: Track,
  clipId: string,
  edge: 'in' | 'out' | 'body',
  deltaFrames: number,
  mode: TrimMode,
  mediaMaxFrames: number
): Track {
  if (track.locked || deltaFrames === 0) return track;
  const clips = [...track.clips].sort((a, b) => a.timelineStart - b.timelineStart);
  const idx = clips.findIndex((c) => c.id === clipId);
  if (idx === -1) return track;
  const c = clips[idx];

  if (mode === 'slip') {
    const clamped = Math.max(-c.sourceIn, Math.min(mediaMaxFrames - c.sourceOut, deltaFrames));
    clips[idx] = { ...c, sourceIn: c.sourceIn + clamped, sourceOut: c.sourceOut + clamped };
    return { ...track, clips };
  }

  if (mode === 'slide') {
    const prev = idx > 0 ? clips[idx - 1] : null;
    const next = idx < clips.length - 1 ? clips[idx + 1] : null;
    let d = deltaFrames;
    if (prev) d = Math.max(-(clipDuration(prev) - 1), d);
    if (next) d = Math.min(clipDuration(next) - 1, d);
    if (prev) clips[idx - 1] = { ...prev, sourceOut: prev.sourceOut + Math.round(d * prev.speed) };
    clips[idx] = { ...c, timelineStart: c.timelineStart + d };
    if (next) {
      clips[idx + 1] = {
        ...next,
        timelineStart: next.timelineStart + d,
        sourceIn: next.sourceIn + Math.round(d * next.speed),
      };
    }
    return { ...track, clips: sortAndValidateTrackClips(clips) };
  }

  if (mode === 'roll') {
    if (edge === 'out' && idx < clips.length - 1) {
      const next = clips[idx + 1];
      const d = Math.max(-(clipDuration(c) - 1), Math.min(clipDuration(next) - 1, deltaFrames));
      clips[idx] = { ...c, sourceOut: c.sourceOut + Math.round(d * c.speed) };
      clips[idx + 1] = {
        ...next,
        timelineStart: next.timelineStart + d,
        sourceIn: next.sourceIn + Math.round(d * next.speed),
      };
    }
    return { ...track, clips: sortAndValidateTrackClips(clips) };
  }

  // Ripple trim
  if (edge === 'out') {
    const maxGrow = mediaMaxFrames - c.sourceOut;
    const d = Math.max(-(clipDuration(c) - 1), Math.min(maxGrow, deltaFrames));
    clips[idx] = { ...c, sourceOut: c.sourceOut + Math.round(d * c.speed) };
    for (let i = idx + 1; i < clips.length; i++) {
      clips[i] = { ...clips[i], timelineStart: clips[i].timelineStart + d };
    }
  } else if (edge === 'in') {
    const d = Math.max(-c.sourceIn, Math.min(clipDuration(c) - 1, deltaFrames));
    clips[idx] = { ...c, sourceIn: c.sourceIn + Math.round(d * c.speed) };
    for (let i = idx + 1; i < clips.length; i++) {
      clips[i] = { ...clips[i], timelineStart: clips[i].timelineStart - d };
    }
  }
  return { ...track, clips: sortAndValidateTrackClips(clips) };
}

export function hasBusRoutingLoop(buses: AudioBus[]): boolean {
  const map = new Map<string, string[]>();
  buses.forEach((b) => map.set(b.id, b.sendsTo));
  const visiting = new Set<string>();
  const visited = new Set<string>();
  const dfs = (id: string): boolean => {
    if (visiting.has(id)) return true;
    if (visited.has(id)) return false;
    visiting.add(id);
    for (const target of map.get(id) || []) {
      if (dfs(target)) return true;
    }
    visiting.delete(id);
    visited.add(id);
    return false;
  };
  return buses.some((b) => dfs(b.id));
}
