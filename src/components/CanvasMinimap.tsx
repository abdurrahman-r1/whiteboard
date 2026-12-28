import React, { useMemo, useRef, useState } from 'react';
import { Map as MapIcon, X } from 'lucide-react';
import { useStudioTheme } from '../ui/studioThemes';
import { UI_THEMES, useBoardStore } from '../store/useBoardStore';
import { getBounds } from '../utils/render';

export const CanvasMinimap: React.FC = () => {
  const s = useBoardStore();
  const th = UI_THEMES[s.paper];
  const { theme: st } = useStudioTheme();
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [dragging, setDragging] = useState(false);

  const W = 168;
  const H = 104;

  const scene = useMemo(() => {
    const vw = window.innerWidth / s.camera.zoom;
    const vh = window.innerHeight / s.camera.zoom;
    const vx = -s.camera.x / s.camera.zoom;
    const vy = -s.camera.y / s.camera.zoom;

    let minX = vx;
    let minY = vy;
    let maxX = vx + vw;
    let maxY = vy + vh;

    const boxes = s.elements.map((el) => {
      const b = getBounds(el);
      if (b.x < minX) minX = b.x;
      if (b.y < minY) minY = b.y;
      if (b.x + b.w > maxX) maxX = b.x + b.w;
      if (b.y + b.h > maxY) maxY = b.y + b.h;
      return { id: el.id, type: el.type, color: el.fillColor || el.color, ...b };
    });

    const pad = 160;
    minX -= pad;
    minY -= pad;
    maxX += pad;
    maxY += pad;
    const spanX = Math.max(1, maxX - minX);
    const spanY = Math.max(1, maxY - minY);
    const scale = Math.min(W / spanX, H / spanY);
    const offX = (W - spanX * scale) / 2;
    const offY = (H - spanY * scale) / 2;

    const toMini = (wx: number, wy: number) => ({
      x: offX + (wx - minX) * scale,
      y: offY + (wy - minY) * scale,
    });

    return { boxes, minX, minY, scale, offX, offY, vx, vy, vw, vh, toMini };
  }, [s.elements, s.camera]);

  if (!s.minimapOpen) {
    return (
      <button
        onPointerDown={(e) => e.stopPropagation()}
        onClick={() => s.set({ minimapOpen: true, layersOpen: false })}
        title="Show Minimap (M)"
        className={`fixed bottom-16 sm:bottom-4 right-3 z-20 scale-90 sm:scale-100 origin-bottom-right flex items-center gap-1.5 px-2.5 py-1.5 ${st.wbDock} border backdrop-blur-xl shadow-md hover:border-sky-400/60 text-[11px] font-medium transition-colors`}
      >
        <MapIcon size={13} className="${st.wbAccent}" />
        <span>Map</span>
        <kbd className={`text-[10px] font-mono ${th.muted}`}>M</kbd>
      </button>
    );
  }

  const panToClient = (clientX: number, clientY: number) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return;
    const mx = clientX - rect.left;
    const my = clientY - rect.top;
    const wx = scene.minX + (mx - scene.offX) / scene.scale;
    const wy = scene.minY + (my - scene.offY) / scene.scale;
    s.set({
      camera: {
        ...s.camera,
        x: window.innerWidth / 2 - wx * s.camera.zoom,
        y: window.innerHeight / 2 - wy * s.camera.zoom,
      },
    });
  };

  const vpTopLeft = scene.toMini(scene.vx, scene.vy);
  const vpW = Math.max(12, scene.vw * scene.scale);
  const vpH = Math.max(10, scene.vh * scene.scale);

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      className={`fixed bottom-16 sm:bottom-4 right-3 z-20 scale-90 sm:scale-100 origin-bottom-right rounded-xl border ${th.border} ${th.panel} backdrop-blur-xl p-1.5 shadow-lg select-none`}
    >
      <div className="flex items-center justify-between px-1 pb-1 text-[10px]">
        <span className={`font-medium flex items-center gap-1 ${th.muted}`}>
          <MapIcon size={11} className="${st.wbAccent}" /> Minimap <kbd className="font-mono opacity-75">(M)</kbd>
        </span>
        <button
          onClick={() => s.set({ minimapOpen: false })}
          title="Hide Minimap (M)"
          className={`p-0.5 rounded hover:bg-black/10 ${th.muted}`}
        >
          <X size={11} />
        </button>
      </div>
      <svg
        ref={svgRef}
        width={W}
        height={H}
        className="rounded-lg overflow-hidden cursor-crosshair block"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          setDragging(true);
          panToClient(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (dragging) panToClient(e.clientX, e.clientY);
        }}
        onPointerUp={() => setDragging(false)}
      >
        {scene.boxes.map((b) => {
          const p = scene.toMini(b.x, b.y);
          return (
            <rect
              key={b.id}
              x={p.x}
              y={p.y}
              width={Math.max(2.5, b.w * scene.scale)}
              height={Math.max(2.5, b.h * scene.scale)}
              rx={b.type === 'circle' ? 99 : 1.5}
              fill={b.type === 'frame' ? 'none' : b.color || '#64748b'}
              stroke={b.type === 'frame' ? '#64748b' : 'none'}
              strokeDasharray={b.type === 'frame' ? '2 2' : undefined}
              opacity={b.type === 'frame' ? 0.7 : 0.75}
            />
          );
        })}
        <rect
          x={vpTopLeft.x}
          y={vpTopLeft.y}
          width={vpW}
          height={vpH}
          rx={3}
          fill="rgba(217, 119, 87, 0.14)"
          stroke="#d97757"
          strokeWidth={1.5}
        />
      </svg>
    </div>
  );
};
