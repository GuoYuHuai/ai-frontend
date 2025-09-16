import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  base: '/ai/',                // 生产环境挂在 OA 的 /ai 路径
  plugins: [vue()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    port: 5173,
    // 本地开发代理到你的 Python 后端，避免 CORS（按需改 target）
    proxy: {
      '/ai/api': { target: 'http://127.0.0.1:8000', changeOrigin: true },
      '/ai/ws':  { target: 'http://127.0.0.1:8000', ws: true, changeOrigin: true }
    }
  },
  build: { outDir: 'dist' }
})
