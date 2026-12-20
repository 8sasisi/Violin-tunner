import { TUNER_CONFIG } from "../config";

export interface PitchCandidate {
  frequency: number;
  confidence: number;
}

export interface YinOptions {
  minFrequency: number;
  maxFrequency: number;
  threshold: number;
  minimumRms: number;
}

export interface PitchDetector {
  detect(samples: Float32Array, sampleRate: number): PitchCandidate | null;
}

export const yinDetector: PitchDetector = {
  detect: (samples, sampleRate) => detectPitch(samples, sampleRate),
};

export const DEFAULT_YIN_OPTIONS: YinOptions = {
  minFrequency: 100,
  maxFrequency: 1000,
  threshold: TUNER_CONFIG.yinThreshold,
  minimumRms: TUNER_CONFIG.minimumRms,
};

/** YIN difference function with cumulative mean normalization and parabolic refinement. */
export function detectPitch(samples: Float32Array, sampleRate: number, options = DEFAULT_YIN_OPTIONS): PitchCandidate | null {
  if (!Number.isFinite(sampleRate) || sampleRate <= 0 || samples.length < 64 ||
      !Number.isFinite(options.minFrequency) || options.minFrequency <= 0 ||
      !Number.isFinite(options.maxFrequency) || options.maxFrequency <= options.minFrequency ||
      !Number.isFinite(options.threshold) || options.threshold <= 0 || options.threshold >= 1 ||
      !Number.isFinite(options.minimumRms) || options.minimumRms < 0) return null;
  let energy = 0;
  for (const sample of samples) energy += sample * sample;
  if (Math.sqrt(energy / samples.length) < options.minimumRms) return null;

  const minTau = Math.max(2, Math.floor(sampleRate / options.maxFrequency));
  const maxTau = Math.min(Math.floor(sampleRate / options.minFrequency), Math.floor(samples.length / 2));
  if (maxTau <= minTau) return null;
  const difference = new Float64Array(maxTau + 1);
  for (let tau = 1; tau <= maxTau; tau++) {
    let sum = 0;
    for (let i = 0; i < samples.length - maxTau; i++) {
      const delta = samples[i] - samples[i + tau];
      sum += delta * delta;
    }
    difference[tau] = sum;
  }
  const normalized = new Float64Array(maxTau + 1);
  normalized[0] = 1;
  let running = 0;
  for (let tau = 1; tau <= maxTau; tau++) {
    running += difference[tau];
    normalized[tau] = running === 0 ? 1 : (difference[tau] * tau) / running;
  }
  let tauEstimate = -1;
  for (let tau = minTau; tau <= maxTau; tau++) {
    if (normalized[tau] < options.threshold) {
      while (tau + 1 <= maxTau && normalized[tau + 1] < normalized[tau]) tau++;
      tauEstimate = tau;
      break;
    }
  }
  if (tauEstimate < 0) {
    let best = options.threshold;
    for (let tau = minTau; tau <= maxTau; tau++) if (normalized[tau] < best) { best = normalized[tau]; tauEstimate = tau; }
    if (tauEstimate < 0) return null;
  }
  const left = normalized[Math.max(1, tauEstimate - 1)];
  const center = normalized[tauEstimate];
  const right = normalized[Math.min(maxTau, tauEstimate + 1)];
  const denominator = 2 * (2 * center - right - left);
  const refinedTau = tauEstimate + (denominator === 0 ? 0 : (right - left) / denominator);
  const frequency = sampleRate / refinedTau;
  const confidence = Math.max(0, Math.min(1, 1 - center));
  return Number.isFinite(frequency) ? { frequency, confidence } : null;
}
