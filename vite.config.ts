import { defineConfig, type Plugin } from 'vitest/config'
import react from '@vitejs/plugin-react'

/**
 * Browsers block `<script type="module">` (and crossorigin CSS) when index.html is opened by double-click (file://),
 * which shows a white page. Build one classic script instead, so dist/index.html works both from a server and from a folder.
 */
const openFromFolder = (): Plugin => ({
  name: 'open-from-folder',
  apply: 'build',
  enforce: 'post',
  transformIndexHtml(html) {
    return html
      .replace(/<script type="module" crossorigin src="([^"]+)"><\/script>/, '')
      .replace(/ crossorigin/g, '')
      .replace('</body>', (m) => { const src = /<script[^>]*src="([^"]+)"/.exec(html)?.[1]; return src ? `<script defer src="${src}"></script>${m}` : m })
  },
})

export default defineConfig({
  base: './',
  plugins: [react(), openFromFolder()],
  test: { environment: 'node' },
  build: { chunkSizeWarningLimit: 2500, rollupOptions: { output: { format: 'iife', inlineDynamicImports: true } } },
})
