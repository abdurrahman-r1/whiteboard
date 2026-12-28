export type NeuralIntent =
  | 'table'
  | 'chart'
  | 'analyze_data'
  | 'plot_math'
  | 'mermaid'
  | 'flowchart_prose'
  | 'mindmap'
  | 'draw_shape'
  | 'write_text'
  | 'write_title'
  | 'add_sticky'
  | 'organize'
  | 'theme'
  | 'clear'
  | 'undo'
  | 'summarize'
  | 'brainstorm'
  | 'help';

export const NEURAL_INTENTS: NeuralIntent[] = [
  'table', 'chart', 'analyze_data', 'plot_math', 'mermaid', 'flowchart_prose',
  'mindmap', 'draw_shape', 'write_text', 'write_title', 'add_sticky', 'organize',
  'theme', 'clear', 'undo', 'summarize', 'brainstorm', 'help',
];

export interface BoardSignalContext {
  elementCount: number;
  selectedCount: number;
  hasChart: boolean;
  hasTable: boolean;
  stickyCount: number;
  frameCount: number;
}

export interface NeuralDiagnostic {
  intent: NeuralIntent;
  posterior: number;
  entropy: number;
  confidencePct: number;
  top3: { intent: NeuralIntent; prob: number }[];
  lastLoss: number;
  stepsTrained: number;
}

const FEAT_DIM = 136; // 128 hashed trigram/bigram features + 8 live board signals
const HID_DIM = 48;
const OUT_DIM = NEURAL_INTENTS.length;

function fnvHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % 128;
}

export function extractHybridFeatures(text: string, ctx: BoardSignalContext): Float32Array {
  const x = new Float32Array(FEAT_DIM);
  const norm = ` ${text.toLowerCase().replace(/[^a-z0-9+\-*/^=().,:<>|\s]/g, ' ').replace(/\s+/g, ' ').trim()} `;
  const words = norm.trim().split(' ').filter(Boolean);

  for (const w of words) {
    x[fnvHash(`w:${w}`)] += 1.0;
    const padded = `<${w}>`;
    for (let i = 0; i <= padded.length - 3; i++) {
      x[fnvHash(`c:${padded.slice(i, i + 3)}`)] += 0.45;
    }
  }
  for (let i = 0; i < words.length - 1; i++) {
    x[fnvHash(`b:${words[i]}_${words[i + 1]}`)] += 0.85;
  }

  // L2 normalize text hashed block [0..127]
  let sq = 0;
  for (let i = 0; i < 128; i++) sq += x[i] * x[i];
  const inv = sq > 1e-8 ? 1 / Math.sqrt(sq) : 0;
  for (let i = 0; i < 128; i++) x[i] *= inv;

  // Live board context features [128..135]
  x[128] = ctx.elementCount > 0 ? 1 : 0;
  x[129] = Math.min(1, ctx.elementCount / 20);
  x[130] = ctx.selectedCount > 0 ? 1 : 0;
  x[131] = ctx.hasChart ? 1 : 0;
  x[132] = ctx.hasTable ? 1 : 0;
  x[133] = ctx.stickyCount >= 2 ? 1 : 0;
  x[134] = ctx.frameCount > 0 ? 1 : 0;
  x[135] = /[0-9]/.test(text) ? 1 : 0;
  return x;
}
const SEED_CORPUS: { text: string; intent: NeuralIntent; ctx?: Partial<BoardSignalContext> }[] = [
  { text: 'create a 3x3 table with data', intent: 'table' },
  { text: 'make a comparison matrix grid rows columns', intent: 'table' },
  { text: 'draw a bar chart of quarterly sales', intent: 'chart' },
  { text: 'plot a pie chart or line graph', intent: 'chart' },
  { text: 'analyze my chart forecast trend average sum slope regression', intent: 'analyze_data', ctx: { hasChart: true } },
  { text: 'what is the total mean outlier growth in this table', intent: 'analyze_data', ctx: { hasTable: true } },
  { text: 'plot function f(x) = sin(x) * cos(x) graph equation', intent: 'plot_math' },
  { text: 'graph parabola y = x^2 - 4x + 3', intent: 'plot_math' },
  { text: 'mermaid graph TD A[Start] --> B[End]', intent: 'mermaid' },
  { text: 'flowchart LR Input --> Process --> Output', intent: 'mermaid' },
  { text: 'first user logs in then check token finally load dashboard', intent: 'flowchart_prose' },
  { text: 'step one research step two build step three test', intent: 'flowchart_prose' },
  { text: 'mindmap Launch Strategy: Design, Engineering, Marketing, QA', intent: 'mindmap' },
  { text: 'draw a blue circle on the top left radius 40', intent: 'draw_shape' },
  { text: 'create a red rectangle or frame in the center', intent: 'draw_shape' },
  { text: 'write hello world on the board', intent: 'write_text' },
  { text: 'add title Product Architecture', intent: 'write_title' },
  { text: 'put a sticky note to review pull request', intent: 'add_sticky' },
  { text: 'cluster group arrange tidy sticky notes by color', intent: 'organize', ctx: { stickyCount: 4 } },
  { text: 'switch to dark theme or blueprint', intent: 'theme' },
  { text: 'clear the whole board wipe canvas', intent: 'clear' },
  { text: 'undo my last action', intent: 'undo' },
  { text: 'what is on my board summarize everything inside frame', intent: 'summarize', ctx: { elementCount: 5 } },
  { text: 'brainstorm 4 ideas for a mobile app', intent: 'brainstorm' },
  { text: 'help me with commands what can you do', intent: 'help' },
];

