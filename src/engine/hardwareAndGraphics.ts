export interface MidiMapping {
  cc: number;
  command: 'shuttle' | 'playPause' | 'liftMaster' | 'gainMaster' | 'masterFader';
  label: string;
}

export const DEFAULT_MIDI_MAPPINGS: MidiMapping[] = [
  { cc: 1, command: 'shuttle', label: 'Jog/Shuttle Wheel (CC 1)' },
  { cc: 7, command: 'masterFader', label: 'Master Fader (CC 7)' },
  { cc: 16, command: 'liftMaster', label: 'Lift Master Dial (CC 16)' },
  { cc: 17, command: 'gainMaster', label: 'Gain Master Dial (CC 17)' },
];

export function decodeMidiControlChange(
  status: number,
  data1: number,
  data2: number,
  mappings: MidiMapping[]
): { command: MidiMapping['command']; normalized: number } | null {
  if ((status & 0xf0) !== 0xb0) return null;
  const hit = mappings.find((m) => m.cc === data1);
  if (!hit) return null;
  return { command: hit.command, normalized: +(data2 / 127).toFixed(4) };
}

export interface RenderQueueJob {
  id: string;
  presetName: string;
  width: number;
  height: number;
  status: 'queued' | 'rendering' | 'done' | 'cancelled';
  progress: number;
}
