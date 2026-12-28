import React, { useState } from 'react';
import { Activity, Bot, Check, Copy, CornerDownLeft, Send, Sparkles, ThumbsDown, ThumbsUp, Trash2, X } from 'lucide-react';
import { useStudioTheme } from '../ui/studioThemes';
import { UI_THEMES, useBoardStore } from '../store/useBoardStore';
import type { NeuralDiagnostic } from '../utils/bayesianNeuralEngine';
import { HELP_GROUPS, HELP_TEXT, provideNeuralFeedback, runNeuralCommandWithDiagnostics } from '../utils/neuralAgent';

const QUICK_PROMPTS = [
  'Analyze my chart & forecast',
  'Plot y = sin(x) * exp(-0.15*x)',
  'First intake, then review, finally approve',
  'Cluster sticky notes by color',
];

export const AICopilot: React.FC = () => {
  const s = useBoardStore();
  const [prompt, setPrompt] = useState('');
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [showBrain, setShowBrain] = useState(true);
  const [qwenOpen, setQwenOpen] = useState(false);
  const [qwenUrl, setQwenUrl] = useState(() => localStorage.getItem('wb-qwen-url') || 'https://huggingface.co');
  const [qwenKey, setQwenKey] = useState(() => localStorage.getItem('wb-qwen-key') || '');
  const [qwenModel, setQwenModel] = useState(() => localStorage.getItem('wb-qwen-model') || 'Qwen/Qwen2.5-72B-Instruct');
  const [thinking, setThinking] = useState(false);
  const [diag, setDiag] = useState<NeuralDiagnostic | null>(null);
  const [ratedIdx, setRatedIdx] = useState<Record<number, 'up' | 'down'>>({});
  const [log, setLog] = useState<Array<{ role: 'user' | 'ai'; text: string; diagnostic?: NeuralDiagnostic }>>([
    { role: 'ai', text: "Hi! I'm powered by a local Backprop + Bayesian neural engine (<2 ms, zero storage). Ask me to forecast charts, plot equations, build flowcharts, or organize your board." },
  ]);
  const th = UI_THEMES[s.paper];
  const { theme: st } = useStudioTheme();

  const run = async (text: string) => {
    const q = text.trim();
    if (!q) return;
    if (/^(clear\s*chat|reset\s*chat|wipe\s*chat)$/i.test(q)) {
      setLog([{ role: 'ai', text: "Fresh slate! What would you like to analyze, plot, or diagram next?" }]);
      setPrompt('');
      return;
    }
    if (qwenKey.trim()) {
      setThinking(true);
      setLog((prev) => [...prev.slice(-18), { role: 'user', text: q }]);
      setPrompt('');
      try {
        const res = await fetch(qwenUrl.trim(), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${qwenKey.trim()}` },
          body: JSON.stringify({
            model: qwenModel.trim() || 'Qwen/Qwen2.5-72B-Instruct',
            messages: [
              { role: 'system', content: 'You are Qwen, an intelligent whiteboard & video studio assistant. If the user asks to draw a shape, chart, sticky note, or flowchart, output a short canvas command on line 1 (e.g. "draw circle", "add sticky note ...", "plot y = sin(x)") followed by a concise helpful reply. For conversational messages like "no", reply naturally without drawing anything.' },
              { role: 'user', content: q },
            ],
            max_tokens: 220,
          }),
        });
        const data = await res.json();
        const content: string = data?.choices?.[0]?.message?.content?.trim() || '';
        if (content) {
          const firstLine = content.split('\n')[0];
          const cmdMatch = /^(draw|add|create|plot|graph|flowchart|mindmap|cluster|undo|clear)\b/i.test(firstLine);
          if (cmdMatch) runNeuralCommandWithDiagnostics(firstLine);
          setLog((prev) => [...prev.slice(-18), { role: 'ai', text: content }]);
          setThinking(false);
          return;
        }
      } catch {
        // Fall back to local neural agent seamlessly
      }
      setThinking(false);
    }
    const { reply, diagnostic } = runNeuralCommandWithDiagnostics(q);
    setDiag(diagnostic);
    setLog((prev) => [...prev.slice(-18), { role: 'user', text: q }, { role: 'ai', text: reply, diagnostic }]);
    setPrompt('');
  };

  const handleFeedback = (idx: number, positive: boolean) => {
    if (ratedIdx[idx]) return;
    const updated = provideNeuralFeedback(positive);
    if (updated) setDiag(updated);
    setRatedIdx((prev) => ({ ...prev, [idx]: positive ? 'up' : 'down' }));
  };

  const copyMsg = (text: string, idx: number) => {
    navigator.clipboard?.writeText(text);
    setCopiedIdx(idx);
    setTimeout(() => setCopiedIdx((cur) => (cur === idx ? null : cur)), 1400);
  };

  if (!s.aiOpen) {
    return (
      <div className="fixed bottom-4 right-4 z-20">
        <button
          onClick={() => s.set({ aiOpen: true })}
          className={`flex items-center gap-1.5 px-3 py-2 ${st.wbDock} backdrop-blur-xl border shadow-[0_6px_22px_rgba(0,0,0,0.12)] hover:border-sky-400/60 active:scale-95 transition-all text-xs font-medium`}
        >
          <Sparkles size={14} className={st.wbAccent} />
          <span>AI</span>
        </button>
      </div>
    );
  }
  return (
    <aside className={`fixed top-0 right-0 bottom-0 z-30 w-72 sm:w-80 ${th.panel} ${th.text} backdrop-blur-2xl border-l ${th.border} shadow-[-10px_0_32px_rgba(0,0,0,0.12)] flex flex-col text-xs select-text`}>
      <div className={`flex items-center justify-between px-3.5 py-2.5 border-b ${th.border}`}>
        <div className="flex items-center gap-2 font-semibold">
          <Bot size={15} className={st.wbAccent} />
          <span>Bayesian Neural Copilot</span>
        </div>
        <div className="flex items-center gap-1">
          <button onClick={() => setQwenOpen((v) => !v)} title="Configure Qwen 2.5 API" className={`px-1.5 py-0.5 rounded text-[10px] font-mono border ${qwenKey ? 'border-emerald-400/50 text-emerald-300' : 'border-white/15 opacity-75'}`}>Qwen</button>
          <button onClick={() => setShowBrain((v) => !v)} title="Toggle Neural & Bayesian Inspector" className={`p-1 rounded-md ${showBrain ? st.wbAccent : th.muted}`}>
            <Activity size={13} />
          </button>
          <button onClick={() => setLog([{ role: 'ai', text: "Chat cleared! How can I help with your canvas?" }])} title="Clear Chat" className={`p-1 rounded-md ${th.muted} hover:opacity-80`}>
            <Trash2 size={13} />
          </button>
          <button onClick={() => s.set({ aiOpen: false })} title="Close" className={`p-1 rounded-md ${th.muted} hover:opacity-80`}>
            <X size={14} />
          </button>
        </div>
      </div>

      {qwenOpen && (
        <div className={`px-3 py-2 border-b ${th.border} ${th.sub} space-y-1.5 text-[10px]`}>
          <div className="font-semibold flex justify-between">
            <span>Qwen 2.5 Endpoint (OpenAI-Compatible)</span>
            <span className="opacity-70">{qwenKey ? 'Active' : 'Local Fallback'}</span>
          </div>
          <input value={qwenUrl} onChange={(e) => { setQwenUrl(e.target.value); localStorage.setItem('wb-qwen-url', e.target.value); }} placeholder="API URL" className="w-full px-2 py-1 rounded bg-black/30 border border-white/15 text-[10px]" />
          <div className="flex gap-1">
            <input value={qwenModel} onChange={(e) => { setQwenModel(e.target.value); localStorage.setItem('wb-qwen-model', e.target.value); }} placeholder="Model" className="w-1/2 px-2 py-1 rounded bg-black/30 border border-white/15 text-[10px]" />
            <input type="password" value={qwenKey} onChange={(e) => { setQwenKey(e.target.value); localStorage.setItem('wb-qwen-key', e.target.value); }} placeholder="API Key (HF/OpenRouter)" className="w-1/2 px-2 py-1 rounded bg-black/30 border border-white/15 text-[10px]" />
          </div>
        </div>
      )}
      {thinking && <div className="px-3 py-1 text-[10px] opacity-75 animate-pulse">Qwen is thinking...</div>}
      {showBrain && (
        <div className={`px-3 py-2 border-b ${th.border} ${th.sub} space-y-1 text-[10px]`}>
          <div className="flex items-center justify-between font-semibold">
            <span className={st.wbAccent}>Adam MLP + Dirichlet-Bayes</span>
            <span className={th.muted}>{diag ? `${diag.stepsTrained} steps · loss ${diag.lastLoss}` : 'Ready (<2ms)'}</span>
          </div>
          {diag ? (
            <>
              <div className="flex items-center justify-between">
                <span>Posterior: <strong>{diag.intent}</strong> ({diag.confidencePct}%)</span>
                <span className={th.muted}>H = {diag.entropy}b</span>
              </div>
              <div className="flex gap-1 flex-wrap pt-0.5">
                {diag.top3.map((t) => (
                  <span key={t.intent} className={`px-1.5 py-0.5 rounded ${th.card} border ${th.border}`}>
                    {t.intent}: {Math.round(t.prob * 100)}%
                  </span>
                ))}
              </div>
            </>
          ) : (
            <div className={th.muted}>Send a prompt or rate a reply to watch live posterior & Adam loss updates.</div>
          )}
        </div>
      )}

      <div className={`px-3 py-2 border-b ${th.border} flex flex-wrap gap-1`}>
        {QUICK_PROMPTS.map((qp) => (
          <button key={qp} onClick={() => run(qp)} className={`px-2 py-1 rounded-lg ${th.sub} border ${th.border} text-[10px] hover:border-sky-400/60 transition-colors truncate max-w-full`}>
            {qp}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-2.5">
        {log.map((m, i) => (
          <div key={i} className={`group relative rounded-xl px-3 py-2 leading-relaxed ${m.role === 'user' ? '${st.wbActive} ml-6' : `${th.card} border ${th.border} mr-2`}`}>
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className={`text-[10px] font-semibold uppercase tracking-wider ${m.role === 'user' ? 'text-white/80' : th.muted}`}>
                {m.role === 'user' ? 'You' : 'Neural Engine'}
              </span>
              {m.text !== HELP_TEXT && (
                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  {m.role === 'ai' && i > 0 && (
                    <>
                      <button onClick={() => handleFeedback(i, true)} title="Reinforce Backprop (+)" className={`p-0.5 rounded ${ratedIdx[i] === 'up' ? 'text-emerald-500' : 'hover:bg-black/10'}`}>
                        <ThumbsUp size={11} />
                      </button>
                      <button onClick={() => handleFeedback(i, false)} title="Corrective Backprop (-)" className={`p-0.5 rounded ${ratedIdx[i] === 'down' ? 'text-rose-500' : 'hover:bg-black/10'}`}>
                        <ThumbsDown size={11} />
                      </button>
                    </>
                  )}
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
                        <button key={ex} onClick={() => run(ex)} className={`text-left px-1.5 py-0.5 rounded ${th.card} border ${th.border} font-mono text-[10px] hover:border-sky-400/60 break-all`}>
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
          placeholder="Forecast chart, plot math, or diagram..."
          className={`flex-1 px-2.5 py-2 rounded-xl border ${th.border} ${th.card} outline-none text-xs`}
        />
        <button type="submit" className="p-2 rounded-xl ${st.wbActive} hover:opacity-95 shrink-0">
          <Send size={14} />
        </button>
      </form>
    </aside>
  );
};
