import axios, { type AxiosResponse } from 'axios'

import type { UserProfile } from '@/types'
import { http } from '@/utils/http'

export interface RedeemOttPayload {
  ott: string
}

export interface RedeemOttResponse {
  access_token: string
  token_type: string
  expires_in: number
  user: UserProfile
}

export interface IssueOttResponse {
  ott: string
  expires_in?: number
}

export const redeemOtt = async (payload: RedeemOttPayload): Promise<RedeemOttResponse> => {
  const response: AxiosResponse<RedeemOttResponse> = await http.post('/auth/redeem', payload)
  return response.data
}

export const issueOtt = async (): Promise<IssueOttResponse> => {
  const response: AxiosResponse<IssueOttResponse> = await axios.get(
    'https://portal.scdb.com.cn:8443/oa/api/sso/ott/issue',
    { withCredentials: true },
  )
  return response.data
}

// 某些部署环境可能尚未提供 /auth/me 接口，前端仅依赖 redeem 接口返回的用户信息。
