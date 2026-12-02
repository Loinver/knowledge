import { fileURLToPath } from 'node:url'

import vue from '@vitejs/plugin-vue'

export default {
  root: fileURLToPath(new URL('./fixture/', import.meta.url)),
  plugins: [
    {
      name: 'component-only-boundary',
      enforce: 'pre',
      resolveId(id) {
        const path = id.split('?')[0]
        if (
          /(?:^|\/)src\/(?:views|api|router|stores)(?:\/|$)/.test(path) &&
          !path.endsWith('/src/views/ontology/designer/components/ValidationPanel.vue')
        ) {
          throw new Error(`Business modules are forbidden in the component fixture: ${id}`)
        }
      },
      configureServer(server) {
        server.middlewares.use((request, response, next) => {
          if (/^\/api(?:\/|$)/.test(request.url ?? '')) {
            response.statusCode = 403
            response.end('Component fixture has no API')
            return
          }
          next()
        })
      },
    },
    vue(),
  ],
  resolve: {
    alias: { '@': fileURLToPath(new URL('../src/', import.meta.url)) },
    dedupe: ['vue'],
  },
  server: { host: '127.0.0.1', port: 0, hmr: false, proxy: {} },
}