export class HybridBayesianNetwork {
  private w1 = new Float32Array(HID_DIM * FEAT_DIM);
  private b1 = new Float32Array(HID_DIM);
  private w2 = new Float32Array(OUT_DIM * HID_DIM);
  private b2 = new Float32Array(OUT_DIM);

  // Adam optimizer moments
  private mw1 = new Float32Array(HID_DIM * FEAT_DIM);
  private vw1 = new Float32Array(HID_DIM * FEAT_DIM);
  private mw2 = new Float32Array(OUT_DIM * HID_DIM);
  private vw2 = new Float32Array(OUT_DIM * HID_DIM);
  private t = 0;

  // Dirichlet-Multinomial Bayesian priors & feature likelihoods
  private dirichletAlpha = new Float32Array(OUT_DIM).fill(1.5);
  private bayesCounts = new Float32Array(OUT_DIM * 128).fill(0.5);
  private bayesTotals = new Float32Array(OUT_DIM).fill(64);

  public lastLoss = 0.04;
  public stepsTrained = 0;

  constructor() {
    let seed = 424242;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return (seed / 4294967296 - 0.5) * 0.24;
    };
    for (let i = 0; i < this.w1.length; i++) this.w1[i] = rand();
    for (let i = 0; i < this.w2.length; i++) this.w2[i] = rand();

