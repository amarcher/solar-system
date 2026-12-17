import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { startLaunch } from './launch'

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

void import('./ArApp.tsx').then(async ({ default: ArApp }) => {
  await emulatorReady()
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <ArApp />
    </StrictMode>,
  )
})
