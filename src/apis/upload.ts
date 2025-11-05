import type { AxiosResponse } from 'axios'

import { http } from '@/utils/http'

export interface UploadInitPayload {
  file_name: string
  total_size: number
  chunk_size: number
  hash?: string
}

export interface UploadInitResponse {
  upload_task_id: string
  total_chunks: number
  expire_at: number
}

export const initUpload = async (payload: UploadInitPayload): Promise<UploadInitResponse> => {
  const response: AxiosResponse<UploadInitResponse> = await http.post('/file/upload-init', payload)
  return response.data
}

export interface UploadChunkPayload {
  upload_task_id: string
  chunk_index: number
  chunk_hash: string
  chunk_file: Blob
}

export interface UploadChunkResponse {
  upload_task_id: string
  index: number
  hash: string
  size: number
  is_valid: boolean
}

export const uploadChunk = async (payload: UploadChunkPayload): Promise<UploadChunkResponse> => {
  const formData = new FormData()
  formData.append('upload_task_id', payload.upload_task_id)
  formData.append('chunk_index', String(payload.chunk_index))
  formData.append('chunk_hash', payload.chunk_hash)
  formData.append('chunk_file', payload.chunk_file)

  const response: AxiosResponse<UploadChunkResponse> = await http.post('/file/upload-chunk', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  return response.data
}

export interface UploadChunkStatus {
  index: number
  hash: string
  size: number
  is_valid: boolean
}

export interface UploadStatusResponse {
  id: string
  created_at: number
  updated_at: number
  file_name: string
  file_ext: string
  total_size: number
  chunk_size: number
  total_chunks: number
  hash: string | null
  expire_at: number
  chunk_list: UploadChunkStatus[]
}

export interface UploadStatusPayload {
  upload_task_id: string
}

export const fetchUploadStatus = async (
  payload: UploadStatusPayload,
): Promise<UploadStatusResponse> => {
  const response: AxiosResponse<UploadStatusResponse> = await http.post('/file/upload-status', payload)
  return response.data
}

export interface UploadMergePayload {
  upload_task_id: string
}

export interface UploadMergeResponse {
  id: string
  file_name: string
  size: number
}

export const mergeUpload = async (payload: UploadMergePayload): Promise<UploadMergeResponse> => {
  const response: AxiosResponse<UploadMergeResponse> = await http.post('/file/upload-merge', payload)
  return response.data
}

export interface FileDetailPayload {
  id: string
}

export interface FileDetailResponse {
  id: string
  file_name: string
  size: number
  file_ext?: string
  hash?: string | null
  created_at?: string
  mime_type?: string
}

export const fetchFileDetail = async (
  payload: FileDetailPayload,
): Promise<FileDetailResponse> => {
  const response: AxiosResponse<FileDetailResponse> = await http.post('/file/get-detail', payload)
  return response.data
}

export interface FileDeletePayload {
  final_file_id_list: string[]
}

export const deleteFiles = async (payload: FileDeletePayload): Promise<void> => {
  await http.post('/file/delete', payload)
}

export const downloadFile = async (finalFileId: string): Promise<Blob> => {
  const response = await http.get('/file/download', {
    params: { final_file_id: finalFileId },
    responseType: 'blob',
  })
  return response.data as Blob
}
