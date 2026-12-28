import React, { useState } from 'react';
import { Film, GitCompare, MessageSquare } from 'lucide-react';
import { type MediaItem, type Timeline } from '../core/types';
import { compareTimelines } from '../core/collabAndCompare';

export const SourceTapeAndCollabBar: React.FC<{
  media: MediaItem[];
  timelines: Timeline[];
  activeTimeline: Timeline;
  onSelectMediaFrame: (mediaId: string, frame: number) => void;
}> = ({ media, timelines, activeTimeline, onSelectMediaFrame }) => {
  const [tapePos, setTapePos] = useState(0);
  const [compareOpen, setCompareOpen] = useState(false);
  const [chatNotes, setChatNotes] = useState<string[]>(['Editor: Cut v1 ready for review']);
  const [chatInput, setChatInput] = useState('');

  const totalTapeFrames = Math.max(1, media.reduce((acc, m) => acc + m.durationFrames, 0));

  const scrubSourceTape = (e: React.MouseEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
    const globalFrame = Math.round(ratio * totalTapeFrames);
    setTapePos(globalFrame);
    let cursor = 0;
    for (const m of media) {
      if (globalFrame <= cursor + m.durationFrames) {
        onSelectMediaFrame(m.id, globalFrame - cursor);
        break;
      }
      cursor += m.durationFrames;
    }
  };

  const baseTl = timelines[0] || activeTimeline;
  const diffs = compareTimelines(baseTl, activeTimeline);

  return (
    <div className="bg-[#13151b] border border-[#22252e] rounded p-1.5 space-y-1.5 text-[11px]">
      <div className="flex items-center justify-between gap-2">
        <span className="text-zinc-400 font-medium flex items-center gap-1">
          <Film className="w-3 h-3 text-slate-400" /> Source Tape ({media.length} clips • {tapePos}f)
        </span>
        <div className="flex items-center gap-1.5">
          <button onClick={() => setCompareOpen((v) => !v)} className="px-2 py-0.5 rounded bg-[#21242c] hover:bg-[#2c303b] flex items-center gap-1 text-[10px]">
            <GitCompare className="w-3 h-3" /> Compare ({diffs.length})
          </button>
          <span className="text-zinc-500 text-[10px] flex items-center gap-1">
            <MessageSquare className="w-3 h-3" /> {chatNotes.length} notes
          </span>
        </div>
      </div>

      <div onClick={scrubSourceTape} className="h-4 bg-[#0b0d11] rounded border border-[#22252e] flex overflow-hidden cursor-ew-resize relative">
        {media.map((m, idx) => (
          <div
            key={m.id}
            style={{ width: ((m.durationFrames / totalTapeFrames) * 100) + '%' }}
            className={idx % 2 === 0 ? 'h-full bg-amber-500/20 text-amber-300 border border-amber-500/40/70 border-r border-black/50 px-1 truncate text-[9px] text-zinc-300' : 'h-full bg-zinc-700/70 border-r border-black/50 px-1 truncate text-[9px] text-zinc-300'}
          >
            {m.name}
          </div>
        ))}
        <div style={{ left: ((tapePos / totalTapeFrames) * 100) + '%' }} className="absolute top-0 bottom-0 w-0.5 bg-amber-400" />
      </div>

      {compareOpen && (
        <div className="grid grid-cols-2 gap-2 pt-1 border-t border-[#242832] text-[10px]">
          <div className="space-y-0.5">
            <div className="text-zinc-400 font-semibold">Timeline Diff vs {baseTl.name}</div>
            {diffs.length === 0 ? <div className="text-zinc-500">No clip changes</div> : diffs.map((d) => (
              <div key={d.clipId} className="font-mono tabular-nums text-zinc-300">{d.status.toUpperCase()}: {d.clipId} ({d.deltaFrames}f)</div>
            ))}
          </div>
          <div className="space-y-1">
            <div className="flex gap-1">
              <input value={chatInput} onChange={(e) => setChatInput(e.target.value)} placeholder="Add review note..." className="flex-1 bg-[#0b0d11] border border-[#282c37] rounded px-1.5 py-0.5" />
              <button onClick={() => { if (chatInput.trim()) { setChatNotes([...chatNotes, chatInput.trim()]); setChatInput(''); } }} className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40">Post</button>
            </div>
            <div className="max-h-10 overflow-y-auto text-zinc-400">{chatNotes[chatNotes.length - 1]}</div>
          </div>
        </div>
      )}
    </div>
  );
};
