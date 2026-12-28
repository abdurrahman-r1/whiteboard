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

export async function detectBeatFramesFromMedia(
  objectUrl: string | undefined,
  fps: number,
  durationFrames: number,
  sensitivity = 1.45
): Promise<number[]> {
  const safeFps = Math.max(1, fps || 24);
  if (objectUrl) {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        const res = await fetch(objectUrl);
        const buf = await res.arrayBuffer();
        const ctx = new AudioCtx();
        const audio = await ctx.decodeAudioData(buf);
        const ch = audio.getChannelData(0);
        const sr = audio.sampleRate;
        const hop = Math.max(256, Math.floor(sr / safeFps));
        const energies: number[] = [];
        for (let i = 0; i + hop <= ch.length; i += hop) {
          let sumSq = 0;
          for (let j = 0; j < hop; j++) sumSq += ch[i + j] * ch[i + j];
          energies.push(Math.sqrt(sumSq / hop));
        }
        await ctx.close();

        const beats: number[] = [];
        const win = Math.max(6, Math.round(safeFps * 0.5));
        const minGap = Math.max(4, Math.round(safeFps * 0.25));
        for (let f = 1; f < energies.length; f++) {
          let localSum = 0;
          let count = 0;
          for (let k = Math.max(0, f - win); k < Math.min(energies.length, f + win); k++) {
            localSum += energies[k];
            count++;
          }
          const avg = localSum / Math.max(1, count);
          if (
            energies[f] > avg * sensitivity &&
            energies[f] > 0.03 &&
            energies[f] >= energies[f - 1] &&
            (beats.length === 0 || f - beats[beats.length - 1] >= minGap)
          ) {
            beats.push(f);
          }
        }
        if (beats.length >= 2) return beats.slice(0, 128);
      }
    } catch {
      // Fallback to rhythmic beat grid below
    }
  }

  // Fallback rhythmic 120 BPM beat grid
  const step = Math.max(6, Math.round(safeFps * 0.5));
  const total = Math.max(step * 4, durationFrames || Math.round(safeFps * 8));
  const fallback: number[] = [];
  for (let f = 0; f < total; f += step) fallback.push(f);
  return fallback.slice(0, 64);
}
