import { startMicrophone, type MicrophoneSession } from "./audio/microphone";
import { microphoneErrorMessage } from "./audio/microphone-error";
import { VIOLIN_STANDARD } from "./instruments/violin-standard";
import { frequencyToNote, noteToFrequency } from "./music/note-math";
import { TuningHysteresis } from "./tuner/tuning-state";
import { presentTuningReading } from "./tuner/presentation";
import { TUNER_CONFIG } from "./config";
import "./style.css";
import "./readout.css";
import "./accessibility.css";

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    void navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
      // Tuning remains available if a deployment blocks service workers.
    });
  });
}

const root = document.querySelector<HTMLElement>("#app");
if (!root) throw new Error("Application root was not found.");

root.innerHTML = `
  <header class="topbar"><a class="brand" href="/" aria-label="Violin Tuner home"><span class="brand-mark" aria-hidden="true">V</span> VIOLIN TUNER</a><span class="profile-label">STANDARD</span></header>
  <section class="tuner" aria-labelledby="title">
    <h1 id="title">Violin tuner</h1>
    <section class="readout" aria-label="Live pitch reading">
      <div id="note" class="note" aria-live="polite">—</div>
      <div id="frequency" class="frequency">Play a note to begin</div>
      <div id="target" class="target">Target —</div>
      <div id="status" class="status" role="status"><span class="status-dot"></span><span id="status-text">Ready when you are</span></div>
      <div class="meter" role="group" aria-label="Tuning meter. Flat is left, in tune is centered, sharp is right.">
        <div class="meter-labels"><span>FLAT</span><span>IN TUNE</span><span>SHARP</span></div>
        <div class="meter-track"><span class="zone zone-left"></span><span class="zone zone-center"></span><span class="zone zone-right"></span><span id="needle" class="needle"></span></div>
        <div id="cents" class="cents">— <small>cents</small></div>
      </div>
    </section>
    <button id="toggle" class="listen-button" type="button"><span class="mic-icon" aria-hidden="true">◉</span><span>Start listening</span></button>
    <div class="calibration"><label for="reference">A4 reference</label><div class="reference-control"><input id="reference" type="range" min="${TUNER_CONFIG.minReferenceA4Hz}" max="${TUNER_CONFIG.maxReferenceA4Hz}" value="${TUNER_CONFIG.referenceA4Hz}" step="1" /><output id="reference-value" for="reference">${TUNER_CONFIG.referenceA4Hz} <small>Hz</small></output></div></div>
    <div class="strings" aria-label="Standard violin strings">${VIOLIN_STANDARD.strings.map((s) => `<span class="string-chip"><b>${s.label}</b><small data-midi="${s.midi}">${Math.round(noteToFrequency(s.midi))} Hz</small></span>`).join("")}</div>
    <p class="privacy-note"><b>Safe with Tuner</b></p>
  </section>
`;

const $ = <T extends HTMLElement>(selector: string) => root!.querySelector<T>(selector)!;
const button = $("#toggle") as HTMLButtonElement;
const noteEl = $("#note");
const frequencyEl = $("#frequency");
const targetEl = $("#target");
const statusEl = $("#status-text");
const centsEl = $("#cents");
const needle = $("#needle");
const reference = $("#reference") as HTMLInputElement;
const referenceValue = $("#reference-value") as HTMLOutputElement;
let session: MicrophoneSession | undefined;
let busy = false;
let pageAvailable = true;
let pitchHistory: number[] = [];
const tuningState = new TuningHysteresis();

function setState(message: string, state: string) {
  statusEl.textContent = message;
  $("#status").setAttribute("data-state", state);
}

function clearReading(message = "Play a note to begin") {
  noteEl.textContent = "—";
  frequencyEl.textContent = message;
  targetEl.textContent = "Target —";
  centsEl.innerHTML = '— <small>cents</small>';
  needle.style.left = "50%";
}

async function stop() {
  const old = session;
  session = undefined;
  if (old) await old.stop();
  pitchHistory = [];
  tuningState.reset();
  button.disabled = false;
  button.innerHTML = '<span class="mic-icon" aria-hidden="true">◉</span><span>Start listening</span>';
  setState("Listening stopped", "stopped");
  clearReading("Listening stopped");
}

