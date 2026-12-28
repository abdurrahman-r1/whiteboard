import { useBoardStore, type ChartType, type PaperTheme, type ShapeType } from '../store/useBoardStore';
import {
  bayesianLinearRegression,
  evaluateSafeMathExpression,
  getHybridBrain,
  type BoardSignalContext,
  type NeuralDiagnostic,
} from './bayesianNeuralEngine';
import { renderMermaidDiagram } from './mermaidParser';

export { HELP_TEXT };
const HELP_TEXT = '__HELP_CARD__';

export interface NeuralRunResult {
  reply: string;
  diagnostic: NeuralDiagnostic;
}

let lastTurnRecord: { text: string; ctx: BoardSignalContext; diagnostic: NeuralDiagnostic } | null = null;

export function getLastNeuralDiagnostic(): NeuralDiagnostic | null {
  return lastTurnRecord?.diagnostic ?? null;
}

export function provideNeuralFeedback(positive: boolean): NeuralDiagnostic | null {
  if (!lastTurnRecord) return null;
  const brain = getHybridBrain();
  brain.reinforceFeedback(lastTurnRecord.text, lastTurnRecord.ctx, lastTurnRecord.diagnostic.intent, positive);
  lastTurnRecord.diagnostic = brain.infer(lastTurnRecord.text, lastTurnRecord.ctx);
  return lastTurnRecord.diagnostic;
}

function getLiveBoardContext(): BoardSignalContext {
  const s = useBoardStore.getState();
  return {
    elementCount: s.elements.length,
    selectedCount: s.selectedIds.length,
    hasChart: s.elements.some((e) => e.type === 'chart'),
    hasTable: s.elements.some((e) => e.type === 'table'),
    stickyCount: s.elements.filter((e) => e.type === 'sticky').length,
    frameCount: s.elements.filter((e) => e.type === 'frame').length,
  };
}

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

