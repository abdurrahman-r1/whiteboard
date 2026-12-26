import React, { useState } from 'react';
import { Bot, Check, Copy, CornerDownLeft, Send, Sparkles, Trash2, X } from 'lucide-react';
import { UI_THEMES, useBoardStore } from '../store/useBoardStore';
import { HELP_GROUPS, HELP_TEXT, runNeuralCommand } from '../utils/neuralAgent';

const QUICK_PROMPTS = [
  'What is on my board?',
  'First intake, then review, finally approve',
  'Brainstorm product launch',
  'Bar chart Quarterly Sales',
];

export const AICopilot: React.FC = () => {
  const s = useBoardStore();
  const [prompt, setPrompt] = useState('');
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [log, setLog] = useState<{ role: 'user' | 'ai'; text: string }[]>([
    { role: 'ai', text: "Hi! I'm your canvas copilot. Describe a flowchart in plain sentences, ask me to brainstorm sticky notes, plot charts/tables, or ask what's on your board." },
  ]);
  const th = UI_THEMES[s.paper];

  const chat = async (q: string, key: string) => {
    const history = [...log.slice(1).slice(-16), { role: 'user' as const, text: q }];
    setLog((p) => [...p, { role: 'user', text: q }]);
    setPrompt('');
    let text: string;
    try {
      const res = await fetch('https://anthropic.com', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
        body: JSON.stringify({
          model: 'claude-sonnet-4-6', max_tokens: 4000,
          system: `You are a helpful, conversational AI assistant inside an infinite whiteboard app. Respond naturally and concisely. To modify the board, include lines starting with DO: followed by a command (e.g. DO: table 3x3, DO: bar chart Sales, DO: sticky Review PR, DO: mermaid graph LR A[Start] --> B[End]).\nCurrent board items: ${useBoardStore.getState().elements.map((e) => e.text).filter(Boolean).join(' | ').slice(0, 3000) || 'empty canvas'}`,
          messages: history.slice(history.findIndex((m) => m.role === 'user')).map((m) => ({ role: m.role === 'ai' ? 'assistant' : 'user', content: m.text })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || res.statusText);
      text = data.content.map((c: { text?: string }) => c.text || '').join('');
      for (const [, cmd] of text.matchAll(/^DO:\s*(.+)$/gm)) runNeuralCommand(cmd.trim());
    } catch (err) {
      text = `API request failed: ${(err as Error).message}`;
    }
    setLog((p) => [...p, { role: 'ai', text }]);
  };

  const run = (text: string) => {
    const q = text.trim();
    if (!q) return;
    if (/^(clear\s*chat|reset\s*chat|wipe\s*chat)$/i.test(q)) {
      setLog([{ role: 'ai', text: "Fresh slate! What would you like to brainstorm, diagram, or explore next?" }]);
      setPrompt('');
      return;
    }
    const keyCmd = q.match(/^key\s+(\S+)$/i);
    if (keyCmd) {
      const off = keyCmd[1] === 'off';
      if (off) localStorage.removeItem('wb-key'); else localStorage.setItem('wb-key', keyCmd[1]);
      setLog((p) => [...p, { role: 'ai', text: off ? 'API key cleared.' : 'API key saved locally. Full LLM conversation enabled!' }]);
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
      </div>
    );
  }

  return (
    <aside className={`fixed top-0 right-0 bottom-0 z-30 w-72 sm:w-80 ${th.panel} ${th.text} backdrop-blur-2xl border-l ${th.border} shadow-[-10px_0_32px_rgba(0,0,0,0.12)] flex flex-col text-xs select-text`}>
      <div className={`flex items-center justify-between px-3.5 py-2.5 border-b ${th.border}`}>
        <div className="flex items-center gap-2 font-semibold">
          <Bot size={15} className="text-[#d97757]" />
          <span>AI Canvas Copilot</span>
        </div>
        <div className="flex items-center gap-1">
          <button onClick={() => setLog([{ role: 'ai', text: "Chat cleared! How can I help with your canvas?" }])} title="Clear Chat" className={`p-1 rounded-md ${th.muted} hover:text-[#d97757]`}>
            <Trash2 size={13} />
          </button>
          <button onClick={() => s.set({ aiOpen: false })} title="Close" className={`p-1 rounded-md ${th.muted} hover:opacity-80`}>
            <X size={14} />
          </button>
        </div>
      </div>

      <div className={`px-3 py-2 border-b ${th.border} flex flex-wrap gap-1`}>
        {QUICK_PROMPTS.map((qp) => (
          <button key={qp} onClick={() => run(qp)} className={`px-2 py-1 rounded-lg ${th.sub} border ${th.border} text-[10px] hover:border-[#d97757] transition-colors truncate max-w-full`}>
            {qp}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-2.5">
        {log.map((m, i) => (
          <div key={i} className={`group relative rounded-xl px-3 py-2 leading-relaxed ${m.role === 'user' ? 'bg-[#d97757] text-white ml-6' : `${th.card} border ${th.border} mr-2`}`}>
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className={`text-[10px] font-semibold uppercase tracking-wider ${m.role === 'user' ? 'text-white/80' : th.muted}`}>
                {m.role === 'user' ? 'You' : 'Copilot'}
              </span>
              {m.text !== HELP_TEXT && (
                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button onClick={() => copyMsg(m.text, i)} title="Copy" className={`p-0.5 rounded ${m.role === 'user' ? 'hover:bg-white/20' : 'hover:bg-black/10'}`}>
                    {copiedIdx === i ? <Check size={11} /> : <Copy size={11} />}
                  </button>
                  {m.role === 'user' && (
                    <button onClick={() => setPrompt(m.text)} title="Reuse prompt" className="p-0.5 rounded hover:bg-white/20">
                      <CornerDownLeft size={11} />
                    </button>
                  )}
                </div>
              )}
            </div>

            {m.text === HELP_TEXT ? (
              <div className="space-y-2 pt-0.5">
                {HELP_GROUPS.map((grp) => (
                  <div key={grp.title} className={`p-2 rounded-lg ${th.sub} border ${th.border} space-y-1`}>
                    <div className="font-semibold text-[11px]">{grp.title}</div>
                    <div className="flex flex-wrap gap-1">
                      {grp.examples.map((ex) => (
                        <button key={ex} onClick={() => run(ex)} className={`text-left px-1.5 py-0.5 rounded ${th.card} border ${th.border} font-mono text-[10px] hover:border-[#d97757] break-all`}>
                          {ex}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="whitespace-pre-wrap break-words">{m.text}</div>
            )}
          </div>
        ))}
      </div>

      <form onSubmit={(e) => { e.preventDefault(); run(prompt); }} className={`p-2.5 border-t ${th.border} flex items-center gap-1.5`}>
        <input
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Ask AI or describe a flowchart..."
          className={`flex-1 px-2.5 py-2 rounded-xl border ${th.border} ${th.card} outline-none text-xs`}
        />
        <button type="submit" className="p-2 rounded-xl bg-[#d97757] text-white hover:opacity-95 shrink-0">
          <Send size={14} />
        </button>
      </form>
    </aside>
  );
};
