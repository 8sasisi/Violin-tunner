import type { NoteReading } from "../music/note-math";

export interface TuningPresentation {
  note: string;
  measuredFrequency: string;
  targetFrequency: string;
  cents: string;
  status: "In tune" | "Flat" | "Sharp";
  state: "in-tune" | "flat" | "sharp";
}

export function presentTuningReading(reading: NoteReading, measuredFrequency: number, state: TuningPresentation["state"]): TuningPresentation {
  return {
    note: `${reading.name}${reading.octave}`,
    measuredFrequency: `${measuredFrequency.toFixed(1)} Hz`,
    targetFrequency: `Target ${reading.name}${reading.octave} · ${reading.frequency.toFixed(1)} Hz`,
    cents: `${reading.cents > 0 ? "+" : ""}${reading.cents.toFixed(1)}`,
    status: state === "in-tune" ? "In tune" : state === "flat" ? "Flat" : "Sharp",
    state,
  };
}
