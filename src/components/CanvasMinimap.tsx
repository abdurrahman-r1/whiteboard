import React, { useMemo, useRef, useState } from 'react';
import { GripHorizontal, Map as MapIcon, X } from 'lucide-react';
import { useStudioTheme } from '../ui/studioThemes';
import { useBoardStore } from '../store/useBoardStore';
import { getBounds } from '../utils/render';

const POS_KEY = 'wb-minimap-pos-v1';

function loadMinimapPos() {
  try {
    const raw = localStorage.getItem(POS_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      if (typeof p.x === 'number' && typeof p.y === 'number') return p;
    }
  } catch {}
  return { x: Math.max(12, (typeof window !== 'undefined' ? window.innerWidth : 1200) - 200), y: 64 };
}

export const CanvasMinimap: React.FC = () => {
  const s = useBoardStore();
  const { theme: st } = useStudioTheme();
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [panning, setPanning] = useState(false);
  const [pos, setPos] = useState<{ x: number; y: number }>(loadMinimapPos);
  const dragRef = useRef<{ sx: number; sy: number; ox: number; oy: number; moved: boolean } | null>(null);

  const W = 168;
  const H = 104;

  const scene = useMemo(() => {
    const vw = window.innerWidth / s.camera.zoom;
    const vh = window.innerHeight / s.camera.zoom;
    const vx = -s.camera.x / s.camera.zoom;
    const vy = -s.camera.y / s.camera.zoom;
    let minX = vx, minY = vy, maxX = vx + vw, maxY = vy + vh;

    const boxes = s.elements.map((el) => {
      const b = getBounds(el);
      if (b.x < minX) minX = b.x;
      if (b.y < minY) minY = b.y;
      if (b.x + b.w > maxX) maxX = b.x + b.w;
      if (b.y + b.h > maxY) maxY = b.y + b.h;
      return { id: el.id, type: el.type, color: el.fillColor || el.color, ...b };
    });

    const pad = 160;
    minX -= pad; minY -= pad; maxX += pad; maxY += pad;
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

  const clampPos = (nx: number, ny: number) => ({
    x: Math.min(window.innerWidth - 96, Math.max(8, nx)),
    y: Math.min(window.innerHeight - 64, Math.max(8, ny)),
  });

  const startBoxDrag = (e: React.PointerEvent) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { sx: e.clientX, sy: e.clientY, ox: pos.x, oy: pos.y, moved: false };
  };

  const moveBoxDrag = (e: React.PointerEvent) => {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.sx;
    const dy = e.clientY - dragRef.current.sy;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) dragRef.current.moved = true;
    const next = clampPos(dragRef.current.ox + dx, dragRef.current.oy + dy);
    setPos(next);
  };

  const endBoxDrag = () => {
    if (!dragRef.current) return;
    const wasMoved = dragRef.current.moved;
    dragRef.current = null;
    try { localStorage.setItem(POS_KEY, JSON.stringify(pos)); } catch {}
    if (!wasMoved && !s.minimapOpen) {
      s.set({ minimapOpen: true });
    }
  };

  const safePos = clampPos(pos.x, pos.y);

  if (!s.minimapOpen) {
    return (
      <div
        onPointerDown={startBoxDrag}
        onPointerMove={moveBoxDrag}
        onPointerUp={endBoxDrag}
        style={{ left: safePos.x, top: safePos.y }}
        title="Click to open Minimap (M) · Drag to move"
        className={`fixed z-20 cursor-grab active:cursor-grabbing flex items-center gap-1.5 px-2.5 py-1.5 ${st.wbDock} border text-[11px] font-medium select-none`}
      >
        <GripHorizontal size={12} className="opacity-60" />
        <MapIcon size={13} className={st.wbAccent} />
        <span>Map</span>
        <kbd className="text-[10px] font-mono opacity-75">M</kbd>
      </div>
    );
  }

  const panToClient = (clientX: number, clientY: number) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return;
    const wx = scene.minX + (clientX - rect.left - scene.offX) / scene.scale;
    const wy = scene.minY + (clientY - rect.top - scene.offY) / scene.scale;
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
      style={{ left: Math.min(window.innerWidth - 190, safePos.x), top: safePos.y }}
      className={`fixed z-20 ${st.wbDock} border p-1.5 select-none`}
    >
      <div
        onPointerDown={startBoxDrag}
        onPointerMove={moveBoxDrag}
        onPointerUp={endBoxDrag}
        className="flex items-center justify-between px-1 pb-1 text-[10px] cursor-grab active:cursor-grabbing"
        title="Drag to move Minimap"
      >
        <span className="font-medium flex items-center gap-1 text-zinc-200">
          <GripHorizontal size={11} className="opacity-60" />
          <MapIcon size={11} className={st.wbAccent} /> Minimap <kbd className="font-mono opacity-75">(M)</kbd>
        </span>
        <button
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => s.set({ minimapOpen: false })}
          title="Hide Minimap (M)"
          className="p-0.5 rounded hover:bg-white/10 text-zinc-200"
        >
          <X size={11} />
        </button>
      </div>
      <svg
        ref={svgRef}
        width={W}
        height={H}
        className="rounded-lg overflow-hidden cursor-crosshair block bg-black/30"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          setPanning(true);
          panToClient(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => { if (panning) panToClient(e.clientX, e.clientY); }}
        onPointerUp={() => setPanning(false)}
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
              fill={b.type === 'frame' ? 'none' : b.color || '#94a3b8'}
              stroke={b.type === 'frame' ? '#94a3b8' : 'none'}
              strokeDasharray={b.type === 'frame' ? '2 2' : undefined}
              opacity={0.85}
            />
          );
        })}
        <rect
          x={vpTopLeft.x}
          y={vpTopLeft.y}
          width={vpW}
          height={vpH}
          rx={3}
          fill="rgba(56, 189, 248, 0.18)"
          stroke="#38bdf8"
          strokeWidth={1.5}
        />
      </svg>
    </div>
  );
};
