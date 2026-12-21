import { defineConfig, loadEnv, type Plugin } from 'vite'
import { createHash } from 'crypto'
import { readFileSync } from 'fs'
import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import babel from '@rolldown/plugin-babel'
import { resolve, dirname } from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

// Mirrors vercel.json in `vite dev` and `vite preview`: old /nova links (the 3.0 preview address) go to
// the same page at the root, and /classico/* serves the archived 2.0 page. Other client routes fall back
// to index.html (the 3.0 app) through Vite's own SPA fallback.
const siteRoutes: Plugin = {
  name: 'reviewflow-site-routes',
  configureServer(server) { server.middlewares.use(routeSite) },
  configurePreviewServer(server) { server.middlewares.use(routeSite) },
}
function routeSite(req: { url?: string; headers: { accept?: string } }, res: { statusCode: number; setHeader(k: string, v: string): void; end(): void }, next: () => void) {
  const [path, query] = (req.url ?? '').split('?')
  const old = /^\/nova(\/[^.]*)?$/.exec(path)
  if (old) {
    res.statusCode = 307
    res.setHeader('Location', (old[1] || '/') + (query ? `?${query}` : ''))
    return res.end()
  }
  if (/^\/classico(\/[^.]*)?$/.test(path) && req.headers.accept?.includes('text/html')) req.url = '/classico/index.html'
  next()
}

// Replaces the worker that used to serve the 3.0 preview at /nova/: it removes itself, and the pages it
// controlled are redirected to the root, where pwa/sw.js takes over.
const RETIRED_NOVA_SW = `self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => {
  event.waitUntil(self.registration.unregister());
});
`

// 3.0 offline support: after the bundle is written, emit sw.js with every file the 3.0 entry can
// load (static and lazy imports, their CSS and assets), so the app opens without a network after one
// visit. Very large chunks (the 2.0 schedule presets) are left to the runtime cache instead.
const APP_SW_MAX_BYTES = 1_500_000
const appServiceWorker: Plugin = {
  name: 'reviewflow-app-sw',
  enforce: 'post',
  apply: 'build',
  generateBundle(_options, bundle) {
    type Item = (typeof bundle)[string]
    const chunks = Object.values(bundle).filter((c): c is Extract<Item, { type: 'chunk' }> => c.type === 'chunk')
    const root = resolve(__dirname, 'index.html').replace(/\\/g, '/')
    const entry = chunks.find(c => c.isEntry && (c.facadeModuleId ?? '').replace(/\\/g, '/') === root)
    if (!entry) throw new Error('3.0 entry chunk not found for the service worker')
    const byName = new Map(chunks.map(c => [c.fileName, c]))
    const files = new Set<string>()
    const seen = new Set<string>()
    const visit = (name: string) => {
      const chunk = byName.get(name)
      if (!chunk || seen.has(name)) return
      seen.add(name)
      if (chunk === entry || chunk.code.length <= APP_SW_MAX_BYTES) files.add(name)
      const meta = (chunk as unknown as { viteMetadata?: { importedCss: Set<string>; importedAssets: Set<string> } }).viteMetadata
      for (const css of meta?.importedCss ?? []) files.add(css)
      for (const asset of meta?.importedAssets ?? []) files.add(asset)
      for (const next of [...chunk.imports, ...chunk.dynamicImports]) visit(next)
    }
    visit(entry.fileName)
    const urls = ['/index.html', '/manifest.webmanifest', '/icon.svg', '/icon-192.png', '/icon-512.png', ...[...files].sort().map(f => `/${f}`)]
    // The version changes with the file list and with the worker code itself.
    const template = readFileSync(resolve(__dirname, 'pwa/sw.template.js'), 'utf8')
    const version = createHash('sha256').update(template).update(urls.join('\n')).digest('hex').slice(0, 12)
    this.emitFile({ type: 'asset', fileName: 'nova/sw.js', source: RETIRED_NOVA_SW })
    this.emitFile({ type: 'asset', fileName: 'sw.js', source: template.replace('__VERSION__', version).replace('[/* PRECACHE */]', JSON.stringify(urls)) })
  },
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, (process as any).cwd(), '')

  return {
    plugins: [
      react(),
      siteRoutes,
      // React Compiler only for the 3.0 app; the 2.0 code keeps its manual memoisation.
      babel({ include: /src[\\/]v3[\\/].*\.tsx?$/, presets: [reactCompilerPreset()] }),
      appServiceWorker,
    ],
    base: '/',
    define: {
      'import.meta.env.VITE_FIREBASE_API_KEY': JSON.stringify(env.VITE_FIREBASE_API_KEY),
      'import.meta.env.VITE_FIREBASE_AUTH_DOMAIN': JSON.stringify(env.VITE_FIREBASE_AUTH_DOMAIN),
      'import.meta.env.VITE_FIREBASE_PROJECT_ID': JSON.stringify(env.VITE_FIREBASE_PROJECT_ID),
      'import.meta.env.VITE_FIREBASE_STORAGE_BUCKET': JSON.stringify(env.VITE_FIREBASE_STORAGE_BUCKET),
      'import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID': JSON.stringify(env.VITE_FIREBASE_MESSAGING_SENDER_ID),
      'import.meta.env.VITE_FIREBASE_APP_ID': JSON.stringify(env.VITE_FIREBASE_APP_ID),
      'import.meta.env.VITE_FIREBASE_MEASUREMENT_ID': JSON.stringify(env.VITE_FIREBASE_MEASUREMENT_ID),
    },
    build: {
      outDir: 'dist',
      emptyOutDir: true,
      chunkSizeWarningLimit: 1000,
      rolldownOptions: {
        input: {
          main: resolve(__dirname, 'index.html'),
          classico: resolve(__dirname, 'classico/index.html')
        },
        output: {
          codeSplitting: {
            groups: [
              { name: 'vendor-react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
              { name: 'vendor-router', test: /node_modules[\\/](react-router|cookie|set-cookie-parser)[\\/]/ },
              { name: 'vendor-ui', test: /node_modules[\\/](framer-motion|motion-dom|motion-utils)[\\/]/ }
            ]
          }
        }
      }
    },
    resolve: {
      alias: {
        '@': resolve(__dirname, './src')
      }
    },
    server: {
      watch: { ignored: ['**/release/**', '**/desktop/**'] },
      port: 3000,
      host: '0.0.0.0',
    }
  }
})
