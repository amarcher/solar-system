import './restoreSharedView'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { initAnalytics } from './utils/analytics'

import Root from './Root.tsx'

// The room view (ar.html) shares code with this file's bundle, so loading that page runs this file
// too. It has its own start-up, and must have no analytics and no second copy of itself.
const root = document.getElementById('root')!
if (root.dataset.page !== 'room') {
  initAnalytics()

  createRoot(root).render(
    <StrictMode>
      <Root />
    </StrictMode>,
  )
}
