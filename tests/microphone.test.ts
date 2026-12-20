import { afterEach, describe, expect, it, vi } from "vitest";
import { startMicrophone } from "../src/audio/microphone";

function setupMicrophone(permission: "granted" | "denied" = "granted") {
  const track = { stop: vi.fn(), addEventListener: vi.fn() };
  const stream = { getTracks: () => [track], getAudioTracks: () => [track] };
  const source = { connect: vi.fn(), disconnect: vi.fn() };
  const analyser = {
    fftSize: 0,
    smoothingTimeConstant: 0,
    getFloatTimeDomainData: vi.fn((samples: Float32Array) => samples.fill(0)),
    disconnect: vi.fn(),
  };
  const context = {
    state: "running",
    sampleRate: 44100,
    resume: vi.fn(async () => undefined),
    suspend: vi.fn(async () => { context.state = "suspended"; }),
    close: vi.fn(async () => { context.state = "closed"; }),
    createMediaStreamSource: vi.fn(() => source),
    createAnalyser: vi.fn(() => analyser),
  };
  const worker = { onmessage: null, onerror: null, postMessage: vi.fn(), terminate: vi.fn() };
  class FakeAudioContext { constructor() { return context as unknown as FakeAudioContext; } }
  class FakeWorker { constructor() { return worker as unknown as FakeWorker; } }
  const getUserMedia = vi.fn(async () => {
    if (permission === "denied") throw new DOMException("Denied", "NotAllowedError");
    return stream;
  });
  vi.stubGlobal("window", { AudioContext: FakeAudioContext });
  vi.stubGlobal("navigator", { mediaDevices: { getUserMedia } });
  vi.stubGlobal("Worker", FakeWorker);
  vi.stubGlobal("requestAnimationFrame", vi.fn(() => 1));
  vi.stubGlobal("cancelAnimationFrame", vi.fn());
  return { track, source, analyser, context, worker, getUserMedia };
}

afterEach(() => vi.unstubAllGlobals());

describe("microphone lifecycle", () => {
  it("requests audio without video and releases every resource on repeated stop", async () => {
    const fakes = setupMicrophone();
    const session = await startMicrophone(vi.fn(), vi.fn());
    expect(fakes.getUserMedia).toHaveBeenCalledWith({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      video: false,
    });
    expect(fakes.analyser.fftSize).toBe(8192);
    await session.stop();
    await session.stop();
    expect(fakes.track.stop).toHaveBeenCalledTimes(1);
    expect(fakes.source.disconnect).toHaveBeenCalledTimes(1);
    expect(fakes.analyser.disconnect).toHaveBeenCalledTimes(1);
    expect(fakes.worker.terminate).toHaveBeenCalledTimes(1);
    expect(fakes.context.close).toHaveBeenCalledTimes(1);
  });

  it("suspends and resumes audio when the document is hidden or visible", async () => {
    const fakes = setupMicrophone();
    const session = await startMicrophone(vi.fn(), vi.fn());
    await session.setSuspended(true);
    await session.setSuspended(false);
    expect(fakes.context.suspend).toHaveBeenCalledOnce();
    expect(fakes.context.resume).toHaveBeenCalledTimes(2);
    await session.stop();
  });

  it("propagates permission denial for the UI to explain", async () => {
    const fakes = setupMicrophone("denied");
    await expect(startMicrophone(vi.fn(), vi.fn())).rejects.toMatchObject({ name: "NotAllowedError" });
    expect(fakes.getUserMedia).toHaveBeenCalledOnce();
    expect(fakes.context.close).toHaveBeenCalledOnce();
  });

  it("reports missing microphone APIs without creating audio resources", async () => {
    vi.stubGlobal("navigator", {});
    vi.stubGlobal("window", {});
    await expect(startMicrophone(vi.fn(), vi.fn())).rejects.toThrow("microphone-unsupported");
  });
});
