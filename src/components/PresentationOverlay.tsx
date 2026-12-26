import React, { useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { type PresentationFrame } from '../utils/studioFeatures';

export const PresentationOverlay: React.FC<{
  frames: PresentationFrame[];
  onClose: () => void;
  onFocusFrame: (frame: PresentationFrame) => void;
}> = ({ frames, onClose, onFocusFrame }) => {
  const [index, setIndex] = useState(0);
  const [trail, setTrail] = useState<{ x: number; y: number; id: number }[]>([]);

  const activeFrame = frames[index];

  useEffect(() => {
    if (activeFrame) onFocusFrame(activeFrame);
  }, [index, activeFrame, onFocusFrame]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight' || e.key === ' ') {
        setIndex((i) => Math.min(frames.length - 1, i + 1));
      }
      if (e.key === 'ArrowLeft') {
        setIndex((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [frames.length, onClose]);

  const handlePointerMove = (e: React.PointerEvent) => {
    const pt = { x: e.clientX, y: e.clientY, id: Date.now() + Math.random() };
    setTrail((prev) => [...prev.slice(-14), pt]);
  };

  return (
    <div onPointerMove={handlePointerMove} className="fixed inset-0 z-50 pointer-events-auto cursor-none">
      <svg className="fixed inset-0 w-full h-full pointer-events-none">
        {trail.map((pt, i) => (
          <circle
            key={pt.id}
            cx={pt.x}
            cy={pt.y}
            r={3 + (i / trail.length) * 5}
            fill={'rgba(244, 63, 94, ' + ((i + 1) / trail.length) + ')'}
          />
        ))}
      </svg>

      <div className="fixed bottom-5 left-1/2 -translate-x-1/2 bg-[#16181d]/90 backdrop-blur border border-stone-700/70 rounded-full px-4 py-2 flex items-center gap-3 text-xs text-stone-200 shadow-xl cursor-auto">
        <button onClick={() => setIndex((i) => Math.max(0, i - 1))} disabled={index === 0} className="p-1 rounded-full hover:bg-stone-700/60 disabled:opacity-30">
          <ChevronLeft className="w-4 h-4" />
        </button>
        <span className="font-mono">
          {frames.length ? (index + 1) + ' / ' + frames.length : '0 / 0'}
          {activeFrame ? ' • ' + activeFrame.title : ''}
        </span>
        <button onClick={() => setIndex((i) => Math.min(frames.length - 1, i + 1))} disabled={index >= frames.length - 1} className="p-1 rounded-full hover:bg-stone-700/60 disabled:opacity-30">
          <ChevronRight className="w-4 h-4" />
        </button>
        <div className="h-4 w-[1px] bg-stone-700" />
        <button onClick={onClose} className="p-1 rounded-full hover:bg-rose-900/60 text-stone-300">
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
