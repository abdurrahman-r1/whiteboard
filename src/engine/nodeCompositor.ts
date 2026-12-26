import { type CompNode } from '../core/types';

export function applyNodeGraphToCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  nodes: CompNode[]
): void {
  const blurNode = nodes.find((n) => n.type === 'blur');
  const radius = Number(blurNode?.params.radius ?? 0);
  if (radius > 0) {
    ctx.save();
    ctx.filter = 'blur(' + Math.min(24, radius) + 'px)';
    ctx.drawImage(ctx.canvas, 0, 0);
    ctx.restore();
  }

  const keyNode = nodes.find((n) => n.type === 'chroma-key');
  const tol = Number(keyNode?.params.tolerance ?? 0);
  if (keyNode && tol > 0) {
    const img = ctx.getImageData(0, 0, width, height);
    const d = img.data;
    const thresh = tol * 255;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i];
      const g = d[i + 1];
      const b = d[i + 2];
      if (g > r + 20 && g > b + 20 && g - Math.max(r, b) > 255 - thresh) {
        d[i] = 15;
        d[i + 1] = 23;
        d[i + 2] = 42;
      }
    }
    ctx.putImageData(img, 0, 0);
  }
}
