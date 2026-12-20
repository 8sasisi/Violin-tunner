# Violin Tuner

A practical string-instrument tuner, beginning with standard violin tuning.

A lightweight browser tuner for standard violin strings. Microphone audio is processed locally and is never recorded, uploaded, or persisted. No account or server is required. Microphone access works on localhost and on deployed HTTPS pages.

The production build includes a web app manifest, 192 px and 512 px icons, and a generated service worker. It precaches the complete built app—including the pitch worker—so the tuner can reopen and run offline after its first successful load. Live tuning itself never depends on network access.

## Run

```sh
npm install
npm run dev
```

To check the installable production PWA locally:

```sh
npm run build
npm run preview -- --host 127.0.0.1
```

Open the preview URL in a browser on localhost. Use the browser's Install app option to install it. Service workers require HTTPS on a deployed site; localhost is allowed for local checks.

Builds require Node.js `^20.19.0 || >=22.12.0`, matching the Vite runtime requirement. Deploy the contents of `dist/` to the site root over HTTPS. Keep `sw.js` same-origin and serve it as JavaScript; do not rewrite it to the app HTML page.

For production hosting, configure `index.html` and `sw.js` to revalidate instead of serving stale copies. Keep hashed files under `assets/` cacheable. Add host response headers for `Permissions-Policy: microphone=(self), camera=()`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and `Referrer-Policy: no-referrer`; exact configuration syntax depends on the hosting provider. CSP should be checked against the host and browser before enforcing because the live meter updates its needle from JavaScript.

## Validate

```sh
npm test
npm run typecheck
npm run build
```

## Design

- `src/music/note-math.ts` contains pure equal-temperament math. MIDI-style note 69 is A4; octave numbering follows the conventional MIDI convention (C4 is 60).
- `src/instruments/` contains data-driven tuning profiles, including MIDI range and the detector's min/max Hz. Add another instrument by adding profile data that implements `InstrumentProfile`; the generic YIN detector does not depend on instrument names.
- `src/pitch/yin.ts` estimates periodicity with YIN's difference and cumulative mean normalized difference functions, then refines the period parabolically. Confidence is `1 - CMND(period)` and frames below 0.78 confidence are hidden. RMS below 0.008 is treated as quiet.
- `src/audio/microphone.ts` owns microphone and Web Audio lifetimes. An `AnalyserNode` samples audio around 28 times per second and transfers frames to a Web Worker so the detector does not occupy the UI thread. It never connects microphone audio to output. This lightweight path keeps DSP off the UI thread without requiring an AudioWorklet.
- `src/pitch/audio-frame.ts` reports RMS and clipping. Sustained clipping is surfaced as a textual status rather than a pitch.
- `src/tuner/tuning-state.ts` applies ±5-cent entry and ±7-cent exit hysteresis. `src/main.ts` applies a five-frame median smoother.
- `src/config.ts` documents the configurable confidence, YIN threshold, quiet, clipping, sample interval/frame size, A4 calibration range, and in-tune thresholds.
- `vite.config.ts` emits a versioned service worker that precaches the full build and removes older caches while retaining one previous build for already-open tabs. `src/main.ts` registers it in production builds only.

## Limitations and manual checks

Browser microphone and audio behavior varies with device, browser, room noise, vibrato, and bow attack. The automated tests use generated tones and do not establish real-violin accuracy. Run the documented protocol in `MANUAL_TEST_CHECKLIST.md` on a real device before relying on the ≤5-cent controlled real-violin target. Production deployment must use HTTPS.
