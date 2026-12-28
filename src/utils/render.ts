import katex from 'katex';
import { toPng } from 'html-to-image';
import 'katex/dist/katex.min.css';
import getStroke from 'perfect-freehand';
import type { BoardElement, GridType, Layer, PaperTheme } from '../store/useBoardStore';

const imgCache = new Map<string, HTMLImageElement>();
export function getCachedImage(src: string, onLoad?: () => void) {
  let img = imgCache.get(src);
  if (!img) { img = new Image(); img.src = src; if (onLoad) img.onload = onLoad; imgCache.set(src, img); }
  return img;
}

export function compressImage(file: File, onDone: (src: string, w: number, h: number) => void) {
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      const sc = Math.min(1, 800 / Math.max(img.width, img.height));
      const [w, h] = [Math.round(img.width * sc), Math.round(img.height * sc)];
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      c.getContext('2d')?.drawImage(img, 0, 0, w, h);
      const disp = Math.min(1, 420 / Math.max(w, h));
      onDone(c.toDataURL('image/webp', 0.8), Math.round(w * disp), Math.round(h * disp));
    };
    img.src = reader.result as string;
  };
  reader.readAsDataURL(file);
}

export const FONT_STACKS: Record<string, string> = {
  sans: 'Inter, system-ui, -apple-system, sans-serif',
  serif: 'Georgia, "Times New Roman", serif',
  mono: '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace',
  display: '"Playfair Display", Didot, "Bodoni MT", Georgia, serif',
  hand: '"Comic Sans MS", "Bradley Hand", "Segoe Print", cursive',
  condensed: '"Arial Narrow", "Roboto Condensed", Impact, sans-serif',
};

export function renderLatexToImage(latex: string, color: string, onDone: (src: string, w: number, h: number) => void, onFail: () => void) {
  try {
    const clean = latex.replace(/^\$\$|\$\$$/g, '').replace(/^\$|\$$/g, '').trim();
    const html = katex.renderToString(clean, { throwOnError: true, displayMode: true });
    const holder = document.createElement('div');
    holder.style.cssText = 'position:fixed;left:-9999px;top:0';
    const div = document.createElement('div');
    div.style.cssText = `display:inline-block;padding:4px 18px;font-size:26px;color:${color}`;
    div.innerHTML = html;
    div.querySelector<HTMLElement>('.katex-display')?.style.setProperty('margin', '8px 0');
    holder.appendChild(div);
    document.body.appendChild(holder);
    const { width, height } = div.getBoundingClientRect();
    const [w, h] = [Math.ceil(width), Math.ceil(height)];
    toPng(div, { pixelRatio: 3, width: w, height: h }).then((src) => onDone(src, w, h), onFail).finally(() => holder.remove());
  } catch { onFail(); }
}