export const HELP_GROUPS: { title: string; examples: string[] }[] = [
  {
    title: 'Bayesian Data & Chart Forecasting',
    examples: ['analyze my chart and forecast next 3 steps', 'summarize table statistics'],
  },
  {
    title: 'Math Function Plotting',
    examples: ['plot y = sin(x) * exp(-0.15*x)', 'graph f(x) = x^2 - 4'],
  },
  {
    title: 'Flowcharts, Mindmaps & Frames',
    examples: [
      'First user signs up, then verify email, finally open dashboard',
      'mindmap Launch: Design, Code, QA',
      'cluster sticky notes by color',
    ],
  },
  {
    title: 'Tables & Charts',
    examples: ['create a 3x3 table', 'bar chart Quarterly Sales', 'pie chart Stocks: 60, Bonds: 40'],
  },
];
export function runNeuralCommandWithDiagnostics(raw: string): NeuralRunResult {
  const q = raw.trim();
  const ctx = getLiveBoardContext();
  const brain = getHybridBrain();
  const diagnostic = brain.infer(q || 'help', ctx);
  if (q) lastTurnRecord = { text: q, ctx, diagnostic };

  if (!q) {
    return { reply: "I'm ready! Ask me to forecast a chart, plot a math function, build a flowchart, or organize your board.", diagnostic };
  }

  const low = q.toLowerCase();
  if (/^(no+|nope|nah|cancel|stop|never\s*mind|dont|don't|not\s+that|wrong)[.!?,\s]*$/i.test(low)) {
    return {
      reply: 'Got it — nothing drawn. Want me to undo the last action instead, or tell me what you would like to build?',
      diagnostic,
    };
  }
  if (/^(hi+|hello+|hey+|yo+|sup|thanks?|thank\s+you|ok+|okay|cool|nice|yes+|yeah|yep)[.!?,\s]*$/i.test(low)) {
    return {
      reply: "I'm here! Ask me to plot an equation (e.g. 'plot y = sin(x)'), build a flowchart, cluster sticky notes, or forecast a chart.",
      diagnostic,
    };
  }
  const intent = diagnostic.intent;
  const s = useBoardStore.getState();
  const pos = parsePosition(low, s.camera);

  const colorKey = Object.keys(COLOR_MAP).find((c) => new RegExp(`\\b${c}\\b`).test(low));
  const isDarkBg = s.paper === 'dark' || s.paper === 'blueprint';
  const contrastDefault = isDarkBg ? '#f5f4ef' : '#1f1e1d';
  const color = colorKey ? COLOR_MAP[colorKey] : (s.color === '#000000' && isDarkBg) || (s.color === '#f5f4ef' && !isDarkBg) ? contrastDefault : s.color;

  if (intent === 'help' || low === 'help') return { reply: HELP_TEXT, diagnostic };
  if (intent === 'clear') { s.clearBoard(); return { reply: 'Cleared the canvas for a fresh start.', diagnostic }; }
  if (intent === 'undo') { s.undo(); return { reply: 'Reverted the last canvas action.', diagnostic }; }

  if (intent === 'analyze_data' || /\b(forecast|regression|analyze|trend|average|mean|sum|outlier)\b/i.test(low)) {
    const selectedChart = s.elements.find((e) => s.selectedIds.includes(e.id) && e.type === 'chart');
    const chart = selectedChart || [...s.elements].reverse().find((e) => e.type === 'chart');
    if (chart && chart.chartData?.values?.length) {
      const reg = bayesianLinearRegression(chart.chartData.values, 3);
      const fcText = reg.forecast.map((f) => `Step ${f.step}: ${f.mean} [95% CI: ${f.low95}..${f.high95}]`).join(' | ');
      if (/\b(plot|add|extend|append)\b/i.test(low)) {
        const nextLabels = [...chart.chartData.labels, ...reg.forecast.map((f) => `F+${f.step - chart.chartData!.values.length}`)];
        const nextValues = [...chart.chartData.values, ...reg.forecast.map((f) => f.mean)];
        s.commitHistory();
        s.updateElements((el) => (el.id === chart.id ? { ...el, chartData: { labels: nextLabels, values: nextValues } } : el));
      }
      return {
        reply: `Bayesian Analysis of "${chart.text || 'Chart'}": Mean = ${reg.mean}, Sum = ${reg.sum}, Slope = ${reg.slope >= 0 ? '+' : ''}${reg.slope}/step (R² = ${reg.r2}). Forecast -> ${fcText}.`,
        diagnostic,
      };
    }

    const selectedTable = s.elements.find((e) => s.selectedIds.includes(e.id) && e.type === 'table');
    const table = selectedTable || [...s.elements].reverse().find((e) => e.type === 'table');
    if (table && table.tableData?.length) {
      const nums: number[] = [];
      for (const row of table.tableData) {
        for (const cell of row) {
          const parsed = parseFloat(String(cell).replace(/[^0-9.-]/g, ''));
          if (!Number.isNaN(parsed)) nums.push(parsed);
        }
      }
      if (nums.length) {
        const reg = bayesianLinearRegression(nums, 2);
        return {
          reply: `Bayesian Table Analysis (${nums.length} numeric cells): Sum = ${reg.sum}, Mean = ${reg.mean}, Range = [${reg.min}..${reg.max}], Trend slope = ${reg.slope >= 0 ? '+' : ''}${reg.slope} (R² = ${reg.r2}).`,
          diagnostic,
        };
      }
    }
    return { reply: 'Place or select a chart or numeric table first, and I will compute its Bayesian regression, R², and 95% credible forecast!', diagnostic };
  }

  if (intent === 'plot_math' || /\b(plot|graph)\s+(y|f\(x\))\s*=/.test(low)) {
    const expr = q.replace(/^(please\s+|can you\s+)?(plot|graph|draw)\s*/i, '').trim() || 'y = sin(x)';
    const labels: string[] = [];
    const values: number[] = [];
    for (let x = -6; x <= 6; x += 1) {
      const y = evaluateSafeMathExpression(expr, x);
      if (y !== null) {
        labels.push(String(x));
        values.push(Number(y.toFixed(2)));
      }
    }
    if (values.length >= 3) {
      const id = s.addElement({
        id: crypto.randomUUID(), type: 'chart', x: pos.x - 190, y: pos.y - 120, width: 380, height: 240,
        chartType: 'line', chartData: { labels, values }, text: expr, color, strokeWidth: 2,
      });
      s.set({ selectedIds: [id], tool: 'cursor' });
      return { reply: `Plotted "${expr}" across x in [-6, 6] (${values.length} evaluated points).`, diagnostic };
    }
  }
  if (intent === 'organize' || /\b(cluster|group|tidy|arrange)\s+(sticky|stickies|notes)\b/i.test(low)) {
    const stickies = s.elements.filter((e) => e.type === 'sticky');
    if (!stickies.length) return { reply: 'There are no sticky notes on the canvas to cluster yet.', diagnostic };
    const byColor = new Map<string, typeof stickies>();
    for (const st of stickies) {
      const key = st.fillColor || st.color || '#fef08a';
      if (!byColor.has(key)) byColor.set(key, []);
      byColor.get(key)!.push(st);
    }
    s.commitHistory();
    const updates = new Map<string, { x: number; y: number }>();
    let colIdx = 0;
    for (const [, list] of byColor) {
      list.forEach((st, rowIdx) => {
        updates.set(st.id, { x: pos.x - 260 + colIdx * 200, y: pos.y - 180 + rowIdx * 170 });
      });
      colIdx++;
    }
    s.updateElements((el) => (updates.has(el.id) ? { ...el, ...updates.get(el.id)! } : el));
    return { reply: `Clustered ${stickies.length} sticky notes into ${byColor.size} color-coded columns.`, diagnostic };
  }

  if (intent === 'summarize' || /\b(what('?s| is) on (the |my )?board|summarize|summary|count elements)\b/i.test(low)) {
    if (!s.elements.length) return { reply: 'Your canvas is currently blank. Ask me to draw a flowchart, drop a table, or plot a math function!', diagnostic };
    const counts: Record<string, number> = {};
    const snippets: string[] = [];
    for (const el of s.elements) {
      counts[el.type] = (counts[el.type] || 0) + 1;
      if (el.text?.trim()) snippets.push(el.text.trim());
    }
    const breakdown = Object.entries(counts).map(([k, v]) => `${v} ${k}${v > 1 ? 's' : ''}`).join(', ');
    return {
      reply: `Board "${s.boardTitle}" has ${s.elements.length} items (${breakdown}).${snippets.length ? ` Labels: "${snippets.slice(0, 6).join(' • ')}".` : ''}`,
      diagnostic,
    };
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
    return { reply: `Generated 4 color-coded sticky notes for "${topic}" on your canvas.`, diagnostic };
  }

  if (intent === 'table' || /\btable\b/.test(low)) {
    const dimMatch = low.match(/(\d+)\s*[x*]\s*(\d+)/);
    const rows = dimMatch ? Math.min(12, Math.max(1, Number(dimMatch[1]))) : 3;
    const cols = dimMatch ? Math.min(10, Math.max(1, Number(dimMatch[2]))) : 3;
    const sampleGrid = [
      ['Metric', 'Q1 Actual', 'Q2 Target', 'Owner', 'Status'],
      ['Active Users', '12,400', '18,000', 'Growth', 'On Track'],
      ['Conversion', '4.8%', '6.2%', 'Product', 'In Review'],
      ['Latency (p95)', '118 ms', '95 ms', 'Infra', 'Optimizing'],
    ];
    const tableData = Array.from({ length: rows }, (_, r) =>
      Array.from({ length: cols }, (_, c) => sampleGrid[r % sampleGrid.length]?.[c % 5] ?? `Val ${r + 1}.${c + 1}`)
    );
    const [w, h] = [cols * 115, rows * 44];
    const id = s.addElement({ id: crypto.randomUUID(), type: 'table', x: pos.x - w / 2, y: pos.y - h / 2, width: w, height: h, tableData, color, strokeWidth: 2 });
    s.set({ selectedIds: [id], tool: 'cursor' });
    return { reply: `Placed a ${rows}x${cols} table on your canvas. Double-click any cell to edit values.`, diagnostic };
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
    return { reply: `Created a ${chartType} chart "${chartTitle || 'Quarterly Growth'}" (${finalData.values.length} points).`, diagnostic };
  }

  if (intent === 'mermaid' || /^\s*mermaid\b/i.test(q) || /%%\{init:/i.test(q) || /-->/.test(q) || /^\s*(graph|flowchart)\s+(td|tb|lr|rl)/im.test(q)) {
    return { reply: renderMermaidDiagram(q, pos, color), diagnostic };
  }

  if (intent === 'flowchart_prose' || /\b(then|after that|followed by|leads to|step\s+\d|->|=>)\b/i.test(low)) {
    const mermaidSrc = proseToMermaid(q);
    if (mermaidSrc) return { reply: renderMermaidDiagram(mermaidSrc, pos, color), diagnostic };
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
    return { reply: `Mapped out "${centerLabel}" with ${branches.length} connected branches.`, diagnostic };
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
    return { reply: `Switched canvas theme to ${paper}.`, diagnostic };
  }

  if (intent === 'write_title') {
    const content = q.replace(/^(add|write|create|make)?\s*(a\s*)?(title|heading|header)\s*/i, '').trim() || 'Untitled';
    s.addElement({ id: crypto.randomUUID(), type: 'text', x: pos.x, y: pos.y, text: content, font: 'display', fontSize: 72, letterSpacing: -1, lineHeight: 1.1, align: 'center', bold: true, color, strokeWidth: 3 });
    return { reply: `Placed title "${content}" on the canvas.`, diagnostic };
  }

  if (intent === 'add_sticky') {
    const content = q.replace(/^(put|add|create|make|write)?\s*(a\s*)?(sticky\s*note|sticky|note)\s*(to|saying|that)?\s*/i, '').trim() || 'Quick note';
    const fill = colorKey ? color : '#fef08a';
    s.addElement({ id: crypto.randomUUID(), type: 'sticky', x: pos.x - 85, y: pos.y - 75, width: 170, height: 150, text: content, color: fill, fillColor: fill, strokeWidth: 2 });
    return { reply: `Added sticky note: "${content}".`, diagnostic };
  }

  if (intent === 'write_text') {
    const content = q.replace(/^(write|type|add|text)\s*/i, '').replace(/\b(at|in|on)\s+(the\s+)?(top|bottom|left|right|center)\b/gi, '').trim() || 'Text';
    s.addElement({ id: crypto.randomUUID(), type: 'text', x: pos.x, y: pos.y, text: content, font: s.font, fontSize: s.fontSize, letterSpacing: s.letterSpacing, lineHeight: s.lineHeight, align: s.align, bold: s.bold, italic: s.italic, underline: s.underline, color, strokeWidth: s.strokeWidth });
    return { reply: `Wrote "${content}" on the canvas.`, diagnostic };
  }

  if (/\b(draw|create|add|make|place|insert)?\s*(a\s+|an\s+)?(circle|rect|rectangle|square|box|diamond|triangle|star|arrow|frame)\b/.test(low)) {
    let shape: ShapeType = 'circle';
    if (low.includes('frame')) shape = 'frame';
    else if (low.includes('rect') || low.includes('square') || low.includes('box')) shape = 'rect';
    else if (low.includes('diamond')) shape = 'diamond';
    else if (low.includes('triangle')) shape = 'triangle';
    else if (low.includes('star')) shape = 'star';
    else if (low.includes('arrow')) shape = 'arrow';
    const rMatch = low.match(/radius\s*(\d+(?:\.\d+)?)/);
    const sMatch = low.match(/(?:size|width)\s*(\d+(?:\.\d+)?)/);
    const diam = rMatch ? Math.max(8, Number(rMatch[1]) * 2) : sMatch ? Math.max(10, Number(sMatch[1])) : shape === 'frame' ? 360 : 96;
    s.addElement({
      id: crypto.randomUUID(), type: shape, x: pos.x - diam / 2, y: pos.y - diam / 2,
      width: diam, height: shape === 'frame' ? Math.round(diam * 0.72) : diam,
      ...(shape === 'frame' ? { text: 'Frame' } : {}),
      color, fillColor: low.includes('fill') || low.includes('solid') ? color : undefined,
      strokeWidth: s.strokeWidth, filled: low.includes('fill') || low.includes('solid'),
    });
    return { reply: `Drew a ${shape} (${Math.round(diam)}px) on the board.`, diagnostic };
  }

  return {
    reply: `Bayesian Router (${diagnostic.confidencePct}% -> ${diagnostic.intent}, H=${diagnostic.entropy} bits): Try asking me to forecast a chart, plot y = sin(x), build a flowchart, or cluster sticky notes—or click thumbs-up/down below to train my Adam weights live!`,
    diagnostic,
  };
}

export function runNeuralCommand(raw: string): string {
  return runNeuralCommandWithDiagnostics(raw).reply;
}
