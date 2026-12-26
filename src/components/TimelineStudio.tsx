import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera, Download, Film, Magnet, MousePointer2, Pause, Play, Plus,
  Scissors, SkipBack, Sliders, Sparkles, Trash2, Upload, Volume2, X
} from 'lucide-react';
import { useBoardStore } from '../store/useBoardStore';
import {
  buildFilterCss, DEFAULT_GRADE, formatTimecode, renderTimelineWebm,
  type GradeSettings, type MediaAsset, type TimelineClip, type TrackId, type TransitionType
} from '../utils/videoEngine';

const TRACKS: { id: TrackId; name: string; color: string }[] = [
  { id: 'V2', name: 'V2 Overlay', color: 'bg-purple-600/85' },
  { id: 'V1', name: 'V1 Main', color: 'bg-blue-600/85' },
  { id: 'A1', name: 'A1 Audio', color: 'bg-emerald-600/85' },
  { id: 'A2', name: 'A2 SFX', color: 'bg-teal-600/85' },
];

export const TimelineStudio: React.FC = () => {
  const s = useBoardStore();
  const [workspace, setWorkspace] = useState<'edit' | 'color' | 'deliver'>('edit');
  const [tool, setTool] = useState<'select' | 'blade'>('select');
  const [snap, setSnap] = useState(true);
  const [safeGuides, setSafeGuides] = useState(true);
  const [mediaPool, setMediaPool] = useState<MediaAsset[]>([]);
  const [clips, setClips] = useState<TimelineClip[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [playhead, setPlayhead] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [grade, setGrade] = useState<GradeSettings>(DEFAULT_GRADE);
  const [resolution, setResolution] = useState<'720p' | '1080p'>('1080p');
  const [renderPct, setRenderPct] = useState<number | null>(null);
  const [dragState, setDragState] = useState<{ id: string; mode: 'move' | 'trim-l' | 'trim-r'; startX: number; origStart: number; origDur: number } | null>(null);

  const fileInput = useRef<HTMLInputElement | null>(null);
  const trackAreaRef = useRef<HTMLDivElement | null>(null);
  const videoOverlayRef = useRef<HTMLVideoElement | null>(null);
  const audioRefs = useRef<Record<string, HTMLAudioElement | null>>({});

  const totalDur = Math.max(10, Math.ceil(Math.max(0, ...clips.map((c) => c.start + c.duration)) + 2));
  const selectedClip = clips.find((c) => c.id === selectedId) || null;

  useEffect(() => {
    if (!s.videoOpen || mediaPool.length > 0) return;
    const c = document.getElementById('board-canvas') as HTMLCanvasElement | null;
    if (!c) return;
    const src = c.toDataURL('image/png');
    const asset: MediaAsset = { id: crypto.randomUUID(), label: `${s.boardTitle} (Frame 1)`, kind: 'frame', src, defaultDuration: 3 };
    setMediaPool([asset]);
    const firstClip: TimelineClip = {
      id: crypto.randomUUID(), track: 'V1', label: asset.label, kind: 'frame',
      start: 0, duration: 3, inPoint: 0, src, opacity: 1, scale: 1, offsetX: 0, offsetY: 0,
      endScale: 1.04, volume: 1, transitionIn: 'dissolve', transitionDur: 0.4,
    };
    setClips([firstClip]);
    setSelectedId(firstClip.id);
  }, [s.videoOpen, mediaPool.length, s.boardTitle]);

  useEffect(() => {
    if (!playing) return;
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
    const down = (e: KeyboardEvent) => {
      if (!useBoardStore.getState().videoOpen) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT') return;
      if (e.code === 'Space') { e.preventDefault(); setPlaying((p) => !p); }
      else if (e.key.toLowerCase() === 'k') { e.preventDefault(); setPlaying(false); }
      else if (e.key.toLowerCase() === 'l') { e.preventDefault(); setPlaybackRate((r) => (r === 1 ? 2 : 1)); setPlaying(true); }
      else if (e.key.toLowerCase() === 'v') setTool('select');
      else if (e.key.toLowerCase() === 'b') setTool('blade');
      else if (e.key.toLowerCase() === 'n') setSnap((v) => !v);
      else if (e.key === 'ArrowLeft') { e.preventDefault(); setPlayhead((t) => Math.max(0, Number((t - 1 / 24).toFixed(2)))); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); setPlayhead((t) => Math.min(totalDur, Number((t + 1 / 24).toFixed(2)))); }
      else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId) {
        e.preventDefault();
        setClips((prev) => prev.filter((c) => c.id !== selectedId));
        setSelectedId(null);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        setPlaying(false);
        s.set({ videoOpen: false });
      }
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  }, [selectedId, totalDur, s]);

  const updateClip = useCallback((id: string, patch: Partial<TimelineClip>) => {
    setClips((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  }, []);

  const appendAssetToTimeline = (asset: MediaAsset) => {
    const track: TrackId = asset.kind === 'audio' ? 'A1' : asset.kind === 'video' ? 'V2' : 'V1';
    const trackEnd = clips.filter((c) => c.track === track).reduce((m, c) => Math.max(m, c.start + c.duration), 0);
    const next: TimelineClip = {
      id: crypto.randomUUID(), track, label: asset.label, kind: asset.kind,
      start: Number(trackEnd.toFixed(2)), duration: asset.defaultDuration, inPoint: 0,
      src: asset.src, opacity: 1, scale: 1, offsetX: 0, offsetY: 0, endScale: 1,
      volume: 1, transitionIn: 'dissolve', transitionDur: 0.35,
    };
    setClips((prev) => [...prev, next]);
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

  const onImportFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    Array.from(e.target.files || []).forEach((f) => {
      const url = URL.createObjectURL(f);
      const kind = f.type.startsWith('audio/') ? 'audio' : f.type.startsWith('video/') ? 'video' : 'frame';
      const asset: MediaAsset = { id: crypto.randomUUID(), label: f.name.slice(0, 26), kind, src: url, defaultDuration: 4 };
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
      const pxPerSec = area.getBoundingClientRect().width / totalDur;
      const dt = (e.clientX - dragState.startX) / pxPerSec;
      const snapVal = (v: number) => (snap ? Math.round(v * 4) / 4 : Number(v.toFixed(2)));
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
  }, [dragState, totalDur, snap, updateClip]);

  const onClipPointerDown = (clip: TimelineClip, mode: 'move' | 'trim-l' | 'trim-r', e: React.PointerEvent) => {
    e.stopPropagation();
    if (tool === 'blade') {
      const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
      const splitOffset = Math.max(0.25, Math.min(clip.duration - 0.25, ((e.clientX - rect.left) / rect.width) * clip.duration));
      const left: TimelineClip = { ...clip, duration: Number(splitOffset.toFixed(2)) };
      const right: TimelineClip = { ...clip, id: crypto.randomUUID(), start: Number((clip.start + splitOffset).toFixed(2)), duration: Number((clip.duration - splitOffset).toFixed(2)), inPoint: Number((clip.inPoint + splitOffset).toFixed(2)) };
      setClips((prev) => prev.flatMap((c) => (c.id === clip.id ? [left, right] : [c])));
      setSelectedId(right.id);
      return;
    }
    setSelectedId(clip.id);
    setDragState({ id: clip.id, mode, startX: e.clientX, origStart: clip.start, origDur: clip.duration });
  };

  const handleExport = async () => {
    setRenderPct(0);
    const blob = await renderTimelineWebm(clips, grade, totalDur, resolution, setRenderPct);
    const a = document.createElement('a');
    a.download = `timeline-studio-${resolution}-${Date.now()}.webm`;
    a.href = URL.createObjectURL(blob);
    a.click();
    setRenderPct(null);
  };

  if (!s.videoOpen) return null;

  const activeV1 = clips.find((c) => c.track === 'V1' && playhead >= c.start && playhead <= c.start + c.duration);
  const activeV2 = clips.find((c) => c.track === 'V2' && playhead >= c.start && playhead <= c.start + c.duration);
  const activeAudioClips = clips.filter((c) => (c.track === 'A1' || c.track === 'A2') && playhead >= c.start && playhead <= c.start + c.duration);

  const renderLayerStyle = (c: TimelineClip): React.CSSProperties => {
    const localT = playhead - c.start;
    const prog = Math.min(1, Math.max(0, localT / Math.max(0.01, c.duration)));
    const curScale = c.scale + (c.endScale - c.scale) * prog;
    let alpha = c.opacity;
    let tx = c.offsetX;
    if (c.transitionIn !== 'none' && localT < c.transitionDur) {
      const tr = Math.min(1, localT / Math.max(0.05, c.transitionDur));
      if (c.transitionIn === 'dissolve' || c.transitionIn === 'fade-black') alpha *= tr;
      if (c.transitionIn === 'slide-left') tx += (1 - tr) * 180;
    }
    return { opacity: alpha, transform: `translate(${tx}px, ${c.offsetY}px) scale(${curScale})` };
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0d0d10] text-zinc-100 flex flex-col text-xs select-none">
      <div className="flex items-center justify-between px-4 py-2 bg-[#16161b] border-b border-zinc-800">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 font-semibold text-sm">
            <Film size={16} className="text-[#d97757]" />
            <span>Timeline Studio</span>
          </div>
          <span className="px-2.5 py-0.5 rounded-md bg-black/60 border border-zinc-800 font-mono text-[11px] text-amber-400">
            {formatTimecode(playhead)}
          </span>
          <span className="text-[11px] text-zinc-500 font-mono">24 FPS</span>
        </div>

        <div className="flex items-center gap-1 bg-zinc-900 p-1 rounded-xl border border-zinc-800">
          {(['edit', 'color', 'deliver'] as const).map((w) => (
            <button key={w} onClick={() => setWorkspace(w)} className={`px-3.5 py-1 rounded-lg capitalize font-medium transition-colors ${workspace === w ? 'bg-[#d97757] text-white' : 'text-zinc-400 hover:text-white'}`}>
              {w}
            </button>
          ))}
        </div>

        <button onClick={() => { setPlaying(false); s.set({ videoOpen: false }); }} className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800">
          <X size={16} />
        </button>
      </div>

      <div className="flex-1 flex min-h-0">
        <div className="w-60 bg-[#141418] border-r border-zinc-800 flex flex-col">
          <div className="p-2.5 border-b border-zinc-800 flex items-center justify-between">
            <span className="font-semibold text-[11px] uppercase tracking-wider text-zinc-400">Media Pool</span>
            <div className="flex items-center gap-1">
              <button onClick={captureBoardFrame} title="Capture Whiteboard Frame" className="p-1.5 rounded-lg bg-zinc-800 hover:bg-[#d97757] text-white"><Camera size={13} /></button>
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
                <button onClick={() => appendAssetToTimeline(m)} title="Append to Timeline" className="p-1.5 rounded-lg bg-zinc-800 group-hover:bg-[#d97757] text-white shrink-0">
                  <Plus size={12} />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="flex-1 flex flex-col items-center justify-center p-4 bg-[#09090b] relative">
          <div className="relative w-full max-w-2xl aspect-video bg-black rounded-xl overflow-hidden border border-zinc-800 shadow-2xl flex items-center justify-center" style={{ filter: buildFilterCss(grade) }}>
            {activeV1 && (
              activeV1.kind === 'video'
                ? <video src={activeV1.src} style={renderLayerStyle(activeV1)} className="absolute inset-0 w-full h-full object-contain" muted />
                : <img src={activeV1.src} alt="" style={renderLayerStyle(activeV1)} className="absolute inset-0 w-full h-full object-contain" />
            )}
            {activeV2 && (
              activeV2.kind === 'video'
                ? <video ref={videoOverlayRef} src={activeV2.src} style={renderLayerStyle(activeV2)} className="absolute inset-0 w-full h-full object-contain" muted />
                : <img src={activeV2.src} alt="" style={renderLayerStyle(activeV2)} className="absolute inset-0 w-full h-full object-contain" />
            )}
            {!activeV1 && !activeV2 && <span className="text-zinc-600">No active video clip at playhead</span>}
            {grade.vignette > 0 && <div className="pointer-events-none absolute inset-0" style={{ boxShadow: `inset 0 0 ${grade.vignette * 2.2}px rgba(0,0,0,0.88)` }} />}
            {safeGuides && <div className="pointer-events-none absolute inset-[6%] border border-dashed border-white/15 rounded-sm" />}
          </div>
          {activeAudioClips.map((ac) => (
            <audio key={ac.id} ref={(el) => { audioRefs.current[ac.id] = el; }} src={ac.src} />
          ))}

          <div className="mt-3 flex flex-wrap items-center gap-1.5 bg-[#16161b] px-3 py-1.5 rounded-xl border border-zinc-800">
            <button onClick={() => { setPlaying(false); setPlayhead(0); setPlaybackRate(1); }} title="Jump to Start" className="p-1.5 rounded-lg hover:bg-zinc-800"><SkipBack size={14} /></button>
            <button onClick={() => { setPlaybackRate(1); setPlaying(!playing); }} title="Play / Pause (Space)" className="p-1.5 rounded-lg bg-[#d97757] text-white">{playing ? <Pause size={14} /> : <Play size={14} />}</button>
            <div className="h-4 w-px bg-zinc-800 mx-1" />
            <button onClick={() => setTool('select')} title="Selection Mode (V)" className={`p-1.5 rounded-lg ${tool === 'select' ? 'bg-blue-600 text-white' : 'text-zinc-400 hover:text-white'}`}><MousePointer2 size={14} /></button>
            <button onClick={() => setTool('blade')} title="Razor Blade Split (B)" className={`p-1.5 rounded-lg ${tool === 'blade' ? 'bg-amber-500 text-black' : 'text-zinc-400 hover:text-white'}`}><Scissors size={14} /></button>
            <button onClick={() => setSnap(!snap)} title="Magnetic Snap (N)" className={`p-1.5 rounded-lg ${snap ? 'text-amber-400 bg-zinc-800' : 'text-zinc-500'}`}><Magnet size={14} /></button>
            <button onClick={() => setSafeGuides(!safeGuides)} className={`px-2 py-1 rounded-lg text-[10px] font-mono ${safeGuides ? 'bg-zinc-800 text-zinc-200' : 'text-zinc-500'}`}>SAFE</button>
            {selectedClip && (
              <button onClick={() => { setClips((p) => p.filter((c) => c.id !== selectedClip.id)); setSelectedId(null); }} title="Delete Clip (Del)" className="p-1.5 rounded-lg text-red-400 hover:bg-red-500/15"><Trash2 size={14} /></button>
            )}
          </div>
        </div>

        <div className="w-72 bg-[#141418] border-l border-zinc-800 p-3.5 overflow-y-auto space-y-3.5">
          {workspace === 'edit' && (
            selectedClip ? (
              <>
                <div className="flex items-center gap-1.5 font-semibold text-zinc-200"><Sliders size={14} className="text-[#d97757]" /><span>Clip Inspector</span></div>
                <input value={selectedClip.label} onChange={(e) => updateClip(selectedClip.id, { label: e.target.value })} className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 outline-none" />
                <div className="grid grid-cols-2 gap-2">
                  <label><span className="text-[10px] text-zinc-400">Start (s)</span><input type="number" step={0.1} min={0} value={selectedClip.start} onChange={(e) => updateClip(selectedClip.id, { start: Math.max(0, Number(e.target.value)) })} className="w-full mt-1 px-2 py-1 rounded bg-zinc-900 border border-zinc-800 font-mono" /></label>
                  <label><span className="text-[10px] text-zinc-400">Duration (s)</span><input type="number" step={0.1} min={0.25} value={selectedClip.duration} onChange={(e) => updateClip(selectedClip.id, { duration: Math.max(0.25, Number(e.target.value)) })} className="w-full mt-1 px-2 py-1 rounded bg-zinc-900 border border-zinc-800 font-mono" /></label>
                </div>
                {selectedClip.kind !== 'audio' ? (
                  <>
                    <label className="block"><div className="flex justify-between text-zinc-400"><span>Start Scale</span><span className="font-mono">{selectedClip.scale.toFixed(2)}x</span></div><input type="range" min={0.4} max={2} step={0.02} value={selectedClip.scale} onChange={(e) => updateClip(selectedClip.id, { scale: Number(e.target.value) })} className="w-full accent-[#d97757]" /></label>
                    <label className="block"><div className="flex justify-between text-zinc-400"><span>End Scale (Keyframe)</span><span className="font-mono">{selectedClip.endScale.toFixed(2)}x</span></div><input type="range" min={0.4} max={2} step={0.02} value={selectedClip.endScale} onChange={(e) => updateClip(selectedClip.id, { endScale: Number(e.target.value) })} className="w-full accent-[#d97757]" /></label>
                    <label className="block"><div className="flex justify-between text-zinc-400"><span>Opacity</span><span className="font-mono">{Math.round(selectedClip.opacity * 100)}%</span></div><input type="range" min={0} max={1} step={0.05} value={selectedClip.opacity} onChange={(e) => updateClip(selectedClip.id, { opacity: Number(e.target.value) })} className="w-full accent-[#d97757]" /></label>
                    <label className="block"><span className="text-[10px] text-zinc-400">Transition In</span>
                      <select value={selectedClip.transitionIn} onChange={(e) => updateClip(selectedClip.id, { transitionIn: e.target.value as TransitionType })} className="w-full mt-1 px-2 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 outline-none">
                        <option value="none">None (Hard Cut)</option>
                        <option value="dissolve">Cross Dissolve</option>
                        <option value="fade-black">Fade from Black</option>
                        <option value="slide-left">Slide Left</option>
                      </select>
                    </label>
                  </>
                ) : (
                  <label className="block"><div className="flex justify-between text-zinc-400"><span className="flex items-center gap-1"><Volume2 size={12} /> Gain</span><span className="font-mono">{Math.round(selectedClip.volume * 100)}%</span></div><input type="range" min={0} max={1.5} step={0.05} value={selectedClip.volume} onChange={(e) => updateClip(selectedClip.id, { volume: Number(e.target.value) })} className="w-full accent-[#d97757]" /></label>
                )}
              </>
            ) : (
              <div className="text-zinc-500 leading-relaxed">Select any clip on the timeline to inspect transforms, keyframes, transitions, or audio levels.</div>
            )
          )}

          {workspace === 'color' && (
            <>
              <div className="flex items-center gap-1.5 font-semibold text-zinc-200"><Sparkles size={14} className="text-[#d97757]" /><span>Color Grading</span></div>
              {([
                ['Exposure', 'exposure', 40, 180],
                ['Contrast', 'contrast', 50, 180],
                ['Saturation', 'saturation', 0, 200],
                ['Temperature', 'temperature', -50, 50],
                ['Vignette', 'vignette', 0, 60],
              ] as const).map(([lbl, k, min, max]) => (
                <label key={k} className="block space-y-1">
                  <div className="flex justify-between text-zinc-400"><span>{lbl}</span><span className="font-mono">{grade[k]}</span></div>
                  <input type="range" min={min} max={max} value={grade[k]} onChange={(e) => setGrade({ ...grade, [k]: Number(e.target.value) })} className="w-full accent-[#d97757]" />
                </label>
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
              <p className="text-zinc-400 leading-relaxed">Renders all video tracks, animated scale keyframes, transitions, and color grading into a 24fps WebM master ({totalDur}s).</p>
              <button onClick={handleExport} disabled={renderPct !== null || !clips.length} className="w-full py-2.5 rounded-xl bg-[#d97757] text-white font-semibold flex items-center justify-center gap-1.5 disabled:opacity-40">
                <Download size={14} /> {renderPct !== null ? `Rendering ${renderPct}%...` : `Export ${resolution} .webm`}
              </button>
            </>
          )}
        </div>
      </div>

      <div className="h-52 bg-[#141418] border-t border-zinc-800 flex flex-col">
        <div
          onPointerDown={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            const rel = Math.max(0, Math.min(1, (e.clientX - r.left - 80) / Math.max(1, r.width - 80)));
            setPlayhead(Number((rel * totalDur).toFixed(2)));
          }}
          className="h-6 bg-[#1a1a20] border-b border-zinc-800 flex items-center cursor-ew-resize relative"
        >
          <div className="w-20 shrink-0 px-2 font-mono text-[10px] text-zinc-500">RULER</div>
          <div className="flex-1 flex justify-between px-2 font-mono text-[10px] text-zinc-500">
            {Array.from({ length: 6 }, (_, i) => <span key={i}>{((totalDur / 5) * i).toFixed(1)}s</span>)}
          </div>
        </div>

        <div ref={trackAreaRef} className="flex-1 relative overflow-y-auto divide-y divide-zinc-800/80">
          <div style={{ left: `calc(80px + ${(playhead / totalDur) * 100}% * ((100% - 80px) / 100%))` }} className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-red-500 z-20" />
          {TRACKS.map((trk) => (
            <div key={trk.id} className="flex items-center h-11">
              <div className="w-20 shrink-0 h-full bg-[#19191f] border-r border-zinc-800 px-2 flex items-center font-mono text-[11px] font-semibold text-zinc-400">
                {trk.name}
              </div>
              <div className="relative flex-1 h-full bg-[#101014] p-1">
                {clips.filter((c) => c.track === trk.id).map((cl) => (
                  <div
                    key={cl.id}
                    onPointerDown={(e) => onClipPointerDown(cl, 'move', e)}
                    style={{ left: `${(cl.start / totalDur) * 100}%`, width: `${Math.max(2.5, (cl.duration / totalDur) * 100)}%` }}
                    className={`group absolute top-1 bottom-1 rounded-md px-2 flex items-center justify-between overflow-hidden border ${selectedId === cl.id ? 'border-amber-400 ring-1 ring-amber-400' : 'border-white/15'} ${trk.color} ${tool === 'blade' ? 'cursor-crosshair' : 'cursor-grab'}`}
                  >
                    <div onPointerDown={(e) => onClipPointerDown(cl, 'trim-l', e)} className="w-1.5 h-full cursor-ew-resize bg-white/0 hover:bg-white/40 -ml-2 mr-1 shrink-0" />
                    <span className="truncate font-medium">{cl.label}</span>
                    <span className="text-[10px] font-mono opacity-75 ml-1">{cl.duration}s</span>
                    <div onPointerDown={(e) => onClipPointerDown(cl, 'trim-r', e)} className="w-1.5 h-full cursor-ew-resize bg-white/0 hover:bg-white/40 -mr-2 ml-1 shrink-0" />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      <input ref={fileInput} type="file" accept="video/*,audio/*,image/*" multiple onChange={onImportFiles} className="hidden" />
    </div>
  );
};
