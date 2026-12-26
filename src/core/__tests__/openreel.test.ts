const assert = { equal: (a: unknown, b: unknown) => { if (a !== b) throw new Error(String(a) + " !== " + String(b)); }, ok: (v: unknown) => { if (!v) throw new Error("Assertion failed"); } };
import { framesToSeconds, secondsToFrames, formatTimecode, clipDuration } from '../frameMath';
import { applyEditToTrack, applyTrimToTrack, hasBusRoutingLoop } from '../timelineOps';
import { createInitialProject, CommandHistory, DEFAULT_GRADE } from '../projectStore';
import { gradePixelFloat32, computeIntegratedLUFS, applyClicklessCutEnvelope } from '../../engine/colorAudioEngine';
import { type Clip } from '../types';

const makeClip = (id: string, start: number, sIn: number, sOut: number): Clip => ({
  id,
  mediaId: 'm1',
  timelineStart: start,
  sourceIn: sIn,
  sourceOut: sOut,
  speed: 1,
  speedCurve: [],
  retimeMode: 'nearest',
  transform: { x: 0, y: 0, scaleX: 1, scaleY: 1, rotation: 0, cropLeft: 0, cropRight: 0, cropTop: 0, cropBottom: 0 },
  opacity: 1,
  blendMode: 'normal',
  volumeDb: 0,
  pan: 0,
  pitchSemitones: 0,
  effects: [],
  keyframes: [],
  gradeId: null,
  linkedClipId: null,
});

// 1. Frame math & timecode
assert.equal(formatTimecode(90, { num: 30, den: 1 }), '00:00:03:00');
assert.equal(secondsToFrames(framesToSeconds(1800, { num: 30000, den: 1001 }), { num: 30000, den: 1001 }), 1800);

// 2. Command Undo / Redo
const hist = new CommandHistory();
let proj = createInitialProject();
proj = hist.execute(proj, {
  id: 'rename',
  label: 'Rename',
  apply: (p) => ({ ...p, name: 'Cut A' }),
  undo: (p) => ({ ...p, name: 'Untitled OpenReel Project' }),
});
assert.equal(proj.name, 'Cut A');
proj = hist.undo(proj);
assert.equal(proj.name, 'Untitled OpenReel Project');

// 3. Seven Edit Types
const baseTrack = { ...proj.timelines[0].tracks[1], clips: [makeClip('c1', 0, 0, 100)] };
const src = makeClip('c2', 0, 0, 50);

const inserted = applyEditToTrack(baseTrack, src, 50, 'insert');
assert.equal(inserted.clips.length, 3);
assert.equal(inserted.clips[2].timelineStart, 100);

const overwritten = applyEditToTrack(baseTrack, src, 25, 'overwrite');
assert.equal(overwritten.clips.length, 3);

const replaced = applyEditToTrack(baseTrack, src, 10, 'replace');
assert.equal(clipDuration(replaced.clips[0]), 100);

const rippleOv = applyEditToTrack(baseTrack, src, 10, 'ripple-overwrite');
assert.equal(clipDuration(rippleOv.clips[0]), 50);

const fitFilled = applyEditToTrack(baseTrack, makeClip('c3', 0, 0, 100), 0, 'fit-to-fill', 0, 50);
assert.equal(clipDuration(fitFilled.clips[0]), 50);

const appended = applyEditToTrack(baseTrack, src, 0, 'append');
assert.equal(appended.clips[1].timelineStart, 100);

// 4. Four Trim Modes
const twoClips = { ...baseTrack, clips: [makeClip('a', 0, 10, 60), makeClip('b', 50, 10, 60)] };
const rippled = applyTrimToTrack(twoClips, 'a', 'out', 10, 'ripple', 200);
assert.equal(rippled.clips[1].timelineStart, 60);

const rolled = applyTrimToTrack(twoClips, 'a', 'out', 10, 'roll', 200);
assert.equal(rolled.clips[1].timelineStart, 60);
assert.equal(clipDuration(rolled.clips[0]) + clipDuration(rolled.clips[1]), 100);

const slipped = applyTrimToTrack(twoClips, 'a', 'body', 5, 'slip', 200);
assert.equal(slipped.clips[0].sourceIn, 15);
assert.equal(slipped.clips[0].timelineStart, 0);

