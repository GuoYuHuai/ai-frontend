const isAbsoluteUrl = (value: string) => /^(?:[a-z][a-z\d+\-.]*:)?\/\//i.test(value)

const normalizeBaseUrl = (value?: string | null) => {
  if (!value) return ''
  const trimmed = value.trim()
  if (!trimmed) return ''
  if (isAbsoluteUrl(trimmed)) {
    return trimmed.replace(/\/+$/, '')
  }
  const stripped = trimmed.replace(/^\/+/, '').replace(/\/+$/, '')
  return stripped ? `/${stripped}` : ''
}

const normalizePathBase = (value?: string | null) => {
  if (!value) return ''
  const trimmed = value.trim()
  if (!trimmed) return ''
  if (isAbsoluteUrl(trimmed)) {
    return trimmed.replace(/\/+$/, '')
  }
  const stripped = trimmed.replace(/^\/+/, '').replace(/\/+$/, '')
  return stripped ? `/${stripped}` : ''
}

export const API_BASE_URL = normalizeBaseUrl(import.meta.env.VITE_API_BASE_URL)
export const SSE_BASE_PATH = normalizePathBase(import.meta.env.VITE_SSE_BASE_PATH)
export const WS_BASE_PATH = normalizePathBase(import.meta.env.VITE_WS_BASE_PATH)
const parseBooleanEnv = (value?: string | null): boolean | undefined => {
  if (!value) return undefined
  const normalized = value.trim().toLowerCase()
  if (!normalized) return undefined
  if (['1', 'true', 'yes', 'on'].includes(normalized)) return true
  if (['0', 'false', 'no', 'off'].includes(normalized)) return false
  return undefined
}

const enableChatEnv = parseBooleanEnv(import.meta.env.VITE_ENABLE_CHAT)

export const CHAT_FEATURE_ENABLED = enableChatEnv ?? true

const DEFAULT_WS_PATH = '/ws'

const ensureLeadingSlash = (value: string) => (value.startsWith('/') ? value : `/${value}`)

const buildWsUrlFromHttp = (base: string, path?: string) => {
  try {
    const url = new URL(base)
    const protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
    const basePath = url.pathname && url.pathname !== '/' ? url.pathname.replace(/\/+$/, '') : ''
    const extra = path ? ensureLeadingSlash(path) : ''
    const finalPath = `${basePath}${extra || ''}` || DEFAULT_WS_PATH
    return `${protocol}//${url.host}${finalPath}`
  } catch (error) {
    console.warn('[config] failed to parse API_BASE_URL for ws', error)
    return ''
  }
}

export const resolveWsUrl = (): string => {
  const envValue = normalizeBaseUrl(import.meta.env.VITE_WS_BASE_URL)
  const path = WS_BASE_PATH || DEFAULT_WS_PATH

  if (envValue) {
    if (isAbsoluteUrl(envValue)) {
      if (/^https?:\/\//i.test(envValue)) {
        return buildWsUrlFromHttp(envValue)
      }
      return envValue
    }
    if (typeof window !== 'undefined') {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
      const host = window.location.host
      const normalized = ensureLeadingSlash(envValue)
      return `${protocol}//${host}${normalized}`
    }
  }

  if (API_BASE_URL && /^https?:\/\//i.test(API_BASE_URL)) {
    const derived = buildWsUrlFromHttp(API_BASE_URL, path)
    if (derived) {
      return derived
    }
  }

  if (typeof window !== 'undefined') {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    const host = window.location.host
    const basePath = API_BASE_URL && !isAbsoluteUrl(API_BASE_URL) ? ensureLeadingSlash(API_BASE_URL) : ''
    const resolvedPath = path ? ensureLeadingSlash(path) : DEFAULT_WS_PATH
    return `${protocol}//${host}${basePath}${resolvedPath}`
  }

  return path || DEFAULT_WS_PATH
}
