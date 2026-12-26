export function findAudioSyncOffsetSamples(
  reference: Float32Array,
  target: Float32Array,
  maxLagSamples = 4800
): number {
  const len = Math.min(reference.length, target.length);
  if (len === 0) return 0;
  const maxLag = Math.min(maxLagSamples, Math.floor(len / 2));

  let bestLag = 0;
  let bestScore = -Infinity;

  for (let lag = -maxLag; lag <= maxLag; lag++) {
    let dot = 0;
    let normA = 0;
    let normB = 0;
    const start = Math.max(0, -lag);
    const end = Math.min(len, len - lag);
    for (let i = start; i < end; i++) {
      const a = reference[i];
      const b = target[i + lag];
      dot += a * b;
      normA += a * a;
      normB += b * b;
    }
    const denom = Math.sqrt(normA * normB);
    const score = denom > 1e-9 ? dot / denom : -Infinity;
    if (score > bestScore) {
      bestScore = score;
      bestLag = lag;
    }
  }
  return bestLag;
}
