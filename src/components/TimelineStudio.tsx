import { TimelineStudioPro, type ProClip } from "./TimelineStudioPro";
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera, Download, Film, Flag, Lock, Magnet, MousePointer2, Pause, Play, Plus,
  Redo2, Scissors, SkipBack, Sliders, Sparkles, Trash2, Type, Undo2, Unlock, Upload, Volume2, VolumeX, Wand2, X
} from 'lucide-react';
import { useBoardStore } from '../store/useBoardStore';
import { loadTimelineFromDB, saveTimelineToDB } from '../utils/storage';
import {
  buildFilterCss, DEFAULT_GRADE, extractWaveformPeaks, formatTimecode, generateBoardKeyframes, renderTimelineWebm, sampleClipTransform,
  type AspectRatio, type EasingType, type GradeSettings, type MediaAsset, type TimelineClip, type TrackId, type TransitionType
} from '../utils/videoEngine';

const TRACKS: { id: TrackId; name: string; color: string; accent: string }[] = [
  { id: 'V2', name: 'V2', color: 'bg-gradient-to-b from-slate-700/90 to-slate-800/90', accent: 'bg-slate-400' },
  { id: 'V1', name: 'V1', color: 'bg-gradient-to-b from-zinc-700/90 to-zinc-800/90', accent: 'bg-zinc-400' },
  { id: 'A1', name: 'A1', color: 'bg-gradient-to-b from-stone-700/90 to-stone-800/90', accent: 'bg-stone-400' },
  { id: 'A2', name: 'A2', color: 'bg-gradient-to-b from-neutral-700/90 to-neutral-800/90', accent: 'bg-neutral-400' },
];

