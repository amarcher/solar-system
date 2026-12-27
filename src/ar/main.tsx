import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { startLaunch, failLaunch, note, fromAppShell, showingLaunchLog } from './launch'

// A cached error for the entry script happens before any app code can
// run. Once here, the scene loader below takes over recovery.
document.documentElement.setAttribute('data-room-started', '')
document.getElementById('room-reload')?.remove()

// The room view's own entry, loaded by ar.html. Unlike the main site it starts
// no analytics and shows no ads: it is also the Meta Quest app, where neither is allowed.

/**
 * Development on a desktop: loading the app starts installing the headset
 * emulator, which takes a moment. The page asks once whether mixed reality is
 * supported, so it must not ask before the emulator is in place.
 */
async function emulatorReady() {
  if (!import.meta.env.DEV || window.location.hostname !== 'localhost') return
  for (let waited = 0; navigator.xr == null && waited < 3000; waited += 50) {
    await new Promise((resolve) => setTimeout(resolve, 50))
  }
}

// Before the scene's code is fetched: an installed app's go-ahead to start does not wait for it.
startLaunch()

// A shared scene can open on a phone or desktop without a headset.
// Only substitute the web arrival when both immersive modes are unavailable.
// A slow or inconclusive capability check leaves the room launcher in charge.
async function screenOnly() {
  if (!navigator.xr) return true
  const xr = navigator.xr
  const support = Promise.resolve().then(() => Promise.all([
    xr.isSessionSupported('immersive-ar'),
    xr.isSessionSupported('immersive-vr'),
  ])).then(([ar, vr]) => !ar && !vr, () => false)
  return Promise.race([support, new Promise<boolean>(resolve => setTimeout(() => resolve(false), 800))])
}

async function mount() {
  const ready = emulatorReady()
  if (!fromAppShell && !showingLaunchLog && !('getDigitalGoodsService' in window) &&
      new URLSearchParams(location.search).has('scene')) {
    await ready
    if (await screenOnly()) {
      const { browserDestination } = await import('./browserDestination')
      const destination = browserDestination(location.search)
      if (destination) {
        const { default: BrowserArrival } = await import('./BrowserArrival')
        createRoot(document.getElementById('root')!).render(
          <StrictMode><BrowserArrival destination={destination} /></StrictMode>,
        )
        return
      }
    }
  }
  const { default: ArApp } = await import('./ArApp.tsx')
  await ready
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <ArApp />
    </StrictMode>,
  )
}

void mount().catch(() => {
  // A stale deployment or interrupted download can strand an early
  // session without a renderer. Return to the page and offer a retry.
  note('Could not load the headset scene')
  failLaunch()
  const retry = document.createElement('button')
  retry.textContent = 'Reload Space Explorer'
  retry.onclick = () => location.reload()
  document.getElementById('root')!.replaceChildren(retry)
})
