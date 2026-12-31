// The production build prepends the content-versioned manifest.
const scope = self.registration.scope;
const prefix = 'ronger:' + scope + ':';
const core = prefix + manifest.version;
const pack = core + ':courses';
const url = path => new URL(path, scope).href;
const mainFiles = new Set(manifest.shell.map(url));
const courses = new Set(manifest.extra.map(url));

async function download(cache, href) {
  // Vite filenames are content-addressed. Reuse the browser's cold-start
  // downloads, but always refresh mutable filenames when installing a version.
  const hashed = href.startsWith(url('assets/')) && /-[a-zA-Z0-9_-]{8}\.(js|css)$/.test(href);
  const response = await fetch(href, { cache: hashed ? 'force-cache' : 'reload' });
  if (!response.ok || response.redirected ||
      (!href.endsWith('.html') && response.headers.get('content-type')?.includes('text/html'))) {
    throw new Error('Invalid offline file');
  }
  await cache.put(href, response);
}
self.addEventListener('install', event => {
  event.waitUntil(caches.open(core).then(cache =>
    Promise.all([...mainFiles].map(href => download(cache, href)))));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(k => k.startsWith(prefix) && k !== core && k !== pack).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

async function serve(request, href) {
  const hit = await caches.match(href, { cacheName: mainFiles.has(href) ? core : pack }).catch(() => null);
  if (!hit) return fetch(request);
  const range = request.headers.get('Range');
  if (!range) return hit;
  // Mobile media players request byte ranges even for short AAC clips.
  const parts = /^bytes=(\d*)-(\d*)$/.exec(range);
  if (!parts) return hit;
  const body = await hit.arrayBuffer();
  const size = body.byteLength;
  const start = parts[1] ? Number(parts[1]) : Math.max(0, size - Number(parts[2]));
  const end = parts[1] && parts[2] ? Math.min(size - 1, Number(parts[2])) : size - 1;
  if (start > end) return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + size } });
  return new Response(body.slice(start, end + 1), { status: 206, headers: {
    'Content-Type': hit.headers.get('content-type') || 'application/octet-stream',
    'Content-Length': String(end - start + 1),
    'Content-Range': 'bytes ' + start + '-' + end + '/' + size,
    'Accept-Ranges': 'bytes',
  } });
}
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || !req.url.startsWith(scope)) return;
  let href = req.url;
  if (req.mode === 'navigate' && [scope, url('index.html')].includes(href.split('?')[0])) href = url('index.html');
  if (mainFiles.has(href) || courses.has(href)) event.respondWith(serve(req, href));
});

const ports = new Set();
const sizes = new Map(manifest.extra.map((path,i)=>[url(path),manifest.sizes[i]]));
const status = {
  done: 0, total: courses.size, bytes: manifest.bytes, remainingBytes: manifest.bytes,
  busy: false, error: null, paused: false, shellReady: false,
};
let pausing = false;
function broadcast() {
  for (const port of ports) port.postMessage({...status,pausing});
}

async function missing(cache, expected) {
  const existing = new Set((await cache.keys()).map(r=>r.url));
  return [...expected].filter(href=>!existing.has(href));
}

async function update(action) {
  if (status.busy) {
    if (action === 'pause') pausing = true;
    return broadcast();
  }
  status.busy = true;
  status.error = null;
  const downloading = action === 'download';

  try {
    if (action === 'remove') await caches.delete(pack);
    const shell = await caches.open(core);
    const gaps = await missing(shell,mainFiles);
    status.shellReady = !gaps.length;
    const cache = await caches.open(pack);
    const remaining = await missing(cache,courses);
    status.done = courses.size - remaining.length;
    status.remainingBytes = remaining.reduce((n,href)=>n+sizes.get(href),0);
    status.paused = !downloading && status.done > 0 && remaining.length > 0;
    if (!downloading) return;
    broadcast();
    // Drain in-flight writes on pause. Aborting during cache.put can leave ambiguous progress.
    // Repair the startup cache first. Never roll back completed files on interruption.
    for (const href of gaps) {
      if (pausing) return;
      await download(shell,href);
    }
    status.shellReady = true;
    let failure;
    await Promise.all(Array.from({length:6},async ()=>{
      while (!pausing && !failure && remaining.length) {
        const href = remaining.pop();
        try {
          await download(cache,href);
          status.remainingBytes -= sizes.get(href);
          if (++status.done % 20 === 0) broadcast();
        } catch (error) { failure ??= error; }
      }
    }));
    if (failure) throw failure;
  } catch (error) {
    if (!pausing) {
      status.error = error.name === 'QuotaExceededError' ? 'quota' :
        error.name === 'SecurityError' ? 'permission' : 'failed';
    }
  } finally {
    if (pausing) status.paused = status.done < courses.size || !status.shellReady;
    pausing = false;
    status.busy = false;
    broadcast();
  }
}

self.addEventListener('message', event => {
  if (!event.source?.url.startsWith(scope)) return;
  if (event.data === 'activate-update') return event.waitUntil(self.skipWaiting());
  if (event.ports[0]) {
    const port = event.ports[0];
    ports.add(port);
    port.onmessage = () => ports.delete(port);
  }
  if (['connect','download','pause','remove'].includes(event.data)) event.waitUntil(update(event.data));
});
