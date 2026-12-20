export const TUNER_CONFIG = {
  referenceA4Hz: 440,
  minReferenceA4Hz: 430,
  maxReferenceA4Hz: 450,
  minimumConfidence: 0.78,
  minimumRms: 0.008,
  yinThreshold: 0.15,
  clippedSampleLevel: 0.99,
  clippedFrameRatio: 0.005,
  analysisIntervalMs: 35,
  analysisFrameSize: 8192,
  inTuneEnterCents: 5,
  inTuneExitCents: 7,
} as const;
