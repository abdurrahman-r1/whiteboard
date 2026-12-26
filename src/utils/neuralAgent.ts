import { useBoardStore, type ChartType, type PaperTheme, type ShapeType } from '../store/useBoardStore';
import { renderMermaidDiagram } from './mermaidParser';

type Intent = 'table' | 'chart' | 'mermaid' | 'draw_shape' | 'write_text' | 'write_title' | 'add_sticky' | 'flowchart_prose' | 'mindmap' | 'theme' | 'clear' | 'undo' | 'summarize' | 'brainstorm' | 'chat' | 'help';

const INTENTS: Intent[] = [
  'table', 'chart', 'mermaid', 'draw_shape', 'write_text', 'write_title',
  'add_sticky', 'flowchart_prose', 'mindmap', 'theme', 'clear', 'undo',
  'summarize', 'brainstorm', 'chat', 'help',
];

const SAMPLES: { text: string; intent: Intent }[] = [
  { text: 'mermaid graph TD A[Start] --> B[End]', intent: 'mermaid' },
  { text: 'flowchart LR Input --> Process --> Output', intent: 'mermaid' },
  { text: 'first user logs in then check token after that load dashboard finally show feed', intent: 'flowchart_prose' },
  { text: 'make a flowchart where we receive order then pack item and ship package', intent: 'flowchart_prose' },
  { text: 'step one research step two prototype step three test with users', intent: 'flowchart_prose' },
  { text: 'draw a blue circle on the top left radius 40', intent: 'draw_shape' },
  { text: 'create a red rectangle in the center', intent: 'draw_shape' },
  { text: 'draw star bottom right size 80', intent: 'draw_shape' },
  { text: 'write hello world on the board', intent: 'write_text' },
  { text: 'add title Product Architecture', intent: 'write_title' },
  { text: 'put a sticky note to review pull request', intent: 'add_sticky' },
  { text: 'mindmap Launch Strategy: Design, Engineering, Marketing, QA', intent: 'mindmap' },
  { text: 'switch to dark theme', intent: 'theme' },
  { text: 'clear the whole board', intent: 'clear' },
  { text: 'undo my last stroke', intent: 'undo' },
  { text: 'create a 3x3 table', intent: 'table' },
  { text: 'make a table with data', intent: 'table' },
  { text: 'draw a bar chart of revenue', intent: 'chart' },
  { text: 'plot a pie chart', intent: 'chart' },
  { text: 'create a line chart', intent: 'chart' },
  { text: 'what is on my board right now summarize everything', intent: 'summarize' },
  { text: 'can you brainstorm ideas for a mobile app', intent: 'brainstorm' },
  { text: 'hi hello how are you doing today thanks', intent: 'chat' },
  { text: 'help me with commands', intent: 'help' },
];

const tokenize = (s: string) => s.toLowerCase().replace(/[^a-z0-9\s->]/g, ' ').split(/\s+/).filter(Boolean);
const VOCAB = Array.from(new Set(SAMPLES.flatMap((s) => tokenize(s.text))));
const vectorize = (text: string) => { const w = new Set(tokenize(text)); return VOCAB.map((v) => (w.has(v) ? 1 : 0)); };

class BayesianMLP {
  w1: number[][];
  b1: number[];
  w2: number[][];
  b2: number[];
  logPrior: number[];
  logLikelihood: number[][];

