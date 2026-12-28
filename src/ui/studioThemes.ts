import { useState, useEffect } from 'react';

export type StudioThemeId = 'resolve' | 'capcut';

export interface StudioThemeTokens {
  id: StudioThemeId;
  label: string;
  // Root & Shells
  appBg: string;
  header: string;
  footer: string;
  bodyGap: string;
  // Panels & Cards
  panel: string;
  panelHeader: string;
  subPanel: string;
  border: string;
  radius: string;
  radiusSm: string;
  // Controls & Buttons
  pillGroup: string;
  btn: string;
  btnActive: string;
  primaryBtn: string;
  input: string;
  // Accents
  accentText: string;
  accentBorder: string;
  playhead: string;
  playheadGlow: string;
  // Footer Tabs
  tabActive: string;
  tabInactive: string;
  // Timeline Clips
  clipVideo: string;
  clipAudio: string;
  clipSub: string;
  clipSelected: string;
  wbDock: string;
  wbPill: string;
  wbActive: string;
  wbBtn: string;
  wbAccent: string;
}

export const STUDIO_THEMES: Record<StudioThemeId, StudioThemeTokens> = {
  resolve: {
    id: 'resolve',
    label: 'Precision Dark',
    appBg: 'bg-[#0b0c0f] text-zinc-200',
    header: 'h-9 px-3 bg-[#13151a] border-b border-[#22252d]',
    footer: 'h-7 bg-[#111317] border-t border-[#22252d]',
    bodyGap: '',
    panel: 'bg-[#121419] border-[#22252d]',
    panelHeader: 'h-6 px-2.5 bg-[#171920] border-b border-[#22252d]',
    subPanel: 'bg-[#15171e] border border-[#232630] rounded-[2px]',
    border: 'border-[#22252d]',
    radius: 'rounded-[2px]',
    radiusSm: 'rounded-[2px]',
    pillGroup: 'bg-[#0a0b0e] p-0.5 rounded-[2px] border border-[#22252d]',
    btn: 'px-2 py-0.5 rounded-[2px] bg-[#1b1e26] hover:bg-[#242833] text-zinc-300 border border-[#282c37] transition-colors',
    btnActive: 'px-2 py-0.5 rounded-[2px] bg-sky-500/15 text-sky-300 border border-sky-500/40 font-medium transition-colors',
    primaryBtn: 'px-2.5 py-0.5 rounded-[2px] bg-sky-500 hover:bg-sky-400 text-zinc-950 font-semibold transition-colors',
    input: 'bg-[#090a0d] border border-[#242832] rounded-[2px] text-zinc-200 focus:border-sky-500/60 outline-none',
    accentText: 'text-sky-400',
    accentBorder: 'border-sky-400',
    playhead: 'bg-rose-500',
    playheadGlow: 'shadow-[0_0_8px_rgba(244,63,94,0.65)]',
    tabActive: 'h-full px-4 bg-[#1a1d25] text-sky-300 border-t-2 border-sky-400 font-semibold tracking-wider uppercase text-[10px]',
    tabInactive: 'h-full px-4 text-zinc-500 hover:text-zinc-200 hover:bg-[#161820] border-t-2 border-transparent uppercase text-[10px] tracking-wider',
    clipVideo: 'bg-[#1b2838] border border-sky-500/35 text-sky-100 rounded-[2px]',
    clipAudio: 'bg-[#142925] border border-teal-500/35 text-teal-100 rounded-[2px]',
    clipSub: 'bg-[#251e35] border border-indigo-400/35 text-indigo-100 rounded-[2px]',
    clipSelected: 'ring-1 ring-sky-400 border-sky-300',
    wbDock: 'bg-[#121419]/95 text-zinc-200 border-[#22252d] rounded-[4px] shadow-none',
    wbPill: 'bg-[#171920] border-[#262a35] text-zinc-300 rounded-[2px]',
    wbActive: 'bg-sky-500/20 text-sky-300 border border-sky-500/50 rounded-[2px]',
    wbBtn: 'text-zinc-300 hover:bg-white/[0.07] rounded-[2px]',
    wbAccent: 'text-sky-400',
  },
  capcut: {
    id: 'capcut',
    label: 'Modern Glass',
    appBg: 'bg-[#090a0c] text-zinc-100',
    header: 'h-10 px-3.5 bg-[#121318] border-b border-white/[0.07]',
    footer: 'h-8 bg-[#101116] border-t border-white/[0.07]',
    bodyGap: 'p-1.5 gap-1.5',
    panel: 'bg-[#14161c] border border-white/[0.07] rounded-xl shadow-lg shadow-black/40',
    panelHeader: 'h-7 px-3 bg-white/[0.02] border-b border-white/[0.06] rounded-t-xl',
    subPanel: 'bg-[#161820] border border-white/[0.07] rounded-xl',
    border: 'border-white/[0.07]',
    radius: 'rounded-xl',
    radiusSm: 'rounded-lg',
    pillGroup: 'bg-black/40 p-0.5 rounded-lg border border-white/[0.06]',
    btn: 'px-2.5 py-1 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] text-zinc-200 transition-colors',
    btnActive: 'px-2.5 py-1 rounded-lg bg-[#00e5ff]/15 text-[#00e5ff] border border-[#00e5ff]/40 font-medium transition-colors',
    primaryBtn: 'px-3 py-1 rounded-lg bg-[#00e5ff] hover:bg-[#33ecff] text-zinc-950 font-semibold shadow-[0_0_14px_rgba(0,229,255,0.28)] transition-all',
    input: 'bg-black/45 border border-white/[0.08] rounded-lg text-zinc-100 focus:border-[#00e5ff]/60 outline-none',
    accentText: 'text-[#00e5ff]',
    accentBorder: 'border-[#00e5ff]',
    playhead: 'bg-[#00e5ff]',
    playheadGlow: 'shadow-[0_0_10px_rgba(0,229,255,0.8)]',
    tabActive: 'h-6 my-auto px-3.5 rounded-full bg-[#00e5ff]/15 text-[#00e5ff] border border-[#00e5ff]/35 font-semibold text-[11px]',
    tabInactive: 'h-6 my-auto px-3.5 rounded-full text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.05] text-[11px]',
    clipVideo: 'bg-gradient-to-r from-[#132a36] to-[#173342] border border-[#00e5ff]/40 text-cyan-50 rounded-lg',
    clipAudio: 'bg-gradient-to-r from-[#122e2b] to-[#163834] border border-emerald-400/40 text-emerald-50 rounded-lg',
    clipSub: 'bg-gradient-to-r from-[#241c38] to-[#2c2244] border border-violet-400/40 text-violet-50 rounded-lg',
    clipSelected: 'ring-2 ring-[#00e5ff] border-[#00e5ff]',
    wbDock: 'bg-[#14161c]/95 text-zinc-100 border-white/[0.08] rounded-2xl shadow-xl shadow-black/50',
    wbPill: 'bg-black/45 border-white/[0.08] text-zinc-200 rounded-xl',
    wbActive: 'bg-[#00e5ff] text-zinc-950 font-semibold shadow-[0_0_12px_rgba(0,229,255,0.35)] rounded-xl',
    wbBtn: 'text-zinc-200 hover:bg-white/[0.08] rounded-xl',
    wbAccent: 'text-[#00e5ff]',
  },
};

const STORAGE_KEY = 'openreel-studio-theme-v1';

export function useStudioTheme() {
  const [themeId, setThemeId] = useState<StudioThemeId>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === 'resolve' || saved === 'capcut') return saved;
    } catch {}
    return 'resolve';
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, themeId);
    } catch {}
  }, [themeId]);

  useEffect(() => {
    const onSync = (e: Event) => {
      const next = (e as CustomEvent<StudioThemeId>).detail;
      if (next === 'resolve' || next === 'capcut') setThemeId(next);
    };
    window.addEventListener('openreel-theme-change', onSync);
    return () => window.removeEventListener('openreel-theme-change', onSync);
  }, []);

  const updateTheme = (next: StudioThemeId) => {
    setThemeId(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
      window.dispatchEvent(new CustomEvent('openreel-theme-change', { detail: next }));
    } catch {}
  };

  return {
    themeId,
    setThemeId: updateTheme,
    toggleTheme: () => updateTheme(themeId === 'resolve' ? 'capcut' : 'resolve'),
    theme: STUDIO_THEMES[themeId],
  };
}
