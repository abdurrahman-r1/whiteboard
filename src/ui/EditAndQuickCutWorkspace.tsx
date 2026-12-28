import { defaultLocalAIService, type TranscriptSegment } from '../ai/aiPipeline';
import { StabilizeAndLookPanel } from "./StabilizeAndLookPanel";
import { SourceTapeAndCollabBar } from "./SourceTapeAndCollabBar";
import { ABCutTrimmerModal } from "./ABCutTrimmerModal";
import { KeyframeCurveEditor } from "./KeyframeCurveEditor";
import React, { useState } from 'react';
import { Lock, Unlock, Volume2, VolumeX, Flag, Sparkles, Grid, Scissors } from 'lucide-react';
import { clipTimelineEnd, sortAndValidateTrackClips } from '../core/frameMath';
import { type Project, type Timeline, type Clip } from '../core/types';
import { clipDuration, formatTimecode, fpsFloat } from '../core/frameMath';
import { detectBeatFramesFromMedia } from '../engine/audioSync';
import { registerContextMenuResolver } from '../utils/contextMenuBus';
import { applyTrimToTrack, type TrimMode } from '../core/timelineOps';
import { STUDIO_THEMES, type StudioThemeTokens } from './studioThemes';

export const EditAndQuickCutWorkspace: React.FC<{
  project: Project;
  timeline: Timeline;
  playhead: number;
  trimMode: TrimMode;
  isQuickCut: boolean;
  theme?: StudioThemeTokens;
  onSeek: (frame: number) => void;
  onUpdateTimeline: (label: string, updater: (tl: Timeline) => Timeline) => void;
}> = ({ project, timeline, playhead, trimMode, isQuickCut, theme = STUDIO_THEMES.resolve, onSeek, onUpdateTimeline }) => {
  const [selectedClipId, setSelectedClipId] = useState<string | null>(null);
  const [inspectorOpen, setInspectorOpen] = useState(() => typeof window !== 'undefined' ? window.innerWidth >= 1280 : true);
  const [maxShotFrames, setMaxShotFrames] = useState(180);
  const [minJumpFrames, setMinJumpFrames] = useState(18);
  const [multicamOpen, setMulticamOpen] = useState(false);
  const [activeAngle, setActiveAngle] = useState(1);
  const [subtitleInput, setSubtitleInput] = useState('');
  const [abCutIndex, setAbCutIndex] = useState<number | null>(null);
  const [copiedClip, setCopiedClip] = useState<Clip | null>(null);
  const [timelineScale, setTimelineScale] = useState(2);
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [followPlayhead, setFollowPlayhead] = useState(true);
  const timelineScrollRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    if (!followPlayhead || !timelineScrollRef.current) return;
    const el = timelineScrollRef.current;
    const px = playhead * timelineScale;
    if (px < el.scrollLeft || px > el.scrollLeft + el.clientWidth - 140) {
      el.scrollLeft = Math.max(0, px - 120);
    }
  }, [playhead, timelineScale, followPlayhead]);
  const [wavePeaks, setWavePeaks] = useState<Record<string, number[]>>({});
  const lastScrubTsRef = React.useRef(0);
  const playScrubBlip = (frame: number) => {
    const now = performance.now();
    if (now - lastScrubTsRef.current < 45) return;
    lastScrubTsRef.current = now;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    try {
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.frequency.value = 340 + (frame % 12) * 28;
      g.gain.setValueAtTime(0.035, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.025);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.03);
      setTimeout(() => ctx.close(), 60);
    } catch {}
  };

  React.useEffect(() => {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    for (const m of project.media) {
      if (!m.objectUrl || wavePeaks[m.id]) continue;
      fetch(m.objectUrl)
        .then((r) => r.arrayBuffer())
        .then((buf) => {
          const ctx = new AudioCtx();
          return ctx.decodeAudioData(buf).finally(() => ctx.close());
        })
        .then((audioBuf) => {
          const ch = audioBuf.getChannelData(0);
          const bins = 64;
          const step = Math.max(1, Math.floor(ch.length / bins));
          const peaks: number[] = [];
          for (let i = 0; i < bins; i++) {
            let max = 0;
            for (let j = i * step; j < Math.min(ch.length, (i + 1) * step); j += 8) {
              const v = Math.abs(ch[j]);
              if (v > max) max = v;
            }
            peaks.push(Math.max(0.12, Math.min(1, max * 1.35)));
          }
          setWavePeaks((prev) => ({ ...prev, [m.id]: peaks }));
        })
        .catch(() => {
          setWavePeaks((prev) => ({
            ...prev,
            [m.id]: Array.from({ length: 64 }, (_, i) => 0.25 + 0.65 * Math.abs(Math.sin(i * 0.55))),
          }));
        });
    }
  }, [project.media, wavePeaks]);

  const allClips = timeline.tracks.flatMap((t) => t.clips);
  const selectedClip = allClips.find((c) => c.id === selectedClipId) || allClips[0] || null;

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)) return;
      if (e.shiftKey && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        const maxEnd = Math.max(120, ...timeline.tracks.flatMap((t) => t.clips.map((c) => clipTimelineEnd(c))));
        setTimelineScale(Math.max(0.35, Math.min(6, +(680 / maxEnd).toFixed(2))));
      } else if (!e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === 'q') {
        e.preventDefault();
        onUpdateTimeline('Ripple Trim Start to Playhead', (tl) => ({
          ...tl,
          tracks: tl.tracks.map((t) => {
            if (t.locked) return t;
            const hit = t.clips.find((c) => playhead > c.timelineStart && playhead < clipTimelineEnd(c));
            if (!hit) return t;
            const trimFrames = playhead - hit.timelineStart;
            return {
              ...t,
              clips: sortAndValidateTrackClips(
                t.clips.map((c) =>
                  c.id === hit.id
                    ? { ...c, timelineStart: hit.timelineStart, sourceIn: c.sourceIn + Math.round(trimFrames * c.speed) }
                    : c.timelineStart > hit.timelineStart
                    ? { ...c, timelineStart: Math.max(0, c.timelineStart - trimFrames) }
                    : c
                )
              ),
            };
          }),
        }));
      } else if (!e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === 'w') {
        e.preventDefault();
        onUpdateTimeline('Ripple Trim End to Playhead', (tl) => ({
          ...tl,
          tracks: tl.tracks.map((t) => {
            if (t.locked) return t;
            const hit = t.clips.find((c) => playhead > c.timelineStart && playhead < clipTimelineEnd(c));
            if (!hit) return t;
            const oldEnd = clipTimelineEnd(hit);
            const trimFrames = oldEnd - playhead;
            const newLen = playhead - hit.timelineStart;
            return {
              ...t,
              clips: sortAndValidateTrackClips(
                t.clips.map((c) =>
                  c.id === hit.id
                    ? { ...c, sourceOut: c.sourceIn + Math.max(1, Math.round(newLen * c.speed)) }
                    : c.timelineStart >= oldEnd
                    ? { ...c, timelineStart: Math.max(0, c.timelineStart - trimFrames) }
                    : c
                )
              ),
            };
          }),
        }));
      } else if (!e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        onUpdateTimeline('Blade Split', (tl) => ({
          ...tl,
          tracks: tl.tracks.map((tr) => {
            if (tr.locked) return tr;
            const next: Clip[] = [];
            for (const c of tr.clips) {
              const end = clipTimelineEnd(c);
              if (playhead > c.timelineStart && playhead < end) {
                const leftLen = playhead - c.timelineStart;
                const splitSrc = c.sourceIn + Math.round(leftLen * c.speed);
                next.push({ ...c, id: c.id + '-A', sourceOut: splitSrc });
                next.push({ ...c, id: c.id + '-B', timelineStart: playhead, sourceIn: splitSrc });
              } else {
                next.push(c);
              }
            }
            return { ...tr, clips: sortAndValidateTrackClips(next) };
          }),
        }));
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedClip) {
        e.preventDefault();
        const delDur = clipDuration(selectedClip);
        const delStart = selectedClip.timelineStart;
        onUpdateTimeline('Ripple Delete Clip', (tl) => ({
          ...tl,
          tracks: tl.tracks.map((tr) => {
            if (tr.locked || !tr.clips.some((c) => c.id === selectedClip.id)) return tr;
            const remaining = tr.clips
              .filter((c) => c.id !== selectedClip.id)
              .map((c) => (e.shiftKey && c.timelineStart > delStart ? { ...c, timelineStart: Math.max(0, c.timelineStart - delDur) } : c));
            return { ...tr, clips: sortAndValidateTrackClips(remaining) };
          }),
        }));
        setSelectedClipId(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [timeline, playhead, selectedClip, onUpdateTimeline]);

  React.useEffect(() => {
    return registerContextMenuResolver((zone, targetId) => {
      if (zone === 'timeline-clip' && targetId) {
        const clip = allClips.find((c) => c.id === targetId);
        if (!clip) return null;
        setSelectedClipId(clip.id);
        return {
          title: `Clip · ${clip.titleText || clip.id}`,
          x: 0,
          y: 0,
          items: [
            {
              id: 'split',
              label: 'Blade Split at Playhead',
              shortcut: 'B',
              action: () => onUpdateTimeline('Blade Split', (tl) => ({
                ...tl,
                tracks: tl.tracks.map((tr) => {
                  if (tr.locked) return tr;
                  const next: Clip[] = [];
                  for (const c of tr.clips) {
                    const end = clipTimelineEnd(c);
                    if (c.id === clip.id && playhead > c.timelineStart && playhead < end) {
                      const leftLen = playhead - c.timelineStart;
                      const splitSrc = c.sourceIn + Math.round(leftLen * c.speed);
                      next.push({ ...c, id: c.id + '-A', sourceOut: splitSrc });
                      next.push({ ...c, id: c.id + '-B', timelineStart: playhead, sourceIn: splitSrc });
                    } else next.push(c);
                  }
                  return { ...tr, clips: sortAndValidateTrackClips(next) };
                }),
              })),
            },
            {
              id: 'dup',
              label: 'Duplicate Clip',
              action: () => onUpdateTimeline('Duplicate Clip', (tl) => ({
                ...tl,
                tracks: tl.tracks.map((tr) =>
                  tr.clips.some((x) => x.id === clip.id)
                    ? { ...tr, clips: sortAndValidateTrackClips([...tr.clips, { ...clip, id: 'dup-' + Date.now(), timelineStart: clipTimelineEnd(clip) }]) }
                    : tr
                ),
              })),
            },
            {
              id: 'pip',
              label: 'Apply PiP Corner Preset',
              dividerBefore: true,
              action: () => onUpdateTimeline('PiP Preset', (tl) => ({
                ...tl,
                tracks: tl.tracks.map((tr) => ({
                  ...tr,
                  clips: tr.clips.map((c) => (c.id === clip.id ? { ...c, transform: { ...c.transform, x: 180, y: 100, scaleX: 0.35, scaleY: 0.35 } } : c)),
                })),
              })),
            },
            {
              id: 'reset-t',
              label: 'Reset Clip Transform',
              action: () => onUpdateTimeline('Reset Transform', (tl) => ({
                ...tl,
                tracks: tl.tracks.map((tr) => ({
                  ...tr,
                  clips: tr.clips.map((c) => (c.id === clip.id ? { ...c, transform: { ...c.transform, x: 0, y: 0, scaleX: 1, scaleY: 1, rotation: 0 } } : c)),
                })),
              })),
            },
            {
              id: 'del-c',
              label: 'Ripple Delete Clip',
              danger: true,
              dividerBefore: true,
              action: () => onUpdateTimeline('Delete Clip', (tl) => ({
                ...tl,
                tracks: tl.tracks.map((tr) => ({ ...tr, clips: tr.clips.filter((c) => c.id !== clip.id) })),
              })),
            },
          ],
        };
      }
      if (zone === 'timeline-area') {
        return {
          title: 'Sequence Timeline',
          x: 0,
          y: 0,
          items: [
            { id: 'mk', label: 'Add Timeline Marker', shortcut: 'M', action: addMarkerAtPlayhead },
            {
              id: 'beats',
              label: 'Auto-Detect Audio Beats',
              action: async () => {
                const targetMedia = project.media[0];
                const beats = await detectBeatFramesFromMedia(targetMedia?.objectUrl, fpsFloat(project.settings.frameRate), targetMedia?.durationFrames || 240);
                onUpdateTimeline('Detect Audio Beats', (tl) => ({
                  ...tl,
                  markers: [
                    ...tl.markers.filter((m) => !m.id.startsWith('beat-')),
                    ...beats.map((frame, i) => ({ id: 'beat-' + frame + '-' + i, frame, durationFrames: 1, color: '#f59e0b', title: 'Beat ' + (i + 1), note: 'Transient peak', keywords: ['beat'] })),
                  ],
                }));
              },
            },
          ],
        };
      }
      return null;
    });
  });

  const updateSelectedClip = (patch: Partial<Clip>) => {
    if (!selectedClip) return;
    onUpdateTimeline('Update Clip Inspector', (tl) => ({
      ...tl,
      tracks: tl.tracks.map((tr) => ({
        ...tr,
        clips: tr.clips.map((c) => (c.id === selectedClip.id ? { ...c, ...patch } : c)),
      })),
    }));
  };

  const addMarkerAtPlayhead = () => {
    onUpdateTimeline('Add Marker', (tl) => ({
      ...tl,
      markers: [
        ...tl.markers,
        { id: 'mk-' + Date.now(), frame: playhead, durationFrames: 1, color: '#38bdf8', title: 'Marker ' + (tl.markers.length + 1), note: '', keywords: [] },
      ],
    }));
  };

  const addSubtitleAtPlayhead = () => {
    if (!subtitleInput.trim()) return;
    onUpdateTimeline('Add Subtitle', (tl) => ({
      ...tl,
      tracks: tl.tracks.map((tr) =>
        tr.type !== 'subtitle'
          ? tr
          : {
              ...tr,
              clips: [
                ...tr.clips,
                {
                  id: 'sub-' + Date.now(),
                  mediaId: 'subtitle',
                  timelineStart: playhead,
                  sourceIn: 0,
                  sourceOut: 60,
                  speed: 1,
                  speedCurve: [],
                  retimeMode: 'nearest',
                  transform: { x: 0, y: 0, scaleX: 1, scaleY: 1, rotation: 0, cropLeft: 0, cropRight: 0, cropTop: 0, cropBottom: 0 },
                  opacity: 1,
                  blendMode: 'normal',
                  volumeDb: 0,
                  pan: 0,
                  pitchSemitones: 0,
                  effects: [],
                  keyframes: [],
                  gradeId: null,
                  linkedClipId: null,
                  titleText: subtitleInput.trim(),
                },
              ],
            }
      ),
    }));
    setSubtitleInput('');
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-2 h-full min-h-0 text-xs overflow-y-auto xl:overflow-hidden">
      <div data-ctx-zone="timeline-area" className={`${inspectorOpen ? "xl:col-span-9" : "xl:col-span-12"} flex flex-col gap-1.5 min-h-[240px] min-w-0`}>
        <div className={`flex flex-wrap items-center justify-between gap-2 ${theme.subPanel} px-2.5 py-1.5`}>
          <div className="flex items-center gap-1.5">
            <button onClick={() => onUpdateTimeline("Blade Split", (tl) => ({
              ...tl,
              tracks: tl.tracks.map((tr) => {
                if (tr.locked) return tr;
                const next: Clip[] = [];
                for (const c of tr.clips) {
                  const end = clipTimelineEnd(c);
                  if (playhead > c.timelineStart && playhead < end) {
                    const leftLen = playhead - c.timelineStart;
                    const splitSrc = c.sourceIn + Math.round(leftLen * c.speed);
                    next.push({ ...c, id: c.id + "-A", sourceOut: splitSrc });
                    next.push({ ...c, id: c.id + "-B", timelineStart: playhead, sourceIn: splitSrc });
                  } else {
                    next.push(c);
                  }
                }
                return { ...tr, clips: sortAndValidateTrackClips(next) };
              }),
            }))} className="px-2 py-0.5 rounded bg-[#232732] hover:bg-[#2d3240] flex items-center gap-1 text-[11px]" title="Split Clips at Playhead (B)">
              <Scissors className="w-3 h-3 ${theme.accentText}" /> Split
            </button>
            <button onClick={addMarkerAtPlayhead} className="px-2 py-0.5 bg-[#1c2029] hover:bg-[#252a36] border border-[#282d3a] flex items-center gap-1 text-[11px]">
              <Flag className="w-3 h-3 text-sky-400" /> Marker
            </button>
            <button onClick={async () => {
              const targetMedia = (selectedClip ? project.media.find((m) => m.id === selectedClip.mediaId) : null) || project.media[0];
              const fps = fpsFloat(project.settings.frameRate);
              const beats = await detectBeatFramesFromMedia(targetMedia?.objectUrl, fps, targetMedia?.durationFrames || 240);
              onUpdateTimeline("Detect Audio Beats", (tl) => ({
                ...tl,
                markers: [
                  ...tl.markers.filter((m) => !m.id.startsWith("beat-")),
                  ...beats.map((frame, i) => ({
                    id: "beat-" + frame + "-" + i,
                    frame,
                    durationFrames: 1,
                    color: "#f59e0b",
                    title: "Beat " + (i + 1),
                    note: "Transient peak",
                    keywords: ["beat"],
                  })),
                ],
              }));
            }} className="px-2 py-0.5 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 ${theme.accentText} text-[11px]" title="Detect Audio Transients & Drop Beat Markers">
              Auto-Beats
            </button>
            <button
              onClick={() => {
                const beats = timeline.markers.filter((m) => m.id.startsWith('beat-')).map((m) => m.frame).sort((a, b) => a - b);
                if (beats.length < 2) return;
                onUpdateTimeline('Auto-Cut to Beats', (tl) => ({
                  ...tl,
                  tracks: tl.tracks.map((t) => {
                    if (t.id !== 'v1' || t.locked || !t.clips.length) return t;
                    const baseClip = t.clips[0];
                    const nextClips: Clip[] = [];
                    for (let i = 0; i < beats.length - 1; i++) {
                      const stF = beats[i];
                      const len = Math.max(4, beats[i + 1] - stF);
                      const srcOffset = (i * 15) % Math.max(1, baseClip.sourceOut - baseClip.sourceIn - len);
                      nextClips.push({
                        ...baseClip,
                        id: `beatcut-${i}-${Date.now()}`,
                        timelineStart: stF,
                        sourceIn: baseClip.sourceIn + srcOffset,
                        sourceOut: baseClip.sourceIn + srcOffset + len,
                      });
                    }
                    return { ...t, clips: sortAndValidateTrackClips(nextClips) };
                  }),
                }));
              }}
              className={`px-2 py-0.5 ${theme.btn} text-[11px]`}
              title="Slice V1 clips onto detected Beat Markers"
            >
              Beat-Cut
            </button>
            <button onClick={() => setMulticamOpen((v) => !v)} className={multicamOpen ? 'px-2 py-0.5 rounded bg-slate-700 text-stone-100 flex items-center gap-1 text-[11px]' : 'px-2 py-0.5 rounded bg-[#232732] text-stone-300 flex items-center gap-1 text-[11px]'}>
              <Grid className="w-3 h-3" /> Multicam (Cam {activeAngle})
            </button>
            <input
              value={subtitleInput}
              onChange={(e) => setSubtitleInput(e.target.value)}
              placeholder="Subtitle / Lower-third text..."
              className="bg-[#101216] border border-[#282c37] rounded px-2 py-0.5 text-[11px] w-44"
            />
            <button onClick={addSubtitleAtPlayhead} className="px-2 py-0.5 rounded bg-slate-700 hover:bg-slate-600 text-[11px]">+ Title/Sub</button>
            <label className={`px-2 py-0.5 ${theme.btn} text-[11px] cursor-pointer`} title="Import .SRT Subtitle File onto S1 Track">
              + .SRT
              <input
                type="file"
                accept=".srt"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const fps = fpsFloat(project.settings.frameRate);
                  const parseTs = (tc: string) => {
                    const m = tc.trim().match(/(\d+):(\d+):(\d+)[,.](\d+)/);
                    if (!m) return 0;
                    const sec = +m[1] * 3600 + +m[2] * 60 + +m[3] + +m[4] / 1000;
                    return Math.round(sec * fps);
                  };
                  const r = new FileReader();
                  r.onload = () => {
                    const blocks = String(r.result || '').replace(/\r/g, '').trim().split(/\n\n+/);
                    const parsedClips: Clip[] = [];
                    for (const blk of blocks) {
                      const lines = blk.split('\n');
                      const timeLine = lines.find((l) => l.includes('-->'));
                      if (!timeLine) continue;
                      const [stRaw, enRaw] = timeLine.split('-->');
                      const stF = parseTs(stRaw);
                      const enF = Math.max(stF + 12, parseTs(enRaw));
                      const txt = lines.slice(lines.indexOf(timeLine) + 1).join(' ').trim();
                      if (!txt) continue;
                      parsedClips.push({
                        id: 'srt-' + parsedClips.length + '-' + Date.now(),
                        mediaId: 'subtitle',
                        timelineStart: stF,
                        sourceIn: 0,
                        sourceOut: enF - stF,
                        speed: 1,
                        speedCurve: [],
                        retimeMode: 'nearest',
                        transform: { x: 0, y: 0, scaleX: 1, scaleY: 1, rotation: 0, cropLeft: 0, cropRight: 0, cropTop: 0, cropBottom: 0 },
                        opacity: 1,
                        blendMode: 'normal',
                        volumeDb: 0,
                        pan: 0,
                        pitchSemitones: 0,
                        effects: [],
                        keyframes: [],
                        gradeId: null,
                        linkedClipId: null,
                        titleText: txt,
                      });
                    }
                    if (!parsedClips.length) return;
                    onUpdateTimeline('Import SRT Subtitles', (tl) => ({
                      ...tl,
                      tracks: tl.tracks.map((tr) =>
                        tr.type !== 'subtitle'
                          ? tr
                          : { ...tr, clips: sortAndValidateTrackClips([...tr.clips, ...parsedClips]) }
                      ),
                    }));
                  };
                  r.readAsText(file);
                  e.target.value = '';
                }}
              />
            </label>
            <button
              onClick={async () => {
                const targetMedia = (selectedClip ? project.media.find((m) => m.id === selectedClip.mediaId) : null) || project.media[0];
                if (!targetMedia) return;
                const segs = await defaultLocalAIService.transcribeMedia(targetMedia, () => {}, new AbortController().signal);
                if (!segs.length) return;
                const capClips: Clip[] = segs.map((s: TranscriptSegment, idx: number) => ({
                  id: 'autocap-' + idx + '-' + Date.now(),
                  mediaId: 'subtitle',
                  timelineStart: s.startFrame,
                  sourceIn: 0,
                  sourceOut: Math.max(12, s.endFrame - s.startFrame),
                  speed: 1,
                  speedCurve: [],
                  retimeMode: 'nearest',
                  transform: { x: 0, y: 0, scaleX: 1, scaleY: 1, rotation: 0, cropLeft: 0, cropRight: 0, cropTop: 0, cropBottom: 0 },
                  opacity: 1,
                  blendMode: 'normal',
                  volumeDb: 0,
                  pan: 0,
                  pitchSemitones: 0,
                  effects: [],
                  keyframes: [],
                  gradeId: null,
                  linkedClipId: null,
                  titleText: s.text,
                }));
                onUpdateTimeline('Auto-Generate Captions', (tl) => ({
                  ...tl,
                  tracks: tl.tracks.map((tr) =>
                    tr.type !== 'subtitle'
                      ? tr
                      : { ...tr, clips: sortAndValidateTrackClips([...tr.clips, ...capClips]) }
                  ),
                }));
              }}
              className={`px-2 py-0.5 ${theme.btn} text-[11px]`}
              title="Auto-Generate Timed Captions onto S1 Track"
            >
              Auto-Captions
            </button>
            <select
              onChange={(e) => {
                const tType = e.target.value as any;
                if (!tType) return;
                onUpdateTimeline("Add Transition", (tl) => ({
                  ...tl,
                  tracks: tl.tracks.map((tr) => tr.id !== "v1" ? tr : {
                    ...tr,
                    transitions: [...tr.transitions, { id: "tr-" + Date.now(), cutFrame: playhead, durationFrames: 24, type: tType }]
                  })
                }));
                e.target.value = "";
              }}
              className="bg-[#232732] border border-[#323846] rounded px-1.5 py-0.5 text-[11px] text-stone-200"
            >
              <option value="">+ Transition</option>
              <option value="dissolve">Cross Dissolve</option>
              <option value="wipe">Linear Wipe</option>
              <option value="iris">Iris Transition</option>
              <option value="smooth-cut">Smooth Cut (Optical)</option>
            </select>
            <button onClick={() => onUpdateTimeline("Add Adjustment Clip", (tl) => ({
              ...tl,
              tracks: tl.tracks.map((tr) => tr.id !== "v2" ? tr : {
                ...tr,
                clips: [...tr.clips, {
                  id: "adj-" + Date.now(), mediaId: "adjustment", timelineStart: playhead, sourceIn: 0, sourceOut: 90,
                  speed: 1, speedCurve: [], retimeMode: "nearest",
                  transform: { x: 0, y: 0, scaleX: 1, scaleY: 1, rotation: 0, cropLeft: 0, cropRight: 0, cropTop: 0, cropBottom: 0 },
                  opacity: 1, blendMode: "normal", volumeDb: 0, pan: 0, pitchSemitones: 0, effects: ["grade"], keyframes: [],
                  gradeId: "default", linkedClipId: null, isAdjustment: true, titleText: "Adjustment Layer"
                }]
              })
            }))} className="px-2 py-0.5 rounded bg-[#232732] hover:bg-[#2d3240] text-[11px]">+ Adj Clip</button>
            <button onClick={() => selectedClip && setCopiedClip(selectedClip)} disabled={!selectedClip} className="px-2 py-0.5 rounded bg-[#232732] disabled:opacity-40 text-[11px]">Copy</button>
            <button onClick={() => copiedClip && onUpdateTimeline("Paste Clip", (tl) => ({
              ...tl,
              tracks: tl.tracks.map((tr) => tr.id !== "v1" ? tr : {
                ...tr,
                clips: [...tr.clips, { ...copiedClip, id: "paste-" + Date.now(), timelineStart: playhead }]
              })
            }))} disabled={!copiedClip} className="px-2 py-0.5 rounded bg-[#232732] disabled:opacity-40 text-[11px]">Paste</button>
            <div className="flex items-center gap-1 pl-1 border-l border-[#303541]">
              <button onClick={() => setTimelineScale((scale) => Math.max(0.5, scale / 1.25))} className={`w-5 h-5 ${theme.btn}`} title="Zoom timeline out">-</button>
              <button onClick={() => setTimelineScale((scale) => Math.min(8, scale * 1.25))} className={`w-5 h-5 ${theme.btn}`} title="Zoom timeline in">+</button>
              <button
                onClick={() => {
                  const maxEnd = Math.max(120, ...timeline.tracks.flatMap((t) => t.clips.map((c) => clipTimelineEnd(c))));
                  setTimelineScale(Math.max(0.35, Math.min(6, +(680 / maxEnd).toFixed(2))));
                }}
                className={`px-1.5 py-0.5 ${theme.btn} text-[10px]`}
                title="Fit entire sequence into timeline view (Shift+Z)"
              >
                Fit
              </button>
              <button
                onClick={() => {
                  onUpdateTimeline('Close All Gaps', (tl) => ({
                    ...tl,
                    tracks: tl.tracks.map((t) => {
                      if (t.locked || !t.clips.length) return t;
                      const sorted = [...t.clips].sort((a, b) => a.timelineStart - b.timelineStart);
                      let cursor = 0;
                      const packed = sorted.map((c) => {
                        const dur = clipDuration(c);
                        const nextClip = { ...c, timelineStart: cursor };
                        cursor += dur;
                        return nextClip;
                      });
                      return { ...t, clips: packed };
                    }),
                  }));
                }}
                className={`px-1.5 py-0.5 ${theme.btn} text-[10px]`}
                title="Ripple-delete all empty gaps across unlocked tracks"
              >
                Close Gaps
              </button>
              <button
                type="button"
                onClick={() => setInspectorOpen((v) => !v)}
                className={`px-1.5 py-0.5 ${theme.btn} text-[10px]`}
                title="Toggle Clip Inspector"
              >
                {inspectorOpen ? 'Hide Inspector' : 'Inspector'}
              </button>
              <button
                type="button"
                onClick={() => setInspectorOpen((v) => !v)}
                className={`px-1.5 py-0.5 ${theme.btn} text-[10px]`}
                title="Toggle Clip Inspector"
              >
                {inspectorOpen ? 'Hide Inspector' : 'Inspector'}
              </button>
              <button
                onClick={() => {
                  onUpdateTimeline('Ripple Trim Start to Playhead', (tl) => ({
                    ...tl,
                    tracks: tl.tracks.map((t) => {
                      if (t.locked) return t;
                      const hit = t.clips.find((c) => playhead > c.timelineStart && playhead < clipTimelineEnd(c));
                      if (!hit) return t;
                      const trimFrames = playhead - hit.timelineStart;
                      return {
                        ...t,
                        clips: sortAndValidateTrackClips(
                          t.clips.map((c) =>
                            c.id === hit.id
                              ? { ...c, timelineStart: hit.timelineStart, sourceIn: c.sourceIn + Math.round(trimFrames * c.speed) }
                              : c.timelineStart > hit.timelineStart
                              ? { ...c, timelineStart: Math.max(0, c.timelineStart - trimFrames) }
                              : c
                          )
                        ),
                      };
                    }),
                  }));
                }}
                className={`px-1.5 py-0.5 ${theme.btn} text-[10px] font-mono`}
                title="Ripple Trim Clip Start to Playhead (Q)"
              >
                Q-Trim
              </button>
              <button
                onClick={() => {
                  onUpdateTimeline('Ripple Trim End to Playhead', (tl) => ({
                    ...tl,
                    tracks: tl.tracks.map((t) => {
                      if (t.locked) return t;
                      const hit = t.clips.find((c) => playhead > c.timelineStart && playhead < clipTimelineEnd(c));
                      if (!hit) return t;
                      const oldEnd = clipTimelineEnd(hit);
                      const trimFrames = oldEnd - playhead;
                      const newLen = playhead - hit.timelineStart;
                      return {
                        ...t,
                        clips: sortAndValidateTrackClips(
                          t.clips.map((c) =>
                            c.id === hit.id
                              ? { ...c, sourceOut: c.sourceIn + Math.max(1, Math.round(newLen * c.speed)) }
                              : c.timelineStart >= oldEnd
                              ? { ...c, timelineStart: Math.max(0, c.timelineStart - trimFrames) }
                              : c
                          )
                        ),
                      };
                    }),
                  }));
                }}
                className={`px-1.5 py-0.5 ${theme.btn} text-[10px] font-mono`}
                title="Ripple Trim Clip End to Playhead (W)"
              >
                W-Trim
              </button>
              <button
                onClick={() => {
                  const vCount = timeline.tracks.filter((t) => t.type === 'video').length + 1;
                  const newTrack = {
                    id: `v${vCount}-${Date.now()}`,
                    name: `V${vCount}`,
                    type: 'video' as const,
                    muted: false,
                    solo: false,
                    locked: false,
                    armed: false,
                    target: false,
                    syncLock: true,
                    folderId: null,
                    clips: [],
                    transitions: [],
                  };
                  onUpdateTimeline('Add Video Track', (tl) => ({
                    ...tl,
                    tracks: [newTrack, ...tl.tracks],
                  }));
                }}
                className={`px-1.5 py-0.5 ${theme.btn} text-[10px] font-mono`}
                title="Add Overlay Video Track"
              >
                +V Track
              </button>
              <button
                onClick={() => {
                  const aCount = timeline.tracks.filter((t) => t.type === 'audio').length + 1;
                  const newTrack = {
                    id: `a${aCount}-${Date.now()}`,
                    name: `A${aCount}`,
                    type: 'audio' as const,
                    muted: false,
                    solo: false,
                    locked: false,
                    armed: false,
                    target: false,
                    syncLock: true,
                    folderId: null,
                    clips: [],
                    transitions: [],
                  };
                  onUpdateTimeline('Add Audio Track', (tl) => ({
                    ...tl,
                    tracks: [...tl.tracks, newTrack],
                  }));
                }}
                className={`px-1.5 py-0.5 ${theme.btn} text-[10px] font-mono`}
                title="Add Audio Track"
              >
                +A Track
              </button>
              <button onClick={() => setSnapEnabled((enabled) => !enabled)} className={snapEnabled ? `${theme.btnActive} text-[10px]` : `${theme.btn} text-[10px]`} title="Snap to markers and clip edges">Snap</button>
              <button onClick={() => setFollowPlayhead((f) => !f)} className={followPlayhead ? `${theme.btnActive} text-[10px]` : `${theme.btn} text-[10px]`} title="Auto-Scroll Timeline to Follow Playhead">Follow</button>
            </div>
          </div>

          <SourceTapeAndCollabBar media={project.media} timelines={project.timelines} activeTimeline={timeline} onSelectMediaFrame={(_, f) => onSeek(f)} />
        {isQuickCut && (
            <div className="flex items-center gap-2 text-[11px] text-stone-400">
              <span>Max Shot(f): <input type="number" value={maxShotFrames} onChange={(e) => setMaxShotFrames(+e.target.value)} className="w-12 bg-[#101216] text-center font-mono rounded" /></span>
              <span>Min Jump(f): <input type="number" value={minJumpFrames} onChange={(e) => setMinJumpFrames(+e.target.value)} className="w-12 bg-[#101216] text-center font-mono rounded" /></span>
            </div>
          )}
        </div>

        {multicamOpen && (
          <div className="grid grid-cols-4 gap-1.5 bg-[#12141a] p-1.5 rounded border border-[#262a34]">
            {[1, 2, 3, 4].map((cam) => (
              <button
                key={cam}
                onClick={() => setActiveAngle(cam)}
                className={activeAngle === cam ? 'py-2 rounded bg-slate-700 border border-stone-200 font-mono text-stone-100' : 'py-2 rounded bg-[#1a1d25] border border-[#282c36] font-mono text-stone-400'}
              >
                ANGLE {cam} {activeAngle === cam ? '[LIVE]' : ''}
              </button>
            ))}
          </div>
        )}

        {isQuickCut && (
          <div className="h-6 bg-[#101216] border border-[#242832] rounded px-2 flex items-center gap-1 overflow-hidden">
            <span className="text-[10px] font-mono text-stone-500 mr-2">FULL CUT</span>
            {timeline.tracks[1]?.clips.map((c) => {
              const dur = clipDuration(c);
              const warnCol = dur > maxShotFrames ? 'bg-stone-500' : dur < minJumpFrames ? 'bg-rose-600' : 'bg-slate-600';
              return <div key={c.id} style={{ width: Math.max(10, dur * timelineScale * 0.25) + 'px' }} className={'h-3 rounded-sm ' + warnCol} title={c.id + ' (' + dur + 'f)'} />;
            })}
          </div>
        )}

        <div
          onPointerDown={(e) => {
            const el = e.currentTarget;
            const updateSeek = (ev: PointerEvent | React.PointerEvent) => {
              const r = el.getBoundingClientRect();
              const px = Math.max(0, ev.clientX - r.left - 80);
              const nextF = Math.round(px / timelineScale); playScrubBlip(nextF); onSeek(nextF);
            };
            updateSeek(e);
            const onMove = (ev: PointerEvent) => updateSeek(ev);
            const onUp = () => { window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); };
            window.addEventListener('pointermove', onMove);
            window.addEventListener('pointerup', onUp);
          }}
          className={`h-6 bg-black/50 border ${theme.border} ${theme.radiusSm} flex items-center cursor-ew-resize relative overflow-hidden select-none`}
        >
          <div className="w-20 shrink-0 px-2 text-[9px] font-mono text-zinc-500 border-r border-white/10">TIMECODE</div>
          <div className="flex-1 h-full relative">
            {Array.from({ length: 36 }).map((_, idx) => {
              const frameTick = idx * 30;
              return (
                <div key={idx} style={{ left: frameTick * timelineScale }} className="absolute top-0 bottom-0 border-l border-white/10 pl-1 flex items-center text-[9px] font-mono text-zinc-500 pointer-events-none">
                  {idx % 2 === 0 ? `${idx}s` : ''}
                </div>
              );
            })}
            {timeline.markers.map((mk) => (
              <button
                key={mk.id}
                onClick={(e) => {
                  e.stopPropagation();
                  onSeek(mk.frame);
                }}
                onContextMenu={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onUpdateTimeline('Delete Marker', (tl) => ({
                    ...tl,
                    markers: tl.markers.filter((m) => m.id !== mk.id),
                  }));
                }}
                title={`${mk.title} @ f${mk.frame} — Click to jump, Right-click to delete`}
                style={{ left: mk.frame * timelineScale, backgroundColor: mk.color || '#38bdf8' }}
                className="absolute top-0 -translate-x-1/2 w-2.5 h-3 rounded-b-[2px] border border-black/60 shadow z-20 hover:scale-125 transition-transform"
              />
            ))}
            {(timeline.inFrame !== null || timeline.outFrame !== null) && (() => {
              const sF = timeline.inFrame ?? 0;
              const eF = timeline.outFrame ?? Math.max(sF + 30, ...timeline.tracks.flatMap((t) => t.clips.map((c) => clipTimelineEnd(c))));
              return (
                <div
                  style={{ left: sF * timelineScale, width: Math.max(4, (eF - sF) * timelineScale) }}
                  className="absolute top-0 bottom-0 bg-sky-400/15 border-x border-sky-400/60 pointer-events-none"
                  title={`Work Area: f${sF} -> f${eF}`}
                />
              );
            })()}
            <div style={{ left: 80 + playhead * timelineScale }} className={`absolute top-0 bottom-0 w-0.5 ${theme.playhead} ${theme.playheadGlow} pointer-events-none`}>
              <div className={`-ml-1.5 w-3.5 h-2 ${theme.playhead} rounded-b-sm`} />
            </div>
          </div>
          <div className="w-20 px-2 font-mono text-[10px] text-stone-400 border-r border-[#252832]">{formatTimecode(playhead, project.settings.frameRate)}</div>
          <div className="flex-1 h-full relative">
            {timeline.markers.map((m) => (
              <div key={m.id} style={{ left: (m.frame * timelineScale) + 'px' }} className="absolute top-0 bottom-0 w-1 bg-sky-400" title={m.title} />
            ))}
            <div style={{ left: (playhead * timelineScale) + 'px' }} className="absolute top-0 bottom-0 w-0.5 bg-amber-400 z-30"><div className="-ml-1.5 w-3.5 h-2 bg-amber-400" /></div>
          </div>
        </div>

        <div ref={timelineScrollRef} className="flex-1 overflow-auto space-y-1">
          {timeline.tracks.map((tr) => (
            <div key={tr.id} className="h-9 bg-[#13151b] border border-[#22252e] flex items-center relative overflow-hidden">
              <div className="w-20 px-1.5 flex items-center justify-between border-r border-[#252832] text-[10px] font-mono text-stone-400">
                <span>{tr.name}</span>
                <div className="flex gap-1">
                  <button onClick={() => onUpdateTimeline('Lock Track', (tl) => ({ ...tl, tracks: tl.tracks.map((t) => t.id === tr.id ? { ...t, locked: !t.locked } : t) }))}>
                    {tr.locked ? <Lock className="w-3 h-3 ${theme.accentText}" /> : <Unlock className="w-3 h-3" />}
                  </button>
                  <button onClick={() => onUpdateTimeline('Mute Track', (tl) => ({ ...tl, tracks: tl.tracks.map((t) => t.id === tr.id ? { ...t, muted: !t.muted } : t) }))}>
                    {tr.muted ? <VolumeX className="w-3 h-3 text-rose-400" /> : <Volume2 className="w-3 h-3" />}
                  </button>
                </div>
              </div>
              <div className="flex-1 h-full relative">
                {tr.transitions.map((t) => (
                  <div key={t.id} style={{ left: Math.max(0, (t.cutFrame - 12) * timelineScale) + "px", width: (24 * timelineScale) + "px" }} className="absolute top-0 bottom-0 bg-amber-400/25 border-x border-amber-300/70 z-20 pointer-events-none flex items-center justify-center text-[8px] font-mono text-amber-200 uppercase">
                    {t.type.slice(0, 4)}
                  </div>
                ))}
                {tr.clips.map((c) => {
                  const dur = clipDuration(c);
                  const trackColor = tr.type === 'audio' ? 'bg-emerald-950/90 border-emerald-500/60 text-emerald-100' : tr.type === 'subtitle' ? 'bg-violet-950/90 border-violet-500/60 text-violet-100' : 'bg-sky-950/90 border-sky-500/60 text-sky-100';
                  const pacingClass = isQuickCut && dur > maxShotFrames ? 'bg-amber-900/85 border-amber-400' : isQuickCut && dur < minJumpFrames ? 'bg-rose-900/85 border-rose-400' : trackColor;
                  return (
                    <div
                      key={c.id}
                      data-ctx-zone="timeline-clip"
                      data-ctx-id={c.id}
                      onClick={() => setSelectedClipId(c.id)}
                      onPointerDown={(e) => {
                        if (tr.locked || (e.target as HTMLElement).tagName === 'BUTTON') return;
                        setSelectedClipId(c.id);
                        const startX = e.clientX;
                        const startY = e.clientY;
                        const origStart = c.timelineStart;
                        const durFrames = clipDuration(c);
                        const snapTargets = [
                          0,
                          playhead,
                          ...timeline.markers.map((m) => m.frame),
                          ...timeline.tracks.flatMap((t) =>
                            t.clips.filter((x) => x.id !== c.id).flatMap((x) => [x.timelineStart, clipTimelineEnd(x)])
                          ),
                        ];
                        const onMove = (ev: PointerEvent) => {
                          let nextStart = Math.max(0, Math.round(origStart + (ev.clientX - startX) / timelineScale));
                          if (snapEnabled && !ev.altKey) {
                            const tol = Math.max(3, Math.round(8 / timelineScale));
                            for (const st of snapTargets) {
                              if (Math.abs(nextStart - st) <= tol) { nextStart = st; break; }
                              if (Math.abs(nextStart + durFrames - st) <= tol) { nextStart = Math.max(0, st - durFrames); break; }
                            }
                          }
                          const dy = ev.clientY - startY;
                          onUpdateTimeline('Move Clip', (tl) => {
                            const sameTypeTracks = tl.tracks.filter((t) => t.type === tr.type && !t.locked);
                            const curIdx = sameTypeTracks.findIndex((t) => t.id === tr.id);
                            const trackShift = Math.round(dy / 38);
                            const targetTrack = sameTypeTracks[Math.max(0, Math.min(sameTypeTracks.length - 1, curIdx + trackShift))] || tr;
                            const movedClip = { ...c, timelineStart: nextStart };
                            return {
                              ...tl,
                              tracks: tl.tracks.map((t) => {
                                const without = t.clips.filter((x) => x.id !== c.id);
                                if (t.id === targetTrack.id) {
                                  return { ...t, clips: sortAndValidateTrackClips([...without, movedClip]) };
                                }
                                return { ...t, clips: without };
                              }),
                            };
                          });
                        };
                        const onUp = () => {
                          window.removeEventListener('pointermove', onMove);
                          window.removeEventListener('pointerup', onUp);
                        };
                        window.addEventListener('pointermove', onMove);
                        window.addEventListener('pointerup', onUp);
                      }}
                      className={'absolute top-0.5 bottom-0.5 border flex items-center justify-between px-1 text-[10px] font-medium cursor-pointer ' + pacingClass + (c.id === selectedClip?.id ? ' ring-1 ring-amber-400' : '')}
                    >
                      {tr.type === 'audio' && (() => {
                        const mediaObj = project.media.find((m) => m.id === c.mediaId) as { waveformPeaks?: number[]; waveform?: number[] } | undefined;
                        const rawWf = mediaObj?.waveformPeaks ?? mediaObj?.waveform;
                        const wf: number[] = rawWf?.length
                          ? rawWf
                          : Array.from({ length: 28 }, (_, idx) => 0.25 + 0.65 * Math.abs(Math.sin(idx * 0.7 + c.sourceIn * 0.1)));
                        return (
                          <div className="pointer-events-none absolute inset-x-1.5 inset-y-0.5 flex items-center gap-[1.5px] opacity-55 overflow-hidden">
                            {wf.slice(0, Math.min(64, Math.max(8, Math.floor((dur * timelineScale) / 3)))).map((amp, bi) => (
                              <div
                                key={bi}
                                style={{ height: `${Math.max(14, Math.min(100, Math.round(amp * 100)))}%` }}
                                className="flex-1 bg-emerald-300 min-w-[1px]"
                              />
                            ))}
                          </div>
                        );
                      })()}
                      <button
                        onPointerDown={(e) => {
                          if (tr.locked) return;
                          e.stopPropagation();
                          const startX = e.clientX;
                          let appliedDelta = 0;
                          const maxF = project.media.find((m) => m.id === c.mediaId)?.durationFrames || 5000;
                          const onMove = (ev: PointerEvent) => {
                            const totalDelta = Math.round((ev.clientX - startX) / timelineScale);
                            const step = totalDelta - appliedDelta;
                            if (step === 0) return;
                            appliedDelta = totalDelta;
                            onUpdateTimeline('Drag Trim In', (tl) => ({
                              ...tl,
                              tracks: tl.tracks.map((t) => t.id === tr.id ? applyTrimToTrack(t, c.id, 'in', step, trimMode, maxF) : t),
                            }));
                          };
                          const onUp = () => { window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); };
                          window.addEventListener('pointermove', onMove);
                          window.addEventListener('pointerup', onUp);
                        }}
                        title={'Drag Trim In (' + trimMode + ')'}
                        className="w-1.5 h-full bg-white/25 hover:bg-amber-400 cursor-ew-resize z-10 shrink-0"
                      />
                      <div className="flex-1 min-w-0 h-full flex flex-col justify-between overflow-hidden relative z-10 px-1 py-0.5">
                        <div className="flex items-center justify-between gap-1">
                          <span className="truncate text-[10px] font-medium leading-none">{c.titleText || c.id}</span>
                          {tr.type === 'video' && <span className="text-[8px] font-mono opacity-60 shrink-0">{dur}f</span>}
                        </div>
                        {tr.type === 'audio' ? (
                          <div className="relative flex items-end gap-[1px] h-3.5 w-full opacity-85 overflow-hidden">
                            {(() => {
                              const peaks = wavePeaks[c.mediaId];
                              const count = Math.min(48, Math.max(8, Math.floor((dur * timelineScale) / 4)));
                              return Array.from({ length: count }).map((_, bi) => {
                                const pIdx = peaks ? Math.floor((bi / count) * peaks.length) : 0;
                                const hPct = peaks
                                  ? Math.round(peaks[pIdx] * 100)
                                  : Math.max(18, Math.round((0.25 + 0.75 * Math.abs(Math.sin(bi * 0.65))) * 100));
                                return <span key={bi} style={{ height: `${hPct}%` }} className="flex-1 bg-emerald-300/85 rounded-t-[1px]" />;
                              });
                            })()}
                          </div>
                        ) : (
                          <div className="relative w-full h-2 flex items-center">
                            <div className={`h-[2px] w-full rounded-full ${tr.type === 'video' ? 'bg-sky-400/55' : 'bg-indigo-400/55'}`} />
                            {Array.from(new Set(c.keyframes.map((k) => k.frame))).map((kfFrame) => {
                              const offsetPx = (kfFrame - c.timelineStart) * timelineScale;
                              if (offsetPx < 0 || offsetPx > dur * timelineScale) return null;
                              return (
                                <button
                                  key={kfFrame}
                                  onClick={(e) => { e.stopPropagation(); onSeek(kfFrame); setSelectedClipId(c.id); }}
                                  title={`Jump to Keyframe @ f${kfFrame}`}
                                  style={{ left: offsetPx }}
                                  className="absolute -translate-x-1/2 w-2 h-2 rotate-45 bg-amber-300 border border-zinc-950 hover:scale-125 transition-transform z-20"
                                />
                              );
                            })}
                          </div>
                        )}
                      </div>
                      <button
                        onPointerDown={(e) => {
                          if (tr.locked) return;
                          e.stopPropagation();
                          const startX = e.clientX;
                          let appliedDelta = 0;
                          const maxF = project.media.find((m) => m.id === c.mediaId)?.durationFrames || 5000;
                          const onMove = (ev: PointerEvent) => {
                            const totalDelta = Math.round((ev.clientX - startX) / timelineScale);
                            const step = totalDelta - appliedDelta;
                            if (step === 0) return;
                            appliedDelta = totalDelta;
                            onUpdateTimeline('Drag Trim Out', (tl) => ({
                              ...tl,
                              tracks: tl.tracks.map((t) => t.id === tr.id ? applyTrimToTrack(t, c.id, 'out', step, trimMode, maxF) : t),
                            }));
                          };
                          const onUp = () => { window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); };
                          window.addEventListener('pointermove', onMove);
                          window.addEventListener('pointerup', onUp);
                        }}
                        title={'Drag Trim Out (' + trimMode + ')'}
                        className="w-1.5 h-full bg-white/25 hover:bg-amber-400 cursor-ew-resize z-10 shrink-0"
                      />
                    </div>
                  );
                })}
                {tr.transitions.map((trans) => {
                  const types = ['dissolve', 'wipe', 'iris', 'smooth-cut'] as const;
                  const nextType = types[(types.indexOf(trans.type as typeof types[number]) + 1) % types.length];
                  return (
                    <button
                      key={trans.id}
                      onPointerDown={(e) => {
                        if (e.button !== 0) return;
                        e.stopPropagation();
                        const startX = e.clientX;
                        const origDur = trans.durationFrames;
                        let dragged = false;
                        const onMove = (ev: PointerEvent) => {
                          const dx = ev.clientX - startX;
                          if (Math.abs(dx) > 3) dragged = true;
                          if (!dragged) return;
                          const nextDur = Math.max(6, Math.min(90, Math.round(origDur + (dx * 2) / timelineScale)));
                          onUpdateTimeline('Resize Transition', (tl) => ({
                            ...tl,
                            tracks: tl.tracks.map((t) =>
                              t.id !== tr.id
                                ? t
                                : { ...t, transitions: t.transitions.map((x) => (x.id === trans.id ? { ...x, durationFrames: nextDur } : x)) }
                            ),
                          }));
                        };
                        const onUp = () => {
                          window.removeEventListener('pointermove', onMove);
                          window.removeEventListener('pointerup', onUp);
                          if (!dragged) {
                            onUpdateTimeline('Cycle Transition', (tl) => ({
                              ...tl,
                              tracks: tl.tracks.map((t) =>
                                t.id !== tr.id
                                  ? t
                                  : { ...t, transitions: t.transitions.map((x) => (x.id === trans.id ? { ...x, type: nextType } : x)) }
                              ),
                            }));
                          }
                        };
                        window.addEventListener('pointermove', onMove);
                        window.addEventListener('pointerup', onUp);
                      }}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        onUpdateTimeline('Remove Transition', (tl) => ({
                          ...tl,
                          tracks: tl.tracks.map((t) =>
                            t.id !== tr.id ? t : { ...t, transitions: t.transitions.filter((x) => x.id !== trans.id) }
                          ),
                        }));
                      }}
                      title={`Transition: ${trans.type} (${trans.durationFrames}f) — Click to cycle, Drag to stretch duration, Right-click to remove`}
                      style={{ left: Math.max(2, (trans.cutFrame - trans.durationFrames / 2) * timelineScale), width: Math.max(28, trans.durationFrames * timelineScale) }}
                      className={`absolute top-1/2 -translate-y-1/2 h-4 px-1 ${theme.radiusSm} bg-amber-400/90 text-zinc-950 font-mono text-[8px] font-bold uppercase tracking-tighter flex items-center justify-center shadow z-20 hover:bg-amber-300 truncate`}
                    >
                      {trans.type.slice(0, 4)} {trans.durationFrames}f
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      {inspectorOpen && (
      <div className={`xl:col-span-3 ${theme.subPanel} p-2.5 overflow-y-auto space-y-2.5 max-h-[42dvh] xl:max-h-none min-w-0`}>
        <div className="font-semibold text-stone-300 border-b border-[#252934] pb-1 flex items-center justify-between">
          <span className="uppercase tracking-wider text-[10px] ${theme.accentText}">Inspector</span>
          <Sparkles className="w-3.5 h-3.5 ${theme.accentText}" />
        </div>
        {selectedClip ? (
          <>
            {selectedClip.mediaId === 'subtitle' && (
              <div className="space-y-1 pb-1.5 border-b border-white/10">
                <div className="text-[10px] font-mono uppercase text-indigo-300">Caption / Title Text</div>
                <textarea
                  rows={2}
                  value={selectedClip.titleText || ''}
                  onChange={(e) => updateSelectedClip({ titleText: e.target.value })}
                  className={`w-full ${theme.input} px-2 py-1 text-xs resize-none`}
                  placeholder="Edit subtitle or lower-third text..."
                />
                <div className="grid grid-cols-3 gap-1 pt-0.5">
                  {([
                    ['Sub', { x: 0, y: 380, scaleX: 1, scaleY: 1 }],
                    ['Title', { x: 0, y: 0, scaleX: 1.5, scaleY: 1.5 }],
                    ['Lower 3rd', { x: -480, y: 340, scaleX: 1.1, scaleY: 1.1 }],
                  ] as const).map(([lbl, tf]) => (
                    <button
                      key={lbl}
                      onClick={() => updateSelectedClip({ transform: { ...selectedClip.transform, ...tf } })}
                      className={`py-0.5 ${theme.btn} text-[10px] font-mono`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>
            )}
          <>
            <div className="grid grid-cols-2 gap-1.5 text-[11px]">
              <label className="text-zinc-400">Pos X <input type="number" step="5" value={selectedClip.transform.x} onChange={(e) => updateSelectedClip({ transform: { ...selectedClip.transform, x: +e.target.value } })} className="w-full ${theme.input} font-mono tabular-nums px-1.5 py-0.5 mt-0.5" /></label>
              <label className="text-zinc-400">Pos Y <input type="number" step="5" value={selectedClip.transform.y} onChange={(e) => updateSelectedClip({ transform: { ...selectedClip.transform, y: +e.target.value } })} className="w-full ${theme.input} font-mono tabular-nums px-1.5 py-0.5 mt-0.5" /></label>
              <label className="text-zinc-400">Scale <input type="number" step="0.05" value={selectedClip.transform.scaleX} onChange={(e) => updateSelectedClip({ transform: { ...selectedClip.transform, scaleX: +e.target.value, scaleY: +e.target.value } })} className="w-full ${theme.input} font-mono tabular-nums px-1.5 py-0.5 mt-0.5" /></label>
              <label className="text-stone-400">Opacity ({Math.round(selectedClip.opacity * 100)}%)
                <input type="range" step="0.01" min="0" max="1" value={selectedClip.opacity} onChange={(e) => updateSelectedClip({ opacity: +e.target.value })} className="w-full accent-sky-400 mt-1.5" />
              </label>
              <label className="text-stone-400">Speed <input type="number" step="0.1" min="0.1" max="8" value={selectedClip.speed} onChange={(e) => updateSelectedClip({ speed: +e.target.value })} className="w-full bg-[#101216] text-stone-200 font-mono rounded px-1 py-0.5 mt-0.5" /></label>
              <label className="text-stone-400">Retime
                <select value={selectedClip.retimeMode} onChange={(e) => updateSelectedClip({ retimeMode: e.target.value as any })} className="w-full bg-[#101216] text-stone-200 rounded px-1 py-0.5 mt-0.5">
                  <option value="nearest">Nearest</option>
                  <option value="blend">Frame Blend</option>
                  <option value="optical-flow">Optical Flow</option>
                </select>
              </label>
              <label className="text-stone-400 col-span-2">Composite Blend Mode
                <select value={selectedClip.blendMode || 'normal'} onChange={(e) => updateSelectedClip({ blendMode: e.target.value as any })} className={`w-full ${theme.input} px-1.5 py-0.5 mt-0.5`}>
                  <option value="normal">Normal</option>
                  <option value="screen">Screen (Add Light)</option>
                  <option value="multiply">Multiply (Darken)</option>
                  <option value="overlay">Overlay (Contrast)</option>
                  <option value="lighten">Lighten</option>
                  <option value="darken">Darken</option>
                </select>
              </label>
              <div className="col-span-2 grid grid-cols-4 gap-1 pt-0.5">
                {([
                  ['cropLeft', 'Crop L'],
                  ['cropRight', 'Crop R'],
                  ['cropTop', 'Crop T'],
                  ['cropBottom', 'Crop B'],
                ] as const).map(([ck, clbl]) => (
                  <label key={ck} className="text-[10px] text-zinc-400">
                    {clbl}
                    <input
                      type="number"
                      min="0"
                      max="45"
                      step="1"
                      value={selectedClip.transform[ck] || 0}
                      onChange={(e) =>
                        updateSelectedClip({
                          transform: {
                            ...selectedClip.transform,
                            [ck]: Math.max(0, Math.min(45, +e.target.value)),
                          },
                        })
                      }
                      className={`w-full ${theme.input} px-1 py-0.5 mt-0.5 font-mono text-center`}
                    />
                  </label>
                ))}
              </div>
              <label className="text-stone-400">Gain ({selectedClip.volumeDb >= 0 ? `+${selectedClip.volumeDb}` : selectedClip.volumeDb} dB)
                <input
                  type="range"
                  min="-36"
                  max="12"
                  step="0.5"
                  value={selectedClip.volumeDb || 0}
                  onChange={(e) => updateSelectedClip({ volumeDb: +e.target.value })}
                  className="w-full accent-emerald-400 mt-1"
                />
              </label>
              <label className="text-stone-400">Stereo Pan ({selectedClip.pan === 0 ? 'C' : selectedClip.pan < 0 ? `L${Math.abs(Math.round(selectedClip.pan * 100))}` : `R${Math.round(selectedClip.pan * 100)}`})
                <input
                  type="range"
                  min="-1"
                  max="1"
                  step="0.05"
                  value={selectedClip.pan || 0}
                  onChange={(e) => updateSelectedClip({ pan: +e.target.value })}
                  className="w-full accent-emerald-400 mt-1"
                />
              </label>
            </div>
            <div className="space-y-1">
              <div className="text-[10px] font-mono uppercase text-zinc-500">Keyframes @ f{playhead} ({selectedClip.keyframes.length})</div>
              <div className="grid grid-cols-4 gap-1">
                {([
                  ['x', 'Pos X', selectedClip.transform.x],
                  ['y', 'Pos Y', selectedClip.transform.y],
                  ['scaleX', 'Scale', selectedClip.transform.scaleX],
                  ['opacity', 'Alpha', selectedClip.opacity],
                ] as const).map(([prop, lbl, val]) => (
                  <button
                    key={prop}
                    onClick={() => updateSelectedClip({
                      keyframes: [
                        ...selectedClip.keyframes.filter((k) => !(k.property === prop && k.frame === playhead)),
                        { id: 'kf-' + prop + '-' + Date.now(), property: prop, frame: playhead, value: val, easing: 'ease' },
                        ...(prop === 'scaleX' ? [{ id: 'kf-sy-' + Date.now(), property: 'scaleY' as const, frame: playhead, value: val, easing: 'ease' as const }] : []),
                      ],
                    })}
                    className="py-1 ${theme.btn} text-[10px] ${theme.accentText} font-mono"
                    title={`Keyframe ${lbl} at frame ${playhead}`}
                  >
                    +{lbl}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-1 pt-1">
              <div className="text-[10px] font-mono uppercase text-zinc-500">Speed Presets</div>
              <div className="grid grid-cols-5 gap-1">
                {[0.25, 0.5, 1, 2, 4].map((spd) => (
                  <button
                    key={spd}
                    onClick={() => updateSelectedClip({ speed: selectedClip.speed < 0 ? -spd : spd })}
                    className={Math.abs(selectedClip.speed) === spd ? `${theme.btnActive} text-[10px] font-mono` : `${theme.btn} text-[10px] font-mono`}
                  >
                    {spd}x
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-1 pt-1">
                <button
                  onClick={() => updateSelectedClip({ speed: -(selectedClip.speed || 1) })}
                  className={selectedClip.speed < 0 ? `${theme.btnActive} text-[10px] font-mono` : `${theme.btn} text-[10px] font-mono`}
                  title="Reverse Clip Playback Direction"
                >
                  {selectedClip.speed < 0 ? '◀ Reversed' : '▶ Reverse'}
                </button>
                <button
                  onClick={() => {
                    const peaks = wavePeaks[selectedClip.mediaId];
                    const maxPeak = peaks && peaks.length ? Math.max(...peaks) : 0.75;
                    const boostDb = +Math.max(-12, Math.min(12, -20 * Math.log10(Math.max(0.05, maxPeak / 1.35)) - 1)).toFixed(1);
                    updateSelectedClip({ volumeDb: boostDb });
                  }}
                  className={`${theme.btn} text-[10px] font-mono`}
                  title="Auto-Normalize Clip Gain to -1 dBFS"
                >
                  Normalize dB
                </button>
                <button
                  onClick={() => {
                    const st = selectedClip.timelineStart;
                    const end = clipTimelineEnd(selectedClip);
                    const fadeLen = Math.min(24, Math.max(4, Math.floor((end - st) / 3)));
                    updateSelectedClip({
                      keyframes: [
                        ...selectedClip.keyframes.filter((k) => k.property !== 'opacity'),
                        { id: 'fade-in-0-' + Date.now(), property: 'opacity', frame: st, value: 0, easing: 'ease' },
                        { id: 'fade-in-1-' + Date.now(), property: 'opacity', frame: st + fadeLen, value: 1, easing: 'ease' },
                        { id: 'fade-out-0-' + Date.now(), property: 'opacity', frame: end - fadeLen, value: 1, easing: 'ease' },
                        { id: 'fade-out-1-' + Date.now(), property: 'opacity', frame: end, value: 0, easing: 'ease' },
                      ],
                    });
                  }}
                  className={`${theme.btn} text-[10px] font-mono`}
                  title="Add Smooth Fade-In & Fade-Out Opacity Keyframes"
                >
                  Fade In/Out
                </button>
                <button
                  onClick={() => {
                    const st = selectedClip.timelineStart;
                    const end = clipTimelineEnd(selectedClip);
                    updateSelectedClip({
                      keyframes: [
                        ...selectedClip.keyframes.filter((k) => !['scaleX', 'scaleY'].includes(k.property)),
                        { id: 'ken-sx0-' + Date.now(), property: 'scaleX', frame: st, value: 1, easing: 'ease' },
                        { id: 'ken-sy0-' + Date.now(), property: 'scaleY', frame: st, value: 1, easing: 'ease' },
                        { id: 'ken-sx1-' + Date.now(), property: 'scaleX', frame: end, value: 1.15, easing: 'ease' },
                        { id: 'ken-sy1-' + Date.now(), property: 'scaleY', frame: end, value: 1.15, easing: 'ease' },
                      ],
                    });
                  }}
                  className={`${theme.btn} text-[10px] font-mono`}
                  title="Add Smooth 1.0x -> 1.15x Ken Burns Slow Push-In"
                >
                  Ken Burns
                </button>
                <button
                  onClick={() => {
                    const st = selectedClip.timelineStart;
                    const end = clipTimelineEnd(selectedClip);
                    const fadeLen = Math.min(30, Math.max(4, Math.floor((end - st) / 3)));
                    updateSelectedClip({
                      keyframes: [
                        ...selectedClip.keyframes.filter((k) => k.property !== 'volumeDb'),
                        { id: 'afade-0-' + Date.now(), property: 'volumeDb', frame: st, value: -36, easing: 'ease' },
                        { id: 'afade-1-' + Date.now(), property: 'volumeDb', frame: st + fadeLen, value: selectedClip.volumeDb || 0, easing: 'ease' },
                        { id: 'afade-2-' + Date.now(), property: 'volumeDb', frame: end - fadeLen, value: selectedClip.volumeDb || 0, easing: 'ease' },
                        { id: 'afade-3-' + Date.now(), property: 'volumeDb', frame: end, value: -36, easing: 'ease' },
                      ],
                    });
                  }}
                  className={`${theme.btn} text-[10px] font-mono`}
                  title="Add Smooth Audio Volume Fade-In & Fade-Out Keyframes"
                >
                  Audio Fade
                </button>
                <button
                  onClick={() => {
                    const centerX = Math.round(selectedClip.transform.x);
                    const centerY = Math.round(selectedClip.transform.y);
                    const baseS = selectedClip.transform.scaleX || 1;
                    const st = selectedClip.timelineStart;
                    updateSelectedClip({
                      keyframes: [
                        ...selectedClip.keyframes.filter((k) => !['x', 'y', 'scaleX', 'scaleY'].includes(k.property)),
                        { id: 'pop-sx0-' + Date.now(), property: 'scaleX', frame: st, value: +(baseS * 0.86).toFixed(2), easing: 'ease' },
                        { id: 'pop-sy0-' + Date.now(), property: 'scaleY', frame: st, value: +(baseS * 0.86).toFixed(2), easing: 'ease' },
                        { id: 'pop-sx1-' + Date.now(), property: 'scaleX', frame: st + 6, value: +(baseS * 1.04).toFixed(2), easing: 'ease' },
                        { id: 'pop-sy1-' + Date.now(), property: 'scaleY', frame: st + 6, value: +(baseS * 1.04).toFixed(2), easing: 'ease' },
                        { id: 'pop-sx2-' + Date.now(), property: 'scaleX', frame: st + 10, value: baseS, easing: 'ease' },
                        { id: 'pop-sy2-' + Date.now(), property: 'scaleY', frame: st + 10, value: baseS, easing: 'ease' },
                        { id: 'pop-x-' + Date.now(), property: 'x', frame: st, value: centerX, easing: 'ease' },
                        { id: 'pop-y-' + Date.now(), property: 'y', frame: st, value: centerY, easing: 'ease' },
                      ],
                    });
                  }}
                  className={`${theme.btn} text-[10px] font-mono`}
                  title="Add 10-Frame Elastic Pop-In Entrance Keyframes"
                >
                  Pop-In
                </button>
                <button
                  onClick={() => {
                    if (!selectedClip) return;
                    const srcTransform = structuredClone(selectedClip.transform);
                    const srcOpacity = selectedClip.opacity;
                    const srcBlend = selectedClip.blendMode;
                    onUpdateTimeline('Paste Attributes to Track', (tl) => ({
                      ...tl,
                      tracks: tl.tracks.map((t) => {
                        if (t.locked || !t.clips.some((c) => c.id === selectedClip.id)) return t;
                        return {
                          ...t,
                          clips: t.clips.map((c) =>
                            c.id === selectedClip.id
                              ? c
                              : { ...c, transform: structuredClone(srcTransform), opacity: srcOpacity, blendMode: srcBlend }
                          ),
                        };
                      }),
                    }));
                  }}
                  className={`${theme.btn} text-[10px] font-mono`}
                  title="Apply Transform, Opacity & Blend Mode to all other clips on this track"
                >
                  Sync Track
                </button>
                <button
                  onClick={() => {
                    updateSelectedClip({
                      keyframes: [],
                      transform: { x: 0, y: 0, scaleX: 1, scaleY: 1, rotation: 0, cropLeft: 0, cropRight: 0, cropTop: 0, cropBottom: 0 },
                      opacity: 1,
                      blendMode: 'normal',
                      speed: 1,
                      volumeDb: 0,
                      pan: 0,
                    });
                  }}
                  className={`${theme.btn} text-[10px] font-mono hover:text-rose-300`}
                  title="Clear all keyframes, speed ramps, crop & audio gain on selected clip"
                >
                  Clear FX
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-1 pt-1">
              <button onClick={() => updateSelectedClip({ transform: { ...selectedClip.transform, x: 180, y: 100, scaleX: 0.35, scaleY: 0.35 } })} className={`py-1 ${theme.btn} text-[10px]`}>PiP Corner</button>
              <button onClick={() => updateSelectedClip({ transform: { ...selectedClip.transform, x: 0, y: 0, scaleX: 1, scaleY: 1, rotation: 0 } })} className={`py-1 ${theme.btn} text-[10px]`}>Reset Transform</button>
            </div>
            <KeyframeCurveEditor keyframes={selectedClip.keyframes} startFrame={selectedClip.timelineStart} durationFrames={clipDuration(selectedClip)} onChange={(keyframes) => updateSelectedClip({ keyframes })} />
            <StabilizeAndLookPanel />
          </>
          </>
        ) : (
          <div className="text-stone-500 text-[11px]">Select a clip on the timeline to inspect transform, retime &amp; keyframes.</div>
        )}
      </div>
      )}
      {abCutIndex !== null && timeline.tracks[1]?.clips[abCutIndex] && timeline.tracks[1]?.clips[abCutIndex + 1] && (
        <ABCutTrimmerModal
          leftClip={timeline.tracks[1].clips[abCutIndex]}
          rightClip={timeline.tracks[1].clips[abCutIndex + 1]}
          rate={project.settings.frameRate}
          onNudgeCut={(d) => onUpdateTimeline("Roll Cut A/B", (tl) => ({
            ...tl,
            tracks: tl.tracks.map((t, ti) => ti !== 1 ? t : applyTrimToTrack(t, t.clips[abCutIndex].id, "out", d, "roll", 5000))
          }))}
          onClose={() => setAbCutIndex(null)}
        />
      )}
    </div>
  );
};
