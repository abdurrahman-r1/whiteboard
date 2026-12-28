import React from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { type Clip, type RationalFrameRate } from '../core/types';
import { formatTimecode } from '../core/frameMath';

export const ABCutTrimmerModal: React.FC<{
  leftClip: Clip;
  rightClip: Clip;
  rate: RationalFrameRate;
  onNudgeCut: (deltaFrames: number) => void;
  onClose: () => void;
}> = ({ leftClip, rightClip, rate, onNudgeCut, onClose }) => {
  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center text-xs">
      <div className="w-[560px] bg-[#181b22] border border-[#2d3240] rounded-lg p-4 space-y-3 shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#22252e] pb-2">
          <span className="font-semibold text-zinc-200">A/B Cut Trimmer (Roll Edit)</span>
          <button onClick={onClose} className="p-1 rounded bg-[#1c2029] hover:bg-[#2f3442]"><X className="w-3.5 h-3.5" /></button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="bg-[#101217] border border-[#22252e] rounded p-3 space-y-1">
            <div className="text-[11px] font-semibold text-zinc-300">Outgoing A: {leftClip.id}</div>
            <div className="h-20 bg-[#181b23] rounded flex items-center justify-center font-mono tabular-nums text-zinc-400">
              OUT {formatTimecode(leftClip.sourceOut, rate)}
            </div>
          </div>
          <div className="bg-[#101217] border border-[#22252e] rounded p-3 space-y-1">
            <div className="text-[11px] font-semibold text-zinc-300">Incoming B: {rightClip.id}</div>
            <div className="h-20 bg-[#181b23] rounded flex items-center justify-center font-mono tabular-nums text-zinc-400">
              IN {formatTimecode(rightClip.sourceIn, rate)}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-center gap-2 pt-1">
          {[-5, -1, 1, 5].map((d) => (
            <button
              key={d}
              onClick={() => onNudgeCut(d)}
              className="px-3 py-1 rounded bg-[#1c2029] hover:bg-[#2f3442] font-mono tabular-nums text-zinc-200 flex items-center gap-1"
            >
              {d < 0 && <ChevronLeft className="w-3 h-3" />}
              <span>{d > 0 ? '+' + d + 'f' : d + 'f'}</span>
              {d > 0 && <ChevronRight className="w-3 h-3" />}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
