import type { AxiosResponse } from 'axios'

import { http } from '@/utils/http'

export interface ParseDocumentPayload {
  file_id: string
  options?: Record<string, unknown>
}

export interface ParseDocumentResponse {
  task_id: string
  doc_id?: string
}

export const parseDocument = async (
  payload: ParseDocumentPayload,
): Promise<ParseDocumentResponse> => {
  const response: AxiosResponse<ParseDocumentResponse> = await http.post('/docs/parse', payload)
  return response.data
}

export const fetchDocument = async (docId: string): Promise<unknown> => {
  const response: AxiosResponse = await http.get(`/docs/${docId}`)
  return response.data
}
