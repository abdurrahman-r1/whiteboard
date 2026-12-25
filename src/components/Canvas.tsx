import React, { useEffect, useRef, useState } from 'react';
import { useBoardStore } from '../store/useBoardStore';
import { renderElements } from '../utils/render';

export const Canvas: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { tool, color, elements, camera, addElement, updateLastElement, setCamera } = useBoardStore();
  const [isDrawing, setIsDrawing] = useState(false);
  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const ctx = canvas.getContext('2d');
    if (ctx) renderElements(ctx, elements, camera);
  }, [elements, camera]);

  const toWorld = (cx: number, cy: number) => ({
    x: (cx - camera.x) / camera.zoom,
    y: (cy - camera.y) / camera.zoom,
  });

  const handleDown = (e: React.PointerEvent) => {
    if (e.button === 1 || e.shiftKey) {
      setIsPanning(true);
      setPanStart({ x: e.clientX - camera.x, y: e.clientY - camera.y });
      return;
    }
    const pos = toWorld(e.clientX, e.clientY);
    setIsDrawing(true);
    if (tool === 'pen') {
      addElement({ id: crypto.randomUUID(), type: 'pen', x: pos.x, y: pos.y, points: [[pos.x, pos.y, e.pressure]], color });
    } else if (tool === 'rect') {
      addElement({ id: crypto.randomUUID(), type: 'rect', x: pos.x, y: pos.y, width: 0, height: 0, color });
    } else if (tool === 'text') {
      const text = prompt('Enter note text:');
      if (text) addElement({ id: crypto.randomUUID(), type: 'text', x: pos.x, y: pos.y, text, color });
      setIsDrawing(false);
    }
  };

  const handleMove = (e: React.PointerEvent) => {
    if (isPanning) {
      setCamera({ ...camera, x: e.clientX - panStart.x, y: e.clientY - panStart.y });
      return;
    }
    if (!isDrawing) return;
    const pos = toWorld(e.clientX, e.clientY);
    if (tool === 'pen') {
      updateLastElement((el) => ({ ...el, points: [...(el.points || []), [pos.x, pos.y, e.pressure]] }));
    } else if (tool === 'rect') {
      updateLastElement((el) => ({ ...el, width: pos.x - el.x, height: pos.y - el.y }));
    }
  };

  const handleWheel = (e: React.WheelEvent) => {
    const factor = e.deltaY < 0 ? 1.08 : 0.92;
    setCamera({ ...camera, zoom: Math.min(Math.max(camera.zoom * factor, 0.2), 4) });
  };

  return (
    <canvas
      ref={canvasRef}
      onPointerDown={handleDown}
      onPointerMove={handleMove}
      onPointerUp={() => { setIsDrawing(false); setIsPanning(false); }}
      onWheel={handleWheel}
      className="block w-screen h-screen bg-[#f5f4ef] cursor-crosshair touch-none"
    />
  );
};
