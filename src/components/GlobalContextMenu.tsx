import React, { useEffect, useState } from 'react';
import { useBoardStore } from '../store/useBoardStore';
import { useStudioTheme } from '../ui/studioThemes';
import { resolveContextMenu, type ContextMenuItem, type ContextMenuPayload } from '../utils/contextMenuBus';

export const GlobalContextMenu: React.FC<{
  mode: 'studio' | 'whiteboard';
  onSwitchMode: (next: 'studio' | 'whiteboard') => void;
}> = ({ mode, onSwitchMode }) => {
  const [menu, setMenu] = useState<ContextMenuPayload | null>(null);
  const { theme } = useStudioTheme();

  useEffect(() => {
    const onContextMenu = (e: MouseEvent) => {
      // Allow Canvas.tsx's own specialized board context menu when it handles the event
      if (e.defaultPrevented) return;
      e.preventDefault();

      const rawTarget = e.target as HTMLElement | null;
      if (!rawTarget) return;

      // 1. Native text inputs / textareas -> custom Cut / Copy / Paste / Select All menu
      if (rawTarget.tagName === 'INPUT' || rawTarget.tagName === 'TEXTAREA') {
        const inputEl = rawTarget as HTMLInputElement | HTMLTextAreaElement;
        const hasSel = (inputEl.selectionEnd ?? 0) > (inputEl.selectionStart ?? 0);
        const items: ContextMenuItem[] = [
          {
            id: 'cut',
            label: 'Cut',
            shortcut: 'Ctrl+X',
            action: () => {
              if (!hasSel) return;
              const s = inputEl.selectionStart ?? 0;
              const end = inputEl.selectionEnd ?? 0;
              navigator.clipboard?.writeText(inputEl.value.slice(s, end));
              inputEl.setRangeText('', s, end, 'end');
              inputEl.dispatchEvent(new Event('input', { bubbles: true }));
            },
          },
          {
            id: 'copy',
            label: 'Copy',
            shortcut: 'Ctrl+C',
            action: () => {
              if (!hasSel) return;
              navigator.clipboard?.writeText(inputEl.value.slice(inputEl.selectionStart ?? 0, inputEl.selectionEnd ?? 0));
            },
          },
          {
            id: 'paste',
            label: 'Paste',
            shortcut: 'Ctrl+V',
            action: () => {
              navigator.clipboard?.readText().then((txt) => {
                if (!txt) return;
                const s = inputEl.selectionStart ?? inputEl.value.length;
                const end = inputEl.selectionEnd ?? inputEl.value.length;
                inputEl.setRangeText(txt, s, end, 'end');
                inputEl.dispatchEvent(new Event('input', { bubbles: true }));
              });
            },
          },
          {
            id: 'select-all',
            label: 'Select All',
            shortcut: 'Ctrl+A',
            dividerBefore: true,
            action: () => {
              inputEl.focus();
              inputEl.select();
            },
          },
        ];
        setMenu({ x: e.clientX, y: e.clientY, title: 'Text Field', items });
        return;
      }

      // 2. Walk up DOM for [data-ctx-zone]
      const zoneEl = rawTarget.closest('[data-ctx-zone]') as HTMLElement | null;
      const zone = zoneEl?.getAttribute('data-ctx-zone') || (mode === 'whiteboard' ? 'wb-ui' : 'studio-global');
      const targetId = zoneEl?.getAttribute('data-ctx-id') || null;

      if (zoneEl) {
        const resolved = resolveContextMenu(zone, targetId, zoneEl);
        if (resolved) {
          setMenu({ ...resolved, x: e.clientX, y: e.clientY });
          return;
        }
      }

      // 3. Built-in Whiteboard UI or Studio Global fallback menu
      if (mode === 'whiteboard') {
        const st = useBoardStore.getState();
        const items: ContextMenuItem[] = [
          { id: 'wb-undo', label: 'Undo', shortcut: 'Ctrl+Z', action: () => st.undo() },
          { id: 'wb-redo', label: 'Redo', shortcut: 'Ctrl+Y', action: () => st.redo() },
          ...(st.selectedIds.length >= 2
            ? [{ id: 'wb-group', label: 'Group Selected', shortcut: 'Ctrl+G', dividerBefore: true, action: () => st.groupSelected() }]
            : []),
          { id: 'wb-grid', label: 'Cycle Grid Mode', dividerBefore: true, action: () => st.cycleGrid() },
          { id: 'wb-paper', label: 'Cycle Paper Theme', action: () => st.cyclePaper() },
          { id: 'wb-reset-cam', label: 'Reset Viewport (100%)', action: () => st.set({ camera: { x: 0, y: 0, zoom: 1 } }) },
          { id: 'to-studio', label: 'Switch to OpenReel Studio', dividerBefore: true, action: () => onSwitchMode('studio') },
        ];
        setMenu({ x: e.clientX, y: e.clientY, title: 'Whiteboard Studio', items });
      } else {
        const resolved = resolveContextMenu('studio-global', null, rawTarget);
        if (resolved) {
          setMenu({ ...resolved, x: e.clientX, y: e.clientY });
        } else {
          setMenu({
            x: e.clientX,
            y: e.clientY,
            title: 'OpenReel Studio',
            items: [
              { id: 'to-wb', label: 'Switch to Whiteboard Canvas', action: () => onSwitchMode('whiteboard') },
            ],
          });
        }
      }
    };

    const close = () => setMenu(null);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenu(null);
    };

    window.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('pointerdown', close);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('pointerdown', close);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mode, onSwitchMode]);

  if (!menu) return null;

  const left = Math.min(window.innerWidth - 224, Math.max(8, menu.x));
  const top = Math.min(window.innerHeight - (menu.items.length * 30 + 36), Math.max(8, menu.y));

  return (
    <div
      style={{ left, top }}
      onPointerDown={(e) => e.stopPropagation()}
      onContextMenu={(e) => e.preventDefault()}
      className={`fixed z-[100] w-56 ${theme.wbDock} border backdrop-blur-xl py-1 text-[11px] select-none`}
    >
      <div className={`px-3 py-1 text-[9px] font-mono uppercase tracking-wider ${theme.accentText} border-b ${theme.border} mb-0.5`}>
        {menu.title}
      </div>
      {menu.items.map((item) => (
        <React.Fragment key={item.id}>
          {item.dividerBefore && <div className="my-1 border-t border-[#22252e]" />}
          <button
            onClick={() => {
              item.action();
              setMenu(null);
            }}
            className={`w-full px-3 py-1.5 flex items-center justify-between gap-3 text-left transition-colors ${
              item.danger
                ? 'text-rose-400 hover:bg-rose-500/15'
                : 'text-zinc-200 hover:bg-amber-500/15 hover:text-amber-300'
            }`}
          >
            <span className="truncate">{item.label}</span>
            {item.shortcut && <span className="text-[10px] font-mono text-zinc-500 shrink-0">{item.shortcut}</span>}
          </button>
        </React.Fragment>
      ))}
    </div>
  );
};
