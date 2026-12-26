import React, { useState } from 'react';
import { Plus, Sliders, Layers } from 'lucide-react';
import { DEFAULT_MIDI_MAPPINGS, type RenderQueueJob } from '../engine/hardwareAndGraphics';

export const RenderQueueAndMidiPanel: React.FC<{
  onRunJob: (w: number, h: number, label: string) => Promise<void>;
}> = ({ onRunJob }) => {
  const [jobs, setJobs] = useState<RenderQueueJob[]>([]);
  const [midiStatus, setMidiStatus] = useState<string>('Ready');
  const [ografTitle, setOgrafTitle] = useState('Lower Third — Live Graphic');

  const enqueuePreset = (presetName: string, width: number, height: number) => {
    setJobs((prev) => [
      ...prev,
      { id: 'job-' + Date.now() + '-' + prev.length, presetName, width, height, status: 'queued', progress: 0 },
    ]);
  };

  const processQueue = async () => {
    for (const job of jobs) {
      if (job.status !== 'queued') continue;
      setJobs((prev) => prev.map((j) => (j.id === job.id ? { ...j, status: 'rendering', progress: 50 } : j)));
      await onRunJob(job.width, job.height, job.presetName.toLowerCase().replace(/\s+/g, '-'));
      setJobs((prev) => prev.map((j) => (j.id === job.id ? { ...j, status: 'done', progress: 100 } : j)));
    }
  };

  const connectWebMIDI = async () => {
    const nav = navigator as Navigator & { requestMIDIAccess?: () => Promise<{ inputs: Map<string, { name?: string }> }> };
    if (!nav.requestMIDIAccess) {
      setMidiStatus('WebMIDI unavailable in this browser');
      return;
    }
    try {
      const access = await nav.requestMIDIAccess();
      setMidiStatus('Connected (' + access.inputs.size + ' MIDI inputs)');
    } catch {
      setMidiStatus('MIDI permission denied');
    }
  };

  return (
    <div className="grid grid-cols-12 gap-2.5 pt-2 mt-2 border-t border-[#252832] text-[11px]">
      <div className="col-span-6 bg-[#13151b] border border-[#252832] rounded p-2 space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="font-semibold text-stone-300">Batch Render Queue ({jobs.length})</span>
          <div className="flex gap-1">
            <button onClick={() => enqueuePreset('1080p Master', 1920, 1080)} className="px-1.5 py-0.5 rounded bg-[#21242c] flex items-center gap-0.5 text-[10px]"><Plus className="w-2.5 h-2.5" /> 1080p</button>
            <button onClick={() => enqueuePreset('Vertical 9x16', 1080, 1920)} className="px-1.5 py-0.5 rounded bg-[#21242c] flex items-center gap-0.5 text-[10px]"><Plus className="w-2.5 h-2.5" /> 9:16</button>
            <button onClick={processQueue} disabled={!jobs.some((j) => j.status === 'queued')} className="px-2 py-0.5 rounded bg-slate-700 hover:bg-slate-600 disabled:opacity-40 text-[10px]">Render All</button>
          </div>
        </div>
        <div className="space-y-1 max-h-14 overflow-y-auto">
          {jobs.map((j) => (
            <div key={j.id} className="flex justify-between font-mono text-[10px] bg-[#0d0f13] px-2 py-0.5 rounded text-stone-300">
              <span>{j.presetName} ({j.width}x{j.height})</span>
              <span className="uppercase text-slate-400">{j.status}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="col-span-6 bg-[#13151b] border border-[#252832] rounded p-2 flex flex-col justify-between">
        <div className="flex items-center justify-between">
          <span className="font-semibold text-stone-300 flex items-center gap-1"><Sliders className="w-3 h-3" /> MIDI / HID Surface</span>
          <button onClick={connectWebMIDI} className="px-2 py-0.5 rounded bg-[#21242c] hover:bg-[#2d3240] text-[10px]">Scan WebMIDI</button>
        </div>
        <div className="text-[10px] font-mono text-stone-400">{midiStatus} • {DEFAULT_MIDI_MAPPINGS.length} CC bindings active</div>
        <div className="flex items-center justify-between gap-1 pt-1 border-t border-[#252832]">
          <span className="text-[10px] text-stone-400 flex items-center gap-1"><Layers className="w-3 h-3" /> OGraf/Lottie:</span>
          <input value={ografTitle} onChange={(e) => setOgrafTitle(e.target.value)} className="flex-1 bg-[#0b0d11] border border-[#282c37] rounded px-1.5 py-0.5 text-[10px]" />
        </div>
      </div>
    </div>
  );
};
