// The build supplies roomHTML, resources, policy and revision. Only an
// installed /ar?launch=app visit registers this worker. Never save a
// navigation URL, spoken conversation, API response or third-party asset.
const prefix = 'space-explorer-room-'
const name = prefix + revision
const paths = new Set(Object.keys(resources))

async function prepare() {
  const previous = (await caches.keys()).find(key => key.startsWith(prefix) && key !== name)
  const cache = await caches.open(name)
  const queue = [...paths]
  async function copy() {
    while (queue.length) {
      const path = queue.shift()
      // Reuse the browser's first download. A stale or negatively cached
      // file gets one new key. Never promote an HTML rewrite or mixed build.
      let saved = false
      for (const source of ['previous', 'network', 'retry']) {
        if (source === 'previous' && !previous) continue
        const retry = source === 'retry'
        const response = source === 'previous'
          ? await caches.match(path, {cacheName: previous})
          : await fetch(path + (retry ? '?room=' + revision : ''), {
              cache: retry ? 'reload' : 'force-cache', credentials: 'omit', redirect: 'error',
            })
        if (!response?.ok) continue
        const data = await response.arrayBuffer()
        const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', data))
        if (btoa(String.fromCharCode(...digest)) !== resources[path]) continue
        const headers = new Headers({ 'Content-Type': response.headers.get('Content-Type') })
        await cache.put(path, new Response(data, { headers }))
        saved = true
        break
      }
      if (!saved) throw Error('Incomplete room asset ' + path)
    }
  }
  // Limit decode and disk pressure while the visitor is exploring.
  const results = await Promise.allSettled([copy(), copy(), copy()])
  if (results.some(r => r.status === 'rejected')) {
    await caches.delete(name)
    throw Error('Keeping the previous room')
  }
}

self.addEventListener('install', event => {
  // On a Quest cold start we observed workerStart > 65 s. A JS timeout
  // in openRoom cannot run until then. Let Chromium start the document
  // request immediately and look up assets without starting worker JS.
  // This cache contains only verified, query-free, same-origin files.
  // Chrome sends misses (including new hashes and APIs) to the network.
  const routing = event.addRoutes?.([
    {condition: {requestMode: 'navigate'}, source: 'race-network-and-fetch-handler'},
    {condition: {requestMethod: 'get'}, source: {cacheName: name}},
  ])
  event.waitUntil((async () => {
    await routing
    await prepare()
    // If an old worker is stuck starting, a pending navigation can keep
    // the replacement waiting even though no room has opened yet.
    if (self.registration.active && !(await self.clients.matchAll()).length) {
      await self.skipWaiting()
    }
  })())
})
// Let the previous visit finish before retiring its files.
self.addEventListener('activate', event => event.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith(prefix) && k !== name)
    .map(k => caches.delete(k)))),
))

async function openRoom(request) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 1000)
  try {
    const live = await fetch(request, { signal: controller.signal })
    if (live.ok || live.status === 401 || live.status === 403) return live
  } catch {
    // The installed launch grant is time limited. A stalled network
    // must not keep the local room waiting behind a long TCP timeout.
  } finally {
    clearTimeout(timer)
  }
  return new Response(roomHTML, { headers: {
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Security-Policy': policy,
    'Cache-Control': 'no-store',
  } })
}

self.addEventListener('fetch', event => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return
  if (request.mode === 'navigate') {
    if (url.pathname === '/ar' && url.searchParams.get('launch') === 'app') {
      event.respondWith(openRoom(request))
    }
    return
  }
  if (url.search || !paths.has(url.pathname) || request.headers.has('Range')) return
  event.respondWith(caches.match(url.pathname, {cacheName: name})
    .catch(() => undefined).then(hit => hit ?? fetch(request)))
})
