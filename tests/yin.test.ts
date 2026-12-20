import { describe, expect, it } from "vitest";
import { detectPitch } from "../src/pitch/yin";
import { frequencyToCents } from "../src/music/note-math";

function tone(frequency: number, sampleRate = 44100, seconds = 0.18, harmonics = false, amplitude = 0.35) {
  const samples = new Float32Array(Math.floor(sampleRate * seconds));
  for (let i = 0; i < samples.length; i++) {
    const phase = (2 * Math.PI * frequency * i) / sampleRate;
    samples[i] = amplitude * Math.sin(phase) + (harmonics ? 0.2 * amplitude * Math.sin(2 * phase) + 0.12 * amplitude * Math.sin(3 * phase) : 0);
  }
  return samples;
}

describe("YIN pitch detection", () => {
  it.each([196, 293.66, 440, 659.25])("detects fundamental %i Hz", (frequency) => {
    const result = detectPitch(tone(frequency), 44100);
    expect(result).not.toBeNull();
    expect(result!.frequency).toBeCloseTo(frequency, 0);
    expect(result!.confidence).toBeGreaterThan(0.78);
  });
  it("finds the fundamental in a harmonic-rich signal", () => {
    expect(detectPitch(tone(196, 44100, 0.18, true), 44100)?.frequency).toBeCloseTo(196, 0);
  });
  it("finds a missing fundamental from the second and third harmonics", () => {
    const sampleRate = 44100;
    const fundamental = 196;
    const samples = new Float32Array(Math.floor(sampleRate * 0.18));
    for (let i = 0; i < samples.length; i++) {
      const phase = (2 * Math.PI * fundamental * i) / sampleRate;
      samples[i] = 0.3 * Math.sin(2 * phase) + 0.2 * Math.sin(3 * phase);
    }
    expect(detectPitch(samples, sampleRate)?.frequency).toBeCloseTo(fundamental, 0);
  });
  it.each([-25, -10, -5, 0, 5, 10, 25])("keeps cents error within 5 for a %i cent tone", (cents) => {
    const target = 440 * 2 ** (cents / 1200);
    const result = detectPitch(tone(target), 44100);
    expect(result).not.toBeNull();
    expect(Math.abs(frequencyToCents(result!.frequency, target))).toBeLessThanOrEqual(5);
  });
  it.each([0.03, 0.1, 0.6])("detects a tone at amplitude %s", (amplitude) => {
    expect(detectPitch(tone(293.66, 44100, 0.18, true, amplitude), 44100)?.frequency).toBeCloseTo(293.66, 0);
  });
  it("rejects invalid detector options", () => {
    expect(detectPitch(tone(440), 44100, { minFrequency: 800, maxFrequency: 100, threshold: 0.1, minimumRms: 0.01 })).toBeNull();
  });
  it("rejects silence", () => {
    expect(detectPitch(new Float32Array(8192), 44100)).toBeNull();
  });
  it("does not present deterministic broadband noise as a reliable violin pitch", () => {
    const samples = new Float32Array(8192);
    let seed = 19;
    for (let i = 0; i < samples.length; i++) {
      seed = (seed * 48271) % 2147483647;
      samples[i] = ((seed / 2147483647) * 2 - 1) * 0.2;
    }
    const result = detectPitch(samples, 44100);
    expect(result === null || result.confidence < 0.78).toBe(true);
  });
  it("tracks a transition between two separate sustained notes", () => {
    expect(detectPitch(tone(196), 44100)?.frequency).toBeCloseTo(196, 0);
    expect(detectPitch(tone(659.25), 44100)?.frequency).toBeCloseTo(659.25, 0);
  });
});
