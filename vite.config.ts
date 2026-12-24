import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

import { cacheHeaders } from './src/lib/cacheHeaders'

/** Tells the host which of the build's files a browser can keep. */
function cacheHeadersFile(): Plugin {
  return {
    name: 'cache-headers',
    generateBundle: {
      order: 'post',
      handler(_options, bundle) {
        this.emitFile({ type: 'asset', fileName: '_headers', source: cacheHeaders(Object.keys(bundle)) })
      },
    },
  }
}

// A relative base lets one build work at a domain root or under a sub-path.
// State lives in the URL hash, so no rewrites are needed.
export default defineConfig({
  base: './',
  plugins: [
    react(),
    {
      name: 'gradvane-fonts',
      apply: 'build',
      enforce: 'pre',
      transform(css, id) {
        // Keep the shared portfolio tokens intact. Drop unused faces before Vite copies their files.
        if (!id.endsWith('/src/styles/tokens.css')) return
        return css.replace(/@font-face\s*\{[^{}]*\}/g, (face) =>
          /font-family:\s*['"](?:Inter|Fraunces)['"]\s*;/.test(face) ? '' : face,
        )
      },
    },
    cacheHeadersFile(),
  ],
  build: {
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('maplibre-gl')) return 'maplibre'
        },
      },
    },
  },
  server: { port: 5184, strictPort: true },
  preview: { port: 4184, strictPort: true },
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
})
