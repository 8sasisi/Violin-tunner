import { describe, expect, it } from "vitest";
import { analyseAudioFrame } from "../src/pitch/audio-frame";

describe("audio frame quality", () => {
  it("reports RMS for quiet input and does not mark it clipped", () => {
    const samples = new Float32Array(4096).fill(0.002);
    const frame = analyseAudioFrame(samples, 44100);
    expect(frame.rms).toBeCloseTo(0.002, 6);
    expect(frame).toMatchObject({ clipped: false, pitch: null });
  });
  it("marks a sustained full scale signal as clipping", () => {
    const samples = new Float32Array(4096);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.sin((2 * Math.PI * 440 * i) / 44100);
    expect(analyseAudioFrame(samples, 44100).clipped).toBe(true);
  });
  it("accepts a clean standard string signal", () => {
    const samples = new Float32Array(8192);
    for (let i = 0; i < samples.length; i++) samples[i] = 0.3 * Math.sin((2 * Math.PI * 659.25 * i) / 48000);
    expect(analyseAudioFrame(samples, 48000).pitch?.frequency).toBeCloseTo(659.25, 0);
  });
});
