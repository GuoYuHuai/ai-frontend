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
export const CHAT_FEATURE_ENABLED = import.meta.env.VITE_ENABLE_CHAT === 'true'
