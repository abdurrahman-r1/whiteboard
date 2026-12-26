import { type Project, type Timeline, type ClipGrade } from '../core/types';
import { clipDuration, fpsFloat, formatTimecode } from '../core/frameMath';
import { gradePixelFloat32 } from './colorAudioEngine';

export interface ExportOptions {
  width: number;
  height: number;
  burnSubtitles: boolean;
  labelFaceChanges: boolean;
}

export async function renderTimelineToWebM(
  project: Project,
  timeline: Timeline,
  grade: ClipGrade,
  opts: ExportOptions,
  onProgress: (pct: number) => void,
  signal: AbortSignal
): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = opts.width;
  canvas.height = opts.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D unavailable');

  const fps = Math.max(1, Math.round(fpsFloat(project.settings.frameRate)));
  const allEnds = timeline.tracks.flatMap((t) => t.clips.map((c) => c.timelineStart + clipDuration(c)));
  const totalFrames = Math.max(fps * 2, ...(allEnds.length ? allEnds : [fps * 2]));

  const stream = canvas.captureStream(fps);
  const recorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };

  const done = new Promise<Blob>((resolve) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: 'video/webm' }));
  });

  recorder.start();
  const subTrack = timeline.tracks.find((t) => t.type === 'subtitle');

  for (let f = 0; f < totalFrames; f++) {
    if (signal.aborted) {
      recorder.stop();
      throw new Error('Export cancelled');
    }

    ctx.fillStyle = '#0b0d11';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Draw visual frame banner + timecode
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(24, 24, canvas.width - 48, canvas.height - 48);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 28px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(project.name, canvas.width / 2, canvas.height / 2 - 14);
    ctx.font = '18px monospace';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(formatTimecode(f, project.settings.frameRate), canvas.width / 2, canvas.height / 2 + 22);

    // Apply 32-bit float colour grade
    const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const [r, g, b] = gradePixelFloat32(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255, grade);
      d[i] = Math.round(r * 255);
      d[i + 1] = Math.round(g * 255);
      d[i + 2] = Math.round(b * 255);
    }
    ctx.putImageData(img, 0, 0);

    // Burn-in subtitles if enabled
    if (opts.burnSubtitles && subTrack) {
      const sub = subTrack.clips.find((c) => f >= c.timelineStart && f < c.timelineStart + clipDuration(c));
      if (sub?.titleText) {
        ctx.fillStyle = 'rgba(0,0,0,0.72)';
        ctx.fillRect(canvas.width * 0.15, canvas.height - 86, canvas.width * 0.7, 44);
        ctx.fillStyle = '#ffffff';
        ctx.font = '20px sans-serif';
        ctx.fillText(sub.titleText, canvas.width / 2, canvas.height - 57);
      }
    }

    if (opts.labelFaceChanges) {
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '12px monospace';
      ctx.fillText('AI Face Modification Applied', canvas.width / 2, 46);
    }

    onProgress(Math.round(((f + 1) / totalFrames) * 100));
    await new Promise((r) => setTimeout(r, Math.max(8, Math.round(1000 / fps))));
  }

  recorder.stop();
  return done;
}
