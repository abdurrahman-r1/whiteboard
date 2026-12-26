export interface StabilizationParams {
  smoothing: number;
  cropRatio: number;
  cameraLock: boolean;
}

export function computeStabilizedTransform(
  rawDx: number,
  rawDy: number,
  params: StabilizationParams
): { tx: number; ty: number; scale: number } {
  if (params.cameraLock) {
    return { tx: -rawDx, ty: -rawDy, scale: +(1 / Math.max(0.5, params.cropRatio)).toFixed(3) };
  }
  const damp = Math.max(0, Math.min(1, params.smoothing));
  return {
    tx: +(-rawDx * damp).toFixed(2),
    ty: +(-rawDy * damp).toFixed(2),
    scale: +(1 / Math.max(0.5, params.cropRatio)).toFixed(3),
  };
}

export function applyRadialLensCorrection(
  nx: number,
  ny: number,
  k1: number
): { u: number; v: number } {
  const r2 = nx * nx + ny * ny;
  const factor = 1 + k1 * r2;
  return { u: +(nx * factor).toFixed(4), v: +(ny * factor).toFixed(4) };
}

export function applyFilmGrainAndVignette(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  grainAmount: number,
  vignetteAmount: number
): void {
  const cx = width / 2;
  const cy = height / 2;
  const maxDist = Math.hypot(cx, cy) || 1;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const distNorm = Math.hypot(x - cx, y - cy) / maxDist;
      const vig = 1 - vignetteAmount * distNorm * distNorm;
      const noise = grainAmount > 0 ? (Math.random() - 0.5) * grainAmount * 40 : 0;

      data[idx] = Math.min(255, Math.max(0, Math.round(data[idx] * vig + noise)));
      data[idx + 1] = Math.min(255, Math.max(0, Math.round(data[idx + 1] * vig + noise)));
      data[idx + 2] = Math.min(255, Math.max(0, Math.round(data[idx + 2] * vig + noise)));
    }
  }
}
