export interface ParsedCubeLUT {
  title: string;
  size: number;
  data: Float32Array;
}

export function parseCubeLUT(text: string): ParsedCubeLUT {
  let title = 'Imported LUT';
  let size = 0;
  const values: number[] = [];

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    if (line.startsWith('TITLE')) {
      title = line.replace(/^TITLE\s+/i, '').replace(/^"|"$/g, '');
      continue;
    }
    if (line.startsWith('LUT_3D_SIZE')) {
      size = parseInt(line.split(/\s+/)[1], 10) || 0;
      continue;
    }
    if (/^[A-Z_]+/.test(line)) continue;
    const parts = line.split(/\s+/).map(Number);
    if (parts.length >= 3 && parts.every((n) => Number.isFinite(n))) {
      values.push(parts[0], parts[1], parts[2]);
    }
  }

  return {
    title,
    size: size || Math.round(Math.cbrt(values.length / 3)),
    data: new Float32Array(values),
  };
}
