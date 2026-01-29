import { onBeforeUnmount, ref, toValue, watch, type MaybeRefOrGetter } from 'vue'

export interface UseWSHandlers {
  onOpen?: (event: Event) => void
  onMessage?: (event: MessageEvent<unknown>) => void
  onError?: (event: Event) => void
  onClose?: (event: CloseEvent) => void
}

export interface UseWSOptions {
  immediate?: boolean
  protocols?: string[]
  autoReconnect?: boolean
  retryDelays?: number[]
  maxRetry?: number
  heartbeatInterval?: number
  heartbeatMessage?: string | ArrayBuffer | Blob | (() => string | ArrayBuffer | Blob)
  bearerToken?: MaybeRefOrGetter<string | null | undefined>
  binaryType?: BinaryType
  networkAware?: boolean
  maxSilentMs?: number | null
}

type SocketStatus = 'idle' | 'connecting' | 'open' | 'closed' | 'error'

const DEFAULT_RETRY_DELAYS = [1000, 2000, 4000, 8000, 15000]
const DEFAULT_MAX_RETRY = 20
const PROTOCOL_TOKEN_PATTERN = /^[A-Za-z0-9!#$%&'*+\-.^_`|~]+$/

const sanitizeProtocolToken = (value: string): string | null => {
  const trimmed = value.trim()
  if (!trimmed) return null
  if (PROTOCOL_TOKEN_PATTERN.test(trimmed)) {
    return trimmed
  }
  const normalized = trimmed.replace(/[^A-Za-z0-9!#$%&'*+\-.^_`|~]/g, '')
  return normalized || null
}
export const useWS = (
  url: MaybeRefOrGetter<string | null | undefined>,
  handlers: UseWSHandlers = {},
  options: UseWSOptions = {},
) => {
  const socket = ref<WebSocket | null>(null)
  const status = ref<SocketStatus>('idle')
  const error = ref<Event | CloseEvent | null>(null)

  const retryDelays = options.retryDelays ?? DEFAULT_RETRY_DELAYS
  const maxRetry = options.maxRetry ?? DEFAULT_MAX_RETRY
  const autoReconnect = options.autoReconnect ?? true
  const networkAware = options.networkAware ?? true

  let retryCount = 0
  let reconnectTimer: number | undefined
  let heartbeatTimer: number | undefined
  let lastReceiveAt = Date.now()
  let lastSendAt = Date.now()
  let manuallyClosed = false
  let reconnecting = false

  const isOnline = () => (typeof navigator !== 'undefined' ? navigator.onLine : true)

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

  const cleanup = (markClosed = true) => {
    clearReconnectTimer()
    clearHeartbeatTimer()
    reconnecting = false
    if (socket.value) {
      try {
        socket.value.close()
      } catch (closeError) {
        console.warn('[ws] close error', closeError)
      }
    }
    socket.value = null
    if (markClosed) {
      status.value = 'closed'
    }
  }

  const scheduleHeartbeat = () => {
    clearHeartbeatTimer()
    if (!options.heartbeatInterval) return
    const heartbeatPayload = options.heartbeatMessage ?? 'ping'
    heartbeatTimer = window.setInterval(() => {
      if (!socket.value || socket.value.readyState !== WebSocket.OPEN) return
      const payload =
        typeof heartbeatPayload === 'function' ? heartbeatPayload() : heartbeatPayload
      if (payload !== undefined) {
        try {
          socket.value.send(payload)
          lastSendAt = Date.now()
        } catch (sendError) {
          console.warn('[ws] heartbeat send error', sendError)
        }
      }
      if (options.maxSilentMs && options.maxSilentMs > 0) {
        const silentFor = Date.now() - Math.max(lastReceiveAt, lastSendAt)
        if (silentFor > options.maxSilentMs) {
          try {
            socket.value.close()
          } catch (closeError) {
            console.warn('[ws] close error', closeError)
          }
        }
      }
    }, options.heartbeatInterval)
  }

  const scheduleReconnect = () => {
    if (!autoReconnect) return
    if (manuallyClosed) return
    if (reconnecting) return
    if (retryCount >= maxRetry) return
    if (networkAware && !isOnline()) return
    const delay = retryDelays[Math.min(retryCount, retryDelays.length - 1)]
    const jitter = Math.floor(delay * 0.2 * Math.random())
    retryCount += 1
    clearReconnectTimer()
    reconnectTimer = window.setTimeout(() => {
      connect(undefined, { resetRetry: false })
    }, delay + jitter)
  }

  const connect = (overrideUrl?: string | null, opts: { resetRetry?: boolean } = {}) => {
    const targetUrl = overrideUrl ?? toValue(url)
    if (!targetUrl) {
      cleanup()
      status.value = 'idle'
      return
    }

    if (networkAware && !isOnline()) {
      status.value = 'error'
      return
    }

    if (reconnecting) return
    reconnecting = true
    manuallyClosed = false

    cleanup(false)
    error.value = null
    if (opts.resetRetry) {
      retryCount = 0
    }
    status.value = 'connecting'
    lastReceiveAt = Date.now()
    lastSendAt = Date.now()

    const token = options.bearerToken ? toValue(options.bearerToken) : undefined
    // 按文档要求，通过子协议传递鉴权信息：
    //   Sec-WebSocket-Protocol: Bearer, <JWT>
    // 注意顺序：Bearer 在前，token 在后；不要再拼到 URL 查询参数里
    const requestedProtocols: string[] = []
    if (token) {
      const sanitized = sanitizeProtocolToken(token)
      if (sanitized) {
        requestedProtocols.push('Bearer', sanitized)
      }
    }
    if (Array.isArray(options.protocols) && options.protocols.length) {
      requestedProtocols.push(...options.protocols)
    }
    const ws = new WebSocket(targetUrl, requestedProtocols.length ? requestedProtocols : undefined)



    if (options.binaryType) {
      ws.binaryType = options.binaryType
    }
    socket.value = ws

    ws.onopen = (event: Event) => {
      reconnecting = false
      status.value = 'open'
      retryCount = 0
      lastReceiveAt = Date.now()
      lastSendAt = Date.now()
      handlers.onOpen?.(event)
      scheduleHeartbeat()
    }

    ws.onmessage = (event: MessageEvent<unknown>) => {
      lastReceiveAt = Date.now()
      handlers.onMessage?.(event)
    }

    ws.onerror = (event: Event) => {
      reconnecting = false
      error.value = event
      status.value = 'error'
      handlers.onError?.(event)
    }

    ws.onclose = (event: CloseEvent) => {
      reconnecting = false
      error.value = event
      status.value = 'closed'
      handlers.onClose?.(event)
      scheduleReconnect()
    }
  }

  const close = () => {
    manuallyClosed = true
    retryCount = maxRetry
    cleanup()
  }

  const reconnect = () => {
    manuallyClosed = false
    connect(undefined, { resetRetry: true })
  }

  const send = (payload: string | ArrayBuffer | Blob) => {
    if (socket.value && socket.value.readyState === WebSocket.OPEN) {
      socket.value.send(payload)
      lastSendAt = Date.now()
    } else {
      console.warn('[ws] socket not ready, message dropped')
    }
  }

  watch(
    () => toValue(url),
    (value) => {
      if (value) {
        connect(value, { resetRetry: true })
      } else {
        cleanup()
      }
    },
    { immediate: options.immediate ?? true },
  )

  const handleOnline = () => {
    if (!manuallyClosed && status.value !== 'open') {
      reconnect()
    }
  }

  const handleOffline = () => {
    clearReconnectTimer()
  }

  if (typeof window !== 'undefined' && networkAware) {
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
  }

  onBeforeUnmount(() => {
    if (typeof window !== 'undefined' && networkAware) {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
    close()
  })

  return {
    socket,
    status,
    error,
    send,
    close,
    reconnect,
  }
}
