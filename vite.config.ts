import { defineConfig, loadEnv, type Plugin } from 'vite'
import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import babel from '@rolldown/plugin-babel'
import { resolve, dirname } from 'path'
import { fileURLToPath } from 'url'
import { VitePWA } from 'vite-plugin-pwa'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

// Serves the 3.0 page for /nova/* client routes in `vite dev` and `vite preview`, like vercel.json does
// in production. Without it the default SPA fallback would answer with the 2.0 index.html.
const novaFallback: Plugin = {
  name: 'reviewflow-nova-fallback',
  configureServer(server) { server.middlewares.use(rewriteNova) },
  configurePreviewServer(server) { server.middlewares.use(rewriteNova) },
}
function rewriteNova(req: { url?: string; headers: { accept?: string } }, _res: unknown, next: () => void) {
  const path = req.url?.split('?')[0] ?? ''
  if (/^\/nova(\/[^.]*)?$/.test(path) && req.headers.accept?.includes('text/html')) req.url = '/nova/index.html'
  next()
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, (process as any).cwd(), '')

  return {
    plugins: [
      react(),
      novaFallback,
      // React Compiler only for the 3.0 app; the 2.0 code keeps its manual memoisation.
      babel({ include: /src[\\/]v3[\\/].*\.tsx?$/, presets: [reactCompilerPreset()] }),
      VitePWA({
        registerType: 'prompt',
        includeAssets: ['icon.svg'],
        manifest: {
          name: 'ReviewFlow 2.0 • Estudos e revisões',
          short_name: 'ReviewFlow',
          description: 'Estude qualquer área com inteligência. Repetição espaçada automática e métricas de desempenho.',
          theme_color: '#eeeef2',
          background_color: '#eeeef2',
          display: 'standalone',
          start_url: '/',
          icons: [
            {
              src: 'icon-192.png',
              sizes: '192x192',
              type: 'image/png'
            },
            {
              src: 'icon-512.png',
              sizes: '512x512',
              type: 'image/png'
            }
          ]
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
          cleanupOutdatedCaches: true,
          clientsClaim: true,
          skipWaiting: false,
          // /nova is the 3.0 preview; its offline support comes in stage 9.
          navigateFallbackDenylist: [/^\/api\//, /^\/nova(\/|$)/]
        },
        devOptions: {
          enabled: false
        }
      })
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
          nova: resolve(__dirname, 'nova/index.html')
        },
        output: {
          codeSplitting: {
            groups: [
              { name: 'vendor-react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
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
