import { type CompNode } from '../core/types';

export function applyNodeGraphToCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  nodes: CompNode[]
): void {
  for (const node of nodes) {
    if (node.type === 'media-in' || node.type === 'media-out') continue;

    if (node.type === 'transform') {
      const panX = Number(node.params.panX ?? node.params.x ?? 0);
      const panY = Number(node.params.panY ?? node.params.y ?? 0);
      const scale = Number(node.params.scale ?? 1);
      if (panX !== 0 || panY !== 0 || scale !== 1) {
        const snap = document.createElement('canvas');
        snap.width = width;
        snap.height = height;
        snap.getContext('2d')?.drawImage(ctx.canvas, 0, 0);
        ctx.save();
        ctx.fillStyle = '#08090c';
        ctx.fillRect(0, 0, width, height);
        ctx.translate(width / 2 + panX, height / 2 + panY);
        ctx.scale(scale, scale);
        ctx.drawImage(snap, -width / 2, -height / 2);
        ctx.restore();
      }
    } else if (node.type === 'tracker-2d') {
      const gain = Number(node.params.gain ?? 1);
      const sat = Number(node.params.saturation ?? 1);
      if (gain !== 1 || sat !== 1) {
        ctx.save();
        ctx.filter = `brightness(${Math.max(0.1, gain)}) saturate(${Math.max(0, sat)})`;
        ctx.drawImage(ctx.canvas, 0, 0);
        ctx.restore();
      }
    } else if (node.type === 'blur') {
      const radius = Number(node.params.radius ?? 0);
      if (radius > 0) {
        ctx.save();
        ctx.filter = `blur(${Math.min(24, radius)}px)`;
        ctx.drawImage(ctx.canvas, 0, 0);
        ctx.restore();
      }
    } else if (node.type === 'chroma-key') {
      const tol = Number(node.params.tolerance ?? 0);
      if (tol > 0) {
        const img = ctx.getImageData(0, 0, width, height);
        const d = img.data;
        const thresh = tol * 255;
        for (let i = 0; i < d.length; i += 4) {
          const [r, g, b] = [d[i], d[i + 1], d[i + 2]];
          if (g > r + 20 && g > b + 20 && g - Math.max(r, b) > 255 - thresh) {
            d[i] = 12;
            d[i + 1] = 14;
            d[i + 2] = 18;
          }
        }
        ctx.putImageData(img, 0, 0);
      }
    } else if (node.type === 'roto-mask') {
      const feather = Math.max(1, Number(node.params.feather ?? 6));
      const invert = Number(node.params.invert ?? 0) > 0;
      ctx.save();
      const grad = ctx.createRadialGradient(
        width / 2,
        height / 2,
        Math.min(width, height) * (0.24 + feather * 0.01),
        width / 2,
        height / 2,
        Math.max(width, height) * 0.56
      );
      if (invert) {
        grad.addColorStop(0, 'rgba(8,9,12,0.88)');
        grad.addColorStop(1, 'rgba(8,9,12,0)');
      } else {
        grad.addColorStop(0, 'rgba(8,9,12,0)');
        grad.addColorStop(1, 'rgba(8,9,12,0.88)');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }
  }
}
