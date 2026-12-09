import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';
import { assertPwaRelease } from './pwa-release-contract.mjs';

const root = new URL('../', import.meta.url);
const source = readFileSync(process.env.COCO_SW_PATH || new URL('sw.js', root), 'utf8');
const version = source.match(/^const CACHE_VERSION="([^"]+)";$/m)?.[1];
const origin = 'https://cocoenforma.com';
assertPwaRelease(source);

function harness() {
  const stores = new Map(), events = new Map(), calls = [];
  let online = true, claims = 0, skips = 0, preloadDisabled = 0;
  const key = request => typeof request === 'string' ? request : request.url;
  const caches = {
    keys: async () => [...stores.keys()],
    delete: async name => stores.delete(name),
    async open(name) {
      if (!stores.has(name)) stores.set(name, new Map());
      const entries = stores.get(name);
      return {
        async put(request, response) { entries.set(key(request), response.clone()); },
        async match(request, options = {}) {
          const target = key(request);
          if (!options.ignoreSearch) return entries.get(target)?.clone();
          const match = [...entries].find(([url]) => url.split('?')[0] === target.split('?')[0]);
          return match?.[1].clone();
        }
      };
    },
    async match(request, options) {
      for (const name of stores.keys()) {
        const found = await (await this.open(name)).match(request, options);
        if (found) return found;
      }
    }
  };
  const self = {
    location: { origin },
    registration: { scope: origin + '/', navigationPreload: { disable: async () => { preloadDisabled++; } } },
    clients: { claim: async () => { claims++; } },
    skipWaiting: async () => { skips++; },
    addEventListener: (name, handler) => events.set(name, handler)
  };
  async function fetch(request, options) {
    calls.push({ url: key(request), options });
    if (!online) throw new Error('offline');
    const url = new URL(key(request));
    const contentType = /\.m?js$/.test(url.pathname) ? 'application/javascript' : 'text/html';
    return new Response('fresh:' + url.pathname, { headers: { 'Content-Type': contentType } });
  }
  vm.runInNewContext(source, { self, caches, fetch, Request, Response, Headers, URL, AbortController, setTimeout, clearTimeout, console });
  return {
    caches, stores, calls,
    setOnline(value) { online = value; },
    counts: () => ({ claims, skips, preloadDisabled }),
    async lifecycle(name) {
      const waits = [];
      events.get(name)({ waitUntil: promise => waits.push(promise) });
      await Promise.all(waits);
    },
    async request(path, destination = 'document') {
      let response;
      const waits = [], request = { url: origin + path, method: 'GET', destination, mode: destination === 'document' ? 'navigate' : 'cors' };
      events.get('fetch')({ request, preloadResponse: Promise.resolve(new Response('stale-preload')), respondWith: value => { response = value; }, waitUntil: value => waits.push(value) });
      const result = await response;
      await Promise.all(waits);
      return result;
    }
  };
}

test('install activates a new cache, then removes only older Coco caches', async () => {
  const h = harness();
  await (await h.caches.open('coco-en-forma-legacy')).put(origin + '/index.html', new Response('old'));
  await (await h.caches.open('another-application')).put(origin + '/unrelated', new Response('keep'));
  await h.lifecycle('install');
  assert.equal(h.counts().skips, 1);
  await h.lifecycle('activate');
  assert.deepEqual(new Set(await h.caches.keys()), new Set([version, 'another-application']));
  assert.equal(h.counts().claims, 1);
  assert.equal(h.counts().preloadDisabled, 1);
  assert.equal(await (await h.caches.match(origin + '/unrelated')).text(), 'keep');
});

test('online navigation replaces the cached shell and ignores a stale preload', async () => {
  const h = harness(), cache = await h.caches.open(version);
  await cache.put(origin + '/index.html', new Response('old shell'));
  assert.equal(await (await h.request('/')).text(), 'fresh:/');
  assert.equal(await (await cache.match(origin + '/index.html')).text(), 'fresh:/');
  assert.equal(h.calls.at(-1).options.cache, 'no-cache');
  h.setOnline(false);
  assert.equal(await (await h.request('/')).text(), 'fresh:/');
});

test('a connection loss during install preserves the existing offline core', async () => {
  const h = harness(), previous = await h.caches.open('coco-en-forma-legacy');
  await previous.put(origin + '/index.html', new Response('saved offline home'));
  await previous.put(origin + '/coco-bank-private-v1.js', new Response('saved offline script'));
  h.setOnline(false);
  await h.lifecycle('install');
  await h.lifecycle('activate');
  assert.equal(await (await h.request('/')).text(), 'saved offline home');
  assert.equal(await (await h.request('/coco-bank-private-v1.js', 'script')).text(), 'saved offline script');
  assert.ok(!(await h.caches.keys()).includes('coco-en-forma-legacy'));
});

