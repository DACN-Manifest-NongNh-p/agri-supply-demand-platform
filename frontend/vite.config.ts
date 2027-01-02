import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'
import { readFileSync } from 'fs'
import path from 'path'

/**
 * The voice input's speech detector (Silero VAD, see src/components/chatbot/voice) needs its model, audio worklet and
 * ONNX runtime files at run time. They are served from /vad/ on this site, copied from node_modules, so the browser
 * never fetches them from a CDN.
 */
const VAD_ASSETS: Record<string, string> = {
  'silero_vad_v5.onnx': 'node_modules/@ricky0123/vad-web/dist/silero_vad_v5.onnx',
  'vad.worklet.bundle.min.js': 'node_modules/@ricky0123/vad-web/dist/vad.worklet.bundle.min.js',
  'ort-wasm-simd-threaded.wasm': 'node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm',
  'ort-wasm-simd-threaded.mjs': 'node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.mjs',
}
const VAD_TYPES: Record<string, string> = { '.onnx': 'application/octet-stream', '.wasm': 'application/wasm', '.js': 'text/javascript', '.mjs': 'text/javascript' }
const root = import.meta.dirname

function vadAssets(): Plugin {
  return {
    name: 'vad-assets',
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const name = request.url?.split('?')[0].match(/\/vad\/([^/]+)$/)?.[1]
        if (!name || !VAD_ASSETS[name]) return next()
        response.setHeader('Content-Type', VAD_TYPES[path.extname(name)])
        response.end(readFileSync(path.resolve(root, VAD_ASSETS[name])))
      })
    },
    generateBundle() {
      for (const [name, file] of Object.entries(VAD_ASSETS)) {
        this.emitFile({ type: 'asset', fileName: `vad/${name}`, source: readFileSync(path.resolve(root, file)) })
      }
    },
  }
}

/**
 * Stylesheets imported by components were written before the shared UI library. They go into the "legacy" layer, so
 * the library's classes always win, whatever the old selectors are. The library's own CSS is src/index.css.
 */
function legacyLayer(): Plugin {
  return {
    name: 'legacy-layer',
    enforce: 'pre',
    transform(code, id) {
      if (!/\/src\/(components|styles)\/[^?]+\.css$/.test(id)) return
      // The order is repeated here because this file may be the first one the browser sees.
      return { code: `@layer theme, base, legacy, common, components, utilities;\n@layer legacy {\n${code}\n}\n`, map: null }
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [legacyLayer(), react(), tailwindcss(), vadAssets()],
  server: {
    port: 5173,
    strictPort: true,
  },
  resolve: {
    alias: {
      '@': path.resolve(root, './src'),
    },
  },
  test: {
    env: { VITE_DEFAULT_LANGUAGE: 'en' },
    setupFiles: './src/i18n/testSetup.ts',
  },
})
