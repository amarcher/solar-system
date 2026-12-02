import { defineConfig } from 'vite'
import { type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import basicSsl from '@vitejs/plugin-basic-ssl'
import { execSync } from 'node:child_process'

// Build-time identifier so we can verify which commit a deployed bundle
// is running. Prefer Vercel's env vars (set automatically on every build);
// fall back to local `git rev-parse` for `npm run dev`/`npm run build`.
function resolveBuildSha(): string {
  if (process.env.VERCEL_GIT_COMMIT_SHA) return process.env.VERCEL_GIT_COMMIT_SHA.slice(0, 7)
  try {
    return execSync('git rev-parse --short HEAD').toString().trim()
  } catch {
    return 'unknown'
  }
}

// The room view at /ar has its own page, ar.html, free of the main site's ads
// and analytics. Vercel maps /ar to it in production (vercel.json); this does
// the same for the local dev and preview servers.
function arPage(): Plugin {
  const serve = (req: { url?: string }, _res: unknown, next: () => void) => {
    if (req.url && /^\/ar\/?(\?|$)/i.test(req.url)) req.url = req.url.replace(/^\/ar\/?/i, '/ar.html')
    next()
  }
  return {
    name: 'ar-page',
    configureServer(server) { server.middlewares.use(serve) },
    configurePreviewServer(server) { server.middlewares.use(serve) },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  // `npm run dev:headset` serves over HTTPS on the local network. A headset
  // only allows mixed reality on a secure page, so plain http://<this-mac> will
  // not do; the certificate is self-signed and the headset asks once to accept it.
  plugins: [react(), arPage(), ...(mode === 'headset' ? [basicSsl()] : [])],
  build: { rollupOptions: { input: { main: 'index.html', ar: 'ar.html' } } },
  define: {
    __BUILD_SHA__: JSON.stringify(resolveBuildSha()),
    __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
  },
}))
