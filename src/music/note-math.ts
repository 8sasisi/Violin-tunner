export const NOTE_NAMES = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"] as const;

export interface NoteReading {
  name: string;
  octave: number;
  midi: number;
  frequency: number;
  cents: number;
}

export function frequencyToSemitonePosition(frequency: number, referenceA4 = 440): number {
  if (!Number.isFinite(frequency) || frequency <= 0 || !Number.isFinite(referenceA4) || referenceA4 <= 0) {
    throw new RangeError("Frequency and A4 reference must be finite positive values.");
  }
  return 69 + 12 * Math.log2(frequency / referenceA4);
}

export function semitonePositionToNote(position: number): { name: string; octave: number; midi: number } {
  if (!Number.isFinite(position)) throw new RangeError("Semitone position must be finite.");
  const midi = Math.round(position);
  const pitchClass = ((midi % 12) + 12) % 12;
  return { name: NOTE_NAMES[pitchClass], octave: Math.floor(midi / 12) - 1, midi };
}

export function noteToFrequency(midi: number, referenceA4 = 440): number {
  if (!Number.isFinite(midi) || !Number.isFinite(referenceA4) || referenceA4 <= 0) {
    throw new RangeError("MIDI note and A4 reference must be finite; reference must be positive.");
  }
  return referenceA4 * 2 ** ((midi - 69) / 12);
}

export function frequencyToCents(frequency: number, targetFrequency: number): number {
  if (![frequency, targetFrequency].every((n) => Number.isFinite(n) && n > 0)) {
    throw new RangeError("Frequencies must be finite positive values.");
  }
  return 1200 * Math.log2(frequency / targetFrequency);
}

export function frequencyToNote(frequency: number, referenceA4 = 440): NoteReading {
  const position = frequencyToSemitonePosition(frequency, referenceA4);
  const note = semitonePositionToNote(position);
  const target = noteToFrequency(note.midi, referenceA4);
  return { ...note, frequency: target, cents: frequencyToCents(frequency, target) };
}
