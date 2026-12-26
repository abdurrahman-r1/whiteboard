export function applyDialogueDucking(
  musicSamples: Float32Array,
  dialogueSamples: Float32Array,
  threshold = 0.05,
  duckGain = 0.25
): Float32Array {
  const len = Math.min(musicSamples.length, dialogueSamples.length);
  const out = new Float32Array(musicSamples);
  for (let i = 0; i < len; i++) {
    if (Math.abs(dialogueSamples[i]) > threshold) {
      out[i] *= duckGain;
    }
  }
  return out;
}

export function applySpectralNoiseGate(
  samples: Float32Array,
  noiseFloor = 0.02
): Float32Array {
  const out = new Float32Array(samples.length);
  for (let i = 0; i < samples.length; i++) {
    const v = samples[i];
    out[i] = Math.abs(v) < noiseFloor ? v * 0.1 : v;
  }
  return out;
}

export function applyVoiceBandpassIsolation(
  samples: Float32Array,
  alpha = 0.35
): Float32Array {
  const out = new Float32Array(samples.length);
  let prev = 0;
  for (let i = 0; i < samples.length; i++) {
    const hp = samples[i] - prev;
    prev = samples[i];
    out[i] = hp * alpha + samples[i] * (1 - alpha);
  }
  return out;
}
