import React, { useEffect, useState } from 'react';
import { Keyboard, RotateCcw, X } from 'lucide-react';
import { UI_THEMES, useBoardStore } from '../store/useBoardStore';

export const ShortcutsModal: React.FC = () => {
  const s = useBoardStore();
  const [listening, setListening] = useState<string | null>(null);
  const [chordPrefix, setChordPrefix] = useState<string | null>(null);
  const [filterQuery, setFilterQuery] = useState('');
  const [error, setError] = useState<string | null>(null);
  const th = UI_THEMES[s.paper];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey && (e.key === '?' || e.key === '/')) {
        e.preventDefault();
        e.stopImmediatePropagation();
        s.set({ shortcutsOpen: !useBoardStore.getState().shortcutsOpen });
        setListening(null);
        setError(null);
        return;
      }
      if (!useBoardStore.getState().shortcutsOpen) return;
      e.stopImmediatePropagation();

      if (e.key === 'Escape') {
        e.preventDefault();
        if (listening) { setListening(null); setError(null); }
        else s.set({ shortcutsOpen: false });
        return;
      }

      if (listening && !['Control', 'Shift', 'Alt', 'Meta'].includes(e.key) && e.key.length === 1) {
        e.preventDefault();
        const mods = [e.ctrlKey || e.metaKey ? 'ctrl' : '', e.altKey ? 'alt' : '', e.shiftKey ? 'shift' : ''].filter(Boolean);
        const keyChar = e.key.trim().toLowerCase();
        if (!keyChar) return;
        if (!mods.length && !chordPrefix) {
          setChordPrefix(keyChar);
          return;
        }
        const k = chordPrefix && !mods.length ? `${chordPrefix}>${keyChar}` : [...mods, keyChar].join('+');
        setChordPrefix(null);
        const ok = s.setShortcutKey(listening, k);
        if (!ok) {
          const taken = Object.entries(useBoardStore.getState().shortcuts).find(
            ([id, cfg]) => id !== listening && cfg.key.trim().toLowerCase() === k
          );
          setError(`"${k.toUpperCase()}" is already assigned to ${taken ? taken[1].label : 'another command'}`);
          return;
        }
        setListening(null);
        setError(null);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [s, listening]);

  if (!s.shortcutsOpen) return null;

  return (
    <div
      onWheel={(e) => e.stopPropagation()}
      onClick={() => { setListening(null); setError(null); s.set({ shortcutsOpen: false }); }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/25 backdrop-blur-[2px] p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-md max-h-[82vh] flex flex-col ${th.panel} ${th.text} backdrop-blur-xl border ${th.border} rounded-2xl shadow-[0_24px_60px_rgba(0,0,0,0.22)] overflow-hidden transition-colors`}
      >
        <div className={`shrink-0 flex items-center justify-between px-4 py-3 border-b ${th.border}`}>
          <div className="flex items-center gap-2 text-xs font-semibold tracking-wider">
            <Keyboard size={15} className="text-[#d97757]" />
            <span>KEYBOARD SHORTCUTS</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button onClick={() => { setListening(null); setError(null); s.resetShortcuts(); }} className={`flex items-center gap-1 px-2.5 py-1 rounded-lg ${th.sub} ${th.muted} text-[11px] font-medium hover:opacity-85 transition-opacity`}>
              <RotateCcw size={12} /><span>Reset Defaults</span>
            </button>
            <button onClick={() => { setListening(null); setError(null); s.set({ shortcutsOpen: false }); }} className={`p-1 rounded-lg ${th.muted} hover:opacity-80`}>
              <X size={15} />
            </button>
          </div>
        </div>

        {error && <div className="shrink-0 px-4 py-2 bg-red-500/15 border-b border-red-500/30 text-[11px] font-medium text-red-400">{error}</div>}

        <div className={`shrink-0 px-3 py-2 border-b ${th.border}`}>
          <input
            value={filterQuery}
            onChange={(e) => setFilterQuery(e.target.value)}
            placeholder="Filter shortcuts by action or key…"
            className={`w-full px-2.5 py-1.5 rounded-lg border ${th.border} ${th.card} text-xs outline-none`}
          />
        </div>

        <div className="flex-1 min-h-0 p-3 overflow-y-auto overscroll-contain space-y-1.5">
          {Object.entries(s.shortcuts)
            .filter(([, cfg]) => {
              const q = filterQuery.trim().toLowerCase();
              return !q || cfg.label.toLowerCase().includes(q) || cfg.key.toLowerCase().includes(q);
            })
            .map(([id, cfg]) => {
            const isRebinding = listening === id;
            return (
              <div key={id} className={`flex items-center justify-between px-3 py-2 rounded-xl border ${th.border} text-xs transition-colors ${cfg.enabled ? th.card : `${th.sub} opacity-55`}`}>
                <div className="flex items-center gap-2">
                  <span className="font-medium">{cfg.label}</span>
                  <span className={`text-[9px] font-mono uppercase px-1.5 py-0.2 rounded ${cfg.key.includes('>') ? 'bg-sky-500/15 text-sky-400' : cfg.key.includes('+') ? 'bg-amber-500/15 text-amber-400' : 'bg-white/[0.05] text-zinc-400'}`}>
                    {cfg.key.includes('>') ? 'Chord' : cfg.key.includes('+') ? 'Combo' : 'Single'}
                  </span>
                </div>
                <div className="flex items-center gap-2.5">
                  <button
                    onClick={() => { if (isRebinding && chordPrefix) { s.setShortcutKey(id, chordPrefix); setChordPrefix(null); setListening(null); return; } setError(null); setChordPrefix(null); setListening(isRebinding ? null : id); }}
                    className={`min-w-[34px] px-2 py-0.5 rounded-md font-mono text-[11px] uppercase border transition-all ${
                      isRebinding ? 'bg-[#d97757] text-white border-[#d97757] animate-pulse' : `${th.sub} ${th.text} ${th.border}`
                    }`}
                  >
                    {isRebinding ? (chordPrefix ? `${chordPrefix.toUpperCase()} > ?` : '...') : cfg.key.replace(/\+/g, ' + ').replace(/>/g, ' › ')}
                  </button>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={cfg.enabled}
                    onClick={() => s.toggleShortcut(id)}
                    className={`w-8 h-4.5 rounded-full p-0.5 transition-colors flex items-center ${cfg.enabled ? 'bg-[#d97757] justify-end' : 'bg-neutral-500/40 justify-start'}`}
                  >
                    <span className="w-3.5 h-3.5 rounded-full bg-white shadow-xs" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className={`shrink-0 px-4 py-2.5 ${th.sub} border-t ${th.border} flex justify-between text-[11px] ${th.muted}`}>
          <span>Alt+Key for combo, or press 2 keys for a chord (or click again to save single)</span>
          <span>Toggle <kbd className="font-mono font-semibold">Alt + ?</kbd></span>
        </div>
      </div>
    </div>
  );
};