const CHART_COLORS = ['#d97757', '#2563eb', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4'];

function drawTable(
  ctx: CanvasRenderingContext2D, el: BoardElement, x: number, y: number, w: number, h: number,
  editingCell: { id: string; r: number; c: number } | null,
  hoverEdge: { id: string; kind: 'row-top' | 'row-bottom' | 'col-left' | 'col-right'; index: number; hx: number; hy: number } | null
) {
  const rows = el.tableData?.length ? el.tableData : [['', '', ''], ['', '', ''], ['', '', '']];
  const rCount = rows.length;
  const cCount = Math.max(...rows.map((r) => r.length), 1);
  const [cw, ch] = [w / cCount, h / rCount];
  ctx.strokeStyle = el.color;
  ctx.lineWidth = 1.4;
  ctx.strokeRect(x, y, w, h);
  ctx.font = '13px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let r = 0; r < rCount; r++) {
    if (r > 0) { ctx.beginPath(); ctx.moveTo(x, y + r * ch); ctx.lineTo(x + w, y + r * ch); ctx.stroke(); }
    for (let c = 0; c < cCount; c++) {
      if (r === 0 && c > 0) { ctx.beginPath(); ctx.moveTo(x + c * cw, y); ctx.lineTo(x + c * cw, y + h); ctx.stroke(); }
      const isEditing = editingCell?.id === el.id && editingCell.r === r && editingCell.c === c;
      if (isEditing) {
        ctx.save(); ctx.strokeStyle = '#2563eb'; ctx.lineWidth = 2;
        ctx.strokeRect(x + c * cw + 1, y + r * ch + 1, cw - 2, ch - 2); ctx.restore();
      }
      const val = rows[r]?.[c] ?? '';
      ctx.fillStyle = el.color;
      const disp = isEditing ? `${val}|` : val;
      if (disp) ctx.fillText(disp.slice(0, Math.max(4, Math.floor(cw / 7.5))), x + c * cw + cw / 2, y + r * ch + ch / 2);
    }
  }
  if (hoverEdge && hoverEdge.id === el.id) {
    ctx.save();
    ctx.fillStyle = '#2563eb';
    ctx.beginPath(); ctx.arc(hoverEdge.hx, hoverEdge.hy, 9, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(hoverEdge.hx - 4, hoverEdge.hy); ctx.lineTo(hoverEdge.hx + 4, hoverEdge.hy);
    ctx.moveTo(hoverEdge.hx, hoverEdge.hy - 4); ctx.lineTo(hoverEdge.hx, hoverEdge.hy + 4);
    ctx.stroke(); ctx.restore();
  }
}

function drawChart(
  ctx: CanvasRenderingContext2D, el: BoardElement, x: number, y: number, w: number, h: number,
  hoverChartTitleId: string | null, editingChartTitleId: string | null
) {
  const kind = el.chartType || 'bar';
  const labels = el.chartData?.labels || [];
  const values = el.chartData?.values || [];
  const hasData = values.length > 0;
  const pad = 34;
  const [px, py, pw, ph] = [x + pad, y + 40, Math.max(40, w - pad * 1.6), Math.max(40, h - 66)];
  const maxVal = Math.max(...values, 1);

  ctx.save(); ctx.fillStyle = el.color; ctx.globalAlpha *= 0.035;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill(); ctx.restore();
  ctx.strokeStyle = el.color; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.stroke();

  const titleText = el.text || 'Untitled Chart';
  const isHoverTitle = hoverChartTitleId === el.id || editingChartTitleId === el.id;
  ctx.font = '600 14px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const tw = ctx.measureText(titleText).width + 16;
  if (isHoverTitle) {
    ctx.save(); ctx.fillStyle = 'rgba(37, 99, 235, 0.12)'; ctx.strokeStyle = '#2563eb'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.roundRect(x + w / 2 - tw / 2, y + 8, tw, 22, 6); ctx.fill(); ctx.stroke(); ctx.restore();
  }
  ctx.fillStyle = isHoverTitle ? '#2563eb' : el.color;
  ctx.fillText(editingChartTitleId === el.id ? `${el.text || ''}|` : titleText, x + w / 2, y + 19);

  if (!hasData) {
    ctx.save(); ctx.globalAlpha *= 0.45; ctx.font = '12px Inter, system-ui, sans-serif';
    ctx.fillStyle = el.color; ctx.fillText('Empty chart — add data via AI or properties', x + w / 2, y + h / 2 + 8); ctx.restore();
    return;
  }

  if (kind === 'pie' || kind === 'donut') {
    const total = values.reduce((a, b) => a + Math.max(0, b), 0) || 1;
    const [cx, cy, r] = [x + w * 0.38, y + h * 0.56, Math.min(pw, ph) * 0.4];
    let ang = -Math.PI / 2;
    values.forEach((v, i) => {
      const slice = (Math.max(0, v) / total) * Math.PI * 2;
      ctx.fillStyle = CHART_COLORS[i % CHART_COLORS.length];
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, r, ang, ang + slice); ctx.closePath(); ctx.fill();
      ang += slice;
    });
    if (kind === 'donut') {
      ctx.save(); ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath(); ctx.arc(cx, cy, r * 0.54, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
    ctx.font = '11px Inter, system-ui, sans-serif'; ctx.textAlign = 'left';
    labels.slice(0, 6).forEach((lbl, i) => {
      const ly = y + 48 + i * 19;
      ctx.fillStyle = CHART_COLORS[i % CHART_COLORS.length];
      ctx.beginPath(); ctx.roundRect(x + w * 0.68, ly - 5, 10, 10, 3); ctx.fill();
      ctx.fillStyle = el.color; ctx.fillText(`${lbl} (${values[i] ?? 0})`, x + w * 0.68 + 15, ly);
    });
    return;
  }

  ctx.save(); ctx.strokeStyle = el.color; ctx.globalAlpha *= 0.14;
  for (let g = 1; g <= 3; g++) {
    const gy = py + ph - (g / 3) * (ph - 14);
    ctx.beginPath(); ctx.moveTo(px, gy); ctx.lineTo(px + pw, gy); ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = el.color; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(px, py + 8); ctx.lineTo(px, py + ph); ctx.lineTo(px + pw, py + ph); ctx.stroke();

  const step = pw / values.length;
  ctx.font = '11px Inter, system-ui, sans-serif'; ctx.textAlign = 'center';
  if (kind === 'bar') {
    const bw = Math.max(12, step * 0.54);
    values.forEach((v, i) => {
      const bh = (Math.max(0, v) / maxVal) * (ph - 16);
      const [bx, by] = [px + i * step + (step - bw) / 2, py + ph - bh];
      ctx.fillStyle = CHART_COLORS[i % CHART_COLORS.length];
      ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, [5, 5, 0, 0]); ctx.fill();
      ctx.fillStyle = el.color; ctx.fillText(String(v), bx + bw / 2, by - 7); ctx.fillText(labels[i] || '', bx + bw / 2, py + ph + 14);
    });
  } else if (kind === 'line') {
    ctx.strokeStyle = '#2563eb'; ctx.lineWidth = 2.5; ctx.beginPath();
    values.forEach((v, i) => {
      const [lx, ly] = [px + i * step + step / 2, py + ph - (Math.max(0, v) / maxVal) * (ph - 16)];
      i === 0 ? ctx.moveTo(lx, ly) : ctx.lineTo(lx, ly);
    });
    ctx.stroke();
    values.forEach((v, i) => {
      const [lx, ly] = [px + i * step + step / 2, py + ph - (Math.max(0, v) / maxVal) * (ph - 16)];
      ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#2563eb'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(lx, ly, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = el.color; ctx.fillText(String(v), lx, ly - 10); ctx.fillText(labels[i] || '', lx, py + ph + 14);
    });
  } else {
    values.forEach((v, i) => {
      const [sx, sy] = [px + ((i + 0.5) / values.length) * pw, py + ph - (Math.max(0, v) / maxVal) * (ph - 16)];
      ctx.fillStyle = CHART_COLORS[i % CHART_COLORS.length];
      ctx.beginPath(); ctx.arc(sx, sy, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = el.color; ctx.fillText(labels[i] || String(v), sx, py + ph + 14);
    });
  }
}

export const PAPER_COLORS: Record<PaperTheme, { bg: string; grid: string }> = {
  alabaster: { bg: '#f5f4ef', grid: '#dcd9d0' },
  white: { bg: '#ffffff', grid: '#e5e7eb' },
  blueprint: { bg: '#1e3a5f', grid: '#2c5282' },
  dark: { bg: '#1a1918', grid: '#2e2c2a' },
};

export function rotatePoint(px: number, py: number, cx: number, cy: number, angle: number) {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const [dx, dy] = [px - cx, py - cy];
  return { x: cx + dx * c - dy * s, y: cy + dx * s + dy * c };
}

export function getTransformHandles(b: { x: number; y: number; w: number; h: number }, rot = 0, zoom = 1) {
  const [cx, cy] = [b.x + b.w / 2, b.y + b.h / 2];
  const raw: Record<string, { x: number; y: number }> = {
    nw: { x: b.x, y: b.y }, n: { x: cx, y: b.y }, ne: { x: b.x + b.w, y: b.y },
    e: { x: b.x + b.w, y: cy }, se: { x: b.x + b.w, y: b.y + b.h },
    s: { x: cx, y: b.y + b.h }, sw: { x: b.x, y: b.y + b.h }, w: { x: b.x, y: cy },
    rot: { x: cx, y: b.y - 26 / zoom },
  };
  const out: Record<string, { x: number; y: number }> = {};
  for (const [k, pt] of Object.entries(raw)) out[k] = rot ? rotatePoint(pt.x, pt.y, cx, cy, rot) : pt;
  return out;
}

export function getBounds(el: BoardElement) {
  if (['pen', 'calligraphy', 'chalk', 'highlighter'].includes(el.type) && el.points?.length) {
    let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const [px, py] of el.points) {
      if (px < x0) x0 = px; if (py < y0) y0 = py;
      if (px > x1) x1 = px; if (py > y1) y1 = py;
    }
    return { x: x0 - 6, y: y0 - 6, w: x1 - x0 + 12, h: y1 - y0 + 12 };
  }
  if (el.type === 'text') {
    const fs = el.fontSize || 14 + el.strokeWidth;
    const lines = (el.text || ' ').split('\n');
    const lh = fs * (el.lineHeight || 1.3);
    const mCtx = document.createElement('canvas').getContext('2d');
    let maxW = 24;
    if (mCtx) {
      mCtx.font = `${el.italic ? 'italic ' : ''}${el.bold ? 'bold ' : ''}${fs}px ${FONT_STACKS[el.font || 'sans'] || FONT_STACKS.sans}`;
      for (const l of lines) maxW = Math.max(maxW, mCtx.measureText(l || ' ').width + Math.max(0, l.length - 1) * (el.letterSpacing || 0) + 8);
    }
    const ox = el.align === 'center' ? el.x - maxW / 2 : el.align === 'right' ? el.x - maxW : el.x;
    return { x: ox - 4, y: el.y - fs * 0.88, w: maxW + 8, h: lines.length * lh + 8 };
  }
  const [w, h] = [el.width || 0, el.height || 0];
  return { x: Math.min(el.x, el.x + w), y: Math.min(el.y, el.y + h), w: Math.abs(w), h: Math.abs(h) };
}

export const moveElement = (el: BoardElement, dx: number, dy: number): BoardElement => ({
  ...el, x: el.x + dx, y: el.y + dy,
  points: el.points?.map(([x, y, ...r]) => [x + dx, y + dy, ...r] as NonNullable<BoardElement['points']>[number]),
});

export function resizeElement(el: BoardElement, handle: string, dx: number, dy: number): BoardElement {
  const b = getBounds(el);
  const rot = el.rotation || 0;
  const d = rotatePoint(dx, dy, 0, 0, -rot);
  const sx = handle.includes('w') ? -d.x : handle.includes('e') ? d.x : 0;
  const sy = handle.includes('n') ? -d.y : handle.includes('s') ? d.y : 0;
  const anchor = (r: typeof b) => rotatePoint(
    handle.includes('w') ? r.x + r.w : handle.includes('e') ? r.x : r.x + r.w / 2,
    handle.includes('n') ? r.y + r.h : handle.includes('s') ? r.y : r.y + r.h / 2,
    r.x + r.w / 2, r.y + r.h / 2, rot);
  let next: BoardElement;
  if (el.type === 'text') {
    const fontSize = Math.min(220, Math.max(10, Math.round((el.fontSize || 20) * Math.max(0.25, (b.h + sy || 1) / b.h))));
    const letterSpacing = handle === 'e' || handle === 'w' ? Math.max(-4, Math.min(30, (el.letterSpacing || 0) + sx * 0.08)) : el.letterSpacing;
    next = { ...el, fontSize, letterSpacing };
  } else {
    const pad = el.points?.length ? 6 : 0;
    const [iw, ih] = [b.w - pad * 2, b.h - pad * 2];
    const kx = iw > 0.5 ? Math.max(8, iw + sx) / iw : 1;
    const ky = ih > 0.5 ? Math.max(8, ih + sy) / ih : 1;
    const mx = (x: number) => b.x + pad + (x - b.x - pad) * kx;
    const my = (y: number) => b.y + pad + (y - b.y - pad) * ky;
    next = el.points?.length
      ? { ...el, points: el.points.map(([x, y, ...r]) => [mx(x), my(y), ...r] as typeof el.points extends (infer P)[] | undefined ? P : never) }
      : { ...el, x: mx(el.x), y: my(el.y), width: (el.width || 0) * kx, height: (el.height || 0) * ky };
  }
  const [a, n] = [anchor(b), anchor(getBounds(next))];
  return moveElement(next, a.x - n.x, a.y - n.y);
}

export function getAnchor(el: BoardElement, tx: number, ty: number) {
  const b = getBounds(el);
  const [cx, cy] = [b.x + b.w / 2, b.y + b.h / 2];
  const pts = [{ x: cx, y: b.y }, { x: b.x + b.w, y: cy }, { x: cx, y: b.y + b.h }, { x: b.x, y: cy }];
  return pts.reduce((best, p) => (Math.hypot(p.x - tx, p.y - ty) < Math.hypot(best.x - tx, best.y - ty) ? p : best), pts[0]);
}

function pointInPoly(px: number, py: number, pts: number[][]): boolean {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = [pts[i][0], pts[i][1]];
    const [xj, yj] = [pts[j][0], pts[j][1]];
    if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-9) + xi) inside = !inside;
  }
  return inside;
}

