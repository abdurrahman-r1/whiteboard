import getStroke from 'perfect-freehand';
import type { BoardElement, GridType, Layer, PaperTheme } from '../store/useBoardStore';

const imgCache = new Map<string, HTMLImageElement>();
export function getCachedImage(src: string, onLoad?: () => void) {
  let img = imgCache.get(src);
  if (!img) {
    img = new Image();
    img.src = src;
    if (onLoad) img.onload = onLoad;
    imgCache.set(src, img);
  }
  return img;
}

export const PAPER_COLORS: Record<PaperTheme, { bg: string; grid: string }> = {
  alabaster: { bg: '#f5f4ef', grid: '#dcd9d0' },
  white: { bg: '#ffffff', grid: '#e5e7eb' },
  blueprint: { bg: '#1e3a5f', grid: '#2c5282' },
  dark: { bg: '#1a1918', grid: '#2e2c2a' },
};

export function getBounds(el: BoardElement) {
  if (['pen', 'calligraphy', 'chalk', 'highlighter'].includes(el.type) && el.points?.length) {
    let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const [px, py] of el.points) {
      if (px < x0) x0 = px; if (py < y0) y0 = py;
      if (px > x1) x1 = px; if (py > y1) y1 = py;
    }
    return { x: x0 - 6, y: y0 - 6, w: x1 - x0 + 12, h: y1 - y0 + 12 };
  }
  if (el.type === 'text' && el.text) {
    const fs = 14 + el.strokeWidth;
    return { x: el.x, y: el.y - fs, w: Math.max(20, el.text.length * fs * 0.58), h: fs + 8 };
  }
  const [w, h] = [el.width || 0, el.height || 0];
  return { x: Math.min(el.x, el.x + w), y: Math.min(el.y, el.y + h), w: Math.abs(w), h: Math.abs(h) };
}

export function hitTest(elements: BoardElement[], layers: Layer[], wx: number, wy: number) {
  const vis = new Set(layers.filter((l) => l.visible).map((l) => l.id));
  for (let i = elements.length - 1; i >= 0; i--) {
    if (!vis.has(elements[i].layerId)) continue;
    const b = getBounds(elements[i]);
    if (wx >= b.x - 6 && wx <= b.x + b.w + 6 && wy >= b.y - 6 && wy <= b.y + b.h + 6) return elements[i];
  }
  return null;
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, lineH: number) {
  let line = '', cy = y;
  for (const word of text.split(/\s+/)) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxW && line) { ctx.fillText(line, x, cy); line = word; cy += lineH; }
    else line = test;
  }
  if (line) ctx.fillText(line, x, cy);
}

