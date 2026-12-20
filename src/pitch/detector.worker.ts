import { analyseAudioFrame } from "./audio-frame";
import type { YinOptions } from "./yin";

interface DetectorRequest {
  samples: Float32Array;
  sampleRate: number;
  options: YinOptions;
}

interface DetectorResponse {
  frequency: number | null;
  confidence: number;
  rms: number;
  clipped: boolean;
}

const workerScope = self as unknown as {
  onmessage: ((event: MessageEvent<DetectorRequest>) => void) | null;
  postMessage(message: DetectorResponse): void;
};

workerScope.onmessage = ({ data }) => {
  const frame = analyseAudioFrame(data.samples, data.sampleRate, data.options);
  workerScope.postMessage({
    frequency: frame.pitch?.frequency ?? null,
    confidence: frame.pitch?.confidence ?? 0,
    rms: frame.rms,
    clipped: frame.clipped,
  });
};
