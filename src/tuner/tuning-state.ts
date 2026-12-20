import { TUNER_CONFIG } from "../config";

export class TuningHysteresis {
  #inTune = false;

  constructor(
    private readonly enterCents = TUNER_CONFIG.inTuneEnterCents,
    private readonly exitCents = TUNER_CONFIG.inTuneExitCents,
  ) {}

  update(cents: number): "in-tune" | "flat" | "sharp" {
    if (!Number.isFinite(cents)) return this.#inTune ? "in-tune" : "sharp";
    const absolute = Math.abs(cents);
    if (this.#inTune ? absolute > this.exitCents : absolute <= this.enterCents) this.#inTune = !this.#inTune;
    if (this.#inTune) return "in-tune";
    return cents < 0 ? "flat" : "sharp";
  }

  reset(): void {
    this.#inTune = false;
  }
}
