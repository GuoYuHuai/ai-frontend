import type { AxiosResponse } from 'axios'

import type { ChatEvent } from '@/types'
import { http } from '@/utils/http'

export interface ChatRequest {
  message: string
  session_id?: string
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

export const createChatStreamUrl = (sessionId: string, replyId: string): string =>
  `/ai/api/chat/stream?session_id=${encodeURIComponent(sessionId)}&reply_id=${encodeURIComponent(replyId)}`

export const parseChatEvent = (raw: string): ChatEvent | null => {
  try {
    return JSON.parse(raw) as ChatEvent
  } catch (error) {
    console.warn('[chat] failed to parse event', error)
    return null
  }
}