    const defaultCtx: BoardSignalContext = { elementCount: 0, selectedCount: 0, hasChart: false, hasTable: false, stickyCount: 0, frameCount: 0 };
    for (const s of SEED_CORPUS) {
      const idx = NEURAL_INTENTS.indexOf(s.intent);
      const x = extractHybridFeatures(s.text, { ...defaultCtx, ...(s.ctx || {}) });
      this.updateBayesCounts(x, idx, 2.0);
    }
    for (let ep = 0; ep < 55; ep++) {
      for (const s of SEED_CORPUS) {
        const idx = NEURAL_INTENTS.indexOf(s.intent);
        const x = extractHybridFeatures(s.text, { ...defaultCtx, ...(s.ctx || {}) });
        this.trainStep(x, idx, 0.025);
      }
    }
  }

  private updateBayesCounts(x: Float32Array, classIdx: number, weight: number) {
    this.dirichletAlpha[classIdx] = Math.max(0.25, this.dirichletAlpha[classIdx] + weight);
    const offset = classIdx * 128;
    for (let j = 0; j < 128; j++) {
      if (x[j] > 0) {
        const delta = x[j] * weight;
        this.bayesCounts[offset + j] = Math.max(0.05, this.bayesCounts[offset + j] + delta);
        this.bayesTotals[classIdx] = Math.max(1, this.bayesTotals[classIdx] + delta);
      }
    }
  }

  private forward(x: Float32Array) {
    const h = new Float32Array(HID_DIM);
    for (let i = 0; i < HID_DIM; i++) {
      let sum = this.b1[i];
      const row = i * FEAT_DIM;
      for (let j = 0; j < FEAT_DIM; j++) sum += this.w1[row + j] * x[j];
      h[i] = sum > 0 ? sum : 0.01 * sum; // LeakyReLU
    }
    const logits = new Float32Array(OUT_DIM);
    let maxL = -Infinity;
    for (let i = 0; i < OUT_DIM; i++) {
      let sum = this.b2[i];
      const row = i * HID_DIM;
      for (let j = 0; j < HID_DIM; j++) sum += this.w2[row + j] * h[j];
      logits[i] = sum;
      if (sum > maxL) maxL = sum;
    }
    const probs = new Float32Array(OUT_DIM);
    let expSum = 0;
    for (let i = 0; i < OUT_DIM; i++) {
      probs[i] = Math.exp(logits[i] - maxL);
      expSum += probs[i];
    }
    for (let i = 0; i < OUT_DIM; i++) probs[i] /= expSum;
    return { h, probs };
  }

  public trainStep(x: Float32Array, targetIdx: number, lr = 0.018): number {
    this.t++;
    const { h, probs } = this.forward(x);
    const loss = -Math.log(Math.max(1e-7, probs[targetIdx]));
    this.lastLoss = 0.85 * this.lastLoss + 0.15 * loss;
    this.stepsTrained++;

    const dZ2 = new Float32Array(OUT_DIM);
    for (let i = 0; i < OUT_DIM; i++) dZ2[i] = probs[i] - (i === targetIdx ? 1 : 0);

    const dH = new Float32Array(HID_DIM);
    const b1 = 0.9, b2 = 0.999, eps = 1e-8;
    const bc1 = 1 - Math.pow(b1, this.t);
    const bc2 = 1 - Math.pow(b2, this.t);

    for (let i = 0; i < OUT_DIM; i++) {
      const row = i * HID_DIM;
      for (let j = 0; j < HID_DIM; j++) {
        const idx = row + j;
        dH[j] += dZ2[i] * this.w2[idx];
        const g = dZ2[i] * h[j] + 0.0005 * this.w2[idx];
        this.mw2[idx] = b1 * this.mw2[idx] + (1 - b1) * g;
        this.vw2[idx] = b2 * this.vw2[idx] + (1 - b2) * g * g;
        this.w2[idx] -= (lr * (this.mw2[idx] / bc1)) / (Math.sqrt(this.vw2[idx] / bc2) + eps);
      }
      this.b2[i] -= lr * dZ2[i];
    }

    for (let j = 0; j < HID_DIM; j++) {
      const gradAct = h[j] > 0 ? dH[j] : 0.01 * dH[j];
      const row = j * FEAT_DIM;
      for (let k = 0; k < FEAT_DIM; k++) {
        if (x[k] === 0) continue;
        const idx = row + k;
        const g = gradAct * x[k] + 0.0005 * this.w1[idx];
        this.mw1[idx] = b1 * this.mw1[idx] + (1 - b1) * g;
        this.vw1[idx] = b2 * this.vw1[idx] + (1 - b2) * g * g;
        this.w1[idx] -= (lr * (this.mw1[idx] / bc1)) / (Math.sqrt(this.vw1[idx] / bc2) + eps);
      }
      this.b1[j] -= lr * gradAct;
    }
    return loss;
  }

  public reinforceFeedback(text: string, ctx: BoardSignalContext, intent: NeuralIntent, positive: boolean) {
    const idx = NEURAL_INTENTS.indexOf(intent);
    if (idx < 0) return;
    const x = extractHybridFeatures(text, ctx);
    if (positive) {
      this.updateBayesCounts(x, idx, 1.2);
      this.trainStep(x, idx, 0.02);
    } else {
      this.dirichletAlpha[idx] = Math.max(0.25, this.dirichletAlpha[idx] - 0.8);
      const fallbackIdx = NEURAL_INTENTS.indexOf('help');
      this.trainStep(x, fallbackIdx, 0.012);
    }
  }

  public infer(text: string, ctx: BoardSignalContext): NeuralDiagnostic {
    const x = extractHybridFeatures(text, ctx);
    const { probs } = this.forward(x);

    let alphaSum = 0;
    for (let i = 0; i < OUT_DIM; i++) alphaSum += this.dirichletAlpha[i];

    const logBayes = new Float32Array(OUT_DIM);
    let maxB = -Infinity;
    for (let c = 0; c < OUT_DIM; c++) {
      let lp = Math.log(this.dirichletAlpha[c] / alphaSum);
      const offset = c * 128;
      const tot = this.bayesTotals[c];
      for (let j = 0; j < 128; j++) {
        if (x[j] > 0) lp += x[j] * Math.log(this.bayesCounts[offset + j] / tot);
      }
      logBayes[c] = lp;
      if (lp > maxB) maxB = lp;
    }

    const bayesProbs = new Float32Array(OUT_DIM);
    let bSum = 0;
    for (let c = 0; c < OUT_DIM; c++) {
      bayesProbs[c] = Math.exp(logBayes[c] - maxB);
      bSum += bayesProbs[c];
    }

    const fused = new Float32Array(OUT_DIM);
    let entropy = 0;
    for (let c = 0; c < OUT_DIM; c++) {
      const p = 0.65 * probs[c] + 0.35 * (bayesProbs[c] / bSum);
      fused[c] = p;
      if (p > 1e-9) entropy -= p * Math.log2(p);
    }

    const ranked = NEURAL_INTENTS.map((intent, i) => ({ intent, prob: fused[i] })).sort((a, b) => b.prob - a.prob);
    const best = ranked[0];
    return {
      intent: best.intent,
      posterior: best.prob,
      entropy: Number(entropy.toFixed(2)),
      confidencePct: Math.round(best.prob * 100),
      top3: ranked.slice(0, 3),
      lastLoss: Number(this.lastLoss.toFixed(4)),
      stepsTrained: this.stepsTrained,
    };
  }
}
export interface BayesianRegressionResult {
  mean: number;
  sum: number;
  min: number;
  max: number;
  slope: number;
  intercept: number;
  r2: number;
  sigma: number;
  forecast: { step: number; mean: number; low95: number; high95: number }[];
}

