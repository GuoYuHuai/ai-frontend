import { fileURLToPath, URL } from 'node:url'

import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const backendUrl = env.VITE_BACKEND_URL || 'http://172.31.11.100:18000'

  return {
    base: '/ai/',
    plugins: [vue()],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: {
      port: 5173,
      proxy: {
        '/ai-api/ws': {
          target: backendUrl.replace(/^http/, 'ws'),
          changeOrigin: true,
          ws: true,
          rewrite: (path) => path.replace(/^\/ai-api\//, ''),
        },
        '/ai-api/sse': {
          target: backendUrl,
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/ai-api\//, ''),
        },
        '/ai-api': {
          target: backendUrl,
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/ai-api/, ''),
        },
      },
    },
    build: { outDir: 'dist' },
  }
})
