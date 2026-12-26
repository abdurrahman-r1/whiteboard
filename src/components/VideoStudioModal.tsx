import React, { useEffect, useRef, useState } from 'react';
import { Camera, Download, Film, Pause, Play, Scissors, SkipBack, Trash2, Upload, X } from 'lucide-react';
import { useBoardStore } from '../store/useBoardStore';

interface Clip {
  id: string;
  track: 'V1' | 'V2' | 'A1';
  label: string;
  start: number;
  duration: number;
  src?: string;
  kind: 'frame' | 'video' | 'audio';
}

export const VideoStudioModal: React.FC = () => {
  const s = useBoardStore();
  const [tab, setTab] = useState<'edit' | 'color' | 'deliver'>('edit');
  const [clips, setClips] = useState<Clip[]>([]);
  const [selectedClipId, setSelectedClipId] = useState<string | null>(null);
  const [razorMode, setRazorMode] = useState(false);
  const [playhead, setPlayhead] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [rendering, setRendering] = useState(false);
  const [grade, setGrade] = useState({ exposure: 100, contrast: 100, saturation: 100, temp: 0, vignette: 15 });
  const mediaInput = useRef<HTMLInputElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const totalDur = Math.max(8, ...clips.map((c) => c.start + c.duration));

  useEffect(() => {
    if (!s.videoOpen || clips.length > 0) return;
    const c = document.getElementById('board-canvas') as HTMLCanvasElement | null;
    if (!c) return;
    setClips([{ id: crypto.randomUUID(), track: 'V1', label: 'Board Keyframe 1', start: 0, duration: 3, src: c.toDataURL('image/png'), kind: 'frame' }]);
  }, [s.videoOpen, clips.length]);

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => {
      setPlayhead((t) => {
        if (t + 0.05 >= totalDur) { setPlaying(false); return 0; }
        return Number((t + 0.05).toFixed(2));
      });
    }, 50);
    return () => clearInterval(id);
  }, [playing, totalDur]);

  if (!s.videoOpen) return null;

  const fmtTimecode = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const secs = Math.floor(sec % 60);
    const frames = Math.floor((sec % 1) * 24);
    return `00:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}:${String(frames).padStart(2, '0')}`;
  };

  const captureBoardKeyframe = () => {
    const c = document.getElementById('board-canvas') as HTMLCanvasElement | null;
    if (!c) return;
    const v1End = clips.filter((cl) => cl.track === 'V1').reduce((m, cl) => Math.max(m, cl.start + cl.duration), 0);
    setClips((prev) => [...prev, { id: crypto.randomUUID(), track: 'V1', label: `Board Frame ${prev.filter((p) => p.track === 'V1').length + 1}`, start: v1End, duration: 2.5, src: c.toDataURL('image/png'), kind: 'frame' }]);
  };

  const onImportMedia = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const url = URL.createObjectURL(f);
    const isAudio = f.type.startsWith('audio/');
    const track = isAudio ? 'A1' : 'V2';
    const end = clips.filter((cl) => cl.track === track).reduce((m, cl) => Math.max(m, cl.start + cl.duration), 0);
    setClips((prev) => [...prev, { id: crypto.randomUUID(), track, label: f.name.slice(0, 22), start: end, duration: 4, src: url, kind: isAudio ? 'audio' : 'video' }]);
    e.target.value = '';
  };

  const handleClipClick = (clip: Clip, e: React.MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (razorMode) {
      const rect = e.currentTarget.getBoundingClientRect();
      const splitOffset = Math.max(0.3, Math.min(clip.duration - 0.3, ((e.clientX - rect.left) / rect.width) * clip.duration));
      const left: Clip = { ...clip, duration: Number(splitOffset.toFixed(2)) };
      const right: Clip = { ...clip, id: crypto.randomUUID(), start: Number((clip.start + splitOffset).toFixed(2)), duration: Number((clip.duration - splitOffset).toFixed(2)) };
      setClips((prev) => prev.flatMap((c) => (c.id === clip.id ? [left, right] : [c])));
      setRazorMode(false);
    } else {
      setSelectedClipId(clip.id);
    }
  };

  const renderExportWebm = async () => {
    const outCanvas = document.createElement('canvas');
    outCanvas.width = 1280;
    outCanvas.height = 720;
    const ctx = outCanvas.getContext('2d');
    if (!ctx) return;
    setRendering(true);
    const stream = outCanvas.captureStream(24);
    const rec = new MediaRecorder(stream, { mimeType: 'video/webm' });
    const chunks: BlobPart[] = [];
    rec.ondataavailable = (ev) => { if (ev.data.size) chunks.push(ev.data); };
    rec.onstop = () => {
      const a = document.createElement('a');
      a.download = `whiteboard-cut-${Date.now()}.webm`;
      a.href = URL.createObjectURL(new Blob(chunks, { type: 'video/webm' }));
      a.click();
      setRendering(false);
    };
    rec.start();
    const imgMap = new Map<string, HTMLImageElement>();
    for (const cl of clips) {
      if (cl.kind === 'frame' && cl.src) {
        const im = new Image();
        im.src = cl.src;
        await im.decode().catch(() => {});
        imgMap.set(cl.id, im);
      }
    }
    for (let t = 0; t <= totalDur; t += 1 / 12) {
      ctx.fillStyle = '#121214';
      ctx.fillRect(0, 0, 1280, 720);
      ctx.filter = `brightness(${grade.exposure}%) contrast(${grade.contrast}%) saturate(${grade.saturation}%) sepia(${Math.max(0, grade.temp)}%)`;
      const activeV1 = clips.find((c) => c.track === 'V1' && t >= c.start && t <= c.start + c.duration);
      if (activeV1 && imgMap.has(activeV1.id)) ctx.drawImage(imgMap.get(activeV1.id)!, 0, 0, 1280, 720);
      ctx.filter = 'none';
      await new Promise((r) => setTimeout(r, 40));
    }
    rec.stop();
  };

  const activeV1 = clips.find((c) => c.track === 'V1' && playhead >= c.start && playhead <= c.start + c.duration);
  const activeV2 = clips.find((c) => c.track === 'V2' && playhead >= c.start && playhead <= c.start + c.duration);
  const activeA1 = clips.find((c) => c.track === 'A1' && playhead >= c.start && playhead <= c.start + c.duration);
  const filterCss = `brightness(${grade.exposure}%) contrast(${grade.contrast}%) saturate(${grade.saturation}%) sepia(${Math.max(0, grade.temp)}%) hue-rotate(${Math.min(0, grade.temp)}deg)`;

  return (
    <div className="fixed inset-0 z-50 bg-[#121215]/95 backdrop-blur-xl text-zinc-100 flex flex-col text-xs select-none">
      <div className="flex items-center justify-between px-4 py-2.5 bg-[#19191e] border-b border-zinc-800">
        <div className="flex items-center gap-2.5 font-semibold">
          <Film size={16} className="text-[#d97757]" />
          <span>Resolve Canvas Studio</span>
          <span className="px-2 py-0.5 rounded bg-zinc-800 font-mono text-[11px] text-amber-400">{fmtTimecode(playhead)}</span>
        </div>
        <div className="flex items-center gap-1 bg-zinc-900 p-1 rounded-xl border border-zinc-800">
          {(['edit', 'color', 'deliver'] as const).map((t) => (
            <button key={t} onClick={() => setTab(t)} className={`px-3 py-1 rounded-lg capitalize font-medium ${tab === t ? 'bg-[#d97757] text-white' : 'text-zinc-400 hover:text-white'}`}>
              {t}
            </button>
          ))}
        </div>
        <button onClick={() => { setPlaying(false); s.set({ videoOpen: false }); }} className="p-1.5 rounded-lg text-zinc-400 hover:text-white">
          <X size={16} />
        </button>
      </div>

      <div className="flex-1 flex min-h-0">
        <div className="flex-1 flex flex-col items-center justify-center p-4 bg-[#0d0d10] relative">
          <div className="relative w-full max-w-2xl aspect-video bg-black rounded-xl overflow-hidden border border-zinc-800 shadow-2xl flex items-center justify-center" style={{ filter: filterCss }}>
            {activeV1?.src && <img src={activeV1.src} alt="" className="w-full h-full object-contain" />}
            {activeV2?.src && <video ref={videoRef} src={activeV2.src} className="absolute inset-0 w-full h-full object-contain opacity-90" muted />}
            {!activeV1 && !activeV2 && <span className="text-zinc-500">No clip at playhead — capture a board frame or import video</span>}
            {grade.vignette > 0 && <div className="pointer-events-none absolute inset-0" style={{ boxShadow: `inset 0 0 ${grade.vignette * 2}px rgba(0,0,0,0.85)` }} />}
          </div>
          {activeA1?.src && <audio ref={audioRef} src={activeA1.src} />}

          <div className="mt-3 flex items-center gap-2 bg-[#19191e] px-3 py-1.5 rounded-xl border border-zinc-800">
            <button onClick={() => { setPlaying(false); setPlayhead(0); }} className="p-1.5 rounded-lg hover:bg-zinc-800"><SkipBack size={14} /></button>
            <button onClick={() => setPlaying(!playing)} className="p-1.5 rounded-lg bg-[#d97757] text-white">{playing ? <Pause size={14} /> : <Play size={14} />}</button>
            <button onClick={captureBoardKeyframe} className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700"><Camera size={13} /> Capture Board Frame</button>
            <button onClick={() => mediaInput.current?.click()} className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700"><Upload size={13} /> Import Video/Audio</button>
            <button onClick={() => setRazorMode(!razorMode)} className={`flex items-center gap-1 px-2.5 py-1 rounded-lg ${razorMode ? 'bg-amber-500 text-black font-semibold' : 'bg-zinc-800 hover:bg-zinc-700'}`}><Scissors size={13} /> Blade</button>
            {selectedClipId && (
              <button onClick={() => { setClips((p) => p.filter((c) => c.id !== selectedClipId)); setSelectedClipId(null); }} className="p-1.5 rounded-lg text-red-400 hover:bg-red-500/20"><Trash2 size={14} /></button>
            )}
          </div>
        </div>

        {tab === 'color' && (
          <div className="w-72 bg-[#19191e] border-l border-zinc-800 p-4 space-y-3 overflow-y-auto">
            <div className="font-semibold text-zinc-200">Color Wheels & Grading</div>
            {([
              ['Exposure', 'exposure', 40, 180],
              ['Contrast', 'contrast', 50, 180],
              ['Saturation', 'saturation', 0, 200],
              ['Temperature', 'temp', -50, 50],
              ['Vignette', 'vignette', 0, 60],
            ] as const).map(([lbl, k, min, max]) => (
              <label key={k} className="block space-y-1">
                <div className="flex justify-between text-zinc-400"><span>{lbl}</span><span className="font-mono">{grade[k]}</span></div>
                <input type="range" min={min} max={max} value={grade[k]} onChange={(e) => setGrade({ ...grade, [k]: Number(e.target.value) })} className="w-full accent-[#d97757]" />
              </label>
            ))}
            <button onClick={() => setGrade({ exposure: 100, contrast: 100, saturation: 100, temp: 0, vignette: 15 })} className="w-full py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300">Reset Grade</button>
          </div>
        )}

        {tab === 'deliver' && (
          <div className="w-72 bg-[#19191e] border-l border-zinc-800 p-4 space-y-3">
            <div className="font-semibold text-zinc-200">Deliver / Render Queue</div>
            <p className="text-zinc-400 leading-relaxed">Exports your graded multi-track timeline ({totalDur.toFixed(1)}s) as a 1280×720 HD WebM video file.</p>
            <button onClick={renderExportWebm} disabled={rendering || !clips.length} className="w-full py-2.5 rounded-xl bg-[#d97757] text-white font-semibold flex items-center justify-center gap-1.5 disabled:opacity-40">
              <Download size={14} /> {rendering ? 'Rendering Timeline...' : 'Render & Download .webm'}
            </button>
          </div>
        )}
      </div>

      <div className="h-44 bg-[#16161b] border-t border-zinc-800 flex flex-col">
        <div onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); setPlayhead(Number((((e.clientX - r.left) / r.width) * totalDur).toFixed(2))); }} className="h-6 bg-[#1e1e24] border-b border-zinc-800 relative cursor-ew-resize flex items-center px-2 text-[10px] font-mono text-zinc-400">
          <span>Timeline Scrub Ruler (0s — {totalDur}s)</span>
          <div style={{ left: `${(playhead / totalDur) * 100}%` }} className="absolute top-0 bottom-0 w-0.5 bg-red-500 z-20" />
        </div>
        <div className="flex-1 relative overflow-y-auto divide-y divide-zinc-800/80">
          <div style={{ left: `calc(56px + ${(playhead / totalDur) * 100}% * 0.92)` }} className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-red-500 z-20" />
          {(['V1', 'V2', 'A1'] as const).map((trk) => (
            <div key={trk} className="flex items-center h-12">
              <div className="w-14 shrink-0 h-full bg-[#1c1c22] border-r border-zinc-800 flex items-center justify-center font-mono font-semibold text-zinc-400">{trk}</div>
              <div className="relative flex-1 h-full bg-[#121216] p-1">
                {clips.filter((c) => c.track === trk).map((cl) => (
                  <div
                    key={cl.id}
                    onClick={(e) => handleClipClick(cl, e)}
                    style={{ left: `${(cl.start / totalDur) * 100}%`, width: `${Math.max(4, (cl.duration / totalDur) * 100)}%` }}
                    className={`absolute top-1.5 bottom-1.5 rounded-md px-2 flex items-center justify-between overflow-hidden border ${selectedClipId === cl.id ? 'border-amber-400 ring-1 ring-amber-400' : 'border-white/15'} ${trk === 'A1' ? 'bg-emerald-700/80' : trk === 'V2' ? 'bg-purple-700/80' : 'bg-blue-600/80'} ${razorMode ? 'cursor-crosshair' : 'cursor-pointer'}`}
                  >
                    <span className="truncate font-medium">{cl.label}</span>
                    <span className="text-[10px] font-mono opacity-75">{cl.duration}s</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
      <input ref={mediaInput} type="file" accept="video/*,audio/*" onChange={onImportMedia} className="hidden" />
    </div>
  );
};
