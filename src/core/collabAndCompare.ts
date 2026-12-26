import { type Timeline, type Marker } from './types';
import { clipDuration } from './frameMath';

export interface TimelineDiffEntry {
  trackId: string;
  clipId: string;
  status: 'added' | 'removed' | 'moved';
  deltaFrames: number;
}

export function compareTimelines(base: Timeline, revised: Timeline): TimelineDiffEntry[] {
  const diffs: TimelineDiffEntry[] = [];
  for (const revTrack of revised.tracks) {
    const baseTrack = base.tracks.find((t) => t.id === revTrack.id);
    const baseMap = new Map((baseTrack?.clips || []).map((c) => [c.id, c]));
    const revMap = new Map(revTrack.clips.map((c) => [c.id, c]));

    revTrack.clips.forEach((rc) => {
      const bc = baseMap.get(rc.id);
      if (!bc) {
        diffs.push({ trackId: revTrack.id, clipId: rc.id, status: 'added', deltaFrames: clipDuration(rc) });
      } else if (bc.timelineStart !== rc.timelineStart) {
        diffs.push({ trackId: revTrack.id, clipId: rc.id, status: 'moved', deltaFrames: rc.timelineStart - bc.timelineStart });
      }
    });

    (baseTrack?.clips || []).forEach((bc) => {
      if (!revMap.has(bc.id)) {
        diffs.push({ trackId: revTrack.id, clipId: bc.id, status: 'removed', deltaFrames: -clipDuration(bc) });
      }
    });
  }
  return diffs;
}

export function mergeSharedMarkers(local: Marker[], incoming: Marker[]): Marker[] {
  const map = new Map<string, Marker>();
  local.forEach((m) => map.set(m.id, m));
  incoming.forEach((m) => map.set(m.id, m));
  return Array.from(map.values()).sort((a, b) => a.frame - b.frame);
}
