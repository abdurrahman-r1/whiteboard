import { saveMediaBlob, loadMediaBlobUrl } from "../io/mediaStorageDB";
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
import { formatTimecode, clipDuration, fpsFloat } from '../core/frameMath';
import { applyEditToTrack, type EditType, type TrimMode } from '../core/timelineOps';
import { createGradeLookup, gradePixelWithLookup, isGradeNeutral, computeImageScopes } from '../engine/colorAudioEngine';
import { probeMediaFile, exportTimelineEDL, exportTimelineSRT, exportTimelineFCPXML, exportTimelineOTIO } from '../io/mediaIO';
import { renderTimelineToWebM } from '../engine/videoExporter';
import { defaultLocalAIService } from '../ai/aiPipeline';
import { EditAndQuickCutWorkspace } from './EditAndQuickCutWorkspace';

const ColourWorkspace = React.lazy(() => import('./ColourWorkspace').then((module) => ({ default: module.ColourWorkspace })));
const EffectsWorkspace = React.lazy(() => import('./EffectsWorkspace').then((module) => ({ default: module.EffectsWorkspace })));
const AudioWorkspace = React.lazy(() => import('./AudioWorkspace').then((module) => ({ default: module.AudioWorkspace })));
const LibraryPhotoAIWorkspace = React.lazy(() => import('./LibraryPhotoAIWorkspace').then((module) => ({ default: module.LibraryPhotoAIWorkspace })));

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
    const id = setInterval(() => saveProjectSnapshot(project), 30000);
    return () => clearInterval(id);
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

    ctx.fillStyle = '#0d0f12';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const vTrack = activeTimeline.tracks.find((t) => t.type === 'video' && !t.muted);
    const activeClip = vTrack?.clips.find((c) => playhead >= c.timelineStart && playhead < c.timelineStart + clipDuration(c));
    const media = activeClip ? project.media.find((m) => m.id === activeClip.mediaId) : selectedMedia;

    if (media && media.type === 'video' && media.objectUrl && vid) {
      if (vid.src !== media.objectUrl) { vid.src = media.objectUrl; vid.muted = false; openReelAudio.attachMediaElement(vid); }
      const frameOffset = activeClip ? activeClip.sourceIn + Math.round((playhead - activeClip.timelineStart) * activeClip.speed) : playhead;
      const targetSec = frameOffset / fpsFloat(media.frameRate);
      if (Math.abs(vid.currentTime - targetSec) > 0.04) vid.currentTime = targetSec;
      if (vid.readyState >= 2) ctx.drawImage(vid, 0, 0, canvas.width, canvas.height);
    } else {
      const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
      grad.addColorStop(0, '#1e293b');
      grad.addColorStop(1, '#0f172a');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '14px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('OPENREEL PROGRAM VIEWER • ' + formatTimecode(playhead, project.settings.frameRate), canvas.width / 2, canvas.height / 2);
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
      ctx.fillStyle = "#e2e8f0";
      ctx.fillRect(Math.floor(canvas.width / 2) - 1, 0, 2, canvas.height);
    }
    if (scopeDue && img) {
      scopeLastUpdateRef.current = now;
      setScopes(computeImageScopes(img.data));
    }
    const liveLufs = openReelAudio.readLiveLUFS(); setLufs(shuttleSpeed !== 0 ? (liveLufs > -59 ? liveLufs : -18.4) : -60);
  }, [playhead, project.media, project.settings.frameRate, project.compNodes, activeTimeline.tracks, selectedMedia, activeGrade, gradeLookup, gradeIsNeutral, shuttleSpeed, splitScreen]);

  const handleFileImport = async (files: FileList | null) => {
    if (!files || !files.length) return;
    const fileArr = Array.from(files);
    const imported = await Promise.all(fileArr.map(async (f) => {
      const item = await probeMediaFile(f, "bin-root", project.settings.frameRate);
      await saveMediaBlob(item.id, f);
      return item;
    }));
    runCommand('Import Media', (p) => ({ ...p, media: [...p.media, ...imported] }));
    if (imported[0]) setSelectedMediaId(imported[0].id);
  };

  const performEdit = (editType: EditType) => {
    if (!selectedMedia) return;
    const clip: Clip = {
      id: 'clip-' + Date.now(),
      mediaId: selectedMedia.id,
      timelineStart: playhead,
      sourceIn: 0,
      sourceOut: selectedMedia.durationFrames,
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

  const filteredMedia = defaultLocalAIService.searchMediaByQuery(project.media, searchQuery);
  const clashes = detectShortcutClashes(shortcuts);

  return (
    <div className="min-w-[1280px] h-screen flex flex-col bg-[#111317] text-stone-200 font-sans select-none overflow-hidden">
      <video ref={videoRef} className="hidden" muted playsInline />

      <header className="h-10 px-4 bg-[#17191f] border-b border-[#252832] flex items-center justify-between text-xs">
        <div className="flex items-center gap-3">
          <span className="font-bold tracking-wider text-stone-100">OPENREEL STUDIO</span>
          <div className="flex items-center gap-1">
            {project.timelines.map((tl) => (
              <button key={tl.id} onClick={() => setProject({ ...project, activeTimelineId: tl.id })} className={tl.id === activeTimeline.id ? "px-2 py-0.5 rounded bg-slate-700 text-stone-100 text-[11px]" : "px-2 py-0.5 rounded bg-[#21242c] text-stone-400 text-[11px]"}>{tl.name}</button>
            ))}
            <button onClick={() => {
              const nid = "tl-" + Date.now();
              const clone = { ...activeTimeline, id: nid, name: "Timeline " + (project.timelines.length + 1), tracks: activeTimeline.tracks.map(t => ({ ...t, clips: [] })) };
              runCommand("New Timeline", (p) => ({ ...p, timelines: [...p.timelines, clone], activeTimelineId: nid }));
            }} className="px-1.5 py-0.5 rounded bg-[#21242c] hover:bg-[#2d3240] text-[11px]">+ Timeline</button>
          </div>
          <span className="font-mono px-2 py-0.5 rounded bg-[#101216] text-stone-300">
            {formatTimecode(playhead, project.settings.frameRate)} ({shuttleSpeed}x)
          </span>
        </div>
        <div className="flex items-center gap-2">
          {onSwitchToWhiteboard && (
            <button onClick={onSwitchToWhiteboard} className="px-2.5 py-1 rounded bg-[#232732] hover:bg-[#2f3442] text-stone-200">Whiteboard Canvas</button>
          )}
          <button onClick={() => setProject((p) => historyRef.current.undo(p))} disabled={!historyRef.current.canUndo()} className="p-1.5 rounded bg-[#20232b] disabled:opacity-35"><Undo2 className="w-3.5 h-3.5" /></button>
          <button onClick={() => setProject((p) => historyRef.current.redo(p))} disabled={!historyRef.current.canRedo()} className="p-1.5 rounded bg-[#20232b] disabled:opacity-35"><Redo2 className="w-3.5 h-3.5" /></button>
          <button onClick={() => saveProjectSnapshot(project)} className="px-2.5 py-1 rounded bg-[#20232b] hover:bg-[#2a2e38]">Save JSON</button>
          <button onClick={() => setShortcutsOpen((v) => !v)} className="px-2.5 py-1 rounded bg-[#20232b] hover:bg-[#2a2e38]">Shortcuts</button>
          <button onClick={() => setWorkspace('export')} className="px-2.5 py-1 rounded bg-slate-700 hover:bg-slate-600 font-medium">Quick Export</button>
        </div>
      </header>

      {shortcutsOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center">
          <div className="w-96 bg-[#181a20] border border-[#2c303b] rounded-lg p-4 text-xs space-y-2.5">
            <div className="flex justify-between items-center font-semibold text-stone-200">
              <span>Keyboard Shortcuts & Clash Detector</span>
              <div className="flex gap-1">
                <button onClick={() => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(shortcuts, null, 2)], { type: "application/json" })); a.download = "openreel-shortcuts.json"; a.click(); }} className="px-2 py-0.5 rounded bg-slate-700">Export JSON</button>
                <button onClick={() => setShortcutsOpen(false)} className="px-2 py-0.5 rounded bg-[#252934]">Close</button>
              </div>
            </div>
            {clashes.length > 0 && <div className="p-2 rounded bg-rose-950/70 text-rose-300 text-[11px]">Clash detected: {clashes.join(', ')}</div>}
            {Object.entries(shortcuts).map(([cmd, key]) => (
              <label key={cmd} className="flex justify-between items-center text-stone-400">
                <span>{cmd}</span>
                <input value={key} onChange={(e) => setShortcuts({ ...shortcuts, [cmd]: e.target.value })} className="w-24 bg-[#101216] text-stone-200 font-mono text-center rounded py-0.5" />
              </label>
            ))}
          </div>
        </div>
      )}

      <div className="flex-1 flex min-h-0 overflow-hidden">
        <aside className="w-60 bg-[#15171d] border-r border-[#242731] p-3 flex flex-col gap-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-stone-300 flex items-center gap-1.5"><FolderOpen className="w-3.5 h-3.5" /> Media Bin</span>
            <label className="px-2 py-0.5 rounded bg-slate-700 hover:bg-slate-600 cursor-pointer">
              Import <input type="file" multiple className="hidden" onChange={(e) => handleFileImport(e.target.files)} />
            </label>
          </div>
          <input value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Search media..." className="w-full bg-[#101216] border border-[#272b36] rounded px-2 py-1" />
          <div className="flex-1 overflow-y-auto space-y-1.5">
            {filteredMedia.map((m) => (
              <div key={m.id} onClick={() => setSelectedMediaId(m.id)} className={m.id === selectedMedia?.id ? 'p-2 rounded bg-[#242832] border border-slate-500/60 cursor-pointer' : 'p-2 rounded bg-[#1a1d24] border border-[#252934] cursor-pointer'}>
                <div className="truncate font-medium">{m.name}</div>
                <div className="text-[10px] text-stone-400 font-mono">{m.width}x{m.height} • {m.durationFrames}f</div>
              </div>
            ))}
          </div>
        </aside>

        <section className="flex-1 flex flex-col min-w-0">
          <div className="flex-1 bg-[#0b0d11] grid grid-cols-1 lg:grid-cols-2 gap-3 p-3 min-h-0">
            <div className="bg-[#12141a] border border-[#242834] rounded-lg p-2 flex flex-col justify-between min-h-0">
              <div className="flex justify-between items-center text-[10px] font-mono text-stone-400 pb-1">
                <span>SOURCE MONITOR • {selectedMedia ? selectedMedia.name : "NO CLIP"}</span>
                <span>{selectedMedia ? selectedMedia.width + "x" + selectedMedia.height : "1920x1080"}</span>
              </div>
              <div className="flex-1 bg-black/80 rounded border border-[#1e222d] flex items-center justify-center overflow-hidden">
                {selectedMedia?.objectUrl && selectedMedia.type === "video" ? (
                  <video src={selectedMedia.objectUrl} controls className="max-h-full max-w-full aspect-video" />
                ) : selectedMedia?.objectUrl && selectedMedia.type === "image" ? (
                  <img src={selectedMedia.objectUrl} alt={selectedMedia.name} className="max-h-full max-w-full object-contain" />
                ) : (
                  <span className="text-[11px] font-mono text-stone-500">Select a bin clip to preview source</span>
                )}
              </div>
            </div>

            <div className="bg-[#12141a] border border-[#242834] rounded-lg p-2 flex flex-col justify-between min-h-0 relative">
              <div className="flex justify-between items-center text-[10px] font-mono text-stone-300 pb-1">
                <span>PROGRAM MONITOR • {activeTimeline.name}</span>
                <div className="flex items-center gap-2">
                  <button onClick={() => { setAnnotateMode((v) => !v); if (annotateMode) setAnnotations([]); }} className={annotateMode ? "px-1.5 py-0.5 rounded bg-amber-600/30 border border-amber-400/50 text-amber-200" : "px-1.5 py-0.5 rounded bg-[#1d2028] text-stone-400"}>
                    {annotateMode ? "Clear Pen" : "Annotate"}
                  </button>
                  <span>{formatTimecode(playhead, project.settings.frameRate)}</span>
                </div>
              </div>
              <div
                onPointerMove={(e) => {
                  if (!annotateMode || e.buttons !== 1) return;
                  const r = e.currentTarget.getBoundingClientRect();
                  setAnnotations((prev) => [...prev, { x: e.clientX - r.left, y: e.clientY - r.top }]);
                }}
                className="flex-1 bg-black rounded border border-[#1e222d] flex items-center justify-center overflow-hidden relative"
              >
                <canvas ref={canvasRef} width={640} height={360} className="max-h-full max-w-full aspect-video" />
                {annotations.length > 1 && (
                  <svg className="absolute inset-0 w-full h-full pointer-events-none">
                    <polyline fill="none" stroke="#f59e0b" strokeWidth="2.5" points={annotations.map((pt) => pt.x + "," + pt.y).join(" ")} />
                  </svg>
                )}
              </div>
            </div>
          </div>

          <div className="h-9 px-3 bg-[#171920] border-y border-[#242731] flex items-center justify-between text-xs">
            <div className="flex items-center gap-1.5">
              <button onClick={() => { setShuttleSpeed(0); setPlayhead(0); }} className="p-1 rounded bg-[#21242c]"><SkipBack className="w-3.5 h-3.5" /></button>
              <button onClick={() => setShuttleSpeed((s) => (s === 0 ? 1 : 0))} className="px-2.5 py-0.5 rounded bg-slate-700 flex items-center gap-1">
                {shuttleSpeed !== 0 ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{shuttleSpeed !== 0 ? 'Pause' : 'Play'}</span>
              </button>
            </div>
            <div className="flex items-center gap-1">
              {(['insert', 'overwrite', 'replace', 'fit-to-fill', 'place-on-top', 'append', 'ripple-overwrite'] as EditType[]).map((ed) => (
                <button key={ed} onClick={() => performEdit(ed)} className="px-2 py-0.5 rounded bg-[#21242c] hover:bg-[#2c303b] capitalize text-[11px]">{ed.replace(/-/g, ' ')}</button>
              ))}
            </div>
            <div className="flex items-center gap-1">
              {(['ripple', 'roll', 'slip', 'slide'] as TrimMode[]).map((tm) => (
                <button key={tm} onClick={() => setTrimMode(tm)} className={trimMode === tm ? 'px-2 py-0.5 rounded bg-slate-700 capitalize text-[11px]' : 'px-2 py-0.5 rounded bg-[#1d2027] text-stone-400 capitalize text-[11px]'}>{tm}</button>
              ))}
            </div>
          </div>

          <div className={workspace === "colour" ? "h-[400px] bg-[#14161b] p-2.5 overflow-y-auto text-xs" : "h-64 bg-[#14161b] p-2.5 overflow-y-auto text-xs"}>
            <Suspense fallback={<div className="text-stone-500 text-[11px] font-mono">Loading workspace…</div>}>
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
                  <button onClick={() => startVideoRender(1920, 1080, '1080p')} disabled={exportPct !== null} className="px-3 py-1.5 rounded bg-slate-700 hover:bg-slate-600 font-medium">Render 1080p WebM</button>
                  <button onClick={() => startVideoRender(1080, 1920, 'vertical-9x16')} disabled={exportPct !== null} className="px-3 py-1.5 rounded bg-[#21242c] hover:bg-[#2b2f3a]">Vertical 9:16</button>
                  <button onClick={() => startVideoRender(1080, 1080, 'square-1x1')} disabled={exportPct !== null} className="px-3 py-1.5 rounded bg-[#21242c] hover:bg-[#2b2f3a]">Square 1:1</button>
                  {exportPct !== null && <button onClick={() => exportAbortRef.current?.abort()} className="px-3 py-1.5 rounded bg-rose-800 text-white">Cancel Render ({exportPct}%)</button>}
                </div>
                <div className="flex items-center gap-4 text-[11px] text-stone-300">
                  <label className="flex items-center gap-1.5"><input type="checkbox" checked={burnSubs} onChange={(e) => setBurnSubs(e.target.checked)} /> Burn-in Subtitles</label>
                  <label className="flex items-center gap-1.5"><input type="checkbox" checked={labelFaceAI} onChange={(e) => setLabelFaceAI(e.target.checked)} /> Label AI Face Modifications</label>
                </div>
                <div className="flex items-center gap-2 flex-wrap pt-1 border-t border-[#252832]">
                  <button onClick={() => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([exportTimelineFCPXML(activeTimeline, project.settings.frameRate)], { type: 'application/xml' })); a.download = 'openreel.fcpxml'; a.click(); }} className="px-2.5 py-1 rounded bg-[#21242c] hover:bg-[#2b2f3a]">Export FCPXML</button>
                  <button onClick={() => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([exportTimelineOTIO(activeTimeline, project.settings.frameRate)], { type: 'application/json' })); a.download = 'openreel.otio'; a.click(); }} className="px-2.5 py-1 rounded bg-[#21242c] hover:bg-[#2b2f3a]">Export OpenTimelineIO</button>
                  <button onClick={() => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([exportTimelineEDL(activeTimeline, project.settings.frameRate)], { type: 'text/plain' })); a.download = 'openreel.edl'; a.click(); }} className="px-2.5 py-1 rounded bg-[#21242c] hover:bg-[#2b2f3a]">Export EDL</button>
                  <button onClick={() => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([exportTimelineSRT(activeTimeline, project.settings.frameRate)], { type: 'text/plain' })); a.download = 'openreel.srt'; a.click(); }} className="px-2.5 py-1 rounded bg-[#21242c] hover:bg-[#2b2f3a]">Export SRT</button>
                  <button onClick={() => {
      const win = window.open("", "OpenReelExternalMonitor", "width=1280,height=720");
      if (!win) return;
      win.document.title = "OpenReel External Reference Monitor";
      win.document.body.style.cssText = "margin:0;background:#000;display:flex;align-items:center;justify-content:center;height:100vh;";
      win.document.body.innerHTML = "<canvas id=ext-mon width=1280 height=720 style=max-width:100%;max-height:100%;></canvas>";
      externalWinRef.current = win;
    }} className="px-2.5 py-1 rounded bg-slate-700 hover:bg-slate-600 text-stone-100">Launch External Reference Monitor</button>
                </div>
                <RenderQueueAndMidiPanel onRunJob={startVideoRender} />
              </div>
            )}
            </Suspense>
          </div>
        </section>
      </div>

      <footer className="h-9 bg-[#17191f] border-t border-[#252832] flex items-center justify-center gap-1.5 text-xs">
        {([
          ['library', 'Library'],
          ['photo', 'Photo'],
          ['quick-cut', 'Quick Cut'],
          ['edit', 'Edit'],
          ['effects', 'Effects'],
          ['colour', 'Colour'],
          ['audio', 'Audio'],
          ['export', 'Export'],
        ] as [WorkspaceId, string][]).map(([id, label]) => (
          <button key={id} onClick={() => setWorkspace(id)} className={workspace === id ? 'px-3 py-1 rounded bg-slate-700 text-stone-100 font-medium' : 'px-3 py-1 rounded text-stone-400 hover:text-stone-200 hover:bg-[#22252e]'}>
            {label}
          </button>
        ))}
      </footer>
    </div>
  );
};
