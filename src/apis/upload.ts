import type { AxiosRequestConfig, AxiosResponse } from 'axios'

import { http } from '@/utils/http'

export interface UploadInitPayload {
  filename: string
  size: number
  mime: string
  checksum?: string
}

export interface UploadInitResponse {
  upload_id: string
}

export const initUpload = async (
  payload: UploadInitPayload,
): Promise<UploadInitResponse> => {
  const response: AxiosResponse<UploadInitResponse> = await http.post('/upload/init', payload)
  return response.data
}

export interface UploadChunkPayload {
  uploadId: string
  index: number
  chunk: Blob
  config?: AxiosRequestConfig
}

export const uploadChunk = async ({
  uploadId,
  index,
  chunk,
  config,
}: UploadChunkPayload): Promise<void> => {
  await http.post('/upload/chunk', chunk, {
    ...config,
    params: { upload_id: uploadId, index, ...(config?.params ?? {}) },
    headers: {
      'Content-Type': 'application/octet-stream',
      ...(config?.headers ?? {}),
    },
  })
}

export interface CompleteUploadPayload {
  upload_id: string
  total_parts: number
}

export interface CompleteUploadResponse {
  file_id: string
}

export const completeUpload = async (
  payload: CompleteUploadPayload,
): Promise<CompleteUploadResponse> => {
  const response: AxiosResponse<CompleteUploadResponse> = await http.post('/upload/complete', payload)
  return response.data
}
