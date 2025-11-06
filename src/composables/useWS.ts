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
}

type SocketStatus = 'idle' | 'connecting' | 'open' | 'closed' | 'error'

const DEFAULT_RETRY_DELAYS = [1000, 2000, 4000]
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

const appendAuthorizationQuery = (url: string, token: string): string => {
  try {
    const target = new URL(url)
    target.searchParams.set('authorization', `Bearer ${token}`)
    return target.toString()
  } catch (error) {
    console.warn('[ws] failed to append authorization token to url', error)
    return url
  }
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
  const maxRetry = options.maxRetry ?? retryDelays.length
  const autoReconnect = options.autoReconnect ?? true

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
    if (socket.value) {
      try {
        socket.value.close()
      } catch (closeError) {
        console.warn('[ws] close error', closeError)
      }
    }
    socket.value = null
    status.value = 'closed'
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
        socket.value.send(payload)
      }
      if (Date.now() - lastActivity > options.heartbeatInterval! * 2) {
        socket.value.close()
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
      status.value = 'idle'
      return
    }

    cleanup()
    error.value = null
    retryCount = 0
    status.value = 'connecting'
    lastActivity = Date.now()

    const configuredProtocols = [...(options.protocols ?? [])]
    const normalizedProtocols = configuredProtocols
      .map((proto) => (typeof proto === 'string' ? proto.trim() : ''))
      .filter((proto) => Boolean(proto))
    const token = options.bearerToken ? toValue(options.bearerToken) : undefined
    let finalUrl = targetUrl
    if (token) {
      const sanitizedToken = sanitizeProtocolToken(token)
      if (sanitizedToken) {
        normalizedProtocols.push(sanitizedToken)
        const prefixed = sanitizeProtocolToken(`jwt.${sanitizedToken}`)
        if (prefixed) {
          normalizedProtocols.push(prefixed)
        }
        finalUrl = appendAuthorizationQuery(targetUrl, token)
      }
    }

    const uniqueProtocols = normalizedProtocols.length
      ? Array.from(new Set(normalizedProtocols))
      : undefined

    const ws = new WebSocket(finalUrl, uniqueProtocols)
    if (options.binaryType) {
      ws.binaryType = options.binaryType
    }
    socket.value = ws

    ws.onopen = (event: Event) => {
      status.value = 'open'
      retryCount = 0
      handlers.onOpen?.(event)
      scheduleHeartbeat()
    }

    ws.onmessage = (event: MessageEvent<unknown>) => {
      lastActivity = Date.now()
      handlers.onMessage?.(event)
    }

    ws.onerror = (event: Event) => {
      error.value = event
      status.value = 'error'
      handlers.onError?.(event)
    }

    ws.onclose = (event: CloseEvent) => {
      error.value = event
      status.value = 'closed'
      handlers.onClose?.(event)
      scheduleReconnect()
    }
  }

  const close = () => {
    retryCount = maxRetry
    cleanup()
  }

  const reconnect = () => {
    retryCount = 0
    connect()
  }

  const send = (payload: string | ArrayBuffer | Blob) => {
    if (socket.value && socket.value.readyState === WebSocket.OPEN) {
      socket.value.send(payload)
    } else {
      console.warn('[ws] socket not ready, message dropped')
    }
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
