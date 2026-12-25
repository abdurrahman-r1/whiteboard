import React, { useState } from 'react';
import { Bot, Check, Copy, CornerDownLeft, Send, Sparkles, X } from 'lucide-react';
import { UI_THEMES, useBoardStore } from '../store/useBoardStore';
import { runNeuralCommand } from '../utils/neuralAgent';

export const AICopilot: React.FC = () => {
  const s = useBoardStore();
  const [prompt, setPrompt] = useState('');
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [log, setLog] = useState<{ role: 'user' | 'ai'; text: string }[]>([
    { role: 'ai', text: "Type 'help' for commands." },
  ]);
  const th = UI_THEMES[s.paper];

  const run = (text: string) => {
    if (!text.trim()) return;
    const reply = runNeuralCommand(text);
    setLog((prev) => [...prev.slice(-16), { role: 'user', text }, { role: 'ai', text: reply }]);
    setPrompt('');
  };

  const copyMsg = (text: string, idx: number) => {
    navigator.clipboard?.writeText(text);
    setCopiedIdx(idx);
    setTimeout(() => setCopiedIdx((cur) => (cur === idx ? null : cur)), 1400);
  };

  if (!s.aiOpen) {
    return (
      <button
        onClick={() => s.set({ aiOpen: true })}
        title={`Open AI (${s.shortcuts.ai?.key.toUpperCase()})`}
        className={`fixed bottom-5 right-4 z-20 flex items-center gap-2 px-3.5 py-2.5 ${th.panel} ${th.text} backdrop-blur-xl border ${th.border} rounded-2xl shadow-[0_8px_28px_rgba(0,0,0,0.12)] hover:border-[#d97757] active:scale-95 transition-all text-xs font-medium`}
      >
        <Sparkles size={15} className="text-[#d97757]" />
        <span>AI</span>
        <kbd className={`px-1.5 py-0.5 rounded text-[10px] font-mono uppercase ${th.sub} ${th.muted}`}>
          {s.shortcuts.ai?.key || 'A'}
        </kbd>
      </button>
    );
  }

  return (
    <aside className={`fixed top-0 right-0 bottom-0 z-40 w-80 sm:w-96 flex flex-col ${th.panel} ${th.text} backdrop-blur-2xl border-l ${th.border} shadow-[-12px_0_40px_rgba(0,0,0,0.16)] transition-colors`}>
      <div className={`shrink-0 flex items-center justify-between px-4 py-3.5 border-b ${th.border}`}>
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-xl bg-[#d97757]/15 text-[#d97757]">
            <Bot size={16} />
          </div>
          <span className="text-xs font-semibold tracking-wide">AI</span>
        </div>
        <button onClick={() => s.set({ aiOpen: false })} className={`p-1.5 rounded-xl ${th.muted} hover:opacity-80`}>
          <X size={16} />
        </button>
      </div>

      <div className="flex-1 min-h-0 p-3.5 overflow-y-auto space-y-2.5 text-xs">
        {log.map((m, i) => (
          <div
            key={i}
            className={`group relative ${
              m.role === 'user'
                ? 'ml-8 px-3 py-2 pr-12 rounded-2xl rounded-br-sm bg-[#d97757] text-white font-medium shadow-xs whitespace-pre-wrap break-words'
                : `mr-4 p-3 pr-12 rounded-2xl rounded-bl-sm border ${th.border} ${th.card} ${th.muted} whitespace-pre-line leading-relaxed`
            }`}
          >
            <span>{m.text}</span>
            <div className="absolute top-1.5 right-1.5 flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
              <button
                type="button"
                onClick={() => copyMsg(m.text, i)}
                title="Copy message"
                className={`p-1 rounded-lg backdrop-blur-xs transition-colors ${
                  m.role === 'user' ? 'hover:bg-white/20 text-white' : `${th.sub} ${th.text} hover:opacity-80`
                }`}
              >
                {copiedIdx === i ? <Check size={11} /> : <Copy size={11} />}
              </button>
              <button
                type="button"
                onClick={() => setPrompt(m.text)}
                title="Paste into prompt"
                className={`p-1 rounded-lg backdrop-blur-xs transition-colors ${
                  m.role === 'user' ? 'hover:bg-white/20 text-white' : `${th.sub} ${th.text} hover:opacity-80`
                }`}
              >
                <CornerDownLeft size={11} />
              </button>
            </div>
          </div>
        ))}
      </div>

      <form onSubmit={(e) => { e.preventDefault(); run(prompt); }} className={`shrink-0 p-3 border-t ${th.border} ${th.sub} flex items-end gap-2`}>
        <textarea
          rows={2}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              run(prompt);
            }
          }}
          placeholder="Type 'help' or paste Mermaid... (Shift+Enter for newline)"
          className={`flex-1 px-3 py-2 rounded-xl border ${th.border} ${th.card} ${th.text} text-xs outline-none focus:border-[#d97757] resize-none`}
        />
        <button type="submit" className="p-2.5 rounded-xl bg-[#d97757] text-white hover:opacity-95 active:scale-95 transition-all">
          <Send size={14} />
        </button>
      </form>
    </aside>
  );
};
