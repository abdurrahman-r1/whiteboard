import React, { useRef } from 'react';
import { RotateCcw } from 'lucide-react';
import { type WRGBValues } from '../utils/resolveColorMath';

export const ResolveColorWheel: React.FC<{
  title: string;
  value: WRGBValues;
  neutralW: number;
  neutralRGB: number;
  scale?: number;
  onChange: (next: WRGBValues) => void;
  onReset: () => void;
}> = ({ title, value, neutralW, neutralRGB, scale = 0.35, onChange, onReset }) => {
  const wheelRef = useRef<HTMLDivElement | null>(null);

  const handleDrag = (e: React.PointerEvent) => {
    const el = wheelRef.current;
    if (!el) return;
    el.setPointerCapture(e.pointerId);
    const updateFromEvent = (ev: PointerEvent | React.PointerEvent) => {
      const r = el.getBoundingClientRect();
      const nx = Math.max(-1, Math.min(1, ((ev.clientX - r.left) / r.width) * 2 - 1));
      const ny = Math.max(-1, Math.min(1, ((ev.clientY - r.top) / r.height) * 2 - 1));
      const dr = (nx * 0.85 - ny * 0.3) * scale;
      const dg = (-nx * 0.4 - ny * 0.75) * scale;
      const db = (-nx * 0.45 + ny * 0.85) * scale;
      onChange({
        ...value,
        r: +(neutralRGB + dr).toFixed(2),
        g: +(neutralRGB + dg).toFixed(2),
        b: +(neutralRGB + db).toFixed(2),
      });
    };
    updateFromEvent(e);
    const onMove = (ev: PointerEvent) => updateFromEvent(ev);
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const puckX = Math.max(-44, Math.min(44, ((value.r - neutralRGB) - (value.b - neutralRGB) * 0.5) * 110));
  const puckY = Math.max(-44, Math.min(44, ((value.b - neutralRGB) - (value.g - neutralRGB)) * 110));

  return (
    <div className="flex flex-col items-center bg-[#1c1e23] border border-[#282b33] rounded-md p-2.5">
      <div className="w-full flex items-center justify-between text-[11px] text-stone-300 font-medium mb-2">
        <span className="w-4" />
        <span>{title}</span>
        <button onClick={onReset} title={'Reset ' + title} className="text-stone-500 hover:text-stone-200">
          <RotateCcw className="w-3 h-3" />
        </button>
      </div>

      {/* DaVinci Conic Rainbow Ring + Dark Inner Core */}
      <div
        ref={wheelRef}
        onPointerDown={handleDrag}
        className="relative w-32 h-32 rounded-full flex items-center justify-center cursor-crosshair shadow-inner"
        style={{
          background: 'conic-gradient(from 0deg, #ff3b30, #ff9500, #ffcc00, #34c759, #00c7be, #007aff, #af52de, #ff2d55, #ff3b30)',
          padding: '4px',
        }}
      >
        <div className="w-full h-full rounded-full bg-[#22242a] relative flex items-center justify-center border border-black/60">
          <div className="absolute inset-x-3 h-[1px] bg-stone-600/35" />
          <div className="absolute inset-y-3 w-[1px] bg-stone-600/35" />
          <div
            style={{ transform: 'translate(' + puckX + 'px, ' + puckY + 'px)' }}
            className="w-3.5 h-3.5 rounded-full border-2 border-white bg-stone-900/70 shadow-md pointer-events-none"
          />
        </div>
      </div>

      {/* WRGB Numeric Readouts */}
      <div className="grid grid-cols-4 gap-1 w-full mt-2.5">
        {(['w', 'r', 'g', 'b'] as const).map((ch) => {
          const borderCol =
            ch === 'w' ? 'border-stone-400' : ch === 'r' ? 'border-rose-500' : ch === 'g' ? 'border-emerald-500' : 'border-sky-500';
          return (
            <input
              key={ch}
              type="number"
              step={title === 'Offset' ? '0.5' : '0.01'}
              value={value[ch]}
              onChange={(e) => onChange({ ...value, [ch]: parseFloat(e.target.value) || 0 })}
              className={'w-full bg-[#131519] text-stone-200 text-[10px] font-mono text-center py-0.5 rounded border-b-2 ' + borderCol + ' focus:outline-none'}
            />
          );
        })}
      </div>

      {/* Master Horizontal Jog Wheel */}
      <input
        type="range"
        min={title === 'Offset' ? 0 : title === 'Gain' ? 0 : -0.5}
        max={title === 'Offset' ? 50 : title === 'Gain' ? 2 : 0.5}
        step={title === 'Offset' ? 0.25 : 0.01}
        value={value.w}
        onChange={(e) => onChange({ ...value, w: parseFloat(e.target.value) })}
        title={title + ' Master Level (' + neutralW + ')'}
        className="w-full mt-2 h-1.5 bg-[#121317] rounded-lg appearance-none cursor-ew-resize accent-stone-400"
      />
    </div>
  );
};

export const ResolveColorBars: React.FC<{
  title: string;
  value: WRGBValues;
  min: number;
  max: number;
  step: number;
  onChange: (next: WRGBValues) => void;
  onReset: () => void;
}> = ({ title, value, min, max, step, onChange, onReset }) => {
  return (
    <div className="flex flex-col items-center bg-[#1c1e23] border border-[#282b33] rounded-md p-2.5">
      <div className="w-full flex items-center justify-between text-[11px] text-stone-300 font-medium mb-2">
        <span className="w-4" />
        <span>{title}</span>
        <button onClick={onReset} title={'Reset ' + title} className="text-stone-500 hover:text-stone-200">
          <RotateCcw className="w-3 h-3" />
        </button>
      </div>

      {/* 4 Vertical WRGB Bars */}
      <div className="grid grid-cols-4 gap-2.5 h-32 items-center py-1 px-2">
        {(['w', 'r', 'g', 'b'] as const).map((ch) => {
          const pct = Math.max(0, Math.min(100, ((value[ch] - min) / (max - min)) * 100));
          const fillCol =
            ch === 'w' ? 'bg-stone-200' : ch === 'r' ? 'bg-rose-500' : ch === 'g' ? 'bg-emerald-500' : 'bg-sky-500';
          return (
            <div key={ch} className="relative h-full w-3 bg-[#111317] rounded-full border border-[#2a2e38] flex items-end justify-center overflow-hidden">
              <div style={{ height: pct + '%' }} className={'w-full ' + fillCol + ' opacity-85'} />
              <input
                type="range"
                min={min}
                max={max}
                step={step}
                value={value[ch]}
                onChange={(e) => onChange({ ...value, [ch]: parseFloat(e.target.value) })}
                className="absolute inset-0 opacity-0 cursor-ns-resize"
                style={{ writingMode: 'vertical-lr', direction: 'rtl' }}
              />
            </div>
          );
        })}
      </div>

      {/* Editable WRGB Boxes */}
      <div className="grid grid-cols-4 gap-1 w-full mt-2">
        {(['w', 'r', 'g', 'b'] as const).map((ch) => {
          const borderCol =
            ch === 'w' ? 'border-stone-400' : ch === 'r' ? 'border-rose-500' : ch === 'g' ? 'border-emerald-500' : 'border-sky-500';
          return (
            <input
              key={ch}
              type="number"
              step={step}
              value={value[ch]}
              onChange={(e) => onChange({ ...value, [ch]: parseFloat(e.target.value) || 0 })}
              className={'w-full bg-[#131519] text-stone-200 text-[10px] font-mono text-center py-0.5 rounded border-b-2 ' + borderCol + ' focus:outline-none'}
            />
          );
        })}
      </div>

      {/* Bottom Jog Slider */}
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value.w}
        onChange={(e) => onChange({ ...value, w: parseFloat(e.target.value) })}
        className="w-full mt-2 h-1.5 bg-[#121317] rounded-lg appearance-none cursor-ew-resize accent-stone-400"
      />
    </div>
  );
};
