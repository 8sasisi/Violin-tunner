import { describe, expect, it } from "vitest";
import { TuningHysteresis } from "../src/tuner/tuning-state";

describe("in-tune hysteresis", () => {
  it("enters at five cents and stays in until the reading passes seven cents", () => {
    const state = new TuningHysteresis();
    expect(state.update(5)).toBe("in-tune");
    expect(state.update(6)).toBe("in-tune");
    expect(state.update(7)).toBe("in-tune");
    expect(state.update(7.1)).toBe("sharp");
    expect(state.update(-8)).toBe("flat");
  });
  it("resets between listening sessions", () => {
    const state = new TuningHysteresis();
    state.update(0);
    state.reset();
    expect(state.update(6)).toBe("sharp");
  });
});