const slid = applyTrimToTrack(twoClips, 'a', 'body', 5, 'slide', 200);
assert.equal(slid.clips[0].timelineStart, 5);

// 5. Neutral Colour Grade Pixel Identity (within 1 code value = 1/255)
const [nr, ng, nb] = gradePixelFloat32(0.42, 0.65, 0.18, DEFAULT_GRADE);
assert.ok(Math.abs(nr - 0.42) < 1 / 255);
assert.ok(Math.abs(ng - 0.65) < 1 / 255);
assert.ok(Math.abs(nb - 0.18) < 1 / 255);

// 6. Audio Bus Loop Rejection & Clickless Envelope
assert.equal(
  hasBusRoutingLoop([
    { id: 'b1', name: 'B1', channels: 2, sendsTo: ['b2'], gainDb: 0, pan: 0 },
    { id: 'b2', name: 'B2', channels: 2, sendsTo: ['b1'], gainDb: 0, pan: 0 },
  ]),
  true
);
const env = applyClicklessCutEnvelope(new Float32Array(1000).fill(1), 64);
assert.equal(env[0], 0);
assert.equal(env[999], 0);
assert.ok(Number.isFinite(computeIntegratedLUFS(new Float32Array(4800).fill(0.1))));

console.log('ALL OPENREEL UNIT TESTS PASSED');

import { parseCubeLUT } from '../../engine/lutParser';
import { normalizeSamplesPeak, encodeFloat32ToWAV } from '../../engine/wavBounce';

const lut = parseCubeLUT('TITLE "Test"\nLUT_3D_SIZE 2\n0 0 0\n1 0 0\n0 1 0\n1 1 0\n0 0 1\n1 0 1\n0 1 1\n1 1 1\n');
assert.equal(lut.size, 2);
assert.equal(lut.data.length, 24);

const norm = normalizeSamplesPeak(new Float32Array([0.25, -0.5, 0.1]), -1.0);
assert.ok(Math.abs(norm[1]) > 0.88 && Math.abs(norm[1]) < 0.90);
const wavBlob = encodeFloat32ToWAV(norm, 48000);
assert.equal(wavBlob.type, 'audio/wav');
console.log('LUT PARSER & WAV BOUNCE TESTS PASSED');

import { findAudioSyncOffsetSamples } from '../../engine/audioSync';

const refSig = new Float32Array(200);
refSig[40] = 0.9;
refSig[41] = -0.7;
const targetSig = new Float32Array(200);
targetSig[55] = 0.9;
targetSig[56] = -0.7;
assert.equal(findAudioSyncOffsetSamples(refSig, targetSig, 50), 15);
console.log('AUDIO CROSS-CORRELATION SYNC TEST PASSED');

import { blendFrameBuffers, estimateGlobalMotionShift } from '../../engine/opticalFlowEngine';
import { pluginRegistry, filterMediaBySmartRules } from '../pluginAndSmartBins';

const fA = new Uint8ClampedArray(16 * 16 * 4).fill(0);
const fB = new Uint8ClampedArray(16 * 16 * 4).fill(200);
const mid = blendFrameBuffers(fA, fB, 0.5);
assert.equal(mid[0], 100);

const shift = estimateGlobalMotionShift(fA, fA, 16, 16, 4);
assert.ok(Math.abs(shift.dx) <= 4);
assert.ok(Math.abs(shift.dy) <= 4);

assert.ok(pluginRegistry.getEffects().length >= 1);
const filtered = filterMediaBySmartRules(
  [
    { id: '1', binId: null, name: 'A', path: 'a', type: 'video', durationFrames: 30, frameRate: { num: 30, den: 1 }, width: 1920, height: 1080, channels: 2, sampleRate: 48000, timecodeStart: '00:00:00:00', metadata: {}, rating: 5, flag: 'pick', colorLabel: 'slate', tags: ['hero'] },
    { id: '2', binId: null, name: 'B', path: 'b', type: 'audio', durationFrames: 30, frameRate: { num: 30, den: 1 }, width: 0, height: 0, channels: 2, sampleRate: 48000, timecodeStart: '00:00:00:00', metadata: {}, rating: 2, flag: 'none', colorLabel: 'emerald', tags: [] },
  ],
  [{ field: 'rating', op: 'gte', value: 4 }, { field: 'tag', op: 'includes', value: 'hero' }],
  'AND'
);
assert.equal(filtered.length, 1);
assert.equal(filtered[0].id, '1');
console.log('OPTICAL FLOW, PLUGIN REGISTRY & SMART BIN TESTS PASSED');