export function findFillTarget(elements: BoardElement[], layers: Layer[], wx: number, wy: number): BoardElement | null {
  const vis = new Set(layers.filter((l) => l.visible).map((l) => l.id));
  for (let i = elements.length - 1; i >= 0; i--) {
    const el = elements[i];
    if (!vis.has(el.layerId) || el.type === 'arrow' || el.type === 'text' || el.type === 'image' || el.type === 'math') continue;
    const b = getBounds(el);
    const pt = el.rotation ? rotatePoint(wx, wy, b.x + b.w / 2, b.y + b.h / 2, -el.rotation) : { x: wx, y: wy };
    if (el.points && el.points.length >= 4) {
      if (pointInPoly(pt.x, pt.y, el.points)) return el;
      continue;
    }
    if (pt.x < b.x || pt.x > b.x + b.w || pt.y < b.y || pt.y > b.y + b.h) continue;
    const [nx, ny] = [(pt.x - b.x) / (b.w || 1) - 0.5, (pt.y - b.y) / (b.h || 1) - 0.5];
    if (el.type === 'circle' && nx * nx + ny * ny > 0.25) continue;
    if (el.type === 'diamond' && Math.abs(nx) + Math.abs(ny) > 0.5) continue;
    if (el.type === 'triangle' && (ny < -0.5 || Math.abs(nx) > (ny + 0.5) * 0.5)) continue;
    return el;
  }
  return null;
}

