import { useBoardStore, type PaperTheme, type ShapeType } from '../store/useBoardStore';

type Intent = 'mermaid' | 'draw_shape' | 'write_text' | 'write_title' | 'add_sticky' | 'diagram' | 'mindmap' | 'theme' | 'clear' | 'undo' | 'help';

const VOCAB = [
  'mermaid', 'graph', 'td', 'lr', 'draw', 'create', 'make', 'add', 'circle', 'rect', 'rectangle', 'square',
  'diamond', 'triangle', 'star', 'arrow', 'radius', 'size', 'write', 'text', 'type', 'title', 'heading',
  'sticky', 'note', 'flowchart', 'diagram', 'mindmap', 'theme', 'dark', 'light', 'blueprint', 'alabaster',
  'grid', 'clear', 'wipe', 'reset', 'undo', 'help'
];

const SAMPLES: { text: string; intent: Intent }[] = [
  { text: 'mermaid graph TD A[Start] --> B{Check} --> C[End]', intent: 'mermaid' },
  { text: 'flowchart LR Input --> Model --> Output', intent: 'mermaid' },
  { text: 'draw circle top left radius 8', intent: 'draw_shape' },
  { text: 'create a red rectangle in the center', intent: 'draw_shape' },
  { text: 'draw star bottom right size 60', intent: 'draw_shape' },
  { text: 'write hello world', intent: 'write_text' },
  { text: 'title Q4 Architecture', intent: 'write_title' },
  { text: 'sticky remember to deploy', intent: 'add_sticky' },
  { text: 'mindmap Core Idea: Branch 1, Branch 2, Branch 3', intent: 'mindmap' },
  { text: 'create flowchart Idea -> Build -> Ship', intent: 'diagram' },
  { text: 'switch to dark theme', intent: 'theme' },
  { text: 'clear board', intent: 'clear' },
  { text: 'undo last action', intent: 'undo' },
  { text: 'help', intent: 'help' },
];

const INTENTS: Intent[] = ['mermaid', 'draw_shape', 'write_text', 'write_title', 'add_sticky', 'diagram', 'mindmap', 'theme', 'clear', 'undo', 'help'];

function vectorize(text: string): number[] {
  const words = text.toLowerCase().replace(/[^a-z0-9\s->]/g, ' ').split(/\s+/);
  return VOCAB.map((v) => (words.includes(v) ? 1 : 0));
}

class MiniMLP {
  w1: number[][];
  b1: number[];
  w2: number[][];
  b2: number[];

  constructor(inDim: number, hidDim: number, outDim: number) {
    let seed = 42;
    const rand = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return (seed / 4294967296 - 0.5) * 0.4; };
    this.w1 = Array.from({ length: hidDim }, () => Array.from({ length: inDim }, rand));
    this.b1 = new Array(hidDim).fill(0);
    this.w2 = Array.from({ length: outDim }, () => Array.from({ length: hidDim }, rand));
    this.b2 = new Array(outDim).fill(0);
    this.train();
  }

  forward(x: number[]) {
    const h = this.w1.map((row, i) => Math.max(0, row.reduce((acc, w, j) => acc + w * x[j], this.b1[i])));
    const logits = this.w2.map((row, i) => row.reduce((acc, w, j) => acc + w * h[j], this.b2[i]));
    const maxL = Math.max(...logits);
    const exps = logits.map((l) => Math.exp(l - maxL));
    const sum = exps.reduce((a, b) => a + b, 0);
    return { h, probs: exps.map((e) => e / sum) };
  }

  train() {
    const lr = 0.18;
    for (let epoch = 0; epoch < 140; epoch++) {
      for (const sample of SAMPLES) {
        const x = vectorize(sample.text);
        const yIdx = INTENTS.indexOf(sample.intent);
        const { h, probs } = this.forward(x);
        const dLogits = probs.map((p, i) => p - (i === yIdx ? 1 : 0));
        const dH = new Array(h.length).fill(0);
        for (let i = 0; i < this.w2.length; i++) {
          for (let j = 0; j < h.length; j++) {
            dH[j] += dLogits[i] * this.w2[i][j];
            this.w2[i][j] -= lr * dLogits[i] * h[j];
          }
          this.b2[i] -= lr * dLogits[i];
        }
        for (let j = 0; j < h.length; j++) {
          if (h[j] <= 0) continue;
          for (let k = 0; k < x.length; k++) if (x[k]) this.w1[j][k] -= lr * dH[j] * x[k];
          this.b1[j] -= lr * dH[j];
        }
      }
    }
  }

  predict(text: string): { intent: Intent; confidence: number } {
    const { probs } = this.forward(vectorize(text));
    let best = 0;
    for (let i = 1; i < probs.length; i++) if (probs[i] > probs[best]) best = i;
    return { intent: INTENTS[best], confidence: probs[best] };
  }
}

