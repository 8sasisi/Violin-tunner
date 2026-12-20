import { DEFAULT_YIN_OPTIONS, detectPitch, type PitchCandidate, type YinOptions } from "./yin";
import { TUNER_CONFIG } from "../config";

export interface AnalysedAudioFrame {
  pitch: PitchCandidate | null;
  rms: number;
  clipped: boolean;
}

export function analyseAudioFrame(samples: Float32Array, sampleRate: number, options: YinOptions = DEFAULT_YIN_OPTIONS): AnalysedAudioFrame {
  if (samples.length === 0) return { pitch: null, rms: 0, clipped: false };
  let power = 0;
  let clippedSamples = 0;
  for (const sample of samples) {
    power += sample * sample;
    if (Math.abs(sample) >= TUNER_CONFIG.clippedSampleLevel) clippedSamples++;
  }
  return {
    pitch: detectPitch(samples, sampleRate, options),
    rms: Math.sqrt(power / samples.length),
    clipped: clippedSamples / samples.length > TUNER_CONFIG.clippedFrameRatio,
  };
}
