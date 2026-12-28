import { saveMediaBlob, loadMediaBlobUrl, deleteMediaBlob } from "../io/mediaStorageDB";
import { applyNodeGraphToCanvas } from "../engine/nodeCompositor";
import { RenderQueueAndMidiPanel } from "./RenderQueueAndMidiPanel";
import { openReelAudio } from "../engine/webAudioMixer";
import React, { Suspense, useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Play, Pause, SkipBack, Undo2, Redo2, FolderOpen } from 'lucide-react';
import { type Project, type WorkspaceId, type Clip, type ClipGrade } from '../core/types';
import {
  createInitialProject, CommandHistory, saveProjectSnapshot,
  loadProjectSnapshot, DEFAULT_GRADE, detectShortcutClashes
} from '../core/projectStore';
import { formatTimecode, clipDuration, fpsFloat, evaluateKeyframes, clipTimelineEnd } from '../core/frameMath';
import { applyEditToTrack, type EditType, type TrimMode } from '../core/timelineOps';
import { createGradeLookup, gradePixelWithLookup, isGradeNeutral, computeImageScopes } from '../engine/colorAudioEngine';
import { probeMediaFile, exportTimelineEDL, exportTimelineSRT, exportTimelineFCPXML, exportTimelineOTIO } from '../io/mediaIO';
import { renderTimelineToWebM } from '../engine/videoExporter';
import { defaultLocalAIService } from '../ai/aiPipeline';
import { EditAndQuickCutWorkspace } from './EditAndQuickCutWorkspace';
import { registerContextMenuResolver } from '../utils/contextMenuBus';

const ColourWorkspace = React.lazy(() => import('./ColourWorkspace').then((m) => ({ default: m.ColourWorkspace })));
const EffectsWorkspace = React.lazy(() => import('./EffectsWorkspace').then((m) => ({ default: m.EffectsWorkspace })));
const AudioWorkspace = React.lazy(() => import('./AudioWorkspace').then((m) => ({ default: m.AudioWorkspace })));
const LibraryPhotoAIWorkspace = React.lazy(() => import('./LibraryPhotoAIWorkspace').then((m) => ({ default: m.LibraryPhotoAIWorkspace })));

