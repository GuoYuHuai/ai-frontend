import { fileURLToPath, URL } from 'node:url'

import { defineConfig, loadEnv } from 'vite'
import type { ProxyOptions } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const backendUrl = env.VITE_BACKEND_URL || 'https://portal.scdb.com.cn:8443'

  const normalizeProxyBase = (value?: string) => {
    if (!value) return ''
    if (/^(?:[a-z][a-z\d+\-.]*:)?\/\//i.test(value)) {
      return ''
    }
    const trimmed = value.trim()
    if (!trimmed) return ''
    return trimmed.startsWith('/') ? trimmed.replace(/\/+$/, '') : `/${trimmed.replace(/\/+$/, '')}`
  }

  const trimPrefix = (path: string, prefix: string) =>
    path.startsWith(prefix) ? path.slice(prefix.length) || '/' : path

  const proxies: Record<string, ProxyOptions> = {}

  const apiBase = normalizeProxyBase(env.VITE_API_BASE_URL)
  const sseBase = normalizeProxyBase(env.VITE_SSE_BASE_PATH)
  const wsBase = normalizeProxyBase(env.VITE_WS_BASE_PATH)

  if (apiBase) {
    proxies[apiBase] = {
      target: backendUrl,
      changeOrigin: true,
      rewrite: (path) => trimPrefix(path, apiBase),
    }
  } else {
    ;['/auth', '/file', '/speech', '/tasks', '/chat', '/health'].forEach((prefix) => {
      proxies[prefix] = {
        target: backendUrl,
        changeOrigin: true,
      }
    })
  }

  if (sseBase) {
    proxies[sseBase] = {
      target: backendUrl,
      changeOrigin: true,
      rewrite: (path) => trimPrefix(path, sseBase),
    }
  }

  if (wsBase) {
    proxies[wsBase] = {
      target: backendUrl.replace(/^http/, 'ws'),
      changeOrigin: true,
      ws: true,
      rewrite: (path) => trimPrefix(path, wsBase),
    }
  } else {
    proxies['/ws'] = {
      target: backendUrl.replace(/^http/, 'ws'),
      changeOrigin: true,
      ws: true,
    }
    proxies['/sse'] = {
      target: backendUrl,
      changeOrigin: true,
    }
  }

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
      proxy: proxies,
    },
    build: { outDir: 'dist' },
  }
})
