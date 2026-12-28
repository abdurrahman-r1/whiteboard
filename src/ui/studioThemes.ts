import { useState, useEffect } from 'react';

export type StudioThemeId = 'resolve' | 'capcut';

export interface StudioThemeTokens {
  id: StudioThemeId;
  label: string;
  appBg: string;
  header: string;
  footer: string;
  bodyGap: string;
  panel: string;
  panelHeader: string;
  subPanel: string;
  border: string;
  radius: string;
  radiusSm: string;
  pillGroup: string;
  btn: string;
  btnActive: string;
  primaryBtn: string;
  input: string;
  accentText: string;
  accentBorder: string;
  playhead: string;
  playheadGlow: string;
  tabActive: string;
  tabInactive: string;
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
    appBg: 'bg-[#08090c] text-zinc-100',
    header: 'min-h-9 px-3 bg-[#101217] border-b border-[#272b36]',
    footer: 'h-7 bg-[#0d0f14] border-t border-[#272b36]',
    bodyGap: '',
    panel: 'bg-[#111319] border-[#272b36]',
    panelHeader: 'h-6 px-2.5 bg-[#161922] border-b border-[#272b36]',
    subPanel: 'bg-[#141720] border border-[#272b36] rounded-[3px]',
    border: 'border-[#272b36]',
    radius: 'rounded-[3px]',
    radiusSm: 'rounded-[2px]',
    pillGroup: 'bg-[#090a0e] p-0.5 rounded-[3px] border border-[#272b36]',
    btn: 'px-2 py-0.5 rounded-[3px] bg-[#1a1e29] hover:bg-[#242938] text-zinc-100 border border-[#2e3342] transition-colors',
    btnActive: 'px-2 py-0.5 rounded-[3px] bg-amber-500/20 text-amber-300 border border-amber-400/60 font-medium transition-colors',
    primaryBtn: 'px-2.5 py-0.5 rounded-[3px] bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold transition-colors',
    input: 'bg-[#08090d] border border-[#2a2f3d] rounded-[3px] text-zinc-100 focus:border-amber-400/70 outline-none',
    accentText: 'text-amber-400',
    accentBorder: 'border-amber-400',
    playhead: 'bg-amber-400',
    playheadGlow: 'shadow-[0_0_8px_rgba(251,191,36,0.75)]',
    tabActive: 'h-full px-4 bg-[#191d28] text-amber-300 border-t-2 border-amber-400 font-semibold tracking-wider uppercase text-[10px]',
    tabInactive: 'h-full px-4 text-zinc-400 hover:text-zinc-100 hover:bg-[#151822] border-t-2 border-transparent uppercase text-[10px] tracking-wider',
    clipVideo: 'bg-[#1c2433] border border-amber-400/40 text-amber-50 rounded-[3px]',
    clipAudio: 'bg-[#132622] border border-emerald-400/40 text-emerald-50 rounded-[3px]',
    clipSub: 'bg-[#251d33] border border-purple-400/40 text-purple-50 rounded-[3px]',
    clipSelected: 'ring-1 ring-amber-400 border-amber-300',
    wbDock: 'bg-[#101217]/95 text-zinc-100 border-[#2b303d] rounded-[6px] shadow-xl shadow-black/50',
    wbPill: 'bg-[#090a0e] border-[#2b303d] text-zinc-200 rounded-[4px]',
    wbActive: 'bg-amber-500/25 text-amber-300 border border-amber-400/60 rounded-[4px]',
    wbBtn: 'text-zinc-100 hover:bg-white/10 rounded-[4px]',
    wbAccent: 'text-amber-400',
  },
  capcut: {
    id: 'capcut',
    label: 'Modern Glass',
    appBg: 'bg-gradient-to-br from-[#070a14] via-[#0b1021] to-[#110c24] text-white',
    header: 'min-h-10 px-3.5 bg-slate-900/65 backdrop-blur-2xl border-b border-white/15',
    footer: 'h-8 bg-slate-900/70 backdrop-blur-2xl border-t border-white/15',
    bodyGap: 'p-2 gap-2',
    panel: 'bg-slate-900/60 backdrop-blur-2xl border border-white/15 rounded-2xl shadow-[0_8px_32px_rgba(0,0,0,0.5)]',
    panelHeader: 'h-7 px-3 bg-white/[0.04] border-b border-white/10 rounded-t-2xl',
    subPanel: 'bg-slate-900/55 backdrop-blur-xl border border-white/15 rounded-2xl shadow-inner shadow-white/[0.03]',
    border: 'border-white/15',
    radius: 'rounded-2xl',
    radiusSm: 'rounded-xl',
    pillGroup: 'bg-black/40 backdrop-blur-md p-0.5 rounded-xl border border-white/15',
    btn: 'px-2.5 py-1 rounded-xl bg-white/[0.07] hover:bg-white/[0.14] text-white border border-white/10 transition-all',
    btnActive: 'px-2.5 py-1 rounded-xl bg-cyan-400/20 text-cyan-200 border border-cyan-300/50 font-medium shadow-[0_0_12px_rgba(34,211,238,0.2)] transition-all',
    primaryBtn: 'px-3 py-1 rounded-xl bg-gradient-to-r from-cyan-400 to-violet-500 hover:from-cyan-300 hover:to-violet-400 text-slate-950 font-bold shadow-[0_0_18px_rgba(56,189,248,0.4)] transition-all',
    input: 'bg-black/45 border border-white/15 rounded-xl text-white focus:border-cyan-300/70 outline-none',
    accentText: 'text-cyan-300',
    accentBorder: 'border-cyan-300',
    playhead: 'bg-cyan-300',
    playheadGlow: 'shadow-[0_0_12px_rgba(103,232,249,0.9)]',
    tabActive: 'h-6 my-auto px-3.5 rounded-full bg-gradient-to-r from-cyan-400/25 to-violet-500/25 text-cyan-200 border border-cyan-300/45 font-semibold text-[11px]',
    tabInactive: 'h-6 my-auto px-3.5 rounded-full text-slate-300 hover:text-white hover:bg-white/10 text-[11px]',
    clipVideo: 'bg-gradient-to-r from-cyan-950/80 to-indigo-950/80 border border-cyan-300/45 text-cyan-50 rounded-xl backdrop-blur-md',
    clipAudio: 'bg-gradient-to-r from-emerald-950/80 to-teal-950/80 border border-emerald-300/45 text-emerald-50 rounded-xl backdrop-blur-md',
    clipSub: 'bg-gradient-to-r from-fuchsia-950/80 to-purple-950/80 border border-fuchsia-300/45 text-fuchsia-50 rounded-xl backdrop-blur-md',
    clipSelected: 'ring-2 ring-cyan-300 border-cyan-200',
    wbDock: 'bg-slate-900/70 text-white border-white/20 rounded-2xl backdrop-blur-2xl shadow-[0_10px_36px_rgba(0,0,0,0.55)]',
    wbPill: 'bg-black/45 border-white/15 text-white rounded-xl',
    wbActive: 'bg-gradient-to-r from-cyan-400 to-violet-500 text-slate-950 font-bold shadow-[0_0_14px_rgba(34,211,238,0.4)] rounded-xl',
    wbBtn: 'text-white hover:bg-white/12 rounded-xl',
    wbAccent: 'text-cyan-300',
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
