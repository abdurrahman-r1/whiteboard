import { INITIAL_RESOLVE_GRADE, applyResolveGradeToCanvas, type ResolveGradeState } from "../utils/resolveColorMath";
import { ResolveColorPage } from "./ResolveColorPage";
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Video, Mic, Square, Link2, Unlink, Play, Pause, SkipBack } from 'lucide-react';
import { applyChromaKey, extractVideoFilmstrip } from '../utils/studioFeatures';

export interface ProClip {
  id: string;
  track: 'V2' | 'V1' | 'A1' | 'A2';
  name: string;
  src?: string;
  start: number;
  duration: number;
  mediaOffset: number;
  linkedClipId?: string;
  filmstrip?: string[];
  chromaKey?: { enabled: boolean; color: string; threshold: number };
  audio?: { pan: number; pitch: number; eqLow: number; eqMid: number; eqHigh: number; gain: number };
}

export const TimelineStudioPro: React.FC<{
  clips: ProClip[];
  onUpdateClips: (clips: ProClip[]) => void;
  currentTime: number;
  onSeek: (t: number) => void;
}> = ({ clips, onUpdateClips, currentTime, onSeek }) => {
  const [leftWidth, setLeftWidth] = useState(240);
  const [rightWidth, setRightWidth] = useState(280);
  const [timelineHeight, setTimelineHeight] = useState(260);
  const draggingPane = useRef<'left' | 'right' | 'bottom' | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(clips[0]?.id ?? null);
  const [activeTool, setActiveTool] = useState<'select' | 'slip' | 'slide'>('select');
  const [playing, setPlaying] = useState(false);
  const [colorPageOpen, setColorPageOpen] = useState(true);
  const [resolveGrade, setResolveGrade] = useState<ResolveGradeState>(INITIAL_RESOLVE_GRADE);
  const [histogram, setHistogram] = useState<number[]>(new Array(64).fill(0));
  const [isRecordingScreen, setIsRecordingScreen] = useState(false);
  const [isRecordingMic, setIsRecordingMic] = useState(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const monitorCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const selectedClip = clips.find((c) => c.id === selectedId) || null;

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      onSeek(+(currentTime + dt).toFixed(3));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, currentTime, onSeek]);

  useEffect(() => {
    const canvas = monitorCanvasRef.current;
    const vid = videoElRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#0d0e11';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const activeVideo = clips.find(
      (c) => (c.track === 'V1' || c.track === 'V2') && c.src && currentTime >= c.start && currentTime <= c.start + c.duration
    );
    if (activeVideo && vid) {
      if (vid.src !== activeVideo.src) vid.src = activeVideo.src!;
      const targetT = Math.max(0, currentTime - activeVideo.start + activeVideo.mediaOffset);
      if (Math.abs(vid.currentTime - targetT) > 0.15) vid.currentTime = targetT;
      if (vid.readyState >= 2) {
        ctx.drawImage(vid, 0, 0, canvas.width, canvas.height);
        if (activeVideo.chromaKey?.enabled) {
          applyChromaKey(ctx, canvas.width, canvas.height, activeVideo.chromaKey.color, activeVideo.chromaKey.threshold);
        }
      }
    } else {
      ctx.fillStyle = '#78716c';
      ctx.font = '13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Program Monitor • ' + currentTime.toFixed(2) + 's', canvas.width / 2, canvas.height / 2);
    }
      const nextHist = applyResolveGradeToCanvas(ctx, canvas.width, canvas.height, resolveGrade);
    setHistogram(nextHist);
  }, [clips, currentTime, resolveGrade]);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (draggingPane.current === 'left') setLeftWidth(Math.max(180, Math.min(420, e.clientX)));
      if (draggingPane.current === 'right') setRightWidth(Math.max(210, Math.min(440, window.innerWidth - e.clientX)));
      if (draggingPane.current === 'bottom') setTimelineHeight(Math.max(180, Math.min(480, window.innerHeight - e.clientY)));
    };
    const onUp = () => { draggingPane.current = null; };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => { window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp); };
  }, []);

  const startCapture = async (mode: 'screen' | 'mic') => {
    try {
      const stream = mode === 'screen'
        ? await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true })
        : await navigator.mediaDevices.getUserMedia({ audio: true });
      const chunks: BlobPart[] = [];
      const rec = new MediaRecorder(stream);
      recorderRef.current = rec;
      mode === 'screen' ? setIsRecordingScreen(true) : setIsRecordingMic(true);
      rec.ondataavailable = (ev) => { if (ev.data.size > 0) chunks.push(ev.data); };
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const url = URL.createObjectURL(new Blob(chunks, { type: mode === 'screen' ? 'video/webm' : 'audio/webm' }));
        const filmstrip = mode === 'screen' ? await extractVideoFilmstrip(url, 8) : undefined;
        const newClip: ProClip = {
          id: 'clip-' + Date.now(),
          track: mode === 'screen' ? 'V1' : 'A1',
          name: mode === 'screen' ? 'Screen Capture' : 'Voiceover Take',
          src: url,
          start: currentTime,
          duration: 8,
          mediaOffset: 0,
          filmstrip,
          chromaKey: { enabled: false, color: '#00ff00', threshold: 0.25 },
          audio: { pan: 0, pitch: 1, eqLow: 0, eqMid: 0, eqHigh: 0, gain: 1 },
        };
        onUpdateClips([...clips, newClip]);
        setSelectedId(newClip.id);
        setIsRecordingScreen(false);
        setIsRecordingMic(false);
      };
      rec.start();
    } catch {
      setIsRecordingScreen(false);
      setIsRecordingMic(false);
    }
  };

  const toggleLinkClip = useCallback(() => {
    if (!selectedClip) return;
    const partner = clips.find((c) => c.id !== selectedClip.id && Math.abs(c.start - selectedClip.start) < 0.25);
    if (!partner) return;
    const isLinked = selectedClip.linkedClipId === partner.id;
    onUpdateClips(clips.map((c) => {
      if (c.id === selectedClip.id) return { ...c, linkedClipId: isLinked ? undefined : partner.id };
      if (c.id === partner.id) return { ...c, linkedClipId: isLinked ? undefined : selectedClip.id };
      return c;
    }));
  }, [clips, selectedClip, onUpdateClips]);

  const updateSelected = (patch: Partial<ProClip>) => {
    if (!selectedClip) return;
    onUpdateClips(clips.map((c) => (c.id === selectedClip.id ? { ...c, ...patch } : c)));
  };

  const handleSlipSlideDrag = (clip: ProClip, deltaSec: number) => {
    if (activeTool === 'slip') updateSelected({ mediaOffset: Math.max(0, clip.mediaOffset + deltaSec) });
    else if (activeTool === 'slide') {
      const nextStart = Math.max(0, clip.start + deltaSec);
      onUpdateClips(clips.map((c) => (c.id === clip.id || c.id === clip.linkedClipId ? { ...c, start: nextStart } : c)));
    }
  };

  return (
    <div className="flex flex-col h-full w-full bg-[#121316] text-stone-200 select-none font-sans">
      <video ref={videoElRef} className="hidden" muted playsInline />
      <div className="h-10 px-3 bg-[#181a1f] border-b border-[#262932] flex items-center justify-between text-xs">
        <div className="flex items-center gap-2">
          <span className="font-semibold tracking-wide text-stone-300">TIMELINE STUDIO PRO</span>
          <button onClick={() => (isRecordingScreen ? recorderRef.current?.stop() : startCapture('screen'))} className="px-2.5 py-1 rounded bg-[#22252d] hover:bg-[#2a2e38] text-stone-300 border border-[#313642] flex items-center gap-1.5">
            {isRecordingScreen ? <Square className="w-3 h-3 text-rose-400" /> : <Video className="w-3 h-3 text-slate-400" />}
            <span>{isRecordingScreen ? 'Stop Screen' : 'Rec Screen'}</span>
          </button>
          <button onClick={() => (isRecordingMic ? recorderRef.current?.stop() : startCapture('mic'))} className="px-2.5 py-1 rounded bg-[#22252d] hover:bg-[#2a2e38] text-stone-300 border border-[#313642] flex items-center gap-1.5">
            {isRecordingMic ? <Square className="w-3 h-3 text-rose-400" /> : <Mic className="w-3 h-3 text-amber-400/80" />}
            <span>{isRecordingMic ? 'Stop Mic' : 'Voiceover'}</span>
          </button>
        </div>
        <div className="flex items-center gap-1.5">
          <button onClick={() => { setPlaying(false); onSeek(0); }} className="p-1.5 rounded bg-[#1d2026] border border-[#2a2e38] text-stone-300"><SkipBack className="w-3.5 h-3.5" /></button>
          <button onClick={() => setPlaying((p) => !p)} className="px-2.5 py-1 rounded bg-slate-700/80 border border-slate-500 text-stone-100 flex items-center gap-1">
            {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{playing ? 'Pause' : 'Play'}</span>
          </button>
          <button onClick={() => setColorPageOpen((v) => !v)} className={colorPageOpen ? "px-2.5 py-1 rounded bg-amber-600/25 border border-amber-500/50 text-amber-200 font-medium" : "px-2.5 py-1 rounded bg-[#1d2026] border border-[#2a2e38] text-stone-300"}>Color Wheels</button>
          {(['select', 'slip', 'slide'] as const).map((t) => (
            <button key={t} onClick={() => setActiveTool(t)} className={activeTool === t ? 'px-2 py-1 rounded capitalize border text-[11px] bg-slate-700/70 border-slate-500 text-stone-100' : 'px-2 py-1 rounded capitalize border text-[11px] bg-[#1d2026] border-[#2a2e38] text-stone-400'}>
              {t}
            </button>
          ))}
          <button onClick={toggleLinkClip} className="px-2 py-1 rounded bg-[#1d2026] border border-[#2a2e38] text-stone-300 flex items-center gap-1">
            {selectedClip?.linkedClipId ? <Unlink className="w-3 h-3" /> : <Link2 className="w-3 h-3" />}
            <span>Link A/V</span>
          </button>
        </div>
      </div>

      <div className="flex flex-1 min-h-0 overflow-hidden">
        <div style={{ width: leftWidth }} className="bg-[#16181d] p-3 overflow-y-auto text-xs">
          <div className="text-[11px] uppercase tracking-wider text-stone-400 mb-2 font-medium">Media Pool ({clips.length})</div>
          {clips.map((c) => (
            <div key={c.id} onClick={() => setSelectedId(c.id)} className={c.id === selectedId ? 'p-2 mb-1.5 rounded border cursor-pointer flex justify-between bg-[#252932] border-slate-500/70 text-stone-100' : 'p-2 mb-1.5 rounded border cursor-pointer flex justify-between bg-[#1b1e24] border-[#262a34] text-stone-400'}>
              <span className="truncate">{c.name}</span>
              <span className="text-[10px] font-mono text-stone-500">{c.track}</span>
            </div>
          ))}
        </div>
        <div onMouseDown={() => { draggingPane.current = 'left'; }} onDoubleClick={() => setLeftWidth(240)} className="w-1.5 bg-[#1d2027] hover:bg-slate-500/50 cursor-col-resize" />
        <div className="flex-1 bg-[#0f1013] flex items-center justify-center p-4">
          <canvas ref={monitorCanvasRef} width={640} height={360} className="w-full max-w-2xl aspect-video bg-[#16181d] border border-[#262932] rounded-lg shadow-inner" />
        </div>
        <div onMouseDown={() => { draggingPane.current = 'right'; }} onDoubleClick={() => setRightWidth(280)} className="w-1.5 bg-[#1d2027] hover:bg-slate-500/50 cursor-col-resize" />
        <div style={{ width: rightWidth }} className="bg-[#16181d] p-3 overflow-y-auto text-xs space-y-3">
          <div className="text-[11px] uppercase tracking-wider text-stone-400 font-medium">Inspector</div>
          {selectedClip && (
            <>
              <div className="p-2.5 rounded bg-[#1c1f26] border border-[#282c36] space-y-2">
                <div className="flex justify-between"><span>Chroma Key</span><input type="checkbox" checked={!!selectedClip.chromaKey?.enabled} onChange={(e) => updateSelected({ chromaKey: { color: selectedClip.chromaKey?.color || '#00ff00', threshold: selectedClip.chromaKey?.threshold ?? 0.25, enabled: e.target.checked } })} /></div>
                <div className="flex items-center gap-2">
                  <input type="color" value={selectedClip.chromaKey?.color || '#00ff00'} onChange={(e) => updateSelected({ chromaKey: { enabled: true, threshold: selectedClip.chromaKey?.threshold ?? 0.25, color: e.target.value } })} className="w-6 h-6 bg-transparent border-0" />
                  <input type="range" min="0" max="0.6" step="0.01" value={selectedClip.chromaKey?.threshold ?? 0.25} onChange={(e) => updateSelected({ chromaKey: { enabled: true, color: selectedClip.chromaKey?.color || '#00ff00', threshold: parseFloat(e.target.value) } })} className="flex-1 accent-slate-400" />
                </div>
              </div>
              <div className="p-2.5 rounded bg-[#1c1f26] border border-[#282c36] space-y-1.5">
                <div className="font-medium text-stone-300">Audio Pan, Pitch & EQ</div>
                {(['pan', 'pitch', 'eqLow', 'eqMid', 'eqHigh'] as const).map((p) => (
                  <label key={p} className="flex items-center justify-between gap-2 text-[11px] text-stone-400">
                    <span className="uppercase w-14">{p}</span>
                    <input type="range" min={p === 'pan' ? -1 : p === 'pitch' ? 0.5 : -12} max={p === 'pan' ? 1 : p === 'pitch' ? 2 : 12} step="0.05" value={selectedClip.audio?.[p] ?? (p === 'pitch' ? 1 : 0)} onChange={(e) => updateSelected({ audio: { pan: 0, pitch: 1, eqLow: 0, eqMid: 0, eqHigh: 0, gain: 1, ...selectedClip.audio, [p]: parseFloat(e.target.value) } })} className="flex-1 accent-stone-400" />
                  </label>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {colorPageOpen && <ResolveColorPage grade={resolveGrade} histogram={histogram} onChange={setResolveGrade} />}
      <div onMouseDown={() => { draggingPane.current = 'bottom'; }} onDoubleClick={() => setTimelineHeight(260)} className="h-1.5 bg-[#1d2027] hover:bg-slate-500/50 cursor-row-resize" />
      <div style={{ height: timelineHeight }} onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); if (e.clientX - r.left > 48) onSeek(Math.max(0, +(((e.clientX - r.left - 48) / 32).toFixed(2)))); }} className="bg-[#14161b] p-2 overflow-y-auto space-y-1.5 relative">
        {(['V2', 'V1', 'A1', 'A2'] as const).map((track) => (
          <div key={track} className="h-11 bg-[#191c22] border border-[#242832] rounded flex items-center relative overflow-hidden">
            <div className="w-10 text-center font-mono text-[11px] text-stone-400 border-r border-[#242832]">{track}</div>
            <div className="flex-1 h-full relative">
              {clips.filter((c) => c.track === track).map((c) => (
                <div key={c.id} onClick={(e) => { e.stopPropagation(); setSelectedId(c.id); }} onWheel={(e) => handleSlipSlideDrag(c, e.deltaY > 0 ? 0.1 : -0.1)} style={{ left: (c.start * 32) + 'px', width: Math.max(56, c.duration * 32) + 'px' }} className="absolute top-0 bottom-0 rounded border border-slate-500/50 bg-[#262b35] overflow-hidden cursor-pointer flex items-center px-2 text-[11px] text-stone-200">
                  {c.filmstrip && c.filmstrip.length > 0 && (
                    <div className="absolute inset-0 flex opacity-45 pointer-events-none">
                      {c.filmstrip.map((src, idx) => <img key={idx} src={src} alt="" className="h-full flex-1 object-cover" />)}
                    </div>
                  )}
                  <span className="relative z-10 truncate">{c.linkedClipId ? '[Linked] ' : ''}{c.name}</span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