export function bayesianLinearRegression(values: number[], stepsAhead = 3): BayesianRegressionResult {
  const n = values.length;
  const sum = values.reduce((a, b) => a + b, 0);
  const mean = sum / Math.max(1, n);
  const min = Math.min(...values);
  const max = Math.max(...values);

  if (n < 2) {
    return {
      mean, sum, min, max, slope: 0, intercept: mean, r2: 1, sigma: 0,
      forecast: Array.from({ length: stepsAhead }, (_, k) => ({ step: n + k + 1, mean, low95: mean, high95: mean })),
    };
  }

  // Conjugate Normal-Inverse-Gamma ridge-regularized OLS posterior
  const priorPrecision = 0.05;
  let sx = 0, sy = 0, sxx = 0, sxy = 0;
  for (let i = 0; i < n; i++) {
    sx += i; sy += values[i]; sxx += i * i; sxy += i * values[i];
  }
  const denom = (n + priorPrecision) * (sxx + priorPrecision) - sx * sx;
  const slope = ((n + priorPrecision) * sxy - sx * sy) / denom;
  const intercept = (sy - slope * sx) / (n + priorPrecision);

  let ssRes = 0, ssTot = 0;
  for (let i = 0; i < n; i++) {
    const pred = intercept + slope * i;
    ssRes += (values[i] - pred) ** 2;
    ssTot += (values[i] - mean) ** 2;
  }
  const r2 = ssTot > 1e-9 ? Math.max(0, 1 - ssRes / ssTot) : 1;
  const sigma = Math.sqrt(ssRes / Math.max(1, n - 2));
  const xBar = sx / n;
  const sxxCentered = Math.max(1e-6, sxx - n * xBar * xBar);

  const forecast = Array.from({ length: stepsAhead }, (_, k) => {
    const xStar = n + k;
    const predMean = intercept + slope * xStar;
    const predStd = sigma * Math.sqrt(1 + 1 / n + ((xStar - xBar) ** 2) / sxxCentered);
    return {
      step: xStar + 1,
      mean: Number(predMean.toFixed(2)),
      low95: Number((predMean - 1.96 * predStd).toFixed(2)),
      high95: Number((predMean + 1.96 * predStd).toFixed(2)),
    };
  });

  return {
    mean: Number(mean.toFixed(2)),
    sum: Number(sum.toFixed(2)),
    min: Number(min.toFixed(2)),
    max: Number(max.toFixed(2)),
    slope: Number(slope.toFixed(3)),
    intercept: Number(intercept.toFixed(2)),
    r2: Number(r2.toFixed(3)),
    sigma: Number(sigma.toFixed(2)),
    forecast,
  };
}

