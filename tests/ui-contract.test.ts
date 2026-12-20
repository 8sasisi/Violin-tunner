import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const main = readFileSync(new URL("../src/main.ts", import.meta.url), "utf8");
const styles = readFileSync(new URL("../src/style.css", import.meta.url), "utf8");
const microphone = readFileSync(new URL("../src/audio/microphone.ts", import.meta.url), "utf8");
const viteConfig = readFileSync(new URL("../vite.config.ts", import.meta.url), "utf8");
const manifest = readFileSync(new URL("../manifest.webmanifest", import.meta.url), "utf8");

describe("UI accessibility and responsive contract", () => {
  it("uses a native button, labelled calibration, and live status/readout semantics", () => {
    expect(main).toContain('id="toggle" class="listen-button" type="button"');
    expect(main).toContain('<label for="reference">');
    expect(main).toContain('id="status" class="status" role="status"');
    expect(main).toContain('class="note" aria-live="polite"');
  });
  it("provides mobile layout, visible keyboard focus, and reduced-motion handling", () => {
    expect(styles).toContain("min-width: 320px");
    expect(styles).toContain("@media (max-width: 360px)");
    expect(styles).toContain("grid-template-columns: repeat(4, minmax(0, 1fr))");
    expect(styles).toContain(":focus-visible");
    expect(styles).toContain("prefers-reduced-motion: reduce");
  });
  it("requests only microphone audio and does not upload, record, or persist it", () => {
    expect(microphone).toContain("getUserMedia");
    expect(microphone).toContain("video: false");
    expect(microphone).not.toMatch(/fetch\s*\(|XMLHttpRequest|WebSocket|MediaRecorder|localStorage|sessionStorage/);
  });
  it("builds and registers a complete installable offline PWA shell", () => {
    expect(manifest).toContain('"sizes": "192x192"');
    expect(manifest).toContain('"sizes": "512x512"');
    expect(viteConfig).toContain('cache.addAll(PRECACHE_URLS)');
    expect(viteConfig).toContain('files.map((file) => `/${file}`)');
    expect(viteConfig).toContain('if (!isPrecachedAsset && request.mode !== "navigate") return;');
    expect(main).toContain('navigator.serviceWorker.register("/sw.js"');
  });
});
