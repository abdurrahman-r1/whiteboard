export interface Point {
  x: number;
  y: number;
}

export interface PresentationFrame {
  id: string;
  title: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export type RecognizedShape =
  | { type: 'line'; start: Point; end: Point }
  | { type: 'arrow'; start: Point; end: Point }
  | { type: 'rectangle'; x: number; y: number; width: number; height: number }
  | { type: 'ellipse'; cx: number; cy: number; rx: number; ry: number }
  | { type: 'triangle'; points: [Point, Point, Point] };

export function recognizeFreehandShape(pts: Point[]): RecognizedShape | null {
  if (pts.length < 8) return null;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  let pathLen = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
    if (i > 0) pathLen += Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y);
  }
  const w = maxX - minX;
  const h = maxY - minY;
  if (w < 16 && h < 16) return null;

  const start = pts[0];
  const end = pts[pts.length - 1];
  const directDist = Math.hypot(end.x - start.x, end.y - start.y);
  const closedDist = Math.hypot(end.x - start.x, end.y - start.y);

  // Straight line or arrow check
  if (directDist > 24 && pathLen / directDist < 1.14) {
    return { type: 'line', start, end };
  }

  // Closed loop check (circle/ellipse vs rectangle vs triangle)
  if (closedDist < Math.max(w, h) * 0.28) {
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    const rx = w / 2;
    const ry = h / 2;
    let radialErr = 0;
    let boxErr = 0;
    for (const p of pts) {
      const normDist = Math.hypot((p.x - cx) / (rx || 1), (p.y - cy) / (ry || 1));
      radialErr += Math.abs(normDist - 1);
      const dx = Math.min(Math.abs(p.x - minX), Math.abs(p.x - maxX)) / (w || 1);
      const dy = Math.min(Math.abs(p.y - minY), Math.abs(p.y - maxY)) / (h || 1);
      boxErr += Math.min(dx, dy);
    }
    radialErr /= pts.length;
    boxErr /= pts.length;
    if (radialErr < 0.16 && radialErr < boxErr * 1.4) {
      return { type: 'ellipse', cx, cy, rx, ry };
    }
    if (boxErr < 0.11) {
      return { type: 'rectangle', x: minX, y: minY, width: w, height: h };
    }
    return {
      type: 'triangle',
      points: [
        { x: cx, y: minY },
        { x: maxX, y: maxY },
        { x: minX, y: maxY },
      ],
    };
  }
  return null;
}

export function applyChromaKey(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  keyHex = '#00ff00',
  threshold = 0.25,
  smoothness = 0.08
): void {
  if (threshold <= 0) return;
  const rKey = parseInt(keyHex.slice(1, 3), 16) || 0;
  const gKey = parseInt(keyHex.slice(3, 5), 16) || 255;
  const bKey = parseInt(keyHex.slice(5, 7), 16) || 0;
  const img = ctx.getImageData(0, 0, width, height);
  const d = img.data;
  const maxDist = 441.67;
  for (let i = 0; i < d.length; i += 4) {
    const dist = Math.hypot(d[i] - rKey, d[i + 1] - gKey, d[i + 2] - bKey) / maxDist;
    if (dist < threshold) {
      d[i + 3] = 0;
    } else if (dist < threshold + smoothness) {
      d[i + 3] = Math.round(((dist - threshold) / smoothness) * d[i + 3]);
    }
  }
  ctx.putImageData(img, 0, 0);
}

export async function extractVideoFilmstrip(
  src: string,
  frameCount = 8
): Promise<string[]> {
  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.crossOrigin = 'anonymous';
    video.src = src;
    video.muted = true;
    video.preload = 'auto';
    const thumbs: string[] = [];
    video.onloadedmetadata = async () => {
      const dur = Math.max(0.1, video.duration || 1);
      const canvas = document.createElement('canvas');
      canvas.width = 96;
      canvas.height = 54;
      const ctx = canvas.getContext('2d');
      if (!ctx) return resolve([]);
      for (let i = 0; i < frameCount; i++) {
        video.currentTime = (dur * (i + 0.5)) / frameCount;
        await new Promise<void>((r) => {
          video.onseeked = () => r();
          setTimeout(r, 250);
        });
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        thumbs.push(canvas.toDataURL('image/jpeg', 0.65));
      }
      resolve(thumbs);
    };
    video.onerror = () => resolve([]);
  });
}

export function exportCanvasesToMultiPagePDF(
  pages: { canvas: HTMLCanvasElement; title?: string }[],
  filename = 'whiteboard-studio.pdf'
): void {
  if (!pages.length) return;
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [];
  let byteLen = 0;
  const pushStr = (s: string) => {
    const b = encoder.encode(s);
    chunks.push(b);
    byteLen += b.length;
  };
  const pushBytes = (b: Uint8Array) => {
    chunks.push(b);
    byteLen += b.length;
  };
  const markObj = () => offsets.push(byteLen);

  pushStr('%PDF-1.4\n');
  const pageCount = pages.length;
  const pageObjIds: number[] = [];
  for (let i = 0; i < pageCount; i++) pageObjIds.push(3 + i * 3);

  markObj(); // 1: Catalog
  pushStr('1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n');
  markObj(); // 2: Pages
  pushStr(
    `2 0 obj << /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageCount} >> endobj\n`
  );

  pages.forEach((p, idx) => {
    const pId = 3 + idx * 3;
    const cId = pId + 1;
    const iId = pId + 2;
    const w = p.canvas.width || 1920;
    const h = p.canvas.height || 1080;
    const dataUrl = p.canvas.toDataURL('image/jpeg', 0.92);
    const bin = atob(dataUrl.split(',')[1]);
    const jpgBytes = new Uint8Array(bin.length);
    for (let j = 0; j < bin.length; j++) jpgBytes[j] = bin.charCodeAt(j);

    markObj();
    pushStr(
      `${pId} 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /Im${idx} ${iId} 0 R >> >> /Contents ${cId} 0 R >> endobj\n`
    );
    const stream = `q ${w} 0 0 ${h} 0 0 cm /Im${idx} Do Q`;
    markObj();
    pushStr(`${cId} 0 obj << /Length ${stream.length} >> stream\n${stream}\nendstream endobj\n`);
    markObj();
    pushStr(
      `${iId} 0 obj << /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpgBytes.length} >> stream\n`
    );
    pushBytes(jpgBytes);
    pushStr('\nendstream endobj\n');
  });

  const xrefStart = byteLen;
  pushStr(`xref\n0 ${offsets.length + 1}\n0000000000 65535 f \n`);
  offsets.forEach((off) => pushStr(`${String(off).padStart(10, '0')} 00000 n \n`));
  pushStr(`trailer << /Size ${offsets.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`);

  const blob = new Blob(chunks as BlobPart[], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
