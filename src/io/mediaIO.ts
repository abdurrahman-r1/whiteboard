import { type MediaItem, type RationalFrameRate, type Timeline } from '../core/types';
import { formatTimecode, secondsToFrames } from '../core/frameMath';

export async function computeFileSHA256(file: File | Blob): Promise<string> {
  const buf = await file.arrayBuffer();
  const digest = await crypto.subtle.digest('SHA-256', buf);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function probeMediaFile(
  file: File,
  binId: string | null,
  defaultRate: RationalFrameRate
): Promise<MediaItem> {
  const sha256 = await computeFileSHA256(file);
  const objectUrl = URL.createObjectURL(file);
  const mime = file.type || '';
  const isVideo = mime.startsWith('video/') || /\.(mp4|mov|webm|mkv)$/i.test(file.name);
  const isAudio = mime.startsWith('audio/') || /\.(wav|mp3|aac|ogg|flac)$/i.test(file.name);

  if (isVideo) {
    return new Promise((resolve) => {
      const v = document.createElement('video');
      v.preload = 'metadata';
      v.src = objectUrl;
      v.onloadedmetadata = () => {
        const durFrames = Math.max(1, secondsToFrames(v.duration || 5, defaultRate));
        resolve({
          id: 'med-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
          binId,
          name: file.name,
          path: (file as any).webkitRelativePath || file.name,
          type: 'video',
          durationFrames: durFrames,
          frameRate: defaultRate,
          width: v.videoWidth || 1920,
          height: v.videoHeight || 1080,
          channels: 2,
          sampleRate: 48000,
          timecodeStart: '00:00:00:00',
          metadata: { sizeBytes: file.size, mime },
          rating: 0,
          flag: 'none',
          colorLabel: 'slate',
          tags: [],
          sha256,
          objectUrl,
        });
      };
      v.onerror = () => resolve({
        id: 'med-' + Date.now(),
        binId,
        name: file.name,
        path: file.name,
        type: 'video',
        durationFrames: 150,
        frameRate: defaultRate,
        width: 1920,
        height: 1080,
        channels: 2,
        sampleRate: 48000,
        timecodeStart: '00:00:00:00',
        metadata: { sizeBytes: file.size },
        rating: 0,
        flag: 'none',
        colorLabel: 'slate',
        tags: [],
        sha256,
        objectUrl,
      });
    });
  }

  return {
    id: 'med-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
    binId,
    name: file.name,
    path: (file as any).webkitRelativePath || file.name,
    type: isAudio ? 'audio' : 'image',
    durationFrames: 150,
    frameRate: defaultRate,
    width: 1920,
    height: 1080,
    channels: isAudio ? 2 : 0,
    sampleRate: 48000,
    timecodeStart: '00:00:00:00',
    metadata: { sizeBytes: file.size, mime },
    rating: 0,
    flag: 'none',
    colorLabel: isAudio ? 'emerald' : 'amber',
    tags: [],
    sha256,
    objectUrl,
  };
}

export function exportTimelineEDL(timeline: Timeline, rate: RationalFrameRate): string {
  const lines = ['TITLE: ' + timeline.name, 'FCM: NON-DROP FRAME', ''];
  const v1 = timeline.tracks.find((t) => t.type === 'video');
  v1?.clips.forEach((c, idx) => {
    const num = String(idx + 1).padStart(3, '0');
    lines.push(
      num + '  AX       V     C        ' +
      formatTimecode(c.sourceIn, rate) + ' ' +
      formatTimecode(c.sourceOut, rate) + ' ' +
      formatTimecode(c.timelineStart, rate) + ' ' +
      formatTimecode(c.timelineStart + (c.sourceOut - c.sourceIn), rate)
    );
  });
  return lines.join('\n');
}

export function exportTimelineSRT(timeline: Timeline, rate: RationalFrameRate): string {
  const subTrack = timeline.tracks.find((t) => t.type === 'subtitle');
  if (!subTrack) return '';
  return subTrack.clips
    .map((c, idx) => {
      const startSec = (c.timelineStart * rate.den) / rate.num;
      const endSec = ((c.timelineStart + (c.sourceOut - c.sourceIn)) * rate.den) / rate.num;
      const fmt = (s: number) => {
        const ms = Math.round((s % 1) * 1000);
        const tot = Math.floor(s);
        const hh = String(Math.floor(tot / 3600)).padStart(2, '0');
        const mm = String(Math.floor((tot % 3600) / 60)).padStart(2, '0');
        const ss = String(tot % 60).padStart(2, '0');
        return hh + ':' + mm + ':' + ss + ',' + String(ms).padStart(3, '0');
      };
      return (idx + 1) + '\n' + fmt(startSec) + ' --> ' + fmt(endSec) + '\n' + (c.titleText || 'Subtitle');
    })
    .join('\n\n');
}

export function exportTimelineFCPXML(timeline: Timeline, rate: RationalFrameRate): string {
  const v1 = timeline.tracks.find((t) => t.type === 'video');
  const clipsXml = (v1?.clips || [])
    .map(
      (c) =>
        '          <asset-clip name="' +
        c.id +
        '" offset="' +
        c.timelineStart +
        '/' +
        rate.num +
        's" duration="' +
        (c.sourceOut - c.sourceIn) +
        '/' +
        rate.num +
        's" start="' +
        c.sourceIn +
        '/' +
        rate.num +
        's" />'
    )
    .join('\n');
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<fcpxml version="1.11">',
    '  <resources><format id="r1" frameDuration="' + rate.den + '/' + rate.num + 's" width="1920" height="1080" /></resources>',
    '  <library><event name="OpenReel Export"><project name="' + timeline.name + '">',
    '    <sequence format="r1"><spine>',
    clipsXml,
    '    </spine></sequence>',
    '  </project></event></library>',
    '</fcpxml>',
  ].join('\n');
}

export function exportTimelineOTIO(timeline: Timeline, rate: RationalFrameRate): string {
  const fps = rate.num / Math.max(1, rate.den);
  const otio = {
    OTIO_SCHEMA: 'Timeline.1',
    name: timeline.name,
    tracks: {
      OTIO_SCHEMA: 'Stack.1',
      children: timeline.tracks.map((tr) => ({
        OTIO_SCHEMA: 'Track.1',
        name: tr.name,
        kind: tr.type === 'audio' ? 'Audio' : 'Video',
        children: tr.clips.map((c) => ({
          OTIO_SCHEMA: 'Clip.2',
          name: c.id,
          source_range: {
            OTIO_SCHEMA: 'TimeRange.1',
            start_time: { OTIO_SCHEMA: 'RationalTime.1', value: c.sourceIn, rate: fps },
            duration: { OTIO_SCHEMA: 'RationalTime.1', value: c.sourceOut - c.sourceIn, rate: fps },
          },
        })),
      })),
    },
  };
  return JSON.stringify(otio, null, 2);
}