  constructor() {
    let seed = 1337;
    const rand = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return (seed / 4294967296 - 0.5) * 0.35; };
    const [inD, hidD, outD] = [VOCAB.length, 24, INTENTS.length];
    this.w1 = Array.from({ length: hidD }, () => Array.from({ length: inD }, rand));
    this.b1 = new Array(hidD).fill(0);
    this.w2 = Array.from({ length: outD }, () => Array.from({ length: hidD }, rand));
    this.b2 = new Array(outD).fill(0);
    this.logPrior = new Array(outD).fill(0);
    this.logLikelihood = Array.from({ length: outD }, () => new Array(inD).fill(0));
    this.fitBayes();
    this.trainBackprop();
  }

  fitBayes() {
    const counts = new Array(INTENTS.length).fill(0);
    const wordCounts = Array.from({ length: INTENTS.length }, () => new Array(VOCAB.length).fill(1));
    const totals = new Array(INTENTS.length).fill(VOCAB.length);
    for (const s of SAMPLES) {
      const c = INTENTS.indexOf(s.intent);
      counts[c]++;
      for (const tok of tokenize(s.text)) {
        const idx = VOCAB.indexOf(tok);
        if (idx >= 0) { wordCounts[c][idx]++; totals[c]++; }
      }
    }
    this.logPrior = counts.map((c) => Math.log((c + 0.5) / (SAMPLES.length + 0.5 * INTENTS.length)));
    this.logLikelihood = wordCounts.map((row, c) => row.map((wc) => Math.log(wc / totals[c])));
  }

  forward(x: number[]) {
    const h = this.w1.map((row, i) => Math.max(0, row.reduce((acc, w, j) => acc + w * x[j], this.b1[i])));
    const logits = this.w2.map((row, i) => row.reduce((acc, w, j) => acc + w * h[j], this.b2[i]));
    const maxL = Math.max(...logits);
    const exps = logits.map((l) => Math.exp(l - maxL));
    const sum = exps.reduce((a, b) => a + b, 0);
    return { h, probs: exps.map((e) => e / sum) };
  }

  trainBackprop() {
    const [lr, l2] = [0.16, 0.0015];
    for (let ep = 0; ep < 160; ep++) {
      for (const s of SAMPLES) {
        const x = vectorize(s.text);
        const y = INTENTS.indexOf(s.intent);
        const { h, probs } = this.forward(x);
        const dZ2 = probs.map((p, i) => p - (i === y ? 1 : 0));
        const dH = new Array(h.length).fill(0);
        for (let i = 0; i < this.w2.length; i++) {
          for (let j = 0; j < h.length; j++) {
            dH[j] += dZ2[i] * this.w2[i][j];
            this.w2[i][j] -= lr * (dZ2[i] * h[j] + l2 * this.w2[i][j]);
          }
          this.b2[i] -= lr * dZ2[i];
        }
        for (let j = 0; j < h.length; j++) {
          if (h[j] <= 0) continue;
          for (let k = 0; k < x.length; k++) if (x[k]) this.w1[j][k] -= lr * (dH[j] * x[k] + l2 * this.w1[j][k]);
          this.b1[j] -= lr * dH[j];
        }
      }
    }
  }

  infer(text: string): { intent: Intent; posterior: number } {
    const x = vectorize(text);
    const { probs } = this.forward(x);
    const logBayes = this.logPrior.map((lp, c) =>
      lp + x.reduce<number>((acc, present, j) => acc + (present ? this.logLikelihood[c][j] : 0), 0)
    );
    const maxB = Math.max(...logBayes);
    const bExps = logBayes.map((lb) => Math.exp(lb - maxB));
    const bSum = bExps.reduce((a, b) => a + b, 0);
    const fused = probs.map((p, i) => 0.6 * p + 0.4 * (bExps[i] / bSum));
    let best = 0;
    for (let i = 1; i < fused.length; i++) if (fused[i] > fused[best]) best = i;
    return { intent: INTENTS[best], posterior: fused[best] };
  }
}

let model: BayesianMLP | null = null;
const getModel = () => (model ??= new BayesianMLP());

const COLOR_MAP: Record<string, string> = {
  red: '#ef4444', orange: '#f97316', yellow: '#eab308', green: '#22c55e',
  blue: '#3b82f6', purple: '#a855f7', black: '#000000', white: '#ffffff',
};

function parsePosition(q: string, cam: { x: number; y: number; zoom: number }) {
  const [W, H] = [window.innerWidth, window.innerHeight];
  let [sx, sy] = [W * 0.5, H * 0.45];
  if (q.includes('left')) sx = W * 0.22;
  if (q.includes('right')) sx = W * 0.78;
  if (q.includes('top')) sy = H * 0.24;
  if (q.includes('bottom')) sy = H * 0.72;
  return { x: (sx - cam.x) / cam.zoom, y: (sy - cam.y) / cam.zoom };
}

