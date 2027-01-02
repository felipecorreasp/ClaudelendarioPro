import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { build } from 'vite';

const read = (path) => readFile(new URL('../' + path, import.meta.url));

test('el manifest permite instalación y los PNG coinciden con las medidas declaradas', async () => {
  const manifest = JSON.parse(await read('public/manifest.webmanifest'));
  const html = String(await read('index.html'));
  assert.match(html, /rel="manifest" href="\/manifest\.webmanifest"/);
  assert.match(html, /rel="apple-touch-icon" href="\/icons\/apple-touch-icon\.png"/);
  assert.match(String(await read('src/main.tsx')), /navigator\.serviceWorker\.register\('\/service-worker\.js'\)/);
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.start_url, '/');
  assert.equal(manifest.scope, '/');
  assert(manifest.name && manifest.short_name);
  assert(manifest.icons.some(({ sizes, purpose }) => sizes === '192x192' && purpose === 'any'));
  assert(manifest.icons.some(({ sizes, purpose }) => sizes === '512x512' && purpose === 'any'));
  assert(manifest.icons.some(({ sizes, purpose }) => sizes === '512x512' && purpose === 'maskable'));
  for (const { src, sizes, type } of manifest.icons) {
    assert.equal(type, 'image/png');
    const png = await read('public' + src);
    assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    assert.equal(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, sizes);
  }
  const apple = await read('public/icons/apple-touch-icon.png');
  assert.equal(apple.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  assert.equal(apple.readUInt32BE(16), apple.readUInt32BE(20));
});

test('el service worker compilado precarga PDF, sirve el inicio sin red y respeta las solicitudes externas', async () => {
  const result = await build({ envFile: false, logLevel: 'silent', build: { write: false } });
  const assets = result.output;
  const worker = assets.find(({ fileName }) => fileName === 'service-worker.js');
  const pdfWorker = assets.find(({ fileName }) => /pdf\.worker.*\.mjs$/.test(fileName));
  assert(worker && pdfWorker);
  const origin = 'https://app.invalid';
  const listeners = new Map();
  const cached = new Map();
  const deleted = [];
  let cacheName;
  let claimed = false;
  let fetchCalls = 0;
  runInNewContext(String(worker.source), {
    URL, Response,
    self: {
      registration: { scope: origin + '/' },
      clients: { claim() { claimed = true; } },
      addEventListener(event, handler) { listeners.set(event, handler); },
    },
    caches: {
      async open(name) {
        cacheName = name;
        return {
          async addAll(paths) {
            for (const path of paths) cached.set(new URL(path, origin).href, new Response(`cached ${path}`));
          },
          async match(request) { return cached.get(request.url ?? request)?.clone(); },
        };
      },
      async keys() { return [cacheName, 'claudelendario-app-old', 'cache-ajena']; },
      async delete(key) { deleted.push(key); },
    },
    async fetch() { fetchCalls++; throw new Error('Sin conexión en la prueba'); },
  });
  let response;
  const waitUntil = (value) => { response = value; };
  listeners.get('install')({ waitUntil });
  await response;
  assert.match(cacheName, /^claudelendario-app-[\da-f]{16}$/);
  assert(cached.has(origin + '/manifest.webmanifest'));
  assert(cached.has(origin + '/' + pdfWorker.fileName));
  listeners.get('activate')({ waitUntil });
  await response;
  assert.deepEqual(deleted, ['claudelendario-app-old']);
  assert(claimed);
  const request = (url, mode = 'cors', method = 'GET') => {
    response = undefined;
    listeners.get('fetch')({ request: { url, mode, method }, respondWith: waitUntil });
    return response;
  };
  assert.equal(await (await request(origin + '/', 'navigate')).text(), 'cached index.html');
  assert.equal(await (await request(origin + '/' + pdfWorker.fileName)).text(), 'cached ' + pdfWorker.fileName);
  assert.equal(request('https://api.invalid/events'), undefined);
  assert.equal(request(origin + '/api/events'), undefined);
  assert.equal(request(origin + '/index.html', 'cors', 'POST'), undefined);
  assert.equal(fetchCalls, 1);
});
