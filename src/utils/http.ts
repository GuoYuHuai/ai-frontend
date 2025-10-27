import axios, { AxiosError, AxiosHeaders, type AxiosResponse } from 'axios'

import { API_BASE_URL } from '@/config'
import { ElMessage } from 'element-plus'

export interface ApiResponse<T = unknown> {
  code: number
  message?: string | null
  data: T
}

export class ApiError<T = unknown> extends Error {
  code: number
  response?: AxiosResponse<ApiResponse<T>>

  constructor(message: string, code: number, response?: AxiosResponse<ApiResponse<T>>) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.response = response
  }
}

const API_SUCCESS_CODE = 2000

let authToken: string | null = null

export const setHttpAuthToken = (token: string | null) => {
  authToken = token
}

export const http = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  timeout: 30000,
})

http.interceptors.request.use((config) => {
  if (authToken) {
    const headers = AxiosHeaders.from(config.headers ?? {})
    headers.set('Authorization', `Bearer ${authToken}`)
    config.headers = headers
  }
  return config
})

http.interceptors.response.use(
  (response) => {
    const payload = response.data
    if (
      payload &&
      typeof payload === 'object' &&
      'code' in payload &&
      Object.prototype.hasOwnProperty.call(payload, 'data')
    ) {
      const { code, message, data } = payload as ApiResponse<unknown>
      if (code === API_SUCCESS_CODE) {
        response.data = data as unknown
        return response
      }
      if (message) {
        ElMessage.error(message)
      }
      return Promise.reject(new ApiError(message ?? '请求失败', code, response as AxiosResponse<ApiResponse<unknown>>))
    }
    return response
  },
  (error: AxiosError<ApiResponse<unknown>>) => {
    const payload = error.response?.data
    const message = payload?.message ?? error.message ?? '请求失败'
    if (message) {
      ElMessage.error(message)
    }
    if (payload && typeof payload === 'object' && 'code' in payload) {
      return Promise.reject(
        new ApiError(message, payload.code, error.response as AxiosResponse<ApiResponse<unknown>> | undefined),
      )
    }
    return Promise.reject(error)
  },
)
