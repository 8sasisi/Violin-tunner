import { DEFAULT_YIN_OPTIONS, type PitchCandidate, type YinOptions } from "../pitch/yin";
import { TUNER_CONFIG } from "../config";

export interface MicrophoneFrame {
  pitch: PitchCandidate | null;
  rms: number;
  clipped: boolean;
}

export interface MicrophoneSession {
  setSuspended(suspended: boolean): Promise<void>;
  stop(): Promise<void>;
}

type AudioContextConstructor = new () => AudioContext;

function audioContextConstructor(): AudioContextConstructor | undefined {
  const audioWindow = window as unknown as { AudioContext?: AudioContextConstructor; webkitAudioContext?: AudioContextConstructor };
  return audioWindow.AudioContext ?? audioWindow.webkitAudioContext;
}

export async function startMicrophone(
  onFrame: (frame: MicrophoneFrame) => void,
  onError: (reason: string) => void,
  detectorOptions: YinOptions = DEFAULT_YIN_OPTIONS,
): Promise<MicrophoneSession> {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error("microphone-unsupported");
  const Context = audioContextConstructor();
  if (!Context) throw new Error("audio-context-unsupported");

  let context: AudioContext | undefined;
  let stream: MediaStream | undefined;
  let worker: Worker | undefined;
  let source: MediaStreamAudioSourceNode | undefined;
  let analyser: AnalyserNode | undefined;
  let animationFrame = 0;
  let active = true;
  let released = false;
  let requestPending = false;

  const release = async () => {
    if (released) return;
    released = true;
    active = false;
    cancelAnimationFrame(animationFrame);
    worker?.terminate();
    stream?.getTracks().forEach((track) => {
      try { track.stop(); } catch { /* Continue releasing the remaining audio resources. */ }
    });
    try { source?.disconnect(); } catch { /* The graph may already be disconnected. */ }
    try { analyser?.disconnect(); } catch { /* The graph may already be disconnected. */ }
    if (context && context.state !== "closed") {
      try { await context.close(); } catch { /* Tracks are already stopped if the browser refuses to close. */ }
    }
  };

  try {
    context = new Context();
    // Start both browser-gated APIs synchronously from the explicit click handler.
    const resumeRequest = context.resume();
    const permissionRequest = navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      video: false,
    });
    const [resumeResult, permissionResult] = await Promise.allSettled([resumeRequest, permissionRequest]);
    if (permissionResult.status === "rejected") throw permissionResult.reason;
    stream = permissionResult.value;
    if (resumeResult.status === "rejected") throw resumeResult.reason;
    if (context.state === "suspended") await context.resume();
    source = context.createMediaStreamSource(permissionResult.value);
    analyser = context.createAnalyser();
    analyser.fftSize = TUNER_CONFIG.analysisFrameSize;
    analyser.smoothingTimeConstant = 0;
    source.connect(analyser);
    worker = new Worker(new URL("../pitch/detector.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = ({ data }: MessageEvent<{ frequency: number | null; confidence: number; rms: number; clipped: boolean }>) => {
      requestPending = false;
      if (!active) return;
      onFrame({
        pitch: data.frequency === null ? null : { frequency: data.frequency, confidence: data.confidence },
        rms: data.rms,
        clipped: data.clipped,
      });
    };
    worker.onerror = () => onError("detector-failed");
    const data = new Float32Array(analyser.fftSize);
    let lastAnalysis = 0;
    const tick = (time: number) => {
      if (!active || !analyser || !worker) return;
      if (time - lastAnalysis >= TUNER_CONFIG.analysisIntervalMs && !requestPending) {
        lastAnalysis = time;
        analyser.getFloatTimeDomainData(data);
        const transferable = data.slice();
        requestPending = true;
        worker.postMessage({ samples: transferable, sampleRate: context!.sampleRate, options: detectorOptions }, [transferable.buffer]);
      }
      animationFrame = requestAnimationFrame(tick);
    };
    animationFrame = requestAnimationFrame(tick);

    permissionResult.value.getAudioTracks().forEach((track) => {
      track.addEventListener("ended", () => {
        if (active) onError("microphone-ended");
      });
    });

    return {
      async setSuspended(suspended) {
        if (released || !context || context.state === "closed") return;
        if (suspended && context.state === "running") await context.suspend();
        if (!suspended && context.state === "suspended") await context.resume();
      },
      stop: release,
    };
  } catch (error) {
    await release();
    throw error;
  }
}
