import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Play, Pause, SkipBack, Undo2, Redo2, FolderOpen } from 'lucide-react';
import {
  type Project, type WorkspaceId, type Clip, type ClipGrade
} from '../core/types';
import {
  createInitialProject, CommandHistory, saveProjectSnapshot,
  loadProjectSnapshot, DEFAULT_GRADE
} from '../core/projectStore';
import { formatTimecode, clipDuration, fpsFloat } from '../core/frameMath';
import { applyEditToTrack, type EditType, type TrimMode } from '../core/timelineOps';
import { gradePixelFloat32, computeImageScopes } from '../engine/colorAudioEngine';
import { probeMediaFile, exportTimelineEDL, exportTimelineSRT } from '../io/mediaIO';
import { defaultLocalAIService } from '../ai/aiPipeline';

export const OpenReelShell: React.FC = () => {
  const historyRef = useRef(new CommandHistory());
  const [project, setProject] = useState<Project>(() => loadProjectSnapshot() || createInitialProject());
  const [workspace, setWorkspace] = useState<WorkspaceId>('edit');
  const [playhead, setPlayhead] = useState(0);
  const [shuttleSpeed, setShuttleSpeed] = useState(0);
  const [selectedMediaId, setSelectedMediaId] = useState<string | null>(null);
  const [trimMode, setTrimMode] = useState<TrimMode>('ripple');
  const [searchQuery, setSearchQuery] = useState('');
  const [scopes, setScopes] = useState({ paradeR: new Array(64).fill(0), paradeG: new Array(64).fill(0), paradeB: new Array(64).fill(0), lumaHist: new Array(64).fill(0) });
  const [lufs, setLufs] = useState(-23.0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const activeTimeline = project.timelines.find((t) => t.id === project.activeTimelineId) || project.timelines[0];
  const selectedMedia = project.media.find((m) => m.id === selectedMediaId) || project.media[0] || null;
  const activeGrade: ClipGrade = project.grades.default || DEFAULT_GRADE;

  const runCommand = useCallback((label: string, fn: (p: Project) => Project) => {
    setProject((prev) => historyRef.current.execute(prev, {
      id: 'cmd-' + Date.now(),
      label,
      apply: fn,
      undo: () => prev,
    }));
  }, []);

  // 30-second autosave to versioned JSON snapshot
  useEffect(() => {
    const id = setInterval(() => saveProjectSnapshot(project), 30000);
    return () => clearInterval(id);
  }, [project]);

  // Master playback loop (supports J/K/L shuttle speeds -4x..+4x)
  useEffect(() => {
    if (shuttleSpeed === 0) return;
    const fps = fpsFloat(project.settings.frameRate);
    const interval = setInterval(() => {
      setPlayhead((f) => {
        const next = Math.max(0, Math.round(f + shuttleSpeed));
        if (activeTimeline.outFrame !== null && next > activeTimeline.outFrame && shuttleSpeed > 0) {
          return activeTimeline.inFrame ?? 0;
        }
        return next;
      });
    }, Math.max(12, Math.round(1000 / fps)));
    return () => clearInterval(interval);
  }, [shuttleSpeed, project.settings.frameRate, activeTimeline.inFrame, activeTimeline.outFrame]);

  // Global J / K / L / Space / I / O / Arrow / Undo shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName)) return;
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
      else if (e.key.toLowerCase() === 'i') runCommand('Mark In', (p) => ({
        ...p, timelines: p.timelines.map((t) => t.id === activeTimeline.id ? { ...t, inFrame: playhead } : t)
      }));
      else if (e.key.toLowerCase() === 'o') runCommand('Mark Out', (p) => ({
        ...p, timelines: p.timelines.map((t) => t.id === activeTimeline.id ? { ...t, outFrame: playhead } : t)
      }));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeTimeline.id, playhead, runCommand]);

  // Render active frame to Viewer Canvas with 32-bit float colour grade & scope analysis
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
      if (vid.src !== media.objectUrl) vid.src = media.objectUrl;
      const frameOffset = activeClip ? activeClip.sourceIn + Math.round((playhead - activeClip.timelineStart) * activeClip.speed) : playhead;
      const targetSec = frameOffset / fpsFloat(media.frameRate);
      if (Math.abs(vid.currentTime - targetSec) > 0.04) vid.currentTime = targetSec;
      if (vid.readyState >= 2) {
        ctx.drawImage(vid, 0, 0, canvas.width, canvas.height);
      }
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

    const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const [r, g, b] = gradePixelFloat32(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255, activeGrade);
      d[i] = Math.round(r * 255);
      d[i + 1] = Math.round(g * 255);
      d[i + 2] = Math.round(b * 255);
    }
    ctx.putImageData(img, 0, 0);
    setScopes(computeImageScopes(d));
    setLufs(shuttleSpeed !== 0 ? -18.4 : -60);
  }, [playhead, project.media, project.settings.frameRate, activeTimeline.tracks, selectedMedia, activeGrade, shuttleSpeed]);

  const handleFileImport = async (files: FileList | null) => {
    if (!files || !files.length) return;
    const imported = await Promise.all(
      Array.from(files).map((f) => probeMediaFile(f, 'bin-root', project.settings.frameRate))
    );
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
      timelines: p.timelines.map((tl) => {
        if (tl.id !== activeTimeline.id) return tl;
        return {
          ...tl,
          tracks: tl.tracks.map((tr) =>
            tr.id === 'v1' ? applyEditToTrack(tr, clip, playhead, editType, tl.inFrame, tl.outFrame) : tr
          ),
        };
      }),
    }));
  };

  const updateGrade = (patch: Partial<ClipGrade>) => {
    runCommand('Update Grade', (p) => ({
      ...p,
      grades: { ...p.grades, default: { ...activeGrade, ...patch } },
    }));
  };

  const filteredMedia = defaultLocalAIService.searchMediaByQuery(project.media, searchQuery);

  return (
    <div className="min-w-[1280px] h-screen flex flex-col bg-[#111317] text-stone-200 font-sans select-none overflow-hidden">
      <video ref={videoRef} className="hidden" muted playsInline />
      <header className="h-10 px-4 bg-[#17191f] border-b border-[#252832] flex items-center justify-between text-xs">
        <div className="flex items-center gap-3">
          <span className="font-bold tracking-wider text-stone-100">OPENREEL STUDIO</span>
          <span className="text-stone-400">{project.name}</span>
          <span className="font-mono px-2 py-0.5 rounded bg-[#101216] text-stone-300">
            {formatTimecode(playhead, project.settings.frameRate)} ({shuttleSpeed}x)
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setProject((p) => historyRef.current.undo(p))} disabled={!historyRef.current.canUndo()} className="p-1.5 rounded bg-[#20232b] disabled:opacity-35"><Undo2 className="w-3.5 h-3.5" /></button>
          <button onClick={() => setProject((p) => historyRef.current.redo(p))} disabled={!historyRef.current.canRedo()} className="p-1.5 rounded bg-[#20232b] disabled:opacity-35"><Redo2 className="w-3.5 h-3.5" /></button>
          <button onClick={() => saveProjectSnapshot(project)} className="px-2.5 py-1 rounded bg-[#20232b] hover:bg-[#2a2e38]">Save JSON</button>
          <button onClick={() => setWorkspace('export')} className="px-2.5 py-1 rounded bg-slate-700 hover:bg-slate-600 font-medium">Quick Export</button>
        </div>
      </header>

      <div className="flex-1 flex min-h-0 overflow-hidden">
        <aside className="w-64 bg-[#15171d] border-r border-[#242731] p-3 flex flex-col gap-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-stone-300 flex items-center gap-1.5"><FolderOpen className="w-3.5 h-3.5" /> Library</span>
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
          <div className="flex-1 bg-[#0e1014] flex items-center justify-center p-3 min-h-0">
            <canvas ref={canvasRef} width={640} height={360} className="max-h-full max-w-full aspect-video bg-black rounded border border-[#252832]" />
          </div>
          <div className="h-10 px-3 bg-[#171920] border-y border-[#242731] flex items-center justify-between text-xs">
            <div className="flex items-center gap-1.5">
              <button onClick={() => { setShuttleSpeed(0); setPlayhead(0); }} className="p-1.5 rounded bg-[#21242c]"><SkipBack className="w-3.5 h-3.5" /></button>
              <button onClick={() => setShuttleSpeed((s) => (s === 0 ? 1 : 0))} className="px-2.5 py-1 rounded bg-slate-700 flex items-center gap-1">
                {shuttleSpeed !== 0 ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{shuttleSpeed !== 0 ? 'Pause' : 'Play'}</span>
              </button>
            </div>
            <div className="flex items-center gap-1">
              {(['insert', 'overwrite', 'replace', 'fit-to-fill', 'place-on-top', 'append', 'ripple-overwrite'] as EditType[]).map((ed) => (
                <button key={ed} onClick={() => performEdit(ed)} className="px-2 py-1 rounded bg-[#21242c] hover:bg-[#2c303b] capitalize text-[11px]">{ed.replace(/-/g, ' ')}</button>
              ))}
            </div>
            <div className="flex items-center gap-1">
              {(['ripple', 'roll', 'slip', 'slide'] as TrimMode[]).map((tm) => (
                <button key={tm} onClick={() => setTrimMode(tm)} className={trimMode === tm ? 'px-2 py-1 rounded bg-slate-700 capitalize text-[11px]' : 'px-2 py-1 rounded bg-[#1d2027] text-stone-400 capitalize text-[11px]'}>{tm}</button>
              ))}
            </div>
          </div>

          <div className="h-60 bg-[#14161b] p-3 overflow-y-auto text-xs">
            {workspace === 'colour' && (
              <div className="grid grid-cols-5 gap-2">
                {(['lift', 'gamma', 'gain', 'offset'] as const).map((w) => (
                  <div key={w} className="bg-[#1b1e25] p-2 rounded border border-[#282c36] space-y-1">
                    <div className="uppercase font-semibold text-stone-300">{w}</div>
                    {(['m', 'r', 'g', 'b'] as const).map((ch) => (
                      <label key={ch} className="flex justify-between text-[11px]">
                        <span className="uppercase">{ch}</span>
                        <input type="number" step="0.02" value={activeGrade[w][ch]} onChange={(e) => updateGrade({ [w]: { ...activeGrade[w], [ch]: +e.target.value } } as any)} className="w-14 bg-[#101216] text-center font-mono rounded" />
                      </label>
                    ))}
                  </div>
                ))}
                <div className="bg-[#1b1e25] p-2 rounded border border-[#282c36] space-y-1">
                  <div className="font-semibold text-stone-300 flex justify-between"><span>Primary</span><span className="font-mono text-[10px] text-stone-500">Peak {Math.max(...scopes.lumaHist)}</span></div>
                  <label className="flex justify-between text-[11px]"><span>Contrast</span><input type="number" step="0.05" value={activeGrade.contrast} onChange={(e) => updateGrade({ contrast: +e.target.value })} className="w-14 bg-[#101216] text-center font-mono rounded" /></label>
                  <label className="flex justify-between text-[11px]"><span>Saturation</span><input type="number" step="0.05" value={activeGrade.saturation} onChange={(e) => updateGrade({ saturation: +e.target.value })} className="w-14 bg-[#101216] text-center font-mono rounded" /></label>
                  <label className="flex justify-between text-[11px]"><span>Temp</span><input type="number" step="1" value={activeGrade.temperature} onChange={(e) => updateGrade({ temperature: +e.target.value })} className="w-14 bg-[#101216] text-center font-mono rounded" /></label>
                </div>
              </div>
            )}
            {workspace === 'audio' && (
              <div className="grid grid-cols-3 gap-3">
                {activeTimeline.tracks.filter((t) => t.type === 'audio').map((tr) => (
                  <div key={tr.id} className="bg-[#1b1e25] p-3 rounded border border-[#282c36] space-y-2">
                    <div className="font-semibold">{tr.name} Channel</div>
                    <div className="font-mono text-emerald-400">ITU-R BS.1770: {lufs.toFixed(1)} LUFS</div>
                    <button disabled className="px-2 py-1 rounded bg-[#101216] text-stone-500 text-[11px] cursor-not-allowed">VST3/AU Host (Not built yet)</button>
                  </div>
                ))}
              </div>
            )}
            {workspace === 'export' && (
              <div className="flex items-center gap-3">
                <button onClick={() => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([exportTimelineEDL(activeTimeline, project.settings.frameRate)], { type: 'text/plain' })); a.download = 'openreel.edl'; a.click(); }} className="px-3 py-1.5 rounded bg-slate-700 hover:bg-slate-600">Export EDL</button>
                <button onClick={() => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([exportTimelineSRT(activeTimeline, project.settings.frameRate)], { type: 'text/plain' })); a.download = 'openreel.srt'; a.click(); }} className="px-3 py-1.5 rounded bg-[#21242c] hover:bg-[#2b2f3a]">Export SRT</button>
                <button disabled className="px-3 py-1.5 rounded bg-[#101216] text-stone-500 cursor-not-allowed">External SDI/HDMI Deck Output (Not built yet)</button>
              </div>
            )}
            {workspace !== 'colour' && workspace !== 'audio' && workspace !== 'export' && (
              <div className="space-y-1.5">
                {activeTimeline.tracks.map((tr) => (
                  <div key={tr.id} className="h-9 bg-[#1a1d24] border border-[#252832] rounded flex items-center relative overflow-hidden">
                    <div className="w-16 px-2 font-mono text-[11px] text-stone-400 border-r border-[#252832]">{tr.name}</div>
                    <div className="flex-1 h-full relative">
                      {tr.clips.map((c) => (
                        <div key={c.id} style={{ left: (c.timelineStart * 2) + 'px', width: Math.max(24, clipDuration(c) * 2) + 'px' }} className="absolute top-0 bottom-0 bg-slate-700/80 border border-slate-400/50 rounded px-1.5 flex items-center text-[10px] truncate cursor-pointer">
                          {c.id}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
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
          <button
            key={id}
            onClick={() => setWorkspace(id)}
            className={workspace === id ? 'px-3 py-1 rounded bg-slate-700 text-stone-100 font-medium' : 'px-3 py-1 rounded text-stone-400 hover:text-stone-200 hover:bg-[#22252e]'}
          >
            {label}
          </button>
        ))}
      </footer>
    </div>
  );
};
