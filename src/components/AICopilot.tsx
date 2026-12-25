import React, { useState } from 'react';
import { Bot, Send, X } from 'lucide-react';
import { useBoardStore } from '../store/useBoardStore';
import { HELP_TEXT, runNeuralCommand } from '../utils/neuralAgent';

export const AICopilot: React.FC = () => {
  const s = useBoardStore();
  const [prompt, setPrompt] = useState('');
  const [log, setLog] = useState<string[]>([HELP_TEXT]);

  if (!s.aiOpen) return null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) return;
    const reply = runNeuralCommand(prompt);
    setLog((prev) => [...prev.slice(-5), `> ${prompt}`, reply]);
    setPrompt('');
  };

  return (
    <div className="fixed bottom-20 right-4 z-30 w-80 bg-[#fcfbf9]/95 backdrop-blur-xl border border-[#e6e3da] rounded-2xl shadow-[0_14px_38px_rgba(0,0,0,0.12)] overflow-hidden text-xs">
      <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-[#ece9e1]">
        <div className="flex items-center gap-1.5 font-semibold text-[#1f1e1d]">
          <Bot size={15} className="text-[#d97757]" />
          <span>Neural Canvas Copilot</span>
        </div>
        <button onClick={() => s.set({ aiOpen: false })} className="p-1 rounded-lg hover:bg-[#f0eee6] text-[#5c5a55]">
          <X size={14} />
        </button>
      </div>

      <div className="p-3 max-h-52 overflow-y-auto space-y-2 text-[11px] leading-relaxed text-[#5c5a55] whitespace-pre-line font-sans">
        {log.map((entry, idx) => (
          <div key={idx} className={entry.startsWith('>') ? 'font-mono text-[#1f1e1d] font-medium' : 'bg-white/80 p-2 rounded-xl border border-[#ece9e1]'}>
            {entry}
          </div>
        ))}
      </div>

      <form onSubmit={submit} className="flex items-center gap-1.5 p-2 border-t border-[#ece9e1] bg-[#f5f3ec]/70">
        <input
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={(e) => e.stopPropagation()}
          placeholder='e.g. "draw circle top left radius 20" or "help"'
          className="flex-1 px-2.5 py-1.5 rounded-xl bg-white border border-[#e2dfd7] text-xs text-[#1f1e1d] outline-none focus:border-[#d97757]"
        />
        <button type="submit" className="p-2 rounded-xl bg-[#d97757] text-white hover:opacity-95">
          <Send size={13} />
        </button>
      </form>
    </div>
  );
};
