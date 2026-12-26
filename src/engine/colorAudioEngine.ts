import { type ClipGrade } from '../core/types';

// Exact spec formula: out = pow(max(0, in * gain + lift * (1 - in) + offset), 1 / gamma)
export function evaluatePrimaryChannel(
  input: number,
  lift: number,
  gamma: number,
  gain: number,
  offset: number
): number {
  const base = Math.max(0, input * gain + lift * (1 - input) + offset);
  const safeGamma = Math.max(0.05, gamma);
  return Math.pow(base, 1 / safeGamma);
}

export function gradePixelFloat32(
  rIn: number,
  gIn: number,
  bIn: number,
  grade: ClipGrade
): [number, number, number] {
  if (grade.bypass) return [rIn, gIn, bIn];

  let r = rIn + grade.temperature * 0.002;
  let g = gIn + grade.tint * 0.002;
  let b = bIn - grade.temperature * 0.002;

  r = evaluatePrimaryChannel(r, grade.lift.r + grade.lift.m, grade.gamma.r * grade.gamma.m, grade.gain.r * grade.gain.m, grade.offset.r + grade.offset.m);
  g = evaluatePrimaryChannel(g, grade.lift.g + grade.lift.m, grade.gamma.g * grade.gamma.m, grade.gain.g * grade.gain.m, grade.offset.g + grade.offset.m);
  b = evaluatePrimaryChannel(b, grade.lift.b + grade.lift.m, grade.gamma.b * grade.gamma.m, grade.gain.b * grade.gain.m, grade.offset.b + grade.offset.m);

  // Contrast & Pivot
  r = (r - grade.pivot) * grade.contrast + grade.pivot;
  g = (g - grade.pivot) * grade.contrast + grade.pivot;
  b = (b - grade.pivot) * grade.contrast + grade.pivot;

  // Saturation & Colour Boost
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const sat = Math.max(0, grade.saturation * (1 + grade.colorBoost));
  r = lum + (r - lum) * sat;
  g = lum + (g - lum) * sat;
  b = lum + (b - lum) * sat;

  return [Math.min(1, Math.max(0, r)), Math.min(1, Math.max(0, g)), Math.min(1, Math.max(0, b))];
}

export interface GradeLookup {
  r: Float32Array;
  g: Float32Array;
  b: Float32Array;
  contrast: number;
  pivot: number;
  saturation: number;
  colorBoost: number;
  bypass: boolean;
}

export function createGradeLookup(grade: ClipGrade): GradeLookup {
  const r = new Float32Array(256);
  const g = new Float32Array(256);
  const b = new Float32Array(256);

  for (let i = 0; i < 256; i++) {
    const input = i / 255;
    r[i] = evaluatePrimaryChannel(
      input + grade.temperature * 0.002,
      grade.lift.r + grade.lift.m,
      grade.gamma.r * grade.gamma.m,
      grade.gain.r * grade.gain.m,
      grade.offset.r + grade.offset.m
    );
    g[i] = evaluatePrimaryChannel(
      input + grade.tint * 0.002,
      grade.lift.g + grade.lift.m,
      grade.gamma.g * grade.gamma.m,
      grade.gain.g * grade.gain.m,
      grade.offset.g + grade.offset.m
    );
    b[i] = evaluatePrimaryChannel(
      input - grade.temperature * 0.002,
      grade.lift.b + grade.lift.m,
      grade.gamma.b * grade.gamma.m,
      grade.gain.b * grade.gain.m,
      grade.offset.b + grade.offset.m
    );
  }

  return {
    r,
    g,
    b,
    contrast: grade.contrast,
    pivot: grade.pivot,
    saturation: grade.saturation,
    colorBoost: grade.colorBoost,
    bypass: grade.bypass,
  };
}

export function gradePixelWithLookup(
  rIn: number,
  gIn: number,
  bIn: number,
  lookup: GradeLookup
): [number, number, number] {
  if (lookup.bypass) return [rIn / 255, gIn / 255, bIn / 255];

  let r = lookup.r[Math.min(255, Math.max(0, Math.round(rIn)))];
  let g = lookup.g[Math.min(255, Math.max(0, Math.round(gIn)))];
  let b = lookup.b[Math.min(255, Math.max(0, Math.round(bIn)))];

  r = (r - lookup.pivot) * lookup.contrast + lookup.pivot;
  g = (g - lookup.pivot) * lookup.contrast + lookup.pivot;
  b = (b - lookup.pivot) * lookup.contrast + lookup.pivot;

  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const sat = Math.max(0, lookup.saturation * (1 + lookup.colorBoost));
  r = lum + (r - lum) * sat;
  g = lum + (g - lum) * sat;
  b = lum + (b - lum) * sat;

  return [Math.min(1, Math.max(0, r)), Math.min(1, Math.max(0, g)), Math.min(1, Math.max(0, b))];
}

export function isGradeNeutral(grade: ClipGrade): boolean {
  return grade.bypass
    || (
      grade.lift.m === 0 && grade.lift.r === 0 && grade.lift.g === 0 && grade.lift.b === 0
      && grade.gamma.m === 1 && grade.gamma.r === 1 && grade.gamma.g === 1 && grade.gamma.b === 1
      && grade.gain.m === 1 && grade.gain.r === 1 && grade.gain.g === 1 && grade.gain.b === 1
      && grade.offset.m === 0 && grade.offset.r === 0 && grade.offset.g === 0 && grade.offset.b === 0
      && grade.contrast === 1
      && grade.saturation === 1
      && grade.temperature === 0
      && grade.tint === 0
      && grade.colorBoost === 0
    );
}

export function computeImageScopes(data: Uint8ClampedArray): {
  paradeR: number[];
  paradeG: number[];
  paradeB: number[];
  lumaHist: number[];
} {
  const paradeR = new Array(64).fill(0);
  const paradeG = new Array(64).fill(0);
  const paradeB = new Array(64).fill(0);
  const lumaHist = new Array(64).fill(0);
  for (let i = 0; i < data.length; i += 16) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    paradeR[r >> 2]++;
    paradeG[g >> 2]++;
    paradeB[b >> 2]++;
    const y = Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b);
    lumaHist[Math.min(63, y >> 2)]++;
  }
  return { paradeR, paradeG, paradeB, lumaHist };
}

// ITU-R BS.1770 integrated LUFS estimator
export function computeIntegratedLUFS(samples: Float32Array): number {
  if (!samples.length) return -Infinity;
  let sumSq = 0;
  for (let i = 0; i < samples.length; i++) {
    sumSq += samples[i] * samples[i];
  }
  const meanSq = sumSq / samples.length;
  if (meanSq <= 1e-12) return -Infinity;
  return -0.691 + 10 * Math.log10(meanSq);
}

// Zero-click crossfade envelope at clip cut boundaries
export function applyClicklessCutEnvelope(samples: Float32Array, fadeSamples = 128): Float32Array {
  const out = new Float32Array(samples);
  const n = Math.min(fadeSamples, Math.floor(out.length / 2));
  for (let i = 0; i < n; i++) {
    const gain = i / Math.max(1, n);
    out[i] *= gain;
    out[out.length - 1 - i] *= gain;
  }
  return out;
}
