import React from 'react';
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
  ...rest
}) => {
  const paper = useBoardStore((s) => s.paper);
  const th = UI_THEMES[paper];
  const posCls = placement === 'top'
    ? 'bottom-full mb-2 left-1/2 -translate-x-1/2'
    : placement === 'right'
      ? 'left-full ml-2 top-1/2 -translate-y-1/2'
      : 'top-full mt-2 left-1/2 -translate-x-1/2';

  return (
    <div className="relative group/tip inline-flex">
      <button {...rest} className={className}>
        {children}
      </button>
      <div
        role="tooltip"
        className={`pointer-events-none absolute ${posCls} z-50 opacity-0 scale-95 group-hover/tip:opacity-100 group-hover/tip:scale-100 transition-all duration-150 px-2.5 py-1.5 rounded-lg border ${th.border} ${th.panel} ${th.text} backdrop-blur-xl shadow-lg whitespace-nowrap flex flex-col items-center gap-1`}
      >
        <span className="text-[11px] font-medium leading-none">{label}</span>
        {shortcut && (
          <kbd className={`px-1.5 py-0.5 rounded border ${th.border} ${th.sub} ${th.text} font-mono text-[11px] leading-none uppercase shadow-2xs`}>
            {shortcut}
          </kbd>
        )}
      </div>
    </div>
  );
};