export function hitTest(elements: BoardElement[], layers: Layer[], wx: number, wy: number) {
  const vis = new Set(layers.filter((l) => l.visible).map((l) => l.id));
  for (let i = elements.length - 1; i >= 0; i--) {
    if (!vis.has(elements[i].layerId)) continue;
    const el = elements[i];
    const b = getBounds(el);
    const pt = el.rotation ? rotatePoint(wx, wy, b.x + b.w / 2, b.y + b.h / 2, -el.rotation) : { x: wx, y: wy };
    if (el.type === "frame") {
      const inTitle = pt.x >= b.x && pt.x <= b.x + Math.min(180, Math.max(96, b.w)) && pt.y >= b.y - 26 && pt.y <= b.y + 4;
      const inOuter = pt.x >= b.x - 8 && pt.x <= b.x + b.w + 8 && pt.y >= b.y - 8 && pt.y <= b.y + b.h + 8;
      const inInner = pt.x > b.x + 10 && pt.x < b.x + b.w - 10 && pt.y > b.y + 10 && pt.y < b.y + b.h - 10;
      if (inTitle || (inOuter && !inInner)) return el;
      continue;
    }
    if (pt.x >= b.x - 6 && pt.x <= b.x + b.w + 6 && pt.y >= b.y - 6 && pt.y <= b.y + b.h + 6) return el;
  }
  return null;
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, lineH: number, center = false) {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = word; }
    else line = test;
  }
  if (line) lines.push(line);
  const startY = center ? y - ((lines.length - 1) * lineH) / 2 : y;
  lines.forEach((l, idx) => ctx.fillText(l, x, startY + idx * lineH));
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
  laser: { x: number; y: number; t: number }[],
  editingTextId: string | null,
  editingCell: { id: string; r: number; c: number } | null,
  hoverEdge: { id: string; kind: 'row-top' | 'row-bottom' | 'col-left' | 'col-right'; index: number; hx: number; hy: number } | null,
  hoverChartTitleId: string | null,
  editingChartTitleId: string | null,
  redraw: () => void,
  guides: { x?: number; y?: number } = {},
  snapPorts: { x: number; y: number; active?: boolean }[] = []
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
  } else if (gridType === 'isometric') {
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
  const elMap = new Map(elements.map((e) => [e.id, e]));

  for (const layer of layers) {
    if (!layer.visible) continue;
    ctx.save();
    ctx.globalAlpha = layer.opacity ?? 1;
    ctx.globalCompositeOperation = layer.blendMode || 'source-over';
    if (layer.blur) ctx.filter = `blur(${layer.blur}px)`;
    if (layer.shadow) { ctx.shadowColor = 'rgba(0,0,0,0.28)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 6; }
    for (const el of elements) {
      if (el.layerId !== layer.id) continue;
      ctx.save();
      const rawBounds = getBounds(el);
      const [rcx, rcy] = [rawBounds.x + rawBounds.w / 2, rawBounds.y + rawBounds.h / 2];
      if (el.rotation || el.flipX || el.flipY) {
        ctx.translate(rcx, rcy);
        if (el.flipX || el.flipY) ctx.scale(el.flipX ? -1 : 1, el.flipY ? -1 : 1);
        if (el.rotation) ctx.rotate(el.rotation);
        ctx.translate(-rcx, -rcy);
      }
      ctx.fillStyle = el.color;
      ctx.strokeStyle = el.color;
      ctx.lineWidth = el.strokeWidth || 2;
      ctx.lineJoin = ctx.lineCap = 'round';
      let [x, y, w, h] = [el.x, el.y, el.width || 0, el.height || 0];

      if (el.type === 'arrow' && (el.fromId || el.toId)) {
        const fromEl = el.fromId ? elMap.get(el.fromId) : undefined;
        const toEl = el.toId ? elMap.get(el.toId) : undefined;
        const fb = fromEl ? getBounds(fromEl) : null;
        const tb = toEl ? getBounds(toEl) : null;
        const p1 = fromEl ? getAnchor(fromEl, tb ? tb.x + tb.w / 2 : x + w, tb ? tb.y + tb.h / 2 : y + h) : { x, y };
        const p2 = toEl ? getAnchor(toEl, fb ? fb.x + fb.w / 2 : x, fb ? fb.y + fb.h / 2 : y) : { x: x + w, y: y + h };
        x = p1.x; y = p1.y; w = p2.x - p1.x; h = p2.y - p1.y;
      }

      if (['pen', 'calligraphy', 'chalk', 'highlighter'].includes(el.type) && el.points?.length) {
        if (el.filled && el.points.length >= 3) {
          ctx.save();
          ctx.fillStyle = el.fillColor || el.color;
          ctx.beginPath();
          ctx.moveTo(el.points[0][0], el.points[0][1]);
          for (let i = 1; i < el.points.length; i++) ctx.lineTo(el.points[i][0], el.points[i][1]);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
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
      } else if (el.type === 'text' && el.text && el.id !== editingTextId) {
        const fs = el.fontSize || 14 + el.strokeWidth;
        const fam = FONT_STACKS[el.font || 'sans'] || FONT_STACKS.sans;
        ctx.font = `${el.italic ? 'italic ' : ''}${el.bold ? 'bold ' : ''}${fs}px ${fam}`;
        ctx.textAlign = el.align || 'left';
        if ('letterSpacing' in ctx) (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${el.letterSpacing || 0}px`;
        const lh = fs * (el.lineHeight || 1.3);
        (el.text || '').split('\n').forEach((line, idx) => {
          const ly = y + idx * lh;
          if (line) ctx.fillText(line, x, ly);
          if (el.underline && line) {
            const mw = ctx.measureText(line).width;
            const ux = el.align === 'center' ? x - mw / 2 : el.align === 'right' ? x - mw : x;
            ctx.fillRect(ux, ly + 3, mw, Math.max(1.5, fs * 0.06));
          }
        });
        if ('letterSpacing' in ctx) (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = '0px';
      } else if (el.type === 'table') {
        drawTable(ctx, el, x, y, w || 330, h || 150, editingCell, hoverEdge);
      } else if (el.type === 'chart') {
        drawChart(ctx, el, x, y, w || 340, h || 220, hoverChartTitleId, editingChartTitleId);
      } else if (el.type === 'sticky') {
        const [sw, sh] = [w || 170, h || 150];
        ctx.fillStyle = el.fillColor || (el.color === '#000000' || el.color === '#1f1e1d' ? '#fef08a' : el.color);
        ctx.beginPath(); ctx.roundRect(x, y, sw, sh, 10); ctx.fill();
        if (el.text && el.id !== editingTextId) {
          ctx.fillStyle = '#1f1e1d';
          ctx.font = '15px Inter, system-ui, sans-serif';
          wrapText(ctx, el.text, x + 14, y + 28, Math.abs(sw) - 28, 20);
        }
        const badges: string[] = [];
        if (el.votes && el.votes > 0) badges.push(`👍 ${el.votes}`);
        if (el.reactions) {
          for (const [emo, cnt] of Object.entries(el.reactions)) {
            if (cnt > 0) badges.push(`${emo} ${cnt}`);
          }
        }
        if (badges.length) {
          ctx.save();
          ctx.font = '600 11px Inter, system-ui, sans-serif';
          let bx = x + 10;
          const by = y + sh - 24;
          for (const bTxt of badges.slice(0, 3)) {
            const bw = ctx.measureText(bTxt).width + 12;
            ctx.fillStyle = 'rgba(255,255,255,0.88)';
            ctx.beginPath(); ctx.roundRect(bx, by, bw, 18, 9); ctx.fill();
            ctx.fillStyle = '#181716';
            ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
            ctx.fillText(bTxt, bx + 6, by + 9);
            bx += bw + 5;
          }
          ctx.restore();
        }
      } else if ((el.type === 'image' || el.type === 'math') && el.src) {
        const img = getCachedImage(el.src, redraw);
        if (img.complete && img.naturalWidth) ctx.drawImage(img, x, y, w || img.naturalWidth, h || img.naturalHeight);
      } else if (w || h) {
        ctx.beginPath();
        if (el.type === 'frame') {
          const [fx, fy, fw, fh] = [Math.min(x, x + w), Math.min(y, y + h), Math.abs(w), Math.abs(h)];
          ctx.save();
          ctx.fillStyle = paper === 'dark' || paper === 'blueprint' ? 'rgba(255,255,255,0.035)' : 'rgba(255,255,255,0.55)';
          ctx.beginPath(); ctx.roundRect(fx, fy, fw, fh, 12); ctx.fill();
          ctx.strokeStyle = el.color || '#64748b';
          ctx.lineWidth = 1.6;
          ctx.setLineDash([6, 4]);
          ctx.stroke();
          ctx.setLineDash([]);
          const label = el.text || 'Frame';
          ctx.font = '600 12px Inter, system-ui, sans-serif';
          const pillW = Math.min(Math.max(76, ctx.measureText(label).width + 20), Math.max(76, fw));
          ctx.fillStyle = el.color || '#475569';
          ctx.beginPath(); ctx.roundRect(fx, fy - 24, pillW, 22, [7, 7, 0, 0]); ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
          ctx.fillText(label, fx + 10, fy - 13, pillW - 16);
          ctx.restore();
          if (selectedIds.includes(el.id)) {
            const b = rawBounds;
            ctx.strokeStyle = '#2563eb';
            ctx.lineWidth = 1.5 / camera.zoom;
            ctx.strokeRect(b.x, b.y, b.w, b.h);
          }
          ctx.restore();
          continue;
        }
        if (el.type === 'rect') ctx.roundRect(x, y, w, h, 8);
        else if (el.type === 'circle') ctx.ellipse(x + w / 2, y + h / 2, Math.abs(w / 2), Math.abs(h / 2), 0, 0, Math.PI * 2);
        else if (el.type === 'diamond') { ctx.moveTo(x + w / 2, y); ctx.lineTo(x + w, y + h / 2); ctx.lineTo(x + w / 2, y + h); ctx.lineTo(x, y + h / 2); ctx.closePath(); }
        else if (el.type === 'triangle') { ctx.moveTo(x + w / 2, y); ctx.lineTo(x + w, y + h); ctx.lineTo(x, y + h); ctx.closePath(); }
        else if (el.type === 'arrow') {
          const [ex, ey, a] = [x + w, y + h, Math.atan2(h, w)];
          ctx.moveTo(x, y); ctx.lineTo(ex, ey);
          ctx.lineTo(ex - 14 * Math.cos(a - 0.52), ey - 14 * Math.sin(a - 0.52));
          ctx.moveTo(ex, ey); ctx.lineTo(ex - 14 * Math.cos(a + 0.52), ey - 14 * Math.sin(a + 0.52));
        } else if (el.type === 'star') {
          const [cx, cy, rx, ry] = [x + w / 2, y + h / 2, Math.abs(w / 2), Math.abs(h / 2)];
          for (let i = 0; i < 10; i++) {
            const [r, a] = [i % 2 === 0 ? 1 : 0.42, (i * Math.PI) / 5 - Math.PI / 2];
            i === 0 ? ctx.moveTo(cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r) : ctx.lineTo(cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r);
          }
          ctx.closePath();
        }
        if (el.filled && el.type !== 'arrow') {
          ctx.save();
          ctx.fillStyle = el.fillColor || el.color;
          if (!el.fillColor) ctx.globalAlpha *= 0.22;
          ctx.fill();
          ctx.restore();
        }
        ctx.stroke();
        if (el.text && el.type !== 'arrow' && el.id !== editingTextId) {
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.font = '14px Inter, system-ui, sans-serif';
          wrapText(ctx, el.text, x + w / 2, y + h / 2, Math.max(40, Math.abs(w) - 16), 18, true);
        }
      }

      if (selectedIds.includes(el.id)) {
        const b = rawBounds;
        const isSlideBox = ['text', 'math', 'image', 'sticky', 'table', 'chart', 'rect', 'circle', 'diamond', 'triangle', 'star', 'frame'].includes(el.type);
        const accent = isSlideBox ? '#2563eb' : '#d97757';
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.5 / camera.zoom;
        if (!isSlideBox) ctx.setLineDash([4 / camera.zoom, 4 / camera.zoom]);
        ctx.strokeRect(b.x, b.y, b.w, b.h);
        ctx.setLineDash([]);
        if (selectedIds.length === 1 && el.type !== 'arrow') {
          const hs = 7 / camera.zoom;
          if (isSlideBox) {
            ctx.beginPath();
            ctx.moveTo(b.x + b.w / 2, b.y);
            ctx.lineTo(b.x + b.w / 2, b.y - 26 / camera.zoom);
            ctx.stroke();
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(b.x + b.w / 2, b.y - 26 / camera.zoom, 5 / camera.zoom, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            const pts = [
              [b.x, b.y], [b.x + b.w / 2, b.y], [b.x + b.w, b.y],
              [b.x + b.w, b.y + b.h / 2], [b.x + b.w, b.y + b.h],
              [b.x + b.w / 2, b.y + b.h], [b.x, b.y + b.h], [b.x, b.y + b.h / 2],
            ];
            for (const [hx, hy] of pts) {
              ctx.fillStyle = '#ffffff';
              ctx.fillRect(hx - hs / 2, hy - hs / 2, hs, hs);
              ctx.strokeRect(hx - hs / 2, hy - hs / 2, hs, hs);
            }
          } else if (el.width !== undefined) {
            ctx.fillStyle = accent;
            ctx.fillRect(b.x + b.w - hs / 2, b.y + b.h - hs / 2, hs, hs);
          }
        }
      }
      ctx.restore();
    }
    ctx.restore();
  }

  if (guides.x !== undefined || guides.y !== undefined) {
    ctx.save();
    ctx.strokeStyle = '#ec4899';
    ctx.lineWidth = 1 / camera.zoom;
    ctx.setLineDash([4 / camera.zoom, 4 / camera.zoom]);
    if (guides.x !== undefined) { ctx.beginPath(); ctx.moveTo(guides.x, -50000); ctx.lineTo(guides.x, 50000); ctx.stroke(); }
    if (guides.y !== undefined) { ctx.beginPath(); ctx.moveTo(-50000, guides.y); ctx.lineTo(50000, guides.y); ctx.stroke(); }
    ctx.restore();
  }
  if (snapPorts.length) {
    ctx.save();
    for (const p of snapPorts) {
      const rad = (p.active ? 6.5 : 4.5) / camera.zoom;
      ctx.fillStyle = p.active ? '#2563eb' : '#ffffff';
      ctx.strokeStyle = '#2563eb';
      ctx.lineWidth = 2 / camera.zoom;
      ctx.beginPath(); ctx.arc(p.x, p.y, rad, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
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

  const now = performance.now();
  for (let i = 1; i < laser.length; i++) {
    const age = (now - laser[i].t) / 1200;
    if (age >= 1) continue;
    ctx.strokeStyle = `rgba(239, 68, 68, ${1 - age})`;
    ctx.lineWidth = (6 * (1 - age)) / camera.zoom;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(laser[i - 1].x, laser[i - 1].y);
    ctx.lineTo(laser[i].x, laser[i].y);
    ctx.stroke();
  }
  ctx.restore();
}

export function exportToSvg(elements: BoardElement[], layers: Layer[], paper: PaperTheme): string {
  const vis = new Set(layers.filter((l) => l.visible).map((l) => l.id));
  const els = elements.filter((e) => vis.has(e.layerId));
  let [x0, y0, x1, y1] = [0, 0, 800, 600];
  if (els.length) {
    [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const el of els) {
      const b = getBounds(el);
      if (b.x < x0) x0 = b.x - 20; if (b.y < y0) y0 = b.y - 20;
      if (b.x + b.w > x1) x1 = b.x + b.w + 20; if (b.y + b.h > y1) y1 = b.y + b.h + 20;
    }
  }
  const tag = String.fromCharCode(60);
  const body = els.map((el) => {
    const [w, h] = [el.width || 0, el.height || 0];
    const fill = el.filled ? (el.fillColor || el.color) : 'none';
    const fOp = el.filled ? (el.fillColor ? '1' : '0.22') : '0';
    if (el.points?.length) {
      const d = el.points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0]} ${p[1]}`).join(' ');
      return `${tag}path d="${d}" fill="${fill}" fill-opacity="${fOp}" stroke="${el.color}" stroke-width="${el.strokeWidth}" stroke-linecap="round" opacity="${el.type === 'highlighter' ? 0.35 : 1}"/>`;
    }
    if (el.type === 'text' && el.text) {
      const safe = el.text.replace(/&/g, '&amp;').replace(/</g, '&lt;');
      return `${tag}text x="${el.x}" y="${el.y}" fill="${el.color}" font-size="${14 + el.strokeWidth}" font-family="sans-serif">${safe}${tag}/text>`;
    }
    if (el.type === 'circle') {
      return `${tag}ellipse cx="${el.x + w / 2}" cy="${el.y + h / 2}" rx="${Math.abs(w / 2)}" ry="${Math.abs(h / 2)}" fill="${fill}" fill-opacity="${fOp}" stroke="${el.color}" stroke-width="${el.strokeWidth}"/>`;
    }
    if (w || h) {
      return `${tag}rect x="${Math.min(el.x, el.x + w)}" y="${Math.min(el.y, el.y + h)}" width="${Math.abs(w)}" height="${Math.abs(h)}" rx="8" fill="${fill}" fill-opacity="${fOp}" stroke="${el.color}" stroke-width="${el.strokeWidth}"/>`;
    }
    return '';
  }).join('');
  return `${tag}svg xmlns="http://w3.org" viewBox="${x0} ${y0} ${x1 - x0} ${y1 - y0}" style="background:${PAPER_COLORS[paper].bg}">${body}${tag}/svg>`;
}

export function erasePointsAt(elements: BoardElement[], layers: Layer[], wx: number, wy: number, radius: number): BoardElement[] {
  const vis = new Set(layers.filter((l) => l.visible).map((l) => l.id));
  const next: BoardElement[] = [];
  for (const el of elements) {
    if (!vis.has(el.layerId) || !el.points?.length) {
      next.push(el);
      continue;
    }
    const segs: number[][][] = [];
    let cur: number[][] = [];
    for (const pt of el.points) {
      if (Math.hypot(pt[0] - wx, pt[1] - wy) <= radius) {
        if (cur.length >= 2) segs.push(cur);
        cur = [];
      } else {
        cur.push(pt);
      }
    }
    if (cur.length >= 2) segs.push(cur);
    if (segs.length === 1 && segs[0].length === el.points.length) {
      next.push(el);
    } else {
      segs.forEach((pts, idx) => {
        next.push({
          ...el,
          id: idx === 0 ? el.id : crypto.randomUUID(),
          x: pts[0][0],
          y: pts[0][1],
          points: pts,
          isStraightLine: false,
        });
      });
    }
  }
  return next;
}
