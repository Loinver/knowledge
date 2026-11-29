import { readFile } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'
import { fileURLToPath, URL } from 'node:url'

import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

const reviewDirectory = fileURLToPath(
  new URL('../../../docs/design-system/exploration-2026-11-27', import.meta.url),
)
const reviewMime = {
  '.html': 'text/html; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
}

// A separate preview entry. No production routes, styles, services or build settings are changed.
export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  base: './',
  plugins: [
    vue(),
    {
      name: 'isolated-design-review',
      configureServer(server) {
        server.middlewares.use('/review', async (request, response) => {
          if (!['GET', 'HEAD'].includes(request.method || '')) {
            response.statusCode = 405
            response.end()
            return
          }
          try {
            const pathname = decodeURIComponent(
              new URL(request.url || '/', 'http://localhost').pathname,
            )
            const file = resolve(reviewDirectory, `.${pathname === '/' ? '/index.html' : pathname}`)
            const mime = reviewMime[extname(file)]
            if (!file.startsWith(`${reviewDirectory}${sep}`) || !mime) {
              response.statusCode = 404
              response.end()
              return
            }
            const bytes = await readFile(file)
            response.setHeader('Content-Type', mime)
            response.setHeader('Cache-Control', 'no-store')
            response.end(request.method === 'HEAD' ? undefined : bytes)
          } catch {
            response.statusCode = 404
            response.end()
          }
        })
      },
    },
  ],
  resolve: {
    alias: { '@': fileURLToPath(new URL('../../src', import.meta.url)) },
  },
  server: { host: '127.0.0.1', port: 4162, strictPort: true },
  build: {
    outDir: fileURLToPath(
      new URL('../../../docs/design-system/exploration-2026-11-27/preview', import.meta.url),
    ),
    emptyOutDir: true,
    modulePreload: false,
    cssCodeSplit: false,
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
})
