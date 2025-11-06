import type { AxiosResponse } from 'axios'

import type { HistoryDetail, HistorySummary } from '@/types'
import { http } from '@/utils/http'

export interface HistoryListPayload {
  page: number
  page_size: number
}

export interface HistoryListResponse {
  items: HistorySummary[]
  total?: number
  page?: number
  page_size?: number
  pages?: number
}

export const fetchHistoryList = async (
  payload: HistoryListPayload,
): Promise<HistoryListResponse> => {
  const response: AxiosResponse<HistoryListResponse> = await http.post('/history/get-list', payload)
  return response.data
}

export interface HistoryCreateResponse {
  id: string
  name?: string
  created_at?: string
  updated_at?: string
}

export const createHistory = async (): Promise<HistoryCreateResponse> => {
  const response: AxiosResponse<HistoryCreateResponse> = await http.post('/history/create')
  return response.data
}

export interface HistoryDetailPayload {
  id: string
}

export const fetchHistoryDetail = async (
  payload: HistoryDetailPayload,
): Promise<HistoryDetail> => {
  const response: AxiosResponse<HistoryDetail> = await http.post('/history/get-detail', payload)
  return response.data
}

export interface HistoryEditPayload {
  id: string
  name: string
}

export const editHistory = async (payload: HistoryEditPayload): Promise<void> => {
  await http.post('/history/edit', payload)
}

export interface HistoryDeletePayload {
  id_list: string[]
}

export const deleteHistory = async (payload: HistoryDeletePayload): Promise<void> => {
  await http.post('/history/delete', payload)
}
