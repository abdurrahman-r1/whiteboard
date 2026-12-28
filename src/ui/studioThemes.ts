import { useState, useEffect } from 'react';

export type StudioThemeId =
  | 'resolve'
  | 'premiere'
  | 'aftereffects'
  | 'photoshop'
  | 'capcut'
  | 'finalcut'
  | 'avid';

export interface StudioThemeTokens {
  id: StudioThemeId;
  label: string;
  accentHex: string;
  dot: string;
  viewerBg: string;
  divider: string;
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
  fontClass: string;
  barDensity: 'compact' | 'standard' | 'spacious';
  studioWorkspacePos: 'bottom' | 'top';
  studioMediaSide: 'left' | 'right';
  wbToolDock: 'bottom' | 'left' | 'top' | 'right';
}

export const STUDIO_THEMES: Record<StudioThemeId, StudioThemeTokens> = {
  resolve: {
    id: 'resolve',
    label: 'DaVinci Resolve',
    accentHex: '#e5a93c',
    dot: 'bg-[#e5a93c]',
    viewerBg: 'bg-[#121212]',
    divider: 'divide-[#2c2c2c]',
    appBg: 'bg-[#181818] text-[#e2e2e2]',
    header: 'min-h-9 px-3 bg-[#212121] border-b border-[#2e2e2e]',
    footer: 'h-7 bg-[#1c1c1c] border-t border-[#2e2e2e]',
    bodyGap: '',
    panel: 'bg-[#212121] border-[#2e2e2e]',
    panelHeader: 'h-6 px-2.5 bg-[#262626] border-b border-[#2e2e2e]',
    subPanel: 'bg-[#1d1d1d] border border-[#2e2e2e] rounded-[3px]',
    border: 'border-[#2e2e2e]',
    radius: 'rounded-[3px]',
    radiusSm: 'rounded-[2px]',
    pillGroup: 'bg-[#141414] p-0.5 rounded-[3px] border border-[#2e2e2e]',
    btn: 'px-2 py-0.5 rounded-[3px] bg-[#2a2a2a] hover:bg-[#343434] text-[#e2e2e2] border border-[#383838] transition-colors',
    btnActive: 'px-2 py-0.5 rounded-[3px] bg-[#e5a93c]/20 text-[#f3c15f] border border-[#e5a93c]/60 font-medium transition-colors',
    primaryBtn: 'px-2.5 py-0.5 rounded-[3px] bg-[#e5a93c] hover:bg-[#f0b749] text-[#141414] font-semibold transition-colors',
    input: 'bg-[#141414] border border-[#333333] rounded-[3px] text-[#e8e8e8] focus:border-[#e5a93c] outline-none',
    accentText: 'text-[#e5a93c]',
    accentBorder: 'border-[#e5a93c]',
    playhead: 'bg-[#d94848]',
    playheadGlow: 'shadow-[0_0_6px_rgba(217,72,72,0.7)]',
    tabActive: 'h-full px-4 bg-[#292929] text-[#e5a93c] border-t-2 border-[#e5a93c] font-semibold tracking-wider uppercase text-[10px]',
    tabInactive: 'h-full px-4 text-[#8c8c8c] hover:text-[#e2e2e2] hover:bg-[#242424] border-t-2 border-transparent uppercase text-[10px] tracking-wider',
    clipVideo: 'bg-[#2a3b4c] border border-[#4a6b8a] text-[#e6f0fa] rounded-[2px]',
    clipAudio: 'bg-[#223d33] border border-[#3b6e5b] text-[#e2f5ee] rounded-[2px]',
    clipSub: 'bg-[#3b3126] border border-[#755e43] text-[#f7ede1] rounded-[2px]',
    clipSelected: 'ring-1 ring-[#e5a93c] border-[#f3c15f]',
    wbDock: 'bg-[#212121]/95 text-[#e8e8e8] border-[#363636] rounded-[4px] shadow-xl shadow-black/60',
    wbPill: 'bg-[#161616] border-[#363636] text-[#e2e2e2] rounded-[3px]',
    wbActive: 'bg-[#e5a93c] text-[#141414] font-semibold rounded-[3px]',
    wbBtn: 'text-[#e8e8e8] hover:bg-white/10 rounded-[3px]',
    wbAccent: 'text-[#e5a93c]',
    fontClass: 'font-sans tracking-tight', barDensity: 'compact', studioWorkspacePos: 'bottom', studioMediaSide: 'left', wbToolDock: 'bottom',
  },
  premiere: {
    id: 'premiere',
    label: 'Premiere Pro',
    accentHex: '#2d8ceb',
    dot: 'bg-[#2d8ceb]',
    viewerBg: 'bg-[#141416]',
    divider: 'divide-[#2f2f33]',
    appBg: 'bg-[#1c1c1e] text-[#e4e4e7]',
    header: 'min-h-9 px-3 bg-[#242427] border-b border-[#323236]',
    footer: 'h-7 bg-[#1f1f22] border-t border-[#323236]',
    bodyGap: '',
    panel: 'bg-[#242427] border-[#323236]',
    panelHeader: 'h-6 px-2.5 bg-[#2a2a2e] border-b border-[#323236]',
    subPanel: 'bg-[#202023] border border-[#323236] rounded-[3px]',
    border: 'border-[#323236]',
    radius: 'rounded-[3px]',
    radiusSm: 'rounded-[2px]',
    pillGroup: 'bg-[#171719] p-0.5 rounded-[3px] border border-[#323236]',
    btn: 'px-2 py-0.5 rounded-[3px] bg-[#2e2e32] hover:bg-[#39393e] text-[#e4e4e7] border border-[#3e3e44] transition-colors',
    btnActive: 'px-2 py-0.5 rounded-[3px] bg-[#2d8ceb]/20 text-[#6ab2ff] border border-[#2d8ceb]/70 font-medium transition-colors',
    primaryBtn: 'px-2.5 py-0.5 rounded-[3px] bg-[#2d8ceb] hover:bg-[#4299f0] text-white font-semibold transition-colors',
    input: 'bg-[#171719] border border-[#3a3a40] rounded-[3px] text-white focus:border-[#2d8ceb] outline-none',
    accentText: 'text-[#4da3ff]',
    accentBorder: 'border-[#2d8ceb]',
    playhead: 'bg-[#3b9eff]',
    playheadGlow: 'shadow-[0_0_6px_rgba(59,158,255,0.75)]',
    tabActive: 'h-full px-4 bg-[#2c2c30] text-[#6ab2ff] border-t-2 border-[#2d8ceb] font-semibold tracking-wider uppercase text-[10px]',
    tabInactive: 'h-full px-4 text-[#94949c] hover:text-white hover:bg-[#27272b] border-t-2 border-transparent uppercase text-[10px] tracking-wider',
    clipVideo: 'bg-[#355c87] border border-[#5689c2] text-white rounded-[2px]',
    clipAudio: 'bg-[#28664e] border border-[#429675] text-white rounded-[2px]',
    clipSub: 'bg-[#5c4375] border border-[#8866ab] text-white rounded-[2px]',
    clipSelected: 'ring-1 ring-white border-white',
    wbDock: 'bg-[#242427]/95 text-[#f0f0f3] border-[#3a3a40] rounded-[4px] shadow-xl shadow-black/60',
    wbPill: 'bg-[#171719] border-[#3a3a40] text-[#e4e4e7] rounded-[3px]',
    wbActive: 'bg-[#2d8ceb] text-white font-semibold rounded-[3px]',
    wbBtn: 'text-[#f0f0f3] hover:bg-white/10 rounded-[3px]',
    wbAccent: 'text-[#4da3ff]',
    fontClass: 'font-sans tracking-normal', barDensity: 'standard', studioWorkspacePos: 'top', studioMediaSide: 'left', wbToolDock: 'left',
  },
  aftereffects: {
    id: 'aftereffects',
    label: 'After Effects',
    accentHex: '#9999ff',
    dot: 'bg-[#9999ff]',
    viewerBg: 'bg-[#111113]',
    divider: 'divide-[#2b2b30]',
    appBg: 'bg-[#161618] text-[#e2e2e6]',
    header: 'min-h-9 px-3 bg-[#1f1f23] border-b border-[#2d2d33]',
    footer: 'h-7 bg-[#1b1b1f] border-t border-[#2d2d33]',
    bodyGap: '',
    panel: 'bg-[#1f1f23] border-[#2d2d33]',
    panelHeader: 'h-6 px-2.5 bg-[#25252a] border-b border-[#2d2d33]',
    subPanel: 'bg-[#1b1b1f] border border-[#2d2d33] rounded-[3px]',
    border: 'border-[#2d2d33]',
    radius: 'rounded-[3px]',
    radiusSm: 'rounded-[2px]',
    pillGroup: 'bg-[#121214] p-0.5 rounded-[3px] border border-[#2d2d33]',
    btn: 'px-2 py-0.5 rounded-[3px] bg-[#29292f] hover:bg-[#33333b] text-[#e2e2e6] border border-[#383842] transition-colors',
    btnActive: 'px-2 py-0.5 rounded-[3px] bg-[#9999ff]/20 text-[#b8b8ff] border border-[#9999ff]/60 font-medium transition-colors',
    primaryBtn: 'px-2.5 py-0.5 rounded-[3px] bg-[#8b82f6] hover:bg-[#9d95ff] text-[#121216] font-semibold transition-colors',
    input: 'bg-[#121214] border border-[#34343c] rounded-[3px] text-white focus:border-[#9999ff] outline-none',
    accentText: 'text-[#a5a5ff]',
    accentBorder: 'border-[#9999ff]',
    playhead: 'bg-[#ff4d4d]',
    playheadGlow: 'shadow-[0_0_6px_rgba(255,77,77,0.75)]',
    tabActive: 'h-full px-4 bg-[#27272d] text-[#b8b8ff] border-t-2 border-[#9999ff] font-semibold tracking-wider uppercase text-[10px]',
    tabInactive: 'h-full px-4 text-[#8d8d96] hover:text-white hover:bg-[#222227] border-t-2 border-transparent uppercase text-[10px] tracking-wider',
    clipVideo: 'bg-[#38355c] border border-[#6762a3] text-[#eeeeff] rounded-[2px]',
    clipAudio: 'bg-[#244740] border border-[#3f7a6e] text-[#e6faf6] rounded-[2px]',
    clipSub: 'bg-[#4d334c] border border-[#855883] text-[#fae8f9] rounded-[2px]',
    clipSelected: 'ring-1 ring-[#b8b8ff] border-[#b8b8ff]',
    wbDock: 'bg-[#1f1f23]/95 text-[#ececf0] border-[#36363f] rounded-[4px] shadow-xl shadow-black/60',
    wbPill: 'bg-[#121214] border-[#36363f] text-[#e2e2e6] rounded-[3px]',
    wbActive: 'bg-[#8b82f6] text-[#121216] font-semibold rounded-[3px]',
    wbBtn: 'text-[#ececf0] hover:bg-white/10 rounded-[3px]',
    wbAccent: 'text-[#a5a5ff]',
    fontClass: 'font-mono tracking-tight', barDensity: 'compact', studioWorkspacePos: 'top', studioMediaSide: 'left', wbToolDock: 'top',
  },
  photoshop: {
    id: 'photoshop',
    label: 'Photoshop CC',
    accentHex: '#2680eb',
    dot: 'bg-[#2680eb]',
    viewerBg: 'bg-[#1e1e1e]',
    divider: 'divide-[#3c3c3c]',
    appBg: 'bg-[#262626] text-[#ececec]',
    header: 'min-h-9 px-3 bg-[#323232] border-b border-[#444444]',
    footer: 'h-7 bg-[#2c2c2c] border-t border-[#444444]',
    bodyGap: '',
    panel: 'bg-[#323232] border-[#444444]',
    panelHeader: 'h-6 px-2.5 bg-[#383838] border-b border-[#444444]',
    subPanel: 'bg-[#2b2b2b] border border-[#444444] rounded-[3px]',
    border: 'border-[#444444]',
    radius: 'rounded-[3px]',
    radiusSm: 'rounded-[2px]',
    pillGroup: 'bg-[#212121] p-0.5 rounded-[3px] border border-[#444444]',
    btn: 'px-2 py-0.5 rounded-[3px] bg-[#3d3d3d] hover:bg-[#484848] text-[#f0f0f0] border border-[#4f4f4f] transition-colors',
    btnActive: 'px-2 py-0.5 rounded-[3px] bg-[#2680eb]/25 text-[#75b6ff] border border-[#2680eb] font-medium transition-colors',
    primaryBtn: 'px-2.5 py-0.5 rounded-[3px] bg-[#2680eb] hover:bg-[#378ef0] text-white font-semibold transition-colors',
    input: 'bg-[#212121] border border-[#4a4a4a] rounded-[3px] text-white focus:border-[#2680eb] outline-none',
    accentText: 'text-[#5aa7ff]',
    accentBorder: 'border-[#2680eb]',
    playhead: 'bg-[#2680eb]',
    playheadGlow: 'shadow-[0_0_6px_rgba(38,128,235,0.75)]',
    tabActive: 'h-full px-4 bg-[#3b3b3b] text-[#75b6ff] border-t-2 border-[#2680eb] font-semibold tracking-wider uppercase text-[10px]',
    tabInactive: 'h-full px-4 text-[#a6a6a6] hover:text-white hover:bg-[#363636] border-t-2 border-transparent uppercase text-[10px] tracking-wider',
    clipVideo: 'bg-[#2b4c73] border border-[#477ab8] text-white rounded-[2px]',
    clipAudio: 'bg-[#285947] border border-[#428f73] text-white rounded-[2px]',
    clipSub: 'bg-[#523c69] border border-[#8260a6] text-white rounded-[2px]',
    clipSelected: 'ring-1 ring-[#75b6ff] border-[#75b6ff]',
    wbDock: 'bg-[#323232]/95 text-[#f2f2f2] border-[#4c4c4c] rounded-[4px] shadow-xl shadow-black/50',
    wbPill: 'bg-[#212121] border-[#4c4c4c] text-[#ececec] rounded-[3px]',
    wbActive: 'bg-[#2680eb] text-white font-semibold rounded-[3px]',
    wbBtn: 'text-[#f2f2f2] hover:bg-white/10 rounded-[3px]',
    wbAccent: 'text-[#5aa7ff]',
    fontClass: 'font-sans tracking-normal', barDensity: 'compact', studioWorkspacePos: 'top', studioMediaSide: 'right', wbToolDock: 'left',
  },
  capcut: {
    id: 'capcut',
    label: 'CapCut Desktop',
    accentHex: '#00d9e0',
    dot: 'bg-[#00d9e0]',
    viewerBg: 'bg-[#0c0c0e]',
    divider: 'divide-[#27272a]',
    appBg: 'bg-[#0f0f11] text-[#f4f4f5]',
    header: 'min-h-10 px-3.5 bg-[#161619] border-b border-[#27272a]',
    footer: 'h-8 bg-[#141417] border-t border-[#27272a]',
    bodyGap: 'p-1.5 gap-1.5',
    panel: 'bg-[#161619] border border-[#27272a] rounded-lg',
    panelHeader: 'h-7 px-3 bg-[#1c1c20] border-b border-[#27272a] rounded-t-lg',
    subPanel: 'bg-[#1a1a1e] border border-[#27272a] rounded-lg',
    border: 'border-[#27272a]',
    radius: 'rounded-lg',
    radiusSm: 'rounded-md',
    pillGroup: 'bg-[#0d0d0f] p-0.5 rounded-md border border-[#27272a]',
    btn: 'px-2.5 py-1 rounded-md bg-[#222226] hover:bg-[#2c2c32] text-[#f4f4f5] border border-[#303036] transition-colors',
    btnActive: 'px-2.5 py-1 rounded-md bg-[#00d9e0]/15 text-[#00d9e0] border border-[#00d9e0]/50 font-medium transition-colors',
    primaryBtn: 'px-3 py-1 rounded-md bg-[#00d9e0] hover:bg-[#26e6ec] text-[#09090b] font-bold transition-colors',
    input: 'bg-[#0d0d0f] border border-[#2e2e34] rounded-md text-white focus:border-[#00d9e0] outline-none',
    accentText: 'text-[#00d9e0]',
    accentBorder: 'border-[#00d9e0]',
    playhead: 'bg-white',
    playheadGlow: 'shadow-[0_0_8px_rgba(255,255,255,0.75)]',
    tabActive: 'h-6 my-auto px-3.5 rounded-md bg-[#00d9e0]/15 text-[#00d9e0] border border-[#00d9e0]/40 font-semibold text-[11px]',
    tabInactive: 'h-6 my-auto px-3.5 rounded-md text-[#a1a1aa] hover:text-white hover:bg-white/10 text-[11px]',
    clipVideo: 'bg-[#18333a] border border-[#00d9e0]/45 text-[#e6fcff] rounded-md',
    clipAudio: 'bg-[#17332b] border border-[#2dd4bf]/45 text-[#e6fff9] rounded-md',
    clipSub: 'bg-[#2a2038] border border-[#c084fc]/45 text-[#f7edff] rounded-md',
    clipSelected: 'ring-2 ring-[#00d9e0] border-[#00d9e0]',
    wbDock: 'bg-[#161619]/95 text-[#f4f4f5] border-[#2e2e34] rounded-xl shadow-xl shadow-black/60',
    wbPill: 'bg-[#0d0d0f] border-[#2e2e34] text-[#f4f4f5] rounded-lg',
    wbActive: 'bg-[#00d9e0] text-[#09090b] font-bold rounded-lg',
    wbBtn: 'text-[#f4f4f5] hover:bg-white/10 rounded-lg',
    wbAccent: 'text-[#00d9e0]',
    fontClass: 'font-sans tracking-normal', barDensity: 'spacious', studioWorkspacePos: 'bottom', studioMediaSide: 'left', wbToolDock: 'bottom',
  },
  finalcut: {
    id: 'finalcut',
    label: 'Final Cut Pro',
    accentHex: '#3b82f6',
    dot: 'bg-[#ff3b30]',
    viewerBg: 'bg-[#111113]',
    divider: 'divide-[#2e2e34]',
    appBg: 'bg-[#19191c] text-[#f2f2f7]',
    header: 'min-h-9 px-3 bg-[#232327] border-b border-[#323238]',
    footer: 'h-7 bg-[#1e1e22] border-t border-[#323238]',
    bodyGap: '',
    panel: 'bg-[#232327] border-[#323238]',
    panelHeader: 'h-6 px-2.5 bg-[#29292e] border-b border-[#323238]',
    subPanel: 'bg-[#1f1f23] border border-[#323238] rounded-md',
    border: 'border-[#323238]',
    radius: 'rounded-md',
    radiusSm: 'rounded',
    pillGroup: 'bg-[#151518] p-0.5 rounded-md border border-[#323238]',
    btn: 'px-2 py-0.5 rounded bg-[#2d2d33] hover:bg-[#383840] text-[#f2f2f7] border border-[#3d3d45] transition-colors',
    btnActive: 'px-2 py-0.5 rounded bg-[#3b82f6]/25 text-[#7cb2ff] border border-[#3b82f6]/70 font-medium transition-colors',
    primaryBtn: 'px-2.5 py-0.5 rounded bg-[#3b82f6] hover:bg-[#5294ff] text-white font-semibold transition-colors',
    input: 'bg-[#151518] border border-[#3a3a42] rounded text-white focus:border-[#3b82f6] outline-none',
    accentText: 'text-[#60a5fa]',
    accentBorder: 'border-[#3b82f6]',
    playhead: 'bg-[#ff3b30]',
    playheadGlow: 'shadow-[0_0_7px_rgba(255,59,48,0.8)]',
    tabActive: 'h-full px-4 bg-[#2c2c32] text-[#7cb2ff] border-t-2 border-[#3b82f6] font-semibold tracking-wider uppercase text-[10px]',
    tabInactive: 'h-full px-4 text-[#9898a0] hover:text-white hover:bg-[#26262b] border-t-2 border-transparent uppercase text-[10px] tracking-wider',
    clipVideo: 'bg-[#24477a] border border-[#4782d9] text-white rounded',
    clipAudio: 'bg-[#1e523a] border border-[#389469] text-white rounded',
    clipSub: 'bg-[#3d3575] border border-[#6e61c7] text-white rounded',
    clipSelected: 'ring-2 ring-[#facc15] border-[#facc15]',
    wbDock: 'bg-[#232327]/95 text-[#f2f2f7] border-[#3a3a42] rounded-lg shadow-xl shadow-black/60',
    wbPill: 'bg-[#151518] border-[#3a3a42] text-[#f2f2f7] rounded-md',
    wbActive: 'bg-[#3b82f6] text-white font-semibold rounded-md',
    wbBtn: 'text-[#f2f2f7] hover:bg-white/10 rounded-md',
    wbAccent: 'text-[#60a5fa]',
    fontClass: 'font-sans tracking-normal', barDensity: 'spacious', studioWorkspacePos: 'top', studioMediaSide: 'left', wbToolDock: 'bottom',
  },
  avid: {
    id: 'avid',
    label: 'Avid Media Composer',
    accentHex: '#38bdf8',
    dot: 'bg-[#38bdf8]',
    viewerBg: 'bg-[#141517]',
    divider: 'divide-[#34373d]',
    appBg: 'bg-[#1e1f22] text-[#e5e7eb]',
    header: 'min-h-9 px-3 bg-[#282a2e] border-b border-[#383b42]',
    footer: 'h-7 bg-[#222428] border-t border-[#383b42]',
    bodyGap: '',
    panel: 'bg-[#282a2e] border-[#383b42]',
    panelHeader: 'h-6 px-2.5 bg-[#2f3237] border-b border-[#383b42]',
    subPanel: 'bg-[#232529] border border-[#383b42] rounded-[2px]',
    border: 'border-[#383b42]',
    radius: 'rounded-[2px]',
    radiusSm: 'rounded-[2px]',
    pillGroup: 'bg-[#18191c] p-0.5 rounded-[2px] border border-[#383b42]',
    btn: 'px-2 py-0.5 rounded-[2px] bg-[#32353b] hover:bg-[#3d4148] text-[#e5e7eb] border border-[#454952] transition-colors',
    btnActive: 'px-2 py-0.5 rounded-[2px] bg-[#38bdf8]/20 text-[#7dd3fc] border border-[#38bdf8]/60 font-medium transition-colors',
    primaryBtn: 'px-2.5 py-0.5 rounded-[2px] bg-[#38bdf8] hover:bg-[#5ccbff] text-[#0f172a] font-semibold transition-colors',
    input: 'bg-[#18191c] border border-[#42464f] rounded-[2px] text-white focus:border-[#38bdf8] outline-none',
    accentText: 'text-[#38bdf8]',
    accentBorder: 'border-[#38bdf8]',
    playhead: 'bg-[#f97316]',
    playheadGlow: 'shadow-[0_0_6px_rgba(249,115,22,0.75)]',
    tabActive: 'h-full px-4 bg-[#31343a] text-[#7dd3fc] border-t-2 border-[#38bdf8] font-semibold tracking-wider uppercase text-[10px]',
    tabInactive: 'h-full px-4 text-[#9ca3af] hover:text-white hover:bg-[#2b2d32] border-t-2 border-transparent uppercase text-[10px] tracking-wider',
    clipVideo: 'bg-[#29445c] border border-[#48759e] text-white rounded-[2px]',
    clipAudio: 'bg-[#254d32] border border-[#3f8556] text-white rounded-[2px]',
    clipSub: 'bg-[#4f3859] border border-[#876199] text-white rounded-[2px]',
    clipSelected: 'ring-1 ring-[#f97316] border-[#f97316]',
    wbDock: 'bg-[#282a2e]/95 text-[#f3f4f6] border-[#42464f] rounded-[3px] shadow-xl shadow-black/60',
    wbPill: 'bg-[#18191c] border-[#42464f] text-[#e5e7eb] rounded-[2px]',
    wbActive: 'bg-[#38bdf8] text-[#0f172a] font-semibold rounded-[2px]',
    wbBtn: 'text-[#f3f4f6] hover:bg-white/10 rounded-[2px]',
    wbAccent: 'text-[#38bdf8]',
    fontClass: 'font-mono tracking-tight', barDensity: 'compact', studioWorkspacePos: 'bottom', studioMediaSide: 'left', wbToolDock: 'right',
  },
};

export const STUDIO_THEME_LIST: StudioThemeTokens[] = Object.values(STUDIO_THEMES);

const STORAGE_KEY = 'openreel-studio-theme-v1';
const VALID_IDS = new Set<string>(Object.keys(STUDIO_THEMES));

export function useStudioTheme() {
  const [themeId, setThemeId] = useState<StudioThemeId>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved && VALID_IDS.has(saved)) return saved as StudioThemeId;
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
      if (next && VALID_IDS.has(next)) setThemeId(next);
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
    toggleTheme: () => {
      const ids = STUDIO_THEME_LIST.map((t) => t.id);
      const next = ids[(ids.indexOf(themeId) + 1) % ids.length];
      updateTheme(next);
    },
    theme: STUDIO_THEMES[themeId],
  };
}
