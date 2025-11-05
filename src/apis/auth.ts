import type { AxiosResponse } from 'axios'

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

export const redeemOtt = async (payload: RedeemOttPayload): Promise<RedeemOttResponse> => {
  const response: AxiosResponse<RedeemOttResponse> = await http.post('/auth/redeem', payload)
  return response.data
}

// 某些部署环境可能尚未提供 /auth/me 接口，前端仅依赖 redeem 接口返回的用户信息。