export function renderElements(
  ctx: CanvasRenderingContext2D,
  elements: BoardElement[],
  layers: Layer[],
  camera: { x: number; y: number; zoom: number },
  gridType: GridType,
  paper: PaperTheme,
  selectedIds: string[],
  marquee: { x: number; y: number; w: number; h: number } | null,
  redraw: () => void
) {
  const { width: W, height: H } = ctx.canvas;
  const theme = PAPER_COLORS[paper];
  ctx.fillStyle = theme.bg;
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  const g = 28 * camera.zoom;
  const [ox, oy] = [camera.x % g, camera.y % g];
  if (gridType === 'dots') {
    ctx.fillStyle = theme.grid;
    for (let x = ox; x < W; x += g) for (let y = oy; y < H; y += g) ctx.fillRect(x - 1, y - 1, 2, 2);
  } else if (gridType === 'grid') {
    ctx.strokeStyle = theme.grid;
    ctx.beginPath();
    for (let x = ox; x < W; x += g) { ctx.moveTo(x, 0); ctx.lineTo(x, H); }
    for (let y = oy; y < H; y += g) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
    ctx.stroke();
  } else {
    ctx.strokeStyle = theme.grid;
    const [step, tan30] = [g * 1.4, 0.57735];
    const [diag, span] = [step * tan30 * 2, W * tan30];
    ctx.beginPath();
    for (let x = camera.x % step; x < W; x += step) { ctx.moveTo(x, 0); ctx.lineTo(x, H); }
    for (let y = ((camera.y - camera.x * tan30) % diag) - span - diag; y < H + span + diag; y += diag) { ctx.moveTo(0, y); ctx.lineTo(W, y + span); }
    for (let y = ((camera.y + camera.x * tan30) % diag) - diag; y < H + span + diag; y += diag) { ctx.moveTo(0, y); ctx.lineTo(W, y - span); }
    ctx.stroke();
  }
  ctx.restore();

  ctx.save();
  ctx.translate(camera.x, camera.y);
  ctx.scale(camera.zoom, camera.zoom);

  for (const layer of layers) {
    if (!layer.visible) continue;
    ctx.save();
    ctx.globalAlpha = layer.opacity ?? 1;
    for (const el of elements) {
      if (el.layerId !== layer.id) continue;
      ctx.save();
      ctx.fillStyle = el.color;
      ctx.strokeStyle = el.color;
      ctx.lineWidth = el.strokeWidth || 2;
      ctx.lineJoin = ctx.lineCap = 'round';
      const [w, h] = [el.width || 0, el.height || 0];

      if (['pen', 'calligraphy', 'chalk', 'highlighter'].includes(el.type) && el.points?.length) {
        const isHi = el.type === 'highlighter';
        if (isHi) ctx.globalAlpha *= 0.35;
        if (el.isStraightLine && el.points.length >= 2) {
          const [s, e] = [el.points[0], el.points[el.points.length - 1]];
          ctx.lineWidth = isHi ? el.strokeWidth * 3.5 : el.strokeWidth;
          ctx.beginPath(); ctx.moveTo(s[0], s[1]); ctx.lineTo(e[0], e[1]); ctx.stroke();
        } else if (el.type === 'chalk') {
          ctx.globalAlpha = (layer.opacity ?? 1) * 0.45;
          for (const [px, py] of el.points) {
            const r = el.strokeWidth * 1.4;
            for (let d = 0; d < 6; d++) {
              const h1 = Math.sin(px * 12.98 + py * 78.23 + d * 43.1) * 43758.5;
              const h2 = Math.sin(px * 39.34 + py * 11.13 + d * 19.7) * 24634.6;
              ctx.fillRect(px + ((h1 - Math.floor(h1)) - 0.5) * r, py + ((h2 - Math.floor(h2)) - 0.5) * r, 1.8, 1.8);
            }
          }
        } else if (el.type === 'calligraphy') {
          const nib = el.strokeWidth * 1.4;
          for (let i = 1; i < el.points.length; i++) {
            const [[x0, y0], [x1, y1]] = [el.points[i - 1], el.points[i]];
            ctx.beginPath();
            ctx.moveTo(x0 - nib, y0 + nib * 0.5); ctx.lineTo(x0 + nib, y0 - nib * 0.5);
            ctx.lineTo(x1 + nib, y1 - nib * 0.5); ctx.lineTo(x1 - nib, y1 + nib * 0.5);
            ctx.closePath(); ctx.fill();
          }
        } else {
          const st = getStroke(el.points, { size: isHi ? el.strokeWidth * 4 : el.strokeWidth * 1.4, thinning: isHi ? 0.1 : 0.45, smoothing: 0.5, streamline: 0.5 });
          if (st.length) {
            ctx.beginPath(); ctx.moveTo(st[0][0], st[0][1]);
            for (let i = 1; i < st.length; i++) ctx.lineTo(st[i][0], st[i][1]);
            ctx.closePath(); ctx.fill();
          }
        }
      } else if (el.type === 'text' && el.text) {
        const fam = el.font === 'serif' ? 'Georgia, serif' : el.font === 'mono' ? 'monospace' : 'Inter, system-ui, sans-serif';
        ctx.font = `${el.italic ? 'italic ' : ''}${el.bold ? 'bold ' : ''}${14 + el.strokeWidth}px ${fam}`;
        ctx.fillText(el.text, el.x, el.y);
      } else if (el.type === 'sticky') {
        const [sw, sh] = [w || 160, h || 140];
        ctx.fillStyle = el.color === '#1f1e1d' ? '#fef08a' : el.color;
        ctx.beginPath(); ctx.roundRect(el.x, el.y, sw, sh, 10); ctx.fill();
        if (el.text) {
          ctx.fillStyle = '#1f1e1d';
          ctx.font = '15px Inter, system-ui, sans-serif';
          wrapText(ctx, el.text, el.x + 14, el.y + 28, Math.abs(sw) - 28, 20);
        }
      } else if (el.type === 'image' && el.src) {
        const img = getCachedImage(el.src, redraw);
        if (img.complete && img.naturalWidth) ctx.drawImage(img, el.x, el.y, w || img.naturalWidth, h || img.naturalHeight);
      } else if (w || h) {
        ctx.beginPath();
        if (el.type === 'rect') ctx.roundRect(el.x, el.y, w, h, 8);
        else if (el.type === 'circle') ctx.ellipse(el.x + w / 2, el.y + h / 2, Math.abs(w / 2), Math.abs(h / 2), 0, 0, Math.PI * 2);
        else if (el.type === 'diamond') { ctx.moveTo(el.x + w / 2, el.y); ctx.lineTo(el.x + w, el.y + h / 2); ctx.lineTo(el.x + w / 2, el.y + h); ctx.lineTo(el.x, el.y + h / 2); ctx.closePath(); }
        else if (el.type === 'triangle') { ctx.moveTo(el.x + w / 2, el.y); ctx.lineTo(el.x + w, el.y + h); ctx.lineTo(el.x, el.y + h); ctx.closePath(); }
        else if (el.type === 'arrow') {
          const [ex, ey, a] = [el.x + w, el.y + h, Math.atan2(h, w)];
          ctx.moveTo(el.x, el.y); ctx.lineTo(ex, ey);
          ctx.lineTo(ex - 14 * Math.cos(a - 0.52), ey - 14 * Math.sin(a - 0.52));
          ctx.moveTo(ex, ey); ctx.lineTo(ex - 14 * Math.cos(a + 0.52), ey - 14 * Math.sin(a + 0.52));
        } else if (el.type === 'star') {
          const [cx, cy, rx, ry] = [el.x + w / 2, el.y + h / 2, Math.abs(w / 2), Math.abs(h / 2)];
          for (let i = 0; i < 10; i++) {
            const [r, a] = [i % 2 === 0 ? 1 : 0.42, (i * Math.PI) / 5 - Math.PI / 2];
            i === 0 ? ctx.moveTo(cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r) : ctx.lineTo(cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r);
          }
          ctx.closePath();
        }
        if (el.filled && el.type !== 'arrow') { ctx.save(); ctx.globalAlpha *= 0.25; ctx.fill(); ctx.restore(); }
        ctx.stroke();
      }

      if (selectedIds.includes(el.id)) {
        const b = getBounds(el);
        ctx.strokeStyle = '#d97757';
        ctx.lineWidth = 1.5 / camera.zoom;
        ctx.setLineDash([4 / camera.zoom, 4 / camera.zoom]);
        ctx.strokeRect(b.x, b.y, b.w, b.h);
        ctx.setLineDash([]);
        if (selectedIds.length === 1 && el.width !== undefined) {
          ctx.fillStyle = '#d97757';
          ctx.fillRect(b.x + b.w - 4 / camera.zoom, b.y + b.h - 4 / camera.zoom, 8 / camera.zoom, 8 / camera.zoom);
        }
      }
      ctx.restore();
    }
    ctx.restore();
  }

  if (marquee) {
    ctx.strokeStyle = '#d97757';
    ctx.fillStyle = 'rgba(217, 119, 87, 0.1)';
    ctx.lineWidth = 1 / camera.zoom;
    ctx.fillRect(marquee.x, marquee.y, marquee.w, marquee.h);
    ctx.strokeRect(marquee.x, marquee.y, marquee.w, marquee.h);
  }
  ctx.restore();
}

export function compressImage(file: File, onDone: (src: string, w: number, h: number) => void) {
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      const sc = Math.min(1, 800 / Math.max(img.width, img.height));
      const [w, h] = [Math.round(img.width * sc), Math.round(img.height * sc)];
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      c.getContext('2d')?.drawImage(img, 0, 0, w, h);
      const disp = Math.min(1, 420 / Math.max(w, h));
      onDone(c.toDataURL('image/webp', 0.8), Math.round(w * disp), Math.round(h * disp));
    };
    img.src = reader.result as string;
  };
  reader.readAsDataURL(file);
}