export function evaluateSafeMathExpression(expr: string, xVal: number): number | null {
  const clean = expr
    .toLowerCase()
    .replace(/^[yf]\s*\(\s*x\s*\)\s*=\s*/i, '')
    .replace(/^y\s*=\s*/i, '')
    .replace(/\^/g, '**')
    .replace(/\bsin\b/g, 'Math.sin')
    .replace(/\bcos\b/g, 'Math.cos')
    .replace(/\btan\b/g, 'Math.tan')
    .replace(/\bsqrt\b/g, 'Math.sqrt')
    .replace(/\babs\b/g, 'Math.abs')
    .replace(/\blog\b/g, 'Math.log')
    .replace(/\bexp\b/g, 'Math.exp')
    .replace(/\bpi\b/g, 'Math.PI')
    .replace(/\be\b/g, 'Math.E');

  if (!/^[0-9x+\-*/().\sMathsincoqrtablgexpPIE]+$/.test(clean)) return null;
  try {
    const fn = new Function('x', `return (${clean});`);
    const out = Number(fn(xVal));
    return Number.isFinite(out) ? out : null;
  } catch {
    return null;
  }
}

let sharedBrain: HybridBayesianNetwork | null = null;
export const getHybridBrain = () => (sharedBrain ??= new HybridBayesianNetwork());

export type StrokeShapeClass = 'rect' | 'circle' | 'diamond' | 'triangle' | 'arrow' | 'none';
const STROKE_CLASSES: StrokeShapeClass[] = ['rect', 'circle', 'diamond', 'triangle', 'arrow', 'none'];

