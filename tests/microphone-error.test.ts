import { describe, expect, it } from "vitest";
import { microphoneErrorMessage } from "../src/audio/microphone-error";

describe("actionable microphone errors", () => {
  it.each([
    ["NotAllowedError", "permission denied"],
    ["NotFoundError", "No microphone"],
    ["NotReadableError", "busy"],
    ["audio-context-unsupported", "does not support"],
  ])("maps %s to an actionable message", (name, message) => {
    const error = new Error(name);
    error.name = name;
    expect(microphoneErrorMessage(error)).toContain(message);
  });
  it("does not expose unexpected error details", () => {
    expect(microphoneErrorMessage(new Error("secret implementation detail"))).not.toContain("secret");
  });
});
