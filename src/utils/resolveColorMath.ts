export interface WRGBValues {
  w: number;
  r: number;
  g: number;
  b: number;
}

export interface CurvePoint {
  x: number;
  y: number;
}

export interface ResolveGradeState {
  splitScreen: boolean;
  splitPosition: number;
  temp: number;
  tint: number;
  contrast: number;
  pivot: number;
  midDetail: number;
  colorBoost: number;
  shadows: number;
  highlights: number;
  saturation: number;
  hue: number;
  lumMix: number;
  lift: WRGBValues;
  gamma: WRGBValues;
  gain: WRGBValues;
  offset: WRGBValues;
  logShadows: WRGBValues;
  logMidtones: WRGBValues;
  logHighlights: WRGBValues;
  logLowRange: number;
  logHighRange: number;
  customCurves: Record<'Y' | 'R' | 'G' | 'B', CurvePoint[]>;
  hslCurves: Record<'HueVsHue' | 'HueVsSat' | 'HueVsLum' | 'LumVsSat' | 'SatVsSat', CurvePoint[]>;
  qualifier: {
    enabled: boolean;
    hueCenter: number;
    hueWidth: number;
    hueSoft: number;
    satLow: number;
    satHigh: number;
    lumLow: number;
    lumHigh: number;
    cleanBlack: number;
    cleanWhite: number;
  };
}

export const INITIAL_RESOLVE_GRADE: ResolveGradeState = {
  splitScreen: true,
  splitPosition: 0.5,
  temp: 0,
  tint: 0,
  contrast: 1.0,
  pivot: 0.435,
  midDetail: 0,
  colorBoost: 0,
  shadows: 0,
  highlights: 0,
  saturation: 50,
  hue: 50,
  lumMix: 100,
  lift: { w: 0, r: 0, g: 0, b: 0 },
  gamma: { w: 0, r: 0, g: 0, b: 0 },
  gain: { w: 1, r: 1, g: 1, b: 1 },
  offset: { w: 25, r: 25, g: 25, b: 25 },
  logShadows: { w: 0, r: 0, g: 0, b: 0 },
  logMidtones: { w: 0, r: 0, g: 0, b: 0 },
  logHighlights: { w: 1, r: 1, g: 1, b: 1 },
  logLowRange: 0.33,
  logHighRange: 0.55,
  customCurves: {
    Y: [{ x: 0, y: 0 }, { x: 0.5, y: 0.5 }, { x: 1, y: 1 }],
    R: [{ x: 0, y: 0 }, { x: 0.5, y: 0.5 }, { x: 1, y: 1 }],
    G: [{ x: 0, y: 0 }, { x: 0.5, y: 0.5 }, { x: 1, y: 1 }],
    B: [{ x: 0, y: 0 }, { x: 0.5, y: 0.5 }, { x: 1, y: 1 }],
  },
  hslCurves: {
    HueVsHue: [{ x: 0, y: 0.5 }, { x: 0.25, y: 0.5 }, { x: 0.5, y: 0.5 }, { x: 0.75, y: 0.5 }, { x: 1, y: 0.5 }],
    HueVsSat: [{ x: 0, y: 0.5 }, { x: 0.25, y: 0.5 }, { x: 0.5, y: 0.5 }, { x: 0.75, y: 0.5 }, { x: 1, y: 0.5 }],
    HueVsLum: [{ x: 0, y: 0.5 }, { x: 0.25, y: 0.5 }, { x: 0.5, y: 0.5 }, { x: 0.75, y: 0.5 }, { x: 1, y: 0.5 }],
    LumVsSat: [{ x: 0, y: 0.5 }, { x: 0.5, y: 0.5 }, { x: 1, y: 0.5 }],
    SatVsSat: [{ x: 0, y: 0.5 }, { x: 0.5, y: 0.5 }, { x: 1, y: 0.5 }],
  },
  qualifier: {
    enabled: false,
    hueCenter: 180,
    hueWidth: 40,
    hueSoft: 15,
    satLow: 10,
    satHigh: 100,
    lumLow: 10,
    lumHigh: 95,
    cleanBlack: 0,
    cleanWhite: 0,
  },
};

function evalCurveLUT(pts: CurvePoint[]): Float32Array {
  const lut = new Float32Array(256);
  const sorted = [...pts].sort((a, b) => a.x - b.x);
  for (let i = 0; i < 256; i++) {
    const x = i / 255;
    if (x <= sorted[0].x) { lut[i] = sorted[0].y; continue; }
    if (x >= sorted[sorted.length - 1].x) { lut[i] = sorted[sorted.length - 1].y; continue; }
    for (let j = 0; j < sorted.length - 1; j++) {
      if (x >= sorted[j].x && x <= sorted[j + 1].x) {
        const t = (x - sorted[j].x) / Math.max(0.0001, sorted[j + 1].x - sorted[j].x);
        lut[i] = sorted[j].y + t * (sorted[j + 1].y - sorted[j].y);
        break;
      }
    }
  }
  return lut;
}

