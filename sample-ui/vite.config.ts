import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import path from 'path'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // 5173 belongs to the real frontend, so both can run at the same time.
  server: { port: 5180, strictPort: true },
  resolve: { alias: { '@': path.resolve(import.meta.dirname, './src') } },
})
