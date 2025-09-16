import type { AxiosResponse } from 'axios'

import type { Message, PaginatedResponse, SessionItem, TabKey } from '@/types'
import { http } from '@/utils/http'

export interface SessionListParams {
  limit?: number
  cursor?: string | null
  tab?: TabKey
  keyword?: string
  favorite?: boolean
}

export interface SessionListResponse extends PaginatedResponse<SessionItem> {}

export const fetchSessions = async (
  params: SessionListParams = {},
): Promise<SessionListResponse> => {
  const response: AxiosResponse<SessionListResponse> = await http.get('/sessions', { params })
  return response.data
}

export interface SessionDetailResponse {
  session: SessionItem
  messages: Message[]
}

export const fetchSessionDetail = async (sessionId: string): Promise<SessionDetailResponse> => {
  const response: AxiosResponse<SessionDetailResponse> = await http.get(`/sessions/${sessionId}`)
  return response.data
}

export const favoriteSession = async (sessionId: string): Promise<void> => {
  await http.post(`/sessions/${sessionId}/favorite`)
}

export const unfavoriteSession = async (sessionId: string): Promise<void> => {
  await http.delete(`/sessions/${sessionId}/favorite`)
}

export const deleteSession = async (sessionId: string): Promise<void> => {
  await http.delete(`/sessions/${sessionId}`)
}

export interface UpdateSessionPayload {
  title: string
}

export const updateSession = async (
  sessionId: string,
  payload: UpdateSessionPayload,
): Promise<SessionItem> => {
  const response: AxiosResponse<SessionItem> = await http.patch(`/sessions/${sessionId}`, payload)
  return response.data
}
