export function microphoneErrorMessage(error: unknown): string {
  const name = error instanceof Error ? error.name : String(error);
  if (name === "NotAllowedError" || name === "SecurityError") return "Microphone permission denied. Allow access in your browser settings.";
  if (name === "NotFoundError" || name === "microphone-unsupported") return "No microphone is available in this browser or device.";
  if (name === "NotReadableError" || name === "AbortError") return "The microphone is busy. Close other apps using it and try again.";
  if (name === "audio-context-unsupported" || name === "NotSupportedError") return "This browser does not support the audio features needed by the tuner.";
  return "Could not start the microphone. Check your device and try again.";
}
