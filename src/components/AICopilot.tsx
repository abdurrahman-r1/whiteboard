import React, { useState } from 'react';
import { Bot, Check, Copy, CornerDownLeft, Send, Sparkles, Trash2, X } from 'lucide-react';
import { UI_THEMES, useBoardStore } from '../store/useBoardStore';
import { HELP_GROUPS, HELP_TEXT, runNeuralCommand } from '../utils/neuralAgent';

export const AICopilot: React.FC = () => {
  const s = useBoardStore();
  const [prompt, setPrompt] = useState('');
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [log, setLog] = useState<{ role: 'user' | 'ai'; text: string }[]>([
    { role: 'ai', text: "Hey! Tell me what to draw, plot, or write — or type 'help' for commands." },
  ]);
  const th = UI_THEMES[s.paper];

  const run = (text: string) => {
    const q = text.trim();
    if (!q) return;
    if (/^(clear\s*chat|reset\s*chat|wipe\s*chat)$/i.test(q)) {
      setLog([{ role: 'ai', text: "Chat cleared! What would you like to create next?" }]);
      setPrompt('');
      return;
    }
    const reply = runNeuralCommand(q);
    setLog((prev) => [...prev.slice(-18), { role: 'user', text: q }, { role: 'ai', text: reply }]);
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
    <aside className={`fixed top-0 right-0 bottom-0 z-40 w-80 sm:w-96 flex flex-col ${th.panel} ${th.text} backdrop-blur-2xl border-l ${th.border} shadow-[-16px_0_48px_rgba(0,0,0,0.18)] transition-colors select-text`}>
      <div className={`shrink-0 flex items-center justify-between px-4 py-3.5 border-b ${th.border}`}>
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-xl bg-gradient-to-br from-[#d97757] to-[#b85838] text-white flex items-center justify-center shadow-xs">
            <Bot size={15} />
          </div>
          <div>
            <div className="text-xs font-semibold tracking-tight leading-none">AI Assistant</div>
            <div className={`text-[10px] mt-0.5 ${th.muted}`}>Ready • Type &apos;help&apos; or &apos;clear chat&apos;</div>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button onClick={() => setLog([{ role: 'ai', text: "Chat cleared! How can I help?" }])} title="Clear chat" className={`p-1.5 rounded-xl ${th.muted} hover:opacity-80`}>
            <Trash2 size={14} />
          </button>
          <button onClick={() => s.set({ aiOpen: false })} className={`p-1.5 rounded-xl ${th.muted} hover:opacity-80`}>
            <X size={16} />
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0 p-4 overflow-y-auto space-y-3 text-xs">
        {log.map((m, i) => (
          <div key={i} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
            <span className={`text-[10px] mb-1 px-1 ${th.muted}`}>{m.role === 'user' ? 'You' : 'AI'}</span>
            {m.text === HELP_TEXT ? (
              <div className={`w-full p-3 rounded-2xl rounded-tl-xs border ${th.border} ${th.card} space-y-2.5`}>
                <div className="text-[11px] font-semibold tracking-wide text-[#d97757]">COMMAND GUIDE (Click any chip to run)</div>
                {HELP_GROUPS.map((g) => (
                  <div key={g.title} className={`pt-2 border-t ${th.border} first:pt-0 first:border-t-0`}>
                    <div className="text-[11px] font-semibold mb-1">{g.title}</div>
                    <div className="flex flex-wrap gap-1">
                      {g.examples.map((ex) => (
                        <button
                          key={ex}
                          type="button"
                          onClick={() => run(ex)}
                          className={`text-left px-2 py-1 rounded-lg border ${th.border} ${th.sub} ${th.muted} hover:border-[#d97757] hover:text-[#d97757] font-mono text-[10px] transition-colors break-all`}
                        >
                          {ex}
                        </button>
                      ))}
                    </div>
                    {g.note && <div className={`text-[10px] mt-1 ${th.muted} opacity-80`}>{g.note}</div>}
                  </div>
                ))}
              </div>
            ) : (
              <div className={`group relative max-w-[90%] ${m.role === 'user' ? 'px-3.5 py-2.5 pr-12 rounded-2xl rounded-tr-xs bg-[#d97757] text-white shadow-xs whitespace-pre-wrap break-words' : `p-3.5 pr-12 rounded-2xl rounded-tl-xs border ${th.border} ${th.card} ${th.text} whitespace-pre-line leading-relaxed`}`}>
                <span>{m.text}</span>
                <div className="absolute top-1.5 right-1.5 flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button type="button" onClick={() => copyMsg(m.text, i)} title="Copy" className={`p-1 rounded-lg ${m.role === 'user' ? 'hover:bg-white/20 text-white' : `${th.sub} ${th.text}`}`}>
                    {copiedIdx === i ? <Check size={11} /> : <Copy size={11} />}
                  </button>
                  <button type="button" onClick={() => setPrompt(m.text)} title="Reuse" className={`p-1 rounded-lg ${m.role === 'user' ? 'hover:bg-white/20 text-white' : `${th.sub} ${th.text}`}`}>
                    <CornerDownLeft size={11} />
                  </button>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      <form onSubmit={(e) => { e.preventDefault(); run(prompt); }} className={`shrink-0 p-3 border-t ${th.border} ${th.sub}`}>
        <div className={`flex items-end gap-2 p-1.5 rounded-2xl border ${th.border} ${th.card} focus-within:border-[#d97757] transition-colors`}>
          <textarea
            rows={2}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); run(prompt); }
            }}
            placeholder="Ask AI to draw, chart, table, or write..."
            className={`flex-1 px-2 py-1 bg-transparent ${th.text} text-xs outline-none resize-none`}
          />
          <button type="submit" className="p-2 rounded-xl bg-[#d97757] text-white hover:opacity-95 active:scale-95 transition-all shrink-0">
            <Send size={14} />
          </button>
        </div>
      </form>
    </aside>
  );
};