const mlp = new MiniMLP(VOCAB.length, 20, INTENTS.length);
const COLOR_MAP: Record<string, string> = {
  red: '#ef4444', orange: '#f97316', yellow: '#eab308', green: '#22c55e',
  blue: '#3b82f6', purple: '#a855f7', black: '#000000', white: '#ffffff',
};

function parsePosition(q: string, cam: { x: number; y: number; zoom: number }) {
  const [W, H] = [window.innerWidth, window.innerHeight];
  let [sx, sy] = [W * 0.5, H * 0.45];
  if (q.includes('left')) sx = W * 0.2;
  if (q.includes('right')) sx = W * 0.8;
  if (q.includes('top')) sy = H * 0.22;
  if (q.includes('bottom')) sy = H * 0.72;
  return { x: (sx - cam.x) / cam.zoom, y: (sy - cam.y) / cam.zoom };
}

export const HELP_TEXT = `Canvas AI Commands:
• Mermaid Diagrams:
  "mermaid graph TD; A[Start] --> B{Valid?}; B --> C[Success]; B --> D[Retry]"
  (Supports graph TD / LR, [Rect], (Round), {Diamond}, ((Circle)))
• Mindmaps: "mindmap Launch Plan: Design, Engineering, Marketing, QA"
• Shapes: "draw circle top left radius 25", "draw red star bottom right size 80"
• Typography & Notes: "title Q4 Roadmap", "write Hello World", "sticky Review PR"
• Canvas: "dark theme", "blueprint grid", "undo", "clear"`;

function parseMermaidNode(token: string): { key: string; label: string; shape: ShapeType } {
  const t = token.trim();
  const mCircle = t.match(/^([A-Za-z0-9_]+)\(\((.+?)\)\)$/);
  if (mCircle) return { key: mCircle[1], label: mCircle[2], shape: 'circle' };
  const mDiamond = t.match(/^([A-Za-z0-9_]+)\{(.+?)\}$/);
  if (mDiamond) return { key: mDiamond[1], label: mDiamond[2], shape: 'diamond' };
  const mRect = t.match(/^([A-Za-z0-9_]+)\[(.+?)\]$/);
  if (mRect) return { key: mRect[1], label: mRect[2], shape: 'rect' };
  const mRound = t.match(/^([A-Za-z0-9_]+)\((.+?)\)$/);
  if (mRound) return { key: mRound[1], label: mRound[2], shape: 'rect' };
  return { key: t, label: t, shape: 'rect' };
}

