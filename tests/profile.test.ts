import { describe, expect, it } from "vitest";
import type { InstrumentProfile } from "../src/instruments/types";
import { VIOLIN_STANDARD } from "../src/instruments/violin-standard";
import { DEFAULT_YIN_OPTIONS, detectPitch } from "../src/pitch/yin";

describe("instrument profile separation", () => {
  it("keeps standard violin strings as profile data", () => {
    expect(VIOLIN_STANDARD.strings.map((string) => string.label)).toEqual(["G3", "D4", "A4", "E5"]);
  });
  it("can define a second profile without passing instrument identity to the detector", () => {
    const hypotheticalProfile: InstrumentProfile = {
      id: "example-profile",
      name: "Example",
      minMidi: 48,
      maxMidi: 84,
      detectionRangeHz: { min: 65, max: 1200 },
      strings: [{ id: "c3", label: "C3", midi: 48 }],
    };
    const samples = new Float32Array(8192);
    for (let i = 0; i < samples.length; i++) samples[i] = 0.3 * Math.sin((2 * Math.PI * 130.81 * i) / 44100);
    expect(hypotheticalProfile.strings).toHaveLength(1);
    expect(detectPitch(samples, 44100, {
      ...DEFAULT_YIN_OPTIONS,
      minFrequency: hypotheticalProfile.detectionRangeHz.min,
      maxFrequency: hypotheticalProfile.detectionRangeHz.max,
    })?.frequency).toBeCloseTo(130.81, 0);
  });
});
