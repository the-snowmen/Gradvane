import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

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
