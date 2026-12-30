/* globals SVGOMG_ASSET_INTEGRITY:false, SVGOMG_BUILD_ID:false, SVGOMG_VERSION:false */

import { idbKeyval as storage } from '../utils/storage.js';

const version = SVGOMG_VERSION;
const buildId = SVGOMG_BUILD_ID;
const assetIntegrity = SVGOMG_ASSET_INTEGRITY;
const cachePrefix = 'svgomg-';
const staticCacheName = `${cachePrefix}static-${version}-${buildId}`;
const fontCacheName = `${cachePrefix}fonts`;

function assetUrl(path) {
  return new URL(path === 'index.html' ? './' : path, self.registration.scope);
}

function cacheRequest(url) {
  const cacheUrl = new URL(url);
  cacheUrl.searchParams.set('__svgomg_build', buildId);
  return new Request(cacheUrl.href);
}

async function sha256(response) {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    await response.clone().arrayBuffer(),
  );
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
}

async function cacheVerifiedAssets() {
  const assets = await Promise.all(
    Object.entries(assetIntegrity).map(async ([path, expectedHash]) => {
      const url = assetUrl(path);

      const response = await fetch(url.href, { cache: 'reload' });
      if (response.status !== 200 || response.type === 'opaque') {
        throw new Error(`SVGOMG install asset unavailable: ${path}`);
      }

      if ((await sha256(response)) !== expectedHash) {
        throw new Error(`SVGOMG install asset integrity mismatch: ${path}`);
      }

      return { url, response };
    }),
  );

  const cache = await caches.open(staticCacheName);
  await Promise.all(
    assets.map(({ url, response }) => cache.put(cacheRequest(url), response)),
  );
}

addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const activeVersionPromise = storage.get('active-version');
      await cacheVerifiedAssets();
      const activeVersion = await activeVersionPromise;

      // If it's a major version change, don't skip waiting
      if (
        !activeVersion ||
        activeVersion.split('.')[0] === version.split('.')[0]
      ) {
        self.skipWaiting();
      }
    })(),
  );
});

addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      // remove stale SVGOMG static caches while retaining the font cache
      const cacheNames = await caches.keys();

      await Promise.all(
        cacheNames
          .filter(
            (cacheName) =>
              cacheName.startsWith(`${cachePrefix}static-`) &&
              cacheName !== staticCacheName,
          )
          .map((cacheName) => caches.delete(cacheName)),
      );

      await storage.set('active-version', version);
    })(),
  );
});

async function handleFontRequest(request) {
  const staticCache = await caches.open(staticCacheName);
  const staticResponse = await staticCache.match(cacheRequest(request.url));
  if (staticResponse) return staticResponse;

  const fontCache = await caches.open(fontCacheName);
  const cachedFont = await fontCache.match(request);
  if (cachedFont) return cachedFont;

  const response = await fetch(request);
  await fontCache.put(request, response.clone());
  return response;
}

addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  if (url.pathname.endsWith('.woff2')) {
    event.respondWith(handleFontRequest(event.request));
    return;
  }

  event.respondWith(
    (async () => {
      const cache = await caches.open(staticCacheName);
      const response = await cache.match(cacheRequest(event.request.url));
      return response || fetch(event.request);
    })(),
  );
});