function buildMermaid(raw: string, origin: { x: number; y: number }, color: string) {
  const s = useBoardStore.getState();
  const isLR = /\b(LR|RL)\b/i.test(raw);
  const body = raw.replace(/^(mermaid\s*)?(graph|flowchart)\s*(TD|TB|LR|RL)?\s*;?/i, '');
  const lines = body.split(/;|\n/).map((l) => l.trim()).filter(Boolean);

  const nodes = new Map<string, { key: string; label: string; shape: ShapeType; depth: number; id: string }>();
  const edges: { from: string; to: string }[] = [];

  for (const line of lines) {
    const parts = line.split(/-->|->/).map((p) => p.replace(/\|[^|]*\|/g, '').trim()).filter(Boolean);
    for (let i = 0; i < parts.length; i++) {
      const parsed = parseMermaidNode(parts[i]);
      if (!nodes.has(parsed.key)) {
        nodes.set(parsed.key, { ...parsed, depth: i, id: crypto.randomUUID() });
      }
      if (i > 0) {
        const prev = parseMermaidNode(parts[i - 1]);
        const prevNode = nodes.get(prev.key)!;
        const curNode = nodes.get(parsed.key)!;
        curNode.depth = Math.max(curNode.depth, prevNode.depth + 1);
        edges.push({ from: prevNode.id, to: curNode.id });
      }
    }
  }

  if (!nodes.size) return 'Could not parse Mermaid nodes. Example: mermaid graph TD; A[Start] --> B{Decision} --> C[Done]';

  const byDepth = new Map<number, typeof nodes extends Map<string, infer V> ? V[] : never>();
  nodes.forEach((n) => {
    const arr = byDepth.get(n.depth) || [];
    arr.push(n);
    byDepth.set(n.depth, arr);
  });

  byDepth.forEach((group, depth) => {
    group.forEach((node, idx) => {
      const offset = (idx - (group.length - 1) / 2) * (isLR ? 120 : 190);
      const bx = isLR ? origin.x - 160 + depth * 210 : origin.x + offset;
      const by = isLR ? origin.y + offset : origin.y - 120 + depth * 130;
      const w = node.shape === 'diamond' ? 130 : 150;
      const h = node.shape === 'diamond' ? 95 : 64;
      s.addElement({
        id: node.id, type: node.shape, x: bx - w / 2, y: by - h / 2, width: w, height: h,
        text: node.label, color, strokeWidth: 2, filled: true,
      });
    });
  });

  edges.forEach((e) => {
    s.addElement({
      id: crypto.randomUUID(), type: 'arrow', x: origin.x, y: origin.y, width: 40, height: 0,
      fromId: e.from, toId: e.to, color, strokeWidth: 2,
    });
  });

  return `Rendered Mermaid diagram (${nodes.size} nodes, ${edges.length} connections).`;
}
export function runNeuralCommand(raw: string): string {
  const q = raw.trim();
  if (!q) return "Type 'help' for commands.";
  const low = q.toLowerCase();
  const { intent, confidence } = mlp.predict(low);
  const s = useBoardStore.getState();
  const pos = parsePosition(low, s.camera);

  const colorKey = Object.keys(COLOR_MAP).find((c) => new RegExp(`\\b${c}\\b`).test(low));
  const color = colorKey ? COLOR_MAP[colorKey] : s.color;

  if (intent === 'help' || low === 'help') return HELP_TEXT;
  if (intent === 'clear') { s.clearBoard(); return 'Cleared the board.'; }
  if (intent === 'undo') { s.undo(); return 'Undid last element.'; }

  if (intent === 'mermaid' || low.startsWith('mermaid') || /-->/.test(q) || /^graph\s+(td|lr)/i.test(q)) {
    return buildMermaid(q, pos, color);
  }

  if (intent === 'mindmap' || low.startsWith('mindmap')) {
    const clean = q.replace(/^mindmap\s*/i, '');
    const [centerRaw, rest] = clean.split(':');
    const centerLabel = (centerRaw || 'Central Idea').trim();
    const branches = (rest || 'Branch 1, Branch 2, Branch 3').split(',').map((b) => b.trim()).filter(Boolean);
    const rootId = crypto.randomUUID();
    s.addElement({ id: rootId, type: 'circle', x: pos.x - 75, y: pos.y - 45, width: 150, height: 90, text: centerLabel, color, strokeWidth: 2.5, filled: true });
    branches.forEach((b, i) => {
      const angle = (i / branches.length) * Math.PI * 2 - Math.PI / 2;
      const bx = pos.x + Math.cos(angle) * 210;
      const by = pos.y + Math.sin(angle) * 165;
      const bid = crypto.randomUUID();
      s.addElement({ id: bid, type: 'rect', x: bx - 65, y: by - 28, width: 130, height: 56, text: b, color, strokeWidth: 2, filled: true });
      s.addElement({ id: crypto.randomUUID(), type: 'arrow', x: pos.x, y: pos.y, width: 40, height: 0, fromId: rootId, toId: bid, color, strokeWidth: 2 });
    });
    return `Created mindmap "${centerLabel}" with ${branches.length} branches.`;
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
    return `Switched canvas to ${paper} theme (${Math.round(confidence * 100)}% conf).`;
  }

  if (intent === 'diagram') {
    const clean = q.replace(/^(create|make|draw)?\s*(a\s*)?(flowchart|diagram)\s*/i, '');
    const steps = clean.split(/->|→|,/).map((x) => x.trim()).filter(Boolean);
    if (steps.length < 2) return 'Try: "flowchart Step 1 -> Step 2 -> Step 3"';
    const boxW = 140;
    const gap = 65;
    const startX = pos.x - ((steps.length * boxW + (steps.length - 1) * gap) / 2);
    let prevId: string | undefined;
    steps.forEach((label, i) => {
      const id = crypto.randomUUID();
      const bx = startX + i * (boxW + gap);
      s.addElement({ id, type: 'rect', x: bx, y: pos.y - 30, width: boxW, height: 60, text: label, color, strokeWidth: 2, filled: true });
      if (prevId) s.addElement({ id: crypto.randomUUID(), type: 'arrow', x: bx - gap, y: pos.y, width: gap, height: 0, fromId: prevId, toId: id, color, strokeWidth: 2 });
      prevId = id;
    });
    return `Generated ${steps.length}-node flowchart.`;
  }

  if (intent === 'write_title') {
    const content = q.replace(/^(add|write|create|make)?\s*(a\s*)?(title|heading|header)\s*/i, '').trim() || 'Untitled';
    s.addElement({
      id: crypto.randomUUID(), type: 'text', x: pos.x, y: pos.y, text: content,
      font: 'display', fontSize: 72, letterSpacing: -1, lineHeight: 1.1, align: 'center', bold: true, color, strokeWidth: 3,
    });
    return `Added Big Title "${content}".`;
  }

  if (intent === 'add_sticky') {
    const content = q.replace(/^(add|create|make|write)?\s*(a\s*)?(sticky\s*note|sticky|note)\s*/i, '').trim() || 'Note';
    s.addElement({ id: crypto.randomUUID(), type: 'sticky', x: pos.x - 85, y: pos.y - 75, width: 170, height: 150, text: content, color: colorKey ? color : '#fef08a', strokeWidth: 2 });
    return `Placed sticky note "${content}".`;
  }

  if (intent === 'write_text') {
    const content = q
      .replace(/^(write|type|add|text)\s*/i, '')
      .replace(/\b(at|in|on)\s+(the\s+)?(top|bottom|left|right|center)\b/gi, '')
      .trim() || 'Text';
    s.addElement({
      id: crypto.randomUUID(), type: 'text', x: pos.x, y: pos.y, text: content,
      font: s.font, fontSize: s.fontSize, letterSpacing: s.letterSpacing, lineHeight: s.lineHeight, align: s.align, bold: s.bold, italic: s.italic, underline: s.underline, color, strokeWidth: s.strokeWidth,
    });
    return `Wrote "${content}".`;
  }

  let shape: ShapeType = 'circle';
  if (low.includes('rect') || low.includes('square') || low.includes('box')) shape = 'rect';
  else if (low.includes('diamond')) shape = 'diamond';
  else if (low.includes('triangle')) shape = 'triangle';
  else if (low.includes('star')) shape = 'star';
  else if (low.includes('arrow')) shape = 'arrow';

  const rMatch = low.match(/radius\s*(\d+(\.\d+)?)/);
  const sMatch = low.match(/(?:size|width)\s*(\d+(\.\d+)?)/);
  const diam = rMatch ? Math.max(8, Number(rMatch[1]) * 2) : sMatch ? Math.max(10, Number(sMatch[1])) : 90;

  s.addElement({
    id: crypto.randomUUID(), type: shape, x: pos.x - diam / 2, y: pos.y - diam / 2,
    width: diam, height: diam, color, strokeWidth: s.strokeWidth, filled: low.includes('fill') || low.includes('solid'),
  });
  return `Drew ${shape} (${Math.round(diam)}px) at ${low.match(/(top|bottom|left|right|center)/g)?.join(' ') || 'center'}.`;
}
