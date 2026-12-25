import React, { useState } from 'react';
import { Bot, Send, Sparkles, X } from 'lucide-react';
import { UI_THEMES, useBoardStore } from '../store/useBoardStore';
import { HELP_TEXT, runNeuralCommand } from '../utils/neuralAgent';

const QUICK_PROMPTS = [
  'help',
  'title Project Roadmap',
  'draw circle top left radius 24',
  'flowchart Idea -> Prototype -> Launch',
];

export const AICopilot: React.FC = () => {
  const s = useBoardStore();
  const [prompt, setPrompt] = useState('');
  const [log, setLog] = useState<{ role: 'user' | 'ai'; text: string }[]>([
    { role: 'ai', text: HELP_TEXT },
  ]);
  const th = UI_THEMES[s.paper];

  const run = (text: string) => {
    if (!text.trim()) return;
    const reply = runNeuralCommand(text);
    setLog((prev) => [...prev.slice(-14), { role: 'user', text }, { role: 'ai', text: reply }]);
    setPrompt('');
  };

  if (!s.aiOpen) {
    return (
      <button
        onClick={() => s.set({ aiOpen: true })}
        title={`Open AI Copilot (${s.shortcuts.ai?.key.toUpperCase()})`}
        className={`fixed bottom-5 right-4 z-20 flex items-center gap-2 px-3.5 py-2.5 ${th.panel} ${th.text} backdrop-blur-xl border ${th.border} rounded-2xl shadow-[0_8px_28px_rgba(0,0,0,0.12)] hover:border-[#d97757] active:scale-95 transition-all text-xs font-medium`}
      >
        <Sparkles size={15} className="text-[#d97757]" />
        <span>Copilot</span>
        <kbd className={`px-1.5 py-0.5 rounded text-[10px] font-mono uppercase ${th.sub} ${th.muted}`}>
          {s.shortcuts.ai?.key || 'A'}
        </kbd>
      </button>
    );
  }

  return (
    <aside
      onWheel={(e) => e.stopPropagation()}
      className={`fixed top-0 right-0 bottom-0 z-40 w-80 sm:w-96 flex flex-col ${th.panel} ${th.text} backdrop-blur-2xl border-l ${th.border} shadow-[-12px_0_40px_rgba(0,0,0,0.16)] transition-colors`}
    >
      <div className={`shrink-0 flex items-center justify-between px-4 py-3.5 border-b ${th.border}`}>
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-xl bg-[#d97757]/15 text-[#d97757]">
            <Bot size={16} />
          </div>
          <div>
            <div className="text-xs font-semibold tracking-wide">Canvas Copilot</div>
            <div className={`text-[10px] ${th.muted}`}>Neural NLP Spatial Engine</div>
          </div>
        </div>
        <button onClick={() => s.set({ aiOpen: false })} className={`p-1.5 rounded-xl ${th.muted} hover:opacity-80`}>
          <X size={16} />
        </button>
      </div>

      <div className="flex-1 min-h-0 p-3.5 overflow-y-auto overscroll-contain space-y-2.5 text-xs">
        {log.map((m, i) => (
          <div
            key={i}
            className={
              m.role === 'user'
                ? 'ml-8 px-3 py-2 rounded-2xl rounded-br-sm bg-[#d97757] text-white font-medium shadow-xs'
                : `mr-4 p-3 rounded-2xl rounded-bl-sm border ${th.border} ${th.card} ${th.muted} whitespace-pre-line leading-relaxed`
            }
          >
            {m.text}
          </div>
        ))}
      </div>

      <div className={`shrink-0 px-3 pt-2.5 pb-1.5 border-t ${th.border} flex flex-wrap gap-1.5`}>
        {QUICK_PROMPTS.map((qp) => (
          <button
            key={qp}
            onClick={() => run(qp)}
            className={`px-2 py-1 rounded-lg border ${th.border} ${th.sub} ${th.muted} hover:border-[#d97757] text-[10px] font-mono transition-colors`}
          >
            {qp}
          </button>
        ))}
      </div>

      <form
        onSubmit={(e) => { e.preventDefault(); run(prompt); }}
        className={`shrink-0 p-3 ${th.sub} flex items-center gap-2`}
      >
        <input
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={(e) => e.stopPropagation()}
          placeholder='Ask Copilot or type "help"...'
          className={`flex-1 px-3 py-2 rounded-xl border ${th.border} ${th.card} ${th.text} text-xs outline-none focus:border-[#d97757]`}
        />
        <button type="submit" className="p-2.5 rounded-xl bg-[#d97757] text-white hover:opacity-95 active:scale-95 transition-all">
          <Send size={14} />
        </button>
      </form>
    </aside>
  );
};
