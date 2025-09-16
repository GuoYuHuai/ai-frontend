import type { AxiosResponse } from 'axios'

import { http } from '@/utils/http'

export interface VideoAnalyzePayload {
  file?: Blob
  file_id?: string
  options?: Record<string, unknown>
}

export interface VideoAnalyzeResponse {
  task_id?: string
  result?: unknown
}

export const analyzeVideo = async (
  payload: VideoAnalyzePayload,
): Promise<VideoAnalyzeResponse> => {
  if (payload.file) {
    const form = new FormData()
    form.append('file', payload.file)
    if (payload.file_id) {
      form.append('file_id', payload.file_id)
    }
    if (payload.options) {
      form.append('options', JSON.stringify(payload.options))
    }

    const response: AxiosResponse<VideoAnalyzeResponse> = await http.post('/video/analyze', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return response.data
  }

  const response: AxiosResponse<VideoAnalyzeResponse> = await http.post('/video/analyze', {
    file_id: payload.file_id,
    options: payload.options,
  })
  return response.data
}
