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

export const fetchCurrentUser = async (): Promise<UserProfile> => {
  const response: AxiosResponse<UserProfile> = await http.get('/auth/me')
  return response.data
}
