export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
}

export function stepParticleSystem(
  particles: Particle[],
  gravityY = 0.25,
  turbulence = 0.1
): Particle[] {
  return particles
    .map((p) => ({
      x: p.x + p.vx + (Math.random() - 0.5) * turbulence,
      y: p.y + p.vy,
      vx: p.vx * 0.99,
      vy: p.vy + gravityY,
      life: p.life - 0.02,
    }))
    .filter((p) => p.life > 0);
}

export function computeSurroundGains(
  panX: number,
  panY: number
): { L: number; R: number; C: number; Ls: number; Rs: number } {
  const x = Math.max(-1, Math.min(1, panX));
  const y = Math.max(-1, Math.min(1, panY));
  const front = (1 - y) * 0.5;
  const rear = (1 + y) * 0.5;
  const left = (1 - x) * 0.5;
  const right = (1 + x) * 0.5;
  const center = (1 - Math.abs(x)) * front;
  return {
    L: +(left * front).toFixed(3),
    R: +(right * front).toFixed(3),
    C: +center.toFixed(3),
    Ls: +(left * rear).toFixed(3),
    Rs: +(right * rear).toFixed(3),
  };
}
