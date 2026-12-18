import {GET as astronomyNews} from './api/astronomy-news'
import type {IncomingMessage,ServerResponse} from 'node:http'
import { defineConfig } from 'vite'
import { type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import basicSsl from '@vitejs/plugin-basic-ssl'
import { cp, copyFile } from 'node:fs/promises'
import { resolve } from 'node:path'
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

// Controller input waits for the layout JSON before it can dispatch a
// trigger press. Keep the registry, models and license on the app origin.
// Copy at build time so only the connected controller's assets are fetched.
function xrProfiles(): Plugin {
  const source = 'node_modules/@webxr-input-profiles/assets'
  return {
    name: 'xr-input-profiles',
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        if (req.url?.startsWith('/xr-input/')) {
          const file = req.url.slice('/xr-input/'.length).split('?')[0]
          if (file === 'LICENSE.md') req.url = '/' + source + '/LICENSE.md'
          else if (/^(?:profilesList\.json|[\w-]+\/(?:profile\.json|(?:left|right|none)\.glb))$/.test(file))
            req.url = '/' + source + '/dist/profiles/' + file
        }
        next()
      })
    },
    async writeBundle({ dir }) {
      if (!dir) throw new Error('Missing output directory for WebXR profiles')
      const dest = resolve(dir, 'xr-input')
      await cp(resolve(source, 'dist/profiles'), dest, { recursive: true })
      await copyFile(resolve(source, 'LICENSE.md'), resolve(dest, 'LICENSE.md'))
    },
  }
}

function newsApi():Plugin {
  const serve=async (req:IncomingMessage,res:ServerResponse,next:()=>void)=>{
    if(req.url!=='/api/astronomy-news')return next();
    const r=await astronomyNews();
    res.writeHead(r.status,Object.fromEntries(r.headers.entries()));
    res.end(await r.text());
  };
  return {name:'astronomy-news',configureServer(server){server.middlewares.use(serve)},configurePreviewServer(server){server.middlewares.use(serve)}};
}
// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  // `npm run dev:headset` serves over HTTPS on the local network. A headset
  // only allows mixed reality on a secure page, so plain http://<this-mac> will
  // not do; the certificate is self-signed and the headset asks once to accept it.
  // Both ElevenLabs audio paths import this helper by relative name.
  resolve: {
    alias: [{ find: /^\.\/addLibsamplerateModule\.js$/, replacement: resolve('src/voice/localResampler.ts') }],
  },
  // Prebundling resolves the SDK's relative imports before the alias runs.
  // Use the same local input and output converter in dev and production.
  optimizeDeps: { exclude: ['@elevenlabs/client'] },
  plugins: [react(), arPage(), xrProfiles(), newsApi(), ...(mode === 'headset' ? [basicSsl()] : [])],
  // The early XR launcher loads ArApp dynamically. Keep the main entry's
  // root mount and analytics out of the resulting shared dependencies.
  build: { rollupOptions: { preserveEntrySignatures: 'strict', input: { main: 'index.html', ar: 'ar.html' } } },
  define: {
    __BUILD_SHA__: JSON.stringify(resolveBuildSha()),
    __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
  },
}))
