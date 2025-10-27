import type { AxiosResponse } from 'axios'

import { WS_BASE_PATH } from '@/config'
import type { ChatEvent } from '@/types'
import { http } from '@/utils/http'
import { joinUrl } from '@/utils/url'

export interface ChatRequest {
  message: string
  session_id?: string
  attachments?: string[]
  options?: Record<string, unknown>
}

export interface ChatResponse {
  session_id: string
  reply_id: string
}

export const sendChatMessage = async (payload: ChatRequest): Promise<ChatResponse> => {
  const response: AxiosResponse<ChatResponse> = await http.post('/chat', payload)
  return response.data
}

export const createChatSocketUrl = (sessionId: string, replyId: string): string => {
  const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws'
  const host = window.location.host
  const params = new URLSearchParams({
    session_id: sessionId,
    reply_id: replyId,
  })
  const base = WS_BASE_PATH
  const path = joinUrl(base, '/chat')
  if (/^wss?:\/\//i.test(base)) {
    return `${path}?${params.toString()}`
  }
  return `${protocol}://${host}${path}?${params.toString()}`
}

export const parseChatEvent = (raw: string): ChatEvent | null => {
  try {
    const parsed = JSON.parse(raw) as ChatEvent
    if (parsed && typeof parsed === 'object' && 'event' in parsed) {
      return parsed
    }
    return null
  } catch (error) {
    console.warn('[chat] failed to parse event', error)
    return null
  }
}
