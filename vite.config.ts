import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig(({ mode }) => ({
  base: './',
  publicDir: mode === 'standalone' ? false : 'public',
  plugins: [
    react(),
    tailwindcss(),
    ...(mode === 'standalone' ? [viteSingleFile()] : []),
    ...(mode === 'pwa' ? [VitePWA({
      registerType: 'prompt',
      manifest: { name: 'VtM V20 Companion', short_name: 'VtM V20', lang: 'ru', theme_color: '#132e27', background_color: '#132e27', display: 'standalone', icons:[{src:'icon-192.png',sizes:'192x192',type:'image/png'},{src:'icon-512.png',sizes:'512x512',type:'image/png'}] },
      workbox: { globPatterns: ['**/*.{js,css,html,png,jpg,jpeg,webp,svg,woff2}'] },
    })] : []),
  ],
  build: {
    target: 'chrome100',
    outDir: mode === 'standalone' ? 'dist/standalone' : mode === 'pwa' ? 'dist/pwa' : 'dist/web',
    ...(mode !== 'standalone' ? {
      rollupOptions: { output: { manualChunks: (id: string) => id.includes('/node_modules/dexie/') || id.includes('/node_modules/zod/') ? 'storage' : id.includes('/node_modules/') ? 'vendor' : undefined } }
    } : {}),
  },
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.{ts,tsx}'],
    coverage: {
      provider: 'v8', include: ['src/**/*.{ts,tsx}'], exclude: ['src/main.tsx', 'src/**/*.d.ts'],
      thresholds: { lines: 80 }, reporter: ['text', 'html'],
    },
  },
}))