export function applyResolveGradeToCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  g: ResolveGradeState
): number[] {
  const img = ctx.getImageData(0, 0, width, height);
  const d = img.data;
  const hist = new Array(64).fill(0);
  const lutY = evalCurveLUT(g.customCurves.Y);
  const lutR = evalCurveLUT(g.customCurves.R);
  const lutG = evalCurveLUT(g.customCurves.G);
  const lutB = evalCurveLUT(g.customCurves.B);
  const lutHvH = evalCurveLUT(g.hslCurves.HueVsHue);
  const lutHvS = evalCurveLUT(g.hslCurves.HueVsSat);

  const satMult = (g.saturation / 50) * (1 + g.colorBoost / 100);
  const splitX = g.splitScreen ? Math.floor(width * g.splitPosition) : 0;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      let r = d[i] / 255;
      let gr = d[i + 1] / 255;
      let b = d[i + 2] / 255;
      const lumPre = 0.2126 * r + 0.7152 * gr + 0.0722 * b;
      hist[Math.min(63, Math.floor(lumPre * 63))]++;

      if (g.splitScreen && x < splitX) continue;

      // Temp & Tint
      r += g.temp * 0.0018;
      b -= g.temp * 0.0018;
      gr += g.tint * 0.0015;

      // Offset (25.00 = neutral) + Lift + Gain
      const offW = (g.offset.w - 25) * 0.01;
      r = (r + g.lift.r + g.lift.w + offW + (g.offset.r - 25) * 0.01) * g.gain.r * g.gain.w;
      gr = (gr + g.lift.g + g.lift.w + offW + (g.offset.g - 25) * 0.01) * g.gain.g * g.gain.w;
      b = (b + g.lift.b + g.lift.w + offW + (g.offset.b - 25) * 0.01) * g.gain.b * g.gain.w;

      // Gamma power
      const gamR = Math.max(0.2, 1 - (g.gamma.r + g.gamma.w) * 0.6);
      const gamG = Math.max(0.2, 1 - (g.gamma.g + g.gamma.w) * 0.6);
      const gamB = Math.max(0.2, 1 - (g.gamma.b + g.gamma.w) * 0.6);
      r = Math.pow(Math.max(0, r), gamR);
      gr = Math.pow(Math.max(0, gr), gamG);
      b = Math.pow(Math.max(0, b), gamB);

      // Contrast & Pivot
      r = (r - g.pivot) * g.contrast + g.pivot;
      gr = (gr - g.pivot) * g.contrast + g.pivot;
      b = (b - g.pivot) * g.contrast + g.pivot;

      // Custom RGB + Y Curves
      r = lutY[Math.min(255, Math.max(0, Math.round(lutR[Math.min(255, Math.max(0, Math.round(r * 255)))] * 255)))];
      gr = lutY[Math.min(255, Math.max(0, Math.round(lutG[Math.min(255, Math.max(0, Math.round(gr * 255)))] * 255)))];
      b = lutY[Math.min(255, Math.max(0, Math.round(lutB[Math.min(255, Math.max(0, Math.round(b * 255)))] * 255)))];

      // Saturation + Hue vs Sat
      const lum = 0.2126 * r + 0.7152 * gr + 0.0722 * b;
      const hIdx = Math.min(255, Math.max(0, Math.round(((Math.atan2(b - lum, r - lum) / (Math.PI * 2)) + 0.5) * 255)));
      const hSatBoost = 1 + (lutHvS[hIdx] - 0.5) * 1.6;
      const hShift = (lutHvH[hIdx] - 0.5) * 0.4 + (g.hue - 50) * 0.004;
      const finalSat = Math.max(0, satMult * hSatBoost);
      r = lum + (r - lum) * finalSat + hShift * 0.25;
      gr = lum + (gr - lum) * finalSat - hShift * 0.12;
      b = lum + (b - lum) * finalSat - hShift * 0.13;

      d[i] = Math.min(255, Math.max(0, Math.round(r * 255)));
      d[i + 1] = Math.min(255, Math.max(0, Math.round(gr * 255)));
      d[i + 2] = Math.min(255, Math.max(0, Math.round(b * 255)));
    }
  }
  ctx.putImageData(img, 0, 0);

  if (g.splitScreen) {
    ctx.fillStyle = '#0f1013';
    ctx.fillRect(splitX - 1, 0, 2, height);
  }
  return hist;
}
