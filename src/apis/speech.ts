import type { AxiosResponse } from 'axios'

import { http } from '@/utils/http'

export interface TranscribeSpeechPayload {
  file: Blob
  language?: string
  extra?: Record<string, string>
}

export interface TranscribeSpeechResponse {
  text: string
  duration?: number
}

export const transcribeSpeech = async (
  payload: TranscribeSpeechPayload,
): Promise<TranscribeSpeechResponse> => {
  const form = new FormData()
  form.append('file', payload.file)
  if (payload.language) {
    form.append('language', payload.language)
  }
  if (payload.extra) {
    Object.entries(payload.extra).forEach(([key, value]) => {
      form.append(key, value)
    })
  }

  const response: AxiosResponse<TranscribeSpeechResponse> = await http.post(
    '/speech/transcribe',
    form,
    {
      headers: { 'Content-Type': 'multipart/form-data' },
    },
  )

  return response.data
}

export const createAsrWebSocketUrl = (): string => '/ai-api/ws/asr'