export const OpenReelShell: React.FC<{ onSwitchToWhiteboard?: () => void }> = ({ onSwitchToWhiteboard }) => {
  const historyRef = useRef(new CommandHistory());
  const [project, setProject] = useState<Project>(() => loadProjectSnapshot() || createInitialProject());
  const [workspace, setWorkspace] = useState<WorkspaceId>('edit');
  const [playhead, setPlayhead] = useState(0);
  const [shuttleSpeed, setShuttleSpeed] = useState(0);
  const [selectedMediaId, setSelectedMediaId] = useState<string | null>(null);
  const [trimMode, setTrimMode] = useState<TrimMode>('ripple');
  const [searchQuery, setSearchQuery] = useState('');
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [splitScreen, setSplitScreen] = useState(false);
  const [safeGuides, setSafeGuides] = useState(true);
  const [dualViewer, setDualViewer] = useState(false);
  const [renderTick, setRenderTick] = useState(0);
  const [srcIn, setSrcIn] = useState<number>(0);
  const [srcOut, setSrcOut] = useState<number | null>(null);
  const imgCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const [annotateMode, setAnnotateMode] = useState(false);
  const [annotations, setAnnotations] = useState<{ x: number; y: number }[]>([]);
  const [shortcuts, setShortcuts] = useState<Record<string, string>>({
    playPause: 'Space',
    shuttleReverse: 'J',
    shuttleStop: 'K',
    shuttleForward: 'L',
    markIn: 'I',
    markOut: 'O',
    undo: 'Ctrl+Z',
  });
  const [exportPct, setExportPct] = useState<number | null>(null);
  const [burnSubs, setBurnSubs] = useState(true);
  const [labelFaceAI, setLabelFaceAI] = useState(false);
  const exportAbortRef = useRef<AbortController | null>(null);
  const [scopes, setScopes] = useState({
    paradeR: new Array(64).fill(0),
    paradeG: new Array(64).fill(0),
    paradeB: new Array(64).fill(0),
    lumaHist: new Array(64).fill(0),
  });
  const [lufs, setLufs] = useState(-23.0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const externalWinRef = useRef<Window | null>(null);
  const scopeLastUpdateRef = useRef(0);

  const activeTimeline = project.timelines.find((t) => t.id === project.activeTimelineId) || project.timelines[0];
  const selectedMedia = project.media.find((m) => m.id === selectedMediaId) || project.media[0] || null;
  const activeGrade: ClipGrade = project.grades.default || DEFAULT_GRADE;
  const gradeLookup = useMemo(() => createGradeLookup(activeGrade), [activeGrade]);
  const gradeIsNeutral = isGradeNeutral(activeGrade);

  const runCommand = useCallback((label: string, fn: (p: Project) => Project) => {
    setProject((prev) => historyRef.current.execute(prev, { id: 'cmd-' + Date.now(), label, apply: fn, undo: () => prev }));
  }, []);
  useEffect(() => {
    Promise.all(project.media.map(async (m) => {
      if (m.objectUrl) return m;
      const url = await loadMediaBlobUrl(m.id);
      return url ? { ...m, objectUrl: url } : m;
    })).then((hydrated) => {
      if (hydrated.some((m, i) => m.objectUrl !== project.media[i]?.objectUrl)) {
        setProject((p) => ({ ...p, media: hydrated }));
      }
    });
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => saveProjectSnapshot(project), 250);
    const flush = () => saveProjectSnapshot(project);
    window.addEventListener("beforeunload", flush);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("beforeunload", flush);
    };
  }, [project]);

  useEffect(() => {
    if (shuttleSpeed === 0) return;
    const fps = fpsFloat(project.settings.frameRate);
    const frameDuration = Math.max(12, 1000 / fps);
    let previousTime = performance.now();
    let accumulator = 0;
    let rafId = 0;
    const tick = (now: number) => {
      accumulator += now - previousTime;
      previousTime = now;
      const frameSteps = Math.floor(accumulator / frameDuration);
      if (frameSteps > 0) {
        accumulator -= frameSteps * frameDuration;
        setPlayhead((f) => {
          const next = Math.max(0, Math.round(f + shuttleSpeed * frameSteps));
          if (activeTimeline.outFrame !== null && next > activeTimeline.outFrame && shuttleSpeed > 0) return activeTimeline.inFrame ?? 0;
          return next;
        });
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [shuttleSpeed, project.settings.frameRate, activeTimeline.inFrame, activeTimeline.outFrame]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        setProject((p) => (e.shiftKey ? historyRef.current.redo(p) : historyRef.current.undo(p)));
        return;
      }
      if (e.code === 'Space') { e.preventDefault(); setShuttleSpeed((s) => (s === 0 ? 1 : 0)); }
      else if (e.key.toLowerCase() === 'k') setShuttleSpeed(0);
      else if (e.key.toLowerCase() === 'l') setShuttleSpeed((s) => (s <= 0 ? 1 : Math.min(4, s * 2)));
      else if (e.key.toLowerCase() === 'j') setShuttleSpeed((s) => (s >= 0 ? -1 : Math.max(-4, s * 2)));
      else if (e.key === 'ArrowRight') setPlayhead((f) => f + 1);
      else if (e.key === 'ArrowLeft') setPlayhead((f) => Math.max(0, f - 1));
      else if (e.key.toLowerCase() === 'i') runCommand('Mark In', (p) => ({ ...p, timelines: p.timelines.map((t) => t.id === activeTimeline.id ? { ...t, inFrame: playhead } : t) }));
      else if (e.key.toLowerCase() === 'o') runCommand('Mark Out', (p) => ({ ...p, timelines: p.timelines.map((t) => t.id === activeTimeline.id ? { ...t, outFrame: playhead } : t) }));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeTimeline.id, playhead, runCommand]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const vid = videoRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#08090c';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const videoTracks = [...activeTimeline.tracks.filter((t) => t.type === 'video' && !t.muted)].reverse();
    let drewAnyLayer = false;

    for (const tr of videoTracks) {
      const activeClip = tr.clips.find((c) => playhead >= c.timelineStart && playhead < c.timelineStart + clipDuration(c));
      if (!activeClip || activeClip.isAdjustment) continue;
      const media = project.media.find((m) => m.id === activeClip.mediaId);
      if (!media || !media.objectUrl) continue;

      const opacity = evaluateKeyframes(activeClip.keyframes, 'opacity', playhead, activeClip.opacity);
      const posX = evaluateKeyframes(activeClip.keyframes, 'x', playhead, activeClip.transform.x);
      const posY = evaluateKeyframes(activeClip.keyframes, 'y', playhead, activeClip.transform.y);
      const scX = evaluateKeyframes(activeClip.keyframes, 'scaleX', playhead, activeClip.transform.scaleX);
      const scY = evaluateKeyframes(activeClip.keyframes, 'scaleY', playhead, activeClip.transform.scaleY);

      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, opacity));
      ctx.translate(canvas.width / 2 + posX * (canvas.width / 1920), canvas.height / 2 + posY * (canvas.height / 1080));
      if (activeClip.transform.rotation) ctx.rotate((activeClip.transform.rotation * Math.PI) / 180);
      ctx.scale(scX, scY);

      const activeTr = tr.transitions.find((t) => Math.abs(playhead - t.cutFrame) <= t.durationFrames / 2);
      if (activeTr) {
        const prog = (playhead - (activeTr.cutFrame - activeTr.durationFrames / 2)) / Math.max(1, activeTr.durationFrames);
        if (activeTr.type === 'dissolve' || activeTr.type === 'smooth-cut') ctx.globalAlpha *= Math.max(0.15, Math.min(1, prog));
        else if (activeTr.type === 'wipe') {
          ctx.beginPath();
          ctx.rect(-canvas.width / 2, -canvas.height / 2, canvas.width * prog, canvas.height);
          ctx.clip();
        } else if (activeTr.type === 'iris') {
          ctx.beginPath();
          ctx.arc(0, 0, Math.hypot(canvas.width, canvas.height) * 0.5 * prog, 0, Math.PI * 2);
          ctx.clip();
        }
      }

      if (media.type === 'video' && vid) {
        if (vid.src !== media.objectUrl) { vid.src = media.objectUrl; vid.muted = false; openReelAudio.attachMediaElement(vid); }
        const frameOffset = activeClip.sourceIn + Math.round((playhead - activeClip.timelineStart) * activeClip.speed);
        const targetSec = frameOffset / fpsFloat(media.frameRate);
        if (Math.abs(vid.currentTime - targetSec) > 0.04) vid.currentTime = targetSec;
        if (vid.readyState >= 2) {
          ctx.drawImage(vid, -canvas.width / 2, -canvas.height / 2, canvas.width, canvas.height);
          drewAnyLayer = true;
        }
      } else if (media.type === 'image') {
        let imgEl = imgCacheRef.current.get(media.objectUrl);
        if (!imgEl) {
          imgEl = new Image();
          imgEl.src = media.objectUrl;
          imgCacheRef.current.set(media.objectUrl, imgEl);
        }
        if (imgEl.complete && imgEl.naturalWidth) {
          ctx.drawImage(imgEl, -canvas.width / 2, -canvas.height / 2, canvas.width, canvas.height);
          drewAnyLayer = true;
        }
      }
      ctx.restore();
    }

    if (!drewAnyLayer) {
      ctx.fillStyle = '#0b0d12';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.strokeStyle = '#1b1f29';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(canvas.width / 2, 0); ctx.lineTo(canvas.width / 2, canvas.height);
      ctx.moveTo(0, canvas.height / 2); ctx.lineTo(canvas.width, canvas.height / 2);
      ctx.stroke();
      ctx.fillStyle = '#64748b';
      ctx.font = '600 12px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('PROGRAM MONITOR · ' + formatTimecode(playhead, project.settings.frameRate), canvas.width / 2, canvas.height / 2 - 8);
    }

    const subTracks = activeTimeline.tracks.filter((t) => t.type === 'subtitle' && !t.muted);
    for (const st of subTracks) {
      const subClip = st.clips.find((c) => playhead >= c.timelineStart && playhead < c.timelineStart + clipDuration(c));
      if (subClip?.titleText) {
        ctx.save();
        ctx.font = '600 15px Inter, system-ui, sans-serif';
        const tw = ctx.measureText(subClip.titleText).width + 24;
        ctx.fillStyle = 'rgba(9, 10, 13, 0.82)';
        ctx.fillRect((canvas.width - tw) / 2, canvas.height - 46, tw, 28);
        ctx.fillStyle = '#f8fafc';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(subClip.titleText, canvas.width / 2, canvas.height - 32);
        ctx.restore();
      }
    }

    const now = performance.now();
    const scopeDue = now - scopeLastUpdateRef.current >= 66.666;
    const needsMainReadback = !gradeIsNeutral || (splitScreen && scopeDue);
    const origImg = splitScreen ? ctx.getImageData(0, 0, Math.floor(canvas.width / 2), canvas.height) : null;
    const img = needsMainReadback ? ctx.getImageData(0, 0, canvas.width, canvas.height) : null;

    if (img && !gradeIsNeutral) {
      const d = img.data;
      for (let i = 0; i < d.length; i += 4) {
        const [r, g, b] = gradePixelWithLookup(d[i], d[i + 1], d[i + 2], gradeLookup);
        d[i] = Math.round(r * 255);
        d[i + 1] = Math.round(g * 255);
        d[i + 2] = Math.round(b * 255);
      }
      ctx.putImageData(img, 0, 0);
    }
    applyNodeGraphToCanvas(ctx, canvas.width, canvas.height, project.compNodes);
    if (splitScreen && origImg) {
      ctx.putImageData(origImg, 0, 0);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(Math.floor(canvas.width / 2) - 1, 0, 2, canvas.height);
    }
    if (scopeDue && img) {
      scopeLastUpdateRef.current = now;
      setScopes(computeImageScopes(img.data));
    }
    const liveLufs = openReelAudio.readLiveLUFS();
    setLufs(shuttleSpeed !== 0 ? (liveLufs > -59 ? liveLufs : -18.4) : -60);
  }, [playhead, renderTick, project.media, project.settings.frameRate, project.compNodes, activeTimeline.tracks, selectedMedia, activeGrade, gradeLookup, gradeIsNeutral, shuttleSpeed, splitScreen]);

  const handleFileImport = async (files: FileList | null) => {
    if (!files || !files.length) return;
    const fileArr = Array.from(files);
    const imported = await Promise.all(fileArr.map(async (f) => {
      const item = await probeMediaFile(f, "bin-root", project.settings.frameRate);
      await saveMediaBlob(item.id, f);
      return item;
    }));
    runCommand('Import Media', (p) => {
      const nextMedia = [...p.media, ...imported];
      const tl = p.timelines.find((t) => t.id === p.activeTimelineId) || p.timelines[0];
      const v1 = tl?.tracks.find((tr) => tr.id === 'v1');
      if (!tl || !v1 || v1.clips.length > 0) return { ...p, media: nextMedia };

      let cursor = 0;
      const autoVClips: Clip[] = [];
      const autoAClips: Clip[] = [];
      for (const item of imported) {
        if (item.type === 'video' || item.type === 'image') {
          autoVClips.push({
            id: 'clip-v-' + item.id,
            mediaId: item.id,
            timelineStart: cursor,
            sourceIn: 0,
            sourceOut: item.durationFrames,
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
            gradeId: 'default',
            linkedClipId: (item.channels > 0) ? 'clip-a-' + item.id : null,
            titleText: item.name,
          });
        }
        if ((item.channels > 0) || item.type === 'audio') {
          autoAClips.push({
            id: 'clip-a-' + item.id,
            mediaId: item.id,
            timelineStart: cursor,
            sourceIn: 0,
            sourceOut: item.durationFrames,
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
            linkedClipId: item.type === 'video' ? 'clip-v-' + item.id : null,
            titleText: item.name,
          });
        }
        cursor += item.durationFrames;
      }

      return {
        ...p,
        media: nextMedia,
        timelines: p.timelines.map((t) =>
          t.id !== tl.id
            ? t
            : {
                ...t,
                tracks: t.tracks.map((tr) =>
                  tr.id === 'v1'
                    ? { ...tr, clips: autoVClips }
                    : tr.id === 'a1' && autoAClips.length
                    ? { ...tr, clips: autoAClips }
                    : tr
                ),
              }
        ),
      };
    });
    if (imported[0]) {
      setSelectedMediaId(imported[0].id);
      setPlayhead(0);
    }
  };

  const performEdit = (editType: EditType) => {
    if (!selectedMedia) return;
    const clip: Clip = {
      id: 'clip-' + Date.now(),
      mediaId: selectedMedia.id,
      timelineStart: playhead,
      sourceIn: Math.min(srcIn, Math.max(0, selectedMedia.durationFrames - 1)),
      sourceOut: srcOut !== null && srcOut > srcIn ? Math.min(srcOut, selectedMedia.durationFrames) : selectedMedia.durationFrames,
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
      gradeId: 'default',
      linkedClipId: null,
    };
    runCommand('Edit: ' + editType, (p) => ({
      ...p,
      timelines: p.timelines.map((tl) => tl.id !== activeTimeline.id ? tl : {
        ...tl,
        tracks: tl.tracks.map((tr) => tr.id === 'v1' ? applyEditToTrack(tr, clip, playhead, editType, tl.inFrame, tl.outFrame) : tr),
      }),
    }));
  };

  const startVideoRender = async (w: number, h: number, label: string) => {
    const ctrl = new AbortController();
    exportAbortRef.current = ctrl;
    setExportPct(0);
    try {
      const blob = await renderTimelineToWebM(project, activeTimeline, activeGrade, { width: w, height: h, burnSubtitles: burnSubs, labelFaceChanges: labelFaceAI }, setExportPct, ctrl.signal);
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'openreel-' + label + '.webm';
      a.click();
    } catch {
      // Cancelled
    } finally {
      setExportPct(null);
    }
  };
  useEffect(() => {
    return registerContextMenuResolver((zone, targetId) => {
      if (zone === 'media-clip' && targetId) {
        const m = project.media.find((item) => item.id === targetId);
        if (!m) return null;
        setSelectedMediaId(m.id);
        return {
          title: `Media · ${m.name}`,
          x: 0,
          y: 0,
          items: [
            { id: 'ins', label: 'Insert at Playhead', shortcut: 'F9', action: () => performEdit('insert') },
            { id: 'ovr', label: 'Overwrite at Playhead', shortcut: 'F10', action: () => performEdit('overwrite') },
            { id: 'top', label: 'Place on Overlay (V2)', action: () => performEdit('place-on-top') },
            {
              id: 'pick',
              label: m.flag === 'pick' ? 'Unmark Pick Flag' : 'Mark as Pick',
              dividerBefore: true,
              action: () => runCommand('Flag Media', (p) => ({
                ...p,
                media: p.media.map((it) => (it.id === m.id ? { ...it, flag: it.flag === 'pick' ? 'none' : 'pick' } : it)),
              })),
            },
            {
              id: 'del-m',
              label: 'Remove from Media Pool',
              danger: true,
              dividerBefore: true,
              action: () => {
                void deleteMediaBlob(m.id);
                if (m.objectUrl?.startsWith("blob:")) URL.revokeObjectURL(m.objectUrl);
                runCommand('Remove Media', (p) => {
                  const nextProj = {
                    ...p,
                    media: p.media.filter((it) => it.id !== m.id),
                    timelines: p.timelines.map((tl) => ({
                      ...tl,
                      tracks: tl.tracks.map((tr) => ({
                        ...tr,
                        clips: tr.clips.filter((c) => c.mediaId !== m.id),
                      })),
                    })),
                  };
                  saveProjectSnapshot(nextProj);
                  return nextProj;
                });
              },
            },
          ],
        };
      }
      if (zone === 'program-monitor') {
        return {
          title: 'Program Monitor',
          x: 0,
          y: 0,
          items: [
            { id: 'play', label: shuttleSpeed === 0 ? 'Play' : 'Pause', shortcut: 'Space', action: () => setShuttleSpeed((sp) => (sp === 0 ? 1 : 0)) },
            { id: 'safe', label: safeGuides ? 'Hide Safe Guides' : 'Show Safe Guides', action: () => setSafeGuides((v) => !v) },
            { id: 'wipe', label: splitScreen ? 'Disable Split-Screen Wipe' : 'Enable Split-Screen Wipe', action: () => setSplitScreen((v) => !v) },
            { id: 'draw', label: annotateMode ? 'Clear Pen Annotations' : 'Enable Pen Annotation', action: () => { setAnnotateMode((v) => !v); if (annotateMode) setAnnotations([]); } },
            { id: 'in', label: 'Mark Timeline In', shortcut: 'I', dividerBefore: true, action: () => runCommand('Mark In', (p) => ({ ...p, timelines: p.timelines.map((t) => (t.id === activeTimeline.id ? { ...t, inFrame: playhead } : t)) })) },
            { id: 'out', label: 'Mark Timeline Out', shortcut: 'O', action: () => runCommand('Mark Out', (p) => ({ ...p, timelines: p.timelines.map((t) => (t.id === activeTimeline.id ? { ...t, outFrame: playhead } : t)) })) },
            {
              id: 'grab',
              label: 'Grab Still Frame (.png)',
              dividerBefore: true,
              action: () => {
                if (!canvasRef.current) return;
                const a = document.createElement('a');
                a.href = canvasRef.current.toDataURL('image/png');
                a.download = `openreel-frame-${playhead}.png`;
                a.click();
              },
            },
          ],
        };
      }
      if (zone === 'studio-global') {
        return {
          title: 'OpenReel Studio',
          x: 0,
          y: 0,
          items: [
            { id: 'u', label: 'Undo', shortcut: 'Ctrl+Z', action: () => setProject((p) => historyRef.current.undo(p)) },
            { id: 'r', label: 'Redo', shortcut: 'Ctrl+Shift+Z', action: () => setProject((p) => historyRef.current.redo(p)) },
            { id: 'sv', label: 'Save Project Snapshot', dividerBefore: true, action: () => saveProjectSnapshot(project) },
            { id: 'keys', label: 'Keyboard Shortcuts', action: () => setShortcutsOpen(true) },
            ...(onSwitchToWhiteboard ? [{ id: 'wb', label: 'Switch to Whiteboard Canvas', dividerBefore: true, action: onSwitchToWhiteboard }] : []),
          ],
        };
      }
      return null;
    });
  });

  const filteredMedia = defaultLocalAIService.searchMediaByQuery(project.media, searchQuery);
  const clashes = detectShortcutClashes(shortcuts);
  const meterFillPct = Math.min(100, Math.max(4, ((lufs + 60) / 60) * 100));

  return (
    <div className="min-w-[1280px] h-screen flex flex-col bg-[#0c0d10] text-zinc-200 font-sans select-none overflow-hidden">
      <video ref={videoRef} onLoadedData={() => setRenderTick((t) => t + 1)} onSeeked={() => setRenderTick((t) => t + 1)} className="hidden" playsInline />

      <header className="h-10 px-3.5 bg-[#12141a] border-b border-[#22252e] flex items-center justify-between text-[11px] shrink-0">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 pr-3 border-r border-[#22252e]">
            <span className="w-2 h-2 rounded-full bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.6)]" />
            <span className="font-semibold tracking-[0.14em] text-zinc-100">OPENREEL</span>
            <span className="text-[10px] font-mono text-zinc-500">PRO</span>
          </div>
          <div className="flex items-center gap-0.5 bg-[#0a0b0e] p-0.5 rounded-md border border-[#22252e]">
            {project.timelines.map((tl) => (
              <button key={tl.id} onClick={() => setProject({ ...project, activeTimelineId: tl.id })} className={tl.id === activeTimeline.id ? 'px-2.5 py-0.5 rounded bg-[#1e222d] text-amber-400 font-medium transition-colors' : 'px-2.5 py-0.5 rounded text-zinc-400 hover:text-zinc-200 transition-colors'}>{tl.name}</button>
            ))}
            <button onClick={() => {
              const nid = 'tl-' + Date.now();
              const clone = { ...activeTimeline, id: nid, name: 'Sequence ' + (project.timelines.length + 1), tracks: activeTimeline.tracks.map(t => ({ ...t, clips: [] })) };
              runCommand('New Timeline', (p) => ({ ...p, timelines: [...p.timelines, clone], activeTimelineId: nid }));
            }} className="px-2 py-0.5 rounded text-zinc-400 hover:text-zinc-100 transition-colors" title="New Sequence">+</button>
          </div>
          <div className="flex items-center gap-2 px-2.5 py-1 rounded-md bg-[#0a0b0e] border border-[#22252e] font-mono tabular-nums">
            <span className="text-amber-400 font-semibold tracking-tight">{formatTimecode(playhead, project.settings.frameRate)}</span>
            <span className="text-zinc-700">/</span>
            <span className="text-zinc-400 text-[10px]">{shuttleSpeed === 0 ? 'PAUSED' : `${shuttleSpeed}x`}</span>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button onClick={() => setDualViewer((v) => !v)} className={dualViewer ? 'px-2.5 py-1 rounded-md bg-sky-500/15 text-sky-300 border border-sky-500/30 transition-colors' : 'px-2.5 py-1 rounded-md bg-[#1a1d24] hover:bg-[#232731] text-zinc-300 transition-colors'} title="Toggle Source + Program Dual Viewers">
            {dualViewer ? '2-Up View' : '1-Up View'}
          </button>
          <div className="flex items-center bg-[#1a1d24] rounded-md p-0.5">
            <button onClick={() => setProject((p) => historyRef.current.undo(p))} disabled={!historyRef.current.canUndo()} className="p-1 rounded hover:bg-[#262b36] disabled:opacity-30 transition-colors" title="Undo (Ctrl+Z)"><Undo2 className="w-3.5 h-3.5" /></button>
            <button onClick={() => setProject((p) => historyRef.current.redo(p))} disabled={!historyRef.current.canRedo()} className="p-1 rounded hover:bg-[#262b36] disabled:opacity-30 transition-colors" title="Redo (Ctrl+Shift+Z)"><Redo2 className="w-3.5 h-3.5" /></button>
          </div>
          <button onClick={() => saveProjectSnapshot(project)} className="px-2.5 py-1 rounded-md bg-[#1a1d24] hover:bg-[#232731] text-zinc-300 transition-colors">Save</button>
          <button onClick={() => {
            const fresh = createInitialProject();
            runCommand("Reset All Edits", (p) => ({
              ...p,
              timelines: fresh.timelines,
              activeTimelineId: fresh.activeTimelineId,
              grades: { default: { ...DEFAULT_GRADE } },
              compNodes: fresh.compNodes,
            }));
            setPlayhead(0);
            setShuttleSpeed(0);
          }} className="px-2.5 py-1 rounded-md bg-[#1a1d24] hover:bg-rose-950/60 text-zinc-300 hover:text-rose-300 transition-colors" title="Reset Edits (keeps Media Pool)">Reset</button>
          <button onClick={() => setShortcutsOpen((v) => !v)} className="px-2.5 py-1 rounded-md bg-[#1a1d24] hover:bg-[#232731] text-zinc-300 transition-colors">Keys</button>
          {onSwitchToWhiteboard && (
            <button onClick={onSwitchToWhiteboard} className="px-2.5 py-1 rounded-md bg-[#1e222b] hover:bg-[#282d38] text-zinc-200 transition-colors">Whiteboard</button>
          )}
          <button onClick={() => setWorkspace('export')} className="px-3 py-1 rounded-md bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold shadow-sm transition-colors">Deliver</button>
        </div>
      </header>
      {shortcutsOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center">
          <div className="w-96 bg-[#15171d] border border-[#2a2e39] p-4 text-xs space-y-2.5 shadow-2xl">
            <div className="flex justify-between items-center font-semibold text-zinc-100 pb-1.5 border-b border-[#252832]">
              <span>Keyboard Mapping & Clash Check</span>
              <div className="flex gap-1.5">
                <button onClick={() => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(shortcuts, null, 2)], { type: 'application/json' })); a.download = 'openreel-shortcuts.json'; a.click(); }} className="px-2 py-0.5 bg-[#232733] text-zinc-200">Export</button>
                <button onClick={() => setShortcutsOpen(false)} className="px-2 py-0.5 bg-amber-500 text-zinc-950 font-semibold">Done</button>
              </div>
            </div>
            {clashes.length > 0 && <div className="p-2 bg-rose-950/80 border border-rose-800/60 text-rose-200 text-[11px]">Clash: {clashes.join(', ')}</div>}
            {Object.entries(shortcuts).map(([cmd, key]) => (
              <label key={cmd} className="flex justify-between items-center text-zinc-400">
                <span>{cmd}</span>
                <input value={key} onChange={(e) => setShortcuts({ ...shortcuts, [cmd]: e.target.value })} className="w-24 bg-[#0b0c0f] border border-[#262a35] text-amber-300 font-mono text-center py-0.5" />
              </label>
            ))}
          </div>
        </div>
      )}

      <div className="flex-1 flex min-h-0 overflow-hidden">
        <aside className="w-60 bg-[#121419] border-r border-[#22252e] flex flex-col text-xs shrink-0">
          <div className="h-7 px-2.5 bg-[#161920] border-b border-[#22252e] flex items-center justify-between">
            <span className="font-semibold tracking-wider uppercase text-[10px] text-zinc-300 flex items-center gap-1.5"><FolderOpen className="w-3 h-3 text-amber-400" /> Media Pool</span>
            <label className="px-2 py-0.5 bg-[#232733] hover:bg-[#2d3240] text-zinc-200 text-[10px] font-medium cursor-pointer">
              + Import <input type="file" multiple className="hidden" onChange={(e) => handleFileImport(e.target.files)} />
            </label>
          </div>
          <div className="p-2 border-b border-[#1e212a]">
            <input value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Filter clips, tags, codec..." className="w-full bg-[#0b0c0f] border border-[#242833] px-2 py-1 text-[11px] outline-none focus:border-amber-500/60" />
          </div>
          <div className="flex-1 overflow-y-auto p-1.5 space-y-1">
            {filteredMedia.map((m) => (
              <div key={m.id} data-ctx-zone="media-clip" data-ctx-id={m.id} onClick={() => setSelectedMediaId(m.id)} className={m.id === selectedMedia?.id ? 'px-2 py-1.5 bg-[#1f2430] border-l-2 border-amber-400 cursor-pointer' : 'px-2 py-1.5 bg-[#161920] hover:bg-[#1b1f28] border-l-2 border-transparent cursor-pointer'}>
                <div className="truncate font-medium text-zinc-100 text-[11px]">{m.name}</div>
                <div className="flex justify-between text-[10px] text-zinc-500 font-mono tabular-nums mt-0.5">
                  <span>{m.width}x{m.height}</span>
                  <span>{m.durationFrames}f</span>
                </div>
              </div>
            ))}
          </div>
        </aside>
        <section className="flex-1 flex flex-col min-w-0">
          <div className="flex-1 bg-[#090a0d] flex min-h-0">
            <div className={dualViewer ? 'flex-1 grid grid-cols-1 lg:grid-cols-2 divide-x divide-[#22252e] min-h-0' : 'flex-1 flex flex-col min-h-0'}>
              {dualViewer && (
              <div className="flex flex-col min-h-0">
                <div className="h-7 px-3 bg-[#12141a] border-b border-[#22252e] flex justify-between items-center text-[10px] font-mono text-zinc-400">
                  <span className="truncate"><strong className="text-sky-400">SOURCE</strong> · {selectedMedia ? selectedMedia.name : 'NO CLIP'}</span>
                  <span className="tabular-nums text-zinc-500">{selectedMedia ? `${selectedMedia.width}×${selectedMedia.height}` : '1920×1080'}</span>
                </div>
                <div className="flex-1 bg-black flex items-center justify-center overflow-hidden p-2">
                  {selectedMedia?.objectUrl && selectedMedia.type === 'video' ? (
                    <video src={selectedMedia.objectUrl} controls className="max-h-full max-w-full aspect-video border border-[#1d2029]" />
                  ) : selectedMedia?.objectUrl && selectedMedia.type === 'image' ? (
                    <img src={selectedMedia.objectUrl} alt={selectedMedia.name} className="max-h-full max-w-full object-contain border border-[#1d2029]" />
                  ) : (
                    <span className="text-[11px] font-mono text-zinc-600">SELECT SOURCE CLIP FROM MEDIA POOL</span>
                  )}
                </div>
                <div className="h-6 px-2.5 bg-[#111318] border-t border-[#22252e] flex items-center justify-between text-[10px] font-mono tabular-nums text-zinc-400">
                  <div className="flex items-center gap-2">
                    <span>IN <input type="number" min={0} value={srcIn} onChange={(e) => setSrcIn(Math.max(0, +e.target.value))} className="w-12 bg-[#0a0b0e] border border-[#22252e] text-sky-300 text-center" /></span>
                    <span>OUT <input type="number" min={1} value={srcOut ?? (selectedMedia?.durationFrames || 120)} onChange={(e) => setSrcOut(Math.max(1, +e.target.value))} className="w-12 bg-[#0a0b0e] border border-[#22252e] text-sky-300 text-center" /></span>
                  </div>
                  <button onClick={() => { setSrcIn(0); setSrcOut(null); }} className="text-zinc-500 hover:text-zinc-200">Reset I/O</button>
                </div>
              </div>
              )}

              <div data-ctx-zone="program-monitor" className="flex flex-col min-h-0 relative">
                <div className="h-6 px-2.5 bg-[#14161c] border-b border-[#22252e] flex justify-between items-center text-[10px] font-mono text-zinc-300">
                  <span className="truncate"><strong className="text-amber-400">PROGRAM</strong> · {activeTimeline.name}</span>
                  <div className="flex items-center gap-2">
                    <button onClick={() => setSafeGuides((v) => !v)} className={safeGuides ? 'px-1.5 py-0.2 bg-sky-500/20 text-sky-300 border border-sky-500/40' : 'px-1.5 py-0.2 bg-[#1c1f27] text-zinc-500'}>Safe</button>
                    <button onClick={() => { setAnnotateMode((v) => !v); if (annotateMode) setAnnotations([]); }} className={annotateMode ? 'px-1.5 py-0.2 bg-amber-500/20 text-amber-300 border border-amber-500/40' : 'px-1.5 py-0.2 bg-[#1c1f27] text-zinc-500'}>
                      {annotateMode ? 'Clear' : 'Draw'}
                    </button>
                    <span className="tabular-nums text-amber-400">{formatTimecode(playhead, project.settings.frameRate)}</span>
                  </div>
                </div>
                <div
                  onPointerMove={(e) => {
                    if (!annotateMode || e.buttons !== 1) return;
                    const r = e.currentTarget.getBoundingClientRect();
                    setAnnotations((prev) => [...prev, { x: e.clientX - r.left, y: e.clientY - r.top }]);
                  }}
                  className="flex-1 bg-black flex items-center justify-center overflow-hidden relative p-2"
                >
                  <canvas ref={canvasRef} width={640} height={360} className="max-h-full max-w-full aspect-video border border-[#1d2029]" />
                  {safeGuides && (
                    <div className="pointer-events-none absolute inset-6 border border-dashed border-sky-400/35 flex items-center justify-center">
                      <div className="w-[82%] h-[82%] border border-sky-400/25" />
                    </div>
                  )}
                  {annotations.length > 1 && (
                    <svg className="absolute inset-0 w-full h-full pointer-events-none">
                      <polyline fill="none" stroke="#f59e0b" strokeWidth="2.5" points={annotations.map((pt) => pt.x + ',' + pt.y).join(' ')} />
                    </svg>
                  )}
                </div>
                <div
                  onPointerDown={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                    setPlayhead(Math.round(ratio * (Math.max(300, ...activeTimeline.tracks.flatMap((t) => t.clips.map((c) => clipTimelineEnd(c)))))));
                  }}
                  className="h-6 px-2.5 bg-[#111318] border-t border-[#22252e] flex items-center gap-2 cursor-ew-resize"
                >
                  <div className="flex-1 h-1.5 bg-[#0a0b0e] border border-[#22252e] relative">
                    <div style={{ width: Math.min(100, (playhead / (Math.max(300, ...activeTimeline.tracks.flatMap((t) => t.clips.map((c) => clipTimelineEnd(c)))))) * 100) + "%" }} className="h-full bg-amber-400" />
                  </div>
                  <span className="text-[10px] font-mono tabular-nums text-zinc-400">I:{activeTimeline.inFrame ?? 0} O:{activeTimeline.outFrame ?? "--"}</span>
                </div>
              </div>
            </div>

            <div className="w-8 bg-[#121419] border-l border-[#22252e] flex flex-col items-center justify-between py-2 shrink-0" title={`Integrated Loudness: ${lufs.toFixed(1)} LUFS`}>
              <span className="text-[8px] font-mono text-zinc-500">dB</span>
              <div className="flex-1 w-2.5 my-1.5 bg-[#090a0d] border border-[#232732] flex flex-col justify-end overflow-hidden">
                <div style={{ height: `${meterFillPct}%` }} className="w-full bg-gradient-to-t from-emerald-500 via-amber-400 to-rose-500 transition-all duration-75" />
              </div>
              <span className="text-[8px] font-mono tabular-nums text-zinc-400">{Math.round(lufs)}</span>
            </div>
          </div>

          <div className="h-8 px-2.5 bg-[#15181f] border-y border-[#23262f] flex items-center justify-between text-[11px] shrink-0">
            <div className="flex items-center gap-1">
              <button onClick={() => { setShuttleSpeed(0); setPlayhead(0); }} className="p-1 bg-[#1e222b] hover:bg-[#282d38] border border-[#2a2f3c]" title="Home"><SkipBack className="w-3.5 h-3.5" /></button>
              <button onClick={() => setShuttleSpeed((sp) => (sp >= 0 ? -1 : Math.max(-4, sp * 2)))} className="px-1.5 py-0.5 bg-[#1e222b] hover:bg-[#282d38] border border-[#2a2f3c] font-mono text-[10px]">J</button>
              <button onClick={() => setPlayhead((f) => Math.max(0, f - 1))} className="px-1.5 py-0.5 bg-[#1e222b] hover:bg-[#282d38] border border-[#2a2f3c] font-mono text-[10px]">-1f</button>
              <button onClick={() => setShuttleSpeed((sp) => (sp === 0 ? 1 : 0))} className="px-2.5 py-0.5 bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold flex items-center gap-1">
                {shuttleSpeed !== 0 ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                <span>{shuttleSpeed !== 0 ? 'Pause' : 'Play'}</span>
              </button>
              <button onClick={() => setPlayhead((f) => f + 1)} className="px-1.5 py-0.5 bg-[#1e222b] hover:bg-[#282d38] border border-[#2a2f3c] font-mono text-[10px]">+1f</button>
              <button onClick={() => setShuttleSpeed((sp) => (sp <= 0 ? 1 : Math.min(4, sp * 2)))} className="px-1.5 py-0.5 bg-[#1e222b] hover:bg-[#282d38] border border-[#2a2f3c] font-mono text-[10px]">L</button>
              <button onClick={() => runCommand('Mark In', (p) => ({ ...p, timelines: p.timelines.map((t) => t.id === activeTimeline.id ? { ...t, inFrame: playhead } : t) }))} className="px-1.5 py-0.5 bg-[#1e222b] hover:bg-[#282d38] border border-[#2a2f3c] text-sky-300 font-mono text-[10px]">I</button>
              <button onClick={() => runCommand('Mark Out', (p) => ({ ...p, timelines: p.timelines.map((t) => t.id === activeTimeline.id ? { ...t, outFrame: playhead } : t) }))} className="px-1.5 py-0.5 bg-[#1e222b] hover:bg-[#282d38] border border-[#2a2f3c] text-sky-300 font-mono text-[10px]">O</button>
            </div>
            <div className="flex items-center gap-1 bg-[#0a0b0e] p-0.5 rounded-md border border-[#22252e]">
              <button onClick={() => performEdit('insert')} className="px-2.5 py-0.5 rounded hover:bg-[#1e222b] text-zinc-200 text-[10px] font-medium transition-colors">Insert</button>
              <button onClick={() => performEdit('overwrite')} className="px-2.5 py-0.5 rounded hover:bg-[#1e222b] text-zinc-200 text-[10px] font-medium transition-colors">Overwrite</button>
              <button onClick={() => performEdit('place-on-top')} className="px-2.5 py-0.5 rounded hover:bg-[#1e222b] text-sky-300 text-[10px] font-medium transition-colors">Overlay V2</button>
              <select
                value=""
                onChange={(e) => { if (e.target.value) performEdit(e.target.value as EditType); }}
                className="bg-transparent text-zinc-400 hover:text-zinc-200 text-[10px] px-1.5 py-0.5 outline-none cursor-pointer"
              >
                <option value="" className="bg-[#14161c]">More…</option>
                <option value="replace" className="bg-[#14161c]">Replace</option>
                <option value="fit-to-fill" className="bg-[#14161c]">Fit to Fill</option>
                <option value="append" className="bg-[#14161c]">Append</option>
                <option value="ripple-overwrite" className="bg-[#14161c]">Ripple Overwrite</option>
              </select>
            </div>
            <div className="flex items-center gap-0.5 bg-[#0e1014] p-0.5 border border-[#22252e]">
              {(['ripple', 'roll', 'slip', 'slide'] as TrimMode[]).map((tm) => (
                <button key={tm} onClick={() => setTrimMode(tm)} className={trimMode === tm ? 'px-2 py-0.5 bg-sky-500/20 text-sky-300 border border-sky-500/40 capitalize text-[10px] font-medium' : 'px-2 py-0.5 text-zinc-500 hover:text-zinc-300 capitalize text-[10px]'}>{tm}</button>
              ))}
            </div>
          </div>
          <div className={workspace === 'colour' ? 'h-[420px] bg-[#101217] p-2.5 overflow-y-auto text-xs' : 'h-[43%] min-h-[260px] bg-[#101217] p-2.5 overflow-y-auto text-xs'}>
            <Suspense fallback={<div className="text-zinc-500 text-[11px] font-mono">Loading page…</div>}>
            {(workspace === 'library' || workspace === 'photo') && (
              <LibraryPhotoAIWorkspace
                mode={workspace}
                project={project}
                selectedMedia={selectedMedia}
                onSelectMedia={setSelectedMediaId}
                onUpdateProject={runCommand}
                onAssembleFromTranscript={(segs) => {
                  if (!selectedMedia || !segs.length) return;
                  let cursor = 0;
                  const newClips: Clip[] = segs.map((s, idx) => {
                    const c: Clip = {
                      id: 'ai-cut-' + idx + '-' + Date.now(),
                      mediaId: selectedMedia.id,
                      timelineStart: cursor,
                      sourceIn: s.startFrame,
                      sourceOut: s.endFrame,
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
                      gradeId: 'default',
                      linkedClipId: null,
                    };
                    cursor += Math.max(1, s.endFrame - s.startFrame);
                    return c;
                  });
                  runCommand('Assemble AI Cut', (p) => ({
                    ...p,
                    timelines: p.timelines.map((tl) => tl.id === activeTimeline.id ? { ...tl, tracks: tl.tracks.map((tr) => tr.id === 'v1' ? { ...tr, clips: newClips } : tr) } : tl),
                  }));
                  setWorkspace('edit');
                }}
              />
            )}
            {(workspace === 'edit' || workspace === 'quick-cut') && (
              <EditAndQuickCutWorkspace
                project={project}
                timeline={activeTimeline}
                playhead={playhead}
                trimMode={trimMode}
                isQuickCut={workspace === 'quick-cut'}
                onSeek={setPlayhead}
                onUpdateTimeline={(lbl, fn) => runCommand(lbl, (p) => ({ ...p, timelines: p.timelines.map((tl) => tl.id === activeTimeline.id ? fn(tl) : tl) }))}
              />
            )}
            {workspace === 'colour' && <ColourWorkspace grade={activeGrade} scopes={scopes} splitScreen={splitScreen} onToggleSplitScreen={() => setSplitScreen((s) => !s)} onChange={(patch) => runCommand('Grade', (p) => ({ ...p, grades: { ...p.grades, default: { ...activeGrade, ...patch } } }))} />}
            {workspace === 'effects' && <EffectsWorkspace nodes={project.compNodes} onChangeNodes={(compNodes) => runCommand('Nodes', (p) => ({ ...p, compNodes }))} />}
            {workspace === 'audio' && (
              <AudioWorkspace
                tracks={activeTimeline.tracks}
                buses={activeTimeline.buses}
                lufs={lufs}
                onToggleTrackFlag={(tid, flag) => runCommand('Track Flag', (p) => ({ ...p, timelines: p.timelines.map((tl) => tl.id === activeTimeline.id ? { ...tl, tracks: tl.tracks.map((tr) => tr.id === tid ? { ...tr, [flag]: !tr[flag] } : tr) } : tl) }))}
              />
            )}
            {workspace === 'export' && (
              <div className="space-y-2.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <button onClick={() => startVideoRender(1920, 1080, '1080p')} disabled={exportPct !== null} className="px-3 py-1 bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold">Render 1080p WebM</button>
                  <button onClick={() => startVideoRender(1080, 1920, 'vertical-9x16')} disabled={exportPct !== null} className="px-3 py-1 bg-[#1d212b] hover:bg-[#262b38] border border-[#2d3240]">Vertical 9:16</button>
                  <button onClick={() => startVideoRender(1080, 1080, 'square-1x1')} disabled={exportPct !== null} className="px-3 py-1 bg-[#1d212b] hover:bg-[#262b38] border border-[#2d3240]">Square 1:1</button>
                  {exportPct !== null && <button onClick={() => exportAbortRef.current?.abort()} className="px-3 py-1 bg-rose-700 text-white font-semibold">Abort Render ({exportPct}%)</button>}
                </div>
                <div className="flex items-center gap-4 text-[11px] text-zinc-300">
                  <label className="flex items-center gap-1.5"><input type="checkbox" checked={burnSubs} onChange={(e) => setBurnSubs(e.target.checked)} /> Burn-in Subtitles</label>
                  <label className="flex items-center gap-1.5"><input type="checkbox" checked={labelFaceAI} onChange={(e) => setLabelFaceAI(e.target.checked)} /> Label AI Face Modifications</label>
                </div>
                <div className="flex items-center gap-2 flex-wrap pt-1.5 border-t border-[#22252e]">
                  <button onClick={() => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([exportTimelineFCPXML(activeTimeline, project.settings.frameRate)], { type: 'application/xml' })); a.download = 'openreel.fcpxml'; a.click(); }} className="px-2.5 py-1 bg-[#1d212b] hover:bg-[#262b38] border border-[#2d3240]">FCPXML</button>
                  <button onClick={() => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([exportTimelineOTIO(activeTimeline, project.settings.frameRate)], { type: 'application/json' })); a.download = 'openreel.otio'; a.click(); }} className="px-2.5 py-1 bg-[#1d212b] hover:bg-[#262b38] border border-[#2d3240]">OpenTimelineIO</button>
                  <button onClick={() => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([exportTimelineEDL(activeTimeline, project.settings.frameRate)], { type: 'text/plain' })); a.download = 'openreel.edl'; a.click(); }} className="px-2.5 py-1 bg-[#1d212b] hover:bg-[#262b38] border border-[#2d3240]">EDL</button>
                  <button onClick={() => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([exportTimelineSRT(activeTimeline, project.settings.frameRate)], { type: 'text/plain' })); a.download = 'openreel.srt'; a.click(); }} className="px-2.5 py-1 bg-[#1d212b] hover:bg-[#262b38] border border-[#2d3240]">SRT</button>
                  <button onClick={() => {
                    const win = window.open('', 'OpenReelExternalMonitor', 'width=1280,height=720');
                    if (!win) return;
                    win.document.title = 'OpenReel External Reference Monitor';
                    win.document.body.style.cssText = 'margin:0;background:#000;display:flex;align-items:center;justify-content:center;height:100vh;';
                    win.document.body.innerHTML = '<canvas id=ext-mon width=1280 height=720 style=max-width:100%;max-height:100%;></canvas>';
                    externalWinRef.current = win;
                  }} className="px-2.5 py-1 bg-[#242936] hover:bg-[#2e3444] border border-[#363d4f] text-amber-300">External SDI/Reference Monitor</button>
                </div>
                <RenderQueueAndMidiPanel onRunJob={startVideoRender} />
              </div>
            )}
            </Suspense>
          </div>
        </section>
      </div>

      <footer className="h-8 bg-[#14161b] border-t border-[#23262f] flex items-center justify-center gap-0.5 text-[11px] shrink-0">
        {([
          ['library', 'Media'],
          ['photo', 'Photo'],
          ['quick-cut', 'Cut'],
          ['edit', 'Edit'],
          ['effects', 'Nodes'],
          ['colour', 'Colour'],
          ['audio', 'Audio'],
          ['export', 'Deliver'],
        ] as [WorkspaceId, string][]).map(([id, label]) => (
          <button key={id} onClick={() => setWorkspace(id)} className={workspace === id ? 'h-full px-4 bg-[#1e222c] text-amber-400 border-t-2 border-amber-400 font-semibold tracking-wide' : 'h-full px-4 text-zinc-400 hover:text-zinc-200 hover:bg-[#191c24] border-t-2 border-transparent'}>
            {label}
          </button>
        ))}
      </footer>
    </div>
  );
};
