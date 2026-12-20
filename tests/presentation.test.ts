import { describe, expect, it } from "vitest";
import { frequencyToNote } from "../src/music/note-math";
import { presentTuningReading } from "../src/tuner/presentation";

describe("accessible tuning presentation", () => {
  it("labels a negative cents reading flat without a plus sign", () => {
    const view = presentTuningReading(frequencyToNote(440 * 2 ** (-8 / 1200)), 438, "flat");
    expect(view).toMatchObject({ note: "A4", cents: "-8.0", status: "Flat", state: "flat" });
  });
  it("labels a positive cents reading sharp with an explicit plus sign", () => {
    const view = presentTuningReading(frequencyToNote(440 * 2 ** (8 / 1200)), 442, "sharp");
    expect(view).toMatchObject({ cents: "+8.0", status: "Sharp", state: "sharp" });
  });
  it("shows the selected equal-tempered target separately from measured frequency", () => {
    const view = presentTuningReading(frequencyToNote(440), 440.2, "in-tune");
    expect(view).toMatchObject({ measuredFrequency: "440.2 Hz", targetFrequency: "Target A4 · 440.0 Hz", status: "In tune" });
  });
});
