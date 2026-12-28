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
import { STUDIO_THEME_LIST, type StudioThemeId, useStudioTheme } from './studioThemes';
import { useBarCustomizer } from './useBarCustomizer';
import { CustomizeBarsModal } from '../components/CustomizeBarsModal';

const ColourWorkspace = React.lazy(() => import('./ColourWorkspace').then((m) => ({ default: m.ColourWorkspace })));
const EffectsWorkspace = React.lazy(() => import('./EffectsWorkspace').then((m) => ({ default: m.EffectsWorkspace })));
const AudioWorkspace = React.lazy(() => import('./AudioWorkspace').then((m) => ({ default: m.AudioWorkspace })));
const LibraryPhotoAIWorkspace = React.lazy(() => import('./LibraryPhotoAIWorkspace').then((m) => ({ default: m.LibraryPhotoAIWorkspace })));

export const OpenReelShell: React.FC<{ onSwitchToWhiteboard?: () => void }> = ({ onSwitchToWhiteboard }) => {
  const historyRef = useRef(new CommandHistory());
  const { themeId, setThemeId, theme } = useStudioTheme();
  const bars = useBarCustomizer(themeId);
  const [customizeOpen, setCustomizeOpen] = useState(false);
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
  const [showTransformBox, setShowTransformBox] = useState(true);
  const [autoKey, setAutoKey] = useState(false);
  const [viewerZoom, setViewerZoom] = useState(1);
  const [loopPlayback, setLoopPlayback] = useState(true);
  const [previewAspect, setPreviewAspect] = useState<'16:9' | '9:16' | '1:1'>('16:9');
  const [mobileMediaOpen, setMobileMediaOpen] = useState(false);
  const [viewerGuides, setViewerGuides] = useState<{ x?: number; y?: number }>({});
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
          if (activeTimeline.outFrame !== null && next > activeTimeline.outFrame && shuttleSpeed > 0) {
            if (!loopPlayback) { setShuttleSpeed(0); return activeTimeline.outFrame; }
            return activeTimeline.inFrame ?? 0;
          }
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
      else if (e.key === 'ArrowUp') {
        e.preventDefault();
        const cuts = Array.from(new Set([0, ...activeTimeline.tracks.flatMap((t) => t.clips.flatMap((c) => [c.timelineStart, clipTimelineEnd(c)]))]))
          .filter((f) => f < playhead)
          .sort((a, b) => b - a);
        setPlayhead(cuts[0] ?? 0);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        const cuts = Array.from(new Set(activeTimeline.tracks.flatMap((t) => t.clips.flatMap((c) => [c.timelineStart, clipTimelineEnd(c)]))))
          .filter((f) => f > playhead)
          .sort((a, b) => a - b);
        if (cuts.length) setPlayhead(cuts[0]);
      }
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

    const hasVideoSolo = activeTimeline.tracks.some((t) => t.type === 'video' && t.solo);
    const videoTracks = [...activeTimeline.tracks.filter((t) => (t.type === 'video' || t.type === 'subtitle') && !t.muted && (!hasVideoSolo || t.solo))].reverse();
    let drewAnyLayer = false;

    for (const tr of videoTracks) {
      const activeClip = tr.clips.find((c) => playhead >= c.timelineStart && playhead < c.timelineStart + clipDuration(c));
      if (!activeClip || activeClip.isAdjustment) continue;
      if (activeClip.mediaId === 'subtitle' && activeClip.titleText) {
        const opacity = evaluateKeyframes(activeClip.keyframes, 'opacity', playhead, activeClip.opacity);
        const posX = evaluateKeyframes(activeClip.keyframes, 'x', playhead, activeClip.transform.x);
        const posY = evaluateKeyframes(activeClip.keyframes, 'y', playhead, activeClip.transform.y);
        const scX = evaluateKeyframes(activeClip.keyframes, 'scaleX', playhead, activeClip.transform.scaleX);
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, opacity));
        ctx.translate(canvas.width / 2 + posX * (canvas.width / 1920), canvas.height / 2 + posY * (canvas.height / 1080));
        ctx.scale(scX, scX);
        ctx.font = '600 18px system-ui, sans-serif';
        const metrics = ctx.measureText(activeClip.titleText);
        const padX = 12;
        ctx.fillStyle = 'rgba(10, 12, 16, 0.78)';
        ctx.fillRect(-metrics.width / 2 - padX, -15, metrics.width + padX * 2, 28);
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(activeClip.titleText, 0, 0);
        ctx.restore();
        drewAnyLayer = true;
        continue;
      }
      const media = project.media.find((m) => m.id === activeClip.mediaId);
      if (!media || !media.objectUrl) continue;

      const opacity = evaluateKeyframes(activeClip.keyframes, 'opacity', playhead, activeClip.opacity);
      const posX = evaluateKeyframes(activeClip.keyframes, 'x', playhead, activeClip.transform.x);
      const posY = evaluateKeyframes(activeClip.keyframes, 'y', playhead, activeClip.transform.y);
      const scX = evaluateKeyframes(activeClip.keyframes, 'scaleX', playhead, activeClip.transform.scaleX);
      const scY = evaluateKeyframes(activeClip.keyframes, 'scaleY', playhead, activeClip.transform.scaleY);

      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, opacity));
      const bm = activeClip.blendMode as string;
      ctx.globalCompositeOperation = bm === 'screen' ? 'screen' : bm === 'multiply' ? 'multiply' : bm === 'overlay' ? 'overlay' : bm === 'lighten' ? 'lighten' : bm === 'darken' ? 'darken' : 'source-over';
      ctx.translate(canvas.width / 2 + posX * (canvas.width / 1920), canvas.height / 2 + posY * (canvas.height / 1080));
      if (activeClip.transform.rotation) ctx.rotate((activeClip.transform.rotation * Math.PI) / 180);
      ctx.scale(scX, scY);
      const cL = ((activeClip.transform.cropLeft || 0) / 100) * canvas.width;
      const cR = ((activeClip.transform.cropRight || 0) / 100) * canvas.width;
      const cT = ((activeClip.transform.cropTop || 0) / 100) * canvas.height;
      const cB = ((activeClip.transform.cropBottom || 0) / 100) * canvas.height;
      if (cL > 0 || cR > 0 || cT > 0 || cB > 0) {
        ctx.beginPath();
        ctx.rect(-canvas.width / 2 + cL, -canvas.height / 2 + cT, Math.max(4, canvas.width - cL - cR), Math.max(4, canvas.height - cT - cB));
        ctx.clip();
      }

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
        const activeAudioClip = activeTimeline.tracks
          .filter((t) => t.type === 'audio' && !t.muted)
          .flatMap((t) => t.clips)
          .find((c) => playhead >= c.timelineStart && playhead < c.timelineStart + clipDuration(c));
        const targetAudio = activeAudioClip || activeClip;
        const gainDb = evaluateKeyframes(targetAudio.keyframes, 'volumeDb', playhead, targetAudio.volumeDb ?? 0);
        vid.volume = Math.max(0, Math.min(1, Math.pow(10, gainDb / 20)));
        const relF = Math.round((playhead - activeClip.timelineStart) * Math.abs(activeClip.speed));
        const frameOffset = activeClip.speed < 0
          ? Math.max(activeClip.sourceIn, activeClip.sourceOut - 1 - relF)
          : activeClip.sourceIn + relF;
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
    <div className={`w-full min-h-[100dvh] lg:h-[100dvh] flex flex-col ${theme.appBg} ${bars.fontClass} select-none overflow-y-auto lg:overflow-hidden`}>
      <video ref={videoRef} onLoadedData={() => setRenderTick((t) => t + 1)} onSeeked={() => setRenderTick((t) => t + 1)} className="hidden" playsInline />

      <header className={`${theme.header} flex items-center flex-wrap justify-between ${bars.densityPad} shrink-0`}>
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setMobileMediaOpen((v) => !v)}
            className={`xl:hidden ${theme.btn} flex items-center gap-1 shrink-0`}
            title="Toggle Media Pool Drawer"
          >
            <FolderOpen className={`w-3.5 h-3.5 ${theme.accentText}`} />
            <span>Media</span>
          </button>
          <div className={`flex items-center gap-2 pr-2.5 border-r ${theme.border} shrink-0`}>
            <span className={`w-2 h-2 rounded-full ${theme.dot}`} />
            <span className="font-semibold tracking-[0.14em] text-zinc-100">OPENREEL</span>
            <span className={`hidden sm:inline text-[9px] font-mono px-1 py-0.2 ${theme.radiusSm} bg-white/[0.05] text-zinc-400`}>STUDIO</span>
          </div>
          <div className={`flex items-center gap-0.5 ${theme.pillGroup}`}>
            {project.timelines.map((tl) => (
              <button key={tl.id} onClick={() => setProject({ ...project, activeTimelineId: tl.id })} className={tl.id === activeTimeline.id ? `px-2.5 py-0.5 ${theme.radiusSm} bg-white/[0.08] ${theme.accentText} font-medium transition-colors` : `px-2.5 py-0.5 ${theme.radiusSm} text-zinc-400 hover:text-zinc-200 transition-colors`}>{tl.name}</button>
            ))}
            <button onClick={() => {
              const nid = 'tl-' + Date.now();
              const clone = { ...activeTimeline, id: nid, name: 'Sequence ' + (project.timelines.length + 1), tracks: activeTimeline.tracks.map(t => ({ ...t, clips: [] })) };
              runCommand('New Timeline', (p) => ({ ...p, timelines: [...p.timelines, clone], activeTimelineId: nid }));
            }} className={`px-2 py-0.5 ${theme.radiusSm} text-zinc-400 hover:text-zinc-100 transition-colors`} title="New Sequence">+</button>
          </div>
          <div className={`flex items-center gap-2 px-2.5 py-0.5 ${theme.pillGroup} font-mono tabular-nums`}>
            <button
              onClick={() => {
                const raw = window.prompt('Jump to frame number:', String(playhead));
                if (raw !== null && !Number.isNaN(Number(raw))) {
                  setPlayhead(Math.max(0, Math.round(Number(raw))));
                }
              }}
              title="Click to jump to a specific frame"
              className={`${theme.accentText} font-semibold tracking-tight hover:underline cursor-pointer`}
            >
              {formatTimecode(playhead, project.settings.frameRate)}
            </button>
            <span className="text-zinc-700">|</span>
            <span className="text-zinc-400 text-[10px]">{shuttleSpeed === 0 ? 'STOP' : `${shuttleSpeed}x`}</span>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <div className={`flex items-center ${theme.pillGroup}`} title="Switch Studio UI Theme">
            <select
              aria-label="Studio Theme"
              title="Switch NLE / Creative Suite Theme"
              value={themeId}
              onChange={(e) => setThemeId(e.target.value as StudioThemeId)}
              className={`px-2 py-0.5 ${theme.radiusSm} bg-transparent text-[10px] font-medium outline-none cursor-pointer`}
            >
              {STUDIO_THEME_LIST.map((t) => (
                <option key={t.id} value={t.id} className="bg-[#18181b] text-white">
                  {t.label}
                </option>
              ))}
            </select>
          </div>
          <button onClick={() => setCustomizeOpen(true)} className={theme.btn} title="Customize Bar Size, Orientation & Items">
            Bars
          </button>
          <button onClick={() => setDualViewer((v) => !v)} className={dualViewer ? theme.btnActive : theme.btn} title="Toggle Source + Program Dual Viewers">
            {dualViewer ? '2-Up' : '1-Up'}
          </button>
          <div className={`flex items-center ${theme.pillGroup}`}>
            <button onClick={() => setProject((p) => historyRef.current.undo(p))} disabled={!historyRef.current.canUndo()} className={`p-1 ${theme.radiusSm} hover:bg-white/[0.08] disabled:opacity-30 transition-colors`} title="Undo (Ctrl+Z)"><Undo2 className="w-3.5 h-3.5" /></button>
            <button onClick={() => setProject((p) => historyRef.current.redo(p))} disabled={!historyRef.current.canRedo()} className={`p-1 ${theme.radiusSm} hover:bg-white/[0.08] disabled:opacity-30 transition-colors`} title="Redo (Ctrl+Shift+Z)"><Redo2 className="w-3.5 h-3.5" /></button>
          </div>
          <button onClick={() => saveProjectSnapshot(project)} className={theme.btn}>Save</button>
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
          }} className={`${theme.btn} hover:text-rose-300`} title="Reset Edits (keeps Media Pool)">Reset</button>
          <button onClick={() => setShortcutsOpen((v) => !v)} className={theme.btn}>Keys</button>
          {onSwitchToWhiteboard && (
            <button onClick={onSwitchToWhiteboard} className={theme.btn}>Whiteboard</button>
          )}
          <button onClick={() => setWorkspace('export')} className={theme.primaryBtn}>Export</button>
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

      <div className={`flex-1 flex ${bars.studioMediaSide === "right" ? "flex-row-reverse" : "flex-row"} min-h-0 overflow-hidden ${theme.bodyGap}`}>
        <aside className={`${mobileMediaOpen ? 'fixed inset-y-9 left-0 z-40 w-64 shadow-2xl' : 'hidden'} xl:static xl:flex xl:w-60 ${theme.panel} border-r flex-col text-xs shrink-0 overflow-hidden`}>
          <div className={`${theme.panelHeader} flex items-center justify-between`}>
            <span className="font-semibold tracking-wider uppercase text-[10px] text-zinc-300 flex items-center gap-1.5"><FolderOpen className={`w-3 h-3 ${theme.accentText}`} /> Media Pool</span>
            <label className={`${theme.btn} text-[10px] font-medium cursor-pointer`}>
              + Import <input type="file" multiple className="hidden" onChange={(e) => handleFileImport(e.target.files)} />
            </label>
          </div>
          <div className={`p-2 border-b ${theme.border}`}>
            <input value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Filter clips, tags, codec..." className={`w-full ${theme.input} px-2 py-1 text-[11px]`} />
          </div>
          <div className="flex-1 overflow-y-auto p-1.5 space-y-1">
            {filteredMedia.map((m) => (
              <div key={m.id} data-ctx-zone="media-clip" data-ctx-id={m.id} onClick={() => setSelectedMediaId(m.id)} className={m.id === selectedMedia?.id ? `px-2 py-1.5 ${theme.radiusSm} bg-white/[0.07] border-l-2 ${theme.accentBorder} cursor-pointer` : `px-2 py-1.5 ${theme.radiusSm} bg-white/[0.02] hover:bg-white/[0.05] border-l-2 border-transparent cursor-pointer`}>
                <div className="truncate font-medium text-zinc-100 text-[11px]">{m.name}</div>
                <div className="flex justify-between text-[10px] text-zinc-500 font-mono tabular-nums mt-0.5">
                  <span>{m.width}×{m.height}</span>
                  <span>{m.durationFrames}f</span>
                </div>
              </div>
            ))}
          </div>
        </aside>
        <section className={`flex-1 flex flex-col min-w-0 `}>
          <div className={`flex-1 flex min-h-0 overflow-hidden ${theme.viewerBg}`}>
            <div className={dualViewer ? `flex-1 grid grid-cols-1 xl:grid-cols-2 divide-y xl:divide-y-0 xl:divide-x ${theme.divider} min-h-0` : 'flex-1 flex flex-col min-h-0'}>
              {dualViewer && (
              <div className="flex flex-col min-h-0">
                <div className={`${theme.panelHeader} flex justify-between items-center text-[10px] font-mono text-zinc-400`}>
                  <span className="truncate"><strong className={theme.accentText}>SOURCE</strong> · {selectedMedia ? selectedMedia.name : 'NO CLIP'}</span>
                  <span className="tabular-nums text-zinc-500">{selectedMedia ? `${selectedMedia.width}×${selectedMedia.height}` : '1920×1080'}</span>
                </div>
                <div className="flex-1 bg-black/90 flex items-center justify-center overflow-hidden p-2">
                  {selectedMedia?.objectUrl && selectedMedia.type === 'video' ? (
                    <video src={selectedMedia.objectUrl} controls className={`max-h-full max-w-full aspect-video border ${theme.border} ${theme.radiusSm}`} />
                  ) : selectedMedia?.objectUrl && selectedMedia.type === 'image' ? (
                    <img src={selectedMedia.objectUrl} alt={selectedMedia.name} className={`max-h-full max-w-full object-contain border ${theme.border} ${theme.radiusSm}`} />
                  ) : (
                    <span className="text-[11px] font-mono text-zinc-600">SELECT SOURCE CLIP</span>
                  )}
                </div>
                <div className={`h-6 px-2.5 bg-black/30 border-t ${theme.border} flex items-center justify-between text-[10px] font-mono tabular-nums text-zinc-400`}>
                  <div className="flex items-center gap-2">
                    <span>IN <input type="number" min={0} value={srcIn} onChange={(e) => setSrcIn(Math.max(0, +e.target.value))} className={`w-12 ${theme.input} ${theme.accentText} text-center`} /></span>
                    <span>OUT <input type="number" min={1} value={srcOut ?? (selectedMedia?.durationFrames || 120)} onChange={(e) => setSrcOut(Math.max(1, +e.target.value))} className={`w-12 ${theme.input} ${theme.accentText} text-center`} /></span>
                  </div>
                  <button onClick={() => { setSrcIn(0); setSrcOut(null); }} className="text-zinc-500 hover:text-zinc-200">Reset I/O</button>
                </div>
              </div>
              )}
              <div data-ctx-zone="program-monitor" className="flex flex-col min-h-0 relative">
                <div className={`${theme.panelHeader} flex justify-between items-center text-[10px] font-mono text-zinc-300`}>
                  <span className="truncate"><strong className={theme.accentText}>PROGRAM</strong> · {activeTimeline.name}</span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        const activeTr = activeTimeline.tracks.find((t) => t.type === 'video' && !t.muted && t.clips.some((c) => playhead >= c.timelineStart && playhead < c.timelineStart + clipDuration(c)));
                        const activeClip = activeTr?.clips.find((c) => playhead >= c.timelineStart && playhead < c.timelineStart + clipDuration(c));
                        if (!activeTr || !activeClip) return;
                        runCommand('Keyframe Transform', (p) => ({
                          ...p,
                          timelines: p.timelines.map((tl) => tl.id !== activeTimeline.id ? tl : {
                            ...tl,
                            tracks: tl.tracks.map((tr) => tr.id !== activeTr.id ? tr : {
                              ...tr,
                              clips: tr.clips.map((c) => c.id !== activeClip.id ? c : {
                                ...c,
                                keyframes: [
                                  ...c.keyframes.filter((k) => !(k.frame === playhead && ['x', 'y', 'scaleX', 'scaleY'].includes(k.property))),
                                  { id: 'kf-x-' + Date.now(), property: 'x', frame: playhead, value: c.transform.x, easing: 'ease' },
                                  { id: 'kf-y-' + Date.now(), property: 'y', frame: playhead, value: c.transform.y, easing: 'ease' },
                                  { id: 'kf-sx-' + Date.now(), property: 'scaleX', frame: playhead, value: c.transform.scaleX, easing: 'ease' },
                                  { id: 'kf-sy-' + Date.now(), property: 'scaleY', frame: playhead, value: c.transform.scaleY, easing: 'ease' },
                                ],
                              }),
                            }),
                          }),
                        }));
                      }}
                      className={theme.btn}
                      title="Drop Transform Keyframes (Pos X/Y & Scale) at Playhead"
                    >
                      ◆ Key
                    </button>
                    <button
                      onClick={() => setAutoKey((v) => !v)}
                      className={autoKey ? theme.btnActive : theme.btn}
                      title="Auto-Key Stopwatch: automatically records keyframes whenever you drag or scale on the preview"
                    >
                      {autoKey ? '● Auto-Key' : '○ Auto-Key'}
                    </button>
                    <button
                      onClick={() => {
                        if (!canvasRef.current) return;
                        const dataUrl = canvasRef.current.toDataURL('image/png');
                        const freezeId = 'freeze-' + Date.now();
                        runCommand('Insert Freeze Frame', (p) => ({
                          ...p,
                          media: [
                            ...p.media,
                            {
                              id: freezeId,
                              binId: p.bins[0]?.id || 'bin-root',
                              name: `Freeze @ f${playhead}.png`,
                              path: `freeze-${playhead}.png`,
                              type: 'image',
                              objectUrl: dataUrl,
                              width: 1920,
                              height: 1080,
                              durationFrames: 90,
                              frameRate: p.settings.frameRate,
                              timecodeStart: '00:00:00:00',
                              channels: 0,
                              sampleRate: 48000,
                              metadata: { source: 'Program Monitor Freeze' },
                              rating: 0,
                              flag: 'none',
                              colorLabel: 'sky',
                              tags: ['freeze-frame'],
                            },
                          ],
                          timelines: p.timelines.map((tl) =>
                            tl.id !== activeTimeline.id
                              ? tl
                              : {
                                  ...tl,
                                  tracks: tl.tracks.map((tr) =>
                                    tr.id !== 'v2'
                                      ? tr
                                      : {
                                          ...tr,
                                          clips: [
                                            ...tr.clips,
                                            {
                                              id: 'clip-' + freezeId,
                                              mediaId: freezeId,
                                              timelineStart: playhead,
                                              sourceIn: 0,
                                              sourceOut: 90,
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
                                              titleText: `Freeze f${playhead}`,
                                            },
                                          ],
                                        }
                                  ),
                                }
                          ),
                        }));
                      }}
                      className={theme.btn}
                      title="Capture current Program frame and drop 3s Freeze Frame onto V2"
                    >
                      Freeze
                    </button>
                    <button onClick={() => setShowTransformBox((v) => !v)} className={showTransformBox ? theme.btnActive : theme.btn} title="Toggle Interactive Scale & Rotate Handles">Box</button>
                    <button onClick={() => setSafeGuides((v) => !v)} className={safeGuides ? theme.btnActive : theme.btn}>Safe</button>
                    <button
                      onClick={() => setPreviewAspect((a) => (a === '16:9' ? '9:16' : a === '9:16' ? '1:1' : '16:9'))}
                      className={previewAspect !== '16:9' ? theme.btnActive : theme.btn}
                      title="Toggle Social Safe Frame Aspect Guide (16:9 / 9:16 Vertical / 1:1 Square)"
                    >
                      {previewAspect}
                    </button>
                    <button
                      onClick={() => setViewerZoom((z) => (z === 1 ? 1.5 : z === 1.5 ? 2 : 1))}
                      className={viewerZoom > 1 ? theme.btnActive : theme.btn}
                      title="Cycle Program Monitor Zoom (100% / 150% / 200%)"
                    >
                      {Math.round(viewerZoom * 100)}%
                    </button>
                    <button onClick={() => { setAnnotateMode((v) => !v); if (annotateMode) setAnnotations([]); }} className={annotateMode ? theme.btnActive : theme.btn}>
                      {annotateMode ? 'Clear' : 'Draw'}
                    </button>
                    <span className={`tabular-nums ${theme.accentText}`}>{formatTimecode(playhead, project.settings.frameRate)}</span>
                  </div>
                </div>
                <div
                  onPointerMove={(e) => {
                    if (!annotateMode || e.buttons !== 1) return;
                    const r = e.currentTarget.getBoundingClientRect();
                    setAnnotations((prev) => [...prev, { x: e.clientX - r.left, y: e.clientY - r.top }]);
                  }}
                  className="flex-1 bg-black/95 flex items-center justify-center overflow-auto relative p-2"
                >
                  <canvas
                    ref={canvasRef}
                    width={640}
                    height={360}
                    style={{ transform: `scale(${viewerZoom})`, transformOrigin: "center center" }}
                    title="Drag on preview to reposition active clip"
                    onPointerDown={(e) => {
                      if (annotateMode) return;
                      const activeTr = activeTimeline.tracks.find((t) => t.type === 'video' && !t.muted && t.clips.some((c) => playhead >= c.timelineStart && playhead < c.timelineStart + clipDuration(c)));
                      const activeClip = activeTr?.clips.find((c) => playhead >= c.timelineStart && playhead < c.timelineStart + clipDuration(c));
                      if (!activeTr || !activeClip) return;
                      const startX = e.clientX;
                      const startY = e.clientY;
                      const origX = activeClip.transform.x;
                      const origY = activeClip.transform.y;
                      const rect = e.currentTarget.getBoundingClientRect();
                      const scaleXRatio = 1920 / Math.max(1, rect.width);
                      const scaleYRatio = 1080 / Math.max(1, rect.height);
                      const onMove = (ev: PointerEvent) => {
                        let nx = Math.round(origX + (ev.clientX - startX) * scaleXRatio);
                        let ny = Math.round(origY + (ev.clientY - startY) * scaleYRatio);
                        const guides: { x?: number; y?: number } = {};
                        if (!ev.altKey) {
                          for (const gx of [-320, 0, 320]) {
                            if (Math.abs(nx - gx) < 22) { nx = gx; guides.x = 50 + (gx / 1920) * 68; break; }
                          }
                          for (const gy of [-180, 0, 180]) {
                            if (Math.abs(ny - gy) < 22) { ny = gy; guides.y = 50 + (gy / 1080) * 68; break; }
                          }
                        }
                        setViewerGuides(guides);
                        setProject((p) => ({
                          ...p,
                          timelines: p.timelines.map((tl) => tl.id !== activeTimeline.id ? tl : {
                            ...tl,
                            tracks: tl.tracks.map((tr) => tr.id !== activeTr.id ? tr : {
                              ...tr,
                              clips: tr.clips.map((c) => {
                                if (c.id !== activeClip.id) return c;
                                const nextKfs = autoKey
                                  ? [
                                      ...c.keyframes.filter((k) => !(k.frame === playhead && (k.property === 'x' || k.property === 'y'))),
                                      { id: 'ak-x-' + playhead, property: 'x' as const, frame: playhead, value: nx, easing: 'ease' as const },
                                      { id: 'ak-y-' + playhead, property: 'y' as const, frame: playhead, value: ny, easing: 'ease' as const },
                                    ]
                                  : c.keyframes;
                                return { ...c, transform: { ...c.transform, x: nx, y: ny }, keyframes: nextKfs };
                              }),
                            }),
                          }),
                        }));
                      };
                      const onUp = () => { setViewerGuides({}); window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); };
                      window.addEventListener('pointermove', onMove);
                      window.addEventListener('pointerup', onUp);
                    }}
                    className={`max-h-full max-w-full aspect-video border ${theme.border} ${theme.radiusSm} ${annotateMode ? 'cursor-crosshair' : 'cursor-move'}`}
                  />
                  {safeGuides && (
                    <div className="pointer-events-none absolute inset-6 border border-dashed border-sky-400/35 flex items-center justify-center">
                      <div className="w-[82%] h-[82%] border border-sky-400/25" />
                    </div>
                  )}
                  {previewAspect !== '16:9' && (
                    <div
                      style={{ width: previewAspect === '9:16' ? '31.6%' : '56.25%' }}
                      className={`pointer-events-none absolute inset-y-2 border-2 border-dashed ${theme.accentBorder} bg-sky-500/[0.04] flex items-start justify-center pt-1`}
                    >
                      <span className={`text-[9px] font-mono px-1.5 py-0.2 rounded bg-black/75 ${theme.accentText}`}>{previewAspect} CROP</span>
                    </div>
                  )}
                  {viewerGuides.x !== undefined && (
                    <div style={{ left: `${viewerGuides.x}%` }} className="pointer-events-none absolute inset-y-2 w-[1px] bg-fuchsia-400/90 shadow-[0_0_6px_rgba(232,121,249,0.8)]" />
                  )}
                  {viewerGuides.y !== undefined && (
                    <div style={{ top: `${viewerGuides.y}%` }} className="pointer-events-none absolute inset-x-2 h-[1px] bg-fuchsia-400/90 shadow-[0_0_6px_rgba(232,121,249,0.8)]" />
                  )}
                  {showTransformBox && !annotateMode && (() => {
                    const activeTr = activeTimeline.tracks.find((t) => t.type === 'video' && !t.muted && t.clips.some((c) => playhead >= c.timelineStart && playhead < c.timelineStart + clipDuration(c)));
                    const activeClip = activeTr?.clips.find((c) => playhead >= c.timelineStart && playhead < c.timelineStart + clipDuration(c));
                    if (!activeTr || !activeClip || activeClip.isAdjustment) return null;
                    const wPct = Math.min(96, Math.max(12, activeClip.transform.scaleX * 68));
                    const hPct = Math.min(96, Math.max(12, activeClip.transform.scaleY * 68));
                    const leftPct = 50 + (activeClip.transform.x / 1920) * 68 - wPct / 2;
                    const topPct = 50 + (activeClip.transform.y / 1080) * 68 - hPct / 2;
                    const updateClipTf = (patch: Partial<typeof activeClip.transform>) => {
                      setProject((p) => ({
                        ...p,
                        timelines: p.timelines.map((tl) => tl.id !== activeTimeline.id ? tl : {
                          ...tl,
                          tracks: tl.tracks.map((tr) => tr.id !== activeTr.id ? tr : {
                            ...tr,
                            clips: tr.clips.map((c) => {
                                if (c.id !== activeClip.id) return c;
                                const nextTf = { ...c.transform, ...patch };
                                const nextKfs = autoKey
                                  ? [
                                      ...c.keyframes.filter((k) => !(k.frame === playhead && ['scaleX', 'scaleY'].includes(k.property))),
                                      { id: 'ak-sx-' + playhead, property: 'scaleX' as const, frame: playhead, value: nextTf.scaleX, easing: 'ease' as const },
                                      { id: 'ak-sy-' + playhead, property: 'scaleY' as const, frame: playhead, value: nextTf.scaleY, easing: 'ease' as const },
                                    ]
                                  : c.keyframes;
                                return { ...c, transform: nextTf, keyframes: nextKfs };
                              }),
                          }),
                        }),
                      }));
                    };
                    return (
                      <div
                        style={{
                          left: `${leftPct}%`,
                          top: `${topPct}%`,
                          width: `${wPct}%`,
                          height: `${hPct}%`,
                          transform: `rotate(${activeClip.transform.rotation || 0}deg)`,
                        }}
                        className={`pointer-events-none absolute border ${theme.accentBorder} shadow-[0_0_0_1px_rgba(0,0,0,0.5)]`}
                      >
                        <div
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            const box = e.currentTarget.parentElement!.getBoundingClientRect();
                            const cx = box.left + box.width / 2;
                            const cy = box.top + box.height / 2;
                            const onMove = (ev: PointerEvent) => {
                              const deg = Math.round((Math.atan2(ev.clientY - cy, ev.clientX - cx) * 180) / Math.PI + 90);
                              updateClipTf({ rotation: deg });
                            };
                            const onUp = () => { window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); };
                            window.addEventListener('pointermove', onMove);
                            window.addEventListener('pointerup', onUp);
                          }}
                          title="Drag to rotate clip"
                          className={`pointer-events-auto absolute -top-5 left-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full ${theme.playhead} border border-white cursor-grab`}
                        />
                        {(['nw', 'ne', 'sw', 'se'] as const).map((corner) => (
                          <div
                            key={corner}
                            onPointerDown={(e) => {
                              e.stopPropagation();
                              const startX = e.clientX;
                              const origScale = activeClip.transform.scaleX;
                              const sign = corner.includes('e') ? 1 : -1;
                              const onMove = (ev: PointerEvent) => {
                                const nextScale = +Math.max(0.1, Math.min(4, origScale + ((ev.clientX - startX) * sign) / 160)).toFixed(2);
                                updateClipTf({ scaleX: nextScale, scaleY: nextScale });
                              };
                              const onUp = () => { window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); };
                              window.addEventListener('pointermove', onMove);
                              window.addEventListener('pointerup', onUp);
                            }}
                            title="Drag corner to scale clip"
                            className={`pointer-events-auto absolute w-2.5 h-2.5 bg-white border ${theme.accentBorder} ${
                              corner === 'nw' ? '-top-1 -left-1 cursor-nwse-resize' :
                              corner === 'ne' ? '-top-1 -right-1 cursor-nesw-resize' :
                              corner === 'sw' ? '-bottom-1 -left-1 cursor-nesw-resize' :
                              '-bottom-1 -right-1 cursor-nwse-resize'
                            }`}
                          />
                        ))}
                      </div>
                    );
                  })()}
                  {annotations.length > 1 && (
                    <svg className="absolute inset-0 w-full h-full pointer-events-none">
                      <polyline fill="none" stroke={theme.accentHex} strokeWidth="2.5" points={annotations.map((pt) => pt.x + ',' + pt.y).join(' ')} />
                    </svg>
                  )}
                </div>
                <div
                  onPointerDown={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                    setPlayhead(Math.round(ratio * (Math.max(300, ...activeTimeline.tracks.flatMap((t) => t.clips.map((c) => clipTimelineEnd(c)))))));
                  }}
                  className={`h-6 px-2.5 bg-black/35 border-t ${theme.border} flex items-center gap-2 cursor-ew-resize`}
                >
                  <div className={`flex-1 h-1.5 bg-black/70 border ${theme.border} ${theme.radiusSm} relative overflow-hidden`}>
                    <div style={{ width: Math.min(100, (playhead / (Math.max(300, ...activeTimeline.tracks.flatMap((t) => t.clips.map((c) => clipTimelineEnd(c)))))) * 100) + "%" }} className={`h-full ${theme.playhead}`} />
                  </div>
                  <span className="text-[10px] font-mono tabular-nums text-zinc-400">I:{activeTimeline.inFrame ?? 0} O:{activeTimeline.outFrame ?? "--"}</span>
                </div>
              </div>
            </div>

            <div className={`w-7 bg-black/30 border-l ${theme.border} flex flex-col items-center justify-between py-2 shrink-0`} title={`Integrated Loudness: ${lufs.toFixed(1)} LUFS`}>
              <span className="text-[8px] font-mono text-zinc-500">dB</span>
              <div className={`flex-1 w-2 my-1.5 bg-black/80 border ${theme.border} ${theme.radiusSm} flex flex-col justify-end overflow-hidden`}>
                <div style={{ height: `${meterFillPct}%` }} className="w-full bg-gradient-to-t from-emerald-500 via-sky-400 to-rose-500 transition-all duration-75" />
              </div>
              <span className="text-[8px] font-mono tabular-nums text-zinc-400">{Math.round(lufs)}</span>
            </div>
          </div>

          <div className={`min-h-8 py-1 px-2.5 ${theme.panel} border-y ${theme.border} flex items-center justify-between gap-2 text-[11px] shrink-0 overflow-x-auto`}>
            <div className="flex items-center gap-1">
              <button onClick={() => { setShuttleSpeed(0); setPlayhead(0); }} className={theme.btn} title="Home"><SkipBack className="w-3.5 h-3.5" /></button>
              <button onClick={() => setShuttleSpeed((sp) => (sp >= 0 ? -1 : Math.max(-4, sp * 2)))} className={`${theme.btn} font-mono text-[10px]`}>J</button>
              <button
                onClick={() => {
                  const cuts = Array.from(new Set([0, ...activeTimeline.tracks.flatMap((t) => t.clips.flatMap((c) => [c.timelineStart, clipTimelineEnd(c)]))]))
                    .filter((f) => f < playhead)
                    .sort((a, b) => b - a);
                  setPlayhead(cuts[0] ?? 0);
                }}
                className={`${theme.btn} font-mono text-[10px]`}
                title="Jump to Previous Edit Cut (Up Arrow)"
              >
                |&lt;
              </button>
              <button onClick={() => setPlayhead((f) => Math.max(0, f - 1))} className={`${theme.btn} font-mono text-[10px]`}>-1f</button>
              <button onClick={() => setShuttleSpeed((sp) => (sp === 0 ? 1 : 0))} className={`${theme.primaryBtn} flex items-center gap-1`}>
                {shuttleSpeed !== 0 ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                <span>{shuttleSpeed !== 0 ? 'Pause' : 'Play'}</span>
              </button>
              <button onClick={() => setPlayhead((f) => f + 1)} className={`${theme.btn} font-mono text-[10px]`}>+1f</button>
              <button
                onClick={() => {
                  const cuts = Array.from(new Set(activeTimeline.tracks.flatMap((t) => t.clips.flatMap((c) => [c.timelineStart, clipTimelineEnd(c)]))))
                    .filter((f) => f > playhead)
                    .sort((a, b) => a - b);
                  if (cuts.length) setPlayhead(cuts[0]);
                }}
                className={`${theme.btn} font-mono text-[10px]`}
                title="Jump to Next Edit Cut (Down Arrow)"
              >
                &gt;|
              </button>
              <button onClick={() => setShuttleSpeed((sp) => (sp <= 0 ? 1 : Math.min(4, sp * 2)))} className={`${theme.btn} font-mono text-[10px]`}>L</button>
              <button onClick={() => runCommand('Mark In', (p) => ({ ...p, timelines: p.timelines.map((t) => t.id === activeTimeline.id ? { ...t, inFrame: playhead } : t) }))} className={`${theme.btn} ${theme.accentText} font-mono text-[10px]`}>I</button>
              <button onClick={() => runCommand('Mark Out', (p) => ({ ...p, timelines: p.timelines.map((t) => t.id === activeTimeline.id ? { ...t, outFrame: playhead } : t) }))} className={`${theme.btn} ${theme.accentText} font-mono text-[10px]`}>O</button>
              <button onClick={() => runCommand('Clear In/Out', (p) => ({ ...p, timelines: p.timelines.map((t) => t.id === activeTimeline.id ? { ...t, inFrame: null, outFrame: null } : t) }))} className={`${theme.btn} font-mono text-[10px]`} title="Clear Timeline In/Out Range (Alt+X)">Clr I/O</button>
              <button onClick={() => setLoopPlayback((v) => !v)} className={loopPlayback ? `${theme.btnActive} font-mono text-[10px]` : `${theme.btn} font-mono text-[10px]`} title="Toggle Loop Playback">Loop</button>
            </div>
            <div className={`flex items-center gap-1 ${theme.pillGroup}`}>
              <button onClick={() => performEdit('insert')} className={`px-2.5 py-0.5 ${theme.radiusSm} hover:bg-white/[0.08] text-zinc-200 text-[10px] font-medium transition-colors`}>Insert</button>
              <button onClick={() => performEdit('overwrite')} className={`px-2.5 py-0.5 ${theme.radiusSm} hover:bg-white/[0.08] text-zinc-200 text-[10px] font-medium transition-colors`}>Overwrite</button>
              <button onClick={() => performEdit('place-on-top')} className={`px-2.5 py-0.5 ${theme.radiusSm} hover:bg-white/[0.08] ${theme.accentText} text-[10px] font-medium transition-colors`}>Overlay V2</button>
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
            <div className={`flex items-center gap-0.5 ${theme.pillGroup}`}>
              {(['ripple', 'roll', 'slip', 'slide'] as TrimMode[]).map((tm) => (
                <button key={tm} onClick={() => setTrimMode(tm)} className={trimMode === tm ? theme.btnActive + ' capitalize text-[10px]' : `px-2 py-0.5 ${theme.radiusSm} text-zinc-500 hover:text-zinc-300 capitalize text-[10px]`}>{tm}</button>
              ))}
            </div>
          </div>
          <div className={workspace === 'colour' ? `h-[46dvh] min-h-[260px] max-h-[440px] ${theme.panel} p-2 sm:p-2.5 overflow-y-auto text-xs` : `h-[44dvh] min-h-[220px] ${theme.panel} p-2 sm:p-2.5 overflow-y-auto text-xs`}>
            <Suspense fallback={<div className="text-zinc-500 text-[11px] font-mono">Loading page…</div>}>
            {(workspace === 'library' || workspace === 'photo') && (
              <LibraryPhotoAIWorkspace
                mode={workspace}
                project={project}
                selectedMedia={selectedMedia}
                onSelectMedia={setSelectedMediaId}
                theme={theme}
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
                theme={theme}
                onSeek={setPlayhead}
                onUpdateTimeline={(lbl, fn) => runCommand(lbl, (p) => ({ ...p, timelines: p.timelines.map((tl) => tl.id === activeTimeline.id ? fn(tl) : tl) }))}
              />
            )}
            {workspace === 'colour' && <ColourWorkspace theme={theme} grade={activeGrade} scopes={scopes} splitScreen={splitScreen} onToggleSplitScreen={() => setSplitScreen((s) => !s)} onChange={(patch) => runCommand('Grade', (p) => ({ ...p, grades: { ...p.grades, default: { ...activeGrade, ...patch } } }))} />}
            {workspace === 'effects' && <EffectsWorkspace theme={theme} nodes={project.compNodes} onChangeNodes={(compNodes) => runCommand('Nodes', (p) => ({ ...p, compNodes }))} />}
            {workspace === 'audio' && (
              <AudioWorkspace
                tracks={activeTimeline.tracks}
                buses={activeTimeline.buses}
                lufs={lufs}
                theme={theme}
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

      <footer className={`${theme.footer} ${bars.studioWorkspacePos === "top" ? "order-first border-b border-t-0" : ""} px-2 flex items-center justify-start sm:justify-center gap-1 shrink-0 overflow-x-auto`}>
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
          <button key={id} onClick={() => setWorkspace(id)} className={workspace === id ? theme.tabActive : theme.tabInactive}>
            {label}
          </button>
        ))}
      </footer>
      <CustomizeBarsModal open={customizeOpen} onClose={() => setCustomizeOpen(false)} context="studio" />
    </div>
  );
};
