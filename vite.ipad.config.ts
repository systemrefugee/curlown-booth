import path from 'node:path'
import { defineConfig, type PluginOption } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import basicSsl from '@vitejs/plugin-basic-ssl'
import { ipadServiceWorker } from './scripts/ipad/swPlugin.ts'

// The iPad demo kiosk: ipad.html → src/ipad. Served from /curlown/ (GitHub Pages) and built to dist-ipad.
// IPAD_HTTPS=1 serves the dev server over a self-signed certificate so the camera works from the iPad over Wi-Fi.
const d = new Date()
const p2 = (n: number) => String(n).padStart(2, '0')
// Build time, local, shown in the staff panel so the build on the iPad can be told apart.
const VERSION = `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}`

export default defineConfig({
  define: { 'import.meta.env.VITE_VERSION': JSON.stringify(VERSION) },
  base: '/curlown/',
  publicDir: 'src/ipad/public',
  build: {
    outDir: 'dist-ipad',
    emptyOutDir: true,
    rollupOptions: { input: path.resolve(__dirname, 'ipad.html') },
  },
  plugins: [react(), tailwindcss(), ipadServiceWorker(),...(process.env.IPAD_HTTPS === '1' ? [basicSsl() as PluginOption] : [])],
  server: { port: 5310, host: true },
  preview: { port: 5310, host: true },
})
