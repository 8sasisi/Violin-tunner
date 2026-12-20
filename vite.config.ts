import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { defineConfig, type Plugin } from "vite";

function offlineApp(): Plugin {
  return {
    name: "violin-tuner-offline-app",
    apply: "build",
    generateBundle(_options, bundle) {
      const files = Object.keys(bundle)
        .filter((file) => !file.endsWith(".map") && file !== "sw.js")
        .sort();
      const buildHash = createHash("sha256").update("service-worker-cache-schema-2\n");
      for (const file of files) {
        const output = bundle[file];
        buildHash.update(file).update("\0");
        buildHash.update(output.type === "chunk" ? output.code : output.source);
      }
      for (const file of ["icon.svg", "icon-192.png", "icon-512.png"]) {
        buildHash.update(file).update("\0").update(readFileSync(new URL(`./public/${file}`, import.meta.url)));
      }
      const buildId = buildHash.digest("hex").slice(0, 12);
      const cacheName = `violin-tuner-${buildId}`;
      const precacheUrls = [
        "/",
        ...files.map((file) => `/${file}`),
        "/icon.svg",
        "/icon-192.png",
        "/icon-512.png",
      ];
      const source = `
const CACHE_NAME = ${JSON.stringify(cacheName)};
const CACHE_PREFIX = "violin-tuner-";
const PRECACHE_URLS = ${JSON.stringify(precacheUrls)};
const PRECACHE_PATHS = new Set(PRECACHE_URLS.map((path) => new URL(path, self.location.origin).pathname));

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    const oldCaches = keys.filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME);
    const obsoleteCaches = oldCaches.slice(0, -1);
    await Promise.all(obsoleteCaches.map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  const isPrecachedAsset = PRECACHE_PATHS.has(url.pathname);
  if (!isPrecachedAsset && request.mode !== "navigate") return;

  event.respondWith((async () => {
    const currentCache = await caches.open(CACHE_NAME);
    const cached = await currentCache.match(request, { ignoreSearch: true }) || await caches.match(request, { ignoreSearch: true });
    if (cached) return cached;
    try {
      const response = await fetch(request);
      if (isPrecachedAsset && response.ok && response.type === "basic") {
        await currentCache.put(request, response.clone());
      }
      return response;
    } catch (error) {
      if (request.mode === "navigate") {
        const fallback = await caches.match("/") || await caches.match("/index.html");
        if (fallback) return fallback;
      }
      throw error;
    }
  })());
});
`;
      this.emitFile({ type: "asset", fileName: "sw.js", source });
    },
  };
}

export default defineConfig({
  plugins: [offlineApp()],
});
