import { onBeforeUnmount, onMounted, watch } from 'vue'

import { useAuth } from '@/composables/useAuth'
import { useUserStore } from '@/store/userStore'

export interface TokenKeepAliveOptions {
  refreshSkewMs?: number
  minIntervalMs?: number
  onError?: (err: unknown) => void
  silent?: boolean
}

export const useTokenKeepAlive = (options: TokenKeepAliveOptions = {}) => {
  const store = useUserStore()
  const { autoLoginWithCookie } = useAuth()

  const refreshSkewMs = options.refreshSkewMs ?? 60_000
  const minIntervalMs = options.minIntervalMs ?? 30_000

  let timer: number | null = null
  let lastRefreshAt = 0
  let inflight: Promise<void> | null = null

  const clear = () => {
    if (timer) window.clearTimeout(timer)
    timer = null
  }

  const schedule = () => {
    clear()
    if (typeof window === 'undefined') return
    if (!store.tokenExpiresAt) return
    if (!store.token) return

    const now = Date.now()
    const dueAt = store.tokenExpiresAt - refreshSkewMs
    const delay = Math.max(0, dueAt - now)
    timer = window.setTimeout(() => {
      void refresh('scheduled')
    }, delay)
  }

  const refresh = async (_reason: 'scheduled' | 'manual' | 'expired') => {
    const now = Date.now()
    if (now - lastRefreshAt < minIntervalMs) return
    lastRefreshAt = now

    if (inflight) return inflight
    inflight = (async () => {
      try {
        await autoLoginWithCookie({ force: true })
      } catch (err) {
        options.onError?.(err)
        if (!options.silent) {
          console.warn('[auth] token keepalive failed', err)
        }
      } finally {
        inflight = null
        schedule()
      }
    })()
    return inflight
  }

  watch(
    () => [store.token, store.tokenExpiresAt],
    () => schedule(),
    { immediate: true },
  )

  onMounted(() => schedule())
  onBeforeUnmount(() => clear())

  return { refresh }
}