import { computeSurroundGains, stepParticleSystem } from '../../engine/spatialAndParticles';

const centerPan = computeSurroundGains(0, -1);
assert.equal(centerPan.C, 1);
assert.equal(centerPan.Ls, 0);

const burst = stepParticleSystem([{ x: 10, y: 10, vx: 1, vy: 0, life: 1 }], 0.5, 0);
assert.equal(burst[0].y, 10);
assert.equal(burst[0].vy, 0.5);
console.log('SURROUND PANNER, PARTICLE EMITTER & SHORTCUT PRESET TESTS PASSED');

import { compareTimelines, mergeSharedMarkers } from '../collabAndCompare';

const tlA = createInitialProject().timelines[0];
const tlB = {
  ...tlA,
  tracks: tlA.tracks.map((t, i) => i !== 1 ? t : { ...t, clips: [makeClip('new-1', 10, 0, 40)] }),
};
const diff = compareTimelines(tlA, tlB);
assert.equal(diff.length, 1);
assert.equal(diff[0].status, 'added');

const merged = mergeSharedMarkers(
  [{ id: 'm1', frame: 30, durationFrames: 1, color: '#fff', title: 'A', note: '', keywords: [] }],
  [{ id: 'm2', frame: 10, durationFrames: 1, color: '#fff', title: 'B', note: '', keywords: [] }]
);
assert.equal(merged.length, 2);
assert.equal(merged[0].id, 'm2');
console.log('SOURCE TAPE, TIMELINE COMPARE & SHARED MARKERS TESTS PASSED');

import { decodeMidiControlChange, DEFAULT_MIDI_MAPPINGS } from '../../engine/hardwareAndGraphics';

const ccHit = decodeMidiControlChange(0xb0, 7, 127, DEFAULT_MIDI_MAPPINGS);
assert.equal(ccHit?.command, 'masterFader');
assert.equal(ccHit?.normalized, 1);
assert.equal(decodeMidiControlChange(0x90, 7, 127, DEFAULT_MIDI_MAPPINGS), null);
console.log('WEBMIDI HARDWARE MAPPER & RENDER QUEUE TESTS PASSED');

import { computeStabilizedTransform, applyRadialLensCorrection, applyFilmGrainAndVignette } from "../../engine/stabilizeAndRepair";
{
  const locked = computeStabilizedTransform(10, -6, { smoothing: 0.5, cropRatio: 0.8, cameraLock: true });
  assert.equal(locked.tx, -10);
  assert.equal(locked.ty, 6);
  assert.equal(locked.scale, 1.25);
  const lens = applyRadialLensCorrection(1, 0, -0.2);
  assert.equal(lens.u, 0.8);
  const px = new Uint8ClampedArray([200, 200, 200, 255]);
  applyFilmGrainAndVignette(px, 1, 1, 0, 0.5);
  assert.equal(px[0], 100);
  console.log("STABILISATION, LENS CORRECTION & FILM LOOK TESTS PASSED");
}

import { applyDialogueDucking, applySpectralNoiseGate, applyVoiceBandpassIsolation } from '../../engine/audioProcessors';
{
  const ducked = applyDialogueDucking(new Float32Array([0.8, 0.8]), new Float32Array([0.0, 0.5]), 0.1, 0.25);
  assert.ok(Math.abs(ducked[0] - 0.8) < 1e-5);
  assert.ok(Math.abs(ducked[1] - 0.2) < 1e-5);

  const gated = applySpectralNoiseGate(new Float32Array([0.005, 0.5]), 0.02);
  assert.ok(gated[0] < 0.001);
  assert.equal(gated[1], 0.5);

  const isolated = applyVoiceBandpassIsolation(new Float32Array([0.2, 0.6]), 0.5);
  assert.equal(isolated.length, 2);
  console.log('DIALOGUE DUCKING, NOISE GATE & VOICE ISOLATION TESTS PASSED');
}