export const TimelineStudio: React.FC = () => {
  const [proSuiteOpen, setProSuiteOpen] = useState(false);
  const [proClips, setProClips] = useState<ProClip[]>([]);
  const [proTime, setProTime] = useState(0);
  const s = useBoardStore();
  const [workspace, setWorkspace] = useState<'edit' | 'color' | 'deliver'>('edit');
  const [mobilePane, setMobilePane] = useState<'monitor' | 'pool' | 'inspector'>('monitor');
  const [poolW, setPoolW] = useState(240);
  const [inspW, setInspW] = useState(288);
  const [timeH, setTimeH] = useState(224);
  const [paneDrag, setPaneDrag] = useState<{ kind: 'pool' | 'insp' | 'time'; startPos: number; origSize: number } | null>(null);

  useEffect(() => {
    if (!paneDrag) return;
    const onMove = (e: PointerEvent) => {
      if (paneDrag.kind === 'pool') setPoolW(Math.min(420, Math.max(175, paneDrag.origSize + (e.clientX - paneDrag.startPos))));
      else if (paneDrag.kind === 'insp') setInspW(Math.min(460, Math.max(220, paneDrag.origSize - (e.clientX - paneDrag.startPos))));
      else setTimeH(Math.min(440, Math.max(140, paneDrag.origSize - (e.clientY - paneDrag.startPos))));
    };
    const onUp = () => setPaneDrag(null);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => { window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); };
  }, [paneDrag]);
  const [tool, setTool] = useState<'select' | 'blade'>('select');
  const [snap, setSnap] = useState(true);
  const [safeGuides, setSafeGuides] = useState(true);
  const [aspect, setAspect] = useState<AspectRatio>('16:9');
  const [zoom, setZoom] = useState(1);
  const [markers, setMarkers] = useState<number[]>([]);
  const [mutedTracks, setMutedTracks] = useState<Set<TrackId>>(new Set());
  const [lockedTracks, setLockedTracks] = useState<Set<TrackId>>(new Set());
  const [mediaPool, setMediaPool] = useState<MediaAsset[]>([]);
  const [clips, setClips] = useState<TimelineClip[]>([]);
  const [past, setPast] = useState<TimelineClip[][]>([]);
  const [future, setFuture] = useState<TimelineClip[][]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [playhead, setPlayhead] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [grade, setGrade] = useState<GradeSettings>(DEFAULT_GRADE);
  const [resolution, setResolution] = useState<'720p' | '1080p'>('1080p');
  const [renderPct, setRenderPct] = useState<number | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [dragState, setDragState] = useState<{ id: string; mode: 'move' | 'trim-l' | 'trim-r'; startX: number; origStart: number; origDur: number } | null>(null);

  const fileInput = useRef<HTMLInputElement | null>(null);
  const trackAreaRef = useRef<HTMLDivElement | null>(null);
  const vidRefs = useRef<Record<string, HTMLVideoElement | null>>({});
  const audRefs = useRef<Record<string, HTMLAudioElement | null>>({});

  const totalDur = Math.max(10, Math.ceil(Math.max(0, ...clips.map((c) => c.start + c.duration)) + 2));
  const selectedClip = clips.find((c) => c.id === selectedId) || null;

  const commitClips = useCallback((updater: (prev: TimelineClip[]) => TimelineClip[]) => {
    setClips((prev) => {
      setPast((h) => [...h.slice(-29), prev]);
      setFuture([]);
      return updater(prev);
    });
  }, []);

  const undoStudio = useCallback(() => {
    setPast((h) => {
      if (!h.length) return h;
      const last = h[h.length - 1];
      setClips((cur) => { setFuture((f) => [cur, ...f]); return last; });
      return h.slice(0, -1);
    });
  }, []);

  const redoStudio = useCallback(() => {
    setFuture((f) => {
      if (!f.length) return f;
      const [next, ...rest] = f;
      setClips((cur) => { setPast((h) => [...h, cur]); return next; });
      return rest;
    });
  }, []);

  useEffect(() => {
    if (!s.videoOpen || hydrated) return;
    void loadTimelineFromDB<{ clips: TimelineClip[]; grade: GradeSettings; aspect: AspectRatio; markers: number[] }>(s.boardId).then((saved) => {
      if (saved && Array.isArray(saved.clips) && saved.clips.length) {
        setClips(saved.clips);
        if (saved.grade) setGrade(saved.grade);
        if (saved.aspect) setAspect(saved.aspect);
        if (saved.markers) setMarkers(saved.markers);
        setSelectedId(saved.clips[0].id);
      } else {
        const c = document.getElementById('board-canvas') as HTMLCanvasElement | null;
        if (c) {
          const src = c.toDataURL('image/png');
          const asset: MediaAsset = { id: crypto.randomUUID(), label: `${s.boardTitle} (Frame 1)`, kind: 'frame', src, defaultDuration: 3 };
          setMediaPool([asset]);
          const first: TimelineClip = {
            id: crypto.randomUUID(), track: 'V1', label: asset.label, kind: 'frame',
            start: 0, duration: 3, inPoint: 0, speed: 1, src, opacity: 1, endOpacity: 1, scale: 1, endScale: 1.05,
            offsetX: 0, endOffsetX: 0, offsetY: 0, endOffsetY: 0, rotation: 0, endRotation: 0, keyframes: [],
            dropShadow: false, easing: 'ease', volume: 1, fadeIn: 0.2, fadeOut: 0.2, transitionIn: 'dissolve', transitionDur: 0.4,
          };
          setClips([first]);
          setSelectedId(first.id);
        }
      }
      setHydrated(true);
    });
  }, [s.videoOpen, hydrated, s.boardId, s.boardTitle]);

  useEffect(() => {
    if (!hydrated) return;
    void saveTimelineToDB(s.boardId, { clips, grade, aspect, markers });
  }, [hydrated, s.boardId, clips, grade, aspect, markers]);

  useEffect(() => {
    if (!playing) {
      Object.values(vidRefs.current).forEach((v) => v?.pause());
      Object.values(audRefs.current).forEach((a) => a?.pause());
      return;
    }
    const id = setInterval(() => {
      setPlayhead((t) => {
        const next = t + 0.04 * playbackRate;
        if (next >= totalDur) { setPlaying(false); return 0; }
        return Number(next.toFixed(2));
      });
    }, 40);
    return () => clearInterval(id);
  }, [playing, playbackRate, totalDur]);

  useEffect(() => {
    for (const c of clips) {
      const active = playhead >= c.start && playhead <= c.start + c.duration && !mutedTracks.has(c.track);
      const localT = c.inPoint + Math.max(0, playhead - c.start) * (c.speed || 1);
      if (c.kind === 'video') {
        const v = vidRefs.current[c.id];
        if (!v) continue;
        if (active) {
          v.playbackRate = c.speed || 1;
          if (Math.abs(v.currentTime - localT) > 0.25) v.currentTime = localT;
          if (playing && v.paused) void v.play().catch(() => {});
        } else if (!v.paused) v.pause();
      } else if (c.kind === 'audio') {
        const a = audRefs.current[c.id];
        if (!a) continue;
        if (active) {
          a.volume = Math.min(1, Math.max(0, c.volume));
          a.playbackRate = c.speed || 1;
          if (Math.abs(a.currentTime - localT) > 0.25) a.currentTime = localT;
          if (playing && a.paused) void a.play().catch(() => {});
        } else if (!a.paused) a.pause();
      }
    }
  }, [playhead, playing, clips, mutedTracks]);

  const deleteSelectedClip = useCallback((ripple: boolean) => {
    if (!selectedClip || lockedTracks.has(selectedClip.track)) return;
    commitClips((prev) => {
      const filtered = prev.filter((c) => c.id !== selectedClip.id);
      if (!ripple) return filtered;
      return filtered.map((c) =>
        c.track === selectedClip.track && c.start > selectedClip.start
          ? { ...c, start: Number(Math.max(0, c.start - selectedClip.duration).toFixed(2)) }
          : c
      );
    });
    setSelectedId(null);
  }, [selectedClip, lockedTracks, commitClips]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (!useBoardStore.getState().videoOpen) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT') return;
      const k = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); e.shiftKey ? redoStudio() : undoStudio(); }
      else if ((e.ctrlKey || e.metaKey) && k === 'y') { e.preventDefault(); redoStudio(); }
      else if (e.code === 'Space') { e.preventDefault(); setPlaying((p) => !p); }
      else if (k === 'k') { e.preventDefault(); setPlaying(false); }
      else if (k === 'l') { e.preventDefault(); setPlaybackRate((r) => (r === 1 ? 2 : 1)); setPlaying(true); }
      else if (k === 'v') setTool('select');
      else if (k === 'b') setTool('blade');
      else if (k === 'n') setSnap((v) => !v);
      else if (k === 'm') setMarkers((m) => [...m, Number(playhead.toFixed(2))]);
      else if (e.key === 'ArrowLeft') { e.preventDefault(); setPlayhead((t) => Math.max(0, Number((t - 1 / 24).toFixed(2)))); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); setPlayhead((t) => Math.min(totalDur, Number((t + 1 / 24).toFixed(2)))); }
      else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); deleteSelectedClip(e.shiftKey); }
      else if (e.key === 'Escape') { e.preventDefault(); setPlaying(false); s.set({ videoOpen: false }); }
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  }, [playhead, totalDur, s, undoStudio, redoStudio, deleteSelectedClip]);

  const updateClip = useCallback((id: string, patch: Partial<TimelineClip>) => {
    setClips((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  }, []);

  const appendAssetToTimeline = (asset: MediaAsset) => {
    const track: TrackId = asset.kind === 'audio' ? 'A1' : asset.kind === 'video' || asset.kind === 'title' ? 'V2' : 'V1';
    const trackEnd = clips.filter((c) => c.track === track).reduce((m, c) => Math.max(m, c.start + c.duration), 0);
    const next: TimelineClip = {
      id: crypto.randomUUID(), track, label: asset.label, kind: asset.kind,
      start: Number(trackEnd.toFixed(2)), duration: asset.defaultDuration, inPoint: 0, speed: 1,
      src: asset.src, peaks: asset.peaks, titleText: asset.titleText, titleColor: '#ffffff', titleBg: 'rgba(15,15,20,0.78)', titleSize: 42,
      opacity: 1, endOpacity: 1, scale: 1, endScale: 1, offsetX: 0, endOffsetX: 0,
      offsetY: asset.kind === 'title' ? 210 : 0, endOffsetY: asset.kind === 'title' ? 210 : 0,
      rotation: 0, endRotation: 0, keyframes: [], dropShadow: asset.kind === 'title',
      easing: 'ease', volume: 1, fadeIn: 0.2, fadeOut: 0.2, transitionIn: 'dissolve', transitionDur: 0.35,
    };
    commitClips((prev) => [...prev, next]);
    setSelectedId(next.id);
  };

  const captureBoardFrame = () => {
    const c = document.getElementById('board-canvas') as HTMLCanvasElement | null;
    if (!c) return;
    const src = c.toDataURL('image/png');
    const idx = mediaPool.filter((m) => m.kind === 'frame').length + 1;
    const asset: MediaAsset = { id: crypto.randomUUID(), label: `Board Keyframe ${idx}`, kind: 'frame', src, defaultDuration: 3 };
    setMediaPool((prev) => [asset, ...prev]);
    appendAssetToTimeline(asset);
  };

  const addTitleOverlay = () => {
    const asset: MediaAsset = { id: crypto.randomUUID(), label: 'Lower Third Title', kind: 'title', src: '', titleText: s.boardTitle || 'Key Takeaway', defaultDuration: 3 };
    setMediaPool((prev) => [asset, ...prev]);
    appendAssetToTimeline(asset);
  };

  const autoAnimateBoard = () => {
    const frames = generateBoardKeyframes(s.elements, s.layers, s.paper, s.camera);
    if (!frames.length) return;
    setMediaPool((prev) => [...frames, ...prev]);
    let cursor = clips.filter((c) => c.track === 'V1').reduce((m, c) => Math.max(m, c.start + c.duration), 0);
    const built: TimelineClip[] = frames.map((f) => {
      const cl: TimelineClip = {
        id: crypto.randomUUID(), track: 'V1', label: f.label, kind: 'frame',
        start: Number(cursor.toFixed(2)), duration: f.defaultDuration, inPoint: 0, speed: 1, src: f.src,
        opacity: 1, endOpacity: 1, scale: 1, endScale: 1.04, offsetX: 0, endOffsetX: 0, offsetY: 0, endOffsetY: 0,
        rotation: 0, endRotation: 0, keyframes: [], dropShadow: false, easing: 'ease', volume: 1,
        fadeIn: 0, fadeOut: 0, transitionIn: 'dissolve', transitionDur: 0.35,
      };
      cursor += f.defaultDuration;
      return cl;
    });
    commitClips((prev) => [...prev, ...built]);
    setSelectedId(built[0].id);
  };

  const onImportFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    Array.from(e.target.files || []).forEach(async (f) => {
      const url = URL.createObjectURL(f);
      const kind = f.type.startsWith('audio/') ? 'audio' : f.type.startsWith('video/') ? 'video' : 'frame';
      const peaks = kind === 'audio' ? await extractWaveformPeaks(url) : undefined;
      const asset: MediaAsset = { id: crypto.randomUUID(), label: f.name.slice(0, 26), kind, src: url, peaks, defaultDuration: 4 };
      setMediaPool((prev) => [asset, ...prev]);
      appendAssetToTimeline(asset);
    });
    e.target.value = '';
  };

  useEffect(() => {
    if (!dragState) return;
    const onMove = (e: PointerEvent) => {
      const area = trackAreaRef.current;
      if (!area) return;
      const pxPerSec = (area.getBoundingClientRect().width * zoom) / totalDur;
      const dt = (e.clientX - dragState.startX) / pxPerSec;
      const snapVal = (v: number) => {
        if (!snap) return Number(v.toFixed(2));
        const nearMarker = markers.find((m) => Math.abs(m - v) < 0.22);
        return nearMarker !== undefined ? nearMarker : Math.round(v * 4) / 4;
      };
      if (dragState.mode === 'move') updateClip(dragState.id, { start: Math.max(0, snapVal(dragState.origStart + dt)) });
      else if (dragState.mode === 'trim-r') updateClip(dragState.id, { duration: Math.max(0.25, snapVal(dragState.origDur + dt)) });
      else {
        const nextStart = Math.max(0, Math.min(dragState.origStart + dragState.origDur - 0.25, snapVal(dragState.origStart + dt)));
        updateClip(dragState.id, { start: nextStart, duration: Number((dragState.origDur - (nextStart - dragState.origStart)).toFixed(2)) });
      }
    };
    const onUp = () => setDragState(null);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => { window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); };
  }, [dragState, totalDur, zoom, snap, markers, updateClip]);

  const onClipPointerDown = (clip: TimelineClip, mode: 'move' | 'trim-l' | 'trim-r', e: React.PointerEvent) => {
    e.stopPropagation();
    if (lockedTracks.has(clip.track)) return;
    if (tool === 'blade') {
      const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
      const splitOffset = Math.max(0.25, Math.min(clip.duration - 0.25, ((e.clientX - rect.left) / rect.width) * clip.duration));
      const left: TimelineClip = { ...clip, duration: Number(splitOffset.toFixed(2)) };
      const right: TimelineClip = { ...clip, id: crypto.randomUUID(), start: Number((clip.start + splitOffset).toFixed(2)), duration: Number((clip.duration - splitOffset).toFixed(2)), inPoint: Number((clip.inPoint + splitOffset * (clip.speed || 1)).toFixed(2)) };
      commitClips((prev) => prev.flatMap((c) => (c.id === clip.id ? [left, right] : [c])));
      setSelectedId(right.id);
      return;
    }
    setPast((h) => [...h.slice(-29), clips]);
    setSelectedId(clip.id);
    setDragState({ id: clip.id, mode, startX: e.clientX, origStart: clip.start, origDur: clip.duration });
  };

  const handleExport = async () => {
    setRenderPct(0);
    const blob = await renderTimelineWebm(clips, mutedTracks, grade, totalDur, aspect, resolution, setRenderPct);
    const a = document.createElement('a');
    a.download = `timeline-studio-${aspect.replace(':', 'x')}-${resolution}-${Date.now()}.webm`;
    a.href = URL.createObjectURL(blob);
    a.click();
    setRenderPct(null);
  };

  if (!s.videoOpen) return null;

  const activeV1 = !mutedTracks.has('V1') ? clips.find((c) => c.track === 'V1' && playhead >= c.start && playhead <= c.start + c.duration) : undefined;
  const activeV2 = !mutedTracks.has('V2') ? clips.find((c) => c.track === 'V2' && playhead >= c.start && playhead <= c.start + c.duration) : undefined;
  const audioClips = clips.filter((c) => c.kind === 'audio');

  const renderLayerStyle = (c: TimelineClip): React.CSSProperties => {
    const localT = playhead - c.start;
    const trf = sampleClipTransform(c, localT);
    let alpha = trf.opacity;
    let slideX = 0;
    if (c.transitionIn !== 'none' && localT < c.transitionDur) {
      const tr = Math.min(1, localT / Math.max(0.05, c.transitionDur));
      if (c.transitionIn === 'dissolve' || c.transitionIn === 'fade-black') alpha *= tr;
      if (c.transitionIn === 'slide-left') slideX = (1 - tr) * 180;
    }
    return {
      opacity: alpha,
      filter: c.dropShadow ? 'drop-shadow(0 12px 20px rgba(0,0,0,0.6))' : undefined,
      transform: `translate(${trf.x + slideX}px, ${trf.y}px) rotate(${trf.rot}deg) scale(${trf.scale})`,
    };
  };

  const toggleSet = (setter: React.Dispatch<React.SetStateAction<Set<TrackId>>>, id: TrackId) =>
    setter((prev) => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });

  const addKeyframeAtPlayhead = () => {
    if (!selectedClip || playhead <= selectedClip.start || playhead >= selectedClip.start + selectedClip.duration) return;
    const localT = playhead - selectedClip.start;
    const at = Number((localT / selectedClip.duration).toFixed(3));
    const cur = sampleClipTransform(selectedClip, localT);
    const nextNodes = [...selectedClip.keyframes.filter((k) => Math.abs(k.at - at) > 0.03), { id: crypto.randomUUID(), at, ...cur }];
    updateClip(selectedClip.id, { keyframes: nextNodes });
  };

  const monitorAspectClass = aspect === '9:16' ? 'h-full max-h-[320px] aspect-[9/16]' : aspect === '1:1' ? 'h-full max-h-[320px] aspect-square' : 'w-full max-w-[680px] max-h-[340px] aspect-video';

  if (proSuiteOpen) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col bg-[#121316]">
        <div className="h-8 px-3 bg-[#14161b] border-b border-[#242731] flex items-center justify-between text-[11px] text-stone-400">
          <span>Timeline Studio Pro • Capture, Chroma Key & Multi-Track NLE</span>
          <button onClick={() => setProSuiteOpen(false)} className="px-2 py-0.5 rounded bg-[#22252d] text-stone-200 hover:bg-[#2c303b]">Back to Timeline</button>
        </div>
        <div className="flex-1 min-h-0">
          <TimelineStudioPro clips={proClips} onUpdateClips={setProClips} currentTime={proTime} onSeek={setProTime} />
        </div>
      </div>
    );
  }
  return (
    <div className="fixed inset-0 z-50 bg-[#08080a] text-zinc-100 flex flex-col text-xs select-none antialiased">
      <div className="flex items-center justify-between px-4 py-2 bg-[#111114] border-b border-zinc-800/90">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 font-semibold text-[13px] tracking-tight"><span className="p-1 rounded-md bg-[#d97757]/15 text-[#d97757]"><Film size={14} /></span><span>Timeline Studio</span></div>
          <span className="px-2.5 py-1 rounded-md bg-[#08080a] border border-zinc-800 font-mono tabular-nums text-[11px] tracking-wider text-amber-400 shadow-inner">{formatTimecode(playhead)}</span>
          <div className="flex items-center gap-1 bg-zinc-900 p-0.5 rounded-lg border border-zinc-800 font-mono text-[10px]">
            {(['16:9', '9:16', '1:1'] as AspectRatio[]).map((r) => (
              <button key={r} onClick={() => setAspect(r)} className={`px-2 py-0.5 rounded ${aspect === r ? 'bg-[#d97757] text-white' : 'text-zinc-400 hover:text-white'}`}>{r}</button>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-1 bg-zinc-900 p-1 rounded-xl border border-zinc-800">
          {(['edit', 'color', 'deliver'] as const).map((w) => (
            <button key={w} onClick={() => { setWorkspace(w); if (w !== 'edit') setMobilePane('inspector'); }} className={`px-2.5 sm:px-3.5 py-1 rounded-lg capitalize font-medium transition-colors ${workspace === w ? 'bg-[#d97757] text-white' : 'text-zinc-400 hover:text-white'}`}>{w}</button>
          ))}
        </div>
        <button onClick={() => { setPlaying(false); s.set({ videoOpen: false }); }} className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800"><X size={16} /></button>
      </div>

      <div className="lg:hidden flex items-center justify-center gap-1 px-3 py-1.5 bg-[#121216] border-b border-zinc-800/80 text-[11px]">
        {([['pool', 'Media Pool'], ['monitor', 'Monitor'], ['inspector', 'Inspector']] as const).map(([id, lbl]) => (
          <button key={id} onClick={() => setMobilePane(id)} className={`flex-1 py-1 rounded-lg font-medium ${mobilePane === id ? 'bg-zinc-800 text-white' : 'text-zinc-400'}`}>{lbl}</button>
        ))}
      </div>

      <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
        <div style={{ width: window.innerWidth >= 1024 ? poolW : undefined }} className={`${mobilePane === 'pool' ? 'flex' : 'hidden'} lg:flex w-full shrink-0 flex-1 lg:flex-none bg-[#141418] border-b lg:border-b-0 border-zinc-800 flex-col min-h-0`}>
          <div className="p-2.5 border-b border-zinc-800 flex items-center justify-between">
            <span className="font-semibold text-[11px] uppercase tracking-wider text-zinc-400">Media Pool</span>
            <div className="flex items-center gap-1">
              <button onClick={captureBoardFrame} title="Capture Whiteboard Frame" className="p-1.5 rounded-lg bg-zinc-800 hover:bg-[#d97757] text-white"><Camera size={13} /></button>
              <button onClick={addTitleOverlay} title="Add Lower-Third Title" className="p-1.5 rounded-lg bg-zinc-800 hover:bg-[#d97757] text-white"><Type size={13} /></button>
              <button onClick={autoAnimateBoard} title="Auto-Animate Whiteboard Layers" className="p-1.5 rounded-lg bg-zinc-800 hover:bg-[#d97757] text-white"><Wand2 size={13} /></button>
              <button onClick={() => fileInput.current?.click()} title="Import Video/Audio/Image" className="p-1.5 rounded-lg bg-zinc-800 hover:bg-[#d97757] text-white"><Upload size={13} /></button>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
            {mediaPool.map((m) => (
              <div key={m.id} className="group flex items-center justify-between gap-2 p-2 rounded-xl bg-zinc-900/90 border border-zinc-800 hover:border-zinc-700">
                <div className="min-w-0">
                  <div className="font-medium truncate">{m.label}</div>
                  <div className="text-[10px] text-zinc-500 uppercase font-mono">{m.kind} • {m.defaultDuration}s</div>
                </div>
                <button onClick={() => appendAssetToTimeline(m)} title="Append to Timeline" className="p-1.5 rounded-lg bg-zinc-800 group-hover:bg-[#d97757] text-white shrink-0"><Plus size={12} /></button>
              </div>
            ))}
          </div>
        </div>

        <div
          onPointerDown={(e) => setPaneDrag({ kind: 'pool', startPos: e.clientX, origSize: poolW })}
          onDoubleClick={() => setPoolW(240)}
          title="Drag to resize Media Pool (Double-click to reset)"
          className="hidden lg:flex w-1.5 shrink-0 cursor-col-resize bg-zinc-900 hover:bg-[#d97757]/70 active:bg-[#d97757] items-center justify-center group transition-colors"
        >
          <span className="w-0.5 h-7 rounded-full bg-zinc-700 group-hover:bg-white" />
        </div>

        <div className={`${mobilePane === 'monitor' ? 'flex' : 'hidden'} lg:flex flex-1 flex-col items-center justify-center p-3 sm:p-4 bg-[#09090b] relative min-w-0 min-h-0 overflow-hidden`}>
          <div className={`relative ${monitorAspectClass} bg-black rounded-xl overflow-hidden border border-zinc-800 shadow-2xl flex items-center justify-center`} style={{ filter: buildFilterCss(grade) }}>
            {[activeV1, activeV2].filter((x): x is TimelineClip => Boolean(x)).map((cl) => (
              cl.kind === 'title' ? (
                <div key={cl.id} style={renderLayerStyle(cl)} className="absolute px-4 py-2 rounded-xl font-bold text-lg pointer-events-none">
                  <span style={{ backgroundColor: cl.titleBg, color: cl.titleColor }} className="px-3.5 py-1.5 rounded-lg">{cl.titleText || cl.label}</span>
                </div>
              ) : cl.kind === 'video' ? (
                <video key={cl.id} ref={(el) => { vidRefs.current[cl.id] = el; }} src={cl.src} style={renderLayerStyle(cl)} className="absolute inset-0 w-full h-full object-contain" muted playsInline />
              ) : (
                <img key={cl.id} src={cl.src} alt="" style={renderLayerStyle(cl)} className="absolute inset-0 w-full h-full object-contain" />
              )
            ))}
            {!activeV1 && !activeV2 && <span className="text-zinc-600">No active video clip at playhead</span>}
            {grade.vignette > 0 && <div className="pointer-events-none absolute inset-0" style={{ boxShadow: `inset 0 0 ${grade.vignette * 2.2}px rgba(0,0,0,0.88)` }} />}
            {safeGuides && <div className="pointer-events-none absolute inset-[6%] border border-dashed border-white/15 rounded-sm" />}
          </div>
          {audioClips.map((ac) => (
            <audio key={ac.id} ref={(el) => { audRefs.current[ac.id] = el; }} src={ac.src} />
          ))}

          <div className="mt-3 flex flex-wrap items-center gap-1.5 bg-[#16161b] px-3 py-1.5 rounded-xl border border-zinc-800">
            <button onClick={() => { setPlaying(false); setPlayhead(0); setPlaybackRate(1); }} title="Jump to Start" className="p-1.5 rounded-lg hover:bg-zinc-800"><SkipBack size={14} /></button>
            <button onClick={() => { setPlaybackRate(1); setPlaying(!playing); }} title="Play / Pause (Space)" className="p-1.5 rounded-lg bg-[#d97757] text-white">{playing ? <Pause size={14} /> : <Play size={14} />}</button>
            <div className="h-4 w-px bg-zinc-800 mx-0.5" />
            <button onClick={() => setTool('select')} title="Selection Tool (V)" className={`p-1.5 rounded-lg ${tool === 'select' ? 'bg-blue-600 text-white' : 'text-zinc-400 hover:text-white'}`}><MousePointer2 size={14} /></button>
            <button onClick={() => setTool('blade')} title="Razor Blade Split (B)" className={`p-1.5 rounded-lg ${tool === 'blade' ? 'bg-amber-500 text-black' : 'text-zinc-400 hover:text-white'}`}><Scissors size={14} /></button>
            <button onClick={() => setSnap(!snap)} title="Magnetic Snap (N)" className={`p-1.5 rounded-lg ${snap ? 'text-amber-400 bg-zinc-800' : 'text-zinc-500'}`}><Magnet size={14} /></button>
            <button onClick={() => setMarkers((m) => [...m, Number(playhead.toFixed(2))])} title="Add Beat Marker (M)" className="p-1.5 rounded-lg text-zinc-400 hover:text-amber-400 hover:bg-zinc-800"><Flag size={14} /></button>
            <button onClick={undoStudio} disabled={!past.length} title="Undo (Ctrl+Z)" className="p-1.5 rounded-lg text-zinc-400 disabled:opacity-30 hover:bg-zinc-800"><Undo2 size={14} /></button>
            <button onClick={redoStudio} disabled={!future.length} title="Redo (Ctrl+Y)" className="p-1.5 rounded-lg text-zinc-400 disabled:opacity-30 hover:bg-zinc-800"><Redo2 size={14} /></button>
            <button onClick={() => setSafeGuides(!safeGuides)} className={`px-2 py-1 rounded-lg text-[10px] font-mono ${safeGuides ? 'bg-zinc-800 text-zinc-200' : 'text-zinc-500'}`}>SAFE</button>
            {selectedClip && !lockedTracks.has(selectedClip.track) && (
              <>
                <button onClick={() => deleteSelectedClip(false)} title="Delete Clip (Del)" className="p-1.5 rounded-lg text-red-400 hover:bg-red-500/15"><Trash2 size={14} /></button>
                <button onClick={() => deleteSelectedClip(true)} title="Ripple Delete & Close Gap (Shift+Del)" className="px-2 py-1 rounded-lg text-[10px] font-mono bg-red-500/15 text-red-400 hover:bg-red-500/25">Ripple Del</button>
              </>
            )}
          </div>
        </div>
        <div
          onPointerDown={(e) => setPaneDrag({ kind: 'insp', startPos: e.clientX, origSize: inspW })}
          onDoubleClick={() => setInspW(288)}
          title="Drag to resize Inspector (Double-click to reset)"
          className="hidden lg:flex w-1.5 shrink-0 cursor-col-resize bg-zinc-900 hover:bg-[#d97757]/70 active:bg-[#d97757] items-center justify-center group transition-colors"
        >
          <span className="w-0.5 h-7 rounded-full bg-zinc-700 group-hover:bg-white" />
        </div>

        <div style={{ width: window.innerWidth >= 1024 ? inspW : undefined }} className={`${mobilePane === 'inspector' ? 'block' : 'hidden'} lg:block w-full shrink-0 flex-1 lg:flex-none bg-[#141418] border-t lg:border-t-0 border-zinc-800 p-3.5 overflow-y-auto space-y-3 min-h-0`}>
          {workspace === 'edit' && (
            selectedClip ? (
              <>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 font-semibold text-zinc-200"><Sliders size={14} className="text-[#d97757]" /><span>Keyframe Inspector</span></div>
                  {selectedClip.kind !== 'audio' && (
                    <button onClick={addKeyframeAtPlayhead} className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-mono hover:bg-amber-500/30">+ ◆ Keyframe</button>
                  )}
                </div>
                <input value={selectedClip.label} onChange={(e) => updateClip(selectedClip.id, { label: e.target.value })} className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 outline-none" />
                {selectedClip.kind === 'title' && (
                  <input value={selectedClip.titleText || ''} onChange={(e) => updateClip(selectedClip.id, { titleText: e.target.value })} placeholder="Overlay title text" className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 outline-none" />
                )}
                <div className="grid grid-cols-3 gap-1.5">
                  <label><span className="text-[10px] text-zinc-400">Start</span><input type="number" step={0.1} min={0} value={selectedClip.start} onChange={(e) => updateClip(selectedClip.id, { start: Math.max(0, Number(e.target.value)) })} className="w-full mt-1 px-1.5 py-1 rounded bg-zinc-900 border border-zinc-800 font-mono" /></label>
                  <label><span className="text-[10px] text-zinc-400">Dur (s)</span><input type="number" step={0.1} min={0.25} value={selectedClip.duration} onChange={(e) => updateClip(selectedClip.id, { duration: Math.max(0.25, Number(e.target.value)) })} className="w-full mt-1 px-1.5 py-1 rounded bg-zinc-900 border border-zinc-800 font-mono" /></label>
                  <label><span className="text-[10px] text-zinc-400">Speed</span><input type="number" step={0.25} min={0.25} max={4} value={selectedClip.speed || 1} onChange={(e) => updateClip(selectedClip.id, { speed: Math.max(0.25, Math.min(4, Number(e.target.value))) })} className="w-full mt-1 px-1.5 py-1 rounded bg-zinc-900 border border-zinc-800 font-mono" /></label>
                </div>
                {selectedClip.kind !== 'audio' ? (
                  <>
                    <div className="grid grid-cols-2 gap-2">
                      <label><span className="text-[10px] text-zinc-400">Scale Start → End</span><div className="flex gap-1 mt-1"><input type="number" step={0.05} value={selectedClip.scale} onChange={(e) => updateClip(selectedClip.id, { scale: Number(e.target.value) })} className="w-1/2 px-1.5 py-1 rounded bg-zinc-900 border border-zinc-800 font-mono" /><input type="number" step={0.05} value={selectedClip.endScale} onChange={(e) => updateClip(selectedClip.id, { endScale: Number(e.target.value) })} className="w-1/2 px-1.5 py-1 rounded bg-zinc-900 border border-zinc-800 font-mono" /></div></label>
                      <label><span className="text-[10px] text-zinc-400">Rotate Start → End</span><div className="flex gap-1 mt-1"><input type="number" step={5} value={selectedClip.rotation} onChange={(e) => updateClip(selectedClip.id, { rotation: Number(e.target.value) })} className="w-1/2 px-1.5 py-1 rounded bg-zinc-900 border border-zinc-800 font-mono" /><input type="number" step={5} value={selectedClip.endRotation} onChange={(e) => updateClip(selectedClip.id, { endRotation: Number(e.target.value) })} className="w-1/2 px-1.5 py-1 rounded bg-zinc-900 border border-zinc-800 font-mono" /></div></label>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <label><span className="text-[10px] text-zinc-400">Pan X Start → End</span><div className="flex gap-1 mt-1"><input type="number" step={10} value={selectedClip.offsetX} onChange={(e) => updateClip(selectedClip.id, { offsetX: Number(e.target.value) })} className="w-1/2 px-1.5 py-1 rounded bg-zinc-900 border border-zinc-800 font-mono" /><input type="number" step={10} value={selectedClip.endOffsetX} onChange={(e) => updateClip(selectedClip.id, { endOffsetX: Number(e.target.value) })} className="w-1/2 px-1.5 py-1 rounded bg-zinc-900 border border-zinc-800 font-mono" /></div></label>
                      <label><span className="text-[10px] text-zinc-400">Pan Y Start → End</span><div className="flex gap-1 mt-1"><input type="number" step={10} value={selectedClip.offsetY} onChange={(e) => updateClip(selectedClip.id, { offsetY: Number(e.target.value) })} className="w-1/2 px-1.5 py-1 rounded bg-zinc-900 border border-zinc-800 font-mono" /><input type="number" step={10} value={selectedClip.endOffsetY} onChange={(e) => updateClip(selectedClip.id, { endOffsetY: Number(e.target.value) })} className="w-1/2 px-1.5 py-1 rounded bg-zinc-900 border border-zinc-800 font-mono" /></div></label>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <label><span className="text-[10px] text-zinc-400">Transition In</span>
                        <select value={selectedClip.transitionIn} onChange={(e) => updateClip(selectedClip.id, { transitionIn: e.target.value as TransitionType })} className="w-full mt-1 px-2 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 outline-none">
                          <option value="none">None</option><option value="dissolve">Dissolve</option><option value="fade-black">Fade Black</option><option value="slide-left">Slide Left</option>
                        </select>
                      </label>
                      <label><span className="text-[10px] text-zinc-400">Bezier / Curve</span>
                        <select value={selectedClip.easing} onChange={(e) => updateClip(selectedClip.id, { easing: e.target.value as EasingType })} className="w-full mt-1 px-2 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 outline-none">
                          <option value="ease">Smooth Ease</option><option value="expo-out">Expo Out</option><option value="spring">Spring</option><option value="linear">Linear</option>
                        </select>
                      </label>
                    </div>
                    <div className="flex items-center justify-between pt-1">
                      <button onClick={() => updateClip(selectedClip.id, { dropShadow: !selectedClip.dropShadow })} className={`px-2.5 py-1 rounded-lg border text-[11px] ${selectedClip.dropShadow ? 'bg-[#d97757] text-white border-[#d97757]' : 'bg-zinc-900 border-zinc-800 text-zinc-400'}`}>Drop Shadow</button>
                      {selectedClip.keyframes.length > 0 && (
                        <button onClick={() => updateClip(selectedClip.id, { keyframes: [] })} className="text-[10px] text-amber-400 hover:underline">Clear {selectedClip.keyframes.length} ◆</button>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="space-y-2">
                    <label className="block"><div className="flex justify-between text-zinc-400"><span className="flex items-center gap-1"><Volume2 size={12} /> Gain</span><span className="font-mono">{Math.round(selectedClip.volume * 100)}%</span></div><input type="range" min={0} max={1.5} step={0.05} value={selectedClip.volume} onChange={(e) => updateClip(selectedClip.id, { volume: Number(e.target.value) })} className="w-full accent-[#d97757]" /></label>
                    <div className="grid grid-cols-2 gap-2">
                      <label><span className="text-[10px] text-zinc-400">Fade In (s)</span><input type="number" step={0.1} min={0} max={5} value={selectedClip.fadeIn} onChange={(e) => updateClip(selectedClip.id, { fadeIn: Math.max(0, Number(e.target.value)) })} className="w-full mt-1 px-2 py-1 rounded bg-zinc-900 border border-zinc-800 font-mono" /></label>
                      <label><span className="text-[10px] text-zinc-400">Fade Out (s)</span><input type="number" step={0.1} min={0} max={5} value={selectedClip.fadeOut} onChange={(e) => updateClip(selectedClip.id, { fadeOut: Math.max(0, Number(e.target.value)) })} className="w-full mt-1 px-2 py-1 rounded bg-zinc-900 border border-zinc-800 font-mono" /></label>
                    </div>
                  </div>
                )}
              </>
            ) : <div className="text-zinc-500 leading-relaxed">Select any clip to edit multi-point keyframes, speed ramping, drop shadows, or audio waveforms.</div>
          )}
          {workspace === 'color' && (
            <>
              <div className="flex items-center gap-1.5 font-semibold text-zinc-200"><Sparkles size={14} className="text-[#d97757]" /><span>Color Grading</span></div>
              {([['Exposure', 'exposure', 40, 180], ['Contrast', 'contrast', 50, 180], ['Saturation', 'saturation', 0, 200], ['Temperature', 'temperature', -50, 50], ['Vignette', 'vignette', 0, 60]] as const).map(([lbl, k, min, max]) => (
                <label key={k} className="block space-y-1"><div className="flex justify-between text-zinc-400"><span>{lbl}</span><span className="font-mono">{grade[k]}</span></div><input type="range" min={min} max={max} value={grade[k]} onChange={(e) => setGrade({ ...grade, [k]: Number(e.target.value) })} className="w-full accent-[#d97757]" /></label>
              ))}
              <button onClick={() => setGrade(DEFAULT_GRADE)} className="w-full py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300">Reset Color Wheels</button>
            </>
          )}
          {workspace === 'deliver' && (
            <>
              <div className="font-semibold text-zinc-200">Deliver / Export Queue</div>
              <div className="grid grid-cols-2 gap-1.5">
                {(['720p', '1080p'] as const).map((res) => (
                  <button key={res} onClick={() => setResolution(res)} className={`py-1.5 rounded-lg font-mono border ${resolution === res ? 'bg-[#d97757] text-white border-[#d97757]' : 'bg-zinc-900 border-zinc-800 text-zinc-400'}`}>{res}</button>
                ))}
              </div>
              <p className="text-zinc-400 leading-relaxed">Exports {aspect} ({resolution}) with multi-keyframe animation, drop shadows, color wheels, and mixed WebAudio ({totalDur}s) to WebM.</p>
              <button onClick={handleExport} disabled={renderPct !== null || !clips.length} className="w-full py-2.5 rounded-xl bg-[#d97757] text-white font-semibold flex items-center justify-center gap-1.5 disabled:opacity-40">
                <Download size={14} /> {renderPct !== null ? `Rendering ${renderPct}%...` : `Export ${aspect} ${resolution} .webm`}
              </button>
            </>
          )}
        </div>
      </div>

      <div
        onPointerDown={(e) => setPaneDrag({ kind: 'time', startPos: e.clientY, origSize: timeH })}
        onDoubleClick={() => setTimeH(224)}
        title="Drag to resize Timeline height (Double-click to reset)"
        className="h-1.5 shrink-0 cursor-row-resize bg-zinc-900 hover:bg-[#d97757]/70 active:bg-[#d97757] flex items-center justify-center group transition-colors"
      >
        <span className="h-0.5 w-9 rounded-full bg-zinc-700 group-hover:bg-white" />
      </div>

      <div style={{ height: timeH }} className="shrink-0 bg-[#121216] flex flex-col min-h-0">
        <div className="h-7 bg-[#1a1a22] border-b border-zinc-800 px-3 flex items-center justify-between text-[11px] text-zinc-400">
          <div className="flex items-center gap-3">
            <span className="font-mono">MULTI-TRACK TIMELINE ({zoom.toFixed(1)}x)</span>
            {markers.length > 0 && (
              <button onClick={() => setMarkers([])} className="text-[10px] text-amber-400 hover:underline">Clear {markers.length} Markers</button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <span>Zoom</span>
            <input type="range" min={1} max={5} step={0.25} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} className="w-24 accent-[#d97757]" />
          </div>
        </div>

        <div className="flex-1 overflow-x-auto overflow-y-auto">
          <div style={{ width: `${zoom * 100}%`, minWidth: '100%' }} className="flex flex-col">
            <div
              onPointerDown={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                const rel = Math.max(0, Math.min(1, (e.clientX - r.left - 112) / Math.max(1, r.width - 112)));
                setPlayhead(Number((rel * totalDur).toFixed(2)));
              }}
              className="h-6 bg-[#18181f] border-b border-zinc-800 flex items-center cursor-ew-resize relative"
            >
              <div className="w-28 shrink-0 px-2 font-mono text-[10px] text-zinc-500 border-r border-zinc-800">TIMECODE</div>
              <div className="flex-1 relative flex justify-between px-2 font-mono text-[10px] text-zinc-500">
                {Array.from({ length: 11 }, (_, i) => (
                  <div key={i} className="flex flex-col items-center">
                    <span>{((totalDur / 10) * i).toFixed(1)}s</span>
                    <span className="w-px h-1.5 bg-zinc-700 mt-0.5" />
                  </div>
                ))}
                {markers.map((m, idx) => (
                  <div key={idx} style={{ left: `${(m / totalDur) * 100}%` }} title={`Beat Marker ${m}s`} className="absolute top-0 bottom-0 w-1 bg-amber-400" />
                ))}
              </div>
            </div>

            <div ref={trackAreaRef} className="relative divide-y divide-zinc-800/80">
              <div style={{ left: `calc(112px + ${(playhead / totalDur) * 100}% * ((100% - 112px) / 100%))` }} className="pointer-events-none absolute top-0 bottom-0 w-[1.5px] bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.8)] z-20">
                <div className="w-2.5 h-2.5 -ml-[4px] -mt-1 bg-rose-500 rotate-45 rounded-[1px]" />
              </div>
              {TRACKS.map((trk) => {
                const isMuted = mutedTracks.has(trk.id);
                const isLocked = lockedTracks.has(trk.id);
                return (
                  <div key={trk.id} className="flex items-center h-11">
                    <div className="w-28 shrink-0 h-full bg-[#131317] border-r border-zinc-800/90 pr-2 flex items-center justify-between">
                      <div className="flex items-center gap-2 h-full">
                        <span className={`w-1 h-full ${trk.accent}`} />
                        <span className="font-mono text-[11px] font-semibold text-zinc-200">{trk.name}</span>
                      </div>
                      <div className="flex items-center gap-0.5">
                        <button onClick={() => toggleSet(setMutedTracks, trk.id)} title="Mute / Hide Track" className={`p-1 rounded ${isMuted ? 'bg-red-500/20 text-red-400' : 'text-zinc-500 hover:text-white'}`}>
                          {isMuted ? <VolumeX size={11} /> : <Volume2 size={11} />}
                        </button>
                        <button onClick={() => toggleSet(setLockedTracks, trk.id)} title="Lock Track" className={`p-1 rounded ${isLocked ? 'bg-amber-500/20 text-amber-400' : 'text-zinc-500 hover:text-white'}`}>
                          {isLocked ? <Lock size={11} /> : <Unlock size={11} />}
                        </button>
                      </div>
                    </div>
                    <div className={`relative flex-1 h-full bg-[#101014] p-1 ${isMuted ? 'opacity-40' : ''}`}>
                      {clips.filter((c) => c.track === trk.id).map((cl) => (
                        <div
                          key={cl.id}
                          onPointerDown={(e) => onClipPointerDown(cl, 'move', e)}
                          style={{ left: `${(cl.start / totalDur) * 100}%`, width: `${Math.max(2, (cl.duration / totalDur) * 100)}%` }}
                          className={`group absolute top-1 bottom-1 rounded-[5px] px-2 flex items-center justify-between overflow-hidden border shadow-sm ring-1 ring-inset ring-white/15 ${selectedId === cl.id ? 'border-amber-400 ring-amber-400/60 shadow-[0_0_12px_rgba(251,191,36,0.25)]' : 'border-black/40'} ${trk.color} ${isLocked ? 'cursor-not-allowed' : tool === 'blade' ? 'cursor-crosshair' : 'cursor-grab'}`}
                        >
                          {cl.kind === 'audio' && cl.peaks && (
                            <div className="pointer-events-none absolute inset-x-1 bottom-0.5 h-4 flex items-end gap-[1px] opacity-35">
                              {cl.peaks.map((pk, idx) => (
                                <div key={idx} style={{ height: `${Math.round(pk * 100)}%` }} className="flex-1 bg-white rounded-t-[1px]" />
                              ))}
                            </div>
                          )}
                          {cl.keyframes.map((kf) => (
                            <span key={kf.id} style={{ left: `${kf.at * 100}%` }} className="pointer-events-none absolute top-0.5 -translate-x-1/2 text-[9px] text-amber-300">◆</span>
                          ))}
                          <div onPointerDown={(e) => onClipPointerDown(cl, 'trim-l', e)} className="w-1.5 h-full cursor-ew-resize bg-white/0 hover:bg-white/40 -ml-2 mr-1 shrink-0 z-10" />
                          <span className="truncate font-medium z-10">{cl.label}</span>
                          <span className="text-[10px] font-mono opacity-75 ml-1 z-10">{cl.speed && cl.speed !== 1 ? `${cl.speed}x ` : ''}{cl.duration}s</span>
                          <div onPointerDown={(e) => onClipPointerDown(cl, 'trim-r', e)} className="w-1.5 h-full cursor-ew-resize bg-white/0 hover:bg-white/40 -mr-2 ml-1 shrink-0 z-10" />
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <input ref={fileInput} type="file" accept="video/*,audio/*,image/*" multiple onChange={onImportFiles} className="hidden" />
    </div>
  );
};
