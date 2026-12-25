import React, { useEffect, useState } from 'react';
import { Keyboard, RotateCcw, X } from 'lucide-react';
import { useBoardStore } from '../store/useBoardStore';

export const ShortcutsModal: React.FC = () => {
  const s = useBoardStore();
  const [listening, setListening] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey && (e.key === '?' || e.key === '/')) {
        e.preventDefault();
        e.stopImmediatePropagation();
        s.set({ shortcutsOpen: !s.shortcutsOpen });
        setListening(null);
        setError(null);
        return;
      }
      if (!s.shortcutsOpen) return;
      e.stopImmediatePropagation();

      if (e.key === 'Escape') {
        e.preventDefault();
        if (listening) { setListening(null); setError(null); }
        else s.set({ shortcutsOpen: false });
        return;
      }

      if (listening && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        const k = e.key.trim().toLowerCase();
        if (!k) return;
        const current = useBoardStore.getState().shortcuts;
        const taken = Object.entries(current).find(
          ([id, cfg]) => id !== listening && cfg.key.trim().toLowerCase() === k
        );
        if (taken) {
          setError(`"${k.toUpperCase()}" is already assigned to ${taken[1].label}`);
          return;
        }
        s.setShortcutKey(listening, k);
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
      onClick={() => { setListening(null); setError(null); s.set({ shortcutsOpen: false }); }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/20 backdrop-blur-[2px] p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[82vh] flex flex-col bg-[#fcfbf9]/95 backdrop-blur-xl border border-[#e6e3da] rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.12)] overflow-hidden text-[#1f1e1d]"
      >
        <div className="shrink-0 flex items-center justify-between px-4 py-3 border-b border-[#ece9e1]">
          <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-[#1f1e1d]">
            <Keyboard size={15} className="text-[#d97757]" />
            <span>KEYBOARD SHORTCUTS</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => { setListening(null); setError(null); s.resetShortcuts(); }}
              title="Reset to Defaults"
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#f0eee6] hover:bg-[#e6e3da] text-[11px] font-medium text-[#5c5a55] hover:text-[#1f1e1d] transition-colors"
            >
              <RotateCcw size={12} />
              <span>Reset Defaults</span>
            </button>
            <button
              onClick={() => { setListening(null); setError(null); s.set({ shortcutsOpen: false }); }}
              className="p-1 rounded-lg hover:bg-[#f0eee6] text-[#5c5a55] hover:text-[#1f1e1d]"
            >
              <X size={15} />
            </button>
          </div>
        </div>

        {error && (
          <div className="shrink-0 px-4 py-2 bg-red-50 border-b border-red-100 text-[11px] font-medium text-red-600">
            {error}
          </div>
        )}

        <div className="flex-1 min-h-0 p-3 overflow-y-auto overscroll-contain space-y-1.5">
          {Object.entries(s.shortcuts).map(([id, cfg]) => {
            const isRebinding = listening === id;
            return (
              <div
                key={id}
                className={`flex items-center justify-between px-3 py-2 rounded-xl border text-xs transition-colors ${
                  cfg.enabled ? 'bg-white/70 border-[#ece9e1]' : 'bg-[#f4f2eb]/60 border-transparent opacity-60'
                }`}
              >
                <span className="font-medium text-[#1f1e1d]">{cfg.label}</span>

                <div className="flex items-center gap-2.5">
                  <button
                    onClick={() => { setError(null); setListening(isRebinding ? null : id); }}
                    title="Click to rebind key"
                    className={`min-w-[34px] px-2 py-0.5 rounded-md font-mono text-[11px] uppercase border transition-all ${
                      isRebinding
                        ? 'bg-[#d97757] text-white border-[#d97757] animate-pulse'
                        : 'bg-[#f5f3ec] hover:bg-[#ebe8df] text-[#1f1e1d] border-[#dcd9d0]'
                    }`}
                  >
                    {isRebinding ? '...' : cfg.key}
                  </button>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={cfg.enabled}
                    onClick={() => s.toggleShortcut(id)}
                    className={`w-8 h-4.5 rounded-full p-0.5 transition-colors flex items-center ${
                      cfg.enabled ? 'bg-[#d97757] justify-end' : 'bg-[#d6d3cb] justify-start'
                    }`}
                  >
                    <span className="w-3.5 h-3.5 rounded-full bg-white shadow-xs" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="shrink-0 px-4 py-2.5 bg-[#f5f3ec]/80 border-t border-[#ece9e1] flex flex-wrap justify-between gap-2 text-[11px] text-[#5c5a55]">
          <span>Click any keycap to rebind (unique keys only)</span>
          <span>Toggle <kbd className="font-mono font-semibold">Alt + ?</kbd></span>
        </div>
      </div>
    </div>
  );
};