function resampleArcLength(pts: number[][], count = 16): [number, number][] {
  if (pts.length === 0) return Array.from({ length: count }, () => [0, 0]);
  if (pts.length === 1) return Array.from({ length: count }, () => [pts[0][0], pts[0][1]]);

  const cumLen = [0];
  for (let i = 1; i < pts.length; i++) {
    cumLen.push(cumLen[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  }
  const total = cumLen[cumLen.length - 1];
  if (total < 1e-4) return Array.from({ length: count }, () => [pts[0][0], pts[0][1]]);

  const out: [number, number][] = [];
  let seg = 0;
  for (let k = 0; k < count; k++) {
    const target = (k / (count - 1)) * total;
    while (seg < cumLen.length - 2 && cumLen[seg + 1] < target) seg++;
    const segLen = Math.max(1e-6, cumLen[seg + 1] - cumLen[seg]);
    const t = Math.max(0, Math.min(1, (target - cumLen[seg]) / segLen));
    out.push([
      pts[seg][0] + (pts[seg + 1][0] - pts[seg][0]) * t,
      pts[seg][1] + (pts[seg + 1][1] - pts[seg][1]) * t,
    ]);
  }
  return out;
}

export class OnlineStrokeBackpropNet {
  private w1 = new Float32Array(28 * 38);
  private b1 = new Float32Array(28);
  private w2 = new Float32Array(6 * 28);
  private b2 = new Float32Array(6);

  constructor() {
    let seed = 9001;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return (seed / 4294967296 - 0.5) * 0.28;
    };
    for (let i = 0; i < this.w1.length; i++) this.w1[i] = rand();
    for (let i = 0; i < this.w2.length; i++) this.w2[i] = rand();

    const genPoly = (verts: [number, number][], close = true) => {
      const pts: number[][] = [];
      const segs = close ? verts.length : verts.length - 1;
      for (let s = 0; s < segs; s++) {
        const [x0, y0] = verts[s];
        const [x1, y1] = verts[(s + 1) % verts.length];
        for (let k = 0; k <= 8; k++) {
          const t = k / 8;
          pts.push([x0 + (x1 - x0) * t, y0 + (y1 - y0) * t]);
        }
      }
      return pts;
    };
    const circlePts = Array.from({ length: 33 }, (_, i) => {
      const a = (i / 32) * Math.PI * 2;
      return [0.5 + 0.45 * Math.cos(a), 0.5 + 0.45 * Math.sin(a)];
    });
    const squigglePts = Array.from({ length: 32 }, (_, i) => {
      const t = i / 31;
      return [0.1 + 0.8 * t, 0.5 + 0.35 * Math.sin(t * Math.PI * 5)];
    });
    const openCurvePts = Array.from({ length: 20 }, (_, i) => {
      const a = -Math.PI * 0.7 + (i / 19) * Math.PI * 1.3;
      return [0.5 + 0.4 * Math.cos(a), 0.5 + 0.4 * Math.sin(a)];
    });

    const samples: { pts: number[][]; cls: StrokeShapeClass }[] = [
      { pts: genPoly([[0.1, 0.1], [0.9, 0.1], [0.9, 0.9], [0.1, 0.9]]), cls: 'rect' },
      { pts: genPoly([[0.1, 0.9], [0.1, 0.1], [0.9, 0.1], [0.9, 0.9]]), cls: 'rect' },
      { pts: circlePts, cls: 'circle' },
      { pts: [...circlePts].reverse(), cls: 'circle' },
      { pts: genPoly([[0.5, 0.05], [0.95, 0.5], [0.5, 0.95], [0.05, 0.5]]), cls: 'diamond' },
      { pts: genPoly([[0.5, 0.08], [0.92, 0.9], [0.08, 0.9]]), cls: 'triangle' },
      { pts: genPoly([[0.08, 0.9], [0.5, 0.08], [0.92, 0.9]]), cls: 'triangle' },
      { pts: genPoly([[0.1, 0.5], [0.9, 0.5]], false), cls: 'arrow' },
      { pts: genPoly([[0.1, 0.9], [0.9, 0.1]], false), cls: 'arrow' },
      { pts: squigglePts, cls: 'none' },
      { pts: openCurvePts, cls: 'none' },
    ];
    for (let ep = 0; ep < 110; ep++) {
      for (const sm of samples) this.train(sm.pts, sm.cls, 0.05);
    }
  }

  private computeStats(pts: number[][]) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    let pathLen = 0;
    for (let i = 0; i < pts.length; i++) {
      const [x, y] = pts[i];
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
      if (i > 0) pathLen += Math.hypot(x - pts[i - 1][0], y - pts[i - 1][1]);
    }
    const w = Math.max(1e-3, maxX - minX);
    const h = Math.max(1e-3, maxY - minY);
    const diag = Math.hypot(w, h);
    const endDist = Math.hypot(pts[pts.length - 1][0] - pts[0][0], pts[pts.length - 1][1] - pts[0][1]);
    const closureRatio = endDist / Math.max(1e-3, diag);
    const straightness = endDist / Math.max(1e-3, pathLen);

    const sampled = resampleArcLength(pts, 16);
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    let radMean = 0;
    const radii: number[] = [];
    let boxAlign = 0;
    for (const [sx, sy] of sampled) {
      const r = Math.hypot((sx - cx) / (w / 2), (sy - cy) / (h / 2));
      radii.push(r);
      radMean += r;
      const dx = Math.min(Math.abs(sx - minX), Math.abs(sx - maxX)) / w;
      const dy = Math.min(Math.abs(sy - minY), Math.abs(sy - maxY)) / h;
      boxAlign += Math.min(dx, dy);
    }
    radMean /= sampled.length;
    const radialStd = Math.sqrt(radii.reduce((acc, r) => acc + (r - radMean) ** 2, 0) / radii.length);
    const boxErr = boxAlign / sampled.length;

    let totalTurn = 0;
    for (let i = 1; i < sampled.length - 1; i++) {
      const a1 = Math.atan2(sampled[i][1] - sampled[i - 1][1], sampled[i][0] - sampled[i - 1][0]);
      const a2 = Math.atan2(sampled[i + 1][1] - sampled[i][1], sampled[i + 1][0] - sampled[i][0]);
      let d = a2 - a1;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      totalTurn += Math.abs(d);
    }

    return { minX, minY, w, h, diag, closureRatio, straightness, radialStd, boxErr, totalTurn, sampled };
  }

  public extractFeatures(pts: number[][]): Float32Array {
    const feat = new Float32Array(38);
    if (pts.length < 2) return feat;
    const st = this.computeStats(pts);
    for (let i = 0; i < 16; i++) {
      feat[i * 2] = (st.sampled[i][0] - st.minX) / st.w - 0.5;
      feat[i * 2 + 1] = (st.sampled[i][1] - st.minY) / st.h - 0.5;
    }
    feat[32] = Math.min(1, st.closureRatio);
    feat[33] = Math.min(1, st.straightness);
    feat[34] = Math.min(1, st.radialStd * 3);
    feat[35] = Math.min(1, st.boxErr * 4);
    feat[36] = Math.min(1, st.totalTurn / (Math.PI * 3));
    feat[37] = st.w / (st.w + st.h);
    return feat;
  }

  private forward(x: Float32Array) {
    const h = new Float32Array(28);
    for (let i = 0; i < 28; i++) {
      let s = this.b1[i];
      for (let j = 0; j < 38; j++) s += this.w1[i * 38 + j] * x[j];
      h[i] = Math.max(0, s);
    }
    const logits = new Float32Array(6);
    let maxL = -Infinity;
    for (let i = 0; i < 6; i++) {
      let s = this.b2[i];
      for (let j = 0; j < 28; j++) s += this.w2[i * 28 + j] * h[j];
      logits[i] = s;
      if (s > maxL) maxL = s;
    }
    const probs = new Float32Array(6);
    let sum = 0;
    for (let i = 0; i < 6; i++) { probs[i] = Math.exp(logits[i] - maxL); sum += probs[i]; }
    for (let i = 0; i < 6; i++) probs[i] /= sum;
    return { h, probs };
  }

  public train(pts: number[][], label: StrokeShapeClass, lr = 0.035) {
    const target = STROKE_CLASSES.indexOf(label);
    if (target < 0) return;
    const x = this.extractFeatures(pts);
    const { h, probs } = this.forward(x);
    const dZ2 = probs.map((p, i) => p - (i === target ? 1 : 0));
    const dH = new Float32Array(28);
    for (let i = 0; i < 6; i++) {
      for (let j = 0; j < 28; j++) {
        dH[j] += dZ2[i] * this.w2[i * 28 + j];
        this.w2[i * 28 + j] -= lr * dZ2[i] * h[j];
      }
      this.b2[i] -= lr * dZ2[i];
    }
    for (let j = 0; j < 28; j++) {
      if (h[j] <= 0) continue;
      for (let k = 0; k < 38; k++) this.w1[j * 38 + k] -= lr * dH[j] * x[k];
      this.b1[j] -= lr * dH[j];
    }
  }

  public predict(pts: number[][]): { shape: StrokeShapeClass; confidence: number } {
    if (pts.length < 6) return { shape: 'none', confidence: 1 };
    const st = this.computeStats(pts);
    // Reject tiny strokes or messy multi-loop handwriting immediately
    if (st.diag < 28 || st.totalTurn > Math.PI * 2.55) return { shape: 'none', confidence: 0.99 };
    // Straight open line -> arrow
    if (st.straightness > 0.94 && st.closureRatio > 0.65) return { shape: 'arrow', confidence: 0.95 };
    // Non-straight open strokes (letters, curves) must NOT snap into closed shapes
    if (st.closureRatio > 0.28) return { shape: 'none', confidence: 0.95 };

    const x = this.extractFeatures(pts);
    const { probs } = this.forward(x);
    let best = 0;
    for (let i = 1; i < 6; i++) if (probs[i] > probs[best]) best = i;
    const predicted = STROKE_CLASSES[best];
    // Geometric tie-breaker between circle, rect, diamond, and triangle
    if (predicted !== 'none' && probs[best] >= 0.78) {
      if (st.radialStd < 0.11 && st.boxErr > 0.08) return { shape: 'circle', confidence: probs[best] };
      if (st.boxErr < 0.075 && st.radialStd >= 0.11) return { shape: 'rect', confidence: probs[best] };
    }
    return { shape: predicted, confidence: probs[best] };
  }
}

let strokeNet: OnlineStrokeBackpropNet | null = null;
export const getStrokeBackpropNet = () => (strokeNet ??= new OnlineStrokeBackpropNet());
