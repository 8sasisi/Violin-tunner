export interface TuningString {
  id: string;
  label: string;
  midi: number;
}

export interface InstrumentProfile {
  id: string;
  name: string;
  minMidi: number;
  maxMidi: number;
  detectionRangeHz: { min: number; max: number };
  strings: readonly TuningString[];
}
