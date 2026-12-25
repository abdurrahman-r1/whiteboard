import { useBoardStore, type ShapeType } from '../store/useBoardStore';

interface MNode {
  key: string;
  label: string;
  shape: ShapeType;
  subgraph?: string;
  id: string;
  color?: string;
}

interface MEdge {
  fromKey: string;
  toKey: string;
  label?: string;
}

function parseNodeToken(raw: string): { key: string; label: string; shape: ShapeType } {
  const t = raw.trim();
  const stripQ = (s: string) => s.replace(/^["']|["']$/g, '').trim();

  let m = t.match(/^([A-Za-z0-9_-]+)\s*\(\(([\s\S]+)\)\)$/);
  if (m) return { key: m[1], label: stripQ(m[2]), shape: 'circle' };

  m = t.match(/^([A-Za-z0-9_-]+)\s*\{([\s\S]+)\}$/);
  if (m) return { key: m[1], label: stripQ(m[2]), shape: 'diamond' };

  m = t.match(/^([A-Za-z0-9_-]+)\s*\[([\s\S]+)\]$/);
  if (m) return { key: m[1], label: stripQ(m[2]), shape: 'rect' };

  m = t.match(/^([A-Za-z0-9_-]+)\s*\(([\s\S]+)\)$/);
  if (m) return { key: m[1], label: stripQ(m[2]), shape: 'rect' };

  return { key: t, label: t, shape: 'rect' };
}

export function renderMermaidDiagram(raw: string, origin: { x: number; y: number }, fallbackColor: string): string {
  const s = useBoardStore.getState();
  const cleaned = raw
    .replace(/^```(?:mermaid)?\s*/i, '')
    .replace(/```\s*$/i, '')
    .replace(/^mermaid\s*$/gim, '')
    .replace(/%%\{[\s\S]*?\}%%/g, '')
    .replace(/%%.*$/gm, '');

  const lines = cleaned
    .split(/\r?\n/)
    .flatMap((line) => (/^(?:classDef|class|style|subgraph|graph|flowchart)\b/i.test(line.trim()) ? [line] : line.split(';')))
    .map((l) => l.replace(/;+$/, '').trim())
    .filter(Boolean);
  let outerDir: 'LR' | 'TD' = 'TD';
  const nodes = new Map<string, MNode>();
  const edges: MEdge[] = [];
  const subgraphs = new Map<string, { title: string; dir: 'LR' | 'TD'; nodeKeys: string[] }>();
  const classColors = new Map<string, string>();
  const nodeClasses = new Map<string, string>();
  let activeSub: string | undefined;

  const ensureNode = (token: string) => {
    const parsed = parseNodeToken(token);
    if (!parsed.key) return null;
    let existing = nodes.get(parsed.key);
    if (!existing) {
      existing = { ...parsed, subgraph: activeSub, id: crypto.randomUUID() };
      nodes.set(parsed.key, existing);
      if (activeSub && subgraphs.has(activeSub)) subgraphs.get(activeSub)!.nodeKeys.push(parsed.key);
    } else if (parsed.label !== parsed.key) {
      existing.label = parsed.label;
      existing.shape = parsed.shape;
    }
    return existing;
  };

  for (const line of lines) {
    const header = line.match(/^(?:graph|flowchart)\s+(TD|TB|LR|RL)/i);
    if (header) { outerDir = /LR|RL/i.test(header[1]) ? 'LR' : 'TD'; continue; }

    const dirMatch = line.match(/^direction\s+(TD|TB|LR|RL)/i);
    if (dirMatch && activeSub && subgraphs.has(activeSub)) {
      subgraphs.get(activeSub)!.dir = /LR|RL/i.test(dirMatch[1]) ? 'LR' : 'TD';
      continue;
    }

    const subMatch = line.match(/^subgraph\s+([A-Za-z0-9_-]+)(?:\s*\[["']?(.+?)["']?\])?/i);
    if (subMatch) {
      activeSub = subMatch[1];
      subgraphs.set(activeSub, { title: subMatch[2] || subMatch[1], dir: outerDir, nodeKeys: [] });
      continue;
    }
    if (/^end$/i.test(line)) { activeSub = undefined; continue; }

    const cDef = line.match(/^classDef\s+([A-Za-z0-9_-]+)\s+(.+)$/i);
    if (cDef) {
      const fill = cDef[2].match(/fill:\s*(#[0-9a-fA-F]{3,8})/);
      if (fill) classColors.set(cDef[1], fill[1]);
      continue;
    }
    const cAssign = line.match(/^class\s+([A-Za-z0-9_,-]+)\s+([A-Za-z0-9_-]+)/i);
    if (cAssign) {
      cAssign[1].split(',').forEach((k) => nodeClasses.set(k.trim(), cAssign[2].trim()));
      continue;
    }
    if (/^style\s+/i.test(line)) continue;

    // Parse chained edges including "-- Label -->" and "-->|Label|"
    const edgeRegex = /(--\s*([^->]+?)\s*-->|-->\s*\|([^|]+)\||-->|->)/g;
    const segments: { token: string; edgeLabel?: string }[] = [];
    let lastIdx = 0;
    let match: RegExpExecArray | null;
    while ((match = edgeRegex.exec(line)) !== null) {
      const token = line.slice(lastIdx, match.index).trim();
      const lbl = (match[2] || match[3] || '').trim();
      segments.push({ token, edgeLabel: lbl || undefined });
      lastIdx = match.index + match[0].length;
    }
    const tail = line.slice(lastIdx).trim();
    if (tail) segments.push({ token: tail });

    if (segments.length >= 2) {
      for (let i = 0; i < segments.length; i++) {
        const cur = ensureNode(segments[i].token);
        if (i > 0 && cur) {
          const prev = ensureNode(segments[i - 1].token);
          if (prev) edges.push({ fromKey: prev.key, toKey: cur.key, label: segments[i - 1].edgeLabel });
        }
      }
    } else if (segments.length === 1 && segments[0].token) {
      ensureNode(segments[0].token);
    }
  }

  if (!nodes.size) return 'No valid Mermaid nodes found.';

  // Assign classDef colors if dark theme or explicitly defined
  nodes.forEach((n) => {
    const cls = nodeClasses.get(n.key);
    if (cls && classColors.has(cls)) n.color = classColors.get(cls);
  });

  // Compute DAG topological rank ignoring back-edges
  const rank = new Map<string, number>();
  nodes.forEach((_, k) => rank.set(k, 0));
  for (let pass = 0; pass < nodes.size; pass++) {
    for (const e of edges) {
      const rFrom = rank.get(e.fromKey) ?? 0;
      const rTo = rank.get(e.toKey) ?? 0;
      if (rTo <= rFrom && rFrom + 1 < nodes.size) rank.set(e.toKey, rFrom + 1);
    }
  }

  // Group and position outer nodes vs subgraph nodes cleanly
  const coords = new Map<string, { x: number; y: number; w: number; h: number }>();
  const outerNodes = Array.from(nodes.values()).filter((n) => !n.subgraph);
  const subKey = Array.from(subgraphs.keys())[0];
  const sub = subKey ? subgraphs.get(subKey) : undefined;

  let curX = origin.x - 280;
  const baseY = origin.y;

  // Place pre-loop outer nodes
  const preNodes = outerNodes.filter((n) => (rank.get(n.key) ?? 0) <= 1);
  const postNodes = outerNodes.filter((n) => (rank.get(n.key) ?? 0) > 1);

  preNodes.forEach((n, idx) => {
    const w = Math.min(260, Math.max(150, n.label.length * 6.5));
    const h = n.shape === 'diamond' ? 105 : 72;
    coords.set(n.key, { x: curX + idx * 250, y: baseY, w, h });
  });
  curX += preNodes.length * 250 + 60;

  // Place Subgraph box & internal vertical/horizontal chain
  if (sub && sub.nodeKeys.length) {
    const subW = 340;
    const stepY = 108;
    const subH = sub.nodeKeys.length * stepY + 70;
    const subTop = baseY - subH / 2 + 40;
    const subCenterX = curX + subW / 2;

    s.addElement({
      id: crypto.randomUUID(), type: 'rect', x: curX, y: subTop, width: subW, height: subH,
      color: fallbackColor, strokeWidth: 1.5, filled: true,
    });
    s.addElement({
      id: crypto.randomUUID(), type: 'text', x: curX + 16, y: subTop + 24, text: sub.title,
      font: 'sans', fontSize: 13, bold: true, color: fallbackColor, strokeWidth: 2,
    });

    sub.nodeKeys.forEach((k, idx) => {
      const n = nodes.get(k)!;
      const isBranch = idx === sub.nodeKeys.length - 1 && sub.nodeKeys.length > 2;
      const nx = isBranch ? subCenterX + 190 : subCenterX;
      const ny = subTop + 68 + (isBranch ? idx - 1 : idx) * stepY;
      const w = n.shape === 'diamond' ? 160 : 270;
      const h = n.shape === 'diamond' ? 88 : 66;
      coords.set(k, { x: nx, y: ny, w, h });
    });
    curX += subW + 130;
  }

  // Place post-loop outer nodes
  postNodes.forEach((n, idx) => {
    const w = Math.min(260, Math.max(160, n.label.length * 6.5));
    const h = 72;
    coords.set(n.key, { x: curX + idx * 230, y: baseY, w, h });
  });

  // Render all nodes
  nodes.forEach((n) => {
    const box = coords.get(n.key) || { x: origin.x, y: origin.y, w: 160, h: 68 };
    const col = n.color || fallbackColor;
    s.addElement({
      id: n.id, type: n.shape, x: box.x - box.w / 2, y: box.y - box.h / 2,
      width: box.w, height: box.h, text: n.label, color: col, strokeWidth: 2, filled: true,
    });
  });

  // Render smart connector arrows + optional edge labels
  edges.forEach((e) => {
    const from = nodes.get(e.fromKey);
    const to = nodes.get(e.toKey);
    const c1 = coords.get(e.fromKey);
    const c2 = coords.get(e.toKey);
    if (!from || !to || !c1 || !c2) return;
    s.addElement({
      id: crypto.randomUUID(), type: 'arrow', x: c1.x, y: c1.y, width: 40, height: 0,
      fromId: from.id, toId: to.id, color: fallbackColor, strokeWidth: 2,
    });
    if (e.label) {
      s.addElement({
        id: crypto.randomUUID(), type: 'text', x: (c1.x + c2.x) / 2, y: (c1.y + c2.y) / 2 - 8,
        text: e.label, font: 'mono', fontSize: 12, bold: true, align: 'center', color: fallbackColor, strokeWidth: 2,
      });
    }
  });

  return `Rendered Mermaid diagram (${nodes.size} nodes, ${edges.length} edges${subgraphs.size ? `, ${subgraphs.size} subgraph` : ''}).`;
}
