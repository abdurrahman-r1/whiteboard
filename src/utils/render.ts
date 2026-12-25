import getStroke from 'perfect-freehand';
import { BoardElement } from '../store/useBoardStore';

function getSvgPathFromStroke(stroke: number[][]) {
  if (!stroke.length) return '';
  const d = stroke.reduce(
    (acc, [x0, y0], i, arr) => {
      const [x1, y1] = arr[(i + 1) % arr.length];
      acc.push(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2);
      return acc;
    },
    ['M', ...stroke[0], 'Q']
  );
  d.push('Z');
  return d.join(' ');
}

export function renderElements(
  ctx: CanvasRenderingContext2D,
  elements: BoardElement[],
  camera: { x: number; y: number; zoom: number }
) {
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.save();
  const gridSize = 24 * camera.zoom;
  ctx.fillStyle = '#dcd9d0';
  for (let x = camera.x % gridSize; x < ctx.canvas.width; x += gridSize) {
    for (let y = camera.y % gridSize; y < ctx.canvas.height; y += gridSize) {
      ctx.beginPath();
      ctx.arc(x, y, 1, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  ctx.save();
  ctx.translate(camera.x, camera.y);
  ctx.scale(camera.zoom, camera.zoom);
  elements.forEach((el) => {
    ctx.fillStyle = el.color;
    ctx.strokeStyle = el.color;
    if (el.type === 'pen' && el.points) {
      const outline = getStroke(el.points, { size: 6, thinning: 0.5, smoothing: 0.5, streamline: 0.5 });
      ctx.fill(new Path2D(getSvgPathFromStroke(outline)));
    } else if (el.type === 'rect' && el.width && el.height) {
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(el.x, el.y, el.width, el.height, 8);
      ctx.stroke();
    } else if (el.type === 'text' && el.text) {
      ctx.font = '18px Inter, system-ui, sans-serif';
      ctx.fillText(el.text, el.x, el.y);
    }
  });
  ctx.restore();
}
