import { describe, expect, it } from "vitest";
import { frequencyToCents, frequencyToNote, noteToFrequency } from "../src/music/note-math";

describe("equal temperament note math", () => {
  it("maps the standard violin strings at A4=440", () => {
    expect(frequencyToNote(196).name + frequencyToNote(196).octave).toBe("G3");
    expect(frequencyToNote(293.66).name + frequencyToNote(293.66).octave).toBe("D4");
    expect(frequencyToNote(440)).toMatchObject({ name: "A", octave: 4, cents: 0 });
    expect(frequencyToNote(659.25).name + frequencyToNote(659.25).octave).toBe("E5");
  });
  it.each([-25, -10, -5, -1, 1, 5, 10, 25])("calculates signed %i cent offsets", (cents) => {
    expect(frequencyToCents(440 * 2 ** (cents / 1200), 440)).toBeCloseTo(cents, 8);
  });
  it.each([432, 442])("uses a configurable A4 reference of %i Hz", (reference) => {
    expect(frequencyToNote(reference, reference)).toMatchObject({ name: "A", octave: 4, cents: 0 });
    expect(noteToFrequency(69, reference)).toBe(reference);
  });
  it("rejects invalid frequencies", () => {
    expect(() => frequencyToNote(0)).toThrow(RangeError);
    expect(() => frequencyToCents(Number.NaN, 440)).toThrow(RangeError);
  });
});
