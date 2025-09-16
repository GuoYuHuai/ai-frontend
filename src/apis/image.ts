import type { AxiosResponse } from 'axios'

import { http } from '@/utils/http'

export interface ImageAnalyzePayload {
  file?: Blob
  file_id?: string
  options?: Record<string, unknown>
}

export const analyzeImage = async (payload: ImageAnalyzePayload): Promise<unknown> => {
  if (payload.file) {
    const form = new FormData()
    form.append('file', payload.file)
    if (payload.file_id) {
      form.append('file_id', payload.file_id)
    }
    if (payload.options) {
      form.append('options', JSON.stringify(payload.options))
    }

    const response: AxiosResponse = await http.post('/image/analyze', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return response.data
  }

  const response: AxiosResponse = await http.post('/image/analyze', {
    file_id: payload.file_id,
    options: payload.options,
  })
  return response.data
}
