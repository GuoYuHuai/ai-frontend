import { onBeforeUnmount, ref, toValue, watch, type MaybeRefOrGetter } from 'vue'

type EventHandler = (data: unknown, event: MessageEvent<string>) => void

export interface UseSSEHandlers {
  onMessage?: EventHandler
  onOpen?: (event: Event) => void
  onError?: (event: Event) => void
  events?: Record<string, EventHandler>
}

export interface UseSSEOptions {
  immediate?: boolean
  withCredentials?: boolean
  autoReconnect?: boolean
  retryDelays?: number[]
  maxRetry?: number
  parser?: (raw: string) => unknown
  heartbeatInterval?: number
}

const DEFAULT_RETRY_DELAYS = [1000, 2000, 4000]

export const useSSE = (
  url: MaybeRefOrGetter<string | null | undefined>,
  handlers: UseSSEHandlers = {},
  options: UseSSEOptions = {},
) => {
  const source = ref<EventSource | null>(null)
  const isConnected = ref(false)
  const error = ref<Event | null>(null)

  const retryDelays = options.retryDelays ?? DEFAULT_RETRY_DELAYS
  const maxRetry = options.maxRetry ?? retryDelays.length
  const autoReconnect = options.autoReconnect ?? true
  const parse = options.parser ?? ((raw: string) => {
    try {
      return JSON.parse(raw) as unknown
    } catch {
      return raw
    }
  })

  let retryCount = 0
  let reconnectTimer: number | undefined
  let heartbeatTimer: number | undefined
  let lastActivity = Date.now()

  const clearReconnectTimer = () => {
    if (reconnectTimer) {
      window.clearTimeout(reconnectTimer)
      reconnectTimer = undefined
    }
  }

  const clearHeartbeatTimer = () => {
    if (heartbeatTimer) {
      window.clearInterval(heartbeatTimer)
      heartbeatTimer = undefined
    }
  }

  const cleanup = () => {
    clearReconnectTimer()
    clearHeartbeatTimer()
    if (source.value) {
      try {
        source.value.close()
      } catch (closeError) {
        console.warn('[sse] close error', closeError)
      }
    }
    source.value = null
    isConnected.value = false
  }

  const scheduleHeartbeat = () => {
    clearHeartbeatTimer()
    if (!options.heartbeatInterval) return
    heartbeatTimer = window.setInterval(() => {
      if (!source.value) return
      if (Date.now() - lastActivity > options.heartbeatInterval! * 2) {
        cleanup()
        scheduleReconnect()
      }
    }, options.heartbeatInterval)
  }

  const scheduleReconnect = () => {
    if (!autoReconnect) return
    if (retryCount >= maxRetry) return
    const delay = retryDelays[Math.min(retryCount, retryDelays.length - 1)]
    retryCount += 1
    clearReconnectTimer()
    reconnectTimer = window.setTimeout(() => {
      connect()
    }, delay)
  }

  const connect = (overrideUrl?: string | null) => {
    const targetUrl = overrideUrl ?? toValue(url)
    if (!targetUrl) {
      cleanup()
      return
    }

    cleanup()
    error.value = null
    lastActivity = Date.now()

    const es = new EventSource(targetUrl, {
      withCredentials: options.withCredentials ?? true,
    })
    source.value = es

    es.onopen = (event: Event) => {
      isConnected.value = true
      retryCount = 0
      handlers.onOpen?.(event)
      scheduleHeartbeat()
    }

    es.onerror = (event: Event) => {
      error.value = event
      handlers.onError?.(event)
      cleanup()
      scheduleReconnect()
    }

    es.onmessage = (event: MessageEvent<string>) => {
      lastActivity = Date.now()
      handlers.onMessage?.(parse(event.data), event)
    }

    if (handlers.events) {
      Object.entries(handlers.events).forEach(([eventName, handler]) => {
        es.addEventListener(eventName, (event: MessageEvent<string>) => {
          lastActivity = Date.now()
          handler(parse(event.data), event)
        })
      })
    }
  }

  const stop = () => {
    if (autoReconnect) {
      retryCount = maxRetry
    }
    cleanup()
  }

  const reconnect = () => {
    retryCount = 0
    connect()
  }

  watch(
    () => toValue(url),
    (value) => {
      retryCount = 0
      if (value) {
        connect(value)
      } else {
        cleanup()
      }
    },
    { immediate: options.immediate ?? true },
  )

  onBeforeUnmount(() => {
    stop()
  })

  return {
    isConnected,
    error,
    stop,
    reconnect,
  }
}
