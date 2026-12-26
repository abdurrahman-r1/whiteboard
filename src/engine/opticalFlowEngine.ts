export function blendFrameBuffers(
  frameA: Uint8ClampedArray,
  frameB: Uint8ClampedArray,
  alpha: number
): Uint8ClampedArray {
  const len = Math.min(frameA.length, frameB.length);
  const out = new Uint8ClampedArray(len);
  const t = Math.max(0, Math.min(1, alpha));
  const inv = 1 - t;
  for (let i = 0; i < len; i++) {
    out[i] = Math.round(frameA[i] * inv + frameB[i] * t);
  }
  return out;
}

export function estimateGlobalMotionShift(
  frameA: Uint8ClampedArray,
  frameB: Uint8ClampedArray,
  width: number,
  height: number,
  maxShift = 8
): { dx: number; dy: number } {
  let bestDx = 0;
  let bestDy = 0;
  let bestSad = Infinity;

  for (let dy = -maxShift; dy <= maxShift; dy += 2) {
    for (let dx = -maxShift; dx <= maxShift; dx += 2) {
      let sad = 0;
      let count = 0;
      for (let y = maxShift; y < height - maxShift; y += 4) {
        for (let x = maxShift; x < width - maxShift; x += 4) {
          const iA = (y * width + x) * 4;
          const iB = ((y + dy) * width + (x + dx)) * 4;
          sad += Math.abs(frameA[iA] - frameB[iB]) + Math.abs(frameA[iA + 1] - frameB[iB + 1]);
          count++;
        }
      }
      const avg = count > 0 ? sad / count : Infinity;
      if (avg < bestSad) {
        bestSad = avg;
        bestDx = dx;
        bestDy = dy;
      }
    }
  }
  return { dx: bestDx, dy: bestDy };
}
