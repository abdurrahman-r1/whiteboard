import React from 'react';
import { ArrowDown, ArrowUp, RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import { useStudioTheme } from '../ui/studioThemes';
import {
  ALL_STUDIO_ITEMS,
  ALL_WB_ITEMS,
  type BarDensity,
  type FontChoice,
  type WbToolDock,
  useBarCustomizer,
} from '../ui/useBarCustomizer';

export const CustomizeBarsModal: React.FC<{
  open: boolean;
  onClose: () => void;
  context: 'studio' | 'whiteboard';
}> = ({ open, onClose, context }) => {
  const { themeId, theme } = useStudioTheme();
  const {
    cfg,
    update,
    resetBars,
    density,
    studioWorkspacePos,
    studioMediaSide,
    wbToolDock,
  } = useBarCustomizer(themeId);

  if (!open) return null;

  const toggleItem = <T extends string>(list: T[], id: T): T[] =>
    list.includes(id) ? list.filter((x) => x !== id) : [...list, id];

  const moveItem = <T extends string>(list: T[], id: T, dir: -1 | 1): T[] => {
    const idx = list.indexOf(id);
    if (idx < 0) return list;
    const swap = idx + dir;
    if (swap < 0 || swap >= list.length) return list;
    const copy = [...list];
    [copy[idx], copy[swap]] = [copy[swap], copy[idx]];
    return copy;
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[9998] bg-black/70 backdrop-blur-sm flex items-center justify-center p-3"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-lg max-h-[86dvh] overflow-y-auto ${theme.panel} border ${theme.border} p-4 text-xs text-zinc-100 shadow-2xl space-y-3.5`}
      >
        <div className={`flex items-center justify-between pb-2 border-b ${theme.border}`}>
          <div className="flex items-center gap-2 font-semibold">
            <SlidersHorizontal className={`w-4 h-4 ${theme.accentText}`} />
            <span>Customize Bars, Orientation & Typography</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button onClick={resetBars} className={`${theme.btn} flex items-center gap-1 text-[10px]`}>
              <RotateCcw className="w-3 h-3" /> Reset
            </button>
            <button onClick={onClose} className={theme.primaryBtn}>
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <label className="flex items-center justify-between p-2 rounded bg-black/25 border border-white/10 cursor-pointer">
          <div>
            <div className="font-medium">Auto-Morph Layout with NLE Theme</div>
            <div className="text-[10px] text-zinc-400">
              Automatically adapts bar size, placement & font when switching Resolve, Premiere, AE, Photoshop, etc.
            </div>
          </div>
          <input
            type="checkbox"
            checked={cfg.followThemeLayout}
            onChange={(e) => update({ followThemeLayout: e.target.checked })}
            className="w-4 h-4 accent-amber-400"
          />
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div className="space-y-1">
            <div className="text-[10px] uppercase tracking-wider text-zinc-400 font-semibold">Bar Size / Density</div>
            <div className={`grid grid-cols-3 gap-1 ${theme.pillGroup}`}>
              {(['compact', 'standard', 'spacious'] as BarDensity[]).map((d) => (
                <button
                  key={d}
                  onClick={() => update({ followThemeLayout: false, density: d })}
                  className={density === d ? theme.btnActive : 'py-1 text-[10px] text-zinc-400 hover:text-white capitalize'}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <div className="text-[10px] uppercase tracking-wider text-zinc-400 font-semibold">Typography</div>
            <div className={`grid grid-cols-4 gap-1 ${theme.pillGroup}`}>
              {(['theme', 'sans', 'mono', 'serif'] as FontChoice[]).map((f) => (
                <button
                  key={f}
                  onClick={() => update({ font: f })}
                  className={cfg.font === f ? theme.btnActive : 'py-1 text-[10px] text-zinc-400 hover:text-white capitalize'}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <div className="text-[10px] uppercase tracking-wider text-zinc-400 font-semibold">Whiteboard Tool Orientation</div>
            <div className={`grid grid-cols-4 gap-1 ${theme.pillGroup}`}>
              {(['bottom', 'left', 'top', 'right'] as WbToolDock[]).map((pos) => (
                <button
                  key={pos}
                  onClick={() => update({ followThemeLayout: false, wbToolDock: pos })}
                  className={wbToolDock === pos ? theme.btnActive : 'py-1 text-[10px] text-zinc-400 hover:text-white capitalize'}
                >
                  {pos}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <div className="text-[10px] uppercase tracking-wider text-zinc-400 font-semibold">Studio Workspace & Media</div>
            <div className="grid grid-cols-2 gap-1">
              <button
                onClick={() =>
                  update({
                    followThemeLayout: false,
                    studioWorkspacePos: studioWorkspacePos === 'bottom' ? 'top' : 'bottom',
                  })
                }
                className={theme.btn}
              >
                Tabs: {studioWorkspacePos === 'top' ? 'Top' : 'Bottom'}
              </button>
              <button
                onClick={() =>
                  update({
                    followThemeLayout: false,
                    studioMediaSide: studioMediaSide === 'left' ? 'right' : 'left',
                  })
                }
                className={theme.btn}
              >
                Pool: {studioMediaSide === 'left' ? 'Left' : 'Right'}
              </button>
            </div>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="text-[10px] uppercase tracking-wider text-zinc-400 font-semibold">
            {context === 'studio' ? 'Studio Top Bar Items (Toggle & Reorder)' : 'Whiteboard Bar Items (Toggle & Reorder)'}
          </div>
          <div className="space-y-1 max-h-48 overflow-y-auto pr-1">
            {context === 'studio'
              ? ALL_STUDIO_ITEMS.map((item) => {
                  const active = cfg.studioItems.includes(item.id);
                  return (
                    <div key={item.id} className="flex items-center justify-between px-2 py-1 rounded bg-black/25 border border-white/5">
                      <label className="flex items-center gap-2 cursor-pointer flex-1">
                        <input
                          type="checkbox"
                          checked={active}
                          onChange={() => update({ studioItems: toggleItem(cfg.studioItems, item.id) })}
                        />
                        <span>{item.label}</span>
                      </label>
                      {active && (
                        <div className="flex gap-1">
                          <button onClick={() => update({ studioItems: moveItem(cfg.studioItems, item.id, -1) })} className="p-0.5 hover:bg-white/10 rounded"><ArrowUp className="w-3 h-3" /></button>
                          <button onClick={() => update({ studioItems: moveItem(cfg.studioItems, item.id, 1) })} className="p-0.5 hover:bg-white/10 rounded"><ArrowDown className="w-3 h-3" /></button>
                        </div>
                      )}
                    </div>
                  );
                })
              : ALL_WB_ITEMS.map((item) => {
                  const active = cfg.wbItems.includes(item.id);
                  return (
                    <div key={item.id} className="flex items-center justify-between px-2 py-1 rounded bg-black/25 border border-white/5">
                      <label className="flex items-center gap-2 cursor-pointer flex-1">
                        <input
                          type="checkbox"
                          checked={active}
                          onChange={() => update({ wbItems: toggleItem(cfg.wbItems, item.id) })}
                        />
                        <span>{item.label}</span>
                      </label>
                      {active && (
                        <div className="flex gap-1">
                          <button onClick={() => update({ wbItems: moveItem(cfg.wbItems, item.id, -1) })} className="p-0.5 hover:bg-white/10 rounded"><ArrowUp className="w-3 h-3" /></button>
                          <button onClick={() => update({ wbItems: moveItem(cfg.wbItems, item.id, 1) })} className="p-0.5 hover:bg-white/10 rounded"><ArrowDown className="w-3 h-3" /></button>
                        </div>
                      )}
                    </div>
                  );
                })}
          </div>
        </div>
      </div>
    </div>
  );
};