test('ordinary JS, CSS and special patched JS are fresh online and available offline', async () => {
  const h = harness(), cache = await h.caches.open(version);
  for (const [path, destination] of [['/coco-v144-core.js', 'script'], ['/coco-v144-professional.css', 'style'], ['/coco-bank-private-v1.js', 'script']]) {
    await cache.put(origin + path, new Response('old resource'));
    assert.equal(await (await h.request(path, destination)).text(), 'fresh:' + path);
    assert.equal(h.calls.at(-1).options.cache, 'no-cache');
    h.setOnline(false);
    assert.equal(await (await h.request(path, destination)).text(), 'fresh:' + path);
    h.setOnline(true);
  }
});

test('offline scripts without a saved copy never receive the home page', async () => {
  const h = harness();
  await (await h.caches.open(version)).put(origin + '/index.html', new Response('home'));
  h.setOnline(false);
  const response = await h.request('/uncached-module.mjs', 'script');
  assert.equal(response.status, 503);
  assert.notEqual(await response.text(), 'home');
});

test('image caching remains fast while refreshing its stored copy', async () => {
  const h = harness(), cache = await h.caches.open(version);
  await cache.put(origin + '/poster.webp', new Response('saved image'));
  assert.equal(await (await h.request('/poster.webp', 'image')).text(), 'saved image');
  assert.equal(await (await cache.match(origin + '/poster.webp')).text(), 'fresh:/poster.webp');
});

function pageHarness(code, inline) {
  const windowEvents = new Map(), documentEvents = new Map(), swEvents = new Map();
  const add = events => (name, handler) => { if (!events.has(name)) events.set(name, []); events.get(name).push(handler); };
  let now = 100000, updates = 0, reloads = 0, button;
  const waiting = { state: 'installed', postMessage: message => { assert.equal(message.type, 'SKIP_WAITING'); } };
  const registration = { waiting, update: async () => { updates++; }, addEventListener() {} };
  const document = {
    baseURI: origin + '/', readyState: 'complete', visibilityState: 'visible',
    querySelector: () => button,
    createElement: () => ({}),
    getElementById: () => null,
    body: { appendChild: node => { button = node; } },
    addEventListener: add(documentEvents)
  };
  const serviceWorker = {
    controller: {}, addEventListener: add(swEvents), getRegistration: async () => registration,
    register: async (url, options) => {
      assert.match(url, /20261209-cache-v1/);
      assert.equal(options.updateViaCache, 'none');
      return registration;
    }
  };
  const location = { protocol: 'https:', reload: () => { reloads++; } };
  const navigator = { serviceWorker, onLine: true };
  const window = { document, navigator, location, addEventListener: add(windowEvents), dispatchEvent() {}, matchMedia: () => ({ matches: false }) };
  vm.runInNewContext(code, { window, document, navigator, location, URL, Date: { now: () => now }, Boolean, CustomEvent: class {} });
  if (inline) for (const fn of windowEvents.get('load') || []) fn();
  return {
    document, navigator,
    async flush() { for (let i = 0; i < 4; i++) await Promise.resolve(); },
    advance() { now += 31000; },
    emitDocument(name) { for (const fn of documentEvents.get(name) || []) fn(); },
    emitWindow(name) { for (const fn of windowEvents.get(name) || []) fn({ persisted: false }); },
    controlChange() { waiting.state = 'activated'; for (const fn of swEvents.get('controllerchange') || []) fn(); },
    clickUpdate() { button.onclick(); },
    counts: () => ({ updates, reloads })
  };
}

for (const inline of [false, true]) {
  test((inline ? 'inline' : 'manager') + ' registration checks on return, but never forces an active screen to reload', async () => {
    let code = readFileSync(new URL(inline ? 'index.html' : 'coco-v152-pwa.js', root), 'utf8');
    if (inline) code = code.slice(code.indexOf('function registerPwa()'), code.indexOf('window.CocoRotationV134')) + '\nregisterPwa();';
    const h = pageHarness(code, inline);
    await h.flush();
    assert.equal(h.counts().updates, 1);
    h.controlChange();
    assert.equal(h.counts().reloads, 0);
    h.advance(); h.document.visibilityState = 'hidden'; h.emitDocument('visibilitychange'); await h.flush();
    assert.equal(h.counts().updates, 1);
    h.document.visibilityState = 'visible'; h.emitDocument('visibilitychange'); await h.flush();
    assert.equal(h.counts().updates, 2);
    h.advance(); h.emitWindow('online'); await h.flush();
    assert.equal(h.counts().updates, 3);
    h.clickUpdate();
    assert.equal(h.counts().reloads, 1);
  });
}
