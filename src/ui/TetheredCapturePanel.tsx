import React, { useRef, useState, useEffect } from 'react';
import { Camera, CircleDot, VideoOff } from 'lucide-react';
import { type MediaItem, type RationalFrameRate } from '../core/types';
import { computeFileSHA256 } from '../io/mediaIO';
import { saveMediaBlob } from '../io/mediaStorageDB';

export const TetheredCapturePanel: React.FC<{
  frameRate: RationalFrameRate;
  onCaptureMedia: (item: MediaItem) => void;
}> = ({ frameRate, onCaptureMedia }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [live, setLive] = useState(false);
  const [iso, setIso] = useState(400);
  const [shutter, setShutter] = useState('1/50');
  const [wbKelvin, setWbKelvin] = useState(5600);
  const [status, setStatus] = useState('Ready');

  const toggleCamera = async () => {
    if (live) {
      const stream = videoRef.current?.srcObject as MediaStream | null;
      stream?.getTracks().forEach((t) => t.stop());
      if (videoRef.current) videoRef.current.srcObject = null;
      setLive(false);
      setStatus('Disconnected');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 1920, height: 1080 }, audio: false });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setLive(true);
      setStatus('Tethered Live');
    } catch {
      setStatus('Camera permission unavailable');
    }
  };

  useEffect(() => {
    return () => {
      const stream = videoRef.current?.srcObject as MediaStream | null;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const captureStill = async () => {
    const v = videoRef.current;
    const c = document.createElement('canvas');
    c.width = v?.videoWidth || 1920;
    c.height = v?.videoHeight || 1080;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    if (v && live && v.readyState >= 2) {
      ctx.drawImage(v, 0, 0, c.width, c.height);
    } else {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 32px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('TETHERED STILL • ISO ' + iso + ' • ' + wbKelvin + 'K', c.width / 2, c.height / 2);
    }
    const blob = await new Promise<Blob | null>((res) => c.toBlob(res, 'image/png'));
    if (!blob) return;
    const id = 'tether-' + Date.now();
    const sha256 = await computeFileSHA256(blob);
    await saveMediaBlob(id, blob);
    const objectUrl = URL.createObjectURL(blob);
    onCaptureMedia({
      id,
      binId: 'bin-root',
      name: 'Capture_' + new Date().toISOString().slice(11, 19).replace(/:/g, '') + '.png',
      path: 'Tethered/' + id + '.png',
      type: 'image',
      durationFrames: 90,
      frameRate,
      width: c.width,
      height: c.height,
      channels: 0,
      sampleRate: 48000,
      timecodeStart: '00:00:00:00',
      metadata: { iso, shutter, wbKelvin },
      rating: 4,
      flag: 'pick',
      colorLabel: 'amber',
      tags: ['tethered'],
      sha256,
      objectUrl,
    });
    setStatus('Captured frame');
  };

  return (
    <div className="bg-[#13151b] border border-[#22252e] rounded p-2 space-y-1.5 text-[10px]">
      <div className="flex items-center justify-between">
        <span className="font-semibold text-zinc-200 flex items-center gap-1"><Camera className="w-3 h-3 text-amber-400" /> Tethered Capture ({status})</span>
        <div className="flex gap-1">
          <button onClick={toggleCamera} className="px-2 py-0.5 rounded bg-[#21242c] hover:bg-[#2c303b] text-zinc-200 flex items-center gap-1">
            {live ? <><VideoOff className="w-2.5 h-2.5" /> Stop</> : 'Connect Cam'}
          </button>
          <button onClick={captureStill} className="px-2 py-0.5 rounded bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-zinc-100 flex items-center gap-1">
            <CircleDot className="w-2.5 h-2.5 text-rose-400" /> Snap
          </button>
        </div>
      </div>
      <video ref={videoRef} className={live ? 'w-full h-20 object-cover rounded bg-black' : 'hidden'} muted playsInline />
      <div className="grid grid-cols-3 gap-1 text-zinc-400">
        <label>ISO <input type="number" step="100" value={iso} onChange={(e) => setIso(+e.target.value)} className="w-full bg-[#0b0d11] text-zinc-200 font-mono tabular-nums text-center rounded mt-0.5" /></label>
        <label>Shutter <input value={shutter} onChange={(e) => setShutter(e.target.value)} className="w-full bg-[#0b0d11] text-zinc-200 font-mono tabular-nums text-center rounded mt-0.5" /></label>
        <label>WB (K) <input type="number" step="100" value={wbKelvin} onChange={(e) => setWbKelvin(+e.target.value)} className="w-full bg-[#0b0d11] text-zinc-200 font-mono tabular-nums text-center rounded mt-0.5" /></label>
      </div>
    </div>
  );
};
