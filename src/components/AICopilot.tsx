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

  const chat = async (q: string, key: string) => {
    const history = [...log.slice(1).slice(-16), { role: 'user' as const, text: q }];
    setLog((p) => [...p, { role: 'user', text: q }]);
    setPrompt('');
    let text: string;
    try {
      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
        body: JSON.stringify({
          model: 'claude-sonnet-5-6', max_tokens: 4000,
          system: `You are the assistant inside a whiteboard app. Chat briefly. To change the board, add lines starting with DO: followed by one command each. Commands: ${HELP_TEXT}\nFor flowcharts use: DO: mermaid graph TD A[Start] --> B[End] (one line, statements separated by ;).\nText on the board now: ${useBoardStore.getState().elements.map((e) => e.text).filter(Boolean).join(' | ').slice(0, 3000) || 'none'}`,
          messages: history.slice(history.findIndex((m) => m.role === 'user')).map((m) => ({ role: m.role === 'ai' ? 'assistant' : 'user', content: m.text })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || res.statusText);
      text = data.content.map((c: { text?: string }) => c.text || '').join('');
      for (const [, cmd] of text.matchAll(/^DO:\s*(.+)$/gm)) runNeuralCommand(cmd.trim());
    } catch (err) {
      text = `Request failed: ${(err as Error).message}`;
    }
    setLog((p) => [...p, { role: 'ai', text }]);
  };

  const run = (text: string) => {
    const q = text.trim();
    if (!q) return;
    if (/^(clear\s*chat|reset\s*chat|wipe\s*chat)$/i.test(q)) {
      setLog([{ role: 'ai', text: "Chat cleared! What would you like to create next?" }]);
      setPrompt('');
      return;
    }
    const keyCmd = q.match(/^key\s+(\S+)$/i);
    if (keyCmd) {
      const off = keyCmd[1] === 'off';
      if (off) localStorage.removeItem('wb-key'); else localStorage.setItem('wb-key', keyCmd[1]);
      setLog((p) => [...p, { role: 'ai', text: off ? 'Key removed.' : 'Key saved in this browser. Chat away.' }]);
      setPrompt('');
      return;
    }
    const key = localStorage.getItem('wb-key');
    if (key && !/^help$/i.test(q)) { void chat(q, key); return; }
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
      <div className="fixed bottom-5 right-4 z-20 group/tip">
        <button
          onClick={() => s.set({ aiOpen: true })}
          className={`flex items-center gap-1.5 px-3 py-2 ${th.panel} ${th.text} backdrop-blur-xl border ${th.border} rounded-xl shadow-[0_6px_22px_rgba(0,0,0,0.12)] hover:border-[#d97757] active:scale-95 transition-all text-xs font-medium`}
        >
          <Sparkles size={14} className="text-[#d97757]" />
          <span>AI</span>
        </button>
        <div className={`pointer-events-none absolute bottom-full mb-2 right-0 opacity-0 group-hover/tip:opacity-100 transition-opacity px-2.5 py-1.5 rounded-lg border ${th.border} ${th.panel} ${th.text} backdrop-blur-xl shadow-lg whitespace-nowrap flex flex-col items-center gap-1`}>
          <span className="text-[11px] font-medium leading-none">AI Assistant</span>
          {s.shortcuts.ai?.enabled && (
            <kbd className={`px-1.5 py-0.5 rounded border ${th.border} ${th.sub} ${th.text} font-mono text-[11px] leading-none uppercase`}>
              {s.shortcuts.ai.key}
            </kbd>
          )}
        </div>
      </div>
    );
  }

  return (
    <aside className={`fixed top-0 right-0 bottom-0 z-40 w-72 sm:w-80 flex flex-col ${th.panel} ${th.text} backdrop-blur-2xl border-l ${th.border} shadow-[-12px_0_36px_rgba(0,0,0,0.16)] transition-colors select-text`}>
      <div className={`shrink-0 flex items-center justify-between px-3 py-2.5 border-b ${th.border}`}>
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-lg bg-[#d97757] text-white flex items-center justify-center">
            <Bot size={13} />
          </div>
          <div>
            <div className="text-[11px] font-semibold tracking-tight leading-none">AI Assistant</div>
            <div className={`text-[9px] mt-0.5 ${th.muted}`}>&apos;help&apos; • &apos;clear chat&apos;</div>
          </div>
        </div>
        <div className="flex items-center gap-0.5">
          <button onClick={() => setLog([{ role: 'ai', text: "Chat cleared! How can I help?" }])} title="Clear chat" className={`p-1 rounded-lg ${th.muted} hover:opacity-80`}>
            <Trash2 size={13} />
          </button>
          <button onClick={() => s.set({ aiOpen: false })} className={`p-1 rounded-lg ${th.muted} hover:opacity-80`}>
            <X size={14} />
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0 p-2.5 overflow-y-auto space-y-2 text-[11px]">
        {log.map((m, i) => (
          <div key={i} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
            <span className={`text-[9px] mb-0.5 px-1 ${th.muted}`}>{m.role === 'user' ? 'You' : 'AI'}</span>
            {m.text === HELP_TEXT ? (
              <div className={`w-full p-2 rounded-lg border ${th.border} ${th.card} space-y-1.5`}>
                <div className="text-[9px] font-semibold uppercase tracking-wider text-[#d97757]">Click example to generate</div>
                {HELP_GROUPS.map((g) => (
                  <div key={g.title} className={`pt-1.5 border-t ${th.border} first:pt-0 first:border-t-0`}>
                    <div className="text-[10px] font-semibold mb-1">{g.title}</div>
                    <div className="flex flex-wrap gap-1">
                      {g.examples.map((ex) => (
                        <button
                          key={ex}
                          type="button"
                          onClick={() => run(ex)}
                          className={`text-left px-1.5 py-0.5 rounded border ${th.border} ${th.sub} ${th.text} hover:border-[#d97757] hover:text-[#d97757] font-mono text-[9.5px] leading-tight transition-colors break-all`}
                        >
                          {ex}
                        </button>
                      ))}
                    </div>
                    {g.note && <div className={`text-[9px] mt-0.5 ${th.muted} opacity-80`}>{g.note}</div>}
                  </div>
                ))}
              </div>
            ) : (
              <div className={`group relative max-w-[92%] ${m.role === 'user' ? 'px-2.5 py-1.5 pr-11 rounded-xl rounded-tr-xs bg-[#d97757] text-white whitespace-pre-wrap break-words' : `p-2.5 pr-11 rounded-xl rounded-tl-xs border ${th.border} ${th.card} ${th.text} whitespace-pre-line leading-snug`}`}>
                <span>{m.text}</span>
                <div className="absolute top-1 right-1 flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button type="button" onClick={() => copyMsg(m.text, i)} title="Copy" className={`p-0.5 rounded ${m.role === 'user' ? 'hover:bg-white/20 text-white' : `${th.sub} ${th.text}`}`}>
                    {copiedIdx === i ? <Check size={10} /> : <Copy size={10} />}
                  </button>
                  <button type="button" onClick={() => setPrompt(m.text)} title="Reuse" className={`p-0.5 rounded ${m.role === 'user' ? 'hover:bg-white/20 text-white' : `${th.sub} ${th.text}`}`}>
                    <CornerDownLeft size={10} />
                  </button>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      <form onSubmit={(e) => { e.preventDefault(); run(prompt); }} className={`shrink-0 p-2 border-t ${th.border} ${th.sub}`}>
        <div className={`flex items-end gap-1.5 p-1 rounded-xl border ${th.border} ${th.card} focus-within:border-[#d97757] transition-colors`}>
          <textarea
            rows={1}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); run(prompt); }
            }}
            placeholder={localStorage.getItem('wb-key') ? 'Ask Claude…' : 'Command, or: key sk-ant-…'}
            className={`flex-1 px-2 py-1 bg-transparent ${th.text} text-[11px] outline-none resize-none leading-snug`}
          />
          <button type="submit" className="p-1.5 rounded-lg bg-[#d97757] text-white hover:opacity-95 active:scale-95 transition-all shrink-0">
            <Send size={12} />
          </button>
        </div>
      </form>
    </aside>
  );
};
