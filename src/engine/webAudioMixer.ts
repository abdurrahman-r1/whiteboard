import { computeIntegratedLUFS } from './colorAudioEngine';

const EQ_FREQS = [60, 180, 500, 1500, 4000, 12000];

export class OpenReelAudioEngine {
  private ctx: AudioContext | null = null;
  private sourceNode: MediaElementAudioSourceNode | null = null;
  private filters: BiquadFilterNode[] = [];
  private panner: StereoPannerNode | null = null;
  private masterGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private timeBuffer: Float32Array<ArrayBuffer> | null = null;

  attachMediaElement(el: HTMLMediaElement): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx({ sampleRate: 48000 });
    const src = ctx.createMediaElementSource(el);
    let head: AudioNode = src;

    const filters = EQ_FREQS.map((freq, idx) => {
      const f = ctx.createBiquadFilter();
      f.type = idx === 0 ? 'lowshelf' : idx === EQ_FREQS.length - 1 ? 'highshelf' : 'peaking';
      f.frequency.value = freq;
      f.Q.value = 1.0;
      f.gain.value = 0;
      head.connect(f);
      head = f;
      return f;
    });

    const panner = ctx.createStereoPanner();
    const gain = ctx.createGain();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 2048;

    head.connect(panner);
    panner.connect(gain);
    gain.connect(analyser);
    analyser.connect(ctx.destination);

    this.ctx = ctx;
    this.sourceNode = src;
    this.filters = filters;
    this.panner = panner;
    this.masterGain = gain;
    this.analyser = analyser;
    this.timeBuffer = new Float32Array(new ArrayBuffer(analyser.fftSize * 4));
  }

  setEQBand(bandIndex: number, gainDb: number): void {
    if (this.filters[bandIndex]) this.filters[bandIndex].gain.value = gainDb;
  }

  setMasterGainDb(db: number): void {
    if (this.masterGain) this.masterGain.gain.value = Math.pow(10, db / 20);
  }

  setPan(panNormalized: number): void {
    if (this.panner) this.panner.pan.value = Math.max(-1, Math.min(1, panNormalized));
  }

  readLiveLUFS(): number {
    if (!this.analyser || !this.timeBuffer || !this.sourceNode) return -60;
    this.analyser.getFloatTimeDomainData(this.timeBuffer);
    const val = computeIntegratedLUFS(this.timeBuffer);
    return Number.isFinite(val) ? Math.max(-60, val) : -60;
  }
}

export const openReelAudio = new OpenReelAudioEngine();
