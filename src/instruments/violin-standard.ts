import type { InstrumentProfile } from "./types";

export const VIOLIN_STANDARD: InstrumentProfile = {
  id: "violin-standard",
  name: "Standard violin",
  minMidi: 53,
  maxMidi: 78,
  detectionRangeHz: { min: 150, max: 820 },
  strings: [
    { id: "g3", label: "G3", midi: 55 },
    { id: "d4", label: "D4", midi: 62 },
    { id: "a4", label: "A4", midi: 69 },
    { id: "e5", label: "E5", midi: 76 },
  ],
};
