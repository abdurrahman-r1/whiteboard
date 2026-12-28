import React, { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { UI_THEMES, useBoardStore } from '../store/useBoardStore';

interface TipBtnProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  shortcut?: string;
  placement?: 'top' | 'bottom' | 'right';
}

export const TipBtn: React.FC<TipBtnProps> = ({
  label,
  shortcut,
  placement = 'top',
  className = '',
  children,
  onMouseEnter,
  onMouseLeave,
  ...rest
}) => {
  const paper = useBoardStore((s) => s.paper);
  const th = UI_THEMES[paper];
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const [pos, setPos] = useState<{ x: number; y: number; side: 'top' | 'bottom' | 'right' } | null>(null);

  const showTip = () => {
    const r = btnRef.current?.getBoundingClientRect();
    if (!r) return;
    const side = placement === 'top' && r.top < 64 ? 'bottom' : placement;
    const cx = Math.min(window.innerWidth - 72, Math.max(72, r.left + r.width / 2));
    if (side === 'bottom') {
      setPos({ x: cx, y: r.bottom + 8, side: 'bottom' });
    } else if (side === 'right') {
      setPos({ x: r.right + 8, y: r.top + r.height / 2, side: 'right' });
    } else {
      setPos({ x: cx, y: r.top - 8, side: 'top' });
    }
  };

  return (
    <>
      <button
        ref={btnRef}
        {...rest}
        onMouseEnter={(e) => {
          showTip();
          onMouseEnter?.(e);
        }}
        onMouseLeave={(e) => {
          setPos(null);
          onMouseLeave?.(e);
        }}
        className={className}
      >
        {children}
      </button>
      {pos && typeof document !== 'undefined' &&
        createPortal(
          <div
            role="tooltip"
            style={{
              left: pos.x,
              top: pos.y,
              transform:
                pos.side === 'bottom'
                  ? 'translate(-50%, 0)'
                  : pos.side === 'right'
                    ? 'translate(0, -50%)'
                    : 'translate(-50%, -100%)',
            }}
            className={`pointer-events-none fixed z-[9999] px-2.5 py-1.5 rounded-lg border ${th.border} ${th.panel} ${th.text} backdrop-blur-xl shadow-xl whitespace-nowrap flex flex-col items-center gap-1`}
          >
            <span className="text-[11px] font-medium leading-none">{label}</span>
            {shortcut && (
              <kbd className={`px-1.5 py-0.5 rounded border ${th.border} ${th.sub} ${th.text} font-mono text-[10px] leading-none uppercase`}>
                {shortcut}
              </kbd>
            )}
          </div>,
          document.body
        )}
    </>
  );
};
