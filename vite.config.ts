import {GET as astronomyNews} from './api/astronomy-news'
import type {IncomingMessage,ServerResponse} from 'node:http'
import { defineConfig } from 'vite'
import { type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import basicSsl from '@vitejs/plugin-basic-ssl'
import { createHash } from 'node:crypto'
import { cp, copyFile, readFile, readdir, writeFile } from 'node:fs/promises'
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

// Bind offline startup to the actual room entry and its dependency graph.
// The main site, emulator, voice worklets and editorial feeds stay out.
function offlineRoom(): Plugin {
  return {
    name: 'offline-room',
    apply: 'build',
    enforce: 'post',
    async writeBundle({ dir }, bundle) {
      if (!dir) throw Error('No output folder for the headset')
      const files = new Set<string>()
      function include(path: string) {
        if (files.has(path) || path.startsWith('assets/emulate-')) return
        files.add(path)
        const chunk = bundle[path]
        if (chunk?.type !== 'chunk') return
        for (const dep of [...chunk.imports, ...chunk.dynamicImports]) include(dep)
        for (const css of chunk.viteMetadata?.importedCss ?? []) files.add(css)
      }
      const roomHTML = await readFile(resolve(dir, 'ar.html'), 'utf8')
      const entry = roomHTML.match(/src="\/(assets\/ar-[\w-]+\.js)"/)?.[1]
      if (!entry) throw Error('Room entry missing')
      include(entry)
      // Vite's lazy Three loader facade can be present only in a rewritten
      // preload map, outside the dynamicImports reported by the bundler.
      for (const file of Object.keys(bundle)) {
        if (file.startsWith('assets/GLTFLoader-')) include(file)
      }
      const profiles = ['meta-quest-touch-plus', 'meta-quest-touch-plus-v2', 'oculus-touch-v3', 'generic-hand']
      for (const model of profiles) {
        for (const path of ['profile.json', 'left.glb', 'right.glb']) files.add('xr-input/' + model + '/' + path)
      }
      for (const path of ['room-recovery.js', 'xr-input/profilesList.json', 'favicon.svg',
        'ar.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'apple-touch-icon.png', 'favicon-32x32.png',
        'models/orion.glb', 'models/dragonfly.glb', 'models/dragonfly-shadow.bin',
        // The journey gallery and the data behind the first stops. The
        // ring breakup needs its simulation even before the first action.
        'models/ice-moon.bin', 'textures/cassini/enceladus-south.jpg', 'textures/cassini/PIA07528.jpg',
        'textures/cassini/PIA21056.jpg', 'textures/cassini/PIA11654.jpg',
        'textures/nasa/BlackMarble_2016_01deg_gray.jpg', 'data/earth-water-v1.bin', 'terrain/tycho.bin',
        'scenes/ocean-worlds.jpg', 'scenes/ring-rain.jpg',
        'scenes/io-flex.webp','scenes/copper-moon.webp','scenes/mercury-dawn.jpg','scenes/io-footprint.webp','scenes/venus-descent.jpg','scenes/uranus-year.jpg',
        'scenes/perseverance.webp','scenes/neptune-pass.jpg','scenes/pale.jpg',
        'data/PIA23645.jpg','data/blue-dot.json',
        'terrain/mercury.bin', 'terrain/shackleton.bin', 'scenes/shackleton.webp', 'terrain/prokofiev.bin', 'scenes/prokofiev.jpg', 'terrain/venus.bin', 'data/neptune-1989.bin',
        'data/lola-slopes-v1.bin', 'data/bright_stars.json', 'textures/skybox/galaxy_milky_way_4k.jpg',
        'textures/skybox/galaxy_milky_way_2k.jpg', 'scenes/kraken-rock.webp',
        // Keep the full panorama tile sets on demand. The curved displays
        // can pan and zoom the overview images without the network.
        'scenes/curiosity/preview.webp', 'scenes/perseverance/preview.webp',
        'audio/jezero/filtered.mp3', 'audio/jezero/original.mp3',
        'scenes/bennu-ola.bin', 'scenes/bennu-preview.bin', 'models/voyager.glb',
        'scenes/PIA06438.jpg', 'scenes/PIA06439.jpg', 'scenes/PIA07232.jpg', 'scenes/hexagon.jpg', 'scenes/gale-sunset.jpg', 'scenes/earth-night.webp', 'scenes/io-plains.webp', 'scenes/io-heat.webp',
        'scenes/kraken.webp', 'scenes/ring-ice.webp', 'scenes/inside-io.webp', 'scenes/titan.webp']) files.add(path)
      for (const size of ['1k', '2k']) {
        const folder = 'textures/' + size
        for (const file of (await readdir(resolve(dir, folder))).sort()) {
          if (file.endsWith('.jpg')) files.add(folder + '/' + file)
        }
      }
      const resources: Record<string, string> = {}
      for (const file of [...files].sort()) {
        const data = await readFile(file.startsWith('xr-input/')
          ? resolve('node_modules/@webxr-input-profiles/assets/dist/profiles', file.slice(9))
          : resolve(dir, file))
        resources['/' + file] = createHash('sha256').update(data).digest('base64')
      }
      const {headers} = JSON.parse(await readFile('vercel.json', 'utf8'))
      const policy = headers.find((r: {source: string}) => r.source.startsWith('/ar('))
        .headers.find((h: {key: string}) => h.key === 'Content-Security-Policy').value
      const script = await readFile('scripts/room-worker.js', 'utf8')
      const config = JSON.stringify({ roomHTML, resources, policy })
      const revision = createHash('sha256').update(script + config).digest('hex').slice(0, 20)
      await writeFile(resolve(dir, 'room-worker.js'),
        `const revision = "${revision}"\nconst {roomHTML, resources, policy} = ${config}\n` + script)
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
  plugins: [react(), arPage(), xrProfiles(), offlineRoom(), newsApi(), ...(mode === 'headset' ? [basicSsl()] : [])],
  // The early XR launcher loads ArApp dynamically. Keep the main entry's
  // root mount and analytics out of the resulting shared dependencies.
  build: {
    rollupOptions: {
      preserveEntrySignatures: 'strict',
      input: { main: 'index.html', ar: 'ar.html' },
      // Rotate every bundle URL once. Browsers and downstream caches can
      // still hold immutable 404s for the old eight-character names.
      output: {
        entryFileNames: 'assets/[name]-[hash:12].js',
        chunkFileNames: 'assets/[name]-[hash:12].js',
        assetFileNames: 'assets/[name]-[hash:12][extname]',
      },
    },
  },
  define: {
    __BUILD_SHA__: JSON.stringify(resolveBuildSha()),
    __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
  },
}))