button.addEventListener("click", async () => {
  if (busy) return;
  if (session) { await stop(); return; }
  busy = true;
  button.disabled = true;
  setState("Waiting for microphone access", "requesting");
  clearReading("Waiting for microphone access");
  try {
    const created = await startMicrophone(({ pitch: candidate, rms, clipped }) => {
      if (!session) return;
      if (clipped) {
        pitchHistory = [];
        tuningState.reset();
        clearReading("Signal is clipping. Lower input level or move back.");
        setState("Signal too loud", "clipped");
        return;
      }
      if (!candidate || candidate.confidence < TUNER_CONFIG.minimumConfidence) {
        pitchHistory = [];
        tuningState.reset();
        clearReading(rms < TUNER_CONFIG.minimumRms ? "Play a string / signal too quiet" : "Hold a steady note");
        setState(rms < TUNER_CONFIG.minimumRms ? "Signal too quiet" : "No stable pitch", rms < TUNER_CONFIG.minimumRms ? "quiet" : "unstable");
        return;
      }
      pitchHistory.push(candidate.frequency);
      if (pitchHistory.length > 5) pitchHistory.shift();
      if (pitchHistory.length < 3) { setState("Listening for a steady note", "listening"); return; }
      const sorted = [...pitchHistory].sort((a, b) => a - b);
      const measured = sorted[Math.floor(sorted.length / 2)];
      const a4 = Number(reference.value);
      const reading = frequencyToNote(measured, a4);
      if (reading.midi < VIOLIN_STANDARD.minMidi || reading.midi > VIOLIN_STANDARD.maxMidi) {
        tuningState.reset();
        setState("Outside violin range", "unstable");
        clearReading("Play a note within the violin range");
        return;
      }
      const state = tuningState.update(reading.cents);
      const presentation = presentTuningReading(reading, measured, state);
      noteEl.textContent = presentation.note;
      frequencyEl.textContent = presentation.measuredFrequency;
      targetEl.textContent = presentation.targetFrequency;
      centsEl.innerHTML = `${presentation.cents} <small>cents</small>`;
      needle.style.left = `${50 + Math.max(-45, Math.min(45, reading.cents * 1.3))}%`;
      setState(presentation.status, presentation.state);
    }, (reason) => {
      const message = reason === "microphone-ended"
        ? "Microphone disconnected. Check the device and start again."
        : "Pitch analysis stopped unexpectedly. Start listening again.";
      const failedSession = session;
      session = undefined;
      void failedSession?.stop();
      button.innerHTML = '<span class="mic-icon" aria-hidden="true">◉</span><span>Start listening</span>';
      button.disabled = false;
      setState(message, "error");
      clearReading("Microphone unavailable");
    }, {
      minFrequency: VIOLIN_STANDARD.detectionRangeHz.min,
      maxFrequency: VIOLIN_STANDARD.detectionRangeHz.max,
      threshold: TUNER_CONFIG.yinThreshold,
      minimumRms: TUNER_CONFIG.minimumRms,
    });
    if (!pageAvailable) {
      await created.stop();
      return;
    }
    session = created;
    button.innerHTML = '<span class="stop-icon" aria-hidden="true">■</span><span>Stop listening</span>';
    button.disabled = false;
    setState("Listening", "listening");
  } catch (error) {
    setState(microphoneErrorMessage(error), "error");
    clearReading("Microphone unavailable");
    button.disabled = false;
  } finally {
    busy = false;
  }
});

reference.addEventListener("input", () => {
  pitchHistory = [];
  tuningState.reset();
  referenceValue.innerHTML = `${reference.value} <small>Hz</small>`;
  root!.querySelectorAll<HTMLElement>(".string-chip small[data-midi]").forEach((label) => {
    label.textContent = `${Math.round(noteToFrequency(Number(label.dataset.midi), Number(reference.value)))} Hz`;
  });
});
window.addEventListener("pagehide", () => { pageAvailable = false; void stop(); });
window.addEventListener("pageshow", () => { pageAvailable = true; });
document.addEventListener("visibilitychange", () => {
  if (session) void session.setSuspended(document.hidden).catch(() => {
    setState("Audio paused. Start listening again if needed.", "error");
  });
});