function proseToMermaid(raw: string): string | null {
  const cleaned = raw
    .replace(/^(please\s+|can you\s+|could you\s+)?(create|make|build|draw|generate)?\s*(a\s*)?(flowchart|workflow|process|pipeline|diagram)\s*(where|showing|that|of|for|:)?\s*/i, '')
    .trim();
  const parts = cleaned
    .split(/\s*(?:->|=>|→|;|\.\s+|\bthen\b|\bnext\b|\bafter that\b|\bfinally\b|\bfollowed by\b|\bleads to\b|\bstep\s+\d+:?|\band then\b)\s*/i)
    .map((p) => p.replace(/^(first|initially|start by|we|you|the user)\s+/i, '').replace(/[.!?]+$/, '').trim())
    .filter((p) => p.length > 1);
  if (parts.length < 2) return null;
  const lines = ['flowchart LR'];
  parts.forEach((step, i) => {
    const id = `N${i}`;
    const safe = step.replace(/["[\]{}()]/g, '').slice(0, 34);
    const isCond = /\?$/.test(step) || /^(if|check|verify|valid)/i.test(step);
    lines.push(isCond ? `  ${id}{${safe}}` : `  ${id}[${safe}]`);
    if (i > 0) lines.push(`  N${i - 1} --> ${id}`);
  });
  return lines.join('\n');
}

export const HELP_GROUPS: { title: string; examples: string[]; note?: string }[] = [
  {
    title: 'Flowcharts from Sentences or Mermaid',
    examples: [
      'First user signs up, then we verify email, after that create workspace, finally open dashboard',
      'flowchart LR; Idea --> Prototype --> User Test --> Launch',
    ],
  },
  {
    title: 'Data Tables & Charts',
    examples: ['create a 3x3 table', 'bar chart Quarterly Sales', 'pie chart Stocks: 60, Bonds: 40'],
  },
  {
    title: 'Mindmaps & Shapes',
    examples: ['mindmap Launch: Design, Code, QA', 'draw a blue circle top left radius 35'],
  },
  {
    title: 'Brainstorming & Board Q&A',
    examples: ['what is on my board?', 'brainstorm 4 features for a study app', 'sticky Review architecture'],
  },
];

export const HELP_TEXT = '__HELP_CARD__';
export function runNeuralCommand(raw: string): string {
  const q = raw.trim();
  if (!q) return "I'm listening! Tell me what you'd like to build, diagram, or brainstorm.";
  const low = q.toLowerCase();
  const { intent, posterior } = getModel().infer(low);
  const s = useBoardStore.getState();
  const pos = parsePosition(low, s.camera);

  const colorKey = Object.keys(COLOR_MAP).find((c) => new RegExp(`\\b${c}\\b`).test(low));
  const isDarkBg = s.paper === 'dark' || s.paper === 'blueprint';
  const contrastDefault = isDarkBg ? '#f5f4ef' : '#1f1e1d';
  const color = colorKey ? COLOR_MAP[colorKey] : (s.color === '#000000' && isDarkBg) || (s.color === '#f5f4ef' && !isDarkBg) ? contrastDefault : s.color;

  if (intent === 'help' || low === 'help') return HELP_TEXT;
  if (intent === 'clear') { s.clearBoard(); return 'All clean — I cleared the canvas for a fresh start.'; }
  if (intent === 'undo') { s.undo(); return 'Reverted the last element on your canvas.'; }

  if (intent === 'summarize' || /\b(what('?s| is) on (the |my )?board|summarize|summary|count elements)\b/i.test(low)) {
    if (!s.elements.length) return 'Your canvas is currently blank. Ask me to draw a flowchart, drop a table, or brainstorm sticky notes to get started!';
    const counts: Record<string, number> = {};
    const snippets: string[] = [];
    for (const el of s.elements) {
      counts[el.type] = (counts[el.type] || 0) + 1;
      if (el.text?.trim()) snippets.push(el.text.trim());
    }
    const breakdown = Object.entries(counts).map(([k, v]) => `${v} ${k}${v > 1 ? 's' : ''}`).join(', ');
    return `You currently have ${s.elements.length} items on "${s.boardTitle}" (${breakdown}).${snippets.length ? ` Key text: "${snippets.slice(0, 5).join(' • ')}".` : ''}`;
  }

  if (intent === 'brainstorm' || /\bbrainstorm\b/i.test(low)) {
    const topic = q.replace(/^(can you\s+|please\s+)?brainstorm\s*(some\s*)?(ideas\s*)?(for|about|on)?\s*/i, '').trim() || 'New Project';
    const ideas = [`Core MVP: ${topic}`, 'User Onboarding', 'Growth Loop', 'Analytics & KPIs'];
    const palette = ['#fef08a', '#bfdbfe', '#bbf7d0', '#fed7aa'];
    ideas.forEach((idea, i) => {
      s.addElement({
        id: crypto.randomUUID(), type: 'sticky', x: pos.x - 360 + i * 190, y: pos.y - 75,
        width: 170, height: 150, text: idea, color: palette[i], fillColor: palette[i], strokeWidth: 2,
      });
    });
    return `I generated 4 starter sticky notes for "${topic}" right on your board — click any note to edit or drag-select its text!`;
  }

  if (intent === 'table' || /\btable\b/.test(low)) {
    const dimMatch = low.match(/(\d+)\s*[x*]\s*(\d+)/);
    let rows = dimMatch ? Math.min(12, Math.max(1, Number(dimMatch[1]))) : 3;
    let cols = dimMatch ? Math.min(10, Math.max(1, Number(dimMatch[2]))) : 3;
    const contentPart = q.replace(/^(create|make|draw|add|insert)?\s*(a\s*)?(\d+\s*[x*]\s*\d+\s*)?table\s*/i, '').trim();
    const sampleGrid = [
      ['Metric', 'Q1 Actual', 'Q2 Target', 'Owner', 'Status'],
      ['Active Users', '12,400', '18,000', 'Growth', 'On Track'],
      ['Conversion', '4.8%', '6.2%', 'Product', 'In Review'],
      ['Latency (p95)', '118 ms', '95 ms', 'Infra', 'Optimizing'],
    ];
    let tableData: string[][];
    if (contentPart.includes('|') || contentPart.includes(',')) {
      const parsedRows = contentPart.split('|').map((r) => r.split(',').map((c) => c.trim()));
      rows = Math.max(rows, parsedRows.length);
      cols = Math.max(cols, ...parsedRows.map((r) => r.length));
      tableData = Array.from({ length: rows }, (_, r) =>
        Array.from({ length: cols }, (_, c) => parsedRows[r]?.[c] ?? sampleGrid[r % sampleGrid.length]?.[c % 5] ?? `Item ${r + 1}-${c + 1}`)
      );
    } else {
      tableData = Array.from({ length: rows }, (_, r) =>
        Array.from({ length: cols }, (_, c) => sampleGrid[r % sampleGrid.length]?.[c % 5] ?? `Val ${r + 1}.${c + 1}`)
      );
    }
    const [w, h] = [cols * 115, rows * 44];
    const id = s.addElement({ id: crypto.randomUUID(), type: 'table', x: pos.x - w / 2, y: pos.y - h / 2, width: w, height: h, tableData, color, strokeWidth: 2 });
    s.set({ selectedIds: [id], tool: 'cursor' });
    return `Placed a populated ${rows}×${cols} table on your canvas. Double-click any cell to edit values or hover an edge to insert rows/columns.`;
  }

  if (intent === 'chart' || /\b(bar|pie|line|donut|scatter)\s*(chart|graph|plot)\b/.test(low)) {
    let chartType: ChartType = 'bar';
    if (low.includes('pie')) chartType = 'pie';
    else if (low.includes('donut')) chartType = 'donut';
    else if (low.includes('line')) chartType = 'line';
    else if (low.includes('scatter')) chartType = 'scatter';

    const titleMatch = q.match(/(?:titled|named|called|title)\s+["']?([^"':,|]+)["']?/i);
    let clean = q.replace(/^(create|make|draw|add|plot)?\s*(a\s*)?(bar|pie|line|donut|scatter)?\s*(chart|graph|plot)\s*(of|for)?\s*/i, '').trim();
    if (titleMatch) clean = clean.replace(titleMatch[0], '').trim();

    const labels: string[] = [];
    const values: number[] = [];
    let chartTitle = titleMatch ? titleMatch[1].trim() : '';

    if (clean) {
      if (!clean.includes(':') && !/\d/.test(clean)) chartTitle = chartTitle || clean;
      else {
        clean.split(/,|;/).forEach((pair, idx) => {
          const [lbl, valRaw] = pair.includes(':') ? pair.split(':') : [`Item ${idx + 1}`, pair];
          const num = parseFloat((valRaw || '').replace(/[^0-9.-]/g, ''));
          if (!Number.isNaN(num)) { labels.push(lbl.trim() || `Item ${idx + 1}`); values.push(num); }
        });
      }
    }
    const finalData = values.length ? { labels, values } : { labels: ['Q1', 'Q2', 'Q3', 'Q4'], values: [38, 64, 52, 89] };
    const id = s.addElement({
      id: crypto.randomUUID(), type: 'chart', x: pos.x - 180, y: pos.y - 115, width: 360, height: 230,
      chartType, chartData: finalData, text: chartTitle || 'Quarterly Growth', color, strokeWidth: 2,
    });
    s.set({ selectedIds: [id], tool: 'cursor' });
    return `Created a ${chartType} chart "${chartTitle || 'Quarterly Growth'}" with ${finalData.values.length} plotted points. Double-click the title anytime to rename it.`;
  }

  if (intent === 'mermaid' || /^\s*(```)?mermaid\b/i.test(q) || /%%\{init:/i.test(q) || /-->/.test(q) || /^\s*(graph|flowchart)\s+(td|tb|lr|rl)/im.test(q)) {
    return renderMermaidDiagram(q, pos, color);
  }

  if (intent === 'flowchart_prose' || /\b(then|after that|followed by|leads to|step\s+\d|->|=>)\b/i.test(low)) {
    const mermaidSrc = proseToMermaid(q);
    if (mermaidSrc) return renderMermaidDiagram(mermaidSrc, pos, color);
  }

  if (intent === 'mindmap' || low.startsWith('mindmap')) {
    const clean = q.replace(/^mindmap\s*/i, '');
    const [centerRaw, rest] = clean.split(':');
    const centerLabel = (centerRaw || 'Central Idea').trim();
    const branches = (rest || 'Research, Design, Build, Launch').split(',').map((b) => b.trim()).filter(Boolean);
    const rootId = crypto.randomUUID();
    s.addElement({ id: rootId, type: 'circle', x: pos.x - 75, y: pos.y - 45, width: 150, height: 90, text: centerLabel, color, strokeWidth: 2.5, filled: true });
    branches.forEach((b, i) => {
      const angle = (i / branches.length) * Math.PI * 2 - Math.PI / 2;
      const [bx, by] = [pos.x + Math.cos(angle) * 210, pos.y + Math.sin(angle) * 165];
      const bid = crypto.randomUUID();
      s.addElement({ id: bid, type: 'rect', x: bx - 65, y: by - 28, width: 130, height: 56, text: b, color, strokeWidth: 2, filled: true });
      s.addElement({ id: crypto.randomUUID(), type: 'arrow', x: pos.x, y: pos.y, width: 40, height: 0, fromId: rootId, toId: bid, color, strokeWidth: 2 });
    });
    return `Mapped out "${centerLabel}" with ${branches.length} connected branches.`;
  }

  if (intent === 'theme') {
    let paper: PaperTheme = s.paper;
    if (low.includes('dark')) paper = 'dark';
    else if (low.includes('blueprint')) paper = 'blueprint';
    else if (low.includes('white') || low.includes('light')) paper = 'white';
    else if (low.includes('alabaster')) paper = 'alabaster';
    s.set({
      paper,
      color: paper === 'dark' || paper === 'blueprint' ? '#f5f4ef' : '#000000',
      ...(low.includes('grid') ? { gridType: 'grid' } : low.includes('iso') ? { gridType: 'isometric' } : {}),
    });
    return `Switched the canvas theme to ${paper}.`;
  }

  if (intent === 'write_title') {
    const content = q.replace(/^(add|write|create|make)?\s*(a\s*)?(title|heading|header)\s*/i, '').trim() || 'Untitled';
    s.addElement({ id: crypto.randomUUID(), type: 'text', x: pos.x, y: pos.y, text: content, font: 'display', fontSize: 72, letterSpacing: -1, lineHeight: 1.1, align: 'center', bold: true, color, strokeWidth: 3 });
    return `Placed the display title "${content}" on your board.`;
  }

  if (intent === 'add_sticky') {
    const content = q.replace(/^(put|add|create|make|write)?\s*(a\s*)?(sticky\s*note|sticky|note)\s*(to|saying|that)?\s*/i, '').trim() || 'Quick note';
    const fill = colorKey ? color : '#fef08a';
    s.addElement({ id: crypto.randomUUID(), type: 'sticky', x: pos.x - 85, y: pos.y - 75, width: 170, height: 150, text: content, color: fill, fillColor: fill, strokeWidth: 2 });
    return `Added a sticky note: "${content}". Click it anytime to edit or highlight text.`;
  }

  if (intent === 'write_text') {
    const content = q.replace(/^(write|type|add|text)\s*/i, '').replace(/\b(at|in|on)\s+(the\s+)?(top|bottom|left|right|center)\b/gi, '').trim() || 'Text';
    s.addElement({ id: crypto.randomUUID(), type: 'text', x: pos.x, y: pos.y, text: content, font: s.font, fontSize: s.fontSize, letterSpacing: s.letterSpacing, lineHeight: s.lineHeight, align: s.align, bold: s.bold, italic: s.italic, underline: s.underline, color, strokeWidth: s.strokeWidth });
    return `Wrote "${content}" onto the canvas.`;
  }

  if (intent === 'draw_shape' || /\b(circle|rect|rectangle|square|box|diamond|triangle|star|arrow)\b/.test(low)) {
    let shape: ShapeType = 'circle';
    if (low.includes('rect') || low.includes('square') || low.includes('box')) shape = 'rect';
    else if (low.includes('diamond')) shape = 'diamond';
    else if (low.includes('triangle')) shape = 'triangle';
    else if (low.includes('star')) shape = 'star';
    else if (low.includes('arrow')) shape = 'arrow';
    const rMatch = low.match(/radius\s*(\d+(\.\d+)?)/);
    const sMatch = low.match(/(?:size|width)\s*(\d+(\.\d+)?)/);
    const diam = rMatch ? Math.max(8, Number(rMatch[1]) * 2) : sMatch ? Math.max(10, Number(sMatch[1])) : 96;
    s.addElement({ id: crypto.randomUUID(), type: shape, x: pos.x - diam / 2, y: pos.y - diam / 2, width: diam, height: diam, color, fillColor: low.includes('fill') || low.includes('solid') ? color : undefined, strokeWidth: s.strokeWidth, filled: low.includes('fill') || low.includes('solid') });
    return `Drew a ${shape} (${Math.round(diam)}px) on the board.`;
  }

  return `I'm here to help you think and build on the canvas (${Math.round(posterior * 100)}% intent match). Try describing a workflow in plain English (e.g. "First intake, then triage, finally resolution"), asking me to brainstorm sticky notes, or plotting a chart/table!`;
}
