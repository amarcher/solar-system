// This must load independently of the hashed Quest entry. An edge cache
// can serve a transient 404 for the new filename immediately after release.
// Leave the document URL (including shared viewpoints) and XR grant alone.
(() => {
  let retried = false
  function recover() {
    if (retried || document.documentElement.hasAttribute('data-room-started')) return
    const entry = document.querySelector('script[type="module"][src^="/assets/ar-"]')
    if (!entry) return
    const url = new URL(entry.src)
    if (url.origin !== location.origin || !/^\/assets\/ar-[\w-]+\.js$/.test(url.pathname)) return
    retried = true
    url.searchParams.set('retry', '1')
    const retry = document.createElement('script')
    retry.type = 'module'
    retry.crossOrigin = 'anonymous'
    retry.src = url.href
    document.head.append(retry)
  }
  // Async loading keeps the normal launch independent of this file. A
  // fast module failure may precede our listener, hence the load check.
  window.addEventListener('error', event => {
    if (event.target instanceof HTMLScriptElement && event.target.matches('script[type="module"][src^="/assets/ar-"]')) recover()
  }, true)
  window.addEventListener('load', recover, {once:true})
})()
