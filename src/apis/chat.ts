import type { AxiosResponse } from 'axios'

import type { ChatEvent } from '@/types'
import { http } from '@/utils/http'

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
  return `${protocol}://${host}/ai-api/ws/chat?${params.toString()}`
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
