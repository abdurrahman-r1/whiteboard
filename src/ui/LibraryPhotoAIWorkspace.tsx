import { STUDIO_THEMES, type StudioThemeTokens } from './studioThemes';
import { TetheredCapturePanel } from "./TetheredCapturePanel";
import { CameraCardAndVRPanel } from "./CameraCardAndVRPanel";
import React, { useState, useRef } from 'react';
import { Star, Flag, Wand2, Scissors, Square } from 'lucide-react';
import { type Project, type MediaItem } from '../core/types';
import { defaultLocalAIService, type TranscriptSegment } from '../ai/aiPipeline';

export const LibraryPhotoAIWorkspace: React.FC<{
  mode: 'library' | 'photo';
  project: Project;
  selectedMedia: MediaItem | null;
  onSelectMedia: (id: string) => void;
  onUpdateProject: (label: string, fn: (p: Project) => Project) => void;
  theme?: StudioThemeTokens;
  onAssembleFromTranscript: (segments: TranscriptSegment[]) => void;
}> = ({ mode, project, selectedMedia, onSelectMedia, onUpdateProject, theme = STUDIO_THEMES.resolve, onAssembleFromTranscript }) => {
  const [smartFilter, setSmartFilter] = useState<'all' | 'picked' | 'rated'>('all');
  const [transcript, setTranscript] = useState<TranscriptSegment[]>([]);
  const [aiPct, setAiPct] = useState<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const visibleMedia = project.media.filter((m) => {
    if (smartFilter === 'picked') return m.flag === 'pick';
    if (smartFilter === 'rated') return m.rating >= 3;
    return true;
  });

  const runTranscribe = async () => {
    if (!selectedMedia) return;
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setAiPct(0);
    try {
      const segs = await defaultLocalAIService.transcribeMedia(selectedMedia, setAiPct, ctrl.signal);
      setTranscript(segs);
    } catch {
      // Cancelled
    } finally {
      setAiPct(null);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 h-full text-xs">
      <div className={`lg:col-span-8 ${theme.subPanel} p-2.5 flex flex-col gap-2`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <span className="font-semibold text-zinc-300 uppercase">{mode === 'photo' ? 'Photo Albums & Stills' : 'Smart Bins & Slate'}</span>
            {(['all', 'picked', 'rated'] as const).map((f) => (
              <button key={f} onClick={() => setSmartFilter(f)} className={smartFilter === f ? 'px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 capitalize text-[11px]' : 'px-2 py-0.5 rounded bg-[#0a0b0e] text-zinc-400 capitalize text-[11px]'}>
                {f}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-1.5 text-[11px] text-zinc-400">
            <input type="checkbox" checked={project.useProxies} onChange={(e) => onUpdateProject('Toggle Proxy', (p) => ({ ...p, useProxies: e.target.checked }))} />
            Use Proxy Media
          </label>
        </div>

        <div className="grid grid-cols-4 gap-2 overflow-y-auto flex-1">
          {visibleMedia.map((m) => (
            <div
              key={m.id}
              onClick={() => onSelectMedia(m.id)}
              className={m.id === selectedMedia?.id ? 'p-2 rounded bg-[#1f2430] border border-stone-300 cursor-pointer flex flex-col justify-between' : 'p-2 rounded bg-[#0e1015] border border-[#22252e] cursor-pointer flex flex-col justify-between'}
            >
              <div>
                <div className="font-medium truncate text-zinc-200">{m.name}</div>
                <div className="text-[10px] font-mono tabular-nums text-zinc-400">{m.width}x{m.height} • TC {m.timecodeStart}</div>
              </div>
              <div className="flex items-center justify-between mt-2 pt-1 border-t border-[#22252e]">
                <div className="flex gap-0.5">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      onClick={(e) => {
                        e.stopPropagation();
                        onUpdateProject('Rate Media', (p) => ({
                          ...p,
                          media: p.media.map((item) => (item.id === m.id ? { ...item, rating: star as 1 | 2 | 3 | 4 | 5 } : item)),
                        }));
                      }}
                    >
                      <Star className={m.rating >= star ? 'w-3 h-3 text-amber-400 fill-amber-400' : 'w-3 h-3 text-zinc-600'} />
                    </button>
                  ))}
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onUpdateProject('Flag Media', (p) => ({
                      ...p,
                      media: p.media.map((item) => (item.id === m.id ? { ...item, flag: item.flag === 'pick' ? 'none' : 'pick' } : item)),
                    }));
                  }}
                >
                  <Flag className={m.flag === 'pick' ? 'w-3 h-3 text-emerald-400' : 'w-3 h-3 text-zinc-600'} />
                </button>
              </div>
            </div>
          ))}
        </div>
        <CameraCardAndVRPanel />
      </div>

      <div className={`lg:col-span-4 ${theme.subPanel} p-2.5 flex flex-col justify-between`}>
        <div>
          <div className="flex items-center justify-between font-semibold text-zinc-300 pb-1.5 mb-2 border-b border-[#22252e]">
            <span>Local AI Transcript Cut</span>
            {aiPct !== null ? (
              <button onClick={() => abortRef.current?.abort()} className="px-2 py-0.5 rounded bg-rose-800 text-white text-[10px] flex items-center gap-1"><Square className="w-2.5 h-2.5" /> Cancel ({aiPct}%)</button>
            ) : (
              <button onClick={runTranscribe} disabled={!selectedMedia} className="px-2 py-0.5 rounded bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold disabled:opacity-40 text-[10px] flex items-center gap-1"><Wand2 className="w-3 h-3" /> Transcribe</button>
            )}
          </div>
          <div className="flex flex-wrap gap-1 max-h-28 overflow-y-auto">
            {transcript.map((seg) => (
              <button
                key={seg.id}
                onClick={() => setTranscript(transcript.map((s) => (s.id === seg.id ? { ...s, deleted: !s.deleted } : s)))}
                className={seg.deleted ? 'px-1.5 py-0.5 rounded bg-rose-950/60 text-rose-400 line-through text-[11px]' : 'px-1.5 py-0.5 rounded bg-[#0a0b0e] text-zinc-200 text-[11px]'}
              >
                {seg.text}
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-center justify-between pt-2 border-t border-[#22252e]">
          <button
            onClick={() => onAssembleFromTranscript(transcript.filter((s) => !s.deleted))}
            disabled={!transcript.length}
            className="px-2.5 py-1 rounded bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold disabled:opacity-40 text-[11px] flex items-center gap-1"
          >
            <Scissors className="w-3 h-3" /> Assemble Script Cut
          </button>
          {mode === 'photo' && (
            <TetheredCapturePanel frameRate={project.settings.frameRate} onCaptureMedia={(item) => onUpdateProject("Tethered Capture", (p) => ({ ...p, media: [...p.media, item] }))} />
          )}
        </div>
      </div>
    </div>
  );
};
